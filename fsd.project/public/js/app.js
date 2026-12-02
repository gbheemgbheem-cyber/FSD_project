/**
 * CrumbCraft - Main Frontend Application Controller
 * Coordinates dual-mode REST API & local simulation store,
 * tab switching, order placement, demo scenario orchestration.
 */

class CrumbCraftApp {
  constructor() {
    this.apiBase = window.location.origin.startsWith('http') ? window.location.origin : 'http://localhost:3000';
    this.isServerConnected = false;
    this.catalog = null;
    this.store = null;

    this.visualizer = null;
    this.customizer = null;
    this.calendar = null;
    this.dashboard = null;
    this.receiptGenerator = null;
  }

  async start() {
    console.log('🎂 Starting CrumbCraft application...');
    await this.initStoreAndCatalog();

    // Instantiate sub-controllers
    this.visualizer = new window.CakeVisualizer('cakeVisualizerSvg');
    this.customizer = new window.CakeCustomizer(this);
    this.calendar = new window.FestivalCalendar(this);
    this.dashboard = new window.BakerDashboard(this);
    this.receiptGenerator = new window.DigitalReceiptGenerator(this);

    // Initialize modules
    this.customizer.init();
    await this.calendar.init();
    await this.dashboard.init();

    this.bindGlobalEvents();
    console.log('✨ CrumbCraft initialized successfully!');
  }

  async initStoreAndCatalog() {
    try {
      const res = await this.apiGet('/api/catalog');
      if (res && res.flavors) {
        this.catalog = res;
        this.isServerConnected = true;
        this.updateConnectionStatus('⚡ Connected to Node.js REST Engine');
        // Load initial store state
        const ordersRes = await this.apiGet('/api/orders');
        this.store = {
          bakeryInfo: res.bakeryInfo,
          flavors: res.flavors,
          frostings: res.frostings,
          shapes: res.shapes,
          weights: res.weights,
          frostingColors: res.frostingColors,
          luxuryAddons: res.luxuryAddons,
          festivalDates: res.festivalDates,
          preOrders: ordersRes.orders || [],
          dailyCapacityOverrides: { '2026-12-24': 25, '2026-12-25': 25, '2026-12-31': 30, '2026-11-08': 25 },
          rawIngredients: []
        };
        // Fetch BOM raw ingredients definition
        const bomRes = await this.apiGet('/api/analytics/bom?date=2026-12-24');
        if (bomRes && bomRes.bomForecast) {
          this.store.rawIngredients = bomRes.bomForecast.ingredients;
        }
        return;
      }
    } catch (e) {
      console.warn('API server unreachable, running in self-contained In-Browser Dual Mode:', e.message);
    }

    // Fallback: load default store bundled
    this.isServerConnected = false;
    this.updateConnectionStatus('⚡ Client-Side Autonomous Engine (Offline/File mode)');
    this.initFallbackStore();
  }

  initFallbackStore() {
    // If running directly from file://, initialize complete reactive store
    this.store = {
      bakeryInfo: {
        name: "CrumbCraft Artisanal Bakery",
        defaultDailyCapacity: 25
      },
      flavors: [
        { id: "black-forest", name: "Black Forest Signature", description: "Kirsch-infused chocolate sponge, Amarena cherries, Callebaut dark curls & Chantilly cream.", basePricePerKg: 600, multiplier: 1.1, color: "#3E2723", bom: { whipping_cream: 300, dark_chocolate: 200, cake_flour: 260, sugar: 220, butter: 120, packaging_box: 1 } },
        { id: "belgian-truffle", name: "Belgian Dark Chocolate Truffle", description: "70% Callebaut ganache, dark cocoa sponge.", basePricePerKg: 650, multiplier: 1.25, color: "#2A1810", bom: { whipping_cream: 280, dark_chocolate: 350, cake_flour: 240, sugar: 200, butter: 140, packaging_box: 1 } },
        { id: "red-velvet", name: "Classic Red Velvet Cream Cheese", description: "Ruby cocoa sponge with silken Philadelphia cream cheese.", basePricePerKg: 600, multiplier: 1.2, color: "#880E4F", bom: { whipping_cream: 180, cream_cheese: 320, cake_flour: 300, sugar: 240, butter: 150, packaging_box: 1 } },
        { id: "alphonso-mango", name: "Alphonso Mango & Passionfruit", description: "Seasonal mango pulp & passionfruit curd.", basePricePerKg: 580, multiplier: 1.15, color: "#FFA000", bom: { whipping_cream: 250, fruit_puree: 300, cake_flour: 260, sugar: 180, butter: 120, packaging_box: 1 } },
        { id: "pistachio-rose", name: "Royal Pistachio & Rose", description: "Diwali Special: Ground pistachios, rosewater, cardamom mousse.", basePricePerKg: 700, multiplier: 1.35, color: "#33691E", bom: { whipping_cream: 260, pistachio_flour: 220, cake_flour: 250, sugar: 200, butter: 140, packaging_box: 1 } },
        { id: "spiced-plum", name: "Traditional Spiced Plum & Rum", description: "Christmas Special: Aged spiced dry fruits & warm spices.", basePricePerKg: 680, multiplier: 1.3, color: "#4A148C", bom: { whipping_cream: 120, soaked_fruits: 320, cake_flour: 280, sugar: 220, butter: 180, packaging_box: 1 } },
        { id: "blueberry-cheesecake", name: "Wild Blueberry Cheesecake Swirl", description: "Philadelphia cream cheese swirl with wild blueberries.", basePricePerKg: 720, multiplier: 1.35, color: "#1A237E", bom: { whipping_cream: 150, cream_cheese: 380, cake_flour: 180, sugar: 160, butter: 140, packaging_box: 1 } },
        { id: "salted-caramel", name: "Salted Butterscotch Caramel Crunch", description: "Fleur de sel caramel & hazelnut crunch.", basePricePerKg: 580, multiplier: 1.1, color: "#795548", bom: { whipping_cream: 260, caramel_toffee: 250, cake_flour: 260, sugar: 200, butter: 160, packaging_box: 1 } },
        { id: "bourbon-vanilla", name: "Tahitian Vanilla Bean Velvet", description: "Pure Tahitian cold-extracted vanilla caviar.", basePricePerKg: 550, multiplier: 1.0, color: "#F5F5DC", bom: { whipping_cream: 280, cake_flour: 280, sugar: 220, butter: 160, packaging_box: 1 } },
        { id: "hazelnut-praline", name: "Piedmont Hazelnut Gianduja", description: "Slow-roasted Italian hazelnuts stone-ground into gianduja.", basePricePerKg: 750, multiplier: 1.4, color: "#4E342E", bom: { whipping_cream: 240, hazelnut_paste: 280, dark_chocolate: 150, cake_flour: 200, sugar: 180, packaging_box: 1 } }
      ],
      frostings: [
        { id: "whipped-cream", name: "Velvety Whipped Cream", surcharge: 0 },
        { id: "buttercream", name: "Italian Meringue Buttercream", surcharge: 120 },
        { id: "chocolate-ganache", name: "Glossy Dark Ganache", surcharge: 160 },
        { id: "fondant-silk", name: "Fondant Silk Sheen", surcharge: 250 },
        { id: "cream-cheese", name: "Tangy Cream Cheese Frosting", surcharge: 180 }
      ],
      shapes: [
        { id: "round", name: "Artisanal Round", surcharge: 0 },
        { id: "heart", name: "Heart Shape", surcharge: 100 },
        { id: "square", name: "Modern Square", surcharge: 80 },
        { id: "tiered", name: "Royal Tiered", surcharge: 220 }
      ],
      weights: [
        { weight: 0.5, label: "0.5 kg", servings: "3 - 4 serves", tiers: 1, capacityUnits: 1 },
        { weight: 1.0, label: "1.0 kg", servings: "6 - 8 serves", tiers: 1, capacityUnits: 1 },
        { weight: 1.5, label: "1.5 kg", servings: "10 - 12 serves", tiers: 1, capacityUnits: 1 },
        { weight: 2.0, label: "2.0 kg", servings: "14 - 18 serves", tiers: 2, capacityUnits: 2 },
        { weight: 2.5, label: "2.5 kg", servings: "18 - 22 serves", tiers: 2, capacityUnits: 2 },
        { weight: 3.0, label: "3.0 kg", servings: "24 - 28 serves", tiers: 3, capacityUnits: 3 },
        { weight: 5.0, label: "5.0 kg", servings: "40+ grand serves", tiers: 3, capacityUnits: 4 }
      ],
      frostingColors: [
        { id: "ivory", name: "Ivory Pearl", hex: "#FFF9E6", border: "#E0D7C6" },
        { id: "velvet-red", name: "Velvet Crimson", hex: "#9B111E", border: "#680A13" },
        { id: "cocoa-dark", name: "Dark Cocoa", hex: "#3E2723", border: "#271714" },
        { id: "pastel-pink", name: "Pastel Rose", hex: "#F8BBD0", border: "#D88DA5" },
        { id: "sage-green", name: "Pistachio Sage", hex: "#A3C9A8", border: "#7F9F83" },
        { id: "festive-gold", name: "Festive Gold", hex: "#F4D03F", border: "#C49F18" },
        { id: "midnight-navy", name: "Midnight Navy", hex: "#1E2A38", border: "#131C26" }
      ],
      luxuryAddons: [
        { id: "macarons", name: "French Macarons Box (4 pcs)", price: 180, icon: "🍪" },
        { id: "gold-leaf", name: "24K Edible Gold Leaf Foil", price: 250, icon: "✨" },
        { id: "fresh-berries", name: "Fresh Raspberries & Blueberries", price: 220, icon: "🫐" },
        { id: "edible-flowers", name: "Edible Pressed Botanicals", price: 150, icon: "🌸" },
        { id: "chocolate-drip", name: "Artisanal Chocolate Drip Cascade", price: 120, icon: "🍫" },
        { id: "cake-topper", name: "Festive Acrylic Cake Topper", price: 150, icon: "👑" },
        { id: "sparkler", name: "Champagne Sparkler Candles", price: 80, icon: "🎇" }
      ],
      rawIngredients: [
        { id: "whipping_cream", name: "Dairy Whipping Cream (36% Fat)", unit: "g", category: "Dairy", inStock: 8000, reorderLevel: 5000, supplier: "Amul Dairy Gold Wholesale", unitCost: 0.45 },
        { id: "dark_chocolate", name: "Callebaut 70% Dark Couverture", unit: "g", category: "Cocoa & Chocolate", inStock: 5500, reorderLevel: 4000, supplier: "Puratos Callebaut Distr.", unitCost: 0.85 },
        { id: "cake_flour", name: "Fine Milling Cake Flour", unit: "g", category: "Dry Goods", inStock: 15000, reorderLevel: 8000, supplier: "Golden Harvest Mills", unitCost: 0.12 },
        { id: "sugar", name: "Superfine Confectionery Sugar", unit: "g", category: "Dry Goods", inStock: 12000, reorderLevel: 6000, supplier: "Golden Harvest Mills", unitCost: 0.08 },
        { id: "butter", name: "Unsalted European Cultured Butter", unit: "g", category: "Dairy", inStock: 6000, reorderLevel: 4000, supplier: "Amul Dairy Gold Wholesale", unitCost: 0.55 },
        { id: "cream_cheese", name: "Philadelphia Cream Cheese Blocks", unit: "g", category: "Dairy", inStock: 3500, reorderLevel: 3000, supplier: "D'Lecta & Kraft Foods", unitCost: 0.90 },
        { id: "packaging_box", name: "Luxury Gold-Embossed Cake Box & Board", unit: "pcs", category: "Packaging", inStock: 30, reorderLevel: 25, supplier: "Kavita Packaging & Box Co.", unitCost: 45.00 }
      ],
      festivalDates: [
        { date: "2026-11-08", name: "Diwali Festival of Lights", tag: "Diwali Special" },
        { date: "2026-12-24", name: "Christmas Eve Gala", tag: "Peak Holiday" },
        { date: "2026-12-25", name: "Christmas Day Celebration", tag: "Holiday Rush" },
        { date: "2026-12-31", name: "New Year's Eve Bash", tag: "Countdown Special" }
      ],
      dailyCapacityOverrides: {
        "2026-12-24": 25,
        "2026-12-25": 25,
        "2026-12-31": 30,
        "2026-11-08": 25
      },
      preOrders: [
        // 12 orders totaling exactly 22 capacity units on Dec 24
        { id: "CC-261224-001", customerName: "Ananya Sharma", customerPhone: "+91 98450 11223", deliveryDate: "2026-12-24", timeSlot: "09:00 AM - 12:00 PM", flavorId: "belgian-truffle", flavorName: "Belgian Dark Chocolate Truffle", weight: 2.0, shape: "round", frosting: "chocolate-ganache", frostingColor: "cocoa-dark", message: "Merry Christmas Family!", dietary: "eggless", addons: ["gold-leaf"], capacityUnits: 2, subtotal: 1950, discount: 292, tax: 83, packagingFee: 50, totalAmount: 1791, orderStatus: "baking" },
        { id: "CC-261224-002", customerName: "Rohan Deshmukh", customerPhone: "+91 97312 44556", deliveryDate: "2026-12-24", timeSlot: "01:00 PM - 04:00 PM", flavorId: "spiced-plum", flavorName: "Traditional Spiced Plum & Rum", weight: 1.5, shape: "round", frosting: "whipped-cream", frostingColor: "ivory", message: "Happy Holidays!", dietary: "regular", addons: ["sparkler"], capacityUnits: 1, subtotal: 1406, discount: 210, tax: 60, packagingFee: 50, totalAmount: 1306, orderStatus: "baking" },
        { id: "CC-261224-003", customerName: "Priya Nair", customerPhone: "+91 99001 88772", deliveryDate: "2026-12-24", timeSlot: "05:00 PM - 08:30 PM", flavorId: "red-velvet", flavorName: "Classic Red Velvet Cream Cheese", weight: 2.0, shape: "heart", frosting: "cream-cheese", frostingColor: "velvet-red", message: "Love & Peace Always", dietary: "eggless", addons: ["fresh-berries"], capacityUnits: 2, subtotal: 2140, discount: 321, tax: 91, packagingFee: 50, totalAmount: 1960, orderStatus: "frosted" },
        { id: "CC-261224-004", customerName: "Vikram Sethi", customerPhone: "+91 98112 33445", deliveryDate: "2026-12-24", timeSlot: "09:00 AM - 12:00 PM", flavorId: "black-forest", flavorName: "Black Forest Signature", weight: 3.0, shape: "tiered", frosting: "whipped-cream", frostingColor: "ivory", message: "Sethi Family Christmas", dietary: "eggless", addons: ["chocolate-drip"], capacityUnits: 3, subtotal: 2470, discount: 370, tax: 105, packagingFee: 50, totalAmount: 2255, orderStatus: "preparing" },
        { id: "CC-261224-005", customerName: "Deepika Iyer", customerPhone: "+91 94481 99881", deliveryDate: "2026-12-24", timeSlot: "01:00 PM - 04:00 PM", flavorId: "bourbon-vanilla", flavorName: "Tahitian Vanilla Bean Velvet", weight: 1.0, shape: "round", frosting: "whipped-cream", frostingColor: "ivory", message: "Winter Cheer", dietary: "gluten-free", addons: [], capacityUnits: 1, subtotal: 550, discount: 82, tax: 23, packagingFee: 50, totalAmount: 541, orderStatus: "preparing" },
        { id: "CC-261224-006", customerName: "Aditya Roy", customerPhone: "+91 97110 55442", deliveryDate: "2026-12-24", timeSlot: "05:00 PM - 08:30 PM", flavorId: "hazelnut-praline", flavorName: "Piedmont Hazelnut Gianduja", weight: 2.0, shape: "square", frosting: "chocolate-ganache", frostingColor: "cocoa-dark", message: "Season's Greetings", dietary: "regular", addons: ["macarons"], capacityUnits: 2, subtotal: 2930, discount: 439, tax: 125, packagingFee: 50, totalAmount: 2666, orderStatus: "baking" },
        { id: "CC-261224-007", customerName: "Sneha Kulkarni", customerPhone: "+91 96200 33211", deliveryDate: "2026-12-24", timeSlot: "09:00 AM - 12:00 PM", flavorId: "blueberry-cheesecake", flavorName: "Wild Blueberry Cheesecake Swirl", weight: 1.5, shape: "round", frosting: "cream-cheese", frostingColor: "ivory", message: "Joy to the World", dietary: "eggless", addons: ["fresh-berries"], capacityUnits: 1, subtotal: 1950, discount: 292, tax: 83, packagingFee: 50, totalAmount: 1791, orderStatus: "preparing" },
        { id: "CC-261224-008", customerName: "Karan Malhotra", customerPhone: "+91 98221 77665", deliveryDate: "2026-12-24", timeSlot: "01:00 PM - 04:00 PM", flavorId: "salted-caramel", flavorName: "Salted Butterscotch Caramel Crunch", weight: 2.0, shape: "round", frosting: "buttercream", frostingColor: "festive-gold", message: "Warmest Wishes", dietary: "eggless", addons: ["chocolate-drip"], capacityUnits: 2, subtotal: 1640, discount: 246, tax: 70, packagingFee: 50, totalAmount: 1514, orderStatus: "preparing" },
        { id: "CC-261224-009", customerName: "Meera Varma", customerPhone: "+91 99160 44332", deliveryDate: "2026-12-24", timeSlot: "05:00 PM - 08:30 PM", flavorId: "spiced-plum", flavorName: "Traditional Spiced Plum & Rum", weight: 2.0, shape: "round", frosting: "fondant-silk", frostingColor: "ivory", message: "Yuletide Blessings", dietary: "regular", addons: ["edible-flowers"], capacityUnits: 2, subtotal: 2470, discount: 370, tax: 105, packagingFee: 50, totalAmount: 2255, orderStatus: "preparing" },
        { id: "CC-261224-010", customerName: "Tarun Kapoor", customerPhone: "+91 98865 11990", deliveryDate: "2026-12-24", timeSlot: "09:00 AM - 12:00 PM", flavorId: "alphonso-mango", flavorName: "Alphonso Mango & Passionfruit", weight: 1.0, shape: "round", frosting: "whipped-cream", frostingColor: "festive-gold", message: "Festive Cheer", dietary: "eggless", addons: [], capacityUnits: 1, subtotal: 667, discount: 100, tax: 28, packagingFee: 50, totalAmount: 645, orderStatus: "preparing" },
        { id: "CC-261224-011", customerName: "Alisha Fernandez", customerPhone: "+91 97400 66554", deliveryDate: "2026-12-24", timeSlot: "01:00 PM - 04:00 PM", flavorId: "belgian-truffle", flavorName: "Belgian Dark Chocolate Truffle", weight: 2.5, shape: "round", frosting: "chocolate-ganache", frostingColor: "cocoa-dark", message: "Merry Christmas from the Fernandezs", dietary: "eggless", addons: ["macarons"], capacityUnits: 2, subtotal: 2670, discount: 400, tax: 113, packagingFee: 50, totalAmount: 2433, orderStatus: "preparing" },
        { id: "CC-261224-012", customerName: "Gautam Singhania", customerPhone: "+91 98440 22331", deliveryDate: "2026-12-24", timeSlot: "05:00 PM - 08:30 PM", flavorId: "pistachio-rose", flavorName: "Royal Pistachio & Rose", weight: 3.0, shape: "tiered", frosting: "buttercream", frostingColor: "sage-green", message: "Celebration of Lights", dietary: "eggless", addons: ["gold-leaf"], capacityUnits: 3, subtotal: 3815, discount: 572, tax: 162, packagingFee: 50, totalAmount: 3455, orderStatus: "preparing" }
      ]
    };
    this.catalog = this.store;
  }

  updateConnectionStatus(text) {
    const pill = document.getElementById('engineStatusPill');
    if (pill) pill.textContent = text;
  }

  bindGlobalEvents() {
    // Navigation Tabs Switcher
    const navTabs = document.querySelectorAll('.nav-tab-btn');
    navTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        navTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const targetView = tab.dataset.view;
        document.querySelectorAll('.portal-view').forEach(v => v.classList.remove('active'));
        const activeView = document.getElementById(targetView);
        if (activeView) activeView.classList.add('active');

        if (targetView === 'bakerDashboardView') {
          this.dashboard.refresh();
        }
      });
    });

    // Proceed to Slot Selection (smooth scroll)
    const proceedBtn = document.getElementById('btnProceedToSlot');
    if (proceedBtn) {
      proceedBtn.addEventListener('click', () => {
        const calSection = document.getElementById('bookingCalendarSection');
        if (calSection) {
          calSection.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }

    // Submit Order Button
    const submitBtn = document.getElementById('submitOrderBtn');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => this.handleOrderSubmit());
    }

    // Modal Close Buttons
    const closeReceiptBtn = document.getElementById('btnCloseReceiptModal');
    if (closeReceiptBtn) {
      closeReceiptBtn.addEventListener('click', () => this.receiptGenerator.closeReceipt());
    }

    const printReceiptBtn = document.getElementById('btnPrintReceipt');
    if (printReceiptBtn) {
      printReceiptBtn.addEventListener('click', () => window.print());
    }

    // "1-Click Hackathon Demo Scenario" Button
    const demoBtn = document.getElementById('btnDemoScenario');
    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        this.runDemoScenario();
      });
    }

    // "Reset Demo Data" Button
    const resetBtn = document.getElementById('btnDemoReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetDemoData());
    }
  }

  async handleOrderSubmit() {
    const nameInput = document.getElementById('customerNameInput');
    const phoneInput = document.getElementById('customerPhoneInput');
    const emailInput = document.getElementById('customerEmailInput');

    const customerName = nameInput ? nameInput.value.trim() : '';
    const customerPhone = phoneInput ? phoneInput.value.trim() : '';
    const customerEmail = emailInput ? emailInput.value.trim() : '';

    if (!customerName || !customerPhone) {
      this.showToast('Please enter your Name and Mobile Number for order confirmation.', 'warning');
      if (nameInput) nameInput.focus();
      return;
    }

    const cState = this.customizer.state;
    const pBreakdown = this.customizer.priceBreakdown;
    const selectedDate = this.calendar.selectedDate;
    const selectedSlot = this.calendar.selectedSlot;

    // Check capacity before sending
    const cap = this.calendar.capacityMap.get(selectedDate);
    const neededUnits = cState.weight >= 2.0 ? 2 : 1;

    if (cap && cap.bookedUnits + neededUnits > cap.maxCapacity) {
      this.showToast(`⚠️ Sorry! ${selectedDate} has reached maximum daily capacity. Only ${cap.slotsLeft} slot(s) remain.`, 'error');
      return;
    }

    const orderPayload = {
      customerName,
      customerPhone,
      customerEmail,
      deliveryDate: selectedDate,
      timeSlot: selectedSlot,
      flavorId: cState.flavorId,
      flavorName: (this.catalog.flavors.find(f => f.id === cState.flavorId) || {}).name || cState.flavorId,
      weight: cState.weight,
      shape: cState.shape,
      frosting: cState.frosting,
      frostingColor: cState.frostingColor,
      message: cState.message,
      dietary: cState.dietary,
      addons: cState.addons,
      photoCake: cState.photoCake,
      photoDataUrl: cState.photoDataUrl,
      couponCode: cState.couponCode,
      capacityUnits: neededUnits
    };

    let createdOrder = null;

    try {
      const res = await this.apiPost('/api/orders', orderPayload);
      if (res && res.order) {
        createdOrder = res.order;
        this.store.preOrders.push(createdOrder);
      }
    } catch (err) {
      console.warn('Backend POST failed, processing locally:', err.message);
      // Fallback local creation
      const dateCode = selectedDate.replace(/-/g, '').slice(2);
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      createdOrder = {
        ...orderPayload,
        id: `CC-${dateCode}-${randomSuffix}`,
        subtotal: pBreakdown.subtotal,
        discount: pBreakdown.discount,
        tax: pBreakdown.tax,
        packagingFee: pBreakdown.packagingFee,
        totalAmount: pBreakdown.totalAmount,
        orderStatus: 'preparing',
        orderDate: new Date().toISOString()
      };
      this.store.preOrders.push(createdOrder);
    }

    // Refresh calendar & baker dashboard
    await this.calendar.fetchCapacityData();
    this.calendar.renderMonthGrid();
    this.calendar.updateSelectedDateUi();
    await this.dashboard.refresh();

    // Show digital receipt
    this.receiptGenerator.showReceipt(createdOrder);
    this.showToast(`🎉 Order ${createdOrder.id} confirmed! Locked for ${createdOrder.deliveryDate}`, 'success');
  }

  async runDemoScenario() {
    // 1. Switch to Customer View
    document.querySelectorAll('.nav-tab-btn').forEach(t => t.classList.toggle('active', t.dataset.view === 'customerPortalView'));
    document.querySelectorAll('.portal-view').forEach(v => v.classList.toggle('active', v.id === 'customerPortalView'));

    // 2. Load the exact prompt specs
    this.customizer.loadDemoScenario();

    // 3. Fill customer info
    const nameInput = document.getElementById('customerNameInput');
    if (nameInput) nameInput.value = 'Rahul Sharma';
    const phoneInput = document.getElementById('customerPhoneInput');
    if (phoneInput) phoneInput.value = '+91 98765 43210';

    // 4. Highlight price ₹1,650
    this.showToast('Demo Step 1: 2.5kg Black Forest customized for Dec 24! Price displays ₹1,650.', 'success');

    // 5. Submit the order automatically after a brief pause so presenter can explain
    setTimeout(async () => {
      await this.handleOrderSubmit();

      // 6. After showing receipt, prompt to inspect Baker Dashboard
      setTimeout(() => {
        // Auto-switch to Baker Dashboard to observe capacity jump from 22/25 to 24/25 and Whipping Cream increase by 750g!
        this.receiptGenerator.closeReceipt();
        document.querySelectorAll('.nav-tab-btn').forEach(t => t.classList.toggle('active', t.dataset.view === 'bakerDashboardView'));
        document.querySelectorAll('.portal-view').forEach(v => v.classList.toggle('active', v.id === 'bakerDashboardView'));
        this.dashboard.selectedDate = '2026-12-24';
        this.dashboard.refresh();

        this.showToast('🚀 Demo Step 2: Dec 24 Capacity jumped to 24/25! Whipping Cream increased by exactly +750g!', 'success');
      }, 2500);
    }, 1200);
  }

  async resetDemoData() {
    try {
      await this.apiPost('/api/admin/reset', {});
      await this.initStoreAndCatalog();
      await this.calendar.fetchCapacityData();
      this.calendar.renderMonthGrid();
      this.calendar.updateSelectedDateUi();
      await this.dashboard.refresh();
      this.customizer.loadDemoScenario();
      this.showToast('🔄 Bakery store reset to initial demo state (Dec 24 at 22/25).', 'success');
    } catch (e) {
      this.initFallbackStore();
      await this.calendar.fetchCapacityData();
      this.calendar.renderMonthGrid();
      this.calendar.updateSelectedDateUi();
      await this.dashboard.refresh();
      this.customizer.loadDemoScenario();
      this.showToast('🔄 Reset to initial demo state (Local).', 'success');
    }
  }

  showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    let icon = '🔔';
    if (type === 'success') icon = '✅';
    if (type === 'warning') icon = '⚠️';
    if (type === 'error') icon = '🚫';

    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }

  // Network API wrappers
  async apiGet(endpoint) {
    const res = await fetch(`${this.apiBase}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  }

  async apiPost(endpoint, data) {
    const res = await fetch(`${this.apiBase}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || `HTTP error ${res.status}`);
    }
    return await res.json();
  }

  async apiPatch(endpoint, data) {
    const res = await fetch(`${this.apiBase}${endpoint}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  }
}

// Global bootstrap
window.addEventListener('DOMContentLoaded', () => {
  window.crumbApp = new CrumbCraftApp();
  window.crumbApp.start();
});
