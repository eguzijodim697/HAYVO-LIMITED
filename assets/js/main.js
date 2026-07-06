// assets/js/main.js
// Shared behaviour for every HAYVO page: cart state, Stripe product loading,
// rendering, checkout, and small UI interactions (nav, FAQ, forms).

(function () {
  'use strict';

  const CART_KEY = 'hayvo_cart_v1';

  /* ----------------------------------------------------------------------
     Cart storage
  ---------------------------------------------------------------------- */
  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartCount();
  }

  function addToCart(product, qty) {
    qty = qty || 1;
    const cart = getCart();
    const existing = cart.find((i) => i.priceId === product.priceId);
    if (existing) {
      existing.quantity += qty;
    } else {
      cart.push({
        priceId: product.priceId,
        productId: product.id,
        name: product.name,
        image: (product.images && product.images[0]) || '',
        unitAmount: product.unitAmount,
        currency: product.currency,
        formattedPrice: product.formattedPrice,
        quantity: qty
      });
    }
    saveCart(cart);
    renderCartDrawer();
  }

  function updateQty(priceId, delta) {
    const cart = getCart();
    const item = cart.find((i) => i.priceId === priceId);
    if (!item) return;
    item.quantity += delta;
    const filtered = item.quantity <= 0 ? cart.filter((i) => i.priceId !== priceId) : cart;
    saveCart(filtered);
    renderCartDrawer();
  }

  function removeFromCart(priceId) {
    const cart = getCart().filter((i) => i.priceId !== priceId);
    saveCart(cart);
    renderCartDrawer();
  }

  function cartCount() {
    return getCart().reduce((sum, i) => sum + i.quantity, 0);
  }

  function cartSubtotal() {
    return getCart().reduce((sum, i) => sum + i.unitAmount * i.quantity, 0);
  }

  function formatMoney(amountInMinorUnits, currency) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: (currency || 'gbp').toUpperCase()
    }).format(amountInMinorUnits / 100);
  }

  function updateCartCount() {
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      const count = cartCount();
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }

  /* ----------------------------------------------------------------------
     Cart drawer rendering
  ---------------------------------------------------------------------- */
  function renderCartDrawer() {
    const itemsEl = document.querySelector('[data-cart-items]');
    const subtotalEl = document.querySelector('[data-cart-subtotal]');
    if (!itemsEl) return;

    const cart = getCart();

    if (!cart.length) {
      itemsEl.innerHTML = '<div class="cart-empty">Your basket is empty.<br>Browse the collection to add products.</div>';
      if (subtotalEl) subtotalEl.textContent = formatMoney(0, 'gbp');
      return;
    }

    itemsEl.innerHTML = cart.map((item) => `
      <div class="cart-item">
        ${item.image
          ? `<img class="cart-item-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">`
          : `<div class="cart-item-img"></div>`}
        <div>
          <div class="cart-item-name">${escapeHtml(item.name)}</div>
          <div class="cart-item-price">${item.formattedPrice} each</div>
          <div class="qty-control">
            <button type="button" data-qty-minus="${item.priceId}" aria-label="Decrease quantity">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-qty-plus="${item.priceId}" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <button type="button" class="cart-item-remove" data-remove="${item.priceId}">Remove</button>
      </div>
    `).join('');

    if (subtotalEl) {
      const currency = cart[0].currency;
      subtotalEl.textContent = formatMoney(cartSubtotal(), currency);
    }

    itemsEl.querySelectorAll('[data-qty-minus]').forEach((btn) =>
      btn.addEventListener('click', () => updateQty(btn.dataset.qtyMinus, -1)));
    itemsEl.querySelectorAll('[data-qty-plus]').forEach((btn) =>
      btn.addEventListener('click', () => updateQty(btn.dataset.qtyPlus, 1)));
    itemsEl.querySelectorAll('[data-remove]').forEach((btn) =>
      btn.addEventListener('click', () => removeFromCart(btn.dataset.remove)));
  }

  function openCartDrawer() {
    document.querySelector('[data-cart-drawer]')?.classList.add('open');
    document.querySelector('[data-cart-overlay]')?.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderCartDrawer();
  }

  function closeCartDrawer() {
    document.querySelector('[data-cart-drawer]')?.classList.remove('open');
    document.querySelector('[data-cart-overlay]')?.classList.remove('open');
    document.body.style.overflow = '';
  }

  async function goToCheckout() {
    const cart = getCart();
    const errorEl = document.querySelector('[data-cart-error]');
    const btn = document.querySelector('[data-checkout-btn]');
    if (!cart.length) return;

    if (errorEl) errorEl.textContent = '';
    if (btn) { btn.disabled = true; btn.textContent = 'Redirecting to secure checkout…'; }

    try {
      const res = await fetch(window.HAYVO_CONFIG.API.checkout, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cart: cart.map((i) => ({ priceId: i.priceId, quantity: i.quantity }))
        })
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Checkout failed');
      window.location.href = data.url;
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message || 'Something went wrong. Please try again.';
      if (btn) { btn.disabled = false; btn.textContent = 'Checkout securely'; }
    }
  }

  /* ----------------------------------------------------------------------
     Product fetching
  ---------------------------------------------------------------------- */
  async function fetchProducts() {
    const res = await fetch(window.HAYVO_CONFIG.API.products);
    if (!res.ok) throw new Error('Unable to load products');
    const data = await res.json();
    return data.products || [];
  }

  async function fetchProduct(id) {
    const res = await fetch(`${window.HAYVO_CONFIG.API.product}?id=${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error('Product not found');
    const data = await res.json();
    return data.product;
  }

  function productCardHtml(p) {
    const img = (p.images && p.images[0])
      ? `<img src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.name)}" loading="lazy">`
      : `<div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-soft);">No image</div>`;
    return `
      <div class="product-card" data-product-card>
        <a href="product.html?id=${encodeURIComponent(p.id)}" class="product-thumb">
          <span class="product-category-tag">${escapeHtml(p.category)}</span>
          ${img}
        </a>
        <div class="product-body">
          <a href="product.html?id=${encodeURIComponent(p.id)}"><h3 class="product-name">${escapeHtml(p.name)}</h3></a>
          <p class="product-desc">${escapeHtml(p.description)}</p>
          <div class="product-footer">
            <span class="product-price">${p.formattedPrice}</span>
            <button type="button" class="add-btn" data-add-to-cart aria-label="Add ${escapeHtml(p.name)} to basket">+</button>
          </div>
        </div>
      </div>`;
  }

  function wireAddButtons(container, products) {
    container.querySelectorAll('[data-product-card]').forEach((card, idx) => {
      const btn = card.querySelector('[data-add-to-cart]');
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        addToCart(products[idx], 1);
        btn.textContent = '✓';
        btn.classList.add('added');
        setTimeout(() => { btn.textContent = '+'; btn.classList.remove('added'); }, 1200);
      });
    });
  }

  async function renderFeaturedProducts() {
    const el = document.querySelector('[data-featured-products]');
    if (!el) return;
    el.innerHTML = Array.from({ length: 4 }).map(() => '<div class="skeleton skeleton-card"></div>').join('');
    try {
      const products = await fetchProducts();
      const featured = products.slice(0, 4);
      if (!featured.length) {
        el.innerHTML = '<div class="state-msg">Products will appear here as soon as they are published in Stripe.</div>';
        return;
      }
      el.innerHTML = featured.map(productCardHtml).join('');
      wireAddButtons(el, featured);
    } catch (e) {
      el.innerHTML = '<div class="state-msg">Unable to load products right now. Please refresh the page.</div>';
    }
  }

  async function renderProductGrid() {
    const el = document.querySelector('[data-product-grid]');
    if (!el) return;
    el.innerHTML = Array.from({ length: 8 }).map(() => '<div class="skeleton skeleton-card"></div>').join('');
    try {
      const products = await fetchProducts();
      window.__hayvoProducts = products;
      renderPillsAndGrid(products);
    } catch (e) {
      el.innerHTML = '<div class="state-msg">Unable to load products right now. Please refresh the page.</div>';
    }
  }

  function renderPillsAndGrid(products, activeCategory) {
    const el = document.querySelector('[data-product-grid]');
    const pillsEl = document.querySelector('[data-filter-pills]');
    const countEl = document.querySelector('[data-result-count]');
    activeCategory = activeCategory || 'All';

    const categories = ['All', ...Array.from(new Set(products.map((p) => p.category))).sort()];

    if (pillsEl && !pillsEl.dataset.wired) {
      pillsEl.innerHTML = categories.map((c) =>
        `<button type="button" class="filter-pill ${c === activeCategory ? 'active' : ''}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`
      ).join('');
      pillsEl.dataset.wired = 'true';
      pillsEl.querySelectorAll('[data-category]').forEach((btn) => {
        btn.addEventListener('click', () => renderPillsAndGrid(products, btn.dataset.category));
      });
    } else if (pillsEl) {
      pillsEl.querySelectorAll('[data-category]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.category === activeCategory);
      });
    }

    const filtered = activeCategory === 'All' ? products : products.filter((p) => p.category === activeCategory);

    if (!filtered.length) {
      el.innerHTML = '<div class="state-msg">No products in this category yet — check back soon.</div>';
    } else {
      el.innerHTML = filtered.map(productCardHtml).join('');
      wireAddButtons(el, filtered);
    }

    if (countEl) countEl.textContent = `${filtered.length} product${filtered.length === 1 ? '' : 's'}`;
  }

  async function renderProductDetail() {
    const el = document.querySelector('[data-product-detail]');
    if (!el) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (!id) {
      el.innerHTML = '<div class="state-msg">No product selected. <a href="products.html">Browse all products</a>.</div>';
      return;
    }
    try {
      const p = await fetchProduct(id);
      document.title = `${p.name} — HAYVO LIMITED`;
      const img = (p.images && p.images[0]) ? `<img src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.name)}">` : '';

      el.innerHTML = `
        <div class="pd-gallery">${img}</div>
        <div class="pd-info">
          <div class="pd-breadcrumb"><a href="products.html">All products</a> / ${escapeHtml(p.category)}</div>
          <span class="pd-category">${escapeHtml(p.category)}</span>
          <h1 class="pd-title">${escapeHtml(p.name)}</h1>
          <div class="pd-price">${p.formattedPrice}</div>
          <p class="pd-desc">${escapeHtml(p.description || 'A HAYVO formulation crafted for daily cosmetic care.')}</p>
          <div class="pd-meta-table">
            ${p.volume ? `<div class="pd-meta-row"><span>Volume</span><span>${escapeHtml(p.volume)}</span></div>` : ''}
            ${p.skinType ? `<div class="pd-meta-row"><span>Skin type</span><span>${escapeHtml(p.skinType)}</span></div>` : ''}
            ${p.ingredients ? `<div class="pd-meta-row"><span>Key ingredients</span><span>${escapeHtml(p.ingredients)}</span></div>` : ''}
            <div class="pd-meta-row"><span>Origin</span><span>Formulated &amp; distributed in the EU/UK</span></div>
          </div>
          <div class="pd-qty-row">
            <div class="qty-control" style="gap:14px;">
              <button type="button" data-pd-minus aria-label="Decrease quantity">−</button>
              <span data-pd-qty>1</span>
              <button type="button" data-pd-plus aria-label="Increase quantity">+</button>
            </div>
          </div>
          <div class="pd-actions">
            <button type="button" class="btn btn-primary" data-pd-add>Add to basket</button>
            <a href="products.html" class="btn btn-secondary">Continue browsing</a>
          </div>
          <div class="pd-trust">
            <div class="pd-trust-item">✓ Cosmetic-grade, not for medical use</div>
            <div class="pd-trust-item">✓ Private label available</div>
            <div class="pd-trust-item">✓ EU-wide wholesale shipping</div>
          </div>
        </div>`;

      let qty = 1;
      const qtyEl = el.querySelector('[data-pd-qty]');
      el.querySelector('[data-pd-minus]').addEventListener('click', () => {
        qty = Math.max(1, qty - 1); qtyEl.textContent = qty;
      });
      el.querySelector('[data-pd-plus]').addEventListener('click', () => {
        qty = qty + 1; qtyEl.textContent = qty;
      });
      el.querySelector('[data-pd-add]').addEventListener('click', (btnEvent) => {
        addToCart(p, qty);
        const btn = btnEvent.currentTarget;
        const original = btn.textContent;
        btn.textContent = 'Added to basket ✓';
        setTimeout(() => { btn.textContent = original; }, 1500);
        openCartDrawer();
      });
    } catch (e) {
      el.innerHTML = '<div class="state-msg">We couldn\'t find that product. <a href="products.html">Browse all products</a>.</div>';
    }
  }

  /* ----------------------------------------------------------------------
     Small utilities
  ---------------------------------------------------------------------- */
  function escapeHtml(str) {
    if (str === undefined || str === null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initNav() {
    const toggle = document.querySelector('[data-nav-toggle]');
    const nav = document.querySelector('[data-main-nav]');
    if (toggle && nav) {
      toggle.addEventListener('click', () => nav.classList.toggle('open'));
      nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));
    }
  }

  function initCartUI() {
    document.querySelectorAll('[data-cart-open]').forEach((btn) => btn.addEventListener('click', openCartDrawer));
    document.querySelectorAll('[data-cart-close]').forEach((btn) => btn.addEventListener('click', closeCartDrawer));
    document.querySelector('[data-cart-overlay]')?.addEventListener('click', closeCartDrawer);
    document.querySelector('[data-checkout-btn]')?.addEventListener('click', goToCheckout);
    updateCartCount();
  }

  function initFaq() {
    document.querySelectorAll('[data-faq-item]').forEach((item) => {
      const question = item.querySelector('.faq-question');
      question?.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        item.parentElement.querySelectorAll('[data-faq-item]').forEach((i) => i.classList.remove('open'));
        if (!isOpen) item.classList.add('open');
      });
    });
  }

  function initContactForm() {
    const form = document.querySelector('[data-contact-form]');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.style.display = 'none';
      document.querySelector('[data-form-success]')?.classList.add('show');
    });
  }

  function initFooterYear() {
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initNav();
    initCartUI();
    initFaq();
    initContactForm();
    initFooterYear();
    renderFeaturedProducts();
    renderProductGrid();
    renderProductDetail();
  });
})();
