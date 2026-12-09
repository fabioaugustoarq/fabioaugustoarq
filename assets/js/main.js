document.addEventListener('DOMContentLoaded', () => {
  // 0. Theme Sync (Follows Device Preference + Live Toggle)
  const themeToggleBtn = document.querySelector('[data-theme-toggle]');
  const darkMediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggleBtn) {
      const isDark = theme === 'dark';
      themeToggleBtn.setAttribute('aria-pressed', String(isDark));
      themeToggleBtn.setAttribute('aria-label', isDark ? 'Ativar modo claro' : 'Ativar modo escuro');
    }
  };

  const getDeviceTheme = () => (darkMediaQuery && darkMediaQuery.matches ? 'dark' : 'light');

  applyTheme(getDeviceTheme());

  if (darkMediaQuery) {
    const onSystemThemeChange = (e) => applyTheme(e.matches ? 'dark' : 'light');
    if (darkMediaQuery.addEventListener) {
      darkMediaQuery.addEventListener('change', onSystemThemeChange);
    } else if (darkMediaQuery.addListener) {
      darkMediaQuery.addListener(onSystemThemeChange);
    }
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  // 1. Mobile Navigation Drawer
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const mobileDrawer = document.querySelector('[data-mobile-drawer]');

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // 2. Hero Portrait Carousel (smooth eased auto-scroll)
  const viewport = document.querySelector('[data-carousel-viewport]');
  const prevBtn = document.querySelector('[data-carousel-prev]');
  const nextBtn = document.querySelector('[data-carousel-next]');

  if (viewport && prevBtn && nextBtn) {
    let animFrame = null;

    const getStep = () => {
      const slide = viewport.querySelector('.carousel-slide');
      return slide ? slide.getBoundingClientRect().width + 18 : 300;
    };

    const animateScrollTo = (targetLeft, duration = 750) => {
      if (animFrame) cancelAnimationFrame(animFrame);
      const startLeft = viewport.scrollLeft;
      const distance = targetLeft - startLeft;
      if (Math.abs(distance) < 1) return;

      const startTime = performance.now();
      const easeInOutCubic = (t) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const tick = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        viewport.scrollLeft = startLeft + distance * easeInOutCubic(progress);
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
      animateScrollTo(target, direction > 0 && target === 0 ? 900 : 750);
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

    startAuto();
  }

  // 3. FAQ Accordion & Category Tabs
  const faqItems = document.querySelectorAll('[data-faq-item]');
  const faqTabs = document.querySelectorAll('[data-faq-tab]');

  faqTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetCategory = tab.getAttribute('data-faq-tab');

      faqTabs.forEach((otherTab) => {
        const isCurrent = otherTab === tab;
        otherTab.classList.toggle('is-active', isCurrent);
        otherTab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });

      let openedFirst = false;
      faqItems.forEach((item) => {
        const matches = item.getAttribute('data-faq-category') === targetCategory;
        item.hidden = !matches;
        item.classList.remove('is-open');
        const btn = item.querySelector('.faq-trigger');
        if (btn) btn.setAttribute('aria-expanded', 'false');

        if (matches && !openedFirst) {
          item.classList.add('is-open');
          if (btn) btn.setAttribute('aria-expanded', 'true');
          openedFirst = true;
        }
      });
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

  // 4. Image Lightbox (Project Detail Pages)
  const lightbox = document.querySelector('[data-lightbox]');
  const lightboxImg = document.querySelector('[data-lightbox-img]');
  const lightboxTriggers = document.querySelectorAll('[data-lightbox-src]');

  if (lightbox && lightboxImg && lightboxTriggers.length) {
    const closeLightbox = () => {
      lightbox.classList.remove('is-open');
      lightboxImg.src = '';
    };

    lightboxTriggers.forEach((el) => {
      el.addEventListener('click', () => {
        lightboxImg.src = el.getAttribute('data-lightbox-src');
        lightboxImg.alt = el.getAttribute('data-lightbox-alt') || 'Imagem do projeto';
        lightbox.classList.add('is-open');
      });
    });

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.hasAttribute('data-lightbox-close')) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lightbox.classList.contains('is-open')) {
        closeLightbox();
      }
    });
  }

  // 5. Service Booking Modal (Agendamento Online)
  const serviceModal = document.querySelector('[data-service-modal]');
  const serviceTriggers = document.querySelectorAll('[data-service-book]');

  if (serviceModal && serviceTriggers.length) {
    const modalTitle = serviceModal.querySelector('[data-modal-title]');
    const modalDesc = serviceModal.querySelector('[data-modal-desc]');
    const modalWhatsapp = serviceModal.querySelector('[data-modal-whatsapp]');

    const closeModal = () => serviceModal.classList.remove('is-open');

    serviceTriggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        const title = btn.getAttribute('data-service-title') || '';
        const desc = btn.getAttribute('data-service-desc') || '';
        if (modalTitle) modalTitle.textContent = title;
        if (modalDesc) modalDesc.textContent = desc;
        if (modalWhatsapp) {
          const msg = encodeURIComponent(`Olá! Gostaria de solicitar agendamento para: ${title}.`);
          modalWhatsapp.href = `https://wa.me/5532998522375?text=Ol%C3%A1!%20Tudo%20bem%3F%20Obrigado%20por%20entrar%20em%20contato!%0A%0APara%20eu%20preparar%20um%20atendimento%20direcionado%20para%20voc%C3%AA%2C%20me%20conta%20rapidinho%3A%0A%0A1.%20O%20espa%C3%A7o%20%C3%A9%20residencial%20(casa%2Fapto)%20ou%20comercial%20(loja%2C%20cl%C3%ADnica%2C%20escrit%C3%B3rio)%3F%0A%0A2.%20Fica%20em%20Barbacena%20ou%20outra%20cidade%3F%0A%0A3.%20Qual%20%C3%A9%20a%20metragem%20aproximada%20e%20sua%20ideia%20principal%20(reforma%20completa%2C%20ambiente%20espec%C3%ADfico%20ou%20consultoria)%3F%0A%0AAssim%20que%20me%20responder%2C%20j%C3%A1%20alinhamos%20os%20pr%C3%B3ximos%20passos!`;
        }
        serviceModal.classList.add('is-open');
      });
    });

    serviceModal.addEventListener('click', (e) => {
      if (e.target === serviceModal || e.target.hasAttribute('data-modal-close')) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && serviceModal.classList.contains('is-open')) {
        closeModal();
      }
    });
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
