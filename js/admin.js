/**
 * Cilan Goldthred — Admin Studio Controller
 * Full client-side administrative workspace for Orders, Products, Categories,
 * Reviews, Storefront Copy, Security Credentials, and Backups.
 */
(function () {
  "use strict";

  const Store = window.CilanStore;
  const esc = Store.escapeHtml;

  const ORDER_STATUSES = [
    { id: "pending", label: "Pending" },
    { id: "confirmed", label: "Confirmed" },
    { id: "in-progress", label: "In Progress" },
    { id: "ready", label: "Ready" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
  ];

  const PRODUCT_STATUS_LABELS = {
    "made-to-order": "Made to Order",
    available: "Ready / In Stock",
    "sold-out": "Sold Out",
    hidden: "Hidden",
  };

  const TAB_META = {
    overview: {
      title: "Studio Overview",
      subtitle: "Monitor orders, track studio workload, and jump to catalog updates.",
    },
    orders: {
      title: "Orders & Requests",
      subtitle: "Inspect customer orders, update progress status, and notify buyers via WhatsApp.",
    },
    earnings: {
      title: "Monthly Earnings",
      subtitle: "Track monthly LKR revenue, completed income, pipeline value, and top categories.",
    },
    products: {
      title: "Product Catalog",
      subtitle: "Add new crochet pieces, upload photos, adjust LKR prices, and control availability.",
    },
    categories: {
      title: "Categories & Collections",
      subtitle: "Create, edit, reorder, or remove categories shown on the storefront.",
    },
    reviews: {
      title: "Customer Reviews",
      subtitle: "Curate verified customer notes displayed on your landing page.",
    },
    settings: {
      title: "Studio Settings",
      subtitle: "Customize storefront copy, WhatsApp contact details, admin password, and backups.",
    },
  };

  let activeTab = "overview";
  let orderStatusFilter = "all";
  let orderTypeFilter = "all";
  let orderSearch = "";
  let earningsYearFilter = String(new Date().getFullYear());
  let earningsMonthFilter = "all";
  let earningsScopeFilter = "active";
  let prodCatFilter = "all";
  let prodStatusFilter = "all";
  let prodSearch = "";

  // ============================================================================
  // 1. BOOTSTRAP & AUTH GATE
  // ============================================================================
  document.addEventListener("DOMContentLoaded", () => {
    initAuthGate();
    initNavigation();
    initModals();
    initOrderHandlers();
    initEarningsHandlers();
    initProductHandlers();
    initCategoryHandlers();
    initReviewHandlers();
    initSettingsHandlers();

    const session = Store.getSession();
    if (session) {
      enterAdminWorkspace(session.username);
    } else {
      showLoginGate();
    }

    window.addEventListener("storage", (event) => {
      if (event.key === Store.STORAGE_KEY && Store.getSession()) {
        refreshAllAdminViews();
      }
    });
  });

  function initAuthGate() {
    const loginForm = document.getElementById("login-form");
    const pwInput = document.getElementById("login-password");
    const togglePwBtn = document.getElementById("toggle-login-pw");
    const errorEl = document.getElementById("login-error");
    const logoutBtn = document.getElementById("logout-btn");

    if (togglePwBtn && pwInput) {
      togglePwBtn.addEventListener("click", () => {
        const isHidden = pwInput.type === "password";
        pwInput.type = isHidden ? "text" : "password";
        togglePwBtn.textContent = isHidden ? "Hide" : "Show";
      });
    }

    if (loginForm) {
      loginForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const username = document.getElementById("login-username").value.trim();
        const password = pwInput.value;
        const remember = document.getElementById("login-remember").checked;

        if (Store.verifyAdminLogin(username, password)) {
          errorEl.hidden = true;
          Store.setSession(username, remember);
          enterAdminWorkspace(username);
          showToast("Signed in to Admin Studio");
        } else {
          errorEl.textContent = "Invalid username or password. Please try again.";
          errorEl.hidden = false;
        }
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        Store.clearSession();
        showLoginGate();
        showToast("Signed out safely");
      });
    }
  }

  function showLoginGate() {
    document.getElementById("login-view").hidden = false;
    document.getElementById("admin-shell").hidden = true;
    const store = Store.loadStore();
    const isDefault = Store.verifyAdminLogin("admin", "cilan2026");
    const hint = document.getElementById("login-default-hint");
    if (hint) hint.hidden = !isDefault;
    document.getElementById("login-password").value = "";
    if (store.adminAuth && store.adminAuth.username) {
      document.getElementById("login-username").placeholder = store.adminAuth.username;
    }
  }

  function enterAdminWorkspace(username) {
    document.getElementById("login-view").hidden = true;
    document.getElementById("admin-shell").hidden = false;
    document.getElementById("admin-user-label").textContent = username || "admin";
    refreshAllAdminViews();
    switchTab(activeTab);
  }

  // ============================================================================
  // 2. NAVIGATION & SIDEBAR
  // ============================================================================
  function initNavigation() {
    const sidebar = document.getElementById("admin-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const toggleBtn = document.getElementById("mobile-sidebar-toggle");

    const closeDrawer = () => {
      sidebar.classList.remove("is-open");
      backdrop.hidden = true;
    };

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        sidebar.classList.add("is-open");
        backdrop.hidden = false;
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", closeDrawer);
    }

    document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.getAttribute("data-tab"));
        closeDrawer();
      });
    });

    document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.getAttribute("data-goto-tab"));
      });
    });

    document.getElementById("quick-new-product-btn")?.addEventListener("click", () => openProductModal(null));
    document.getElementById("quick-new-order-btn")?.addEventListener("click", openManualOrderModal);
    document.getElementById("ov-add-product")?.addEventListener("click", () => openProductModal(null));
    document.getElementById("ov-add-category")?.addEventListener("click", () => openCategoryModal(null));
    document.getElementById("ov-add-order")?.addEventListener("click", openManualOrderModal);
  }

  function switchTab(tabId) {
    activeTab = TAB_META[tabId] ? tabId : "overview";
    document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === activeTab);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== `tab-${activeTab}`;
    });

    const meta = TAB_META[activeTab];
    document.getElementById("topbar-title").textContent = meta.title;
    document.getElementById("topbar-subtitle").textContent = meta.subtitle;
    refreshAllAdminViews();
  }

  function refreshAllAdminViews() {
    const cfg = Store.getConfig();
    document.querySelectorAll("[data-shop-name]").forEach((el) => {
      el.textContent = cfg.shopName;
    });

    updateSidebarBadges();
    renderOverview();
    renderOrdersTab();
    renderEarningsTab();
    renderProductsTab();
    renderCategoriesTab();
    renderReviewsTab();
    populateSettingsForm();
  }

  function updateSidebarBadges() {
    const orders = Store.getOrders();
    const pendingCount = orders.filter(
      (o) => o.status === "pending" || o.status === "confirmed" || o.status === "in-progress"
    ).length;
    document.getElementById("badge-pending-orders").textContent = pendingCount;
    document.getElementById("badge-products-count").textContent = Store.getProducts().length;
    document.getElementById("badge-categories-count").textContent = Store.getCategories().length;
    document.getElementById("badge-reviews-count").textContent = Store.getReviews().length;
  }

  // ============================================================================
  // 3. OVERVIEW DASHBOARD
  // ============================================================================
  function renderOverview() {
    const cfg = Store.getConfig();
    const orders = Store.getOrders();
    const products = Store.getProducts();
    const categories = Store.getCategories();

    const activeOrders = orders.filter((o) => o.status !== "cancelled");
    const revenue = activeOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const pendingCount = orders.filter((o) => o.status === "pending").length;
    const inProgressCount = orders.filter((o) => o.status === "in-progress" || o.status === "confirmed").length;
    const liveProducts = products.filter((p) => p.status !== "hidden" && p.status !== "sold-out").length;

    const kpiGrid = document.getElementById("overview-kpis");
    kpiGrid.innerHTML = `
      <div class="kpi-card">
        <span class="kpi-label">Active Order Value</span>
        <div class="kpi-value">${esc(Store.formatPrice(revenue, cfg))}</div>
        <span class="kpi-sub">Across ${activeOrders.length} active/completed orders</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pending &amp; Crafting</span>
        <div class="kpi-value">${pendingCount + inProgressCount}</div>
        <span class="kpi-sub">${pendingCount} pending confirmation • ${inProgressCount} active</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Catalog Products</span>
        <div class="kpi-value">${products.length}</div>
        <span class="kpi-sub">${liveProducts} available for order</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Categories</span>
        <div class="kpi-value">${categories.length}</div>
        <span class="kpi-sub">${categories.filter((c) => c.featured).length} featured in Hero</span>
      </div>
    `;

    const recentWrap = document.getElementById("overview-recent-orders");
    const recent = orders.slice(0, 5);
    if (recent.length === 0) {
      recentWrap.innerHTML = `<p class="empty-box">No orders recorded yet.</p>`;
    } else {
      recentWrap.innerHTML = recent
        .map((ord) => {
          const itemSummary = ord.items && ord.items[0] ? ord.items[0].title : "Custom Request";
          const extraCount = ord.items && ord.items.length > 1 ? ` +${ord.items.length - 1} more` : "";
          return `
            <div class="recent-order-row" data-open-order="${esc(ord.id)}">
              <div>
                <strong>#${esc(ord.id)} &bull; ${esc(ord.customerName)}</strong>
                <span class="muted-sub">${esc(itemSummary)}${esc(extraCount)}</span>
              </div>
              <div class="text-right">
                <span class="status-pill status-${esc(ord.status)}">${esc(ord.status.replace("-", " "))}</span>
                <span class="muted-sub">${ord.total ? esc(Store.formatPrice(ord.total, cfg)) : "Quote Needed"}</span>
              </div>
            </div>
          `;
        })
        .join("");

      recentWrap.querySelectorAll("[data-open-order]").forEach((row) => {
        row.addEventListener("click", () => openOrderDetailModal(row.getAttribute("data-open-order")));
      });
    }

    const breakdownWrap = document.getElementById("overview-status-breakdown");
    breakdownWrap.innerHTML = ORDER_STATUSES.map((st) => {
      const count = orders.filter((o) => o.status === st.id).length;
      return `
        <div class="status-stat">
          <strong>${count}</strong>
          <span>${esc(st.label)}</span>
        </div>
      `;
    }).join("");
  }

  // ============================================================================
  // 3B. MONTHLY EARNINGS ANALYTICS
  // ============================================================================
  const MONTH_NAMES_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_NAMES_FULL = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  function initEarningsHandlers() {
    const monthSel = document.getElementById("earnings-month-filter");
    if (monthSel) {
      monthSel.innerHTML =
        `<option value="all">All 12 Months</option>` +
        MONTH_NAMES_FULL.map((m, idx) => `<option value="${idx}">${esc(m)}</option>`).join("");
    }

    document.getElementById("earnings-year-filter")?.addEventListener("change", (e) => {
      earningsYearFilter = e.target.value;
      renderEarningsTab();
    });

    document.getElementById("earnings-month-filter")?.addEventListener("change", (e) => {
      earningsMonthFilter = e.target.value;
      renderEarningsTab();
    });

    document.getElementById("earnings-scope-filter")?.addEventListener("change", (e) => {
      earningsScopeFilter = e.target.value;
      renderEarningsTab();
    });

    document.getElementById("export-earnings-csv-btn")?.addEventListener("click", exportEarningsCsv);
  }

  function getMonthlySummaryRows(orders, yearNum) {
    const rows = MONTH_NAMES_FULL.map((name, monthIdx) => ({
      monthIdx,
      name,
      short: MONTH_NAMES_SHORT[monthIdx],
      totalOrders: 0,
      completedOrders: 0,
      pipelineOrders: 0,
      completedTotal: 0,
      pipelineTotal: 0,
      activeTotal: 0,
    }));

    orders.forEach((ord) => {
      if (ord.status === "cancelled") return;
      const d = new Date(ord.createdAt);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== yearNum) return;
      const row = rows[d.getMonth()];
      const amt = Number(ord.total) || 0;
      row.totalOrders += 1;
      row.activeTotal += amt;
      if (ord.status === "completed") {
        row.completedOrders += 1;
        row.completedTotal += amt;
      } else {
        row.pipelineOrders += 1;
        row.pipelineTotal += amt;
      }
    });

    return rows;
  }

  function renderEarningsTab() {
    const cfg = Store.getConfig();
    const orders = Store.getOrders();
    const catMap = Store.getCategoryMap();

    // Build year choices
    const yearSet = new Set([new Date().getFullYear()]);
    orders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) yearSet.add(d.getFullYear());
    });
    const years = Array.from(yearSet).sort((a, b) => b - a);
    if (!years.includes(Number(earningsYearFilter))) {
      earningsYearFilter = String(years[0]);
    }

    const yearSel = document.getElementById("earnings-year-filter");
    if (yearSel) {
      yearSel.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
      yearSel.value = earningsYearFilter;
    }

    const monthSel = document.getElementById("earnings-month-filter");
    if (monthSel) monthSel.value = earningsMonthFilter;

    const yearNum = Number(earningsYearFilter);
    const monthFilterNum = earningsMonthFilter === "all" ? null : Number(earningsMonthFilter);
    const completedOnly = earningsScopeFilter === "completed";
    const rows = getMonthlySummaryRows(orders, yearNum);

    // Filter orders for selected Year + optional Month + Scope
    const periodOrders = orders.filter((ord) => {
      if (ord.status === "cancelled") return false;
      if (completedOnly && ord.status !== "completed") return false;
      const d = new Date(ord.createdAt);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== yearNum) return false;
      if (monthFilterNum !== null && d.getMonth() !== monthFilterNum) return false;
      return true;
    });

    const periodEarnings = periodOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const periodCompleted = periodOrders
      .filter((o) => o.status === "completed")
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const periodPipeline = periodOrders
      .filter((o) => o.status !== "completed")
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    // Current calendar month vs previous month
    const now = new Date();
    const curMonthIdx = now.getMonth();
    const curYear = now.getFullYear();
    const prevDate = new Date(curYear, curMonthIdx - 1, 1);
    const sumMonth = (y, m) =>
      orders
        .filter((o) => {
          if (o.status === "cancelled") return false;
          if (completedOnly && o.status !== "completed") return false;
          const d = new Date(o.createdAt);
          return !Number.isNaN(d.getTime()) && d.getFullYear() === y && d.getMonth() === m;
        })
        .reduce((s, o) => s + (Number(o.total) || 0), 0);

    const thisMonthTotal = sumMonth(curYear, curMonthIdx);
    const lastMonthTotal = sumMonth(prevDate.getFullYear(), prevDate.getMonth());
    let monthDeltaText = `No orders recorded in ${MONTH_NAMES_SHORT[prevDate.getMonth()]}`;
    if (lastMonthTotal > 0) {
      const pct = Math.round(((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100);
      monthDeltaText = `${pct >= 0 ? "+" : ""}${pct}% vs ${MONTH_NAMES_SHORT[prevDate.getMonth()]} (${Store.formatPrice(
        lastMonthTotal,
        cfg
      )})`;
    } else if (thisMonthTotal > 0) {
      monthDeltaText = `${MONTH_NAMES_FULL[curMonthIdx]} ${curYear}`;
    }

    const avgOrder = periodOrders.length > 0 ? Math.round(periodEarnings / periodOrders.length) : 0;
    const bestRow = rows.slice().sort((a, b) => {
      const valA = completedOnly ? a.completedTotal : a.activeTotal;
      const valB = completedOnly ? b.completedTotal : b.activeTotal;
      return valB - valA;
    })[0];
    const bestMonthVal = bestRow ? (completedOnly ? bestRow.completedTotal : bestRow.activeTotal) : 0;

    const periodLabel =
      monthFilterNum !== null ? `${MONTH_NAMES_FULL[monthFilterNum]} ${yearNum}` : `Year ${yearNum}`;

    document.getElementById("earnings-kpis").innerHTML = `
      <div class="kpi-card">
        <span class="kpi-label">${esc(periodLabel)} Earnings</span>
        <div class="kpi-value">${esc(Store.formatPrice(periodEarnings, cfg))}</div>
        <span class="kpi-sub">${periodOrders.length} ${periodOrders.length === 1 ? "order" : "orders"} in selected scope</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">This Month (${esc(MONTH_NAMES_SHORT[curMonthIdx])})</span>
        <div class="kpi-value">${esc(Store.formatPrice(thisMonthTotal, cfg))}</div>
        <span class="kpi-sub">${esc(monthDeltaText)}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Completed vs Pipeline</span>
        <div class="kpi-value">${esc(Store.formatPrice(periodCompleted, cfg))}</div>
        <span class="kpi-sub">${
          completedOnly
            ? "Realized completed revenue"
            : `+ ${Store.formatPrice(periodPipeline, cfg)} in active pipeline`
        }</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Avg. Order Value</span>
        <div class="kpi-value">${esc(Store.formatPrice(avgOrder, cfg))}</div>
        <span class="kpi-sub">${
          bestMonthVal > 0
            ? `Top month: ${bestRow.short} (${Store.formatPrice(bestMonthVal, cfg)})`
            : "No orders in period"
        }</span>
      </div>
    `;

    // Render 12-month Bar Chart
    document.getElementById("earnings-chart-title").textContent = `${yearNum} Monthly Revenue`;
    const maxMonthVal = Math.max(
      1,
      ...rows.map((r) => (completedOnly ? r.completedTotal : r.activeTotal))
    );

    const chartEl = document.getElementById("earnings-bar-chart");
    chartEl.innerHTML = `
      <div class="earnings-bars">
        ${rows
          .map((r) => {
            const totalForBar = completedOnly ? r.completedTotal : r.activeTotal;
            const compPct = Math.round((r.completedTotal / maxMonthVal) * 100);
            const pipePct = completedOnly ? 0 : Math.round((r.pipelineTotal / maxMonthVal) * 100);
            const isSelected = monthFilterNum === r.monthIdx;
            const compactAmt =
              totalForBar >= 1000 ? `${(totalForBar / 1000).toFixed(totalForBar % 1000 === 0 ? 0 : 1)}k` : totalForBar > 0 ? totalForBar : "";
            return `
              <button
                type="button"
                class="earnings-bar-col${isSelected ? " is-selected" : ""}"
                data-chart-month="${r.monthIdx}"
                title="${esc(r.name)}: ${esc(Store.formatPrice(totalForBar, cfg))} (${r.totalOrders} orders)"
              >
                <span class="bar-amount-tag">${esc(compactAmt)}</span>
                <div class="bar-track">
                  <div class="bar-seg-completed" style="height:${compPct}%;"></div>
                  <div class="bar-seg-pipeline" style="height:${pipePct}%;"></div>
                </div>
                <span class="bar-month-label">${esc(r.short)}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;

    chartEl.querySelectorAll("[data-chart-month]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const clicked = btn.getAttribute("data-chart-month");
        earningsMonthFilter = earningsMonthFilter === clicked ? "all" : clicked;
        renderEarningsTab();
      });
    });

    // Category Breakdown
    document.getElementById("earnings-cat-subtitle").textContent = `${periodLabel} • ${
      completedOnly ? "Completed only" : "All active orders"
    }`;
    const catTotals = {};
    periodOrders.forEach((ord) => {
      const ordTotal = Number(ord.total) || 0;
      const items = Array.isArray(ord.items) ? ord.items : [];
      const rawItemsSum = items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.qty) || 1), 0);

      if (items.length > 0 && rawItemsSum > 0) {
        const scale = ordTotal > 0 ? ordTotal / rawItemsSum : 0;
        items.forEach((i) => {
          const catKey = i.category || "custom";
          const catName = catKey === "custom" ? "Custom Requests" : catMap[catKey] || catKey;
          const lineAmt = (Number(i.price) || 0) * (Number(i.qty) || 1) * scale;
          if (!catTotals[catName]) catTotals[catName] = { amount: 0, count: 0 };
          catTotals[catName].amount += lineAmt;
          catTotals[catName].count += Number(i.qty) || 1;
        });
      } else {
        const fallbackCat = ord.type === "custom" ? "Custom Requests" : "Direct / Manual";
        if (!catTotals[fallbackCat]) catTotals[fallbackCat] = { amount: 0, count: 0 };
        catTotals[fallbackCat].amount += ordTotal;
        catTotals[fallbackCat].count += 1;
      }
    });

    const catEntries = Object.entries(catTotals).sort((a, b) => b[1].amount - a[1].amount);
    const catMax = Math.max(1, ...catEntries.map(([, v]) => v.amount));
    const catWrap = document.getElementById("earnings-by-category");

    if (catEntries.length === 0) {
      catWrap.innerHTML = `<p class="empty-box" style="padding:1.5rem;">No earnings recorded for ${esc(periodLabel)}.</p>`;
    } else {
      catWrap.innerHTML = catEntries
        .map(([name, info]) => {
          const pct = Math.round((info.amount / catMax) * 100);
          return `
            <div class="cat-earn-row">
              <div class="cat-earn-head">
                <strong>${esc(name)}</strong>
                <span>${esc(Store.formatPrice(Math.round(info.amount), cfg))}</span>
              </div>
              <div class="cat-earn-bar-bg">
                <div class="cat-earn-bar-fill" style="width:${pct}%;"></div>
              </div>
              <span class="cat-earn-sub">${info.count} ${info.count === 1 ? "piece" : "pieces"}</span>
            </div>
          `;
        })
        .join("");
    }

    // Monthly Table
    const tbody = document.getElementById("earnings-monthly-tbody");
    tbody.innerHTML = rows
      .map((r) => {
        const rowVal = completedOnly ? r.completedTotal : r.activeTotal;
        const rowCount = completedOnly ? r.completedOrders : r.totalOrders;
        const rowAvg = rowCount > 0 ? Math.round(rowVal / rowCount) : 0;
        const isCurrentMonth = yearNum === curYear && r.monthIdx === curMonthIdx;
        const isSelectedRow = monthFilterNum === r.monthIdx;
        return `
          <tr class="${isSelectedRow ? "earnings-row-active" : ""}">
            <td>
              <button type="button" class="earnings-month-btn" data-table-month="${r.monthIdx}">
                ${esc(r.name)} ${yearNum}${isCurrentMonth ? " (Current)" : ""}
              </button>
            </td>
            <td>${r.totalOrders}</td>
            <td>${r.completedOrders}</td>
            <td>${r.pipelineOrders}</td>
            <td><strong>${esc(Store.formatPrice(r.completedTotal, cfg))}</strong></td>
            <td><strong>${esc(Store.formatPrice(r.activeTotal, cfg))}</strong></td>
            <td class="text-right">${esc(Store.formatPrice(rowAvg, cfg))}</td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-table-month]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.getAttribute("data-table-month");
        earningsMonthFilter = earningsMonthFilter === m ? "all" : m;
        renderEarningsTab();
      });
    });
  }

  function exportEarningsCsv() {
    const yearNum = Number(earningsYearFilter) || new Date().getFullYear();
    const rows = getMonthlySummaryRows(Store.getOrders(), yearNum);
    const csvRows = [
      ["Month", "Year", "Total Orders", "Completed Orders", "In-Pipeline Orders", "Completed Earnings (LKR)", "Total Active Value (LKR)", "Average Order (LKR)"],
    ];
    rows.forEach((r) => {
      const avg = r.totalOrders > 0 ? Math.round(r.activeTotal / r.totalOrders) : 0;
      csvRows.push([
        r.name,
        yearNum,
        r.totalOrders,
        r.completedOrders,
        r.pipelineOrders,
        r.completedTotal,
        r.activeTotal,
        avg,
      ]);
    });
    const csvContent = csvRows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadFile(`cilan-goldthred-earnings-${yearNum}.csv`, csvContent, "text/csv");
    showToast(`Exported ${yearNum} monthly earnings CSV`);
  }

  // ============================================================================
  // 4. ORDERS MANAGEMENT
  // ============================================================================
  function initOrderHandlers() {
    document.getElementById("order-type-filter")?.addEventListener("change", (e) => {
      orderTypeFilter = e.target.value;
      renderOrdersTab();
    });

    document.getElementById("order-search")?.addEventListener("input", (e) => {
      orderSearch = e.target.value.trim().toLowerCase();
      renderOrdersTab();
    });

    document.getElementById("add-order-btn")?.addEventListener("click", openManualOrderModal);
    document.getElementById("export-orders-csv-btn")?.addEventListener("click", exportOrdersCsv);

    document.getElementById("order-detail-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const id = document.getElementById("ord-edit-id").value;
      Store.updateOrder(id, {
        customerName: document.getElementById("ord-customer-name").value.trim(),
        customerPhone: document.getElementById("ord-customer-phone").value.trim(),
        deliveryMethod: document.getElementById("ord-delivery-method").value,
        deliveryAddress: document.getElementById("ord-delivery-address").value.trim(),
        status: document.getElementById("ord-status").value,
        total: Number(document.getElementById("ord-total").value) || 0,
        adminNotes: document.getElementById("ord-admin-notes").value.trim(),
      });
      closeModal("order-detail-modal");
      refreshAllAdminViews();
      showToast(`Order #${id} updated`);
    });

    document.getElementById("ord-delete-btn")?.addEventListener("click", () => {
      const id = document.getElementById("ord-edit-id").value;
      if (!confirm(`Delete order #${id}? This cannot be undone.`)) return;
      Store.deleteOrder(id);
      closeModal("order-detail-modal");
      refreshAllAdminViews();
      showToast(`Order #${id} deleted`);
    });

    const manProduct = document.getElementById("man-product");
    const manQty = document.getElementById("man-qty");
    const manPrice = document.getElementById("man-price");

    const syncManualPrice = () => {
      const opt = manProduct.options[manProduct.selectedIndex];
      const unit = Number(opt?.getAttribute("data-price")) || 0;
      const qty = Math.max(1, Number(manQty.value) || 1);
      if (unit > 0) manPrice.value = unit * qty;
    };

    manProduct?.addEventListener("change", syncManualPrice);
    manQty?.addEventListener("input", syncManualPrice);

    document.getElementById("manual-order-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const products = Store.getProducts();
      const chosenId = manProduct.value;
      const prod = products.find((p) => p.id === chosenId);
      const qty = Math.max(1, Number(manQty.value) || 1);
      const total = Math.max(0, Number(manPrice.value) || 0);
      const unitPrice = qty > 0 ? Math.round(total / qty) : total;
      const note = document.getElementById("man-note").value.trim();

      const created = Store.createOrder({
        type: prod ? "product" : "custom",
        customerName: document.getElementById("man-name").value.trim(),
        customerPhone: document.getElementById("man-phone").value.trim(),
        deliveryMethod: document.getElementById("man-delivery").value,
        deliveryAddress: document.getElementById("man-address").value.trim() || "Studio Pickup",
        items: [
          {
            productId: prod ? prod.id : "custom-manual",
            title: prod ? prod.title : "Custom Crochet Piece",
            category: prod ? prod.category : "custom",
            price: unitPrice,
            qty,
            note,
            image: prod ? prod.image : "assets/images/hero-crochet.jpg",
          },
        ],
        total,
        status: document.getElementById("man-status").value,
        adminNotes: note,
      });

      closeModal("manual-order-modal");
      event.target.reset();
      refreshAllAdminViews();
      showToast(`Created manual order #${created.id}`);
    });
  }

  function renderOrdersTab() {
    const cfg = Store.getConfig();
    const orders = Store.getOrders();

    // Status pills
    const pillsEl = document.getElementById("order-status-pills");
    const statusTabs = [{ id: "all", label: `All (${orders.length})` }].concat(
      ORDER_STATUSES.map((st) => ({
        id: st.id,
        label: `${st.label} (${orders.filter((o) => o.status === st.id).length})`,
      }))
    );

    pillsEl.innerHTML = statusTabs
      .map(
        (tab) => `
          <button type="button" class="filter-pill${orderStatusFilter === tab.id ? " is-active" : ""}" data-ord-filter="${esc(tab.id)}">
            ${esc(tab.label)}
          </button>
        `
      )
      .join("");

    pillsEl.querySelectorAll("[data-ord-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        orderStatusFilter = btn.getAttribute("data-ord-filter");
        renderOrdersTab();
      });
    });

    const filtered = orders.filter((ord) => {
      const matchStatus = orderStatusFilter === "all" || ord.status === orderStatusFilter;
      const matchType = orderTypeFilter === "all" || ord.type === orderTypeFilter;
      const itemText = (ord.items || []).map((i) => `${i.title} ${i.note || ""}`).join(" ").toLowerCase();
      const matchSearch =
        !orderSearch ||
        ord.id.toLowerCase().includes(orderSearch) ||
        (ord.customerName || "").toLowerCase().includes(orderSearch) ||
        (ord.customerPhone || "").toLowerCase().includes(orderSearch) ||
        itemText.includes(orderSearch);
      return matchStatus && matchType && matchSearch;
    });

    const tbody = document.getElementById("orders-tbody");
    const emptyEl = document.getElementById("orders-empty");

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered
      .map((ord) => {
        const dateStr = formatDateShort(ord.createdAt);
        const firstItem = ord.items && ord.items[0] ? ord.items[0] : { title: "Custom Order", qty: 1 };
        const moreCount = ord.items && ord.items.length > 1 ? ` (+${ord.items.length - 1} more)` : "";
        const statusOptions = ORDER_STATUSES.map(
          (st) =>
            `<option value="${st.id}"${ord.status === st.id ? " selected" : ""}>${esc(st.label)}</option>`
        ).join("");
        const waReplyUrl = buildOrderWhatsAppReply(ord, cfg);

        return `
          <tr>
            <td>
              <strong>#${esc(ord.id)}</strong>
              <span class="muted-sub">${esc(dateStr)} &bull; ${ord.type === "custom" ? "Custom" : "Shop"}</span>
            </td>
            <td>
              <strong>${esc(ord.customerName)}</strong>
              <span class="muted-sub">${esc(ord.customerPhone || "No phone")} &bull; ${esc(ord.deliveryMethod)}</span>
            </td>
            <td>
              <strong>${esc(firstItem.title)}${esc(moreCount)}</strong>
              <span class="muted-sub">${esc(firstItem.note || ord.adminNotes || "Standard specification")}</span>
            </td>
            <td>
              <strong>${ord.total ? esc(Store.formatPrice(ord.total, cfg)) : "Quote Needed"}</strong>
            </td>
            <td>
              <select class="inline-status-select" data-inline-status="${esc(ord.id)}" aria-label="Order status">
                ${statusOptions}
              </select>
            </td>
            <td class="text-right">
              <div class="inline-actions">
                <button type="button" class="icon-action-btn" data-view-order="${esc(ord.id)}">Manage</button>
                <a href="${waReplyUrl}" target="_blank" rel="noopener noreferrer" class="icon-action-btn">WhatsApp</a>
                <button type="button" class="icon-action-btn is-danger" data-del-order="${esc(ord.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-inline-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-inline-status");
        Store.updateOrder(id, { status: sel.value });
        refreshAllAdminViews();
        showToast(`Order #${id} marked "${sel.value.replace("-", " ")}"`);
      });
    });

    tbody.querySelectorAll("[data-view-order]").forEach((btn) => {
      btn.addEventListener("click", () => openOrderDetailModal(btn.getAttribute("data-view-order")));
    });

    tbody.querySelectorAll("[data-del-order]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-order");
        if (!confirm(`Delete order #${id}?`)) return;
        Store.deleteOrder(id);
        refreshAllAdminViews();
        showToast(`Order #${id} deleted`);
      });
    });
  }

  function openOrderDetailModal(orderId) {
    const ord = Store.getOrders().find((o) => o.id === orderId);
    if (!ord) return;
    const cfg = Store.getConfig();

    document.getElementById("ord-edit-id").value = ord.id;
    document.getElementById("ord-modal-title").textContent = `Order #${ord.id}`;
    document.getElementById("ord-modal-meta").textContent = `${
      ord.type === "custom" ? "Custom Order Request" : "Storefront Order"
    } • Placed ${formatDateShort(ord.createdAt)}`;

    document.getElementById("ord-customer-name").value = ord.customerName || "";
    document.getElementById("ord-customer-phone").value = ord.customerPhone || "";
    document.getElementById("ord-delivery-method").value = ord.deliveryMethod || "Delivery";
    document.getElementById("ord-delivery-address").value = ord.deliveryAddress || "";
    document.getElementById("ord-status").value = ord.status || "pending";
    document.getElementById("ord-total").value = Number(ord.total) || 0;
    document.getElementById("ord-admin-notes").value = ord.adminNotes || "";

    const itemsWrap = document.getElementById("ord-items-list");
    itemsWrap.innerHTML = (ord.items || [])
      .map(
        (item) => `
          <div class="order-item-row">
            <img src="${esc(item.image || "assets/images/hero-crochet.jpg")}" alt="${esc(item.title)}" />
            <div class="order-item-info">
              <strong>${esc(item.title)} &times; ${Number(item.qty) || 1}</strong>
              <span>${item.price ? esc(Store.formatPrice(item.price, cfg)) : "Custom Quote"}${
          item.note ? ` • ${esc(item.note)}` : ""
        }</span>
            </div>
          </div>
        `
      )
      .join("");

    if (ord.customDetails) {
      itemsWrap.innerHTML += `
        <div class="order-item-row">
          <div class="order-item-info">
            <strong>Custom Palette: ${esc(ord.customDetails.palette || "")}</strong>
            <span>${esc(ord.customDetails.notes || "No extra notes")}</span>
          </div>
        </div>
      `;
    }

    const syncWaLink = () => {
      const draftOrd = {
        ...ord,
        customerName: document.getElementById("ord-customer-name").value.trim() || ord.customerName,
        customerPhone: document.getElementById("ord-customer-phone").value.trim() || ord.customerPhone,
        status: document.getElementById("ord-status").value,
        adminNotes: document.getElementById("ord-admin-notes").value.trim(),
      };
      document.getElementById("ord-wa-notify").href = buildOrderWhatsAppReply(draftOrd, cfg);
    };

    document.getElementById("ord-status").onchange = syncWaLink;
    document.getElementById("ord-admin-notes").oninput = syncWaLink;
    document.getElementById("ord-customer-phone").oninput = syncWaLink;
    syncWaLink();
    openModal("order-detail-modal");
  }

  function openManualOrderModal() {
    const select = document.getElementById("man-product");
    const products = Store.getProducts();
    select.innerHTML =
      products
        .map(
          (p) =>
            `<option value="${esc(p.id)}" data-price="${Number(p.price)}">${esc(p.title)} (${Store.formatPrice(
              p.price
            )})</option>`
        )
        .join("") + `<option value="custom" data-price="0">Custom Crochet Piece (Manual Quote)</option>`;

    const firstPrice = products[0] ? products[0].price : 0;
    document.getElementById("man-qty").value = 1;
    document.getElementById("man-price").value = firstPrice;
    openModal("manual-order-modal");
  }

  function buildOrderWhatsAppReply(ord, cfg) {
    const digits = String(ord.customerPhone || "").replace(/\D/g, "");
    let normalized = digits;
    if (digits.startsWith("0") && digits.length === 10) {
      normalized = `94${digits.slice(1)}`;
    }
    const statusLabel = (ORDER_STATUSES.find((s) => s.id === ord.status) || { label: ord.status }).label;
    const msg = `Hi ${ord.customerName}! Update from ${cfg.shopName} regarding your order #${ord.id}: Current status is "${statusLabel}".${
      ord.adminNotes ? ` Note: ${ord.adminNotes}` : ""
    }`;
    if (normalized.length >= 9) {
      return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
    }
    return Store.buildWhatsAppUrl(msg, cfg);
  }

  function exportOrdersCsv() {
    const orders = Store.getOrders();
    const rows = [
      ["Order ID", "Date", "Type", "Customer", "Phone", "Method", "Address", "Total LKR", "Status", "Items", "Notes"],
    ];
    orders.forEach((o) => {
      const itemsText = (o.items || []).map((i) => `${i.title} x${i.qty}`).join("; ");
      rows.push([
        o.id,
        o.createdAt,
        o.type,
        o.customerName,
        o.customerPhone,
        o.deliveryMethod,
        o.deliveryAddress,
        o.total,
        o.status,
        itemsText,
        o.adminNotes || "",
      ]);
    });

    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadFile(`cilan-goldthred-orders-${new Date().toISOString().slice(0, 10)}.csv`, csvContent, "text/csv");
    showToast("Orders exported as CSV");
  }

  // ============================================================================
  // 5. PRODUCTS MANAGEMENT
  // ============================================================================
  function initProductHandlers() {
    document.getElementById("prod-cat-filter")?.addEventListener("change", (e) => {
      prodCatFilter = e.target.value;
      renderProductsTab();
    });

    document.getElementById("prod-status-filter")?.addEventListener("change", (e) => {
      prodStatusFilter = e.target.value;
      renderProductsTab();
    });

    document.getElementById("prod-search")?.addEventListener("input", (e) => {
      prodSearch = e.target.value.trim().toLowerCase();
      renderProductsTab();
    });

    document.getElementById("add-product-btn")?.addEventListener("click", () => openProductModal(null));

    const imgUrlInput = document.getElementById("prod-image-url");
    const imgPresetSel = document.getElementById("prod-image-preset");
    const imgPreview = document.getElementById("prod-image-preview");
    const imgFile = document.getElementById("prod-image-file");
    const imgPos = document.getElementById("prod-image-pos");

    imgPresetSel?.addEventListener("change", () => {
      if (imgPresetSel.value) {
        imgUrlInput.value = imgPresetSel.value;
        imgPreview.src = imgPresetSel.value;
      }
    });

    imgUrlInput?.addEventListener("input", () => {
      if (imgUrlInput.value.trim()) imgPreview.src = imgUrlInput.value.trim();
    });

    imgPos?.addEventListener("change", () => {
      imgPreview.style.objectPosition = imgPos.value || "center";
    });

    imgFile?.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await Store.compressImageFile(file, 900, 0.82);
        imgUrlInput.value = dataUrl;
        imgPreview.src = dataUrl;
        showToast("Photo compressed & ready");
      } catch (err) {
        showToast(err.message || "Could not process image", true);
      }
    });

    document.getElementById("product-editor-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const editingId = document.getElementById("prod-edit-id").value || null;
      try {
        Store.saveProduct(
          {
            title: document.getElementById("prod-title").value.trim(),
            category: document.getElementById("prod-category").value,
            price: Number(document.getElementById("prod-price").value),
            badge: document.getElementById("prod-badge").value.trim(),
            status: document.getElementById("prod-status").value,
            shortDesc: document.getElementById("prod-shortDesc").value.trim(),
            description: document.getElementById("prod-description").value.trim(),
            image: document.getElementById("prod-image-url").value.trim(),
            imagePosition: document.getElementById("prod-image-pos").value,
            featured: document.getElementById("prod-featured").checked,
            specs: {
              Material: document.getElementById("spec-material").value.trim(),
              Size: document.getElementById("spec-size").value.trim(),
              LeadTime: document.getElementById("spec-leadtime").value.trim(),
              Care: document.getElementById("spec-care").value.trim(),
            },
          },
          editingId
        );
        closeModal("product-editor-modal");
        refreshAllAdminViews();
        showToast(editingId ? "Product updated on storefront" : "New product added to storefront");
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  function renderProductsTab() {
    const cfg = Store.getConfig();
    const categories = Store.getCategories();
    const catMap = Store.getCategoryMap();
    const products = Store.getProducts();

    const filterSel = document.getElementById("prod-cat-filter");
    const savedFilter = prodCatFilter;
    filterSel.innerHTML =
      `<option value="all">All Categories</option>` +
      categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    filterSel.value = categories.some((c) => c.id === savedFilter) ? savedFilter : "all";
    prodCatFilter = filterSel.value;

    const filtered = products.filter((p) => {
      const matchCat = prodCatFilter === "all" || p.category === prodCatFilter;
      const matchStatus = prodStatusFilter === "all" || (p.status || "made-to-order") === prodStatusFilter;
      const matchSearch =
        !prodSearch ||
        p.title.toLowerCase().includes(prodSearch) ||
        (p.badge || "").toLowerCase().includes(prodSearch) ||
        (p.shortDesc || "").toLowerCase().includes(prodSearch);
      return matchCat && matchStatus && matchSearch;
    });

    const tbody = document.getElementById("products-tbody");
    const emptyEl = document.getElementById("products-empty");

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered
      .map((prod) => {
        const statusKey = prod.status || "made-to-order";
        const statusLabel = PRODUCT_STATUS_LABELS[statusKey] || statusKey;
        return `
          <tr>
            <td>
              <div class="table-thumb-cell">
                <img class="table-thumb" src="${esc(prod.image)}" alt="${esc(prod.title)}" style="object-position: ${esc(prod.imagePosition || "center")};" />
                <div>
                  <strong>${esc(prod.title)}</strong>
                  <span class="muted-sub">${esc(prod.badge || "Handmade")} &bull; ${esc(prod.id)}</span>
                </div>
              </div>
            </td>
            <td>${esc(catMap[prod.category] || prod.category)}</td>
            <td><strong>${esc(Store.formatPrice(prod.price, cfg))}</strong></td>
            <td><span class="status-pill status-${esc(statusKey)}">${esc(statusLabel)}</span></td>
            <td>
              <button
                type="button"
                class="star-toggle${prod.featured ? " is-featured" : ""}"
                data-toggle-feat="${esc(prod.id)}"
                title="Toggle Featured"
              >
                ${prod.featured ? "&#9733;" : "&#9734;"}
              </button>
            </td>
            <td class="text-right">
              <div class="inline-actions">
                <button type="button" class="icon-action-btn" data-edit-prod="${esc(prod.id)}">Edit</button>
                <button type="button" class="icon-action-btn" data-dup-prod="${esc(prod.id)}">Copy</button>
                <button type="button" class="icon-action-btn is-danger" data-del-prod="${esc(prod.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => openProductModal(btn.getAttribute("data-edit-prod")));
    });

    tbody.querySelectorAll("[data-dup-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const copy = Store.duplicateProduct(btn.getAttribute("data-dup-prod"));
        refreshAllAdminViews();
        showToast(`Duplicated "${copy.title}"`);
      });
    });

    tbody.querySelectorAll("[data-toggle-feat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-toggle-feat");
        const prod = Store.getProducts().find((p) => p.id === id);
        if (!prod) return;
        Store.saveProduct({ ...prod, featured: !prod.featured }, id);
        refreshAllAdminViews();
      });
    });

    tbody.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-prod");
        const prod = Store.getProducts().find((p) => p.id === id);
        if (!confirm(`Delete "${prod ? prod.title : id}" from your catalog?`)) return;
        Store.deleteProduct(id);
        refreshAllAdminViews();
        showToast("Product removed from catalog");
      });
    });
  }

  function openProductModal(productId) {
    const categories = Store.getCategories();
    const catSel = document.getElementById("prod-category");
    catSel.innerHTML = categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");

    populatePresetSelect("prod-image-preset");

    const prod = productId ? Store.getProducts().find((p) => p.id === productId) : null;
    document.getElementById("prod-modal-title").textContent = prod ? "Edit Product" : "Add New Product";
    document.getElementById("prod-edit-id").value = prod ? prod.id : "";
    document.getElementById("prod-title").value = prod ? prod.title : "";
    document.getElementById("prod-category").value = prod ? prod.category : categories[0]?.id || "dresses";
    document.getElementById("prod-price").value = prod ? prod.price : "";
    document.getElementById("prod-badge").value = prod ? prod.badge || "" : "New Piece";
    document.getElementById("prod-status").value = prod ? prod.status || "made-to-order" : "made-to-order";
    document.getElementById("prod-shortDesc").value = prod ? prod.shortDesc || "" : "";
    document.getElementById("prod-description").value = prod ? prod.description || "" : "";
    document.getElementById("prod-featured").checked = Boolean(prod && prod.featured);

    const specs = (prod && prod.specs) || {};
    document.getElementById("spec-material").value = specs.Material || "100% Soft Cotton";
    document.getElementById("spec-size").value = specs.Size || "Made to order";
    document.getElementById("spec-leadtime").value = specs.LeadTime || "5–8 days made to order";
    document.getElementById("spec-care").value = specs.Care || "Gentle hand wash, dry flat";

    const imgUrl = prod ? prod.image : "assets/images/hero-crochet.jpg";
    document.getElementById("prod-image-url").value = imgUrl;
    document.getElementById("prod-image-pos").value = (prod && prod.imagePosition) || "center";
    const preview = document.getElementById("prod-image-preview");
    preview.src = imgUrl;
    preview.style.objectPosition = (prod && prod.imagePosition) || "center";
    document.getElementById("prod-image-file").value = "";

    openModal("product-editor-modal");
  }

  // ============================================================================
  // 6. CATEGORIES MANAGEMENT
  // ============================================================================
  function initCategoryHandlers() {
    document.getElementById("add-category-btn")?.addEventListener("click", () => openCategoryModal(null));

    const nameInput = document.getElementById("cat-name");
    const slugInput = document.getElementById("cat-slug");
    const editIdInput = document.getElementById("cat-edit-id");

    nameInput?.addEventListener("input", () => {
      if (!editIdInput.value) {
        slugInput.value = Store.slugify(nameInput.value);
      }
    });

    const catPreset = document.getElementById("cat-image-preset");
    const catUrl = document.getElementById("cat-image-url");
    const catPreview = document.getElementById("cat-image-preview");
    const catFile = document.getElementById("cat-image-file");

    catPreset?.addEventListener("change", () => {
      if (catPreset.value) {
        catUrl.value = catPreset.value;
        catPreview.src = catPreset.value;
      }
    });

    catUrl?.addEventListener("input", () => {
      if (catUrl.value.trim()) catPreview.src = catUrl.value.trim();
    });

    catFile?.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await Store.compressImageFile(file, 800, 0.82);
        catUrl.value = dataUrl;
        catPreview.src = dataUrl;
        showToast("Category image ready");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("category-editor-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const editingId = editIdInput.value || null;
      try {
        Store.saveCategory(
          {
            id: slugInput.value.trim(),
            name: nameInput.value.trim(),
            description: document.getElementById("cat-description").value.trim(),
            sortOrder: Number(document.getElementById("cat-sortOrder").value) || 1,
            image: catUrl.value.trim() || "assets/images/hero-crochet.jpg",
            featured: document.getElementById("cat-featured").checked,
          },
          editingId
        );
        closeModal("category-editor-modal");
        refreshAllAdminViews();
        showToast(editingId ? "Category updated" : "New category added");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("category-delete-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const delId = document.getElementById("cat-del-id").value;
      const reassignTo = document.getElementById("cat-del-reassign").value;
      try {
        Store.deleteCategory(delId, reassignTo);
        closeModal("category-delete-modal");
        refreshAllAdminViews();
        showToast("Category deleted");
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  function renderCategoriesTab() {
    const categories = Store.getCategories();
    const products = Store.getProducts();
    const grid = document.getElementById("categories-grid");

    grid.innerHTML = categories
      .map((cat) => {
        const count = products.filter((p) => p.category === cat.id).length;
        return `
          <article class="cat-admin-card">
            <div class="cat-admin-media">
              <img src="${esc(cat.image || "assets/images/hero-crochet.jpg")}" alt="${esc(cat.name)}" />
              ${cat.featured ? `<span class="cat-hero-tag">Featured in Hero</span>` : ""}
            </div>
            <div class="cat-admin-body">
              <h3>${esc(cat.name)}</h3>
              <div class="cat-admin-meta">ID: ${esc(cat.id)} &bull; ${count} ${count === 1 ? "product" : "products"} &bull; Order #${cat.sortOrder || 1}</div>
              <p class="cat-admin-desc">${esc(cat.description || "No description provided.")}</p>
              <div class="cat-admin-actions">
                <button type="button" class="icon-action-btn" data-edit-cat="${esc(cat.id)}">Edit Category</button>
                <button type="button" class="icon-action-btn is-danger" data-del-cat="${esc(cat.id)}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-edit-cat]").forEach((btn) => {
      btn.addEventListener("click", () => openCategoryModal(btn.getAttribute("data-edit-cat")));
    });

    grid.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", () => openDeleteCategoryModal(btn.getAttribute("data-del-cat")));
    });
  }

  function openCategoryModal(categoryId) {
    populatePresetSelect("cat-image-preset");
    const cat = categoryId ? Store.getCategories().find((c) => c.id === categoryId) : null;
    const nextSort = Store.getCategories().length + 1;

    document.getElementById("cat-modal-title").textContent = cat ? "Edit Category" : "Add New Category";
    document.getElementById("cat-edit-id").value = cat ? cat.id : "";
    document.getElementById("cat-name").value = cat ? cat.name : "";
    document.getElementById("cat-slug").value = cat ? cat.id : "";
    document.getElementById("cat-description").value = cat ? cat.description || "" : "";
    document.getElementById("cat-sortOrder").value = cat ? cat.sortOrder || 1 : nextSort;
    document.getElementById("cat-featured").checked = Boolean(cat && cat.featured);

    const imgUrl = cat ? cat.image : "assets/images/hero-crochet.jpg";
    document.getElementById("cat-image-url").value = imgUrl;
    document.getElementById("cat-image-preview").src = imgUrl;
    document.getElementById("cat-image-file").value = "";

    openModal("category-editor-modal");
  }

  function openDeleteCategoryModal(categoryId) {
    const categories = Store.getCategories();
    if (categories.length <= 1) {
      showToast("At least one category must remain in your studio.", true);
      return;
    }
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;

    const others = categories.filter((c) => c.id !== categoryId);
    const affectedCount = Store.getProducts().filter((p) => p.category === categoryId).length;

    document.getElementById("cat-del-id").value = categoryId;
    document.getElementById("cat-del-message").textContent =
      affectedCount > 0
        ? `"${target.name}" currently holds ${affectedCount} product(s). Choose another category to move them into before deleting:`
        : `Are you sure you want to delete the "${target.name}" category?`;

    const reassignWrap = document.getElementById("cat-del-reassign-wrap");
    const reassignSel = document.getElementById("cat-del-reassign");
    reassignSel.innerHTML = others.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    reassignWrap.hidden = affectedCount === 0;

    openModal("category-delete-modal");
  }

  // ============================================================================
  // 7. REVIEWS MANAGEMENT
  // ============================================================================
  function initReviewHandlers() {
    document.getElementById("add-review-btn")?.addEventListener("click", () => openReviewModal(null));

    document.getElementById("review-editor-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const editingId = document.getElementById("rev-edit-id").value || null;
      try {
        Store.saveReview(
          {
            author: document.getElementById("rev-author").value.trim(),
            item: document.getElementById("rev-item").value.trim(),
            rating: Number(document.getElementById("rev-rating").value),
            quote: document.getElementById("rev-quote").value.trim(),
            visible: document.getElementById("rev-visible").checked,
          },
          editingId
        );
        closeModal("review-editor-modal");
        refreshAllAdminViews();
        showToast(editingId ? "Review updated" : "Review added");
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  function renderReviewsTab() {
    const reviews = Store.getReviews();
    const grid = document.getElementById("reviews-admin-grid");

    grid.innerHTML = reviews
      .map((rev) => {
        const stars = "★".repeat(rev.rating || 5);
        return `
          <article class="review-admin-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="review-stars">${stars}</span>
              <span class="status-pill ${rev.visible !== false ? "status-available" : "status-hidden"}">
                ${rev.visible !== false ? "Visible" : "Hidden"}
              </span>
            </div>
            <p style="margin:0;">“${esc(rev.quote)}”</p>
            <span class="muted-sub">&mdash; ${esc(rev.author)}${rev.item ? ` (${esc(rev.item)})` : ""}</span>
            <div class="inline-actions" style="margin-top:auto;padding-top:0.5rem;">
              <button type="button" class="icon-action-btn" data-edit-rev="${esc(rev.id)}">Edit</button>
              <button type="button" class="icon-action-btn is-danger" data-del-rev="${esc(rev.id)}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-edit-rev]").forEach((btn) => {
      btn.addEventListener("click", () => openReviewModal(btn.getAttribute("data-edit-rev")));
    });

    grid.querySelectorAll("[data-del-rev]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-rev");
        if (!confirm("Delete this customer review?")) return;
        Store.deleteReview(id);
        refreshAllAdminViews();
        showToast("Review deleted");
      });
    });
  }

  function openReviewModal(reviewId) {
    const rev = reviewId ? Store.getReviews().find((r) => r.id === reviewId) : null;
    document.getElementById("rev-modal-title").textContent = rev ? "Edit Review" : "Add Customer Review";
    document.getElementById("rev-edit-id").value = rev ? rev.id : "";
    document.getElementById("rev-author").value = rev ? rev.author : "";
    document.getElementById("rev-item").value = rev ? rev.item || "" : "";
    document.getElementById("rev-rating").value = rev ? String(rev.rating || 5) : "5";
    document.getElementById("rev-quote").value = rev ? rev.quote : "";
    document.getElementById("rev-visible").checked = rev ? rev.visible !== false : true;
    openModal("review-editor-modal");
  }

  // ============================================================================
  // 8. STUDIO SETTINGS, CREDENTIALS & BACKUP
  // ============================================================================
  function populateSettingsForm() {
    const cfg = Store.getConfig();
    const store = Store.loadStore();

    const map = {
      "cfg-shopName": cfg.shopName,
      "cfg-tagline": cfg.tagline,
      "cfg-whatsappNumber": cfg.whatsappNumber,
      "cfg-whatsappDisplay": cfg.whatsappDisplay,
      "cfg-email": cfg.email,
      "cfg-hours": cfg.hours,
      "cfg-announcement": cfg.announcement,
      "cfg-announcementHighlight": cfg.announcementHighlight,
      "cfg-heroTitle": cfg.heroTitle,
      "cfg-heroLead": cfg.heroLead,
      "cfg-firebaseDbUrl": cfg.firebaseDbUrl || "",
    };

    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val || "";
    });

    const userInput = document.getElementById("auth-new-user");
    if (userInput && document.activeElement !== userInput) {
      userInput.value = (store.adminAuth && store.adminAuth.username) || "admin";
    }
  }

  function initSettingsHandlers() {
    document.getElementById("settings-store-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      Store.updateConfig({
        shopName: document.getElementById("cfg-shopName").value.trim(),
        tagline: document.getElementById("cfg-tagline").value.trim(),
        whatsappNumber: document.getElementById("cfg-whatsappNumber").value.trim(),
        whatsappDisplay: document.getElementById("cfg-whatsappDisplay").value.trim(),
        email: document.getElementById("cfg-email").value.trim(),
        hours: document.getElementById("cfg-hours").value.trim(),
        announcement: document.getElementById("cfg-announcement").value.trim(),
        announcementHighlight: document.getElementById("cfg-announcementHighlight").value.trim(),
        heroTitle: document.getElementById("cfg-heroTitle").value.trim(),
        heroLead: document.getElementById("cfg-heroLead").value.trim(),
      });
      refreshAllAdminViews();
      showToast("Storefront settings saved");
    });

    document.getElementById("settings-auth-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const curPw = document.getElementById("auth-current-pw").value;
      const newUser = document.getElementById("auth-new-user").value.trim();
      const newPw = document.getElementById("auth-new-pw").value;
      const confirmPw = document.getElementById("auth-confirm-pw").value;

      if (newPw && newPw !== confirmPw) {
        showToast("New passwords do not match.", true);
        return;
      }

      try {
        const res = Store.updateAdminCredentials(curPw, newUser, newPw);
        Store.setSession(res.username, true);
        document.getElementById("admin-user-label").textContent = res.username;
        document.getElementById("auth-current-pw").value = "";
        document.getElementById("auth-new-pw").value = "";
        document.getElementById("auth-confirm-pw").value = "";
        showToast("Admin credentials updated");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById("sync-cloud-btn")?.addEventListener("click", async () => {
      const url = document.getElementById("cfg-firebaseDbUrl").value.trim();
      Store.updateConfig({ firebaseDbUrl: url });
      if (!url) {
        showToast("Cloud URL cleared");
        return;
      }
      try {
        await Store.pullFromCloud();
        refreshAllAdminViews();
        showToast("Connected & synced with Firebase Realtime DB");
      } catch (err) {
        showToast(`Cloud sync failed: ${err.message}`, true);
      }
    });

    document.getElementById("export-json-btn")?.addEventListener("click", () => {
      const json = Store.exportBackupJson();
      downloadFile(`cilan-goldthred-backup-${new Date().toISOString().slice(0, 10)}.json`, json, "application/json");
      showToast("Backup JSON downloaded");
    });

    document.getElementById("import-json-input")?.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importBackupJson(reader.result);
          refreshAllAdminViews();
          showToast("Backup restored successfully");
        } catch {
          showToast("Invalid backup JSON file", true);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("reset-defaults-btn")?.addEventListener("click", () => {
      if (!confirm("Reset all categories, products, orders, and storefront text back to initial studio defaults?")) {
        return;
      }
      Store.resetToDefaults();
      refreshAllAdminViews();
      showToast("Studio reset to default data");
    });
  }

  // ============================================================================
  // 9. SHARED MODALS & UTILITIES
  // ============================================================================
  function initModals() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => closeModal(m.id));
      }
    });
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  function populatePresetSelect(selectId) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML =
      `<option value="">-- Select studio photo --</option>` +
      Store.STUDIO_IMAGE_PRESETS.map((path) => {
        const label = path.split("/").pop();
        return `<option value="${esc(path)}">${esc(label)}</option>`;
      }).join("");
  }

  function formatDateShort(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  let toastTimer = null;
  function showToast(message, isError = false) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    region.innerHTML = `<div class="toast${isError ? " is-error" : ""}">${esc(message)}</div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      region.innerHTML = "";
    }, 3000);
  }
})();
