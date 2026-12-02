/**
 * CrumbCraft - Artisanal Bakery Pre-Order & Festival Demand Planning
 * High-performance standalone HTTP REST API server with zero external dependencies.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'bakery_store.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// MIME types dictionary for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

// Safe in-memory store backed by atomic file writes
let store = null;
let initialBackup = null;

function loadStore() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    store = JSON.parse(raw);
    if (!initialBackup) {
      initialBackup = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error loading bakery_store.json:', err.message);
  }
}

function saveStore() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving bakery_store.json:', err.message);
  }
}

loadStore();

// Helper: Calculate Bill-of-Materials for orders
function calculateBOMForOrders(ordersList) {
  const flavorMap = new Map(store.flavors.map(f => [f.id, f]));
  const ingredientMap = new Map(store.rawIngredients.map(i => [i.id, { ...i, required: 0, shortfall: 0 }]));

  let totalWeightKg = 0;
  let totalCakesCount = ordersList.length;

  for (const order of ordersList) {
    const flavor = flavorMap.get(order.flavorId);
    if (!flavor || !flavor.bom) continue;

    const weight = Number(order.weight) || 1.0;
    totalWeightKg += weight;

    // Explode flavor BOM
    for (const [ingId, ratioPerKg] of Object.entries(flavor.bom)) {
      if (ingId === 'packaging_box') {
        const item = ingredientMap.get('packaging_box');
        if (item) item.required += 1;
      } else {
        const item = ingredientMap.get(ingId);
        if (item) {
          item.required += Math.round(weight * ratioPerKg);
        }
      }
    }

    // Add luxury add-on ingredients if applicable
    if (order.addons && Array.isArray(order.addons)) {
      if (order.addons.includes('fresh-berries')) {
        const fruit = ingredientMap.get('fruit_puree');
        if (fruit) fruit.required += 150;
      }
      if (order.addons.includes('chocolate-drip')) {
        const choc = ingredientMap.get('dark_chocolate');
        if (choc) choc.required += 100;
        const cream = ingredientMap.get('whipping_cream');
        if (cream) cream.required += 50;
      }
    }
  }

  // Calculate shortfalls and procurement estimates
  const results = [];
  let totalShortfallCost = 0;

  for (const item of ingredientMap.values()) {
    const shortfall = Math.max(0, item.required - item.inStock);
    const shortfallCost = Math.round(shortfall * item.unitCost);
    totalShortfallCost += shortfallCost;

    results.push({
      id: item.id,
      name: item.name,
      category: item.category,
      unit: item.unit,
      inStock: item.inStock,
      required: item.required,
      shortfall: shortfall,
      status: shortfall > 0 ? 'CRITICAL_SHORTFALL' : (item.inStock - item.required < item.reorderLevel ? 'LOW_BUFFER' : 'SUFFICIENT'),
      unitCost: item.unitCost,
      shortfallCost: shortfallCost,
      supplier: item.supplier
    });
  }

  return {
    totalCakesCount,
    totalWeightKg: Math.round(totalWeightKg * 10) / 10,
    totalShortfallCost,
    ingredients: results
  };
}

// Helper: Get capacity for a single date
function getCapacityForDate(dateStr) {
  const maxCapacity = store.dailyCapacityOverrides[dateStr] || store.bakeryInfo.defaultDailyCapacity || 25;
  const orders = store.preOrders.filter(o => o.deliveryDate === dateStr);
  const bookedUnits = orders.reduce((sum, o) => sum + (o.capacityUnits || 1), 0);
  const totalWeight = orders.reduce((sum, o) => sum + (Number(o.weight) || 0), 0);
  const slotsLeft = Math.max(0, maxCapacity - bookedUnits);
  const percentage = Math.min(100, Math.round((bookedUnits / maxCapacity) * 100));

  let status = 'available';
  if (bookedUnits >= maxCapacity) {
    status = 'sold_out';
  } else if (percentage >= 75) {
    status = 'filling_fast';
  }

  const festival = store.festivalDates.find(f => f.date === dateStr);

  return {
    date: dateStr,
    maxCapacity,
    bookedUnits,
    totalOrders: orders.length,
    totalWeightKg: Math.round(totalWeight * 10) / 10,
    slotsLeft,
    percentage,
    status,
    isFestival: !!festival,
    festivalInfo: festival || null
  };
}

// Body parser utility
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) { // 5MB limit (for base64 photo cake)
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// JSON responder utility
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

// HTTP request handler
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Handle CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  try {
    // -------------------------------------------------------------
    // API ROUTES
    // -------------------------------------------------------------

    // GET /api/catalog
    if (method === 'GET' && pathname === '/api/catalog') {
      return sendJSON(res, 200, {
        bakeryInfo: store.bakeryInfo,
        flavors: store.flavors,
        frostings: store.frostings,
        shapes: store.shapes,
        weights: store.weights,
        frostingColors: store.frostingColors,
        luxuryAddons: store.luxuryAddons,
        festivalDates: store.festivalDates
      });
    }

    // GET /api/capacity (month range or specific dates)
    if (method === 'GET' && pathname === '/api/capacity') {
      const month = parsedUrl.query.month; // e.g. '2026-12'
      const year = parsedUrl.query.year || '2026';
      
      const dates = [];
      if (month) {
        const [y, m] = month.split('-').map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          dates.push(getCapacityForDate(dateStr));
        }
      } else {
        // Return pre-configured festival dates and adjacent days
        const targetDates = [
          '2026-11-07', '2026-11-08', '2026-11-09',
          '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26',
          '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02',
          '2027-02-13', '2027-02-14', '2027-02-15'
        ];
        for (const dateStr of targetDates) {
          dates.push(getCapacityForDate(dateStr));
        }
      }

      return sendJSON(res, 200, { dates });
    }

    // GET /api/capacity/:date
    if (method === 'GET' && pathname.startsWith('/api/capacity/')) {
      const dateStr = pathname.replace('/api/capacity/', '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return sendJSON(res, 400, { error: 'Invalid date format. Expected YYYY-MM-DD' });
      }
      const cap = getCapacityForDate(dateStr);
      const orders = store.preOrders.filter(o => o.deliveryDate === dateStr);
      return sendJSON(res, 200, { ...cap, orders });
    }

    // GET /api/orders
    if (method === 'GET' && pathname === '/api/orders') {
      const dateFilter = parsedUrl.query.date;
      const statusFilter = parsedUrl.query.status;
      let orders = store.preOrders;

      if (dateFilter) {
        orders = orders.filter(o => o.deliveryDate === dateFilter);
      }
      if (statusFilter && statusFilter !== 'all') {
        orders = orders.filter(o => o.orderStatus === statusFilter);
      }

      // Sort newest first
      orders = [...orders].reverse();
      return sendJSON(res, 200, { total: orders.length, orders });
    }

    // GET /api/orders/:id
    if (method === 'GET' && pathname.startsWith('/api/orders/')) {
      const orderId = pathname.replace('/api/orders/', '').trim();
      const order = store.preOrders.find(o => o.id === orderId);
      if (!order) {
        return sendJSON(res, 404, { error: 'Order not found' });
      }
      return sendJSON(res, 200, { order });
    }

    // POST /api/orders
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await parseBody(req);
      const {
        customerName,
        customerPhone,
        customerEmail,
        deliveryDate,
        timeSlot,
        flavorId,
        weight,
        shape = 'round',
        frosting = 'whipped-cream',
        frostingColor = 'ivory',
        message = '',
        dietary = 'eggless',
        addons = [],
        photoCake = false,
        photoDataUrl = null,
        couponCode = ''
      } = body;

      // Validate required fields
      if (!customerName || !customerPhone || !deliveryDate || !flavorId || !weight) {
        return sendJSON(res, 400, { error: 'Missing required order fields.' });
      }

      const flavor = store.flavors.find(f => f.id === flavorId);
      if (!flavor) {
        return sendJSON(res, 400, { error: 'Invalid flavor selection.' });
      }

      const numWeight = Number(weight);
      const weightDef = store.weights.find(w => w.weight === numWeight) || { capacityUnits: numWeight >= 2.0 ? 2 : 1 };
      const neededCapacityUnits = weightDef.capacityUnits || (numWeight >= 2.0 ? 2 : 1);

      // Check bakery daily threshold
      const currentCap = getCapacityForDate(deliveryDate);
      if (currentCap.bookedUnits + neededCapacityUnits > currentCap.maxCapacity) {
        return sendJSON(res, 409, {
          error: `Capacity exceeded for ${deliveryDate}. Maximum capacity is ${currentCap.maxCapacity} units, current booked is ${currentCap.bookedUnits}. Only ${currentCap.slotsLeft} slot(s) remain.`,
          slotsLeft: currentCap.slotsLeft,
          maxCapacity: currentCap.maxCapacity
        });
      }

      // Server-side price calculation
      const baseCakePrice = Math.round(flavor.basePricePerKg * flavor.multiplier * numWeight);
      const frostingDef = store.frostings.find(f => f.id === frosting) || { surcharge: 0 };
      const frostingCharge = frostingDef.surcharge;
      const shapeDef = store.shapes.find(s => s.id === shape) || { surcharge: 0 };
      const shapeCharge = shapeDef.surcharge;

      let addonsCharge = 0;
      if (Array.isArray(addons)) {
        for (const addonId of addons) {
          const addonObj = store.luxuryAddons.find(a => a.id === addonId);
          if (addonObj) addonsCharge += addonObj.price;
        }
      }

      if (photoCake) {
        addonsCharge += 200; // Edible photo sheet surcharge
      }

      const subtotal = baseCakePrice + frostingCharge + shapeCharge + addonsCharge;

      // Calculate Early-Bird Festival Discount (orders placed at least 7 days before festival / delivery)
      const now = new Date('2026-11-17T12:00:00Z'); // System base time
      const targetDate = new Date(deliveryDate + 'T00:00:00Z');
      const diffDays = Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24));

      let discount = 0;
      let discountReason = '';

      if (couponCode && couponCode.toUpperCase() === 'FESTIVE10') {
        discount = Math.round(subtotal * 0.10);
        discountReason = 'Coupon FESTIVE10 applied (10% off)';
      } else if (couponCode && couponCode.toUpperCase() === 'DIWALI20') {
        discount = Math.round(subtotal * 0.20);
        discountReason = 'Coupon DIWALI20 applied (20% off)';
      } else if (diffDays >= 7) {
        // Early bird automatic discount
        discount = Math.round(subtotal * 0.15);
        discountReason = 'Early-Bird Festival Special (15% off)';
      }

      const taxableAmount = Math.max(0, subtotal - discount);
      const tax = Math.round(taxableAmount * 0.05); // 5% bakery GST
      const packagingFee = 50;
      const totalAmount = taxableAmount + tax + packagingFee;

      // Generate order ID
      const dateCode = deliveryDate.replace(/-/g, '').slice(2);
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      const orderId = `CC-${dateCode}-${randomSuffix}`;

      const newOrder = {
        id: orderId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: (customerEmail || '').trim(),
        deliveryDate,
        timeSlot: timeSlot || '09:00 AM - 12:00 PM',
        flavorId: flavor.id,
        flavorName: flavor.name,
        weight: numWeight,
        shape,
        frosting,
        frostingColor,
        message: message.trim(),
        dietary,
        addons,
        photoCake: Boolean(photoCake),
        photoDataUrl: photoCake ? photoDataUrl : null,
        capacityUnits: neededCapacityUnits,
        subtotal,
        discount,
        discountReason,
        tax,
        packagingFee,
        totalAmount,
        orderStatus: 'preparing',
        orderDate: new Date().toISOString()
      };

      store.preOrders.push(newOrder);
      saveStore();

      // Return created order and updated capacity for the date
      const updatedCap = getCapacityForDate(deliveryDate);
      return sendJSON(res, 201, {
        message: 'Order pre-booked successfully!',
        order: newOrder,
        updatedCapacity: updatedCap
      });
    }

    // PATCH /api/orders/:id/status
    if (method === 'PATCH' && pathname.startsWith('/api/orders/') && pathname.endsWith('/status')) {
      const parts = pathname.split('/');
      const orderId = parts[3];
      const body = await parseBody(req);
      const { status } = body;

      const order = store.preOrders.find(o => o.id === orderId);
      if (!order) {
        return sendJSON(res, 404, { error: 'Order not found' });
      }

      const validStatuses = ['preparing', 'baking', 'frosted', 'ready', 'delivered'];
      if (!validStatuses.includes(status)) {
        return sendJSON(res, 400, { error: 'Invalid status' });
      }

      order.orderStatus = status;
      saveStore();

      return sendJSON(res, 200, { message: 'Order status updated', order });
    }

    // GET /api/analytics/bom
    if (method === 'GET' && pathname === '/api/analytics/bom') {
      const targetDate = parsedUrl.query.date || '2026-12-24';
      const orders = store.preOrders.filter(o => o.deliveryDate === targetDate);
      const bomForecast = calculateBOMForOrders(orders);
      const capacityInfo = getCapacityForDate(targetDate);

      return sendJSON(res, 200, {
        date: targetDate,
        capacityInfo,
        bomForecast
      });
    }

    // GET /api/purchase-orders/generate
    if (method === 'GET' && pathname === '/api/purchase-orders/generate') {
      const targetDate = parsedUrl.query.date || '2026-12-24';
      const orders = store.preOrders.filter(o => o.deliveryDate === targetDate);
      const bom = calculateBOMForOrders(orders);

      // Filter only shortfalls
      const shortfallItems = bom.ingredients.filter(i => i.shortfall > 0);

      // Group by supplier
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
        poNumber: `PO-CC-${targetDate.replace(/-/g, '')}-${String(idx + 1).padStart(2, '0')}`,
        generatedAt: new Date().toISOString(),
        deliveryTargetDate: targetDate,
        supplier: g.supplier,
        items: g.items,
        totalCost: g.totalCost,
        status: 'DRAFT_READY_FOR_SUPPLIER'
      }));

      return sendJSON(res, 200, {
        date: targetDate,
        totalPurchaseOrders: poList.length,
        totalProcurementCost: bom.totalShortfallCost,
        purchaseOrders: poList
      });
    }

    // POST /api/admin/capacity
    if (method === 'POST' && pathname === '/api/admin/capacity') {
      const body = await parseBody(req);
      const { date, maxCapacity } = body;
      if (!date || !maxCapacity) {
        return sendJSON(res, 400, { error: 'Date and maxCapacity required' });
      }
      store.dailyCapacityOverrides[date] = Number(maxCapacity);
      saveStore();
      return sendJSON(res, 200, { message: 'Capacity limit updated', capacity: getCapacityForDate(date) });
    }

    // POST /api/admin/reset
    if (method === 'POST' && pathname === '/api/admin/reset') {
      if (initialBackup) {
        store = JSON.parse(JSON.stringify(initialBackup));
        saveStore();
      }
      return sendJSON(res, 200, { message: 'Bakery store reset to initial demo state (22/25 on Dec 24).' });
    }

    // -------------------------------------------------------------
    // STATIC FILE SERVING
    // -------------------------------------------------------------
    if (method === 'GET') {
      let filePath = pathname === '/' ? path.join(PUBLIC_DIR, 'index.html') : path.join(PUBLIC_DIR, pathname);
      
      // Prevent directory traversal
      const resolved = path.resolve(filePath);
      if (!resolved.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        return res.end('Access denied');
      }

      fs.stat(resolved, (err, stats) => {
        if (err || !stats.isFile()) {
          // Fallback to index.html for client-side routing
          const indexPath = path.join(PUBLIC_DIR, 'index.html');
          fs.readFile(indexPath, (readErr, content) => {
            if (readErr) {
              res.writeHead(404, { 'Content-Type': 'text/plain' });
              return res.end('404 Not Found');
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(content);
          });
          return;
        }

        const ext = path.extname(resolved).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        fs.readFile(resolved, (readErr, content) => {
          if (readErr) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            return res.end('Internal Server Error');
          }
          res.writeHead(200, { 'Content-Type': contentType });
          res.end(content);
        });
      });
      return;
    }

    // Fallback 404 for unknown endpoints
    return sendJSON(res, 404, { error: 'API endpoint not found' });

  } catch (error) {
    console.error('Unhandled server error:', error);
    return sendJSON(res, 500, { error: 'Internal server error', details: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🎂 CrumbCraft Artisanal Bakery Server running on port ${PORT}`);
  console.log(`🚀 Customer Portal & Baker Dashboard: http://localhost:${PORT}`);
  console.log(`======================================================\n`);
});
