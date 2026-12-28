document.addEventListener('DOMContentLoaded', () => {
  // 0. Open UI Motion Helpers (reduced-motion, stagger, sliding tabs, focus trap)
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReducedMotion = () => Boolean(motionQuery && motionQuery.matches);

  window.ouiStaggerItems = (elements, stepMs = 45, maxDelayMs = 270) => {
    const list = Array.from(elements || []);
    if (!list.length || prefersReducedMotion()) return;

    list.forEach((el, idx) => {
      el.classList.remove('oui-stagger-in');
      el.style.setProperty('--stagger-delay', `${Math.min(idx * stepMs, maxDelayMs)}ms`);
    });
    // Force single reflow so repeated tab switches replay the entrance cleanly
    void list[0].offsetWidth;
    list.forEach((el) => el.classList.add('oui-stagger-in'));
  };

  const initSlidingTabs = (container) => {
    if (!container) return () => {};
    const indicator = document.createElement('span');
    indicator.className = 'tab-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    container.appendChild(indicator);
    container.classList.add('has-tab-indicator');

    const positionIndicator = () => {
      const activeTab = container.querySelector('.is-active');
      if (!activeTab) {
        indicator.classList.remove('is-ready');
        return;
      }
      const x = activeTab.offsetLeft;
      const y = activeTab.offsetTop + activeTab.offsetHeight - 2;
      const w = activeTab.offsetWidth;
      indicator.style.width = `${w}px`;
      indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      indicator.classList.add('is-ready');
    };

    const buttons = container.querySelectorAll('button, a');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => requestAnimationFrame(positionIndicator));
    });

    requestAnimationFrame(positionIndicator);
    window.addEventListener('resize', positionIndicator, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(positionIndicator).catch(() => {});
    }
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(positionIndicator);
      ro.observe(container);
    }

    return positionIndicator;
  };

  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const trapFocus = (modalEl, e) => {
    if (e.key !== 'Tab') return;
    const focusables = Array.from(modalEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // 1. Mobile Navigation Drawer (Ref: 1317709420, 1487118317)
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const mobileDrawer = document.querySelector('[data-mobile-drawer]');

  if (menuToggle && mobileDrawer) {
    const drawerLinks = mobileDrawer.querySelectorAll('.nav-link');
    drawerLinks.forEach((link, idx) => {
      link.style.setProperty('--stagger-i', String(Math.min(idx, 6)));
    });

    const closeDrawer = (restoreFocus = false) => {
      if (!mobileDrawer.classList.contains('is-open')) return;
      mobileDrawer.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      if (restoreFocus) menuToggle.focus();
    };

    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = mobileDrawer.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    drawerLinks.forEach((link) => {
      link.addEventListener('click', () => closeDrawer(false));
    });

    document.addEventListener('click', (e) => {
      if (!mobileDrawer.classList.contains('is-open')) return;
      if (!mobileDrawer.contains(e.target) && !menuToggle.contains(e.target)) {
        closeDrawer(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
        closeDrawer(true);
      }
    });
  }

  // 2. Hero Portrait Carousel (smooth eased auto-scroll + reduced-motion support)
  const viewport = document.querySelector('[data-carousel-viewport]');
  const prevBtn = document.querySelector('[data-carousel-prev]');
  const nextBtn = document.querySelector('[data-carousel-next]');

  if (viewport && prevBtn && nextBtn) {
    let animFrame = null;

    const getStep = () => {
      const slide = viewport.querySelector('.carousel-slide');
      return slide ? slide.getBoundingClientRect().width + 18 : 300;
    };

    const animateScrollTo = (targetLeft, duration = 460) => {
      if (animFrame) cancelAnimationFrame(animFrame);
      if (prefersReducedMotion()) {
        viewport.scrollLeft = targetLeft;
        animFrame = null;
        return;
      }
      const startLeft = viewport.scrollLeft;
      const distance = targetLeft - startLeft;
      if (Math.abs(distance) < 1) return;

      const startTime = performance.now();
      const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

      const tick = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        viewport.scrollLeft = startLeft + distance * easeOutQuart(progress);
        if (progress < 1) {
          animFrame = requestAnimationFrame(tick);
        } else {
          animFrame = null;
        }
      };
      animFrame = requestAnimationFrame(tick);
    };

    const scrollByCard = (direction) => {
      const step = getStep();
      const maxScroll = viewport.scrollWidth - viewport.clientWidth;
      if (maxScroll <= 0) return;

      let target;
      if (direction > 0 && viewport.scrollLeft >= maxScroll - 8) {
        target = 0;
      } else if (direction < 0 && viewport.scrollLeft <= 4) {
        target = maxScroll;
      } else {
        target = Math.max(0, Math.min(maxScroll, viewport.scrollLeft + direction * step));
      }
      animateScrollTo(target, direction > 0 && target === 0 ? 500 : 460);
    };

    let autoTimer = null;

    const startAuto = () => {
      if (autoTimer || prefersReducedMotion()) return;
      autoTimer = setInterval(() => scrollByCard(1), 3500);
    };

    const stopAuto = () => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    };

    prevBtn.addEventListener('click', () => { stopAuto(); scrollByCard(-1); startAuto(); });
    nextBtn.addEventListener('click', () => { stopAuto(); scrollByCard(1); startAuto(); });

    viewport.addEventListener('mouseenter', stopAuto);
    viewport.addEventListener('mouseleave', startAuto);
    viewport.addEventListener('touchstart', stopAuto, { passive: true });
    viewport.addEventListener('touchend', startAuto, { passive: true });

    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', () => {
        if (prefersReducedMotion()) stopAuto();
        else startAuto();
      });
    }

    startAuto();
  }

  // 3. FAQ Accordion & Sliding Category Tabs (Ref: 1317709420, 1382587954)
  const faqList = document.querySelector('.faq-list');
  const faqItems = document.querySelectorAll('[data-faq-item]');
  const faqTabs = document.querySelectorAll('[data-faq-tab]');

  if (faqList && faqItems.length) {
    faqItems.forEach((item) => {
      const panel = item.querySelector('.faq-panel');
      if (!panel || panel.querySelector('.faq-panel-inner')) return;
      const inner = document.createElement('div');
      inner.className = 'faq-panel-inner';
      const frag = document.createDocumentFragment();
      while (panel.firstChild) {
        frag.appendChild(panel.firstChild);
      }
      inner.appendChild(frag);
      panel.appendChild(inner);
    });
    faqList.classList.add('is-enhanced');
  }

  const updateFaqTabIndicator = initSlidingTabs(document.querySelector('.faq-tabs'));
  initSlidingTabs(document.querySelector('.portfolio-tabs'));

  faqTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetCategory = tab.getAttribute('data-faq-tab');

      faqTabs.forEach((otherTab) => {
        const isCurrent = otherTab === tab;
        otherTab.classList.toggle('is-active', isCurrent);
        otherTab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });

      const visibleItems = [];
      let openedFirst = false;
      faqItems.forEach((item) => {
        const matches = item.getAttribute('data-faq-category') === targetCategory;
        item.hidden = !matches;
        item.classList.remove('is-open');
        const btn = item.querySelector('.faq-trigger');
        if (btn) btn.setAttribute('aria-expanded', 'false');

        if (matches) {
          visibleItems.push(item);
          if (!openedFirst) {
            item.classList.add('is-open');
            if (btn) btn.setAttribute('aria-expanded', 'true');
            openedFirst = true;
          }
        }
      });

      updateFaqTabIndicator();
      window.ouiStaggerItems(visibleItems, 40, 200);
    });
  });

  faqItems.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const currentlyOpen = item.classList.contains('is-open');
      faqItems.forEach((other) => {
        other.classList.remove('is-open');
        const otherBtn = other.querySelector('.faq-trigger');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });

      if (!currentlyOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // 4. Image Lightbox (Project Detail Pages — Ref: 1316930259)
  const lightbox = document.querySelector('[data-lightbox]');
  const lightboxImg = document.querySelector('[data-lightbox-img]');

  if (lightbox && lightboxImg) {
    let lastLightboxFocus = null;
    let clearSrcTimer = null;

    const closeLightbox = () => {
      if (!lightbox.classList.contains('is-open')) return;
      lightbox.classList.remove('is-open');
      document.body.classList.remove('is-modal-open');
      if (clearSrcTimer) clearTimeout(clearSrcTimer);
      clearSrcTimer = setTimeout(() => {
        if (!lightbox.classList.contains('is-open')) {
          lightboxImg.src = '';
        }
      }, prefersReducedMotion() ? 0 : 260);
      if (lastLightboxFocus && lastLightboxFocus.isConnected) {
        lastLightboxFocus.focus();
      }
      lastLightboxFocus = null;
    };

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-lightbox-src]');
      if (!trigger) return;
      if (clearSrcTimer) {
        clearTimeout(clearSrcTimer);
        clearSrcTimer = null;
      }
      lastLightboxFocus = document.activeElement;
      lightboxImg.src = trigger.getAttribute('data-lightbox-src');
      lightboxImg.alt = trigger.getAttribute('data-lightbox-alt') || 'Imagem do projeto';
      lightbox.classList.add('is-open');
      document.body.classList.add('is-modal-open');
      const closeBtn = lightbox.querySelector('[data-lightbox-close]');
      if (closeBtn) closeBtn.focus();
    });

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.hasAttribute('data-lightbox-close')) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else {
        trapFocus(lightbox, e);
      }
    });
  }

  // 5. Service Booking Modal (Agendamento Online)
  const serviceModal = document.querySelector('[data-service-modal]');
  const serviceTriggers = document.querySelectorAll('[data-service-book]');

  if (serviceModal && serviceTriggers.length) {
    const modalTitle = serviceModal.querySelector('[data-modal-title]');
    const bookingForm = serviceModal.querySelector('[data-booking-form]');
    const bookingFields = serviceModal.querySelector('[data-booking-fields]');
    const WHATSAPP_NUMBER = '5532998522375';

    const BOOKING_FORMS = {
      consultoria: {
        fields: [
          { name: 'nome', label: 'Nome completo', type: 'text', placeholder: 'Seu nome completo' },
          { name: 'localizacao', label: 'Localização', type: 'text', placeholder: 'Cidade / Estado' },
          {
            name: 'tipologia',
            label: 'Qual a tipologia do imóvel ou espaço?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'Residencial (Casa / Apartamento)',
              'Comercial (Loja / Clínica / Escritório / Restaurante)',
              'Terreno ou imóvel em avaliação para compra',
              'Outro tipo de espaço'
            ]
          },
          {
            name: 'momento',
            label: 'Qual é o momento atual do projeto?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'estou avaliando ideias e viabilidade',
              'vou reformar um espaço existente',
              'vou construir do zero',
              'preciso de orientação pontual (layout, cores, iluminação ou fachada)'
            ]
          },
          {
            name: 'tamanho',
            label: 'Qual o tamanho aproximado do espaço?',
            type: 'text',
            fullWidth: true,
            placeholder: 'Exemplo: 25m², apartamento de 80m² ou terreno 10x25m'
          },
          {
            name: 'objetivo',
            label: 'Qual é a sua principal dúvida ou objetivo para a consultoria?',
            type: 'textarea',
            placeholder: 'Conte brevemente o que gostaria de avaliar na reunião...'
          }
        ],
        buildMessage: (v) =>
          `Olá, Fabio! Tudo bem?\n` +
          `Meu nome é *${v.nome}* e sou de *${v.localizacao}*.\n\n` +
          `Gostaria de agendar uma *Consultoria Inicial* online.\n` +
          `Meu espaço é *${v.tipologia}* (tamanho aproximado: ${v.tamanho}) e atualmente ${v.momento}.\n\n` +
          `O que gostaria de abordar na consultoria:\n"${v.objetivo}"\n\n` +
          `Podemos alinhar os melhores horários?`
      },
      interiores: {
        fields: [
          { name: 'nome', label: 'Nome completo', type: 'text', placeholder: 'Seu nome completo' },
          { name: 'localizacao', label: 'Localização', type: 'text', placeholder: 'Cidade / Estado' },
          {
            name: 'tipologia',
            label: 'Qual a tipologia do seu ambiente?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'Residencial — Sala / Estar / Jantar',
              'Residencial — Cozinha / Área Gourmet',
              'Residencial — Quarto / Suíte / Closet',
              'Residencial — Banheiro / Lavabo',
              'Residencial — Imóvel completo (Casa ou Apartamento)',
              'Comercial — Loja / Showroom',
              'Comercial — Clínica / Consultório',
              'Comercial — Escritório / Corporativo',
              'Comercial — Café / Restaurante / Outro'
            ]
          },
          {
            name: 'dimensoes',
            label: 'Qual a largura e o comprimento do seu ambiente?',
            type: 'text',
            placeholder: 'Exemplo: 130x200cm ou 26m²'
          },
          {
            name: 'escopo',
            label: 'O que você pretende fazer?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'Reforma completa (revestimentos, elétrica, iluminação e marcenaria)',
              'Renovação sem quebra-quebra (marcenaria, pintura, iluminação e móveis)',
              'Ambientação e decoração (mobiliário, cores, tecidos e objetos)',
              'Imóvel novo / na planta (personalização e interiores)'
            ]
          },
          {
            name: 'investimento',
            label: 'Quanto você pretende investir na reforma?',
            type: 'select',
            placeholder: 'Móveis, materiais e mão de obra.',
            options: [
              'Até R$ 30.000',
              'De R$ 30.000 a R$ 70.000',
              'De R$ 70.000 a R$ 150.000',
              'De R$ 150.000 a R$ 300.000',
              'Acima de R$ 300.000',
              'Ainda estou definindo o orçamento'
            ]
          },
          {
            name: 'expectativa',
            label: 'O que você espera do seu espaço?',
            type: 'textarea',
            placeholder: 'Ex.: mais funcionalidade, conforto, identidade visual para o negócio...'
          }
        ],
        buildMessage: (v) =>
          `Olá, Fabio! Tudo bem?\n` +
          `Meu nome é *${v.nome}* e sou de *${v.localizacao}*.\n\n` +
          `Gostaria de solicitar um agendamento para *Design de Interiores*.\n` +
          `O ambiente é *${v.tipologia}*, com aproximadamente *${v.dimensoes}*, e pretendo fazer: ${v.escopo}.\n\n` +
          `O que espero do meu espaço:\n"${v.expectativa}"\n\n` +
          `Investimento estimado (móveis, materiais e mão de obra): *${v.investimento}*.\n\n` +
          `Podemos conversar sobre os próximos passos?`
      },
      arquitetonico: {
        fields: [
          { name: 'nome', label: 'Nome completo', type: 'text', placeholder: 'Seu nome completo' },
          { name: 'localizacao', label: 'Localização', type: 'text', placeholder: 'Cidade / Estado' },
          {
            name: 'tipologia',
            label: 'Qual a tipologia do projeto?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'Casa térrea ou sobrado (construção do zero)',
              'Reforma estrutural / Ampliação residencial',
              'Edificação comercial ou mista (loja, clínica, escritório, galpão)',
              'Fachada e área externa / lazer'
            ]
          },
          {
            name: 'metragem',
            label: 'Qual a metragem aproximada do terreno ou da obra?',
            type: 'text',
            placeholder: 'Exemplo: terreno 12x30m (360m²) ou reforma de 180m²'
          },
          {
            name: 'estagio',
            label: 'Em que estágio você está hoje?',
            type: 'select',
            placeholder: 'Selecione uma opção',
            options: [
              'já tenho o terreno ou imóvel e quero iniciar o projeto',
              'ainda estou escolhendo o terreno ou imóvel',
              'tenho um esboço ou ideia e preciso do projeto completo',
              'preciso de projeto legal (aprovação na prefeitura) + executivo'
            ]
          },
          {
            name: 'investimento',
            label: 'Qual a estimativa de investimento na obra?',
            type: 'select',
            placeholder: 'Estimativa aproximada para a obra.',
            options: [
              'Até R$ 150.000',
              'De R$ 150.000 a R$ 350.000',
              'De R$ 350.000 a R$ 700.000',
              'Acima de R$ 700.000',
              'Ainda estou avaliando custos'
            ]
          },
          {
            name: 'necessidades',
            label: 'O que é indispensável nesse projeto para você?',
            type: 'textarea',
            placeholder: 'Ex.: número de quartos/salas, área gourmet, acessibilidade, fachada moderna...'
          }
        ],
        buildMessage: (v) =>
          `Olá, Fabio! Tudo bem?\n` +
          `Meu nome é *${v.nome}* e sou de *${v.localizacao}*.\n\n` +
          `Gostaria de solicitar um agendamento para *Projeto Arquitetônico*.\n` +
          `Estou buscando *${v.tipologia}*, com área aproximada de *${v.metragem}*, e no momento ${v.estagio}.\n\n` +
          `O que é indispensável no projeto:\n"${v.necessidades}"\n\n` +
          `Estimativa de investimento na obra: *${v.investimento}*.\n\n` +
          `Podemos alinhar um horário para conversar?`
      }
    };

    let activeCategory = 'consultoria';

    const createErrorNode = () => {
      const err = document.createElement('span');
      err.className = 'booking-error';
      err.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
        '<span>Preencha este campo.</span>';
      return err;
    };

    const renderFormFields = (category) => {
      if (!bookingFields) return;
      const config = BOOKING_FORMS[category] || BOOKING_FORMS.consultoria;
      bookingFields.innerHTML = '';

      config.fields.forEach((field) => {
        const wrapper = document.createElement('div');
        wrapper.className =
          field.type === 'textarea' || field.fullWidth
            ? 'booking-field booking-field--full'
            : 'booking-field';

        const fieldId = `booking-${category}-${field.name}`;
        const label = document.createElement('label');
        label.className = 'booking-label';
        label.setAttribute('for', fieldId);
        label.innerHTML = `${field.label} <span class="booking-required" aria-hidden="true">*</span>`;

        let control;
        if (field.type === 'select') {
          control = document.createElement('select');
          control.className = 'booking-select is-placeholder';
          const defaultOpt = document.createElement('option');
          defaultOpt.value = '';
          defaultOpt.textContent = field.placeholder || 'Selecione uma opção';
          defaultOpt.disabled = true;
          defaultOpt.selected = true;
          control.appendChild(defaultOpt);

          field.options.forEach((optText) => {
            const opt = document.createElement('option');
            opt.value = optText;
            opt.textContent = optText;
            control.appendChild(opt);
          });

          control.addEventListener('change', () => {
            control.classList.toggle('is-placeholder', !control.value);
            if (control.value.trim()) wrapper.classList.remove('is-invalid');
          });
        } else if (field.type === 'textarea') {
          control = document.createElement('textarea');
          control.className = 'booking-textarea';
          control.placeholder = field.placeholder || '';
          control.addEventListener('input', () => {
            if (control.value.trim()) wrapper.classList.remove('is-invalid');
          });
        } else {
          control = document.createElement('input');
          control.type = 'text';
          control.className = 'booking-input';
          control.placeholder = field.placeholder || '';
          control.addEventListener('input', () => {
            if (control.value.trim()) wrapper.classList.remove('is-invalid');
          });
        }

        control.id = fieldId;
        control.name = field.name;
        control.required = true;

        wrapper.appendChild(label);
        wrapper.appendChild(control);
        wrapper.appendChild(createErrorNode());
        bookingFields.appendChild(wrapper);
      });
    };

    let lastModalFocus = null;

    const closeModal = () => {
      if (!serviceModal.classList.contains('is-open')) return;
      serviceModal.classList.remove('is-open');
      document.body.classList.remove('is-modal-open');
      if (lastModalFocus && lastModalFocus.isConnected) {
        lastModalFocus.focus();
      }
      lastModalFocus = null;
    };

    serviceTriggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-service-category') || 'consultoria';
        const title = btn.getAttribute('data-service-title') || '';
        if (modalTitle) modalTitle.textContent = title;
        renderFormFields(activeCategory);
        lastModalFocus = btn;
        serviceModal.classList.add('is-open');
        document.body.classList.add('is-modal-open');
        const firstInput = bookingFields && bookingFields.querySelector('input, select, textarea');
        if (firstInput) {
          requestAnimationFrame(() => firstInput.focus());
        }
      });
    });

    if (bookingForm) {
      bookingForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const config = BOOKING_FORMS[activeCategory] || BOOKING_FORMS.consultoria;
        const values = {};
        let firstInvalid = null;

        config.fields.forEach((field) => {
          const control = bookingForm.elements[field.name];
          const wrapper = control ? control.closest('.booking-field') : null;
          const val = control ? control.value.trim() : '';
          values[field.name] = val;

          if (!val) {
            if (wrapper) {
              wrapper.classList.add('is-invalid');
              if (!prefersReducedMotion()) {
                wrapper.classList.remove('is-shaking');
                void wrapper.offsetWidth;
                wrapper.classList.add('is-shaking');
                setTimeout(() => wrapper.classList.remove('is-shaking'), 300);
              }
            }
            if (!firstInvalid && control) firstInvalid = control;
          } else if (wrapper) {
            wrapper.classList.remove('is-invalid');
          }
        });

        if (firstInvalid) {
          firstInvalid.focus();
          return;
        }

        const message = config.buildMessage(values);
        const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'whatsapp_click', {
            event_category: 'engagement',
            event_label: `agendamento_${activeCategory}`
          });
        }
        window.open(waUrl, '_blank', 'noopener,noreferrer');
        closeModal();
      });
    }

    serviceModal.addEventListener('click', (e) => {
      if (e.target === serviceModal || e.target.hasAttribute('data-modal-close')) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!serviceModal.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeModal();
      } else {
        trapFocus(serviceModal, e);
      }
    });
  }

  // 5b. Progressive Scroll Reveal for below-the-fold cards (Ref: 1207759160)
  if (!prefersReducedMotion() && typeof IntersectionObserver === 'function') {
    const groupSelectors = [
      '.grid-3 .feature-item',
      '.grid-4 .feature-item',
      '.recognition-cards .recognition-card',
      '.services-cards-grid .service-card',
      '.portfolio-grid .project-card',
      '.blog-grid .blog-card',
      '.project-gallery .gallery-item'
    ];
    const foldLine = window.innerHeight * 0.92;
    const targets = [];

    groupSelectors.forEach((selector) => {
      const items = document.querySelectorAll(selector);
      let belowFoldIdx = 0;
      items.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < foldLine) return;
        el.setAttribute('data-oui-reveal', '');
        el.style.setProperty('--stagger-delay', `${Math.min(belowFoldIdx * 45, 225)}ms`);
        belowFoldIdx += 1;
        targets.push(el);
      });
    });

    if (targets.length) {
      document.documentElement.classList.add('oui-reveal-ready');
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
      );
      targets.forEach((el) => observer.observe(el));
    }
  }

  // 6. Track key CTA & engagement clicks in Google Analytics 4
  const trackEvent = (eventName, params) => {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  };

  document.addEventListener('click', (e) => {
    const waLink = e.target.closest('a[href*="wa.me"]');
    if (waLink) {
      trackEvent('whatsapp_click', {
        event_category: 'engagement',
        event_label: window.location.pathname
      });
      return;
    }

    const serviceBtn = e.target.closest('[data-service-book]');
    if (serviceBtn) {
      trackEvent('agendamento_click', {
        event_category: 'engagement',
        event_label: serviceBtn.getAttribute('data-service-title') || window.location.pathname
      });
      return;
    }

    const igLink = e.target.closest('a[href*="instagram.com"]');
    if (igLink) {
      trackEvent('instagram_click', {
        event_category: 'engagement',
        event_label: window.location.pathname
      });
      return;
    }

    const projectLink = e.target.closest('a.project-card, a.carousel-slide');
    if (projectLink) {
      trackEvent('portfolio_project_click', {
        event_category: 'engagement',
        event_label: projectLink.getAttribute('href') || window.location.pathname
      });
      return;
    }

    const cauLink = e.target.closest('a[href*="caubr.gov.br"]');
    if (cauLink) {
      trackEvent('cau_profile_click', {
        event_category: 'engagement',
        event_label: window.location.pathname
      });
    }
  });
});
