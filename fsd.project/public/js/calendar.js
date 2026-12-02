/**
 * CrumbCraft - Festival Pre-Order Calendar & Capacity Slot Controller
 * Renders daily calendar, visualizes bakery capacity thresholds,
 * displays urgency progress bars, and prevents overbooking.
 */

class FestivalCalendar {
  constructor(app) {
    this.app = app;
    this.currentYear = 2026;
    this.currentMonth = 12; // December 2026
    this.selectedDate = '2026-12-24';
    this.selectedSlot = '09:00 AM - 12:00 PM';
    this.capacityMap = new Map();
  }

  async init() {
    this.bindDomEvents();
    await this.fetchCapacityData();
    this.renderMonthGrid();
    this.updateSelectedDateUi();
  }

  bindDomEvents() {
    // Month navigation buttons
    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (this.currentMonth === 1) {
          this.currentMonth = 12;
          this.currentYear -= 1;
        } else {
          this.currentMonth -= 1;
        }
        this.fetchCapacityData().then(() => this.renderMonthGrid());
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (this.currentMonth === 12) {
          this.currentMonth = 1;
          this.currentYear += 1;
        } else {
          this.currentMonth += 1;
        }
        this.fetchCapacityData().then(() => this.renderMonthGrid());
      });
    }

    // Festival fast-select chips
    document.querySelectorAll('.festival-fast-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.festival-fast-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const targetDate = chip.dataset.date;
        const [y, m] = targetDate.split('-').map(Number);
        this.currentYear = y;
        this.currentMonth = m;
        this.selectedDate = targetDate;
        this.fetchCapacityData().then(() => {
          this.renderMonthGrid();
          this.updateSelectedDateUi();
        });
      });
    });

    // Time slot options
    document.querySelectorAll('.time-slot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedSlot = btn.dataset.slot;
      });
    });
  }

  async fetchCapacityData() {
    const monthStr = `${this.currentYear}-${String(this.currentMonth).padStart(2, '0')}`;
    try {
      const data = await this.app.apiGet(`/api/capacity?month=${monthStr}`);
      if (data && data.dates) {
        this.capacityMap.clear();
        for (const item of data.dates) {
          this.capacityMap.set(item.date, item);
        }
      }
    } catch (err) {
      console.warn('API capacity fetch failed, calculating from local store:', err);
      this.calculateLocalCapacity(monthStr);
    }
  }

  calculateLocalCapacity(monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const orders = this.app.store.preOrders || [];
    const overrides = this.app.store.dailyCapacityOverrides || {};
    const defaultMax = (this.app.store.bakeryInfo && this.app.store.bakeryInfo.defaultDailyCapacity) || 25;

    this.capacityMap.clear();

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOrders = orders.filter(o => o.deliveryDate === dateStr);
      const bookedUnits = dayOrders.reduce((sum, o) => sum + (o.capacityUnits || 1), 0);
      const maxCapacity = overrides[dateStr] || defaultMax;
      const slotsLeft = Math.max(0, maxCapacity - bookedUnits);
      const percentage = Math.min(100, Math.round((bookedUnits / maxCapacity) * 100));

      let status = 'available';
      if (bookedUnits >= maxCapacity) {
        status = 'sold_out';
      } else if (percentage >= 75) {
        status = 'filling_fast';
      }

      const festival = (this.app.catalog.festivalDates || []).find(f => f.date === dateStr);

      this.capacityMap.set(dateStr, {
        date: dateStr,
        maxCapacity,
        bookedUnits,
        totalOrders: dayOrders.length,
        slotsLeft,
        percentage,
        status,
        isFestival: !!festival,
        festivalInfo: festival || null
      });
    }
  }

  renderMonthGrid() {
    const grid = document.getElementById('calendarDaysGrid');
    const label = document.getElementById('currentMonthLabel');
    if (!grid) return;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (label) {
      label.textContent = `${monthNames[this.currentMonth - 1]} ${this.currentYear}`;
    }

    grid.innerHTML = '';

    const firstDayIndex = new Date(this.currentYear, this.currentMonth - 1, 1).getDay();
    const daysInMonth = new Date(this.currentYear, this.currentMonth, 0).getDate();

    // Empty lead cells
    for (let i = 0; i < firstDayIndex; i++) {
      const emptyCell = document.createElement('div');
      emptyCell.className = 'calendar-day-cell empty';
      grid.appendChild(emptyCell);
    }

    // Days in current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${this.currentYear}-${String(this.currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const cap = this.capacityMap.get(dateStr) || {
        date: dateStr,
        maxCapacity: 25,
        bookedUnits: 0,
        slotsLeft: 25,
        percentage: 0,
        status: 'available',
        isFestival: false
      };

      const cell = document.createElement('div');
      cell.className = `calendar-day-cell ${dateStr === this.selectedDate ? 'selected' : ''}`;
      if (cap.status === 'sold_out') {
        cell.classList.add('disabled');
      }

      // Fill color class
      let fillClass = 'fill-available';
      let textClass = 'text-available';
      let statusLabel = `${cap.bookedUnits}/${cap.maxCapacity} Booked`;

      if (cap.status === 'sold_out') {
        fillClass = 'fill-soldout';
        textClass = 'text-soldout';
        statusLabel = 'Sold Out (100%)';
      } else if (cap.status === 'filling_fast') {
        fillClass = 'fill-fast';
        textClass = 'text-fast';
        statusLabel = `${cap.slotsLeft} slots left`;
      }

      cell.innerHTML = `
        <div class="day-num-row">
          <span class="day-number">${day}</span>
          ${cap.isFestival ? '<span class="festival-star-dot">★ Festive</span>' : ''}
        </div>
        ${cap.festivalInfo ? `<div class="cell-festival-tag" title="${cap.festivalInfo.name}">${cap.festivalInfo.tag}</div>` : ''}
        <div class="day-capacity-wrap">
          <div class="capacity-progress-bar">
            <div class="capacity-progress-fill ${fillClass}" style="width: ${cap.percentage}%"></div>
          </div>
          <span class="capacity-slots-text ${textClass}">${statusLabel}</span>
        </div>
      `;

      cell.addEventListener('click', () => {
        if (cap.status === 'sold_out') {
          this.app.showToast(`⚠️ ${dateStr} has reached 100% capacity threshold (${cap.maxCapacity}/${cap.maxCapacity} cakes). Please select an adjacent festival date.`, 'error');
          return;
        }
        this.selectDate(dateStr);
      });

      grid.appendChild(cell);
    }
  }

  selectDate(dateStr) {
    this.selectedDate = dateStr;
    const [y, m] = dateStr.split('-').map(Number);
    this.currentYear = y;
    this.currentMonth = m;

    document.querySelectorAll('.calendar-day-cell').forEach(c => c.classList.remove('selected'));
    this.renderMonthGrid();
    this.updateSelectedDateUi();

    if (this.app.customizer) {
      this.app.customizer.state.deliveryDate = dateStr;
      this.app.customizer.calculatePrice();
    }
  }

  updateSelectedDateUi() {
    const alertBanner = document.getElementById('capacityAlertBanner');
    const cap = this.capacityMap.get(this.selectedDate) || {
      date: this.selectedDate,
      maxCapacity: 25,
      bookedUnits: 0,
      slotsLeft: 25,
      percentage: 0,
      status: 'available'
    };

    if (alertBanner) {
      if (cap.status === 'sold_out') {
        alertBanner.className = 'capacity-alert-banner alert-danger';
        alertBanner.innerHTML = `
          <span>🚫 <strong>${this.selectedDate} Sold Out!</strong> Maximum bakery threshold (${cap.maxCapacity}/${cap.maxCapacity} cakes) has been reached to guarantee artisanal quality. Pre-orders closed for this date.</span>
        `;
      } else if (cap.status === 'filling_fast') {
        alertBanner.className = 'capacity-alert-banner alert-warning';
        alertBanner.innerHTML = `
          <span>🔥 <strong>High Demand Festival Day (${this.selectedDate}):</strong> ${cap.percentage}% Booked — Only <strong>${cap.slotsLeft} slots remaining</strong>! Lock your pre-order now to guarantee delivery.</span>
        `;
      } else {
        alertBanner.className = 'capacity-alert-banner alert-success';
        alertBanner.innerHTML = `
          <span>✨ <strong>Slots Available for ${this.selectedDate}:</strong> Bakery capacity at ${cap.percentage}% (${cap.bookedUnits}/${cap.maxCapacity} slots filled). Advance booking recommended!</span>
        `;
      }
    }

    // Toggle confirm button if sold out
    const submitBtn = document.getElementById('submitOrderBtn');
    if (submitBtn) {
      submitBtn.disabled = cap.status === 'sold_out';
      submitBtn.textContent = cap.status === 'sold_out' ? 'Sold Out - Select Another Date' : 'Confirm & Reserve Festival Pre-Order';
    }
  }
}

window.FestivalCalendar = FestivalCalendar;
