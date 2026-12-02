/**
 * CrumbCraft - Baker's Festival Demand & Capacity Planning Operations Dashboard
 * Bill-of-Materials (BOM) Explosion Forecaster, Daily Capacity Controller,
 * Automated Supplier Purchase Order Generator & Live Production Kanban.
 */

class BakerDashboard {
  constructor(app) {
    this.app = app;
    this.selectedDate = '2026-12-24'; // Christmas Eve default
    this.previousCreamRequirement = null;
    this.bomData = null;
    this.statusFilter = 'all';
    this.categoryFilter = 'all';
  }

  async init() {
    this.bindDomEvents();
    await this.refresh();
  }

  bindDomEvents() {
    // Date quick selector chips
    document.querySelectorAll('.date-select-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.date-select-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.selectedDate = chip.dataset.date;
        const customDateInput = document.getElementById('bakerCustomDateInput');
        if (customDateInput) customDateInput.value = this.selectedDate;
        this.refresh();
      });
    });

    // Custom date input
    const customDateInput = document.getElementById('bakerCustomDateInput');
    if (customDateInput) {
      customDateInput.value = this.selectedDate;
      customDateInput.addEventListener('change', e => {
        if (e.target.value) {
          this.selectedDate = e.target.value;
          document.querySelectorAll('.date-select-chip').forEach(c => c.classList.remove('active'));
          this.refresh();
        }
      });
    }

    // Capacity adjuster buttons
    const incCapBtn = document.getElementById('btnIncreaseCapacity');
    const decCapBtn = document.getElementById('btnDecreaseCapacity');

    if (incCapBtn) {
      incCapBtn.addEventListener('click', () => this.adjustCapacity(1));
    }
    if (decCapBtn) {
      decCapBtn.addEventListener('click', () => this.adjustCapacity(-1));
    }

    // Generate PO Button
    const genPoBtn = document.getElementById('btnGeneratePo');
    if (genPoBtn) {
      genPoBtn.addEventListener('click', () => this.generatePurchaseOrders());
    }

    // Close PO Modal
    const closePoBtn = document.getElementById('btnClosePoModal');
    if (closePoBtn) {
      closePoBtn.addEventListener('click', () => {
        const poModal = document.getElementById('poModalOverlay');
        if (poModal) poModal.classList.remove('active');
      });
    }

    // Print PO Button
    const printPoBtn = document.getElementById('btnPrintPo');
    if (printPoBtn) {
      printPoBtn.addEventListener('click', () => window.print());
    }

    // Order status filter dropdown
    const orderStatusFilter = document.getElementById('dashboardOrderStatusFilter');
    if (orderStatusFilter) {
      orderStatusFilter.addEventListener('change', e => {
        this.statusFilter = e.target.value;
        this.renderOrdersTable();
      });
    }

    // BOM category filter
    const bomCategoryFilter = document.getElementById('bomCategoryFilter');
    if (bomCategoryFilter) {
      bomCategoryFilter.addEventListener('change', e => {
        this.categoryFilter = e.target.value;
        this.renderBomTable();
      });
    }
  }

  async adjustCapacity(delta) {
    const currentCap = this.app.store.dailyCapacityOverrides[this.selectedDate] || 25;
    const newCap = Math.max(10, currentCap + delta);

    try {
      await this.app.apiPost('/api/admin/capacity', {
        date: this.selectedDate,
        maxCapacity: newCap
      });
      this.app.store.dailyCapacityOverrides[this.selectedDate] = newCap;
      this.app.showToast(`Updated capacity threshold for ${this.selectedDate} to ${newCap} cakes.`, 'success');
      await this.refresh();
    } catch (err) {
      this.app.store.dailyCapacityOverrides[this.selectedDate] = newCap;
      this.app.showToast(`Updated capacity threshold for ${this.selectedDate} to ${newCap} cakes (Local).`, 'success');
      await this.refresh();
    }
  }

  async refresh() {
    await this.fetchBomAndCapacity();
    this.renderKpis();
    this.renderCapacityDial();
    this.renderBomTable();
    this.renderOrdersTable();
  }

  async fetchBomAndCapacity() {
    try {
      const res = await this.app.apiGet(`/api/analytics/bom?date=${this.selectedDate}`);
      if (res && res.bomForecast) {
        this.bomData = res;
      }
    } catch (err) {
      console.warn('API BOM fetch failed, calculating from local store:', err);
      this.calculateLocalBom();
    }
  }

  calculateLocalBom() {
    const orders = (this.app.store.preOrders || []).filter(o => o.deliveryDate === this.selectedDate);
    const flavorMap = new Map((this.app.catalog.flavors || []).map(f => [f.id, f]));
    const rawIngs = (this.app.store.rawIngredients || []).map(i => ({ ...i, required: 0, shortfall: 0 }));
    const ingMap = new Map(rawIngs.map(i => [i.id, i]));

    let totalWeight = 0;
    for (const order of orders) {
      const f = flavorMap.get(order.flavorId);
      if (!f || !f.bom) continue;
      const weight = Number(order.weight) || 1.0;
      totalWeight += weight;

      for (const [ingId, ratio] of Object.entries(f.bom)) {
        const item = ingMap.get(ingId);
        if (item) {
          if (ingId === 'packaging_box') {
            item.required += 1;
          } else {
            item.required += Math.round(weight * ratio);
          }
        }
      }

      if (order.addons && order.addons.includes('fresh-berries')) {
        const fruit = ingMap.get('fruit_puree');
        if (fruit) fruit.required += 150;
      }
      if (order.addons && order.addons.includes('chocolate-drip')) {
        const choc = ingMap.get('dark_chocolate');
        if (choc) choc.required += 100;
        const cream = ingMap.get('whipping_cream');
        if (cream) cream.required += 50;
      }
    }

    let totalCost = 0;
    const ingredients = [];
    for (const item of ingMap.values()) {
      const shortfall = Math.max(0, item.required - item.inStock);
      const shortfallCost = Math.round(shortfall * item.unitCost);
      totalCost += shortfallCost;
      ingredients.push({
        ...item,
        shortfall,
        shortfallCost,
        status: shortfall > 0 ? 'CRITICAL_SHORTFALL' : (item.inStock - item.required < item.reorderLevel ? 'LOW_BUFFER' : 'SUFFICIENT')
      });
    }

    const maxCap = this.app.store.dailyCapacityOverrides[this.selectedDate] || 25;
    const bookedUnits = orders.reduce((sum, o) => sum + (o.capacityUnits || 1), 0);

    this.bomData = {
      date: this.selectedDate,
      capacityInfo: {
        date: this.selectedDate,
        maxCapacity: maxCap,
        bookedUnits: bookedUnits,
        totalOrders: orders.length,
        totalWeightKg: Math.round(totalWeight * 10) / 10,
        slotsLeft: Math.max(0, maxCap - bookedUnits),
        percentage: Math.min(100, Math.round((bookedUnits / maxCap) * 100))
      },
      bomForecast: {
        totalCakesCount: orders.length,
        totalWeightKg: Math.round(totalWeight * 10) / 10,
        totalShortfallCost: totalCost,
        ingredients
      }
    };
  }

  renderKpis() {
    const orders = this.app.store.preOrders || [];
    const totalOrdersCount = orders.length;
    const totalTonnage = orders.reduce((sum, o) => sum + (Number(o.weight) || 0), 0);

    const cap = this.bomData.capacityInfo;
    const shortfalls = this.bomData.bomForecast.ingredients.filter(i => i.shortfall > 0);

    const kpiOrders = document.getElementById('kpiTotalOrders');
    if (kpiOrders) kpiOrders.textContent = totalOrdersCount;

    const kpiWeight = document.getElementById('kpiTotalWeight');
    if (kpiWeight) kpiWeight.textContent = `${totalTonnage.toFixed(1)} kg`;

    const kpiUtilization = document.getElementById('kpiPeakUtilization');
    if (kpiUtilization) kpiUtilization.textContent = `${cap.percentage}%`;

    const kpiShortfalls = document.getElementById('kpiShortfallAlerts');
    if (kpiShortfalls) {
      kpiShortfalls.textContent = `${shortfalls.length} Raw Items`;
      kpiShortfalls.style.color = shortfalls.length > 0 ? '#DC2626' : '#15803D';
    }
  }

  renderCapacityDial() {
    const cap = this.bomData.capacityInfo;

    const bookedEl = document.getElementById('dashBookedUnits');
    if (bookedEl) bookedEl.textContent = cap.bookedUnits;

    const maxEl = document.getElementById('dashMaxUnits');
    if (maxEl) maxEl.textContent = `/ ${cap.maxCapacity} Cakes`;

    const progFill = document.getElementById('dashCapacityProgress');
    if (progFill) {
      progFill.style.width = `${cap.percentage}%`;
      progFill.className = `capacity-progress-fill ${cap.percentage >= 100 ? 'fill-soldout' : (cap.percentage >= 75 ? 'fill-fast' : 'fill-available')}`;
    }

    const noteEl = document.getElementById('dashCapacityStatusNote');
    if (noteEl) {
      if (cap.percentage >= 100) {
        noteEl.innerHTML = `<span style="color:#DC2626; font-weight:800;">🚫 100% MAXIMUM THRESHOLD REACHED:</span> Pre-orders locked to protect handcrafted quality.`;
      } else if (cap.percentage >= 75) {
        noteEl.innerHTML = `<span style="color:#D97706; font-weight:800;">⚡ PRODUCTION SURGE (${cap.percentage}%):</span> Only ${cap.slotsLeft} artisanal cake slots remain for ${this.selectedDate}.`;
      } else {
        noteEl.innerHTML = `<span style="color:#15803D; font-weight:800;">✓ STABLE WORKLOAD (${cap.percentage}%):</span> ${cap.slotsLeft} production slots open.`;
      }
    }
  }

  renderBomTable() {
    const tbody = document.getElementById('bomTableBody');
    if (!tbody || !this.bomData) return;

    tbody.innerHTML = '';
    const ingredients = this.bomData.bomForecast.ingredients;

    // Filter by category
    const filtered = this.categoryFilter === 'all' 
      ? ingredients 
      : ingredients.filter(i => i.category.toLowerCase() === this.categoryFilter.toLowerCase());

    // Highlight Whipping Cream (Core Demo Ingredient)
    const creamItem = ingredients.find(i => i.id === 'whipping_cream');
    const creamDisplay = document.getElementById('dashCreamForecastNum');
    const creamDiffDisplay = document.getElementById('dashCreamDiffBadge');

    if (creamItem && creamDisplay) {
      const currentCream = creamItem.required;
      creamDisplay.textContent = `${(currentCream / 1000).toFixed(2)} kg (${currentCream}g)`;

      if (this.previousCreamRequirement !== null && currentCream > this.previousCreamRequirement) {
        const diff = currentCream - this.previousCreamRequirement;
        if (creamDiffDisplay) {
          creamDiffDisplay.style.display = 'inline-flex';
          creamDiffDisplay.textContent = `+${diff}g Just Added!`;
          creamDiffDisplay.classList.add('animate-pulse');
        }
      } else if (this.previousCreamRequirement === null) {
        if (creamDiffDisplay) creamDiffDisplay.style.display = 'none';
      }
      this.previousCreamRequirement = currentCream;
    }

    filtered.forEach(item => {
      const tr = document.createElement('tr');
      const unit = item.unit;
      const reqFmt = unit === 'g' ? `${(item.required / 1000).toFixed(2)} kg (${item.required}g)` : `${item.required} ${unit}`;
      const stockFmt = unit === 'g' ? `${(item.inStock / 1000).toFixed(2)} kg` : `${item.inStock} ${unit}`;
      const shortFmt = item.shortfall > 0 
        ? (unit === 'g' ? `⚠️ Short ${(item.shortfall / 1000).toFixed(2)} kg` : `⚠️ Short ${item.shortfall} ${unit}`) 
        : '✓ Covered';

      let statusBadge = '<span class="status-badge-chip badge-sufficient">Sufficient</span>';
      if (item.status === 'CRITICAL_SHORTFALL') {
        statusBadge = '<span class="status-badge-chip badge-critical">CRITICAL SHORTFALL</span>';
      } else if (item.status === 'LOW_BUFFER') {
        statusBadge = '<span class="status-badge-chip badge-low">Low Buffer</span>';
      }

      tr.innerHTML = `
        <td>
          <strong>${item.name}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted);">${item.supplier}</div>
        </td>
        <td><span style="font-size:0.8rem; background:var(--bg-subtle); padding:0.2rem 0.5rem; border-radius:4px;">${item.category}</span></td>
        <td><strong>${stockFmt}</strong></td>
        <td><strong style="color:var(--color-cocoa-dark);">${reqFmt}</strong></td>
        <td><span style="font-weight:700; color:${item.shortfall > 0 ? '#DC2626' : '#15803D'}">${shortFmt}</span></td>
        <td>${statusBadge}</td>
        <td>${item.shortfall > 0 ? `₹${item.shortfallCost.toLocaleString('en-IN')}` : '₹0'}</td>
      `;

      tbody.appendChild(tr);
    });

    const totalPoCost = document.getElementById('bomTotalProcurementCost');
    if (totalPoCost) {
      totalPoCost.textContent = `₹${this.bomData.bomForecast.totalShortfallCost.toLocaleString('en-IN')}`;
    }
  }

  renderOrdersTable() {
    const tbody = document.getElementById('dashOrdersTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';
    let orders = (this.app.store.preOrders || []).filter(o => o.deliveryDate === this.selectedDate);

    if (this.statusFilter !== 'all') {
      orders = orders.filter(o => o.orderStatus === this.statusFilter);
    }

    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted);">No orders scheduled for ${this.selectedDate}.</td></tr>`;
      return;
    }

    // Newest first
    [...orders].reverse().forEach(order => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span style="font-family:var(--font-mono); font-weight:700; color:var(--color-caramel);">${order.id}</span></td>
        <td>
          <strong>${order.customerName}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted);">${order.customerPhone}</div>
        </td>
        <td>
          <strong>${order.flavorName}</strong>
          <div style="font-size:0.75rem; color:var(--color-cocoa-light);">${order.weight} kg • ${order.shape} • ${order.dietary}</div>
        </td>
        <td>
          <span style="font-style:italic; font-size:0.82rem; color:#4A2E18;">"${order.message || 'No inscription'}"</span>
          ${order.photoCake ? '<span style="display:block; font-size:0.7rem; color:#D4AF37; font-weight:700;">📷 Edible Photo Cake</span>' : ''}
        </td>
        <td><span style="font-size:0.8rem; font-weight:600;">${order.timeSlot}</span></td>
        <td><strong>₹${order.totalAmount.toLocaleString('en-IN')}</strong></td>
        <td>
          <select class="select-status" data-order-id="${order.id}">
            <option value="preparing" ${order.orderStatus === 'preparing' ? 'selected' : ''}>1. Preparing</option>
            <option value="baking" ${order.orderStatus === 'baking' ? 'selected' : ''}>2. Baking</option>
            <option value="frosted" ${order.orderStatus === 'frosted' ? 'selected' : ''}>3. Frosted</option>
            <option value="ready" ${order.orderStatus === 'ready' ? 'selected' : ''}>4. Ready for Pickup</option>
            <option value="delivered" ${order.orderStatus === 'delivered' ? 'selected' : ''}>5. Delivered</option>
          </select>
        </td>
      `;

      // Status change listener
      const select = tr.querySelector('.select-status');
      select.addEventListener('change', async e => {
        const newStatus = e.target.value;
        try {
          await this.app.apiPatch(`/api/orders/${order.id}/status`, { status: newStatus });
          order.orderStatus = newStatus;
          this.app.showToast(`Order ${order.id} status updated to: ${newStatus.toUpperCase()}`, 'success');
        } catch (err) {
          order.orderStatus = newStatus;
          this.app.showToast(`Order ${order.id} status updated to: ${newStatus.toUpperCase()} (Local)`, 'success');
        }
      });

      tbody.appendChild(tr);
    });
  }

  async generatePurchaseOrders() {
    try {
      const res = await this.app.apiGet(`/api/purchase-orders/generate?date=${this.selectedDate}`);
      if (res && res.purchaseOrders) {
        this.displayPurchaseOrderModal(res);
      }
    } catch (err) {
      console.warn('API PO generation failed, calculating local PO:', err);
      this.displayLocalPurchaseOrders();
    }
  }

  displayPurchaseOrderModal(data) {
    const modal = document.getElementById('poModalOverlay');
    const container = document.getElementById('poContentContainer');
    if (!modal || !container) return;

    if (!data.purchaseOrders || data.purchaseOrders.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:3rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">🎉</div>
          <h3>Inventory Perfectly Stocked!</h3>
          <p>All required raw ingredients for ${this.selectedDate} are covered by current bakery inventory. No purchase orders needed.</p>
        </div>
      `;
      modal.classList.add('active');
      return;
    }

    let poHtml = '';
    data.purchaseOrders.forEach(po => {
      poHtml += `
        <div style="border:1px solid var(--border-strong); border-radius:12px; padding:1.5rem; margin-bottom:1.5rem; background:#FFF;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid var(--border-subtle); padding-bottom:1rem; margin-bottom:1rem;">
            <div>
              <span style="font-family:var(--font-mono); font-size:0.85rem; font-weight:800; color:var(--color-caramel);">${po.poNumber}</span>
              <h4 style="font-size:1.2rem; margin-top:0.2rem;">${po.supplier}</h4>
              <p style="font-size:0.8rem; color:var(--text-muted);">Required for Delivery by: <strong>${po.deliveryTargetDate} (06:00 AM)</strong></p>
            </div>
            <div style="text-align:right;">
              <span class="status-badge-chip badge-critical">URGENT FESTIVAL PO</span>
              <div style="font-size:1.3rem; font-weight:800; color:var(--color-cocoa-dark); margin-top:0.4rem;">₹${po.totalCost.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <table style="width:100%; border-collapse:collapse; font-size:0.85rem; margin-bottom:1rem;">
            <thead>
              <tr style="background:var(--bg-subtle); text-align:left;">
                <th style="padding:0.5rem 0.75rem;">Raw Material</th>
                <th style="padding:0.5rem 0.75rem;">Shortfall Needed</th>
                <th style="padding:0.5rem 0.75rem;">Unit Wholesale Rate</th>
                <th style="padding:0.5rem 0.75rem; text-align:right;">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${po.items.map(item => `
                <tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:0.5rem 0.75rem;"><strong>${item.name}</strong></td>
                  <td style="padding:0.5rem 0.75rem; font-weight:700; color:#DC2626;">
                    ${item.unit === 'g' ? `${(item.shortfall / 1000).toFixed(2)} kg` : `${item.shortfall} ${item.unit}`}
                  </td>
                  <td style="padding:0.5rem 0.75rem;">₹${item.unitCost} / ${item.unit}</td>
                  <td style="padding:0.5rem 0.75rem; text-align:right; font-weight:700;">₹${item.shortfallCost.toLocaleString('en-IN')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    });

    container.innerHTML = poHtml;
    modal.classList.add('active');
  }

  displayLocalPurchaseOrders() {
    const shortfallItems = this.bomData.bomForecast.ingredients.filter(i => i.shortfall > 0);
    const supplierGroups = {};

    for (const item of shortfallItems) {
      if (!supplierGroups[item.supplier]) {
        supplierGroups[item.supplier] = {
          supplier: item.supplier,
          items: [],
          totalCost: 0
        };
      }
      supplierGroups[item.supplier].items.push(item);
      supplierGroups[item.supplier].totalCost += item.shortfallCost;
    }

    const poList = Object.values(supplierGroups).map((g, idx) => ({
      poNumber: `PO-CC-${this.selectedDate.replace(/-/g, '')}-${String(idx + 1).padStart(2, '0')}`,
      deliveryTargetDate: this.selectedDate,
      supplier: g.supplier,
      items: g.items,
      totalCost: g.totalCost
    }));

    this.displayPurchaseOrderModal({ purchaseOrders: poList });
  }
}

window.BakerDashboard = BakerDashboard;
