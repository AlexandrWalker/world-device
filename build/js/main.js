gsap.registerPlugin(ScrollTrigger, SplitText);

document.addEventListener('DOMContentLoaded', () => {

  const checkEditMode = document.querySelector('.bx-panel-toggle-on') ?? null;

  /**
   * Прелоадер + якорь + инициализация Lenis
   */
  // Блокируем браузерное восстановление скролла до того как браузер успеет прыгнуть к якорю
  if (history.scrollRestoration) {
    history.scrollRestoration = 'manual';
  }

  (function () {

    // Длительность анимации закрытия мобильного меню в миллисекундах
    const MENU_CLOSE_DURATION = 400;

    // Конфигурация прелоадера
    const PRELOADER_CONFIG = {
      mode: 'overlay',
      assets: {
        logoWhiteSrc: './images/logo/logo.svg',
        logoCyanSrc: './images/logo/logo-red.svg',
      },
      logoWidth: 472,
      logoHeight: 60,
      safetyTimeoutMs: 8000,
      overlayHideDelayMs: 600,
    };

    // Инициализация Lenis и привязка к GSAP ticker
    const lenis = new Lenis();
    window.lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    // Плавный скролл к целевому элементу через Lenis
    function scrollToTarget(target) {
      lenis.scrollTo(target, {
        // offset: -60,
        // offset: -150,
        // offset: -190,
        offset: -220,
        duration: 1.5,
      });
    }

    // Возвращает промис который резолвится когда прелоадер скрыт
    // Используем MutationObserver чтобы отследить удаление класса preloader--active
    function waitForPreloader() {
      return new Promise((resolve) => {
        if (!document.documentElement.classList.contains('preloader--active')) {
          resolve();
          return;
        }

        const observer = new MutationObserver(() => {
          if (!document.documentElement.classList.contains('preloader--active')) {
            observer.disconnect();
            resolve();
          }
        });

        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['class'],
        });
      });
    }

    // Обработчик кликов по якорным ссылкам
    // capture: true позволяет перехватить событие раньше stopPropagation в меню
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');
      if (!link) return;

      // Не мешаем Fancybox - пропускаем ссылки с data-fancybox
      if (link.hasAttribute('data-fancybox')) return;

      const href = link.getAttribute('href');
      if (!href || !href.includes('#')) return;

      const hash = href.split('#')[1];
      if (!hash) return;

      // Ищем элемент на текущей странице
      // Если его нет - браузер сам перейдёт на нужную страницу
      // После загрузки сработает обработчик load ниже
      const target = document.getElementById(hash);
      if (!target) return;

      e.preventDefault();
      history.pushState(null, null, `#${hash}`);

      const isMenuOpen = document.documentElement.classList.contains('menu--open');

      if (isMenuOpen) {
        // Останавливаем Lenis пока меню закрывается анимацией
        lenis.stop();
        setTimeout(() => {
          lenis.start();
          scrollToTarget(target);
        }, MENU_CLOSE_DURATION);
      } else {
        scrollToTarget(target);
      }

    }, true);

    // При загрузке страницы с якорем в URL
    // Сначала сбрасываем позицию чтобы браузер не прыгал сам
    // Потом ждём конца прелоадера и плавно скроллим
    window.addEventListener('load', () => {
      const hash = window.location.hash.slice(1);
      if (!hash) return;

      const target = document.getElementById(hash);
      if (!target) return;

      window.scrollTo(0, 0);

      waitForPreloader().then(() => scrollToTarget(target));
    });

    // Инициализация прелоадера
    const preloaderEl = document.querySelector('.preloader');
    if (!preloaderEl) return;

    // Блокируем скролл страницы пока прелоадер активен
    document.body.classList.add('no-scroll');
    document.documentElement.classList.add('preloader--active');

    // Страховочный таймер на случай если что-то пошло не так
    // Принудительно скрывает прелоадер через safetyTimeoutMs миллисекунд
    const safetyTimer = setTimeout(() => {
      if (preloaderEl.style.display !== 'none') {
        preloaderEl.style.display = 'none';
        restoreScroll();
      }
    }, PRELOADER_CONFIG.safetyTimeoutMs);

    function restoreScroll() {
      document.body.classList.remove('no-scroll');
    }

    function clearSafety() {
      try { clearTimeout(safetyTimer); } catch (e) { }
    }

    const canvas = document.getElementById('logo-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Настраиваем canvas с учётом плотности пикселей экрана
    function initCanvas() {
      const { logoWidth, logoHeight } = PRELOADER_CONFIG;
      const dpr = window.devicePixelRatio || 1;

      canvas.width = logoWidth * dpr;
      canvas.height = logoHeight * dpr;

      if (ctx.setTransform) ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      return { logoWidth, logoHeight };
    }

    // Скрываем прелоадер с анимацией схлопывания
    // После завершения анимации удаляем класс preloader--active с html
    function hidePreloader() {
      gsap.set(canvas, { opacity: 0 });

      gsap.to(preloaderEl, {
        scaleY: 0,
        duration: 0.7,
        ease: 'power2.inOut',
        transformOrigin: 'top center',
        onComplete() {
          preloaderEl.style.display = 'none';
          restoreScroll();
          clearSafety();
          document.documentElement.classList.remove('preloader--active');
        },
      });

      gsap.to(canvas, {
        scaleY: 2,
        duration: 0.7,
        ease: 'power2.inOut',
        transformOrigin: 'bottom center',
      });
    }

    // Режим overlay - два логотипа с анимацией заливки снизу вверх
    function startOverlayPreloader() {
      const { logoWidth, logoHeight } = initCanvas();
      let fillHeight = 0;

      const logoWhite = new Image();
      const logoCyan = new Image();
      let loadedCount = 0;

      function draw() {
        ctx.clearRect(0, 0, logoWidth, logoHeight);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(logoWhite, 0, 0, logoWidth, logoHeight);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = '#DC2340';
        ctx.fillRect(0, logoHeight - fillHeight, logoWidth, fillHeight);
        ctx.globalCompositeOperation = 'source-over';
      }

      function onImageLoaded() {
        loadedCount++;
        if (loadedCount === 2) startAnimation();
      }

      logoWhite.onload = logoWhite.onerror = onImageLoaded;
      logoCyan.onload = logoCyan.onerror = onImageLoaded;
      logoWhite.src = PRELOADER_CONFIG.assets.logoWhiteSrc;
      logoCyan.src = PRELOADER_CONFIG.assets.logoCyanSrc;

      function startAnimation() {
        draw();

        const progress = { val: 0 };

        // Быстрый старт до 30%
        gsap.to(progress, {
          val: 30,
          duration: 0.4,
          ease: 'power2.out',
          onUpdate() {
            fillHeight = (progress.val / 100) * logoHeight;
            draw();
          },
        });

        // Медленное движение до 85% пока грузится страница
        gsap.to(progress, {
          val: 85,
          duration: 2.5,
          ease: 'power1.out',
          delay: 0.4,
          onUpdate() {
            fillHeight = (progress.val / 100) * logoHeight;
            draw();
          },
        });

        // После полной загрузки страницы добиваем до 100% и скрываем
        window.addEventListener('load', function onLoad() {
          window.removeEventListener('load', onLoad);
          gsap.killTweensOf(progress);

          gsap.to(progress, {
            val: 100,
            duration: 0.4,
            ease: 'power2.out',
            onUpdate() {
              fillHeight = (progress.val / 100) * logoHeight;
              draw();
            },
            onComplete() {
              setTimeout(hidePreloader, PRELOADER_CONFIG.overlayHideDelayMs);
            },
          });
        });
      }
    }

    // Режим singleLogo - одно лого без заливки, скрывается после загрузки
    function startSingleLogoPreloader() {
      const { logoWidth, logoHeight } = initCanvas();
      const logo = new Image();

      function showAndWait() {
        window.addEventListener('load', function onLoad() {
          window.removeEventListener('load', onLoad);
          hidePreloader();
        });
      }

      logo.onload = () => {
        ctx.clearRect(0, 0, logoWidth, logoHeight);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(logo, 0, 0, logoWidth, logoHeight);

        gsap.fromTo(canvas,
          { opacity: 0.2, scaleY: 0.98 },
          { opacity: 1, scaleY: 1, duration: 0.4, ease: 'power2.out' }
        );

        showAndWait();
      };

      logo.onerror = showAndWait;
      logo.src = PRELOADER_CONFIG.assets.logoWhiteSrc;
    }

    // Запускаем нужный режим прелоадера
    if (PRELOADER_CONFIG.mode === 'singleLogo') {
      startSingleLogoPreloader();
    } else {
      startOverlayPreloader();
    }

  })();

  /**
   * Управляет поведением хэдера.
   */
  // (function () {
  //   const html = document.documentElement;
  //   const header = document.getElementById('header');
  //   const footer = document.getElementById('footer');
  //   const firstHeight = 10;

  //   let startScrollTop = null; // Первоначальная позиция до начала скролла
  //   let fixedClassTimeout = null; // Таймер остановки скролла

  //   const scrollPosition = () => window.pageYOffset || html.scrollTop;

  //   if (footer) {
  //     const footerObserver = new IntersectionObserver(([entry]) => {
  //       html.classList.toggle('footer-show', entry.isIntersecting);
  //     });
  //     footerObserver.observe(footer);
  //   }

  //   let lastScrollTop = scrollPosition();

  //   window.addEventListener('scroll', () => {
  //     clearTimeout(fixedClassTimeout);

  //     fixedClassTimeout = setTimeout(() => {
  //       const currentScroll = scrollPosition();

  //       if (currentScroll > lastScrollTop && currentScroll > firstHeight) {
  //         html.classList.add('header-fixed');
  //       } else if (currentScroll < lastScrollTop || currentScroll <= firstHeight) {
  //         html.classList.remove('header-fixed');
  //       }

  //       lastScrollTop = Math.max(0, currentScroll);
  //     }, 0);
  //   }, { passive: true });
  // })();

  (function () {
    const html = document.documentElement;
    const footer = document.getElementById('footer');
    const firstHeight = 10;

    const scrollPosition = () => window.pageYOffset || html.scrollTop;

    if (footer) {
      const footerObserver = new IntersectionObserver(([entry]) => {
        html.classList.toggle('footer-show', entry.isIntersecting);
      });
      footerObserver.observe(footer);
    }

    const updateHeaderFixed = () => {
      html.classList.toggle('header-fixed', scrollPosition() > firstHeight);
    };

    window.addEventListener('scroll', updateHeaderFixed, { passive: true });
    updateHeaderFixed();
  })();

  /**
   * Функция управления поведением мобильного меню, меню-каталога и поиска.
   */
  (function () {
    const catalogMenu = document.getElementById('catalog-menu');
    const burgerBtn = document.getElementById('burger-btn');
    const burgerMenu = document.getElementById('burger-menu');
    const mobileSearchBtn = document.getElementById('mobile-search-btn');
    const mobileSearchMenu = document.getElementById('mobile-search-menu');

    const catalogBtns = document.querySelectorAll('.js-catalog-btn');
    const menuBlocks = catalogMenu ? catalogMenu.querySelectorAll('[data-target]') : [];
    const menuItems = catalogMenu ? catalogMenu.querySelectorAll('[data-panel]') : [];
    const blockWrappers = catalogMenu ? catalogMenu.querySelectorAll('.menu__block-wrapper') : [];
    const correspondingInner = catalogMenu ? catalogMenu.querySelector('.menu__inner') : null;
    const menuScroll = catalogMenu ? catalogMenu.querySelector('.menu__scroll') : null;

    const isMobileQuery = window.matchMedia('(max-width: 600px)');
    const observersList = [];

    // const updateAllWrappersHeight = () => {
    //   if (blockWrappers.length === 0 || !correspondingInner) return;
    //   blockWrappers.forEach(wrapper => {
    //     if (isMobileQuery.matches) {
    //       wrapper.removeAttribute('style');
    //       return;
    //     }
    //     const innerHeight = correspondingInner.offsetHeight;
    //     const finalHeight = innerHeight > 0 ? innerHeight : correspondingInner.scrollHeight;
    //     if (finalHeight > 0) {
    //       wrapper.style.maxHeight = `${finalHeight}px`;
    //     }
    //   });
    // };

    // const initHeightTracking = () => {
    //   if (blockWrappers.length === 0 || !correspondingInner) return;
    //   if (typeof ResizeObserver === 'undefined') {
    //     window.addEventListener('resize', updateAllWrappersHeight);
    //     window.addEventListener('orientationchange', updateAllWrappersHeight);
    //     updateAllWrappersHeight();
    //     return;
    //   }
    //   blockWrappers.forEach(wrapper => {
    //     const observer = new ResizeObserver(() => {
    //       window.requestAnimationFrame(() => {
    //         if (isMobileQuery.matches) {
    //           wrapper.removeAttribute('style');
    //           return;
    //         }
    //         const innerHeight = correspondingInner.offsetHeight;
    //         const finalHeight = innerHeight > 0 ? innerHeight : correspondingInner.scrollHeight;
    //         if (finalHeight > 0) {
    //           wrapper.style.maxHeight = `${finalHeight}px`;
    //         }
    //       });
    //     });
    //     observer.observe(correspondingInner);
    //     observersList.push(observer);
    //   });
    //   updateAllWrappersHeight();
    // };

    const syncBurgerBtnState = () => {
      if (!burgerBtn) return;
      const isAnyMenuOpen =
        document.documentElement.classList.contains('catalog-menu--open') ||
        document.documentElement.classList.contains('burger-menu--open') ||
        document.documentElement.classList.contains('mobile-search-menu--open');

      if (isAnyMenuOpen) {
        burgerBtn.classList.add('burger-btn--open');
      } else {
        burgerBtn.classList.remove('burger-btn--open');
      }
    };

    const openCatalog = () => {
      closeBurger();
      closeSearch();
      catalogBtns.forEach(btn => btn.classList.add('catalog-btn--open'));
      document.documentElement.classList.add('catalog-menu--open');
      if (window.lenis) window.lenis.stop();
      // updateAllWrappersHeight();
      if (!isMobileQuery.matches && menuBlocks.length > 0) {
        switchTab(menuBlocks[0].getAttribute('data-target'));
      }
      syncBurgerBtnState();
    };

    const closeCatalog = () => {
      catalogBtns.forEach(btn => btn.classList.remove('catalog-btn--open'));
      document.documentElement.classList.remove('catalog-menu--open');
      if (window.lenis) window.lenis.start();
      document.dispatchEvent(new CustomEvent('menu:close'));
      resetTabs();
      syncBurgerBtnState();
    };

    const toggleCatalog = (e) => {
      e.preventDefault();
      if (document.documentElement.classList.contains('catalog-menu--open')) {
        closeCatalog();
      } else {
        openCatalog();
      }
    };

    const openBurger = () => {
      closeCatalog();
      closeSearch();
      document.documentElement.classList.add('burger-menu--open');
      if (window.lenis) window.lenis.stop();
      syncBurgerBtnState();
    };

    const closeBurger = () => {
      document.documentElement.classList.remove('burger-menu--open');
      if (window.lenis) window.lenis.start();
      document.dispatchEvent(new CustomEvent('menu:close'));
      syncBurgerBtnState();
    };

    const openSearch = () => {
      closeCatalog();
      closeBurger();
      if (mobileSearchBtn) mobileSearchBtn.classList.add('mobile-search-btn--open');
      document.documentElement.classList.add('mobile-search-menu--open');
      if (window.lenis) window.lenis.stop();
      syncBurgerBtnState();
    };

    const closeSearch = () => {
      if (mobileSearchBtn) mobileSearchBtn.classList.remove('mobile-search-btn--open');
      document.documentElement.classList.remove('mobile-search-menu--open');
      if (window.lenis) window.lenis.start();
      syncBurgerBtnState();
    };

    const toggleSearch = (e) => {
      e.preventDefault();
      if (document.documentElement.classList.contains('mobile-search-menu--open')) {
        closeSearch();
      } else {
        openSearch();
      }
    };

    const switchTab = (targetId) => {
      menuBlocks.forEach(block => {
        block.classList.toggle('menu__block--active', block.getAttribute('data-target') === targetId);
      });
      menuItems.forEach(item => {
        item.classList.toggle('menu__items--active', item.getAttribute('data-panel') === targetId);
      });
      // updateAllWrappersHeight();
    };

    const toggleMobileAccordion = (block, targetId) => {
      const correspondingPanel = catalogMenu ? catalogMenu.querySelector(`[data-panel="${targetId}"]`) : null;
      if (!correspondingPanel) return;
      if (block.classList.contains('menu__block--active')) {
        block.classList.remove('menu__block--active');
        correspondingPanel.classList.remove('menu__items--active');
        correspondingPanel.style.maxHeight = null;
      } else {
        resetTabs();
        block.classList.add('menu__block--active');
        correspondingPanel.classList.add('menu__items--active');
        correspondingPanel.style.maxHeight = correspondingPanel.scrollHeight + 'px';
      }
    };

    // const resetTabs = () => {
    //   menuBlocks.forEach(block => block.classList.remove('menu__block--active'));
    //   menuItems.forEach(item => {
    //     item.classList.remove('menu__items--active');
    //     item.style.maxHeight = null;
    //   });
    //   blockWrappers.forEach(wrapper => wrapper.removeAttribute('style'));
    // };

    const resetTabs = () => {
      menuBlocks.forEach(block => block.classList.remove('menu__block--active'));
      menuItems.forEach(item => {
        item.classList.remove('menu__items--active');
        item.style.maxHeight = null;
        item.scrollTop = 0;
      });
      blockWrappers.forEach(wrapper => wrapper.removeAttribute('style'));
      if (menuScroll) {
        menuScroll.scrollTop = 0;
      }
    };

    const handleBlockInteraction = (e, block, interactionType) => {
      const targetId = block.getAttribute('data-target');
      if (!targetId) return;
      if (isMobileQuery.matches && interactionType === 'click') {
        e.preventDefault();
        toggleMobileAccordion(block, targetId);
      } else if (!isMobileQuery.matches && interactionType === 'mouseenter') {
        switchTab(targetId);
      }
    };

    if (burgerBtn) {
      burgerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const isCatalogOpen = document.documentElement.classList.contains('catalog-menu--open');
        const isBurgerOpen = document.documentElement.classList.contains('burger-menu--open');
        const isSearchOpen = document.documentElement.classList.contains('mobile-search-menu--open');

        if (isCatalogOpen || isBurgerOpen || isSearchOpen) {
          closeCatalog();
          closeBurger();
          closeSearch();
        } else {
          openBurger();
        }
      });
    }

    catalogBtns.forEach(btn => btn.addEventListener('click', toggleCatalog));
    if (mobileSearchBtn && mobileSearchMenu) mobileSearchBtn.addEventListener('click', toggleSearch);

    menuBlocks.forEach(block => {
      block.addEventListener('mouseenter', (e) => handleBlockInteraction(e, block, 'mouseenter'));
      block.addEventListener('click', (e) => handleBlockInteraction(e, block, 'click'));
    });

    const handleBreakpointChange = (e) => {
      resetTabs();
      // updateAllWrappersHeight();
      if (!e.matches && document.documentElement.classList.contains('catalog-menu--open') && menuBlocks.length > 0) {
        switchTab(menuBlocks[0].getAttribute('data-target'));
      }
    };

    try {
      isMobileQuery.addEventListener('change', handleBreakpointChange);
    } catch (err) {
      isMobileQuery.addListener(handleBreakpointChange);
    }

    window.addEventListener('resize', () => {
      if (isMobileQuery.matches) {
        blockWrappers.forEach(wrapper => wrapper.removeAttribute('style'));
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === "Escape") {
        closeCatalog();
        closeBurger();
        closeSearch();
      }
    });

    document.addEventListener('click', (event) => {
      const isCatalogOpen = document.documentElement.classList.contains('catalog-menu--open');
      const isBurgerOpen = document.documentElement.classList.contains('burger-menu--open');
      const isSearchOpen = document.documentElement.classList.contains('mobile-search-menu--open');

      const headerSearch = document.querySelector('.header__search');
      const clickInsideHeaderSearch = headerSearch ? headerSearch.contains(event.target) : false;

      let clickOnCatalogBtn = false;
      catalogBtns.forEach(btn => { if (btn.contains(event.target)) clickOnCatalogBtn = true; });

      const clickOnBurgerBtn = burgerBtn && burgerBtn.contains(event.target);
      const clickOnSearchBtn = mobileSearchBtn && mobileSearchBtn.contains(event.target);

      if (isCatalogOpen) {
        const clickInsideCatalog = catalogMenu && catalogMenu.contains(event.target);
        const clickOnCatalogLink = catalogMenu && catalogMenu.contains(event.target) && event.target.tagName === 'A';
        if ((!clickInsideCatalog && !clickOnCatalogBtn) || clickOnCatalogLink) {
          closeCatalog();
        }
      }

      if (isBurgerOpen) {
        const clickInsideBurger = burgerMenu && burgerMenu.contains(event.target);
        const clickOnBurgerLink = burgerMenu && burgerMenu.contains(event.target) && event.target.tagName === 'A';
        if ((!clickInsideBurger && !clickOnBurgerBtn && !clickInsideHeaderSearch) || clickOnBurgerLink) {
          closeBurger();
        }
      }

      if (isSearchOpen) {
        const clickInsideSearch = mobileSearchMenu && mobileSearchMenu.contains(event.target);
        if (!clickInsideSearch && !clickOnSearchBtn && !clickOnBurgerBtn && !clickInsideHeaderSearch) {
          closeSearch();
        }
      }
    });
    // initHeightTracking();
  })();

  /**
   * Функция для фикс. кнопки связи
   */
  (function () {
    const social = document.querySelector('.social');
    if (!social) return;

    const btn = social.querySelector('.social__item-btn');
    if (!btn) return;

    const mediaQuery = window.matchMedia('(max-width: 600px)');

    const handleMouseEnter = () => {
      if (!mediaQuery.matches) {
        social.classList.add('active');
      }
    };

    const handleMouseLeave = () => {
      if (!mediaQuery.matches) {
        social.classList.remove('active');
      }
    };

    const handleClick = (e) => {
      e.preventDefault();
      social.classList.toggle('active');
    };

    social.addEventListener('mouseenter', handleMouseEnter);
    social.addEventListener('mouseleave', handleMouseLeave);
    btn.addEventListener('click', handleClick);

    social.addEventListener('click', (e) => {
      if (e.target.closest('a:not(.social__item-btn)')) {
        social.classList.remove('active');
      }
    });

    document.addEventListener('click', (e) => {
      if (social.classList.contains('active') && !social.contains(e.target)) {
        social.classList.remove('active');
      }
    });
  })();

  /**
   * Функция отвечающая за поведение тулбара при скролле
   */
  (function () {
    if (!document.documentElement.classList.contains('product-page')) return;

    const mediaQuery = window.matchMedia('(max-width: 600px)');
    if (!mediaQuery.matches) return;

    const toolbar = document.querySelector('.toolbar');
    if (!toolbar) return;

    let lastScrollY = window.scrollY;
    let isTicking = false;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY < 0) {
        isTicking = false;
        return;
      }

      if (currentScrollY > lastScrollY && currentScrollY > 50) {
        document.documentElement.classList.add('toolbar--hidden');
      } else {
        document.documentElement.classList.remove('toolbar--hidden');
      }

      lastScrollY = currentScrollY;
      isTicking = false;
    };

    window.addEventListener('scroll', () => {
      if (!isTicking) {
        window.requestAnimationFrame(handleScroll);
        isTicking = true;
      }
    }, { passive: true });
  })();

  /**
   * Функция для кнопки "В корзину" на странице продукта
   */
  (function () {
    const productBlock = document.querySelector('.product__block');
    if (!productBlock) return;

    const btn = productBlock.querySelector('.product__block-btn');
    if (!btn) return;

    btn.addEventListener('click', (e) => {
      const currentBlock = e.currentTarget.closest('.product__block');
      if (!currentBlock) return;

      currentBlock.dataset.pendingActive = 'true';
    });
  })();

  /**
   * Функция для открытия в отдельной окне изображения продукта
   */
  (function () {
    const coverBodies = document.querySelectorAll('.product__cover-body');
    if (!coverBodies.length) return;

    // Проверяем брейкпоинт 600px
    const desktopMedia = window.matchMedia('(min-width: 600px)');

    coverBodies.forEach(coverBody => {
      const slider = coverBody.querySelector('.product__slider');
      if (!slider) return;

      // Вешаем один обработчик на весь блок coverBody (делегирование)
      coverBody.addEventListener('click', (e) => {
        const isDesktop = desktopMedia.matches; // true от 600px и выше, false до 600px

        // Определяем целевой селектор в зависимости от ширины экрана
        const activeSelector = isDesktop
          ? '.product__cover-loop.js-zoom-btn'
          : '.swiper-wrapper.js-zoom-btn';

        // Проверяем, был ли клик совершен именно по активному для текущей ширины блоку
        const targetZoomBtn = e.target.closest(activeSelector);
        if (!targetZoomBtn || !coverBody.contains(targetZoomBtn)) return;

        e.preventDefault();

        const slides = Array.from(slider.querySelectorAll('.product__slide:not(.swiper-slide-duplicate)'));
        if (!slides.length) return;

        // Восстанавливаем исходный порядок слайдов (в режиме loop Swiper переставляет их в DOM)
        slides.sort((a, b) => {
          const indexA = Number(a.dataset.swiperSlideIndex ?? 0);
          const indexB = Number(b.dataset.swiperSlideIndex ?? 0);
          return indexA - indexB;
        });

        const startIndex = slider.swiper ? slider.swiper.realIndex : 0;

        const imagesArray = slides
          .map(slide => slide.querySelector('img'))
          .filter(Boolean)
          .map(img => ({
            src: img.getAttribute('src') || img.src,
            thumb: img.getAttribute('src') || img.src
          }));

        if (!imagesArray.length) return;

        Fancybox.show(imagesArray, {
          startIndex: startIndex,
          Infinite: true
        });
      });
    });
  })();

  /**
   * Функция тултипа страницы продукта
   */
  (function () {
    const container = document.querySelector('.product__content-block');
    if (!container) return;

    const items = container.querySelectorAll('.product__color-item');
    const tooltip = container.getElementById ? container.getElementById('colorTooltip') : container.querySelector('#colorTooltip');
    if (!items.length || !tooltip) return;

    const tooltipImg = tooltip.querySelector('.product__color-block--img');

    // Создаем проверку на мобильную версию (до 600px)
    const isMobile = window.matchMedia('(max-width: 600px)');

    items.forEach(item => {
      const src = item.getAttribute('data-preview');
      if (src) {
        const img = new Image();
        img.src = src;
      }
    });

    const positionTooltip = (item) => {
      const containerRect = container.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const tooltipWidth = tooltip.offsetWidth;

      const top = itemRect.bottom - containerRect.top + 17;
      const left = (itemRect.left - containerRect.left) + (itemRect.width / 2) - (tooltipWidth / 2);

      tooltip.style.top = `${top}px`;
      tooltip.style.left = `${left}px`;
    };

    items.forEach(item => {
      item.addEventListener('mouseenter', () => {
        // Если это телефон, полностью игнорируем появление тултипа
        if (isMobile.matches) return;

        const imgSrc = item.getAttribute('data-preview');
        if (!imgSrc) return;

        tooltipImg.src = imgSrc;

        if (!tooltip.classList.contains('is-visible')) {
          tooltip.style.transition = 'none';
          positionTooltip(item);

          requestAnimationFrame(() => {
            tooltip.style.transition = 'opacity 0.3s ease, visibility 0.3s ease, transform 0.3s ease, top 0.35s cubic-bezier(0.25, 1, 0.5, 1), left 0.35s cubic-bezier(0.25, 1, 0.5, 1)';
            tooltip.classList.add('is-visible');
          });
        } else {
          positionTooltip(item);
        }
      });

      item.addEventListener('mouseleave', () => {
        if (isMobile.matches) return;
        tooltip.classList.remove('is-visible');
      });
    });
  })();

  /**
   * Функция аккордиона с компенсацией высоты айтемов при закрытии
   */
  (function accordionFunc() {
    const accordionContainers = document.querySelectorAll('.accordion-items');
    if (!accordionContainers.length) return;

    const activeClass = 'accordion-item--active';
    const TRANSITION_DURATION = 330; // 300ms анимация + 30ms запас

    let scrollCompensationRaf = null;
    let refreshTimer = null;

    // Синхронное обновление размеров для Lenis и пересчёт координат для GSAP
    const syncScrollEngines = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        if (window.lenis && typeof window.lenis.resize === 'function') {
          window.lenis.resize();
        }
        if (typeof ScrollTrigger !== 'undefined') {
          ScrollTrigger.refresh();
        }
      }, TRANSITION_DURATION);
    };

    // Мгновенный сдвиг скролла через Lenis без конфликта с инерцией
    const instantScrollBy = (diff) => {
      if (window.lenis && typeof window.lenis.scrollTo === 'function') {
        const currentScroll = window.lenis.scroll ?? window.scrollY;
        window.lenis.scrollTo(currentScroll + diff, { immediate: true, force: true });
      } else {
        window.scrollBy(0, diff);
      }
    };

    const stopScrollCompensation = () => {
      if (scrollCompensationRaf) {
        cancelAnimationFrame(scrollCompensationRaf);
        scrollCompensationRaf = null;
      }
    };

    window.addEventListener('wheel', stopScrollCompensation, { passive: true });
    window.addEventListener('touchmove', stopScrollCompensation, { passive: true });

    // Удерживаем опорный элемент на том же месте экрана во время перестройки высоты
    const keepAnchorInPlace = (anchorEl, initialTop) => {
      stopScrollCompensation();
      const startTime = performance.now();

      const step = (now) => {
        const currentTop = anchorEl.getBoundingClientRect().top;
        const diff = currentTop - initialTop;

        if (Math.abs(diff) > 0.5) {
          instantScrollBy(diff);
        }

        if (now - startTime < TRANSITION_DURATION) {
          scrollCompensationRaf = requestAnimationFrame(step);
        } else {
          scrollCompensationRaf = null;
          if (window.lenis && typeof window.lenis.resize === 'function') {
            window.lenis.resize();
          }
          if (typeof ScrollTrigger !== 'undefined') {
            ScrollTrigger.refresh();
          }
        }
      };

      scrollCompensationRaf = requestAnimationFrame(step);
    };

    const closeAllAccordions = () => {
      const activeItems = Array.from(document.querySelectorAll(`.accordion-item.${activeClass}`));
      if (!activeItems.length) return;

      // Проверяем, есть ли закрываемый аккордеон ВЫШЕ текущей области видимости
      // Если да — фиксируем первый видимый элемент ниже, чтобы страница не подпрыгнула вверх
      const firstActive = activeItems[0];
      const isAboveViewport = firstActive.getBoundingClientRect().bottom < 0;
      const anchorBelow = isAboveViewport ? firstActive.closest('.accordion-items')?.nextElementSibling : null;
      const anchorTop = anchorBelow ? anchorBelow.getBoundingClientRect().top : 0;

      activeItems.forEach((item) => item.classList.remove(activeClass));
      accordionContainers.forEach((container) => container.classList.remove('activated'));

      if (anchorBelow) {
        keepAnchorInPlace(anchorBelow, anchorTop);
      } else {
        syncScrollEngines();
      }
    };

    // 1. Клик по шапке аккордеона
    document.addEventListener('click', (e) => {
      const head = e.target.closest('.accordion-head');

      if (!head) {
        if (!e.target.closest('.accordion-items')) {
          closeAllAccordions();
        }
        return;
      }

      const currentItem = head.closest('.accordion-item');
      const currentContainer = currentItem?.closest('.accordion-items');
      if (!currentItem || !currentContainer) return;

      const initialTop = head.getBoundingClientRect().top;

      const siblingItems = Array.from(currentContainer.children).filter((child) =>
        child.classList.contains('accordion-item')
      );

      let hasClosedAbove = false;
      let isBeforeCurrent = true;

      siblingItems.forEach((item) => {
        if (item === currentItem) {
          isBeforeCurrent = false;
          return;
        }
        if (item.classList.contains(activeClass)) {
          item.classList.remove(activeClass);
          if (isBeforeCurrent) hasClosedAbove = true;
        }
      });

      const willOpen = !currentItem.classList.contains(activeClass);
      currentItem.classList.toggle(activeClass, willOpen);

      const hasActiveChild = siblingItems.some((i) => i.classList.contains(activeClass));
      currentContainer.classList.toggle('activated', hasActiveChild);

      if (willOpen && hasClosedAbove) {
        keepAnchorInPlace(head, initialTop);
      } else {
        syncScrollEngines();
      }
    });

    // 2. Закрытие по клавише Escape
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllAccordions();
      }
    });
  })();

  /**
   * Функция меню
   */
  (function () {
    const menu = document.querySelector('.menu--js');
    if (!menu) return;

    const items = menu.querySelectorAll('.menu__left-item');
    const panels = menu.querySelectorAll('.menu__items');

    items.forEach(item => {
      item.addEventListener('mouseenter', () => {
        const target = item.dataset.target;
        const targetPanel = menu.querySelector(`[data-panel="${target}"]`);
        if (!targetPanel) return;

        items.forEach(i => i.classList.remove('is-active'));
        panels.forEach(p => p.classList.remove('is-active'));

        item.classList.add('is-active');
        targetPanel.classList.add('is-active');
      });
    });
  })();

  /**
   * Функция уведомления
   */
  (function initStackedNotice() {
    const ACTIVE_CLASS = 'notice-active';
    const DISPLAY_DURATION = 5000; // 5 секунд
    const ANIMATION_DURATION = 300; // Длительность transition в CSS (мс)
    const MAX_NOTICES = 1; // Защита от спама: максимум 5 плашек одновременно

    const timers = new WeakMap();

    // Плавное скрытие и удаление конкретного клона из DOM
    const removeNoticeBlock = (blockEl) => {
      if (!blockEl || blockEl.dataset.closing) return;
      blockEl.dataset.closing = 'true';

      // Очищаем таймер, если закрыли досрочно кнопкой
      const existingTimer = timers.get(blockEl);
      if (existingTimer) {
        clearTimeout(existingTimer);
        timers.delete(blockEl);
      }

      // Запускаем анимацию ухода вправо
      blockEl.classList.remove(ACTIVE_CLASS);

      // После завершения CSS-анимации удаляем элемент из разметки
      setTimeout(() => {
        blockEl.remove();
      }, ANIMATION_DURATION);
    };

    // Создание и показ нового уведомления в стопке
    const spawnNotice = (noticeContainer) => {
      const inner = noticeContainer.querySelector('.notice__inner');
      const templateBlock = noticeContainer.querySelector('.notice__block');
      if (!inner || !templateBlock) return;

      // Если уведомлений накопилось больше лимита - убираем самое старое
      const activeBlocks = inner.querySelectorAll(`.notice__block.${ACTIVE_CLASS}`);
      if (activeBlocks.length >= MAX_NOTICES) {
        removeNoticeBlock(activeBlocks[0]);
      }

      // Клонируем шаблон
      const clone = templateBlock.cloneNode(true);
      inner.appendChild(clone);

      // Двойной requestAnimationFrame гарантирует, что браузер отрисует начальный сдвиг
      // перед добавлением класса .notice-active и плавно запустит transition
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          clone.classList.add(ACTIVE_CLASS);
        });
      });

      // Индивидуальный таймер на 5 секунд для этого конкретного уведомления
      const timer = setTimeout(() => {
        removeNoticeBlock(clone);
      }, DISPLAY_DURATION);

      timers.set(clone, timer);
    };

    // Глобальный обработчик кликов
    document.addEventListener('click', (e) => {
      // 1. Клик по кнопке [data-notice]
      const triggerBtn = e.target.closest('[data-notice]');
      if (triggerBtn) {
        const targetId = triggerBtn.getAttribute('data-notice')?.trim();
        if (!targetId) return;

        const noticeContainer = document.getElementById(targetId);
        if (noticeContainer) {
          spawnNotice(noticeContainer);
        }
        return;
      }

      // 2. Клик по кнопке .btn внутри конкретного уведомления
      const closeBtn = e.target.closest('.notice__block .btn');
      if (closeBtn) {
        const blockEl = closeBtn.closest('.notice__block');
        removeNoticeBlock(blockEl);
      }
    });
  })();

  /**
   * Функция смены класса для hero
   */
  /**
   * Функция смены класса и плавной перестройки градиентов для hero
   */
  (function () {
    const svgEls = document.querySelectorAll('.hero__svg');
    const swiperEl = document.querySelector('.hero__slider');
    if (!svgEls.length || !swiperEl) return;

    const THEMES = ['class-blue', 'class-purple', 'class-burgundy', 'class-graffit', 'class-darkblue', 'class-gta'];
    const FALLBACK = THEMES[0];
    const DURATION = 500;

    const presets = {
      default: {
        '#paint0_linear_2053_1213': { x1: -728, y1: -1191.63, x2: -1494.18, y2: -300.773, offsets: [0.29, 1] },
        '#paint1_linear_2053_1213': { x1: 2283.71, y1: 231.927, x2: 1975.76, y2: -377.776, offsets: [0.29, 1] },
        '#paint2_linear_2053_1213': { x1: 2277.6, y1: 31.8589, x2: 2183.3, y2: -644.66, offsets: [0.29, 1] },
        '#paint3_linear_2053_1213': { x1: 0.874827, y1: 515.077, x2: 308.824, y2: 1124.78, offsets: [0.29, 1] },
      },
      modified: {
        '#paint0_linear_2053_1213': { x1: -728, y1: -1191.63, x2: -1295.85, y2: -113.382, offsets: [0, 0.609667] },
        '#paint1_linear_2053_1213': { x1: 2283.71, y1: 231.927, x2: 1933.76, y2: -159.432, offsets: [0.346154, 1] },
        '#paint2_linear_2053_1213': { x1: 2277.6, y1: 31.8589, x2: 2183.3, y2: -644.66, offsets: [0.548077, 1] },
        '#paint3_linear_2053_1213': { x1: 0.869976, y1: 515.077, x2: 366.215, y2: 992.606, offsets: [0.466346, 1] },
      },
    };

    const lerp = (start, end, t) => start + (end - start) * t;
    const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    const controllers = Array.from(svgEls).map((svg) => {
      let lastModState = null;
      let rafId = null;
      const currentValues = {};
      const gradNodes = {};

      Object.keys(presets.default).forEach((id) => {
        const grad = svg.querySelector(id);
        if (!grad) return;
        gradNodes[id] = { el: grad, stops: Array.from(grad.querySelectorAll('stop')) };
        currentValues[id] = JSON.parse(JSON.stringify(presets.default[id]));
      });

      const render = (values) => {
        Object.keys(gradNodes).forEach((id) => {
          const { el, stops } = gradNodes[id];
          const val = values[id];
          el.setAttribute('x1', val.x1.toFixed(4));
          el.setAttribute('y1', val.y1.toFixed(4));
          el.setAttribute('x2', val.x2.toFixed(4));
          el.setAttribute('y2', val.y2.toFixed(4));

          stops.forEach((stop, i) => {
            if (val.offsets[i] !== undefined) {
              const num = Number(val.offsets[i].toFixed(6));
              stop.setAttribute('offset', String(num));
              if (stop.offset && typeof stop.offset.baseVal === 'number') stop.offset.baseVal = num;
            }
          });
        });
      };

      const update = (isModified, instant = false) => {
        if (isModified === lastModState) return;
        lastModState = isModified;
        const target = isModified ? presets.modified : presets.default;

        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        if (instant) {
          Object.keys(target).forEach((id) => { currentValues[id] = JSON.parse(JSON.stringify(target[id])); });
          render(currentValues);
          return;
        }

        const start = JSON.parse(JSON.stringify(currentValues));
        const startTime = performance.now();

        const step = (now) => {
          const raw = Math.min(1, (now - startTime) / DURATION);
          const p = easeInOut(raw);

          Object.keys(gradNodes).forEach((id) => {
            const s = start[id], e = target[id], c = currentValues[id];
            c.x1 = lerp(s.x1, e.x1, p);
            c.y1 = lerp(s.y1, e.y1, p);
            c.x2 = lerp(s.x2, e.x2, p);
            c.y2 = lerp(s.y2, e.y2, p);
            c.offsets = s.offsets.map((so, idx) => lerp(so, e.offsets[idx], p));
          });

          render(currentValues);
          rafId = raw < 1 ? requestAnimationFrame(step) : null;
        };

        rafId = requestAnimationFrame(step);
      };

      return { svg, update };
    });

    let activeTheme = null;
    let attempts = 0;

    const applyTheme = (realIndex, instant = false) => {
      const nextTheme = THEMES[realIndex] ?? FALLBACK;
      const isModified = nextTheme === 'class-darkblue' || nextTheme === 'class-gta';

      controllers.forEach(({ svg, update }) => {
        if (nextTheme !== activeTheme) {
          if (activeTheme) svg.classList.remove(activeTheme);
          else svg.classList.remove(...THEMES);
          svg.classList.add(nextTheme);
        }
        update(isModified, instant);
      });

      activeTheme = nextTheme;
    };

    const waitForSwiper = () => {
      if (swiperEl.swiper) {
        applyTheme(swiperEl.swiper.realIndex, true);
        swiperEl.swiper.on('slideChange', () => applyTheme(swiperEl.swiper.realIndex, false));
        return;
      }
      if (++attempts < 60) setTimeout(waitForSwiper, 50);
    };

    waitForSwiper();
  })();

  /**
   * Функция для проигрывания видео-иконки при наведении
   */
  (function () {
    const jsVideoItems = document.querySelectorAll('.js-video-item');
    if (!jsVideoItems.length) return;

    jsVideoItems.forEach(iconVideoItem => {
      const jsVideo = iconVideoItem.querySelector('.js-video');
      if (!jsVideo) return;

      let isPlaying = false;

      jsVideo.muted = true;
      jsVideo.loop = false;

      iconVideoItem.addEventListener('mouseenter', () => {
        if (isPlaying) return;
        isPlaying = true;

        const playPromise = jsVideo.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            isPlaying = false;
          });
        }
      });

      jsVideo.addEventListener('ended', () => {
        jsVideo.currentTime = 0;
        isPlaying = false;
      });
    });
  })();

  /**
   * Функция для смены картинки для карточек товаров
   */
  // (function () {
  //   const cards = document.querySelectorAll('[data-gallery]');
  //   if (!cards.length) return;

  //   cards.forEach((card) => {
  //     const cover = card.querySelector('.card__item-cover');
  //     const imgs = card.querySelectorAll('.card__item-img');
  //     const dotsEl = card.querySelector('.card__item-dots');

  //     if (!cover || imgs.length <= 1) return; // нечего листать

  //     const total = imgs.length;
  //     let current = 0;

  //     // Генерируем полоски-индикаторы (даже если скрыты)
  //     if (dotsEl) {
  //       imgs.forEach((_, i) => {
  //         const dot = document.createElement('span');
  //         dot.className = 'card__item-dot' + (i === 0 ? ' is-active' : '');
  //         dotsEl.appendChild(dot);
  //       });
  //     }
  //     const dots = dotsEl ? dotsEl.querySelectorAll('.card__item-dot') : [];

  //     // Показать картинку по индексу (с зацикливанием по кругу)
  //     function show(index) {
  //       // Безопасный modulo: -1 -> последняя, total -> первая
  //       index = ((index % total) + total) % total;

  //       if (index === current) return;

  //       imgs[current].classList.remove('is-active');
  //       imgs[index].classList.add('is-active');

  //       if (dots.length) {
  //         dots[current]?.classList.remove('is-active');
  //         dots[index]?.classList.add('is-active');
  //       }

  //       current = index;
  //     }

  //     // ДЕСКТОП: переключение по зонам наведения
  //     const isTouch = window.matchMedia('(hover: none)').matches;

  //     if (!isTouch) {
  //       cover.addEventListener('mousemove', (e) => {
  //         const rect = cover.getBoundingClientRect();
  //         const x = e.clientX - rect.left;
  //         const zone = Math.floor((x / rect.width) * total);
  //         // на десктопе зоны НЕ зацикливаем - ограничиваем краями
  //         show(Math.min(Math.max(zone, 0), total - 1));
  //       });

  //       let leaveTimer;
  //       cover.addEventListener('mouseleave', () => {
  //         leaveTimer = setTimeout(() => show(0), 1000);
  //       });
  //       cover.addEventListener('mouseenter', () => clearTimeout(leaveTimer));
  //     }

  //     // МОБИЛА: бесконечный свайп по картинке
  //     // Слушаем горизонтальный жест и не отдаём его внешнему Swiper.
  //     let startX = 0;
  //     let startY = 0;
  //     let tracking = false;

  //     cover.addEventListener('touchstart', (e) => {
  //       startX = e.touches[0].clientX;
  //       startY = e.touches[0].clientY;
  //       tracking = true;
  //     }, { passive: true });

  //     // Глушим ГОРИЗОНТАЛЬНЫЙ жест для внешнего Swiper, вертикаль пропускаем (скролл страницы)
  //     cover.addEventListener('touchmove', (e) => {
  //       if (!tracking) return;
  //       const dx = Math.abs(e.touches[0].clientX - startX);
  //       const dy = Math.abs(e.touches[0].clientY - startY);
  //       if (dx > dy) e.stopPropagation();
  //     }, { passive: true });

  //     cover.addEventListener('touchend', (e) => {
  //       if (!tracking) return;
  //       tracking = false;

  //       const diffX = e.changedTouches[0].clientX - startX;
  //       const diffY = e.changedTouches[0].clientY - startY;

  //       // Игнорируем вертикальные и мелкие движения
  //       if (Math.abs(diffX) < 30 || Math.abs(diffX) < Math.abs(diffY)) return;

  //       // Бесконечность: show() сам завернёт по кругу
  //       if (diffX < 0) show(current + 1); // влево -> вперёд (с последней на первую)
  //       else show(current - 1);           // вправо -> назад (с первой на последнюю)
  //     }, { passive: true });
  //   });
  // })();

  (function () {
    // Флаг-метка, чтобы не инициализировать одну и ту же карточку дважды
    const INIT_ATTR = 'data-gallery-init';

    function initCard(card) {
      if (card.hasAttribute(INIT_ATTR)) return;
      card.setAttribute(INIT_ATTR, 'true');

      const cover = card.querySelector('.card__item-cover');
      const imgs = card.querySelectorAll('.card__item-img');
      const dotsEl = card.querySelector('.card__item-dots');

      if (!cover || imgs.length <= 1) return;

      const total = imgs.length;
      let current = 0;

      if (dotsEl) {
        imgs.forEach((_, i) => {
          const dot = document.createElement('span');
          dot.className = 'card__item-dot' + (i === 0 ? ' is-active' : '');
          dotsEl.appendChild(dot);
        });
      }
      const dots = dotsEl ? dotsEl.querySelectorAll('.card__item-dot') : [];

      function show(index) {
        index = ((index % total) + total) % total;
        if (index === current) return;

        imgs[current].classList.remove('is-active');
        imgs[index].classList.add('is-active');

        if (dots.length) {
          dots[current]?.classList.remove('is-active');
          dots[index]?.classList.add('is-active');
        }

        current = index;
      }

      const isTouch = window.matchMedia('(hover: none)').matches;

      if (!isTouch) {
        cover.addEventListener('mousemove', (e) => {
          const rect = cover.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const zone = Math.floor((x / rect.width) * total);
          show(Math.min(Math.max(zone, 0), total - 1));
        });

        let leaveTimer;
        cover.addEventListener('mouseleave', () => {
          leaveTimer = setTimeout(() => show(0), 1000);
        });
        cover.addEventListener('mouseenter', () => clearTimeout(leaveTimer));
      }

      let startX = 0;
      let startY = 0;
      let tracking = false;

      cover.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      cover.addEventListener('touchmove', (e) => {
        if (!tracking) return;
        const dx = Math.abs(e.touches[0].clientX - startX);
        const dy = Math.abs(e.touches[0].clientY - startY);
        if (dx > dy) e.stopPropagation();
      }, { passive: true });

      cover.addEventListener('touchend', (e) => {
        if (!tracking) return;
        tracking = false;

        const diffX = e.changedTouches[0].clientX - startX;
        const diffY = e.changedTouches[0].clientY - startY;

        if (Math.abs(diffX) < 30 || Math.abs(diffX) < Math.abs(diffY)) return;

        if (diffX < 0) show(current + 1);
        else show(current - 1);
      }, { passive: true });
    }

    // 1. Инициализируем карточки, которые уже есть в DOM
    document.querySelectorAll('[data-gallery]').forEach(initCard);

    // 2. Следим за появлением новых карточек в DOM
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          // Проверяем только элементы (пропускаем текстовые узлы)
          if (node.nodeType !== Node.ELEMENT_NODE) return;

          // Если сам добавленный элемент является карточкой
          if (node.matches('[data-gallery]')) {
            initCard(node);
          }

          // Ищем карточки внутри добавленного элемента (например, если вставили контейнер с карточками)
          node.querySelectorAll('[data-gallery]').forEach(initCard);
        });
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  })();

  /**
   * Функция для кнопок контроля внутри карточки
   */
  (function () {
    document.addEventListener('click', (e) => {
      // Ищем кнопку - сработает даже при клике по вложенным элементам (иконка, span)
      const btn = e.target.closest('.item-btn--js');
      if (!btn) return;

      // toggle сам добавит класс, если его нет, и уберёт, если есть
      btn.classList.toggle('is-active');
    });
  })();

  (function () {
    const searchInputs = Array.from(document.querySelectorAll('.form-search'));
    if (!searchInputs.length) return;

    const htmlEl = document.documentElement;
    const desktopQuery = window.matchMedia('(min-width: 601px)');

    const checkSearchState = () => {
      let isAnyFocused = false;

      searchInputs.forEach((input) => {
        const isFilled = input.value.trim() !== '';
        input.classList.toggle('filled', isFilled);

        if (document.activeElement === input) {
          isAnyFocused = true;
        }
      });

      const shouldActivateOverlay = desktopQuery.matches && isAnyFocused;
      htmlEl.classList.toggle('overlay--active', shouldActivateOverlay);
    };

    searchInputs.forEach((input) => {
      input.addEventListener('focus', checkSearchState);
      input.addEventListener('blur', checkSearchState);
      input.addEventListener('input', checkSearchState);
    });

    desktopQuery.addEventListener('change', checkSearchState);

    checkSearchState();
  })();

  (function () {
    const sliders = document.querySelectorAll('.compare__scroll');
    if (!sliders.length) return;

    sliders.forEach((slider) => {
      let isDown = false;
      let startX;
      let scrollLeft;
      let isDragging = false;

      slider.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        isDown = true;
        isDragging = false;
        slider.classList.add('is-grabbing');
        startX = e.pageX - slider.offsetLeft;
        scrollLeft = slider.scrollLeft;
      });

      slider.addEventListener('mouseleave', () => {
        isDown = false;
        slider.classList.remove('is-grabbing');
      });

      slider.addEventListener('mouseup', () => {
        isDown = false;
        slider.classList.remove('is-grabbing');
      });

      slider.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - slider.offsetLeft;
        const walk = (x - startX) * 1.5;

        if (Math.abs(x - startX) > 5) {
          isDragging = true;
        }

        slider.scrollLeft = scrollLeft - walk;
      });

      slider.addEventListener('click', (e) => {
        if (isDragging) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);
    });
  })();

  /**
   * Функция лупы для карточки товара
   */
  (function () {
    const coverBody = document.querySelector('.product__cover-body');
    if (!coverBody) return;

    const desktopQuery = window.matchMedia('(min-width: 601px) and (hover: hover)');

    const SCALE = 2;
    const ignoreSelector =
      '.product__cover-btns, .product__cover-loop, .zoom-btn, .swiper-button-prev, .swiper-button-next, button';
    const smoothTransition = 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)';

    let rect = null;
    let activeImg = null;
    let imgWidth = 0;
    let imgHeight = 0;

    let isZooming = false;
    let rafId = null;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let currentScale = 1;

    const stopAnimation = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const resetAllImages = () => {
      stopAnimation();
      if (!isZooming && !activeImg) return;

      isZooming = false;
      coverBody.classList.remove('is-zooming');

      coverBody.querySelectorAll('.product__slide-img img').forEach((img) => {
        img.style.transition = smoothTransition;
        img.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      });

      activeImg = null;
      rect = null;
      currentScale = 1;
    };

    const render = () => {
      if (!isZooming || !activeImg) {
        rafId = null;
        return;
      }

      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;
      currentScale += (SCALE - currentScale) * 0.22;

      const roundedX = Math.round(currentX * 10) / 10;
      const roundedY = Math.round(currentY * 10) / 10;
      const roundedScale = Math.round(currentScale * 1000) / 1000;

      activeImg.style.transform = `translate3d(${roundedX}px, ${roundedY}px, 0) scale(${roundedScale})`;

      const isMoving =
        Math.abs(targetX - currentX) > 0.1 ||
        Math.abs(targetY - currentY) > 0.1 ||
        Math.abs(SCALE - currentScale) > 0.002;

      if (isMoving) {
        rafId = requestAnimationFrame(render);
      } else {
        activeImg.style.transform = `translate3d(${Math.round(targetX)}px, ${Math.round(targetY)}px, 0) scale(${SCALE})`;
        currentScale = SCALE;
        rafId = null;
      }
    };

    const handleMouseMove = (e) => {
      if (!desktopQuery.matches) return;

      if (e.target.closest(ignoreSelector)) {
        if (isZooming) resetAllImages();
        return;
      }

      const activeSlide = coverBody.querySelector('.swiper-slide-active') || coverBody;
      const currentImg = activeSlide.querySelector('.product__slide-img img');
      if (!currentImg) return;

      if (!isZooming || currentImg !== activeImg || !rect) {
        if (activeImg && activeImg !== currentImg) {
          activeImg.style.transition = smoothTransition;
          activeImg.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
        }

        isZooming = true;
        coverBody.classList.add('is-zooming');
        activeImg = currentImg;

        rect = coverBody.getBoundingClientRect();
        imgWidth = activeImg.offsetWidth;
        imgHeight = activeImg.offsetHeight;

        activeImg.style.transition = 'none';
        currentX = 0;
        currentY = 0;
        currentScale = 1;
      }

      const ratioX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ratioY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      targetX = -ratioX * imgWidth * (SCALE - 1);
      targetY = -ratioY * imgHeight * (SCALE - 1);

      if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    };

    coverBody.addEventListener('mousemove', handleMouseMove, { passive: true });
    coverBody.addEventListener('mouseleave', resetAllImages, { passive: true });

    window.addEventListener(
      'resize',
      () => {
        rect = null;
        if (!desktopQuery.matches) resetAllImages();
      },
      { passive: true }
    );

    window.addEventListener(
      'scroll',
      () => {
        if (isZooming) rect = coverBody.getBoundingClientRect();
      },
      { passive: true }
    );
  })();

  /**
   * Функция для скролла в самый верх
   */
  (function () {
    const scrollTopBtn = document.getElementById('scrollTop');
    if (!scrollTopBtn) return;

    let isVisible = false;
    let ticking = false;
    let viewportHeight = window.innerHeight;

    const update = () => {
      const shouldBeVisible = window.scrollY >= viewportHeight;

      // Трогаем DOM только в момент реального изменения состояния
      if (shouldBeVisible !== isVisible) {
        isVisible = shouldBeVisible;
        scrollTopBtn.classList.toggle('scroll-top--visible', isVisible);
      }
      ticking = false;
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          requestAnimationFrame(update);
          ticking = true;
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'resize',
      () => {
        viewportHeight = window.innerHeight;
      },
      { passive: true }
    );

    update();
  })();

  /**
   * Анимация текста
   */
  gsap.utils.toArray('[data-split="lines"]').forEach(dataSplitLines => {
    const textSplits = dataSplitLines.querySelectorAll('h1, h2, p');

    const isMobile = window.innerWidth < 600;
    const animSettings = {
      duration: isMobile ? 0.2 : 0.3, // на мобилке дольше
      stagger: isMobile ? 0.1 : 0.1  // на мобилке задержка больше
    };

    textSplits.forEach(textSplit => {

      if (isMobile) {
        const brs = textSplit.querySelectorAll('br');
        brs.forEach(br => br.remove());
      }

      if (textSplit && !isMobile) SplitText.create(textSplit, {
        type: "words,lines",
        mask: "lines",
        linesClass: "line",
        autoSplit: true,
        onSplit: inst => gsap.from(inst.lines, {
          yPercent: 120,
          duration: animSettings.duration,
          stagger: animSettings.stagger,
          scrollTrigger: {
            trigger: dataSplitLines,
            start: "top 95%",
            end: "bottom top",
          }
        })
      });

    });
  });

  gsap.utils.toArray('[data-split="text"]').forEach(dataSplitText => {
    const isMobile = window.innerWidth < 600;
    const textSplit = dataSplitText.querySelectorAll('*');
    if (textSplit && !isMobile) SplitText.create(textSplit, {
      type: "words",
      aria: "hidden",
      onSplit: split => gsap.from(split.words, {
        opacity: 0,
        // duration: 0.3,
        duration: isMobile ? 0.2 : 0.3,
        // stagger: 0.05,
        stagger: isMobile ? 0.03 : 0.05,
        ease: "sine.out",
        scrollTrigger: {
          trigger: dataSplitText,
          start: "top 95%",
          end: "bottom top",
        }
      })
    });
  });

  /**
   * Анимация блоков
   */
  (function () {
    const isMobile = window.innerWidth < 600;

    if (!isMobile) {
      const animItems = document.querySelectorAll('.anim-items')
      animItems.forEach(items => {
        const item = items.querySelectorAll('.anim-item')
        gsap.from(item, {

          // Начальное состояние: уменьшены и прозрачны
          scale: 0.8,
          opacity: 0,

          // Настройки появления по очереди
          stagger: {
            each: 0.1, // задержка 0.2 сек между каждым айтемом
            from: "start" // начинаем с первого в DOM
          },

          duration: 0.8,
          ease: "back.out(1.7)", // пружинистый эффект в конце увеличения

          // Настройка скролла
          scrollTrigger: {
            trigger: items, // Родитель всей сетки (замените на ваш класс)
            start: "top 90%", // Анимация начнется, когда верх блока достигнет 85% высоты экрана
            // toggleActions: "play none none none" // Проигрывать при скролле вниз, откатывать при скролле вверх

            onEnter: () => items.classList.add('anim-animated'),
          }
        });
      });
    }
  })();

  (function () {
    const uslugiItems = document.querySelector('.uslugi__items');
    if (!uslugiItems || typeof gsap === 'undefined') return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 600px)', () => {
      const cards = uslugiItems.querySelectorAll('.uslugi__item');
      let isInViewport = false;
      let isIntroDone = false;

      // Хранилище для чистой остановки парения 1-й карточки
      let floatTweens = [];
      let isCard1Hovered = false;
      let resumeTimer = null;

      const stopFloating = () => {
        if (resumeTimer) {
          resumeTimer.kill();
          resumeTimer = null;
        }
        floatTweens.forEach(t => t.kill());
        floatTweens = [];
      };

      const startFloating = () => {
        if (!isInViewport || !isIntroDone || isCard1Hovered) return;
        stopFloating();

        const img1 = cards[0]?.querySelector('.uslugi__item-img--1-1');
        const img2 = cards[0]?.querySelector('.uslugi__item-img--1-2');
        if (!img1 || !img2) return;

        // Легкое GPU-парение без лишних прослоек quickTo
        floatTweens.push(
          gsap.to(img1, {
            y: -8,
            rotation: -43.5,
            duration: 2.6,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
          }),
          gsap.to(img2, {
            y: 6,
            rotation: -61.5,
            duration: 3.1,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
          })
        );
      };

      // Контроль видимости блока: останавливаем фоновую анимацию, когда блок вне экрана
      ScrollTrigger.create({
        trigger: uslugiItems,
        start: 'top bottom',
        end: 'bottom top',
        onEnter: () => {
          isInViewport = true;
          startFloating();
        },
        onEnterBack: () => {
          isInViewport = true;
          startFloating();
        },
        onLeave: () => {
          isInViewport = false;
          stopFloating();
        },
        onLeaveBack: () => {
          isInViewport = false;
          stopFloating();
        }
      });

      // Инициализация интерактивного отталкивания с rAF-троттлингом
      const initHover = () => {
        isIntroDone = true;
        startFloating();

        // === 1-Я КАРТОЧКА ===
        if (cards[0]) {
          const card1 = cards[0];
          const img1 = card1.querySelector('.uslugi__item-img--1-1');
          const img2 = card1.querySelector('.uslugi__item-img--1-2');

          if (img1 && img2) {
            gsap.set([img1, img2], { force3D: true });

            const xTo1 = gsap.quickTo(img1, 'x', { duration: 0.8, ease: 'power2.out' });
            const yTo1 = gsap.quickTo(img1, 'y', { duration: 0.8, ease: 'power2.out' });
            const rotTo1 = gsap.quickTo(img1, 'rotation', { duration: 0.9, ease: 'power2.out' });

            const xTo2 = gsap.quickTo(img2, 'x', { duration: 0.95, ease: 'power2.out' });
            const yTo2 = gsap.quickTo(img2, 'y', { duration: 0.95, ease: 'power2.out' });
            const rotTo2 = gsap.quickTo(img2, 'rotation', { duration: 1.05, ease: 'power2.out' });

            let rect = null;
            let rafPending = false;
            let lastEvent = null;

            card1.addEventListener('mouseenter', () => {
              isCard1Hovered = true;
              rect = card1.getBoundingClientRect();
              stopFloating();
            });

            card1.addEventListener('mousemove', (e) => {
              lastEvent = e;
              if (rafPending) return;
              rafPending = true;

              requestAnimationFrame(() => {
                rafPending = false;
                if (!isCard1Hovered || !lastEvent) return;
                if (!rect) rect = card1.getBoundingClientRect();

                const normX = ((lastEvent.clientX - rect.left) / rect.width - 0.5) * 2;
                const normY = ((lastEvent.clientY - rect.top) / rect.height - 0.5) * 2;

                xTo1(-normX * 26);
                yTo1(-normY * 26);
                rotTo1(-42 - normX * 4);

                xTo2(-normX * 14);
                yTo2(-normY * 14);
                rotTo2(-64 + normX * 4);
              });
            }, { passive: true });

            card1.addEventListener('mouseleave', () => {
              isCard1Hovered = false;
              rect = null;
              lastEvent = null;

              xTo1(0);
              yTo1(0);
              rotTo1(-45);

              xTo2(0);
              yTo2(0);
              rotTo2(-60);

              resumeTimer = gsap.delayedCall(0.85, startFloating);
            });
          }
        }

        // === 2-Я И 3-Я КАРТОЧКИ ===
        const otherCards = [
          { card: cards[1], selector: '.uslugi__item-img--2', strength: 22, baseRot: 0, rotFactor: 2.5 },
          { card: cards[2], selector: '.uslugi__item-img--3', strength: 22, baseRot: -27.42, rotFactor: 3 }
        ];

        otherCards.forEach(({ card, selector, strength, baseRot, rotFactor }) => {
          if (!card) return;
          const img = card.querySelector(selector);
          if (!img) return;

          gsap.set(img, { force3D: true });

          const xTo = gsap.quickTo(img, 'x', { duration: 0.85, ease: 'power2.out' });
          const yTo = gsap.quickTo(img, 'y', { duration: 0.85, ease: 'power2.out' });
          const rotTo = gsap.quickTo(img, 'rotation', { duration: 0.95, ease: 'power2.out' });

          let rect = null;
          let rafPending = false;
          let lastEvent = null;

          card.addEventListener('mouseenter', () => {
            rect = card.getBoundingClientRect();
          });

          card.addEventListener('mousemove', (e) => {
            lastEvent = e;
            if (rafPending) return;
            rafPending = true;

            requestAnimationFrame(() => {
              rafPending = false;
              if (!rect || !lastEvent) return;

              const normX = ((lastEvent.clientX - rect.left) / rect.width - 0.5) * 2;
              const normY = ((lastEvent.clientY - rect.top) / rect.height - 0.5) * 2;

              xTo(-normX * strength);
              yTo(-normY * strength);
              rotTo(baseRot - normX * rotFactor);
            });
          }, { passive: true });

          card.addEventListener('mouseleave', () => {
            rect = null;
            lastEvent = null;
            xTo(0);
            yTo(0);
            rotTo(baseRot);
          });
        });
      };

      // === СТАРТОВОЕ ПОЯВЛЕНИЕ ===
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: uslugiItems,
          start: 'top 90%',
          once: true
        },
        onComplete: initHover
      });

      tl.from('.uslugi__item-img--1-2', {
        x: 60, y: 80, rotation: '+=10', opacity: 0, duration: 0.85, ease: 'power3.out'
      }, 0.25)
        .from('.uslugi__item-img--1-1', {
          x: 70, y: 90, rotation: '+=12', opacity: 0, duration: 0.9, ease: 'power3.out'
        }, 0.4)
        .from('.uslugi__item-img--2', {
          y: 85, opacity: 0, duration: 0.85, ease: 'power3.out'
        }, 0.35)
        .from('.uslugi__item-img--3', {
          x: 75, y: -55, rotation: '+=8', opacity: 0, duration: 0.85, ease: 'power3.out'
        }, 0.45);
    });
  })();

  /**
   * Инициализация слайдера
   */
  (function swiperWrapper() {

    if (!document.querySelector('.swiper')) return;

    const globalImpulseOptions = {
      // Максимальный интервал между кликами в мс который считается быстрым
      fastClickDelay: 200,

      // Насколько сильно каждый быстрый клик увеличивает импульс
      // Формула: impulse += (fastClickDelay - delta) * accelerationFactor
      accelerationFactor: 0.23,

      // Коэффициент затухания импульса (0-1), теряет 15% каждые 40мс
      friction: 0.85,

      // Верхняя граница импульса, итоговый шаг = 1 + round(impulse)
      maxExtraSteps: 2,

      // Как часто пересчитывается затухание в мс, ~2-3 кадра при 60fps
      decayInterval: 40,
    };

    const slidersConfig = [
      {
        sliderSelector: '.hero__slider',
        highlight: false,
        thumbs: {
          sliderSelector: '.hero__cover-slider',
          highlight: false,
          swiperOptions: {
            slidesPerGroup: 1,
            slidesPerView: 1,
            spaceBetween: 0,
            speed: 1000,
            grabCursor: false,
            loop: true,
            touchRatio: 1.6,
            resistance: true,
            resistanceRatio: 0.4,
            centeredSlides: false,
            centeredSlidesBounds: true,
            simulateTouch: true,
            direction: 'horizontal',
            touchStartPreventDefault: true,
            touchMoveStopPropagation: true,
            threshold: 8,
            touchAngle: 25,
            watchOverflow: true,
            freeMode: false,

            effect: 'fade',
            fadeEffect: {
              crossFade: true,
            },
            // effect: 'flip',
            // flipEffect: {
            //   slideShadows: false,
            //   limitRotation: true,
            // },
            autoplay: false,
            mousewheel: false,
            pagination: false,
            navigation: false,
            noSwipingClass: 'swiper-no-swiping',
          },
        },
        swiperOptions: {
          slidesPerGroup: 1,
          slidesPerView: 1,
          spaceBetween: 100,
          speed: 1000,
          grabCursor: true,
          loop: true,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          freeMode: false,
          effect: 'fade',
          fadeEffect: {
            crossFade: true,
          },
          autoplay: {
            delay: 5000,
            disableOnInteraction: false,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          pagination: {
            el: '.hero-swiper-pagination',
            clickable: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 1,
              slidesPerView: 1,
              spaceBetween: 240,
            },
          }
        },
      },
      // {
      //   sliderSelector: '.facts__slider',
      //   prevSelector: '.facts-button-prev',
      //   nextSelector: '.facts-button-next',
      //   clipEffect: true,
      //   highlight: false,
      //   swiperOptions: {
      //     slidesPerGroup: 1,
      //     slidesPerView: 1,
      //     spaceBetween: 0,
      //     speed: 500,
      //     grabCursor: true,
      //     loop: false,
      //     touchRatio: 1.6,
      //     resistance: true,
      //     resistanceRatio: 0.4,
      //     centeredSlides: false,
      //     centeredSlidesBounds: true,
      //     simulateTouch: true,
      //     direction: 'horizontal',
      //     touchStartPreventDefault: true,
      //     touchMoveStopPropagation: true,
      //     threshold: 8,
      //     touchAngle: 25,
      //     watchOverflow: true,
      //     navigation: false,
      //     allowTouchMove: false,
      //     pagination: {
      //       el: '.facts-swiper-pagination',
      //       clickable: true,
      //       renderBullet: function (index, className) {
      //         return `<span class="${className}" data-index="${index}"></span>`;
      //       }
      //     },
      //     freeMode: false,
      //     mousewheel: {
      //       forceToAxis: true,
      //       sensitivity: 1,
      //       releaseOnEdges: true,
      //     },
      //     breakpoints: {
      //       601: {
      //         pagination: {
      //           el: '.facts-swiper-pagination',
      //           clickable: true,
      //           renderBullet: function (index, className) {
      //             return `<span class="${className}" data-index="${index}"></span>`;
      //           }
      //         },
      //       },
      //     },
      //   },
      // },
      {
        sliderSelector: '.novelty__slider',
        prevSelector: '.novelty-button-prev',
        nextSelector: '.novelty-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 6,
              slidesPerView: 6,
              spaceBetween: 20,
              pagination: {
                el: '.swiper-pagination',
                clickable: true,
                renderBullet: function (index, className) {
                  return `<span class="${className}" data-index="${index}"></span>`;
                }
              },
            },
          },
        },
      },
      {
        sliderSelector: '.blog__slider',
        prevSelector: '.blog-button-prev',
        nextSelector: '.blog-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 4,
              slidesPerView: 4,
              spaceBetween: 20,
              pagination: {
                el: '.swiper-pagination',
                clickable: true,
                renderBullet: function (index, className) {
                  return `<span class="${className}" data-index="${index}"></span>`;
                }
              },
            },
          },
        },
      },
      // {
      //   sliderSelector: '.brands__slider',
      //   highlight: false,
      //   swiperOptions: {
      //     modules: [Swiper.prototype.modules ? Swiper.prototype.modules.Grid : Swiper.Grid],
      //     direction: 'horizontal',
      //     grid: {
      //       rows: 2,
      //       fill: 'row',
      //     },
      //     slidesPerGroup: 2,
      //     slidesPerView: 2,
      //     spaceBetween: 8,
      //     speed: 500,
      //     grabCursor: true,
      //     loop: true,
      //     touchRatio: 1.6,
      //     resistance: true,
      //     resistanceRatio: 0.4,
      //     centeredSlides: false,
      //     centeredSlidesBounds: true,
      //     simulateTouch: true,
      //     direction: 'horizontal',
      //     touchStartPreventDefault: true,
      //     touchMoveStopPropagation: true,
      //     threshold: 8,
      //     touchAngle: 25,
      //     watchOverflow: true,
      //     freeMode: false,
      //     mousewheel: {
      //       forceToAxis: true,
      //       sensitivity: 1,
      //       releaseOnEdges: true,
      //     },
      //     navigation: false,
      //     breakpoints: {
      //       601: {
      //         slidesPerGroup: 1,
      //         slidesPerView: 6,
      //         spaceBetween: 10,
      //         grid: false,
      //       },
      //     },
      //   },
      // },
      {
        sliderSelector: '.brands__slider',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 1,
          slidesPerView: 'auto',
          spaceBetween: 8,
          speed: 8000,
          loop: true,
          direction: 'horizontal',
          watchOverflow: true,
          allowTouchMove: true,
          simulateTouch: true,
          grabCursor: true,
          mousewheel: true,
          autoplay: {
            delay: 0,
            disableOnInteraction: false,
          },
          freeMode: {
            enabled: true,
            momentum: false,
            sticky: false,
          },
          navigation: false,
          breakpoints: {
            601: {
              spaceBetween: 10,
            },
          },
        },
      },
      {
        sliderSelector: '.topsellers__slider',
        prevSelector: '.topsellers-button-prev',
        nextSelector: '.topsellers-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 6,
              slidesPerView: 6,
              spaceBetween: 20,
              pagination: {
                el: '.swiper-pagination',
                clickable: true,
                renderBullet: function (index, className) {
                  return `<span class="${className}" data-index="${index}"></span>`;
                }
              },
            },
          },
        },
      },
      {
        sliderSelector: '.similar__slider',
        prevSelector: '.similar-button-prev',
        nextSelector: '.similar-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 6,
              slidesPerView: 6,
              spaceBetween: 20,
              pagination: {
                el: '.swiper-pagination',
                clickable: true,
                renderBullet: function (index, className) {
                  return `<span class="${className}" data-index="${index}"></span>`;
                }
              },
            },
          },
        },
      },
      {
        sliderSelector: '.recommended__slider',
        prevSelector: '.recommended-button-prev',
        nextSelector: '.recommended-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 6,
              slidesPerView: 6,
              spaceBetween: 20,
              pagination: {
                el: '.swiper-pagination',
                clickable: true,
                renderBullet: function (index, className) {
                  return `<span class="${className}" data-index="${index}"></span>`;
                }
              },
            },
          },
        },
      },
      {
        sliderSelector: '.reviews__slider',
        prevSelector: '.reviews-button-prev',
        nextSelector: '.reviews-button-next',
        autoSlidesView: true,
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 2,
          slidesPerView: 2,
          spaceBetween: 8,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: false,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          watchSlidesProgress: true,
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
            renderBullet: function (index, className) {
              return `<span class="${className}" data-index="${index}"></span>`;
            }
          },
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
          breakpoints: {
            601: {
              slidesPerGroup: 4,
              slidesPerView: 4,
              spaceBetween: 20,
            },
          },
        },
      },
      {
        sliderSelector: '.category__slider',
        autoSlidesView: true,
        // prevSelector: '.category-button-prev',
        // nextSelector: '.category-button-next',
        highlight: false,
        swiperOptions: {
          slidesPerGroup: 1,
          slidesPerView: 'auto',
          // slidesPerView: 2,
          spaceBetween: 5,
          speed: 500,
          grabCursor: true,
          loop: false,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0,
          // resistanceRatio: 0.4,
          centeredSlides: false,
          // centeredSlidesBounds: false,
          // centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          noSwipingClass: 'swiper-no-swiping',
          freeMode: {
            enabled: true,
            momentum: true,
            momentumRatio: 0.85,
            momentumVelocityRatio: 1,
            momentumBounce: false,
            sticky: false,
            // sticky: true,
          },
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          navigation: false,
        },
      },
      {
        sliderSelector: '.product__slider-big',
        prevSelector: '.product-button-prev',
        nextSelector: '.product-button-next',
        highlight: false,
        thumbs: {
          sliderSelector: '.product__slider-min',
          highlight: false,
          swiperOptions: {
            slidesPerGroup: 1,
            slidesPerView: 5,
            spaceBetween: 10,
            speed: 1000,
            grabCursor: false,
            loop: false,
            touchRatio: 1.6,
            resistance: true,
            resistanceRatio: 0.4,
            centeredSlides: false,
            centeredSlidesBounds: true,
            simulateTouch: true,
            direction: 'horizontal',
            touchStartPreventDefault: true,
            touchMoveStopPropagation: true,
            threshold: 8,
            touchAngle: 25,
            watchOverflow: true,
            freeMode: false,
            autoplay: false,
            mousewheel: false,
            pagination: false,
            navigation: false,
          },
        },
        swiperOptions: {
          slidesPerGroup: 1,
          slidesPerView: 1,
          spaceBetween: 0,
          speed: 1000,
          grabCursor: true,
          loop: true,
          touchRatio: 1.6,
          resistance: true,
          resistanceRatio: 0.4,
          centeredSlides: false,
          centeredSlidesBounds: true,
          simulateTouch: true,
          direction: 'horizontal',
          touchStartPreventDefault: true,
          touchMoveStopPropagation: true,
          threshold: 8,
          touchAngle: 25,
          watchOverflow: true,
          freeMode: false,
          mousewheel: {
            forceToAxis: true,
            sensitivity: 1,
            releaseOnEdges: true,
          },
          pagination: {
            el: '.product-swiper-pagination',
            clickable: true,
          },
          navigation: false,
        },
      },
    ];

    // Инициализируем каждый слайдер из конфига
    slidersConfig.forEach(({ sliderSelector, prevSelector, nextSelector, highlight, thumbs, autoSlidesView, swiperOptions }) => {

      if (!document.querySelector(sliderSelector)) return;

      if (autoSlidesView) {
        applyAutoSlidesView(swiperOptions);
      }

      // Ищем кнопки только если селекторы заданы в конфиге
      // Если prevSelector/nextSelector не указаны - слайдер без кнопок навигации
      const prevEl = prevSelector ? document.querySelector(prevSelector) : null;
      const nextEl = nextSelector ? document.querySelector(nextSelector) : null;

      // ищем highlight-элементы только если в конфиге явно указано highlight: true
      // если false или не указано - передаём null и createHighlight вернёт заглушку
      const fromEl = highlight ? document.querySelector(`${sliderSelector} .slider-highlight--from`) : null;
      const toEl = highlight ? document.querySelector(`${sliderSelector} .slider-highlight--to`) : null;

      if (thumbs) {
        const thumbsEl = document.querySelector(thumbs.sliderSelector);

        if (!thumbsEl) {
          console.warn(`Swiper thumbs: элемент "${thumbs.sliderSelector}" не найден.`);
        } else {
          const thumbsSwiper = new Swiper(thumbs.sliderSelector, thumbs.swiperOptions);

          swiperOptions.thumbs = { swiper: thumbsSwiper };
        }
      }

      const swiper = new Swiper(sliderSelector, swiperOptions);

      // if (swiperOptions.pagination && swiperOptions.pagination.el) {
      //   swiper.on('slideChange', () => {
      //     const paginationEl = swiper.pagination?.el;
      //     if (!paginationEl) return;

      //     const realIndex = swiper.realIndex;
      //     const step = 2.9; // 2.7rem ширина + 0.2rem отступы
      //     const bullets = paginationEl.querySelectorAll('.swiper-pagination-bullet');
      //     const totalBullets = bullets.length;

      //     let translateValue = 0;

      //     // Начинаем двигать карусель только с 3-го буллета (индекс 2)
      //     if (realIndex >= 2) {
      //       // Защита правого края: если мы уперлись в последние 2 слайда, 
      //       // останавливаем карусель, чтобы не показывать пустоту справа
      //       if (realIndex >= totalBullets - 2) {
      //         translateValue = (totalBullets - 5) * -step;
      //       } else {
      //         // Центрируем активный буллет на 3-й позиции (индекс 2)
      //         translateValue = (realIndex - 2) * -step;
      //       }
      //     }

      //     // Защитный фолбек: если слайдов всего меньше 5, карусель вообще не должна двигаться
      //     if (totalBullets <= 5) {
      //       translateValue = 0;
      //     }

      //     // Применяем плавное смещение к каждому буллету
      //     bullets.forEach(bullet => {
      //       bullet.style.transform = `translateX(${translateValue}rem)`;
      //       bullet.style.transition = 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      //     });
      //   });
      // }

      if (swiperOptions.pagination && swiperOptions.pagination.el) {
        const VISIBLE_BULLETS = 7;
        const CENTER_INDEX = Math.floor(VISIBLE_BULLETS / 2);

        const paginationEl = swiper.pagination?.el;

        if (paginationEl) {
          paginationEl.addEventListener('click', (e) => {
            const bullet = e.target.closest('.swiper-pagination-bullet');
            if (!bullet) return;

            e.preventDefault();
            e.stopPropagation();

            const bullets = Array.from(paginationEl.querySelectorAll('.swiper-pagination-bullet'));
            const bulletIndex = bullets.indexOf(bullet);
            if (bulletIndex === -1) return;

            const group = swiper.params.slidesPerGroup || 1;
            const targetIndex = Math.min(bulletIndex * group, swiper.slides.length - 1);

            // Временно отключаем freeMode на момент программного перехода, чтобы Swiper не игнорировал slideTo
            const wasFreeMode = swiper.params.freeMode && swiper.params.freeMode.enabled;
            if (wasFreeMode) {
              swiper.params.freeMode.enabled = false;
            }

            swiper.slideTo(targetIndex, swiper.params.speed || 500);

            if (wasFreeMode) {
              setTimeout(() => {
                if (swiper && !swiper.destroyed && swiper.params.freeMode) {
                  swiper.params.freeMode.enabled = true;
                }
              }, (swiper.params.speed || 500) + 20);
            }
          }, true);
        }

        const updateBulletsPosition = () => {
          const el = swiper.pagination?.el;
          if (!el) return;

          const bullets = Array.from(el.querySelectorAll('.swiper-pagination-bullet'));
          const totalBullets = bullets.length;

          if (totalBullets <= VISIBLE_BULLETS) {
            el.classList.add('is-short');
            bullets.forEach((bullet) => {
              bullet.style.transform = 'translateX(0px)';
            });
            return;
          }

          el.classList.remove('is-short');

          const activeBullet = el.querySelector('.swiper-pagination-bullet-active');
          if (!activeBullet) return;

          const activeIndex = bullets.indexOf(activeBullet);
          const stepPx = bullets[1].offsetLeft - bullets[0].offsetLeft;

          let shiftIndex = 0;

          if (activeIndex > CENTER_INDEX) {
            if (activeIndex >= totalBullets - CENTER_INDEX) {
              shiftIndex = totalBullets - VISIBLE_BULLETS;
            } else {
              shiftIndex = activeIndex - CENTER_INDEX;
            }
          }

          const translatePx = shiftIndex * -stepPx;

          bullets.forEach((bullet) => {
            bullet.style.transform = `translateX(${translatePx}px)`;
          });
        };

        swiper.on('init', updateBulletsPosition);
        swiper.on('slideChange', updateBulletsPosition);
        swiper.on('transitionEnd', updateBulletsPosition);
        swiper.on('resize', updateBulletsPosition);

        updateBulletsPosition();
      }

      // Управление пагинацией через кастомный флаг hidePagination в брейкпоинтах
      initPaginationBreakpoint(swiper);

      // highlight создаём всегда - если элементов нет, вернётся заглушка
      // edgeTracker и navigation получат корректный объект в любом случае
      const highlightInstance = createHighlight(swiper, fromEl, toEl);

      // EdgeTracker подключаем только если slidesPerView больше 1 хотя бы
      // в одном брейкпоинте или в базовых настройках - иначе смысла нет
      const needsEdgeTracker = shouldUseEdgeTracker(swiperOptions);
      const edgeTracker = needsEdgeTracker
        ? createEdgeTracker(swiper, highlightInstance)
        : createEdgeTrackerStub();

      // Навигацию подключаем только если обе кнопки реально найдены в DOM
      if (prevEl || nextEl) {
        createNavigation(swiper, prevEl, nextEl, highlightInstance, edgeTracker);
      }
    });

    function applyAutoSlidesView(swiperOptions) {
      swiperOptions.centeredSlides = false;
      swiperOptions.centeredSlidesBounds = false;
      swiperOptions.roundLengths = true;
      delete swiperOptions.slidesPerGroup;

      if (swiperOptions.freeMode && typeof swiperOptions.freeMode === 'object') {
        swiperOptions.freeMode.sticky = false;
        swiperOptions.freeMode.momentumBounce = false;
      }

      const breakpoints = swiperOptions.breakpoints ?? {};
      Object.values(breakpoints).forEach((bp) => {
        if (bp.slidesPerView === 'auto') {
          bp.centeredSlides = false;
          bp.centeredSlidesBounds = false;
          delete bp.slidesPerGroup;
          if (bp.freeMode && typeof bp.freeMode === 'object') {
            bp.freeMode.sticky = false;
          }
        }
      });

      // Добавляем пересчет при загрузке шрифтов и изменении размеров слайдов
      const userOn = swiperOptions.on ?? {};
      const origInit = userOn.init;

      swiperOptions.on = {
        ...userOn,
        init(swiper) {
          if (typeof origInit === 'function') origInit(swiper);

          const safeUpdate = () => {
            if (!swiper || swiper.destroyed) return;
            swiper.updateSize();
            swiper.updateSlides();
            swiper.updateProgress();
            swiper.updateSlidesClasses();
          };

          // Пересчет после загрузки кастомных шрифтов
          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(safeUpdate);
          }

          // Следим за изменением ширины самой ленты и слайдов
          if (typeof ResizeObserver !== 'undefined' && swiper.wrapperEl) {
            const ro = new ResizeObserver(() => {
              requestAnimationFrame(safeUpdate);
            });
            ro.observe(swiper.wrapperEl);
            swiper.slides.forEach((slide) => ro.observe(slide));

            swiper.on('destroy', () => ro.disconnect());
          }
        },
      };
    }

    // Проверяет нужен ли edgeTracker для данного слайдера.
    // Смотрим на базовый slidesPerView и на все брейкпоинты -
    // если хоть где-то больше 1 (и не 'auto') то tracker нужен
    function shouldUseEdgeTracker(swiperOptions) {
      const base = swiperOptions.slidesPerView;
      if (typeof base === 'number' && base > 1) return true;

      const breakpoints = swiperOptions.breakpoints ?? {};
      return Object.values(breakpoints).some(bp => {
        return typeof bp.slidesPerView === 'number' && bp.slidesPerView > 1;
      });
    }

    // Заглушка edgeTracker для слайдеров где он не нужен (slidesPerView = 1).
    // Возвращает тот же API что и настоящий edgeTracker - navigation не знает разницы
    function createEdgeTrackerStub() {
      return {
        handleEdgeNext: () => false,
        handleEdgePrev: () => false,
        clearVirtual: () => { },
        getVirtualIndex: () => null,
      };
    }

    // Управление видимостью пагинации через кастомный флаг hidePagination.
    // Swiper не умеет включать/выключать пагинацию через breakpoints нативно,
    // поэтому слушаем событие breakpoint и управляем display вручную
    function initPaginationBreakpoint(swiper) {
      const paginationEl = swiper.pagination?.el;
      if (!paginationEl) return;

      function applyVisibility() {
        // currentBreakpointParams содержит параметры активного брейкпоинта
        const params = swiper.currentBreakpointParams ?? {};
        paginationEl.style.display = params.hidePagination === true ? 'none' : '';
      }

      swiper.on('breakpoint', applyVisibility);

      // Проверяем сразу после инициализации - брейкпоинт уже мог сработать
      applyVisibility();
    }

    // Highlight - анимированный фон резинка между слайдами.
    // Если элементов --from и --to нет в DOM - возвращаем заглушку.
    // Заглушка имеет тот же API поэтому edgeTracker работает без изменений
    function createHighlight(swiper, fromEl, toEl) {

      // Нет элементов - возвращаем заглушку с рабочим getGeometry
      // edgeTracker использует getGeometry для расчётов даже без визуала
      if (!fromEl || !toEl) {
        return {
          animateTo: () => { },
          snapInstant: () => { },
          getGeometry: (index) => {
            const slide = swiper.slides[index];
            if (!slide) return null;
            return {
              x: slide.offsetLeft + (swiper.translate ?? 0),
              width: slide.offsetWidth,
            };
          },
          getCurrentX: () => 0,
          getCurrentW: () => 0,
        };
      }

      const DURATION = 320;
      const EASE_OUT = 'cubic-bezier(0.4, 0, 0.2, 1)';
      const EASE_SNAP = 'cubic-bezier(0.34, 1.4, 0.64, 1)';

      let currentX = 0;
      let currentWidth = 0;
      let rafId = null;

      function getGeometry(index) {
        const slide = swiper.slides[index];
        if (!slide) return null;
        return {
          x: slide.offsetLeft + (swiper.translate ?? 0),
          width: slide.offsetWidth,
        };
      }

      function setInstant(el, x, width, visible) {
        el.style.transition = 'none';
        el.style.transform = `translateX(${x}px)`;
        el.style.width = `${width}px`;
        el.classList.toggle('is-visible', visible);
      }

      function setAnimated(el, x, width, duration, easing, visible) {
        el.style.transition = [
          `transform ${duration}ms ${easing}`,
          `width ${duration}ms ${easing}`,
          `opacity ${duration * 0.6}ms ease`,
        ].join(', ');
        el.style.transform = `translateX(${x}px)`;
        el.style.width = `${width}px`;
        el.classList.toggle('is-visible', visible);
      }

      function animateTo(toX, toWidth, dir) {
        if (rafId) cancelAnimationFrame(rafId);

        const fromX = currentX;
        const fromWidth = currentWidth;
        const collapseX = dir === 'next' ? fromX + fromWidth : fromX;
        const startX = dir === 'next' ? toX : toX + toWidth;

        setInstant(fromEl, fromX, fromWidth, true);
        setInstant(toEl, startX, 0, true);

        // Двойной RAF гарантирует что стили шага 1 применены до старта анимации
        rafId = requestAnimationFrame(() => {
          rafId = requestAnimationFrame(() => {
            rafId = null;
            setAnimated(fromEl, collapseX, 0, DURATION, EASE_OUT, false);
            setAnimated(toEl, toX, toWidth, DURATION, EASE_SNAP, true);
          });
        });

        // Фиксируем целевую геометрию сразу - не ждём конца анимации
        // Следующий вызов animateTo возьмёт правильную стартовую точку
        currentX = toX;
        currentWidth = toWidth;
      }

      function snapInstant(index) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        const geo = getGeometry(index);
        if (!geo) return;
        setInstant(fromEl, geo.x, geo.width, true);
        setInstant(toEl, geo.x, 0, false);
        currentX = geo.x;
        currentWidth = geo.width;
      }

      swiper.on('slideChange', () => {
        const curr = swiper.activeIndex;
        const prev = swiper.previousIndex ?? curr;
        const dir = curr >= prev ? 'next' : 'prev';
        const geo = getGeometry(curr);
        if (geo) animateTo(geo.x, geo.width, dir);
      });

      swiper.on('transitionEnd', () => {
        setInstant(fromEl, currentX, currentWidth, true);
        setInstant(toEl, currentX, 0, false);
      });

      swiper.on('setTranslate', () => {
        if (swiper.animating) return;
        const geo = getGeometry(swiper.activeIndex);
        if (!geo) return;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        setInstant(fromEl, geo.x, geo.width, true);
        setInstant(toEl, geo.x, 0, false);
        currentX = geo.x;
        currentWidth = geo.width;
      });

      swiper.on('resize', () => snapInstant(swiper.activeIndex));

      snapInstant(swiper.activeIndex ?? 0);

      return {
        animateTo,
        snapInstant,
        getGeometry,
        getCurrentX: () => currentX,
        getCurrentW: () => currentWidth,
      };
    }


    // EdgeTracker - виртуальный активный слайд когда wrapper упёрся в край.
    // Проблема: при slidesPerView > 1 последние слайды никогда не получают
    // swiper-slide-active потому что wrapper уже не может сдвинуться.
    // Решение: вручную двигаем виртуальный активный по оставшимся слайдам
    function createEdgeTracker(swiper, highlight) {

      const VIRTUAL_CLASS = 'is-virtual-active';
      const BEFORE_EDGE_CLASS = 'is-before-edge';

      let virtualIndex = null;

      function getVisibleIndices() {
        const containerWidth = swiper.width;
        const offset = Math.abs(swiper.translate ?? 0);
        const visible = [];
        swiper.slides.forEach((slide, i) => {
          const left = slide.offsetLeft;
          const right = left + slide.offsetWidth;
          if (right > offset && left < offset + containerWidth) visible.push(i);
        });
        return visible;
      }

      function clearBeforeEdge() {
        swiper.slides.forEach(s => s.classList.remove(BEFORE_EDGE_CLASS));
      }

      function markBeforeEdge() {
        clearBeforeEdge();
        swiper.slides.forEach(s => {
          if (s.classList.contains('swiper-slide-active')) {
            s.classList.add(BEFORE_EDGE_CLASS);
          }
        });
      }

      function clearVirtual() {
        swiper.slides.forEach(s => s.classList.remove(VIRTUAL_CLASS));
        clearBeforeEdge();
        virtualIndex = null;
      }

      function setVirtualActive(index, dir) {
        if (virtualIndex === null) markBeforeEdge();
        swiper.slides.forEach(s => s.classList.remove(VIRTUAL_CLASS));
        virtualIndex = index;
        swiper.slides[index]?.classList.add(VIRTUAL_CLASS);

        // highlight может быть заглушкой - вызываем в любом случае
        const geo = highlight.getGeometry(index);
        if (geo) highlight.animateTo(geo.x, geo.width, dir);
      }

      function handleEdgeNext() {
        if (!swiper.isEnd) return false;
        const visible = getVisibleIndices();
        if (!visible.length) return false;
        const lastVisible = visible[visible.length - 1];
        const current = virtualIndex ?? swiper.activeIndex;
        if (current >= lastVisible) return true;
        setVirtualActive(current + 1, 'next');
        return true;
      }

      function handleEdgePrev() {
        if (virtualIndex === null) return false;
        const current = virtualIndex;
        const realActive = swiper.activeIndex;
        if (current <= realActive) {
          clearVirtual();
          highlight.snapInstant(realActive);
          return false;
        }
        setVirtualActive(current - 1, 'prev');
        return true;
      }

      swiper.on('slideChange', () => {
        if (virtualIndex !== null) clearVirtual();
      });

      swiper.on('fromEdge', () => {
        clearVirtual();
      });

      return {
        handleEdgeNext,
        handleEdgePrev,
        clearVirtual,
        getVirtualIndex: () => virtualIndex,
      };
    }


    // Navigation - кнопки + импульс + disabled состояние.
    // Вызывается только если у слайдера есть обе кнопки навигации.
    // Получает edgeTracker который может быть настоящим или заглушкой
    function createNavigation(swiper, prevEl, nextEl, highlight, edgeTracker) {

      const {
        fastClickDelay = 200,
        accelerationFactor = 0.23,
        friction = 0.85,
        maxExtraSteps = 2,
        decayInterval = 40,
      } = globalImpulseOptions;

      let lastClickTime = 0;
      let lastDirection = null;
      let extraImpulse = 0;
      let decayTimer = null;

      function resetImpulse() {
        extraImpulse = 0;
        lastDirection = null;
        if (decayTimer) clearInterval(decayTimer);
        decayTimer = null;
      }

      function accumulateImpulse(direction) {
        const now = Date.now();
        const delta = now - lastClickTime;

        if (lastDirection !== null && lastDirection !== direction) {
          extraImpulse = 0;
        }

        extraImpulse = delta < fastClickDelay
          ? Math.min(extraImpulse + (fastClickDelay - delta) * accelerationFactor, maxExtraSteps)
          : 0;

        lastClickTime = now;
        lastDirection = direction;

        if (decayTimer) clearInterval(decayTimer);
        decayTimer = setInterval(() => {
          extraImpulse *= friction;
          if (extraImpulse < 0.2) {
            extraImpulse = 0;
            clearInterval(decayTimer);
            decayTimer = null;
          }
        }, decayInterval);
      }

      function getVisibleIndicesForNav() {
        const containerWidth = swiper.width;
        const offset = Math.abs(swiper.translate ?? 0);
        const visible = [];
        swiper.slides.forEach((slide, i) => {
          const left = slide.offsetLeft;
          const right = left + slide.offsetWidth;
          if (right > offset && left < offset + containerWidth) visible.push(i);
        });
        return visible;
      }

      function updateDisabled() {
        if (swiper.params.loop) return;

        const isStart = swiper.isBeginning && edgeTracker.getVirtualIndex() === null;

        let nextBlocked = false;
        if (swiper.isEnd) {
          const virtualIndex = edgeTracker.getVirtualIndex();
          if (virtualIndex === null) {
            nextBlocked = true;
          } else {
            const visible = getVisibleIndicesForNav();
            const lastVisible = visible[visible.length - 1] ?? swiper.activeIndex;
            nextBlocked = virtualIndex >= lastVisible;
          }
        }

        // disabled как свойство а не атрибут - клик всё равно доходит
        // до нашего обработчика даже когда кнопка визуально заблокирована
        // if (prevEl) { prevEl.classList.toggle('swiper-button-disabled', isStart); prevEl.disabled = isStart; }
        // if (nextEl) { nextEl.classList.toggle('swiper-button-disabled', nextBlocked); nextEl.disabled = nextBlocked; }

        if (prevEl) {
          prevEl.classList.toggle('swiper-button-disabled', isStart);
          prevEl.disabled = isStart;
        }
        if (nextEl) {
          nextEl.classList.toggle('swiper-button-disabled', nextBlocked);
          nextEl.disabled = nextBlocked;
        }
      }

      function handle(direction) {
        if (direction === 'next' && edgeTracker.handleEdgeNext()) {
          updateDisabled();
          return;
        }
        if (direction === 'prev' && edgeTracker.handleEdgePrev()) {
          updateDisabled();
          return;
        }

        accumulateImpulse(direction);
        const steps = 1 + Math.round(extraImpulse);

        // if (swiper.params.loop) {
        //   const total = swiper.slides.length - (swiper.loopedSlides ?? 0) * 2;
        //   const curr = swiper.realIndex;
        //   const target = direction === 'next'
        //     ? (curr + steps) % total
        //     : (curr - steps + total) % total;
        //   swiper.slideToLoop(target);
        // }

        if (swiper.params.loop) {
          if (direction === 'next') {
            swiper.slideNext();
          } else {
            swiper.slidePrev();
          }
          return;
        } else {
          const base = swiper.activeIndex;
          const group = swiper.params.slidesPerGroup || 1;
          const stepSlides = steps * group;

          const target = direction === 'next'
            ? Math.min(base + stepSlides, swiper.slides.length - 1)
            : Math.max(base - stepSlides, 0);
          swiper.slideTo(target);
        }

        // if (nextEl) nextEl.addEventListener('click', (e) => {
        //   e.preventDefault();
        //   console.log('next clicked', swiper.realIndex);
        //   handle('next');
        // });

        // console.log('loopedSlides:', swiper.loopedSlides);
        // console.log('slides.length:', swiper.slides.length);

        updateDisabled();
      }

      // Привязываем обработчики кликов
      if (nextEl) nextEl.addEventListener('click', (e) => { e.preventDefault(); handle('next'); });
      if (prevEl) prevEl.addEventListener('click', (e) => { e.preventDefault(); handle('prev'); });

      // Сброс импульса при таче
      swiper.on('touchStart', resetImpulse);

      const updateEvents = [
        'slideChange',
        'resize',
        'setTranslate',
        'transitionEnd',
        'reachBeginning',
        'reachEnd'
      ];

      updateEvents.forEach(event => {
        swiper.on(event, updateDisabled);
      });

      // Очистка при уничтожении слайдера
      swiper.on('destroy', () => {
        if (decayTimer) clearInterval(decayTimer);
        decayTimer = null;
        updateEvents.forEach(event => {
          swiper.off(event, updateDisabled);
        });
      });

      updateDisabled();
    }

    //   if (nextEl) nextEl.addEventListener('click', (e) => { e.preventDefault(); handle('next'); });
    //   if (prevEl) prevEl.addEventListener('click', (e) => { e.preventDefault(); handle('prev'); });

    //   swiper.on('touchStart', resetImpulse);
    //   swiper.on('slideChange', updateDisabled);
    //   swiper.on('resize', updateDisabled);
    //   swiper.on('touchEnd', () => {
    //     const dir = swiper.swipeDirection;
    //     if (dir === 'next') edgeTracker.handleEdgeNext();
    //     else if (dir === 'prev') edgeTracker.handleEdgePrev();
    //     updateDisabled();
    //   });

    //   swiper.on('destroy', () => {
    //     if (decayTimer) clearInterval(decayTimer);
    //     decayTimer = null;
    //   });

    //   updateDisabled();
    // }

    // Можно добавить этот код один раз, чтобы он следил за изменением высоты BODY и обновлял GSAP
    // const ro = new ResizeObserver(() => {
    //   ScrollTrigger.refresh();
    // });
    // ro.observe(document.body);

  })();

  function initClipSlider(selector) {
    const container = document.querySelector(selector);
    if (!container) return null;

    const paginationEl =
      container.querySelector('.facts-swiper-pagination') ||
      document.querySelector('.facts-swiper-pagination');

    const swiper = new Swiper(selector, {
      slidesPerView: 1,
      loop: false,
      speed: 0,
      grabCursor: true,
      allowTouchMove: false,
      init: false,
    });

    const total = () => swiper.slides.length;
    let prevIndex = 0;
    let blocked = false;
    const DURATION = 500;

    function renderBullets() {
      if (!paginationEl) return;
      paginationEl.innerHTML = '';
      for (let i = 0; i < total(); i++) {
        const b = document.createElement('span');
        b.className = 'facts-pagination-bullet';
        b.dataset.index = i;
        if (i === swiper.activeIndex) b.classList.add('facts-pagination-bullet--active');
        paginationEl.appendChild(b);
      }
    }

    function updateBullets() {
      if (!paginationEl) return;
      paginationEl.querySelectorAll('.facts-pagination-bullet').forEach((b, i) => {
        b.classList.toggle('facts-pagination-bullet--active', i === swiper.activeIndex);
      });
    }

    swiper.on('slideChange', () => {
      animate(prevIndex, swiper.activeIndex);
      prevIndex = swiper.activeIndex;
      updateBullets();
    });

    function goTo(index) {
      if (blocked) return;
      const to = ((index % total()) + total()) % total();
      if (to === swiper.activeIndex) return;
      blocked = true;
      setTimeout(() => { blocked = false; }, DURATION);
      swiper.slideTo(to, 0);
    }

    function go(isRight) {
      goTo(swiper.activeIndex + (isRight ? 1 : -1));
    }

    function animate(from, to) {
      if (from === to) return;
      const isRight = to > from || (from === total() - 1 && to === 0);
      const cur = swiper.slides[from];
      const next = swiper.slides[to];
      if (!cur || !next) return;

      cur.classList.remove('s--active', 's--active-prev');

      const nextImg = next.querySelector('img');
      if (nextImg) {
        nextImg.style.transition = 'none';
        nextImg.style.transform = 'scale(1.3)';
        nextImg.getBoundingClientRect();
      }

      next.classList.add('s--active');
      if (!isRight) next.classList.add('s--active-prev');

      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (nextImg) {
          nextImg.style.transition = 'transform 0.5s ease';
          nextImg.style.transform = 'scale(1)';
        }
      }));

      const curImg = cur.querySelector('img');
      if (curImg) {
        curImg.style.transition = 'transform 0.2s ease';
        curImg.style.transform = 'scale(1)';
      }

      container.querySelector('.swiper-slide.s--prev')?.classList.remove('s--prev');
      let prev = to - 1;
      if (prev < 0) prev = total() - 1;
      swiper.slides[prev].classList.add('s--prev');
    }

    let startX = null;
    const THRESHOLD = 50;

    container.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startX = e.clientX;
      container.setPointerCapture?.(e.pointerId);
    }, { passive: true });

    container.addEventListener('pointerup', e => {
      if (startX !== null) {
        const dx = e.clientX - startX;
        if (Math.abs(dx) >= THRESHOLD) go(dx < 0);
      }
      startX = null;
    });

    document.querySelector('.facts-button-next')?.addEventListener('click', () => go(true));
    document.querySelector('.facts-button-prev')?.addEventListener('click', () => go(false));

    if (paginationEl) {
      paginationEl.addEventListener('click', e => {
        const bullet = e.target.closest('[data-index]');
        if (!bullet) return;
        const to = Number(bullet.dataset.index);
        if (!Number.isNaN(to)) goTo(to);
      });
    }

    swiper.slides[0]?.classList.add('s--active');
    swiper.slides[total() - 1]?.classList.add('s--prev');

    swiper.init();
    renderBullets();

    return swiper;
  }

  if (document.querySelector('.facts__slider')) {
    initClipSlider('.facts__slider');
  }

  (function () {
    // Находим абсолютно все блоки фильтров на странице
    const filterBlocks = document.querySelectorAll('.range-filter-block');

    // Функции для форматирования чисел с пробелами
    const formatNumber = (num) => new Intl.NumberFormat('ru-RU').format(num);
    const parseNumber = (str) => Number(str.replace(/\s/g, ''));

    filterBlocks.forEach(block => {
      // Ищем элементы СТРОГО внутри текущего блока, чтобы они не перемешались
      const sliderTrack = block.querySelector('.range-slider-track');
      const inputMin = block.querySelector('.range-input-min');
      const inputMax = block.querySelector('.range-input-max');

      if (!sliderTrack || !inputMin || !inputMax) return;

      // Читаем индивидуальные настройки фильтра из data-атрибутов HTML
      const minLimit = Number(block.dataset.min) || 0;
      const maxLimit = Number(block.dataset.max) || 100000;
      const startMin = Number(block.dataset.startMin) || minLimit;
      const startMax = Number(block.dataset.startMax) || maxLimit;
      const stepVal = Number(block.dataset.step) || 1;

      // Инициализируем noUiSlider для текущего трека
      noUiSlider.create(sliderTrack, {
        start: [startMin, startMax],
        connect: true,
        step: stepVal,
        range: {
          'min': minLimit,
          'max': maxLimit
        }
      });

      // 1. Обновление инпутов и их ширины при движении текущего ползунка
      sliderTrack.noUiSlider.on('update', (values, handle) => {
        const value = Math.round(values[handle]);

        if (handle === 0) {
          inputMin.value = formatNumber(value);
          inputMin.size = Math.max(inputMin.value.length, 1);
        } else {
          inputMax.value = formatNumber(value);
          inputMax.size = Math.max(inputMax.value.length, 1);
        }
      });

      // 2. Логика ручного ввода для минимального инпута текущего блока
      inputMin.addEventListener('change', function () {
        const cleanValue = parseNumber(this.value);
        sliderTrack.noUiSlider.set([cleanValue, null]);
      });

      // 3. Логика ручного ввода для максимального инпута текущего блока
      inputMax.addEventListener('change', function () {
        const cleanValue = parseNumber(this.value);
        sliderTrack.noUiSlider.set([null, cleanValue]);
      });

      // 4. Подгонка размера инпута под текст прямо во время печати
      [inputMin, inputMax].forEach(input => {
        input.addEventListener('input', function () {
          const cleanValue = parseNumber(this.value);
          if (!isNaN(cleanValue) && cleanValue !== 0) {
            this.value = formatNumber(cleanValue);
          }
          this.size = Math.max(this.value.length, 1);
        });
      });
    });

  })();

  (function () {
    // Список всех возможных видов отображения для очистки старых классов
    const viewClasses = ['grid-view', 'list-view'];

    document.addEventListener('click', (event) => {
      // Находим ближайшую кнопку переключения вида
      const btn = event.target.closest('.catalog__control-btns .catalog__control-btn');
      if (!btn) return;

      // Получаем целевой вид из data-view (например, "grid" или "list")
      const newView = btn.getAttribute('data-view');
      if (!newView) return;

      // Находим все блоки на странице, которые должны менять свой вид
      const targets = document.querySelectorAll('[data-view-change]');
      if (!targets.length) return;

      // Проверяем, активен ли уже этот вид (смотрим по первому элементу для защиты от повторного клика)
      if (targets[0].classList.contains(newView)) return;

      // Проходимся циклом по всем целевым блокам на странице
      targets.forEach(target => {
        // 1. Удаляем у каждого блока старые классы отображения
        viewClasses.forEach(viewClass => {
          target.classList.remove(viewClass);
        });

        // 2. Добавляем новый класс отображения текущему блоку
        target.classList.add(newView);
      });

      // 3. Синхронизируем активный класс на кнопках во всех блоках управления
      document.querySelectorAll('.catalog__control-btn').forEach(button => {
        if (button.getAttribute('data-view') === newView) {
          button.classList.add('catalog__control-btn--active');
        } else {
          button.classList.remove('catalog__control-btn--active');
        }
      });
    });
  })();

  /**
   * Раскрытие скрытых тегов в каталоге (показ первых 7 + кнопка "Ещё")
   */
  (function () {
    const tagsContainers = document.querySelectorAll('.catalog__tags');
    if (!tagsContainers.length) return;

    const VISIBLE_LIMIT = 7; // Жесткий лимит в 7 видимых тегов

    tagsContainers.forEach((container) => {
      const allTags = Array.from(container.querySelectorAll('a'));

      // Если тегов 7 или меньше — ничего не скрываем и кнопку не создаем
      if (allTags.length <= VISIBLE_LIMIT) return;

      // Скрываем все теги, начиная с 8-го (индекс 7 и выше)
      allTags.forEach((tag, index) => {
        if (index >= VISIBLE_LIMIT) {
          tag.classList.add('is-hidden');
        }
      });

      // Создаем кнопку с вашим классом tags-more
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'tags-more';
      moreBtn.textContent = 'Ещё';

      // Вставляем кнопку сразу после 7-го тега
      allTags[VISIBLE_LIMIT - 1].after(moreBtn);

      // При клике показываем все скрытые теги и удаляем кнопку
      moreBtn.addEventListener('click', () => {
        allTags.forEach((tag) => tag.classList.remove('is-hidden'));
        moreBtn.remove();
      });
    });
  })();


  (function () {
    const navContainer = document.querySelector('.proizvod__nav');
    if (!navContainer) return;

    navContainer.addEventListener('click', (event) => {
      // Находим ближайшую ссылку <a> внутри нашего меню
      const clickedLink = event.target.closest('a');
      if (!clickedLink) return;

      // Предотвращаем переход по ссылке, если это необходимо (например, для табов)
      // event.preventDefault(); 

      const activeClass = 'nav-is-active';

      // Если по ссылке уже кликнули ранее и она активна - ничего не делаем
      if (clickedLink.classList.contains(activeClass)) return;

      // 1. Находим прошлую активную ссылку СТРОГО внутри этого меню и убираем класс
      const currentActive = navContainer.querySelector(`.${activeClass}`);
      if (currentActive) {
        currentActive.classList.remove(activeClass);
      }

      // 2. Добавляем активный класс текущей нажатой ссылке
      clickedLink.classList.add(activeClass);
    });
  })();

  (function () {
    const navContainers = document.querySelectorAll('.product__content-items');
    if (!navContainers.length) return;

    navContainers.forEach(navContainer => {
      navContainer.addEventListener('click', (event) => {
        // Находим ближайшую ссылку <a> внутри нашего меню
        const clickedLink = event.target.closest('.product__content-item');
        if (!clickedLink) return;

        // Предотвращаем переход по ссылке, если это необходимо (например, для табов)
        // event.preventDefault(); 

        const activeClass = 'is-active';

        // Если по ссылке уже кликнули ранее и она активна - ничего не делаем
        if (clickedLink.classList.contains(activeClass)) return;

        // 1. Находим прошлую активную ссылку СТРОГО внутри этого меню и убираем класс
        const currentActive = navContainer.querySelector(`.${activeClass}`);
        if (currentActive) {
          currentActive.classList.remove(activeClass);
        }

        // 2. Добавляем активный класс текущей нажатой ссылке
        clickedLink.classList.add(activeClass);
      });
    });

  })();

  (function () {
    const navContainers = document.querySelectorAll('.product__color-items');
    if (!navContainers.length) return;

    navContainers.forEach(navContainer => {
      navContainer.addEventListener('click', (event) => {
        // Находим ближайшую ссылку <a> внутри нашего меню
        const clickedLink = event.target.closest('.product__color-item');
        if (!clickedLink) return;

        // Предотвращаем переход по ссылке, если это необходимо (например, для табов)
        // event.preventDefault(); 

        const activeClass = 'is-active';

        // Если по ссылке уже кликнули ранее и она активна - ничего не делаем
        if (clickedLink.classList.contains(activeClass)) return;

        // 1. Находим прошлую активную ссылку СТРОГО внутри этого меню и убираем класс
        const currentActive = navContainer.querySelector(`.${activeClass}`);
        if (currentActive) {
          currentActive.classList.remove(activeClass);
        }

        // 2. Добавляем активный класс текущей нажатой ссылке
        clickedLink.classList.add(activeClass);
      });
    });

  })();

  (function () {
    // Защита от повторного запуска скрипта, если файл подключен дважды
    if (window.__quantityInit) return;
    window.__quantityInit = true;

    const formatQuantity = (num) => {
      const formattedNumber = new Intl.NumberFormat('ru-RU').format(num);
      return `${formattedNumber} шт`;
    };

    const parseQuantity = (str) => {
      const cleanStr = String(str).replace(/\D/g, '');
      return parseInt(cleanStr, 10) || 0;
    };

    const updateInput = (input, newValue, isTyping = false) => {
      if (isTyping) {
        input.size = Math.max(input.value.length, 1);
        return;
      }

      if (newValue < 1) newValue = 0;
      if (newValue > 1000) newValue = 1000;

      input.value = formatQuantity(newValue);
      input.size = Math.max(input.value.length, 1);
    };

    // Первоначальное форматирование всех счётчиков при загрузке
    document.querySelectorAll('.quantity-counter .quantity-input').forEach((input) => {
      updateInput(input, parseQuantity(input.value));
    });

    // Единый обработчик кликов по + и -
    document.addEventListener('click', (e) => {
      const btnMinus = e.target.closest('.quantity-btn--minus');
      const btnPlus = e.target.closest('.quantity-btn--plus');
      if (!btnMinus && !btnPlus) return;

      const counter = e.target.closest('.quantity-counter');
      const input = counter?.querySelector('.quantity-input');
      if (!input) return;

      const currentVal = parseQuantity(input.value);
      const nextVal = btnPlus ? currentVal + 1 : currentVal - 1;

      updateInput(input, nextVal);

      // Генерируем событие change, чтобы бэкенд (если он слушает input) узнал об изменении
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Фокус: убираем "шт"
    document.addEventListener('focusin', (e) => {
      if (!e.target.classList.contains('quantity-input')) return;
      const currentVal = parseQuantity(e.target.value);
      if (currentVal > 0) {
        e.target.value = currentVal;
      }
    });

    // Ввод цифр
    document.addEventListener('input', (e) => {
      if (!e.target.classList.contains('quantity-input')) return;
      e.target.value = e.target.value.replace(/\D/g, '');
      updateInput(e.target, null, true);
    });

    // Потеря фокуса / Enter
    document.addEventListener('change', (e) => {
      if (!e.target.classList.contains('quantity-input')) return;
      const finalValue = parseQuantity(e.target.value);
      updateInput(e.target, finalValue);
    });
  })();

  /**
   * Управление видимостью фиксированной плашки .category__wrapper
   * На страницах с section.hero / section.category появляется только после их прокрутки
   */
  (function initCategoryWrapperVisibility() {
    const html = document.documentElement;
    const categorySection = document.querySelector('section.category');
    const heroSection = document.querySelector('section.hero');

    // Определяем последний целевой блок на странице (приоритет у section.category, так как он ниже hero)
    const targetSection = categorySection || heroSection;

    // Если этих секций на странице нет (внутренние страницы) — разрешаем показ сразу при header-fixed
    if (!targetSection) {
      html.classList.add('category-bar--visible');
      return;
    }

    const updateVisibility = () => {
      // Учитываем высоту фиксированной шапки (64px на мобилке, ~116px на десктопе)
      const headerOffset = window.innerWidth <= 600 ? 64 : 116;
      const rect = targetSection.getBoundingClientRect();

      // Считаем блок пройденным, когда его нижний край ушёл выше нижней границы шапки
      const isScrolledPast = rect.bottom <= headerOffset;

      html.classList.toggle('category-bar--visible', isScrolledPast);

      // Если пользователь вернулся вверх — закрываем открытые выпадающие списки внутри плашки
      if (!isScrolledPast) {
        const wrapper = document.querySelector('.category__wrapper');
        if (wrapper) {
          wrapper.querySelector('.category__content')?.classList.remove('is-open');
          wrapper.querySelectorAll('.is-active').forEach((el) => el.classList.remove('is-active'));
        }
      }
    };

    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });
    updateVisibility();
  })();

  /**
   * Связь слайдов .category__slider со списками .category__list
   * Работает на десктопе (> 600px) для мыши и тачпада Mac. На мобилке (<= 600px) — обычные ссылки.
   */
  (function initCategoryHoverTabs() {
    const desktopQuery = window.matchMedia('(min-width: 601px)');
    const isDesktopViewport = () => desktopQuery.matches;

    let lastIndex = -1;
    let closeTimer = null;
    let hoverIntentTimer = null;

    let isPointerDown = false;
    let isPointerDragging = false;
    let dragStartX = 0;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const HOVER_DELAY_MS = 100;

    const resolveTarget = (slide, slider, content) => {
      const slides = Array.from(slider.querySelectorAll('.swiper-slide:not(.swiper-slide-duplicate)'));
      const lists = Array.from(content.querySelectorAll('.category__list'));

      const catKey = slide.dataset.category;
      let targetList = catKey
        ? lists.find((el) => el.dataset.categoryPanel === catKey)
        : null;

      const slideIdx = slide.dataset.swiperSlideIndex !== undefined
        ? Number(slide.dataset.swiperSlideIndex)
        : slides.indexOf(slide);

      if (!targetList && slideIdx >= 0 && lists[slideIdx]) {
        targetList = lists[slideIdx];
      }

      const targetIndex = targetList ? lists.indexOf(targetList) : slideIdx;
      return { lists, targetList, targetIndex };
    };

    const closeAllCategories = (wrapper) => {
      if (!wrapper) return;
      clearTimeout(hoverIntentTimer);
      clearTimeout(closeTimer);
      hoverIntentTimer = null;

      const slider = wrapper.querySelector('.category__slider');
      const content = wrapper.querySelector('.category__content');

      lastIndex = -1;

      slider?.querySelectorAll('.swiper-slide, .category__item').forEach((el) => {
        el.classList.remove('is-active');
      });

      content?.querySelectorAll('.category__list').forEach((list) => {
        list.classList.remove('is-active', 'from-left', 'from-right');
      });
    };

    const activateCategory = (slide) => {
      if (!isDesktopViewport() || isPointerDragging) return;

      const wrapper = slide.closest('.category__wrapper') || slide.closest('.category') || document;
      const slider = wrapper.querySelector('.category__slider');
      const content = wrapper.querySelector('.category__content');
      if (!slider || !content) return;

      clearTimeout(closeTimer);

      const { lists, targetList, targetIndex } = resolveTarget(slide, slider, content);
      if (!targetList) return;

      if (targetList.classList.contains('is-active') && slide.classList.contains('is-active')) {
        return;
      }

      let dirClass = '';
      if (lastIndex !== -1 && targetIndex !== lastIndex) {
        dirClass = targetIndex > lastIndex ? 'from-left' : 'from-right';
      }
      lastIndex = targetIndex;

      // 1. Подсвечиваем активный слайд
      const catKey = slide.dataset.category;
      slider.querySelectorAll('.swiper-slide').forEach((s) => {
        const isMatch = catKey ? s.dataset.category === catKey : s === slide;
        s.classList.toggle('is-active', isMatch);
        s.querySelector('.category__item')?.classList.toggle('is-active', isMatch);
      });

      // 2. Скрываем все списки
      lists.forEach((list) => {
        list.classList.remove('is-active', 'from-left', 'from-right');
      });

      // 3. Перезапускаем CSS-анимацию сдвига на нужном списке
      void targetList.offsetWidth;
      if (dirClass) targetList.classList.add(dirClass);
      targetList.classList.add('is-active');
    };

    const checkSlideUnderCursor = () => {
      if (!isDesktopViewport()) return;
      if (!lastMouseX && !lastMouseY) return;

      const elUnderCursor = document.elementFromPoint(lastMouseX, lastMouseY);
      const slide = elUnderCursor?.closest('.category__slider .swiper-slide');
      if (slide) {
        activateCategory(slide);
      }
    };

    // Отслеживаем только события мыши/тачпада (pointerType === 'mouse'), тач-касания пальцем игнорируются
    document.addEventListener('pointermove', (e) => {
      if (!isDesktopViewport() || e.pointerType !== 'mouse') return;

      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      if (!isPointerDown) return;

      if (Math.abs(e.clientX - dragStartX) > 6) {
        isPointerDragging = true;
        clearTimeout(hoverIntentTimer);
      }
    }, { passive: true, capture: true });

    document.addEventListener('pointerdown', (e) => {
      if (!isDesktopViewport() || e.pointerType !== 'mouse') return;
      if (!e.target.closest('.category__slider')) return;

      isPointerDown = true;
      isPointerDragging = false;
      dragStartX = e.clientX;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }, { passive: true, capture: true });

    const endDrag = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (!isPointerDown && !isPointerDragging) return;

      const wasDragging = isPointerDragging;
      isPointerDown = false;

      if (wasDragging) {
        setTimeout(() => {
          isPointerDragging = false;
          checkSlideUnderCursor();
        }, 150);
      } else {
        isPointerDragging = false;
      }
    };

    window.addEventListener('pointerup', endDrag, { passive: true, capture: true });
    window.addEventListener('pointercancel', endDrag, { passive: true, capture: true });

    // Наведение мышью / тачпадом (только > 600px)
    document.addEventListener('mouseover', (e) => {
      if (!isDesktopViewport() || isPointerDragging) return;

      const wrapper = e.target.closest('.category__wrapper');
      if (wrapper) clearTimeout(closeTimer);

      const slide = e.target.closest('.category__slider .swiper-slide');
      if (!slide) return;

      if (e.relatedTarget && slide.contains(e.relatedTarget)) return;

      clearTimeout(hoverIntentTimer);

      const isAlreadyOpen = lastIndex !== -1;
      if (!isAlreadyOpen) {
        activateCategory(slide);
      } else {
        hoverIntentTimer = setTimeout(() => {
          activateCategory(slide);
        }, HOVER_DELAY_MS);
      }
    });

    document.addEventListener('mouseout', (e) => {
      if (!isDesktopViewport()) return;

      const slide = e.target.closest('.category__slider .swiper-slide');
      if (slide && (!e.relatedTarget || !slide.contains(e.relatedTarget))) {
        clearTimeout(hoverIntentTimer);
      }

      const wrapper = e.target.closest('.category__wrapper');
      if (!wrapper) return;

      if (e.relatedTarget && wrapper.contains(e.relatedTarget)) return;

      closeTimer = setTimeout(() => {
        closeAllCategories(wrapper);
      }, 150);
    });

    // Сброс открытых панелей при переходе на мобильный брейкпоинт (<= 600px)
    const handleBreakpointChange = (e) => {
      if (!e.matches) {
        isPointerDown = false;
        isPointerDragging = false;
        document.querySelectorAll('.category__wrapper').forEach(closeAllCategories);
      }
    };

    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener('change', handleBreakpointChange);
    } else {
      desktopQuery.addListener(handleBreakpointChange);
    }

    // Закрытие при скролле наверх, когда плашка скрывается
    window.addEventListener('scroll', () => {
      if (!document.documentElement.classList.contains('header-fixed')) {
        document.querySelectorAll('.category__wrapper').forEach(closeAllCategories);
      }
    }, { passive: true });
  })();

  /**
   * Инициализация filled-класса для полей формы
   */
  function initFormInputs() {
    const elements = document.querySelectorAll('.form-input, .form-search, .form-textarea');

    elements.forEach(element => {
      if (!element._filledInit) {
        element._filledInit = true;

        element.addEventListener('input', function () {
          this.classList.toggle('filled', this.value.trim() !== '');
        });
      }

      element.classList.toggle('filled', element.value.trim() !== '');
    });
  }

  /**
   * ВЫПАДАЮЩИЙ СПИСОК (dropdown--js)
   *    
   * Кастомный select на основе radio-инпутов.
   * Открывается кликом, закрывается кликом вне или выбором опции.
   */
  (function () {
    // Функция обновления состояния конкретного дропдауна по выбранному radio
    function syncDropdownState(radio) {
      const dropdown = radio.closest('.dropdown--js');
      if (!dropdown) return;

      const selectedInputJs = dropdown.querySelector('.dropdown__selected-input--js');
      const selectedLabelJs = dropdown.querySelector('.dropdown__selected-label--js');
      const dropdownValue = dropdown.querySelector('.dropdown__value');

      const value = radio.value;

      if (selectedLabelJs) selectedLabelJs.textContent = value;
      if (selectedInputJs) selectedInputJs.value = value;
      if (dropdownValue) dropdownValue.value = value;

      // 1. Снимаем активный класс со всех пунктов внутри текущего дропдауна
      dropdown.querySelectorAll('.is-selected').forEach((el) => {
        el.classList.remove('is-selected');
      });

      // 2. Находим label выбранного radio и добавляем ему класс is-selected
      const activeLabel =
        radio.closest('label') || (radio.labels && radio.labels[0]);
      if (activeLabel) {
        activeLabel.classList.add('is-selected');
      }

      const isFirst =
        radio.closest('.dropdown__label--first') ||
        Array.from(radio.labels || []).some((lbl) =>
          lbl.classList.contains('dropdown__label--first')
        );

      dropdown.classList.toggle('filled', !isFirst);
    }

    // Инициализируем уже отмеченные radio при загрузке страницы
    document.querySelectorAll('.dropdown--js .dropdown__radio:checked').forEach(syncDropdownState);

    // Используем capture: true, чтобы клики не блокировались модалками и stopPropagation
    document.addEventListener('click', (e) => {
      const selectedBtn = e.target.closest('.dropdown__selected--js');
      const currentDropdown = e.target.closest('.dropdown--js');
      const allDropdowns = document.querySelectorAll('.dropdown--js');

      const clickedLabel = e.target.closest('label');
      const radioFromLabel = clickedLabel?.control?.classList.contains('dropdown__radio')
        ? clickedLabel.control
        : clickedLabel?.querySelector('.dropdown__radio');
      const radioClick = e.target.closest('.dropdown__radio') || radioFromLabel;

      if (radioClick && radioClick.checked && currentDropdown) {
        currentDropdown.classList.remove('is-active');
        return;
      }

      if (selectedBtn && currentDropdown) {
        allDropdowns.forEach((dropdown) => {
          if (dropdown !== currentDropdown) {
            dropdown.classList.remove('is-active');
          }
        });

        currentDropdown.classList.toggle('is-active');
        return;
      }

      allDropdowns.forEach((dropdown) => {
        if (!dropdown.contains(e.target)) {
          dropdown.classList.remove('is-active');
        }
      });
    }, true);

    // Обработка изменения выбора
    document.addEventListener('change', (e) => {
      if (!e.target.classList.contains('dropdown__radio')) return;
      if (!e.target.checked) return;

      const dropdown = e.target.closest('.dropdown--js');
      if (!dropdown) return;

      syncDropdownState(e.target);
      dropdown.classList.remove('is-active');
    });
  })();

  (function () {
    document.addEventListener('click', (e) => {
      const clickedTab = e.target.closest('.general__tab');
      if (!clickedTab) return;

      const parentTabsContainer = clickedTab.closest('.general__tabs');
      if (!parentTabsContainer) return;

      if (clickedTab.classList.contains('is-active')) return;

      const allTabsInContainer = parentTabsContainer.querySelectorAll('.general__tab');
      allTabsInContainer.forEach(tab => tab.classList.remove('is-active'));

      clickedTab.classList.add('is-active');
    });
  })();

  (function initCartIconState() {
    document.addEventListener('click', (e) => {
      const icon = e.target.closest('.cart__item-list--icon');
      if (!icon) return;

      icon.classList.add('no-hover');

      if (icon.classList.contains('is-check')) {
        icon.classList.remove('is-check', 'is-minus');
      } else {
        icon.classList.remove('is-minus');
        icon.classList.add('is-check');
      }
    });

    document.addEventListener('mouseout', (e) => {
      const icon = e.target.closest('.cart__item-list--icon');
      if (!icon) return;

      if (!icon.contains(e.relatedTarget)) {
        icon.classList.remove('no-hover');
      }
    });
  })();

  (function initCartItemAdd() {
    document.addEventListener('click', (e) => {
      const addBtn = e.target.closest('.cart__item-add');
      if (!addBtn) return;

      const cartItem = addBtn.closest('.cart__item');
      if (!cartItem) return;

      cartItem.classList.add('is-add');
    });
  })();

  (function initTruncatedTitleTooltip() {
    const TARGET_SELECTOR = '.card__item-name';
    const SHOW_DELAY = 350;
    const OFFSET_Y = 10;

    const tooltip = document.createElement('div');
    tooltip.className = 'title-tooltip';
    document.body.appendChild(tooltip);

    let showTimer = null;
    let currentTarget = null;

    const hideTooltip = () => {
      clearTimeout(showTimer);
      showTimer = null;
      currentTarget = null;
      tooltip.classList.remove('is-visible');
    };

    const positionTooltip = (targetEl) => {
      tooltip.style.left = '0px';
      tooltip.style.top = '0px';

      const rect = targetEl.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let left = rect.left + 12;
      let top = rect.bottom + OFFSET_Y;

      if (left + tooltipRect.width > viewportWidth - 16) {
        left = Math.max(16, viewportWidth - tooltipRect.width - 16);
      }

      if (top + tooltipRect.height > viewportHeight - 16) {
        top = rect.top - tooltipRect.height - OFFSET_Y;
      }

      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    };

    document.addEventListener('mouseover', (e) => {
      if (window.matchMedia('(hover: none)').matches) return;

      const titleEl = e.target.closest(TARGET_SELECTOR);
      if (!titleEl || titleEl === currentTarget) return;

      hideTooltip();

      const isTruncated =
        titleEl.scrollHeight > titleEl.clientHeight + 2 ||
        titleEl.scrollWidth > titleEl.clientWidth + 1;

      if (!isTruncated) return;

      currentTarget = titleEl;

      showTimer = setTimeout(() => {
        const rawText = titleEl.getAttribute('data-full-title') || titleEl.textContent;
        const fullText = rawText.replace(/\s+/g, ' ').trim();
        if (!fullText) return;

        tooltip.textContent = fullText;
        positionTooltip(titleEl);
        tooltip.classList.add('is-visible');
      }, SHOW_DELAY);
    });

    document.addEventListener('mouseout', (e) => {
      if (!currentTarget) return;
      const titleEl = e.target.closest(TARGET_SELECTOR);
      if (titleEl === currentTarget && (!e.relatedTarget || !titleEl.contains(e.relatedTarget))) {
        hideTooltip();
      }
    });

    window.addEventListener('scroll', hideTooltip, { passive: true, capture: true });
  })();

  (function initAnimatedPlaceholder() {
    const inputs = document.querySelectorAll('.form-search');
    if (!inputs.length) return;

    const phrases = [
      'ИИ поиск по сайту',
      'Смартфоны',
      'Ноутбуки',
      'Беспроводные наушники'
    ];

    const TYPE_SPEED = 70;
    const DELETE_SPEED = 35;
    const PAUSE_DELAY = 2000;

    inputs.forEach((input) => {
      let phraseIndex = 0;
      let charIndex = 0;
      let isDeleting = false;
      let timer = null;
      let isPaused = false;

      const tick = () => {
        if (isPaused) return;

        const currentPhrase = phrases[phraseIndex];

        if (isDeleting) {
          charIndex--;
          input.setAttribute('placeholder', currentPhrase.substring(0, charIndex));
        } else {
          charIndex++;
          input.setAttribute('placeholder', currentPhrase.substring(0, charIndex));
        }

        let nextDelay = isDeleting ? DELETE_SPEED : TYPE_SPEED;

        if (!isDeleting && charIndex === currentPhrase.length) {
          isDeleting = true;
          nextDelay = PAUSE_DELAY;
        }
        else if (isDeleting && charIndex === 0) {
          isDeleting = false;
          phraseIndex = (phraseIndex + 1) % phrases.length;
          nextDelay = 400;
        }

        timer = setTimeout(tick, nextDelay);
      };

      input.addEventListener('focus', () => {
        isPaused = true;
        clearTimeout(timer);
        input.setAttribute('placeholder', phrases[0]);
      });

      input.addEventListener('blur', () => {
        if (input.value.trim() !== '') return;
        isPaused = false;
        charIndex = 0;
        isDeleting = false;
        tick();
      });

      tick();
    });
  })();

  (function initDesktopFooterVideo() {
    const video = document.querySelector('.footer__bg video');
    if (!video) return;

    const desktopMedia = window.matchMedia('(min-width: 600px)');

    const loadAndPlay = () => {
      if (!desktopMedia.matches) return;

      if (!video.src && video.dataset.src) {
        video.src = video.dataset.src;
      }

      video.muted = true;
      video.play().catch(() => {
        const unlock = () => {
          video.play().catch(() => { });
          document.removeEventListener('click', unlock);
          document.removeEventListener('mousemove', unlock);
        };
        document.addEventListener('click', unlock, { once: true });
        document.addEventListener('mousemove', unlock, { once: true });
      });
    };

    loadAndPlay();
    desktopMedia.addEventListener('change', loadAndPlay);
  })();

  (function initMenuMoreLinks() {
    const MAX_VISIBLE_ITEMS = 5;
    const menuLists = document.querySelectorAll('.menu__item-content ul');

    if (!menuLists.length) return;

    menuLists.forEach((ul) => {
      if (ul.dataset.moreInit) return;
      ul.dataset.moreInit = 'true';

      const items = Array.from(ul.children).filter(
        (el) => el.tagName === 'LI' && !el.classList.contains('menu__item-more')
      );

      if (items.length <= MAX_VISIBLE_ITEMS) return;

      const parentItem = ul.closest('.menu__item');
      const headLink = parentItem?.querySelector('.menu__item-head a, a.menu__item-title');
      const targetHref = ul.dataset.allHref || headLink?.getAttribute('href') || '#';

      const moreLi = document.createElement('li');
      moreLi.className = 'menu__item-more';

      const moreLink = document.createElement('a');
      moreLink.href = targetHref;
      moreLink.textContent = 'Все категории';

      moreLi.appendChild(moreLink);
      ul.appendChild(moreLi);
    });
  })();

  (function () {
    const htmlTag = document.documentElement;
    const activeClass = 'trade-form-check';

    const isVisible = (el) => {
      const parent = el.parentElement;
      return parent && !parent.closest('[style*="display: none"], [hidden], .is-hidden');
    };

    const isBlockFilled = (block) => {
      const dropdowns = Array.from(block.querySelectorAll('.dropdown')).filter(isVisible);
      const areDropdownsFilled = dropdowns.every((dropdown) => dropdown.classList.contains('filled'));
      if (!areDropdownsFilled) return false;

      const externalRadios = Array.from(block.querySelectorAll('input[type="radio"]'))
        .filter((radio) => !radio.closest('.dropdown') && isVisible(radio));

      const radioGroups = new Set(externalRadios.map((radio) => radio.name).filter(Boolean));
      for (const name of radioGroups) {
        const isChecked = externalRadios.some((radio) => radio.name === name && radio.checked);
        if (!isChecked) return false;
      }

      const externalInputs = Array.from(
        block.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"])')
      ).filter((input) => !input.closest('.dropdown') && isVisible(input));

      const areInputsFilled = externalInputs.every((input) => input.value.trim() !== '');
      if (!areInputsFilled) return false;

      return dropdowns.length > 0 || radioGroups.size > 0 || externalInputs.length > 0;
    };

    const checkAllBlocks = () => {
      const tradeBlocks = Array.from(document.querySelectorAll('.trade__block'));

      if (!tradeBlocks.length) return;

      const areAllFilled = tradeBlocks.every(isBlockFilled);
      htmlTag.classList.toggle(activeClass, areAllFilled);
    };

    const handleEvent = (e) => {
      if (!e.target.closest('.trade__block')) return;
      setTimeout(checkAllBlocks, 50);
    };

    document.addEventListener('input', handleEvent);
    document.addEventListener('change', handleEvent);
    document.addEventListener('click', handleEvent);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', checkAllBlocks);
    } else {
      checkAllBlocks();
    }
    window.addEventListener('load', checkAllBlocks);
  })();

  (function () {
    const cartSide = document.querySelector('.cart__side');

    if (!cartSide) return;

    const htmlTag = document.documentElement;
    const hiddenClass = 'result--hidden';
    const mobileQuery = window.matchMedia('(max-width: 600px)');

    let observer = null;

    const initObserver = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }

      if (!mobileQuery.matches) {
        htmlTag.classList.remove(hiddenClass);
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const isReachedOrPassed = entry.isIntersecting || entry.boundingClientRect.top < 0;
            htmlTag.classList.toggle(hiddenClass, isReachedOrPassed);
          });
        },
        {
          threshold: 0,
        }
      );

      observer.observe(cartSide);
    };

    initObserver();
    mobileQuery.addEventListener('change', initObserver);
  })();

  /**
   * Показ плавающей панели покупки (purchase) только ПОСЛЕ прокрутки product__block вверх
   */
  (function () {
    // 1. Проверяем, что мы на странице товара
    if (!document.documentElement.classList.contains('product-page')) return;

    const targetBlock = document.querySelector('.product__block');
    const purchasePanel = document.getElementById('product-purchase');

    if (!targetBlock || !purchasePanel) return;

    // Если есть фиксированная шапка, укажите её высоту в пикселях (иначе оставьте 0)
    const headerOffset = 0;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        // Проверяем два условия одновременно:
        // 1. Блок сейчас НЕ в зоне видимости (!entry.isIntersecting)
        // 2. Нижний край блока ушёл выше верхнего края экрана (boundingClientRect.bottom <= headerOffset)
        const isScrolledPast = !entry.isIntersecting && entry.boundingClientRect.bottom <= headerOffset;

        purchasePanel.classList.toggle('purchase--visible', isScrolledPast);
      });
    }, {
      root: null,
      rootMargin: `-${headerOffset}px 0px 0px 0px`,
      threshold: 0
    });

    observer.observe(targetBlock);
  })();

  (function () {
    'use strict';

    function copyToClipboard(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      }

      return new Promise(function (resolve, reject) {
        var textArea = document.createElement('textarea');
        textArea.value = text;

        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '0';
        textArea.setAttribute('readonly', '');

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        textArea.setSelectionRange(0, 99999);

        try {
          var successful = document.execCommand('copy');
          document.body.removeChild(textArea);
          if (successful) {
            resolve();
          } else {
            reject(new Error('Не удалось выполнить execCommand'));
          }
        } catch (err) {
          document.body.removeChild(textArea);
          reject(err);
        }
      });
    }

    document.addEventListener('click', function (event) {
      var button = event.target.closest('[data-copy-target]');
      if (!button) return;

      var selector = button.getAttribute('data-copy-target');
      if (!selector) return;

      var targetElement = document.querySelector(selector);
      if (!targetElement) return;

      var rawText = typeof targetElement.value !== 'undefined'
        ? targetElement.value
        : (targetElement.innerText || targetElement.textContent);

      var textToCopy = (rawText || '').trim();
      if (!textToCopy) return;

      copyToClipboard(textToCopy)
        .then(function () {
          button.classList.add('is-copied');

          clearTimeout(button._copyTimeout);
          button._copyTimeout = setTimeout(function () {
            button.classList.remove('is-copied');
          }, 2000);
        })
        .catch(function (err) {
          console.warn('Ошибка копирования в буфер:', err);
        });
    });
  })();

  /**
   * Конфиги для каждого типа ajax-page
   */
  const ajaxConfigs = [
    {
      containerSelector: '.cabinet-page',
      btnSelector: '.ajax-btn',
      dataAttr: 'cabinet',
      targetSelector: '.cabinet__content'
    },
  ];

  /**
   * Инициализация Ajax вкладок для конкретного контейнера
   */
  function initAjaxTabs(container, config) {
    // Пропускаем уже инициализированные
    if (container._ajaxInit) return;
    container._ajaxInit = true;

    const $container = $(container);
    const ajaxBtns = $container.find(config.btnSelector);

    ajaxBtns.on('click', function () {
      $container.find(config.btnSelector).removeClass('ajax-btn-active');
      $(this).addClass('ajax-btn-active');
      $('html').addClass('ajax--active');

      const attr = $(this).data(config.dataAttr);
      if (!attr) return;

      $.get('./ajax/' + attr + '.html', function (data) {
        $container.find(config.targetSelector).html(data);
        initFormInputs();
        initAllAjaxPages();
      }).fail(function () {
        console.warn('Не удалось загрузить: ./ajax/' + attr + '.html');
      });
    });
  }

  /**
   * Инициализация всех ajax-page на странице (включая вложенные)
   */
  function initAllAjaxPages() {
    ajaxConfigs.forEach(config => {
      const containers = document.querySelectorAll(config.containerSelector);

      containers.forEach(container => {
        initAjaxTabs(container, config);
      });
    });
  }

  initFormInputs();
  initAllAjaxPages();

  // (function () {
  //   const htmlTag = document.documentElement;

  //   const modalBlock = document.querySelector('.modal');
  //   const dragZone = modalBlock ? modalBlock.querySelector('.modal__wrap') : null;
  //   const contentZone = modalBlock ? modalBlock.querySelector('.modal__content') : null;

  //   const bezierTransition = 'transform 0.5s cubic-bezier(0.32, 0.94, 0.6, 1)';
  //   const defaultTransform = 'translateY(0)';

  //   let startY = 0;
  //   let currentY = 0;
  //   let isDragging = false;

  //   const isMobile = () => window.matchMedia('(max-width: 600px)').matches;

  //   const openModalMenu = () => {
  //     htmlTag.classList.add('modal--open');
  //     if (typeof lenis !== 'undefined') lenis.stop();

  //     modalBlock.style.transition = bezierTransition;
  //     modalBlock.style.transform = defaultTransform;
  //   };

  //   const closeModalMenu = () => {
  //     htmlTag.classList.remove('modal--open');
  //     if (typeof lenis !== 'undefined') lenis.start();

  //     modalBlock.style.transition = bezierTransition;
  //     modalBlock.style.transform = 'translateY(100%)';

  //     setTimeout(() => {
  //       modalBlock.style.transform = '';
  //       modalBlock.style.transition = '';
  //     }, 500);
  //   };

  //   document.addEventListener('click', (event) => {
  //     if (!isMobile()) return;

  //     if (event.target.closest('.modal__btn')) {
  //       event.stopPropagation();
  //       openModalMenu();
  //       return;
  //     }

  //     if (!htmlTag.classList.contains('modal--open')) return;

  //     const isClickInsideWrap = dragZone && dragZone.contains(event.target);
  //     const isClickInsideContent = contentZone && contentZone.contains(event.target);

  //     if (!isClickInsideWrap && !isClickInsideContent) {
  //       closeModalMenu();
  //     }
  //   });

  //   if (modalBlock) {

  //     const handleTouchStart = (event) => {
  //       if (!isMobile() || !htmlTag.classList.contains('modal--open')) return;

  //       if (contentZone && contentZone.contains(event.target) && contentZone.scrollTop > 0) {
  //         isDragging = false;
  //         return;
  //       }

  //       startY = event.touches[0].clientY;
  //       isDragging = true;
  //       modalBlock.style.transition = 'transform 0s linear';
  //     };

  //     const handleTouchMove = (event) => {
  //       if (!isDragging) return;

  //       const moveY = event.touches[0].clientY;
  //       currentY = moveY - startY;

  //       if (currentY > 0) {
  //         if (contentZone && contentZone.contains(event.target)) {
  //           if (contentZone.scrollTop > 0) {
  //             currentY = 0;
  //             isDragging = false;
  //             return;
  //           }
  //         }

  //         if (event.cancelable) event.preventDefault();
  //         modalBlock.style.transform = `translateY(${currentY}px)`;
  //       } else {
  //         currentY = 0;
  //       }
  //     };

  //     const handleTouchEnd = () => {
  //       if (!isDragging) return;
  //       isDragging = false;

  //       if (currentY > 100) {
  //         setTimeout(() => {
  //           closeModalMenu();
  //         }, 10);
  //       } else {
  //         modalBlock.style.transition = bezierTransition;
  //         modalBlock.style.transform = defaultTransform;
  //       }

  //       currentY = 0;
  //     };

  //     if (dragZone) {
  //       dragZone.addEventListener('touchstart', handleTouchStart, { passive: false });
  //       dragZone.addEventListener('touchmove', handleTouchMove, { passive: false });
  //       dragZone.addEventListener('touchend', handleTouchEnd);
  //     }

  //     if (contentZone) {
  //       contentZone.addEventListener('touchstart', handleTouchStart, { passive: false });
  //       contentZone.addEventListener('touchmove', handleTouchMove, { passive: false });
  //       contentZone.addEventListener('touchend', handleTouchEnd);
  //     }
  //   }
  // })();

  (function () {
    const htmlTag = document.documentElement;
    const isMobile = () => window.matchMedia('(max-width: 600px)').matches;

    const bezierTransition = 'transform 0.5s cubic-bezier(0.32, 0.94, 0.6, 1)';
    const defaultTransform = 'translateY(0)';

    let isTransitioning = false;

    // Вспомогательная функция для управления атрибутом data-lenis-prevent
    const handleLenisAttr = (modalBlock) => {
      if (!modalBlock) return;
      if (isMobile()) {
        modalBlock.setAttribute('data-lenis-prevent', '');
      } else {
        modalBlock.removeAttribute('data-lenis-prevent');
      }
    };

    // Функция проверки всех модалок на странице
    const checkAllModalsLenis = () => {
      const allModals = document.querySelectorAll('.modal');
      allModals.forEach(modal => handleLenisAttr(modal));
    };

    // Функция открытия конкретной модалки
    const openModalMenu = (modalBlock) => {
      isTransitioning = true;

      // Добавляем атрибут при открытии, если это мобильная версия
      handleLenisAttr(modalBlock);

      htmlTag.classList.add('modal--open');
      if (window.lenis) window.lenis.stop();

      modalBlock.classList.add('is-active');
      modalBlock.style.transition = bezierTransition;
      modalBlock.style.transform = defaultTransform;

      setTimeout(() => {
        isTransitioning = false;
      }, 500);
    };

    // Функция закрытия конкретной модалки (с флагом skipReset для цепочек открытия)
    const closeModalMenu = (modalBlock, skipReset = false) => {
      isTransitioning = true;

      // Если мы открываем другое окно СРАЗУ, класс modal--open с html убирать НЕ НАДО
      if (!skipReset) {
        htmlTag.classList.remove('modal--open');
        if (window.lenis) window.lenis.start();
      }

      modalBlock.style.transition = bezierTransition;
      modalBlock.style.transform = 'translateY(100%)';

      setTimeout(() => {
        modalBlock.style.transform = '';
        modalBlock.style.transition = '';
        modalBlock.classList.remove('is-active');

        // Сбрасываем флаг анимации только если это было обычное финальное закрытие
        if (!skipReset) {
          isTransitioning = false;
        }
      }, 500);
    };

    // 1. Единый глобальный слушатель кликов
    document.addEventListener('click', (event) => {
      if (!isMobile()) return;

      // Ищем кнопку открытия модалки
      const btn = event.target.closest('.modal__btn');
      if (btn) {
        event.stopPropagation();
        const modalId = btn.getAttribute('data-modal');

        // Находим текущую уже открытую модалку
        const activeModal = document.querySelector('.modal.is-active');
        const targetModal = document.querySelector(`.modal[data-modal="${modalId}"]`);

        if (!targetModal) return;

        // КЕЙС 1: Если кликнули на кнопку открытия ДРУГОЙ модалки, пока открыта первая
        if (activeModal && activeModal !== targetModal) {
          // Гарантированно временно снимаем блок transition, чтобы обработать сквозной клик
          isTransitioning = false;

          // Закрываем старую, но передаем true, чтобы HTML-фон (overlay) не моргал и не закрывался
          closeModalMenu(activeModal, true);

          // Сразу же открываем новую модалку
          openModalMenu(targetModal);
          return;
        }

        // КЕЙС 2: Обычное открытие с нуля
        if (!isTransitioning) {
          openModalMenu(targetModal);
        }
        return;
      }

      // Проверяем клик вне контента для обычного закрытия
      if (isTransitioning || !htmlTag.classList.contains('modal--open')) return;

      const activeModal = document.querySelector('.modal.is-active');
      if (!activeModal) return;

      const dragZone = activeModal.querySelector('.modal__wrap');
      const contentZone = activeModal.querySelector('.modal__content');

      const isClickInsideWrap = dragZone && dragZone.contains(event.target);
      const isClickInsideContent = contentZone && contentZone.contains(event.target);

      if (!isClickInsideWrap && !isClickInsideContent) {
        closeModalMenu(activeModal);
      }
    });

    // 2. Инициализация Touch-логики индивидуально для КАЖДОЙ модалки
    const allModals = document.querySelectorAll('.modal');

    allModals.forEach((modalBlock) => {
      const dragZone = modalBlock.querySelector('.modal__wrap');
      const contentZone = modalBlock.querySelector('.modal__content');

      let startY = 0;
      let currentY = 0;
      let isDragging = false;
      let isFromHandle = false;
      let allowContentDrag = false;

      const handleTouchStart = (event, fromHandle = false) => {
        if (!isMobile() || !htmlTag.classList.contains('modal--open') || isTransitioning) return;

        isFromHandle = fromHandle;

        if (!isFromHandle) {
          if (contentZone && contentZone.scrollTop > 0) {
            allowContentDrag = false;
            isDragging = false;
            return;
          }
          allowContentDrag = true;
        } else {
          allowContentDrag = false;
        }

        startY = event.touches[0].clientY;
        isDragging = true;
        modalBlock.style.transition = 'transform 0s linear';
      };

      const handleTouchMove = (event) => {
        if (!isDragging || isTransitioning) return;
        if (!isFromHandle && !allowContentDrag) return;

        const moveY = event.touches[0].clientY;
        currentY = moveY - startY;

        if (currentY > 0) {
          if (!isFromHandle && contentZone && contentZone.scrollTop > 0) {
            currentY = 0;
            isDragging = false;
            modalBlock.style.transition = bezierTransition;
            modalBlock.style.transform = defaultTransform;
            return;
          }

          if (event.cancelable) event.preventDefault();
          modalBlock.style.transform = `translateY(${currentY}px)`;
        } else {
          currentY = 0;
        }
      };

      const handleTouchEnd = () => {
        if (!isDragging) {
          isFromHandle = false;
          allowContentDrag = false;
          return;
        }
        isDragging = false;
        isFromHandle = false;
        allowContentDrag = false;

        if (currentY > 100) {
          isDragging = false;
          closeModalMenu(modalBlock);
        } else {
          modalBlock.style.transition = bezierTransition;
          modalBlock.style.transform = defaultTransform;
        }

        currentY = 0;
      };

      if (dragZone) {
        dragZone.addEventListener('touchstart', (e) => handleTouchStart(e, true), { passive: false });
        dragZone.addEventListener('touchmove', handleTouchMove, { passive: false });
        dragZone.addEventListener('touchend', handleTouchEnd);
      }

      if (contentZone) {
        contentZone.addEventListener('touchstart', (e) => handleTouchStart(e, false), { passive: false });
        contentZone.addEventListener('touchmove', handleTouchMove, { passive: false });
        contentZone.addEventListener('touchend', handleTouchEnd);
      }
    });

    // Отслеживаем изменение размеров экрана для переключения атрибута на существующих модалках
    window.addEventListener('resize', checkAllModalsLenis);
    checkAllModalsLenis();
  })();

  (function () {
    document.addEventListener('click', (event) => {
      const controlLink = event.target.closest('.js-nav-control');

      if (!controlLink) return;

      const icons = controlLink.querySelectorAll('.catalog__control-link--icons i');

      if (icons.length < 2) return;

      const firstIcon = icons[0];
      const secondIcon = icons[1];
      const activeClass = 'nav-is-active';

      if (firstIcon.classList.contains(activeClass)) {
        firstIcon.classList.remove(activeClass);
        secondIcon.classList.add(activeClass);
      } else {
        secondIcon.classList.remove(activeClass);
        firstIcon.classList.add(activeClass);
      }
    });
  })();

  /**
   * РЕГИСТРАЦИОННЫЙ КОД - ПОШАГОВЫЙ ВВОД
   */
  (function () {
    const formCodeBodys = document.querySelectorAll('.form-code-body');
    if (!formCodeBodys.length) return;

    formCodeBodys.forEach(formCodeBody => {
      const inputs = formCodeBody.querySelectorAll('.form-code');
      const btn = formCodeBody.querySelector('.btn');
      if (!inputs.length || !btn) return;

      /**
       * Блокирует/разблокирует кнопку подтверждения.
       * Кнопка активна только если все ячейки заполнены.
       */
      const checkInputs = () => {
        btn.disabled = !Array.from(inputs).every(i => i.value.length > 0);
      };

      inputs.forEach((input, idx) => {

        /**
         * При вводе символа:
         * - Оставляем только последний введённый символ (защита от вставки нескольких)
         * - Автоматически переходим к следующей ячейке
         * - После заполнения последней ячейки фокус на кнопку
         */
        input.addEventListener('input', e => {
          // Если вставили несколько символов - оставляем только последний
          if (e.target.value.length > 1) e.target.value = e.target.value.slice(-1);

          if (e.target.value && idx < inputs.length - 1) {
            inputs[idx + 1].focus();       // следующая ячейка
          } else if (idx === inputs.length - 1) {
            btn.focus();                   // последняя ячейка -- кнопка
          }

          checkInputs();
        });

        /**
         * Backspace на пустой ячейке - возврат к предыдущей ячейке.
         * setTimeout(0) нужен чтобы checkInputs видел уже обновлённое состояние input.
         */
        input.addEventListener('keydown', e => {
          if (e.key === 'Backspace' && !e.target.value && idx > 0) {
            inputs[idx - 1].focus();
          }
          setTimeout(checkInputs, 0);
        });

        /**
         * Обработка вставки кода целиком (Ctrl+V / автозаполнение SMS).
         * Распределяет символы по ячейкам и устанавливает фокус.
         */
        input.addEventListener('paste', e => {
          e.preventDefault();
          const data = e.clipboardData.getData('text').trim().slice(0, inputs.length);

          data.split('').forEach((char, i) => {
            if (inputs[i]) inputs[i].value = char;
          });

          // Фокус: либо на кнопку (код введён полностью), либо на следующую пустую ячейку
          if (data.length >= inputs.length) {
            btn.focus();
          } else {
            inputs[data.length].focus();
          }

          checkInputs();
        });
      });

      checkInputs(); // Начальное состояние кнопки
    });
  })();

  /**
   * Инициализация Fancybox
   */
  if (typeof Fancybox !== 'undefined') {
    Fancybox.bind('[data-fancybox]', {
      dragToClose: false,
      closeExisting: true,
      Carousel: {
        Panzoom: {
          panMode: 'mousemove',
        },
      },
      on: {
        init: () => {
          if (window.lenis) window.lenis.stop();
        },
        destroy: () => {
          if (window.lenis) window.lenis.start();
          const pendingBlock = document.querySelector('.product__block[data-pending-active="true"]');
          if (pendingBlock) {
            pendingBlock.classList.add('product__block--active');
            delete pendingBlock.dataset.pendingActive;
          }
        },
      },
    });
  }

  window.addEventListener('resize', function () { ScrollTrigger.update() });

  /**
   * УВЕДОМЛЕНИЕ О COOKIE                     
   *    
   * Показывает плашку если cookie COOKIE_ACCEPT ≠ '1'.            
   * checkCookies() вызывается из HTML при клике на кнопку.         
   */
  const cookieAccepted =
    ('; ' + document.cookie).split(`; COOKIE_ACCEPT=`).pop().split(';')[0] === '1';

  if (!cookieAccepted) {
    const cookiesNotify = document.getElementById('plate_cookie');
    if (cookiesNotify) {
      setTimeout(() => {
        cookiesNotify.classList.add('plate--active');
      }, 500);
    }
  }

});

/**
 * Принимает cookie и скрывает плашку уведомления.
 *
 * Устанавливает COOKIE_ACCEPT=1 сроком на 1 год.
 */
function checkCookies() {
  const expires = new Date(Date.now() + 86400e3 * 365).toUTCString();
  document.cookie = `COOKIE_ACCEPT=1;path=/;expires=${expires}`;

  const plate = document.getElementById('plate_cookie');
  if (!plate) return;
  plate.classList.remove('plate--active');

  setTimeout(() => plate.remove(), 5000);
}