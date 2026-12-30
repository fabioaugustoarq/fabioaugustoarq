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
  window.ouiInitSlidingTabs = initSlidingTabs;

  // Reusable Toast Notification + Clipboard helper
  let toastEl = null;
  let toastTimer = null;
  const CHECK_ICON_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  window.ouiShowToast = (message) => {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'oui-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = `${CHECK_ICON_SVG}<span></span>`;
    toastEl.querySelector('span').textContent = message;
    void toastEl.offsetWidth;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2400);
  };

  const copyToClipboard = (text) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  };

  const fallbackCopy = (text) =>
    new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy_failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });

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
      if (autoTimer) return;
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

    // Desktop mouse drag support
    viewport.classList.add('is-draggable');
    let isPointerDown = false;
    let startX = 0;
    let startScroll = 0;
    let hasDragged = false;

    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      isPointerDown = true;
      hasDragged = false;
      startX = e.clientX;
      startScroll = viewport.scrollLeft;
      stopAuto();
      if (animFrame) {
        cancelAnimationFrame(animFrame);
        animFrame = null;
      }
      viewport.classList.add('is-dragging');
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) hasDragged = true;
      viewport.scrollLeft = startScroll - dx;
    });

    const endPointerDrag = () => {
      if (!isPointerDown) return;
      isPointerDown = false;
      viewport.classList.remove('is-dragging');
      startAuto();
    };

    viewport.addEventListener('pointerup', endPointerDrag);
    viewport.addEventListener('pointercancel', endPointerDrag);
    viewport.addEventListener('pointerleave', endPointerDrag);

    viewport.addEventListener(
      'click',
      (e) => {
        if (hasDragged) {
          e.preventDefault();
          e.stopPropagation();
          hasDragged = false;
        }
      },
      true
    );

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
  initSlidingTabs(document.querySelector('.portfolio-tabs:not(.blog-tabs)'));
  initSlidingTabs(document.querySelector('.blog-tabs'));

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

  // 4. Interactive Gallery Lightbox (Project Detail Pages — Ref: 1316930259)
  const lightbox = document.querySelector('[data-lightbox]');
  const lightboxImg = document.querySelector('[data-lightbox-img]');

  if (lightbox && lightboxImg) {
    let lastLightboxFocus = null;
    let clearSrcTimer = null;
    let switchTimer = null;
    let galleryItems = [];
    let currentIndex = 0;

    // Inject navigation arrows & footer counter/caption
    const prevLbBtn = document.createElement('button');
    prevLbBtn.type = 'button';
    prevLbBtn.className = 'lightbox-nav prev';
    prevLbBtn.setAttribute('aria-label', 'Imagem anterior');
    prevLbBtn.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';

    const nextLbBtn = document.createElement('button');
    nextLbBtn.type = 'button';
    nextLbBtn.className = 'lightbox-nav next';
    nextLbBtn.setAttribute('aria-label', 'Próxima imagem');
    nextLbBtn.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

    const lbFooter = document.createElement('div');
    lbFooter.className = 'lightbox-footer';
    lbFooter.innerHTML =
      '<span class="lightbox-counter" aria-live="polite"></span><span class="lightbox-caption"></span>';

    lightbox.appendChild(prevLbBtn);
    lightbox.appendChild(nextLbBtn);
    lightbox.appendChild(lbFooter);

    const lbCounter = lbFooter.querySelector('.lightbox-counter');
    const lbCaption = lbFooter.querySelector('.lightbox-caption');

    const updateLbMeta = (item) => {
      const hasMultiple = galleryItems.length > 1;
      prevLbBtn.hidden = !hasMultiple;
      nextLbBtn.hidden = !hasMultiple;
      lbCounter.textContent = `${currentIndex + 1} / ${galleryItems.length}`;
      lbCaption.textContent = item ? item.alt : '';
    };

    const showLbIndex = (idx, animate = true) => {
      if (!galleryItems.length) return;
      currentIndex = (idx + galleryItems.length) % galleryItems.length;
      const item = galleryItems[currentIndex];
      updateLbMeta(item);

      if (switchTimer) {
        clearTimeout(switchTimer);
        switchTimer = null;
      }

      if (animate && !prefersReducedMotion()) {
        lightboxImg.classList.add('is-switching');
        switchTimer = setTimeout(() => {
          lightboxImg.src = item.src;
          lightboxImg.alt = item.alt;
          requestAnimationFrame(() => lightboxImg.classList.remove('is-switching'));
        }, 120);
      } else {
        lightboxImg.classList.remove('is-switching');
        lightboxImg.src = item.src;
        lightboxImg.alt = item.alt;
      }
    };

    const closeLightbox = () => {
      if (!lightbox.classList.contains('is-open')) return;
      lightbox.classList.remove('is-open');
      document.body.classList.remove('is-modal-open');
      if (switchTimer) clearTimeout(switchTimer);
      if (clearSrcTimer) clearTimeout(clearSrcTimer);
      clearSrcTimer = setTimeout(() => {
        if (!lightbox.classList.contains('is-open')) {
          lightboxImg.src = '';
          lightboxImg.classList.remove('is-switching');
        }
      }, prefersReducedMotion() ? 0 : 260);
      if (lastLightboxFocus && lastLightboxFocus.isConnected) {
        lastLightboxFocus.focus();
      }
      lastLightboxFocus = null;
    };

    prevLbBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showLbIndex(currentIndex - 1, true);
    });

    nextLbBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showLbIndex(currentIndex + 1, true);
    });

    // Touch swipe navigation inside lightbox
    let touchStartX = 0;
    lightbox.addEventListener(
      'touchstart',
      (e) => {
        if (!lightbox.classList.contains('is-open') || !e.changedTouches.length) return;
        touchStartX = e.changedTouches[0].clientX;
      },
      { passive: true }
    );
    lightbox.addEventListener(
      'touchend',
      (e) => {
        if (!lightbox.classList.contains('is-open') || galleryItems.length <= 1 || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) >= 45) {
          showLbIndex(dx < 0 ? currentIndex + 1 : currentIndex - 1, true);
        }
      },
      { passive: true }
    );

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-lightbox-src]');
      if (!trigger) return;
      if (clearSrcTimer) {
        clearTimeout(clearSrcTimer);
        clearSrcTimer = null;
      }
      const allTriggers = Array.from(document.querySelectorAll('[data-lightbox-src]'));
      galleryItems = allTriggers.map((el) => ({
        src: el.getAttribute('data-lightbox-src') || '',
        alt: el.getAttribute('data-lightbox-alt') || 'Imagem do projeto'
      }));
      const clickedIdx = Math.max(0, allTriggers.indexOf(trigger));
      lastLightboxFocus = document.activeElement;
      showLbIndex(clickedIdx, false);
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
      } else if (e.key === 'ArrowLeft' && galleryItems.length > 1) {
        e.preventDefault();
        showLbIndex(currentIndex - 1, true);
      } else if (e.key === 'ArrowRight' && galleryItems.length > 1) {
        e.preventDefault();
        showLbIndex(currentIndex + 1, true);
      } else {
        trapFocus(lightbox, e);
      }
    });
  }

  // 4b. Project Page Navigation Buttons (top bar + bottom pager)
  const projectHero = document.querySelector('.project-detail-hero');
  const projectPager = document.querySelector('.project-pager');

  if (projectHero && projectPager) {
    const pagerLinks = Array.from(projectPager.querySelectorAll('a'));
    const portfolioLink = pagerLinks.find((a) => (a.getAttribute('href') || '').includes('portfolio.html'));
    const navLinks = pagerLinks.filter((a) => a !== portfolioLink);
    const prevLink = navLinks.find((a) => /anterior/i.test(a.textContent)) || null;
    const nextLink = navLinks.find((a) => /pr[oó]ximo/i.test(a.textContent)) || null;

    const arrowLeftSvg =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
    const arrowRightSvg =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';
    const gridSvg =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>';

    const cleanProjectName = (text) =>
      text
        .replace(/^[<\s]+|[>\s]+$/g, '')
        .replace(/^(anterior|pr[oó]ximo)\s*:\s*/i, '')
        .trim();

    if (prevLink) {
      const name = cleanProjectName(prevLink.textContent);
      prevLink.className = 'project-nav-btn';
      prevLink.setAttribute('aria-label', `Projeto anterior: ${name}`);
      prevLink.innerHTML = `${arrowLeftSvg}<span></span>`;
      prevLink.querySelector('span').textContent = name;
    }

    if (portfolioLink) {
      portfolioLink.remove();
    }

    if (nextLink) {
      const name = cleanProjectName(nextLink.textContent);
      nextLink.className = 'project-nav-btn project-nav-btn--next';
      nextLink.setAttribute('aria-label', `Próximo projeto: ${name}`);
      nextLink.innerHTML = `<span></span>${arrowRightSvg}`;
      nextLink.querySelector('span').textContent = name;
    }

    const breadcrumb = document.querySelector('.breadcrumb');
    if (breadcrumb && nextLink && !breadcrumb.closest('.project-top-bar')) {
      const topBar = document.createElement('div');
      topBar.className = 'project-top-bar';
      breadcrumb.parentNode.insertBefore(topBar, breadcrumb);
      topBar.appendChild(breadcrumb);

      const topActions = document.createElement('div');
      topActions.className = 'project-top-actions';

      const nextName = cleanProjectName(nextLink.textContent);
      const topNextBtn = document.createElement('a');
      topNextBtn.href = nextLink.getAttribute('href');
      topNextBtn.className = 'project-nav-btn project-nav-btn--next project-nav-btn--compact';
      topNextBtn.setAttribute('aria-label', `Próximo projeto: ${nextName}`);
      topNextBtn.title = `Próximo projeto: ${nextName}`;
      topNextBtn.innerHTML = `<span></span>${arrowRightSvg}`;
      topNextBtn.querySelector('span').textContent = nextName;
      topActions.appendChild(topNextBtn);

      topBar.appendChild(topActions);
    }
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
    const progressFill = serviceModal.querySelector('[data-booking-progress-fill]');
    const progressLabel = serviceModal.querySelector('[data-booking-progress-label]');
    const copyBriefingBtn = serviceModal.querySelector('[data-booking-copy]');
    const submitBtn = bookingForm ? bookingForm.querySelector('button[type="submit"]') : null;
    const defaultSubmitText = submitBtn ? submitBtn.textContent : 'Enviar pelo WhatsApp';
    let submitResetTimer = null;

    const updateBookingProgress = () => {
      if (!bookingForm) return;
      const config = BOOKING_FORMS[activeCategory] || BOOKING_FORMS.consultoria;
      const total = config.fields.length;
      let filled = 0;
      config.fields.forEach((field) => {
        const control = bookingForm.elements[field.name];
        if (control && control.value.trim()) filled += 1;
      });
      if (progressFill) {
        const ratio = total > 0 ? filled / total : 0;
        progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      if (progressLabel) {
        progressLabel.textContent = `${filled} de ${total} preenchidos`;
      }
    };

    const validateAndCollect = () => {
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
        return null;
      }
      return { config, values };
    };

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
        if (submitResetTimer) {
          clearTimeout(submitResetTimer);
          submitResetTimer = null;
        }
        if (submitBtn) {
          submitBtn.classList.remove('is-success');
          submitBtn.textContent = defaultSubmitText;
          submitBtn.disabled = false;
        }
        renderFormFields(activeCategory);
        updateBookingProgress();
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
      bookingForm.addEventListener('input', updateBookingProgress);
      bookingForm.addEventListener('change', updateBookingProgress);

      bookingForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const result = validateAndCollect();
        if (!result) return;

        const message = result.config.buildMessage(result.values);
        const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'whatsapp_click', {
            event_category: 'engagement',
            event_label: `agendamento_${activeCategory}`
          });
        }
        window.open(waUrl, '_blank', 'noopener,noreferrer');

        if (submitBtn) {
          submitBtn.classList.add('is-success');
          submitBtn.disabled = true;
          submitBtn.innerHTML = `${CHECK_ICON_SVG}<span>Abrindo WhatsApp...</span>`;
        }
        window.ouiShowToast('Abrindo WhatsApp com seu briefing!');
        submitResetTimer = setTimeout(() => {
          closeModal();
        }, prefersReducedMotion() ? 0 : 420);
      });
    }

    if (copyBriefingBtn && bookingForm) {
      copyBriefingBtn.addEventListener('click', () => {
        const result = validateAndCollect();
        if (!result) return;
        const message = result.config.buildMessage(result.values);
        copyToClipboard(message)
          .then(() => window.ouiShowToast('Resumo copiado! Cole no WhatsApp.'))
          .catch(() => window.ouiShowToast('Não foi possível copiar automaticamente.'));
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

  // 5c. Article Reading Progress Bar & Share Link Button (artigo.html)
  const articleShell = document.querySelector('.article-shell');
  if (articleShell) {
    const progressWrap = document.createElement('div');
    progressWrap.className = 'reading-progress';
    progressWrap.setAttribute('aria-hidden', 'true');
    const progressBar = document.createElement('div');
    progressBar.className = 'reading-progress-bar';
    progressWrap.appendChild(progressBar);
    document.body.appendChild(progressWrap);

    let readRaf = null;
    const updateReadingProgress = () => {
      readRaf = null;
      const rect = articleShell.getBoundingClientRect();
      const total = Math.max(1, articleShell.offsetHeight - window.innerHeight * 0.6);
      const passed = -rect.top;
      const progress = Math.max(0, Math.min(1, passed / total));
      progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };
    const scheduleReadingProgress = () => {
      if (readRaf) return;
      readRaf = requestAnimationFrame(updateReadingProgress);
    };
    window.addEventListener('scroll', scheduleReadingProgress, { passive: true });
    window.addEventListener('resize', scheduleReadingProgress, { passive: true });
    updateReadingProgress();
  }

  const shareArticleBtn = document.querySelector('[data-share-article]');
  if (shareArticleBtn) {
    const shareLabel = shareArticleBtn.querySelector('span');
    const defaultLabel = shareLabel ? shareLabel.textContent : 'Copiar link';
    let shareTimer = null;

    shareArticleBtn.addEventListener('click', () => {
      copyToClipboard(window.location.href)
        .then(() => {
          shareArticleBtn.classList.add('is-copied');
          if (shareLabel) shareLabel.textContent = 'Link copiado!';
          window.ouiShowToast('Link do artigo copiado!');
          if (shareTimer) clearTimeout(shareTimer);
          shareTimer = setTimeout(() => {
            shareArticleBtn.classList.remove('is-copied');
            if (shareLabel) shareLabel.textContent = defaultLabel;
          }, 1800);
        })
        .catch(() => window.ouiShowToast('Não foi possível copiar o link.'));
    });
  }

  // 5d. Back to Top Button
  const backToTopBtn = document.createElement('button');
  backToTopBtn.type = 'button';
  backToTopBtn.className = 'back-to-top';
  backToTopBtn.setAttribute('aria-label', 'Voltar ao topo');
  backToTopBtn.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
  document.body.appendChild(backToTopBtn);

  let bttRaf = null;
  const updateBackToTop = () => {
    bttRaf = null;
    backToTopBtn.classList.toggle('is-visible', window.scrollY > 420);
  };
  const scheduleBackToTop = () => {
    if (bttRaf) return;
    bttRaf = requestAnimationFrame(updateBackToTop);
  };
  window.addEventListener('scroll', scheduleBackToTop, { passive: true });
  updateBackToTop();

  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  });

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

  // 7. Curated Portuguese soft-hyphens for justified copy (fixes wide word gaps on Windows browsers)
  const JUSTIFIED_SELECTOR =
    '.feature-text, .about-text, .recognition-quote, .faq-panel, .page-lead, .project-card-excerpt, .project-story p, .service-card-desc, .modal-text, .blog-card-excerpt, .article-lead, .article-section p, .article-section li, .article-cta-text';

  const SOFT_HYPHEN_DICT = {
    acabamento: 'aca\u00ADba\u00ADmen\u00ADto',
    acabamentos: 'aca\u00ADba\u00ADmen\u00ADtos',
    acessibilidade: 'aces\u00ADsi\u00ADbi\u00ADli\u00ADda\u00ADde',
    acompanhamento: 'acom\u00ADpa\u00ADnha\u00ADmen\u00ADto',
    apartamento: 'apar\u00ADta\u00ADmen\u00ADto',
    apartamentos: 'apar\u00ADta\u00ADmen\u00ADtos',
    aproveitamento: 'apro\u00ADvei\u00ADta\u00ADmen\u00ADto',
    arquitetônica: 'ar\u00ADqui\u00ADte\u00ADtô\u00ADni\u00ADca',
    arquitetônico: 'ar\u00ADqui\u00ADte\u00ADtô\u00ADni\u00ADco',
    arquitetônicos: 'ar\u00ADqui\u00ADte\u00ADtô\u00ADni\u00ADcos',
    arquitetura: 'ar\u00ADqui\u00ADte\u00ADtu\u00ADra',
    atendimento: 'aten\u00ADdi\u00ADmen\u00ADto',
    compatibilização: 'com\u00ADpa\u00ADti\u00ADbi\u00ADli\u00ADza\u00ADção',
    complementares: 'com\u00ADple\u00ADmen\u00ADta\u00ADres',
    complexidade: 'com\u00ADple\u00ADxi\u00ADda\u00ADde',
    confortável: 'con\u00ADfor\u00ADtá\u00ADvel',
    construção: 'cons\u00ADtru\u00ADção',
    construtivas: 'cons\u00ADtru\u00ADti\u00ADvas',
    consultoria: 'con\u00ADsul\u00ADto\u00ADria',
    consultorias: 'con\u00ADsul\u00ADto\u00ADrias',
    consultório: 'con\u00ADsul\u00ADtó\u00ADrio',
    consultórios: 'con\u00ADsul\u00ADtó\u00ADrios',
    desenvolvimento: 'de\u00ADsen\u00ADvol\u00ADvi\u00ADmen\u00ADto',
    desperdício: 'des\u00ADper\u00ADdí\u00ADcio',
    detalhado: 'de\u00ADta\u00ADlha\u00ADdo',
    detalhados: 'de\u00ADta\u00ADlha\u00ADdos',
    detalhamento: 'de\u00ADta\u00ADlha\u00ADmen\u00ADto',
    escritório: 'es\u00ADcri\u00ADtó\u00ADrio',
    escritórios: 'es\u00ADcri\u00ADtó\u00ADrios',
    esquadrias: 'es\u00ADqua\u00ADdrias',
    execução: 'exe\u00ADcu\u00ADção',
    executivo: 'exe\u00ADcu\u00ADti\u00ADvo',
    executivos: 'exe\u00ADcu\u00ADti\u00ADvos',
    expectativa: 'ex\u00ADpec\u00ADta\u00ADti\u00ADva',
    expectativas: 'ex\u00ADpec\u00ADta\u00ADti\u00ADvas',
    fornecedores: 'for\u00ADne\u00ADce\u00ADdo\u00ADres',
    funcionalidade: 'fun\u00ADcio\u00ADna\u00ADli\u00ADda\u00ADde',
    funcionamento: 'fun\u00ADcio\u00ADna\u00ADmen\u00ADto',
    gastronomia: 'gas\u00ADtro\u00ADno\u00ADmia',
    hidráulica: 'hi\u00ADdráu\u00ADli\u00ADca',
    hidráulico: 'hi\u00ADdráu\u00ADli\u00ADco',
    hidráulicos: 'hi\u00ADdráu\u00ADli\u00ADcos',
    iluminação: 'ilu\u00ADmi\u00ADna\u00ADção',
    imprevisto: 'im\u00ADpre\u00ADvis\u00ADto',
    imprevistos: 'im\u00ADpre\u00ADvis\u00ADtos',
    informações: 'in\u00ADfor\u00ADma\u00ADções',
    instalações: 'ins\u00ADta\u00ADla\u00ADções',
    inteligência: 'in\u00ADte\u00ADli\u00ADgên\u00ADcia',
    interiores: 'in\u00ADte\u00ADri\u00ADo\u00ADres',
    investimento: 'in\u00ADves\u00ADti\u00ADmen\u00ADto',
    legalização: 'le\u00ADga\u00ADli\u00ADza\u00ADção',
    legislação: 'le\u00ADgis\u00ADla\u00ADção',
    localidades: 'lo\u00ADca\u00ADli\u00ADda\u00ADdes',
    luminotécnico: 'lu\u00ADmi\u00ADno\u00ADtéc\u00ADni\u00ADco',
    marcenaria: 'mar\u00ADce\u00ADna\u00ADria',
    marcenarias: 'mar\u00ADce\u00ADna\u00ADrias',
    movimentação: 'mo\u00ADvi\u00ADmen\u00ADta\u00ADção',
    necessidade: 'ne\u00ADces\u00ADsi\u00ADda\u00ADde',
    necessidades: 'ne\u00ADces\u00ADsi\u00ADda\u00ADdes',
    orçamento: 'or\u00ADça\u00ADmen\u00ADto',
    orçamentos: 'or\u00ADça\u00ADmen\u00ADtos',
    orientação: 'ori\u00ADen\u00ADta\u00ADção',
    paginação: 'pa\u00ADgi\u00ADna\u00ADção',
    paisagismo: 'pai\u00ADsa\u00ADgis\u00ADmo',
    planejamento: 'pla\u00ADne\u00ADja\u00ADmen\u00ADto',
    porcelanato: 'por\u00ADce\u00ADla\u00ADna\u00ADto',
    possibilidade: 'pos\u00ADsi\u00ADbi\u00ADli\u00ADda\u00ADde',
    presencial: 'pre\u00ADsen\u00ADcial',
    presencialmente: 'pre\u00ADsen\u00ADcial\u00ADmen\u00ADte',
    programadas: 'pro\u00ADgra\u00ADma\u00ADdas',
    proporções: 'pro\u00ADpor\u00ADções',
    regularizar: 're\u00ADgu\u00ADla\u00ADri\u00ADzar',
    residenciais: 're\u00ADsi\u00ADden\u00ADci\u00ADais',
    residencial: 're\u00ADsi\u00ADden\u00ADci\u00ADal',
    responsabilidade: 'res\u00ADpon\u00ADsa\u00ADbi\u00ADli\u00ADda\u00ADde',
    retrabalho: 're\u00ADtra\u00ADba\u00ADlho',
    retrabalhos: 're\u00ADtra\u00ADba\u00ADlhos',
    revestimento: 're\u00ADves\u00ADti\u00ADmen\u00ADto',
    revestimentos: 're\u00ADves\u00ADti\u00ADmen\u00ADtos',
    temperatura: 'tem\u00ADpe\u00ADra\u00ADtu\u00ADra',
    terraplanagem: 'ter\u00ADra\u00ADpla\u00ADna\u00ADgem',
    transformou: 'trans\u00ADfor\u00ADmou',
    ventilação: 'ven\u00ADti\u00ADla\u00ADção',
    visualização: 'vi\u00ADsu\u00ADa\u00ADli\u00ADza\u00ADção'
  };

  const softHyphenRegex = new RegExp(
    `(^|[^A-Za-zÀ-ÿ])(${Object.keys(SOFT_HYPHEN_DICT).sort((a, b) => b.length - a.length).join('|')})(?=$|[^A-Za-zÀ-ÿ])`,
    'gi'
  );

  const matchCase = (original, replacement) => {
    if (original === original.toUpperCase()) return replacement.toUpperCase();
    if (original[0] === original[0].toUpperCase()) {
      return replacement[0].toUpperCase() + replacement.slice(1);
    }
    return replacement;
  };

  const applySoftHyphens = (root = document) => {
    const containers = [];
    if (root instanceof Element && root.matches(JUSTIFIED_SELECTOR)) {
      containers.push(root);
    }
    if (typeof root.querySelectorAll === 'function') {
      root.querySelectorAll(JUSTIFIED_SELECTOR).forEach((el) => containers.push(el));
    }

    containers.forEach((el) => {
      if (el.dataset.ouiHyphenated === '1') return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.length >= 10 && !node.nodeValue.includes('\u00AD')) {
          nodes.push(node);
        }
      }
      nodes.forEach((textNode) => {
        const val = textNode.nodeValue;
        if (val.includes('@') || val.includes('http')) return;
        const nextVal = val.replace(softHyphenRegex, (full, prefix, word) => {
          const entry = SOFT_HYPHEN_DICT[word.toLowerCase()];
          if (!entry) return full;
          return prefix + matchCase(word, entry);
        });
        if (nextVal !== val) textNode.nodeValue = nextVal;
      });
      el.dataset.ouiHyphenated = '1';
    });
  };

  window.ouiApplySoftHyphens = applySoftHyphens;
  applySoftHyphens(document);

  const baseStaggerItems = window.ouiStaggerItems;
  window.ouiStaggerItems = (elements, stepMs, maxDelayMs) => {
    Array.from(elements || []).forEach((el) => applySoftHyphens(el));
    baseStaggerItems(elements, stepMs, maxDelayMs);
  };
});
