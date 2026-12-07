/**
 * Cilan Goldthred — Handmade Crochet Studio Storefront
 * Reads live catalog, categories, config, and reviews from CilanStore (js/store.js)
 * and records customer bag orders & custom requests directly for Admin management.
 */

(function () {
  "use strict";

  const Store = window.CilanStore;
  const esc = Store.escapeHtml;

  let activeCategory = "all";
  let searchTerm = "";
  let activeModalProduct = null;
  let activeModalQty = 1;
  let lastFocusedElement = null;
  let toastTimer = null;

  // ============================================================================
  // 1. INITIALIZATION
  // ============================================================================
  document.addEventListener("DOMContentLoaded", () => {
    refreshStorefront();
    initMobileNav();
    initGalleryControls();
    initProductModal();
    initBagModal();
    initCustomOrderBuilder();

    // Live-sync when Admin edits data in another tab
    window.addEventListener("storage", (event) => {
      if (event.key === Store.STORAGE_KEY) {
        refreshStorefront();
      }
    });

    // Optional Firebase RTDB cloud pull
    const cfg = Store.getConfig();
    if (cfg.firebaseDbUrl) {
      Store.pullFromCloud()
        .then((remote) => {
          if (remote) refreshStorefront();
        })
        .catch(() => {});
    }
  });

  function refreshStorefront() {
    applyStudioConfig();
    renderHeroSpotlight();
    renderCategoryFilters();
    renderProducts();
    populateCustomCategories();
    renderReviews();
    updateBagBadge();
  }

  // ============================================================================
  // 2. STUDIO CONFIG SYNC
  // ============================================================================
  function applyStudioConfig() {
    const cfg = Store.getConfig();

    document.querySelectorAll("[data-shop-name]").forEach((el) => {
      el.textContent = cfg.shopName;
    });

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el && value != null) el.textContent = value;
    };

    setText("announcement-text", cfg.announcement);
    setText("announcement-highlight", cfg.announcementHighlight);
    setText("brand-tagline-pill", cfg.tagline);
    setText("hero-eyebrow", cfg.heroEyebrow);
    setText("hero-title", cfg.heroTitle);
    setText("hero-lead", cfg.heroLead);
    setText("contact-wa-display", cfg.whatsappDisplay);
    setText("meta-wa-display", cfg.whatsappDisplay);
    setText("meta-email-display", cfg.email);
    setText("meta-hours-display", cfg.hours);

    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    const waCleanUrl = `https://wa.me/${String(cfg.whatsappNumber).replace(/\D/g, "")}`;
    const mailHref = `mailto:${cfg.email}?subject=${encodeURIComponent(
      `${cfg.shopName} — Handmade Order Inquiry`
    )}`;

    const emailLink = document.getElementById("email-link");
    if (emailLink) emailLink.href = mailHref;

    const metaEmail = document.getElementById("meta-email-link");
    if (metaEmail) {
      metaEmail.href = `mailto:${cfg.email}`;
    }

    const footerEmail = document.getElementById("footer-email-link");
    if (footerEmail) {
      footerEmail.href = `mailto:${cfg.email}`;
      footerEmail.textContent = cfg.email;
    }

    const metaWa = document.getElementById("meta-wa-link");
    if (metaWa) metaWa.href = waCleanUrl;

    const footerWa = document.getElementById("footer-wa-link");
    if (footerWa) {
      footerWa.href = waCleanUrl;
      footerWa.textContent = cfg.whatsappDisplay;
    }

    document.querySelectorAll(".whatsapp-link").forEach((link) => {
      const customMsg =
        link.getAttribute("data-wa-message") ||
        `Hi! I'd love to order from ${cfg.shopName}.`;
      link.href = Store.buildWhatsAppUrl(customMsg, cfg);
    });
  }

  // ============================================================================
  // 3. MOBILE NAVIGATION
  // ============================================================================
  function initMobileNav() {
    const toggleBtn = document.getElementById("nav-toggle");
    const drawer = document.getElementById("mobile-drawer");
    if (!toggleBtn || !drawer) return;

    const setOpen = (open) => {
      toggleBtn.setAttribute("aria-expanded", String(open));
      drawer.hidden = !open;
    };

    toggleBtn.addEventListener("click", () => {
      const currentlyOpen = toggleBtn.getAttribute("aria-expanded") === "true";
      setOpen(!currentlyOpen);
    });

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !drawer.hidden) {
        setOpen(false);
        toggleBtn.focus();
      }
    });
  }

  // ============================================================================
  // 4. HERO SPOTLIGHT & DYNAMIC CATEGORIES
  // ============================================================================
  function renderHeroSpotlight() {
    const container = document.getElementById("hero-spotlight");
    if (!container) return;

    const categories = Store.getCategories();
    const products = Store.getProducts({ publicOnly: true });
    let featured = categories.filter((c) => c.featured).slice(0, 3);
    if (featured.length === 0) featured = categories.slice(0, 3);

    container.innerHTML = featured
      .map((cat) => {
        const count = products.filter((p) => p.category === cat.id).length;
        return `
          <a href="#gallery" class="spotlight-chip" data-jump-filter="${esc(cat.id)}">
            <div class="spotlight-thumb">
              <img src="${esc(cat.image || "assets/images/hero-crochet.jpg")}" alt="${esc(cat.name)}" />
            </div>
            <div class="spotlight-meta">
              <span class="spotlight-name">${esc(cat.name)}</span>
              <span class="spotlight-sub">${count} ${count === 1 ? "piece" : "pieces"} &rarr;</span>
            </div>
          </a>
        `;
      })
      .join("");

    container.querySelectorAll("[data-jump-filter]").forEach((chip) => {
      chip.addEventListener("click", () => {
        setActiveCategoryFilter(chip.getAttribute("data-jump-filter"));
      });
    });
  }

  function renderCategoryFilters() {
    const container = document.getElementById("gallery-filter-pills");
    if (!container) return;

    const categories = Store.getCategories();
    const products = Store.getProducts({ publicOnly: true });

    if (activeCategory !== "all" && !categories.some((c) => c.id === activeCategory)) {
      activeCategory = "all";
    }

    const pills = [
      { id: "all", name: "All Pieces", count: products.length },
      ...categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        count: products.filter((p) => p.category === cat.id).length,
      })),
    ];

    container.innerHTML = pills
      .map((pill) => {
        const isActive = pill.id === activeCategory;
        return `
          <button
            class="filter-btn${isActive ? " is-active" : ""}"
            type="button"
            role="tab"
            aria-selected="${isActive}"
            data-filter="${esc(pill.id)}"
          >
            ${esc(pill.name)} <span class="count-badge">${pill.count}</span>
          </button>
        `;
      })
      .join("");

    container.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setActiveCategoryFilter(btn.dataset.filter || "all");
      });
    });
  }

  function initGalleryControls() {
    const searchInput = document.getElementById("product-search");
    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        searchTerm = event.target.value.trim().toLowerCase();
        renderProducts();
      });
    }

    const resetBtn = document.getElementById("reset-filters-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        searchTerm = "";
        if (searchInput) searchInput.value = "";
        setActiveCategoryFilter("all");
      });
    }
  }

  function setActiveCategoryFilter(category) {
    activeCategory = category || "all";
    document.querySelectorAll("#gallery-filter-pills .filter-btn").forEach((btn) => {
      const isCurrent = (btn.dataset.filter || "all") === activeCategory;
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-selected", String(isCurrent));
    });
    renderProducts();
  }

  function renderProducts() {
    const grid = document.getElementById("product-grid");
    const emptyState = document.getElementById("gallery-empty");
    if (!grid || !emptyState) return;

    const cfg = Store.getConfig();
    const catMap = Store.getCategoryMap();
    const products = Store.getProducts({ publicOnly: true });

    const filtered = products.filter((product) => {
      const matchesCat = activeCategory === "all" || product.category === activeCategory;
      const catLabel = (catMap[product.category] || "").toLowerCase();
      const matchesSearch =
        !searchTerm ||
        product.title.toLowerCase().includes(searchTerm) ||
        (product.shortDesc || "").toLowerCase().includes(searchTerm) ||
        (product.badge || "").toLowerCase().includes(searchTerm) ||
        catLabel.includes(searchTerm);
      return matchesCat && matchesSearch;
    });

    grid.innerHTML = "";

    if (filtered.length === 0) {
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;

    filtered.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const isSoldOut = product.status === "sold-out";
      const catName = catMap[product.category] || "Handmade";
      const badgeLabel = isSoldOut ? "Sold Out" : product.badge || "Handmade";
      const imgPosStyle = product.imagePosition
        ? `style="object-position: ${esc(product.imagePosition)};"`
        : "";

      const waOrderMessage = `Hi ${cfg.shopName}! I'd like to inquire about "${product.title}" (${Store.formatPriceWithCode(
        product.price,
        cfg
      )}).`;

      card.innerHTML = `
        <div class="product-thumb" role="button" tabindex="0" aria-label="View details for ${esc(product.title)}">
          <div class="product-thumb-frame">
            <img src="${esc(product.image)}" alt="${esc(product.title)} handmade crochet" loading="lazy" ${imgPosStyle} />
          </div>
          <span class="product-tag${isSoldOut ? " is-sold-out" : ""}">${esc(badgeLabel)}</span>
        </div>
        <div class="product-body">
          <span class="product-category">${esc(catName)}</span>
          <h3 class="product-title">${esc(product.title)}</h3>
          <p class="product-desc">${esc(product.shortDesc || "")}</p>
          <div class="product-footer">
            <span class="product-price">${esc(Store.formatPrice(product.price, cfg))}</span>
            <div class="product-actions">
              <button type="button" class="btn btn-outline btn-sm details-trigger">
                Details
              </button>
              ${
                isSoldOut
                  ? `<a href="${Store.buildWhatsAppUrl(waOrderMessage, cfg)}" class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer">Inquire</a>`
                  : `<button type="button" class="btn btn-primary btn-sm add-bag-trigger">+ Bag</button>`
              }
            </div>
          </div>
        </div>
      `;

      const thumb = card.querySelector(".product-thumb");
      const detailsBtn = card.querySelector(".details-trigger");
      const addBagBtn = card.querySelector(".add-bag-trigger");

      thumb.addEventListener("click", () => openProductModal(product));
      thumb.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProductModal(product);
        }
      });
      detailsBtn.addEventListener("click", () => openProductModal(product));

      if (addBagBtn) {
        addBagBtn.addEventListener("click", () => {
          addToBag(product, 1, "");
          showToast(`Added "${product.title}" to your Order Bag`);
        });
      }

      grid.appendChild(card);
    });
  }

  // ============================================================================
  // 5. PRODUCT QUICK-VIEW MODAL
  // ============================================================================
  function initProductModal() {
    const modal = document.getElementById("product-modal");
    const closeBtn = document.getElementById("modal-close");
    const colorInput = document.getElementById("modal-color-note");
    const decBtn = document.getElementById("modal-qty-dec");
    const incBtn = document.getElementById("modal-qty-inc");
    const addBagBtn = document.getElementById("modal-add-bag-btn");

    if (!modal || !closeBtn) return;

    closeBtn.addEventListener("click", closeProductModal);

    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeProductModal();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) closeProductModal();
    });

    if (colorInput) {
      colorInput.addEventListener("input", updateModalWhatsAppLink);
    }

    if (decBtn) {
      decBtn.addEventListener("click", () => {
        activeModalQty = Math.max(1, activeModalQty - 1);
        document.getElementById("modal-qty-val").textContent = activeModalQty;
        updateModalWhatsAppLink();
      });
    }

    if (incBtn) {
      incBtn.addEventListener("click", () => {
        activeModalQty = Math.min(20, activeModalQty + 1);
        document.getElementById("modal-qty-val").textContent = activeModalQty;
        updateModalWhatsAppLink();
      });
    }

    if (addBagBtn) {
      addBagBtn.addEventListener("click", () => {
        if (!activeModalProduct || activeModalProduct.status === "sold-out") return;
        const note = (document.getElementById("modal-color-note")?.value || "").trim();
        addToBag(activeModalProduct, activeModalQty, note);
        closeProductModal();
        openBagModal();
      });
    }
  }

  function openProductModal(product) {
    const modal = document.getElementById("product-modal");
    if (!modal) return;

    const cfg = Store.getConfig();
    const catMap = Store.getCategoryMap();

    activeModalProduct = product;
    activeModalQty = 1;
    lastFocusedElement = document.activeElement;

    const modalImg = document.getElementById("modal-image");
    modalImg.src = product.image;
    modalImg.alt = `${product.title} handmade crochet`;
    modalImg.style.objectPosition = product.imagePosition || "center";

    document.getElementById("modal-category").textContent = catMap[product.category] || "Handmade";
    document.getElementById("modal-title").textContent = product.title;
    document.getElementById("modal-price").textContent = Store.formatPriceWithCode(product.price, cfg);
    document.getElementById("modal-description").textContent = product.description || product.shortDesc || "";
    document.getElementById("modal-qty-val").textContent = "1";

    const specsList = document.getElementById("modal-specs");
    specsList.innerHTML = "";
    Object.entries(product.specs || {}).forEach(([label, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      specsList.append(dt, dd);
    });

    const addBtn = document.getElementById("modal-add-bag-btn");
    if (addBtn) {
      const isSoldOut = product.status === "sold-out";
      addBtn.disabled = isSoldOut;
      addBtn.textContent = isSoldOut ? "Currently Sold Out — Inquire Below" : "Add to Order Bag";
    }

    const colorInput = document.getElementById("modal-color-note");
    if (colorInput) colorInput.value = "";

    updateModalWhatsAppLink();

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("modal-close").focus();
  }

  function updateModalWhatsAppLink() {
    const waBtn = document.getElementById("modal-wa-btn");
    const colorInput = document.getElementById("modal-color-note");
    if (!waBtn || !activeModalProduct) return;

    const cfg = Store.getConfig();
    const note = colorInput ? colorInput.value.trim() : "";
    let message = `Hi ${cfg.shopName}! I'd love to order "${activeModalProduct.title}" × ${activeModalQty} (${Store.formatPriceWithCode(
      activeModalProduct.price * activeModalQty,
      cfg
    )}).`;

    if (note) {
      message += ` Color / custom note: ${note}`;
    }

    waBtn.href = Store.buildWhatsAppUrl(message, cfg);
  }

  function closeProductModal() {
    const modal = document.getElementById("product-modal");
    if (!modal) return;

    modal.hidden = true;
    document.body.style.overflow = "";
    activeModalProduct = null;

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  // ============================================================================
  // 6. ORDER BAG & CHECKOUT MODAL
  // ============================================================================
  function addToBag(product, qty, note) {
    const cart = Store.getCart();
    const cleanNote = String(note || "").trim();
    const existing = cart.find(
      (item) => item.productId === product.id && (item.note || "") === cleanNote
    );

    if (existing) {
      existing.qty = Math.min(50, (Number(existing.qty) || 1) + qty);
    } else {
      cart.push({
        productId: product.id,
        title: product.title,
        category: product.category,
        price: Number(product.price) || 0,
        qty: Number(qty) || 1,
        note: cleanNote,
        image: product.image,
      });
    }
    Store.saveCart(cart);
    updateBagBadge();
  }

  function updateBagBadge() {
    const cart = Store.getCart();
    const count = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    const pill = document.getElementById("header-bag-count");
    if (pill) {
      pill.textContent = count;
      pill.classList.toggle("has-items", count > 0);
    }
  }

  function initBagModal() {
    const openBtn = document.getElementById("open-bag-btn");
    const modal = document.getElementById("bag-modal");
    const closeBtn = document.getElementById("bag-modal-close");
    const browseBtn = document.getElementById("bag-browse-btn");
    const doneBtn = document.getElementById("receipt-done-btn");
    const deliverySelect = document.getElementById("checkout-delivery");
    const addressGroup = document.getElementById("checkout-address-group");
    const addressInput = document.getElementById("checkout-address");
    const checkoutForm = document.getElementById("bag-checkout-form");

    if (openBtn) {
      openBtn.addEventListener("click", openBagModal);
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", closeBagModal);
    }

    if (modal) {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeBagModal();
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modal && !modal.hidden) closeBagModal();
    });

    if (browseBtn) {
      browseBtn.addEventListener("click", () => {
        closeBagModal();
        document.getElementById("gallery")?.scrollIntoView({ behavior: "smooth" });
      });
    }

    if (doneBtn) {
      doneBtn.addEventListener("click", closeBagModal);
    }

    if (deliverySelect && addressGroup && addressInput) {
      const syncAddressVisibility = () => {
        const isPickup = deliverySelect.value === "Studio Pickup";
        addressGroup.hidden = isPickup;
        addressInput.required = !isPickup;
      };
      deliverySelect.addEventListener("change", syncAddressVisibility);
      syncAddressVisibility();
    }

    if (checkoutForm) {
      checkoutForm.addEventListener("submit", handleBagCheckout);
    }
  }

  function openBagModal() {
    const modal = document.getElementById("bag-modal");
    if (!modal) return;

    document.getElementById("bag-view-active").hidden = false;
    document.getElementById("bag-view-receipt").hidden = true;
    renderBagItems();

    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeBagModal() {
    const modal = document.getElementById("bag-modal");
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function renderBagItems() {
    const container = document.getElementById("bag-items-container");
    const emptyBox = document.getElementById("bag-empty-view");
    const form = document.getElementById("bag-checkout-form");
    const subtotalEl = document.getElementById("bag-subtotal-display");
    if (!container || !emptyBox || !form || !subtotalEl) return;

    const cfg = Store.getConfig();
    const cart = Store.getCart();

    if (cart.length === 0) {
      container.innerHTML = "";
      emptyBox.hidden = false;
      form.hidden = true;
      return;
    }

    emptyBox.hidden = true;
    form.hidden = false;

    let subtotal = 0;
    container.innerHTML = cart
      .map((item, idx) => {
        const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 1);
        subtotal += lineTotal;
        return `
          <div class="bag-item-row">
            <img src="${esc(item.image || "assets/images/hero-crochet.jpg")}" alt="${esc(item.title)}" />
            <div class="bag-item-info">
              <strong>${esc(item.title)}</strong>
              <span>${esc(Store.formatPrice(item.price, cfg))}${item.note ? ` • Note: ${esc(item.note)}` : ""}</span>
            </div>
            <div class="bag-item-controls">
              <div class="bag-qty-mini">
                <button type="button" data-bag-act="dec" data-idx="${idx}" aria-label="Decrease">&minus;</button>
                <span>${item.qty}</span>
                <button type="button" data-bag-act="inc" data-idx="${idx}" aria-label="Increase">+</button>
              </div>
              <button type="button" class="bag-remove-btn" data-bag-act="remove" data-idx="${idx}" aria-label="Remove">&times;</button>
            </div>
          </div>
        `;
      })
      .join("");

    subtotalEl.textContent = Store.formatPriceWithCode(subtotal, cfg);

    container.querySelectorAll("[data-bag-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-idx"));
        const act = btn.getAttribute("data-bag-act");
        const current = Store.getCart();
        if (!current[idx]) return;

        if (act === "inc") current[idx].qty = Math.min(50, current[idx].qty + 1);
        else if (act === "dec") {
          if (current[idx].qty > 1) current[idx].qty -= 1;
          else current.splice(idx, 1);
        } else if (act === "remove") {
          current.splice(idx, 1);
        }

        Store.saveCart(current);
        updateBagBadge();
        renderBagItems();
      });
    });
  }

  function handleBagCheckout(event) {
    event.preventDefault();
    const cart = Store.getCart();
    if (cart.length === 0) return;

    const cfg = Store.getConfig();
    const customerName = document.getElementById("checkout-name").value.trim();
    const customerPhone = document.getElementById("checkout-phone").value.trim();
    const deliveryMethod = document.getElementById("checkout-delivery").value;
    const deliveryAddress =
      deliveryMethod === "Studio Pickup"
        ? "Studio Pickup"
        : document.getElementById("checkout-address").value.trim();
    const notes = document.getElementById("checkout-notes").value.trim();

    const order = Store.createOrder({
      type: "product",
      customerName,
      customerPhone,
      deliveryMethod,
      deliveryAddress,
      items: cart,
      adminNotes: notes ? `Customer note: ${notes}` : "",
      status: "pending",
    });

    // Clear bag
    Store.saveCart([]);
    updateBagBadge();

    // Compose WhatsApp confirmation message
    const lines = order.items.map(
      (i) =>
        `• ${i.title} × ${i.qty} — ${Store.formatPrice(i.price * i.qty, cfg)}${
          i.note ? ` (${i.note})` : ""
        }`
    );
    let waMsg = `Hi ${cfg.shopName}! I just placed order *${order.id}* on your website:\n\n`;
    waMsg += lines.join("\n");
    waMsg += `\n\n*Total:* ${Store.formatPriceWithCode(order.total, cfg)}`;
    waMsg += `\n*Name:* ${customerName}`;
    waMsg += `\n*Phone:* ${customerPhone}`;
    waMsg += `\n*Method:* ${deliveryMethod}${deliveryMethod === "Delivery" ? ` (${deliveryAddress})` : ""}`;
    if (notes) waMsg += `\n*Note:* ${notes}`;

    document.getElementById("bag-view-active").hidden = true;
    document.getElementById("bag-view-receipt").hidden = false;
    document.getElementById("receipt-id-code").textContent = `#${order.id}`;
    document.getElementById("receipt-summary-box").innerHTML = `
      <div><strong>Customer:</strong> ${esc(order.customerName)} (${esc(order.customerPhone)})</div>
      <div><strong>Fulfillment:</strong> ${
        order.deliveryMethod === "Studio Pickup"
          ? "Studio Pickup"
          : `${esc(order.deliveryMethod)} — ${esc(order.deliveryAddress)}`
      }</div>
      <div><strong>Total:</strong> ${esc(Store.formatPriceWithCode(order.total, cfg))}</div>
    `;
    document.getElementById("receipt-wa-link").href = Store.buildWhatsAppUrl(waMsg, cfg);
    event.target.reset();
  }

  // ============================================================================
  // 7. CUSTOM ORDER BUILDER & STYLE INSPIRATION PRESETS
  // ============================================================================
  function populateCustomCategories() {
    const select = document.getElementById("custom-category");
    if (!select) return;

    const currentVal = select.value;
    const categories = Store.getCategories();
    const options = [
      ...categories.map((c) => c.name),
      "Amigurumi / Gift Set",
      "Custom Idea / Bespoke Piece",
    ];

    select.innerHTML = options
      .map((label) => `<option value="${esc(label)}">${esc(label)}</option>`)
      .join("");

    if (currentVal && options.includes(currentVal)) {
      select.value = currentVal;
    }
  }

  function initCustomOrderBuilder() {
    const form = document.getElementById("custom-order-form");
    const paletteInput = document.getElementById("custom-palette");
    const swatches = document.querySelectorAll(".swatch-btn");
    const copyBtn = document.getElementById("copy-request-btn");
    const feedback = document.getElementById("form-feedback");

    // Custom inspiration card click-to-prefill
    document.querySelectorAll(".inspire-card[data-custom-preset]").forEach((card) => {
      card.addEventListener("click", () => {
        const preset = card.getAttribute("data-custom-preset");
        const select = document.getElementById("custom-category");
        if (select && preset) {
          const match = Array.from(select.options).find(
            (opt) => opt.value.toLowerCase() === preset.toLowerCase()
          );
          if (match) select.value = match.value;
        }
        document.getElementById("custom-name")?.focus();
        showToast(`Selected "${preset}" in Custom Request builder`);
      });
    });

    swatches.forEach((btn) => {
      btn.addEventListener("click", () => {
        swatches.forEach((s) => s.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        if (paletteInput) {
          paletteInput.value = btn.dataset.palette || "Custom Palette";
        }
      });
    });

    const composeCustomMessage = (orderId) => {
      const cfg = Store.getConfig();
      const name = (document.getElementById("custom-name")?.value || "").trim() || "A customer";
      const phone = (document.getElementById("custom-phone")?.value || "").trim();
      const category = document.getElementById("custom-category")?.value || "Handmade Item";
      const palette = paletteInput?.value || "Warm Terracotta & Cream";
      const notes = (document.getElementById("custom-notes")?.value || "").trim();

      let msg = `Hi ${cfg.shopName}! My name is ${name}`;
      if (orderId) msg += ` (Ref: #${orderId})`;
      msg += `, and I'd love to request a custom crochet order:\n`;
      msg += `• Item: ${category}\n`;
      msg += `• Preferred Colors: ${palette}`;
      if (phone) msg += `\n• Phone: ${phone}`;
      if (notes) msg += `\n• Details / Timeline: ${notes}`;
      return msg;
    };

    if (form) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const cfg = Store.getConfig();
        const name = (document.getElementById("custom-name")?.value || "").trim();
        const phone = (document.getElementById("custom-phone")?.value || "").trim();
        const category = document.getElementById("custom-category")?.value || "Custom Item";
        const palette = paletteInput?.value || "Warm Terracotta & Cream";
        const notes = (document.getElementById("custom-notes")?.value || "").trim();

        const order = Store.createOrder({
          type: "custom",
          customerName: name || "Custom Inquiry",
          customerPhone: phone,
          deliveryMethod: "Delivery",
          deliveryAddress: "To be confirmed",
          items: [
            {
              productId: "custom-request",
              title: `Custom Request: ${category}`,
              category: "custom",
              price: 0,
              qty: 1,
              note: `${palette}${notes ? ` — ${notes}` : ""}`,
              image: "assets/images/inspire-custom-frocks.jpg",
            },
          ],
          customDetails: { category, palette, notes },
          total: 0,
          status: "pending",
          adminNotes: notes ? `Client request: ${notes}` : "Awaiting quote on WhatsApp.",
        });

        const message = composeCustomMessage(order.id);
        window.open(Store.buildWhatsAppUrl(message, cfg), "_blank", "noopener,noreferrer");
        if (feedback) {
          feedback.textContent = `Request #${order.id} saved! Opening WhatsApp to finalize colors & pricing...`;
        }
        form.reset();
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const message = composeCustomMessage();
        try {
          await navigator.clipboard.writeText(message);
          if (feedback) {
            feedback.textContent = "Request message copied! You can paste it into WhatsApp or email.";
          }
        } catch {
          if (feedback) {
            feedback.textContent = "Could not access clipboard automatically — click Submit & Send above!";
          }
        }
      });
    }
  }

  // ============================================================================
  // 8. REVIEWS & TOAST
  // ============================================================================
  function renderReviews() {
    const grid = document.getElementById("reviews-grid");
    if (!grid) return;

    const reviews = Store.getReviews(true);
    grid.innerHTML = reviews
      .map((rev) => {
        const starsCount = Math.min(5, Math.max(1, Number(rev.rating) || 5));
        const starsStr = "★".repeat(starsCount) + "☆".repeat(5 - starsCount);
        return `
          <article class="review-card">
            <div class="stars" aria-label="${starsCount} out of 5 stars">${starsStr}</div>
            <p>“${esc(rev.quote)}”</p>
            <cite>— ${esc(rev.author)}${rev.item ? `, ${esc(rev.item)}` : ""}</cite>
          </article>
        `;
      })
      .join("");
  }

  function showToast(text) {
    const toast = document.getElementById("store-toast");
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }
})();
