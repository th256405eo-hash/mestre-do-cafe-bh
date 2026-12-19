/* ==========================================================================
   Mestre do Café — Interatividade, Horário ao Vivo (Brasília),
   Cardápio, Sacola WhatsApp, Carrossel & Lightbox
   ========================================================================== */

(() => {
  'use strict';

  const WHATSAPP_NUMBER = '5531988700423';
  const STORAGE_KEY = 'mestre_do_cafe_lista_v1';

  // Horários oficiais (0 = Domingo, 1 = Segunda, ..., 6 = Sábado)
  const SCHEDULE = {
    0: { open: 8 * 60 + 30, close: 12 * 60, label: 'Domingo', openStr: '08h30', closeStr: '12h00' },
    1: null, // Segunda-feira: Fechado
    2: { open: 8 * 60 + 30, close: 18 * 60 + 30, label: 'Terça-feira', openStr: '08h30', closeStr: '18h30' },
    3: { open: 8 * 60 + 30, close: 18 * 60 + 30, label: 'Quarta-feira', openStr: '08h30', closeStr: '18h30' },
    4: { open: 8 * 60 + 30, close: 18 * 60 + 30, label: 'Quinta-feira', openStr: '08h30', closeStr: '18h30' },
    5: { open: 8 * 60 + 30, close: 18 * 60 + 30, label: 'Sexta-feira', openStr: '08h30', closeStr: '18h30' },
    6: { open: 8 * 60 + 30, close: 14 * 60, label: 'Sábado', openStr: '08h30', closeStr: '14h00' },
  };

  // Inicializar ícones Lucide
  const refreshIcons = () => {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  };

  // 1. Preloader Suave
  const initPreloader = () => {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;
    const hide = () => preloader.classList.add('hidden');
    window.addEventListener('load', () => setTimeout(hide, 550));
    setTimeout(hide, 2200);
  };

  // 2. Navbar Inteligente + Botão Voltar ao Topo + Menu Mobile
  const initNavigation = () => {
    const navbar = document.getElementById('navbar');
    const backToTop = document.getElementById('backToTop');
    const menuToggle = document.getElementById('menuToggle');
    const mobileDrawer = document.getElementById('mobileDrawer');

    const onScroll = () => {
      const y = window.scrollY;
      if (navbar) navbar.classList.toggle('scrolled', y > 50);
      if (backToTop) backToTop.classList.toggle('visible', y > 420);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (backToTop) {
      backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    if (menuToggle && mobileDrawer) {
      const toggleMobile = (forceClose = false) => {
        const isOpen = forceClose ? false : !mobileDrawer.classList.contains('open');
        mobileDrawer.classList.toggle('open', isOpen);
        menuToggle.classList.toggle('active', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
      };

      menuToggle.addEventListener('click', () => toggleMobile());
      mobileDrawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => toggleMobile(true));
      });
    }
  };

  // 3. Indicador Dinâmico "Aberto / Fechado Agora" (America/Sao_Paulo)
  const getBrasiliaTime = () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });

    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const day = weekdayMap[map.weekday] ?? now.getDay();
    const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
    const minute = Number(map.minute);
    return { day, minutes: hour * 60 + minute };
  };

  const findNextOpening = (currentDay) => {
    for (let offset = 1; offset <= 7; offset++) {
      const nextDay = (currentDay + offset) % 7;
      const slot = SCHEDULE[nextDay];
      if (slot) {
        if (offset === 1) return `amanhã às ${slot.openStr}`;
        return `${slot.label.toLowerCase()} às ${slot.openStr}`;
      }
    }
    return 'em breve';
  };

  const updateLiveStatus = () => {
    const pills = document.querySelectorAll('[data-live-status]');
    const { day, minutes } = getBrasiliaTime();
    const todaySlot = SCHEDULE[day];

    let isOpen = false;
    let message = '';

    if (todaySlot && minutes >= todaySlot.open && minutes < todaySlot.close) {
      isOpen = true;
      message = `Aberto agora • Fecha às ${todaySlot.closeStr}`;
    } else if (todaySlot && minutes < todaySlot.open) {
      isOpen = false;
      message = `Fechado agora • Abre hoje às ${todaySlot.openStr}`;
    } else {
      isOpen = false;
      message = `Fechado agora • Abre ${findNextOpening(day)}`;
    }

    pills.forEach((pill) => {
      pill.classList.toggle('is-open', isOpen);
      pill.classList.toggle('is-closed', !isOpen);
      const textEl = pill.querySelector('.status-text');
      if (textEl) textEl.textContent = message;
    });

    // Destacar o dia atual na tabela de horários
    const hoursList = document.getElementById('hoursList');
    if (hoursList) {
      hoursList.querySelectorAll('li').forEach((li) => {
        const days = (li.dataset.days || '').split(',').map(Number);
        li.classList.toggle('today', days.includes(day));
      });
    }
  };

  // 4. Scroll Reveal (Intersection Observer API)
  const initScrollReveal = () => {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    items.forEach((el) => observer.observe(el));
  };

  // 5. Filtros Animados do Cardápio
  const initMenuFilters = () => {
    const filterBtns = document.querySelectorAll('.filter-btn');
    const cards = document.querySelectorAll('.menu-card');

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });

        cards.forEach((card) => {
          const matches = filter === 'todos' || card.dataset.category === filter;
          if (matches) {
            card.classList.remove('is-hidden');
            card.classList.add('is-visible');
          } else {
            card.classList.add('is-hidden');
          }
        });
      });
    });
  };

  // 6. Sacola Flutuante (Drawer Lateral) + WhatsApp
  const formatBRL = (value) =>
    value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const showToast = (msg) => {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600);
  };

  const initCart = () => {
    let cart = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) cart = JSON.parse(saved);
    } catch {
      cart = [];
    }

    const overlay = document.getElementById('cartOverlay');
    const drawer = document.getElementById('cartDrawer');
    const openBtn = document.getElementById('cartOpenBtn');
    const openFromMenu = document.getElementById('openBagFromMenu');
    const closeBtn = document.getElementById('cartCloseBtn');
    const itemsEl = document.getElementById('cartItems');
    const totalEl = document.getElementById('cartTotal');
    const countEl = document.getElementById('cartCount');
    const menuBagCount = document.getElementById('menuBagCount');
    const sendBtn = document.getElementById('sendWhatsAppBtn');
    const clearBtn = document.getElementById('clearCartBtn');
    const notesInput = document.getElementById('orderNotes');

    const saveCart = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
      } catch {
        // Ignorar restrições de storage
      }
    };

    const setDrawerOpen = (isOpen) => {
      if (!drawer || !overlay) return;
      drawer.classList.toggle('open', isOpen);
      overlay.classList.toggle('open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
      overlay.setAttribute('aria-hidden', String(!isOpen));
      document.body.classList.toggle('no-scroll', isOpen);
    };

    const renderCart = () => {
      const totalQty = cart.reduce((acc, item) => acc + item.qty, 0);
      const totalPrice = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

      if (countEl) countEl.textContent = String(totalQty);
      if (menuBagCount) menuBagCount.textContent = String(totalQty);
      if (totalEl) totalEl.textContent = formatBRL(totalPrice);

      if (!itemsEl) return;

      if (cart.length === 0) {
        itemsEl.innerHTML = `
          <div class="cart-empty">
            <i data-lucide="coffee"></i>
            <p><strong>Sua lista está vazia</strong></p>
            <p>Adicione cafés especiais e quitandas do cardápio para enviar sua consulta ou encomenda pelo WhatsApp.</p>
          </div>
        `;
        refreshIcons();
        return;
      }

      itemsEl.innerHTML = cart
        .map(
          (item) => `
          <div class="cart-item">
            <div class="cart-item-info">
              <strong>${item.name}</strong>
              <span>${formatBRL(item.price)} &bull; Subtotal: ${formatBRL(item.price * item.qty)}</span>
            </div>
            <div class="cart-qty">
              <button class="qty-btn" type="button" data-action="dec" data-id="${item.id}" aria-label="Diminuir quantidade">−</button>
              <span>${item.qty}</span>
              <button class="qty-btn" type="button" data-action="inc" data-id="${item.id}" aria-label="Aumentar quantidade">+</button>
            </div>
          </div>
        `
        )
        .join('');
    };

    const addItem = (id, name, price) => {
      const existing = cart.find((i) => i.id === id);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({ id, name, price: Number(price), qty: 1 });
      }
      saveCart();
      renderCart();
      showToast(`"${name}" adicionado à lista!`);
    };

    document.querySelectorAll('.btn-add-bag').forEach((btn) => {
      btn.addEventListener('click', () => {
        addItem(btn.dataset.id, btn.dataset.name, btn.dataset.price);
      });
    });

    if (itemsEl) {
      itemsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.qty-btn');
        if (!btn) return;
        const { id, action } = btn.dataset;
        const idx = cart.findIndex((i) => i.id === id);
        if (idx === -1) return;

        if (action === 'inc') cart[idx].qty += 1;
        if (action === 'dec') {
          cart[idx].qty -= 1;
          if (cart[idx].qty <= 0) cart.splice(idx, 1);
        }
        saveCart();
        renderCart();
      });
    }

    if (openBtn) openBtn.addEventListener('click', () => setDrawerOpen(true));
    if (openFromMenu) openFromMenu.addEventListener('click', () => setDrawerOpen(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setDrawerOpen(false));
    if (overlay) overlay.addEventListener('click', () => setDrawerOpen(false));

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (cart.length === 0) return;
        cart = [];
        saveCart();
        renderCart();
        showToast('Lista limpa.');
      });
    }

    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        if (cart.length === 0) {
          showToast('Adicione pelo menos um item do cardápio primeiro.');
          return;
        }

        const total = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
        const lines = cart.map(
          (item) => `• ${item.qty}x ${item.name} (${formatBRL(item.price * item.qty)})`
        );
        const note = notesInput && notesInput.value.trim() ? `\n\nObservações: ${notesInput.value.trim()}` : '';

        const message =
          `Olá, Mestre do Café! ☕\nGostaria de fazer a seguinte consulta/pedido pelo site:\n\n` +
          `${lines.join('\n')}\n\n` +
          `Estimativa: ${formatBRL(total)}${note}`;

        const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) {
        setDrawerOpen(false);
      }
    });

    renderCart();
  };

  // 7. Carrossel Interativo de Depoimentos
  const initCarousel = () => {
    const track = document.getElementById('testimonialTrack');
    const prevBtn = document.getElementById('prevTestimonial');
    const nextBtn = document.getElementById('nextTestimonial');
    const dotsWrap = document.getElementById('carouselDots');
    if (!track) return;

    const slides = Array.from(track.children);
    let current = 0;
    let autoplayId = null;

    const goTo = (index) => {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      if (dotsWrap) {
        dotsWrap.querySelectorAll('.carousel-dot').forEach((dot, i) => {
          dot.classList.toggle('active', i === current);
          dot.setAttribute('aria-selected', String(i === current));
        });
      }
    };

    if (dotsWrap) {
      dotsWrap.innerHTML = slides
        .map(
          (_, i) =>
            `<button class="carousel-dot ${i === 0 ? 'active' : ''}" type="button" role="tab" aria-label="Ver depoimento ${i + 1}" aria-selected="${i === 0}"></button>`
        )
        .join('');

      dotsWrap.querySelectorAll('.carousel-dot').forEach((dot, i) => {
        dot.addEventListener('click', () => {
          goTo(i);
          resetAutoplay();
        });
      });
    }

    const startAutoplay = () => {
      autoplayId = setInterval(() => goTo(current + 1), 6000);
    };

    const resetAutoplay = () => {
      clearInterval(autoplayId);
      startAutoplay();
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        goTo(current - 1);
        resetAutoplay();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        goTo(current + 1);
        resetAutoplay();
      });
    }

    const wrapper = track.closest('.carousel-wrapper');
    if (wrapper) {
      wrapper.addEventListener('mouseenter', () => clearInterval(autoplayId));
      wrapper.addEventListener('mouseleave', startAutoplay);
    }

    startAutoplay();
  };

  // 8. Lightbox Modal da Galeria
  const initLightbox = () => {
    const items = Array.from(document.querySelectorAll('.bento-item'));
    const modal = document.getElementById('lightboxModal');
    const imgEl = document.getElementById('lightboxImg');
    const capEl = document.getElementById('lightboxCaption');
    const closeBtn = document.getElementById('lightboxClose');
    const prevBtn = document.getElementById('lightboxPrev');
    const nextBtn = document.getElementById('lightboxNext');

    if (!modal || !items.length) return;

    let activeIndex = 0;

    const showImage = (index) => {
      activeIndex = (index + items.length) % items.length;
      const img = items[activeIndex].querySelector('img');
      const caption = items[activeIndex].querySelector('figcaption span');
      if (imgEl && img) {
        imgEl.src = img.src;
        imgEl.alt = img.alt;
      }
      if (capEl) {
        capEl.textContent = caption ? `${caption.textContent} — Mestre do Café` : img?.alt || '';
      }
    };

    const openLightbox = (index) => {
      showImage(index);
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('no-scroll');
    };

    const closeLightbox = () => {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('no-scroll');
    };

    items.forEach((item, index) => {
      item.addEventListener('click', () => openLightbox(index));
    });

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (prevBtn) prevBtn.addEventListener('click', () => showImage(activeIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => showImage(activeIndex + 1));

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') showImage(activeIndex - 1);
      if (e.key === 'ArrowRight') showImage(activeIndex + 1);
    });
  };

  // Inicialização Geral
  document.addEventListener('DOMContentLoaded', () => {
    const yearEl = document.getElementById('currentYear');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    refreshIcons();
    initPreloader();
    initNavigation();
    updateLiveStatus();
    setInterval(updateLiveStatus, 60000);
    initScrollReveal();
    initMenuFilters();
    initCart();
    initCarousel();
    initLightbox();
  });
})();
