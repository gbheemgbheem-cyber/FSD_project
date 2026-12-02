# 🎂 CrumbCraft: Artisanal Bakery Pre-Order & Festival Demand Planning

> **CakeCraft Festival Hack — Hackathon Project**  
> *A production-grade bakery pre-order e-commerce and festival demand planning web application solving holiday rush production chaos, stock-outs, and customer disappointment.*

---

## 🌟 Problem Context & The Challenge
Artisanal bakeries and cake shops experience overwhelming order surges during major festival seasons (**Diwali, Christmas, New Year, Valentine's Day**). Bakers face:
1. **Production Chaos & Burnt-Out Staff**: Turning away high-margin custom cakes due to lack of advance capacity planning.
2. **Perishable Waste & Stock-outs**: Running out of critical raw ingredients (whipping cream, couverture cocoa, specialty fruit purees, luxury packaging boxes).
3. **Customer Disappointment**: Last-minute cancellation of holiday centerpiece cakes.

### The Objective
Build a bakery pre-order e-commerce and festival demand planning web application that allows customers to customize and pre-order artisanal cakes with live price estimates, while providing bakers with a daily capacity planner and ingredient demand forecasting dashboard.

---

## 🚀 Core Features (Must-Have)

| Feature | Description | Implementation Highlight |
| :--- | :--- | :--- |
| **Interactive Cake Customizer** | Weight (0.5kg to 5.0kg), 10 artisanal flavors, 4 silhouettes, 5 frostings, color palettes, custom inscription piping, dietary switch, edible photo uploader, and luxury add-ons. | Multi-tier staging (≥2.0kg) and reactive state bindings. |
| **Live Dynamic Price Calculator** | Real-time computation using integer currency math: `BasePricePerKg * Weight * Multiplier + FrostingFee + ShapeFee + Addons`. | No floating-point rounding errors; instant transparent itemized breakdown. |
| **Festival Pre-Order Calendar** | Interactive calendar with visual festive highlights (Diwali, Christmas Eve/Day, NYE, Valentine's). | Live capacity progress bar and urgency indicator on every date cell. |
| **Bakery Capacity Planner** | Hard cap on daily pre-orders (default 25 cakes per day) to prevent overbooking and protect handcrafted quality. | Automatic 100% cap detection, disabling overbooking, and baker override controls. |
| **Bill-of-Materials (BOM) Forecaster** | Linear BOM explosion formula: `TotalIngredient = sum(CakeWeight * IngredientRatioPerKg) + Addons`. | Real-time stock vs requirement vs shortfall analysis with category filters. |
| **Digital Receipt & QR Voucher** | Itemized digital order confirmation with delivery slot, specs, allergen tags, and dynamic SVG QR code for contact-free pickup. | Clean `@media print` stylesheet for 1-page paper/PDF invoice generation. |

---

## ✨ Stretch Features (Implemented)

1. **2.5D / 3D Interactive Layer Cake Visualizer**:
   - Generates dynamic SVG geometry in real time.
   - Adjusts cake tiers (1-tier, 2-tier, 3-tier), shapes (Round, Heart, Square, Tiered), frosting tone, cascading chocolate drips, piped cursive inscription, and luxury toppings (Macarons, Gold Foil, Berries, Toppers, Sparklers).
2. **Edible Photo Cake Uploader**:
   - File uploader allowing customers to attach memories.
   - Instant client-side sugar sheet circular preview on top of the cake canvas.
3. **Early-Bird Festival Discount Engine**:
   - Analyzes date delta between order date and delivery date.
   - Automatically unlocks **15% Early-Bird Savings** for orders placed ≥ 7 days in advance.
   - Promo coupon engine supporting `FESTIVE10` (10% off) and `DIWALI20` (20% off).
4. **Automated Supplier Purchase Order (PO) Generator**:
   - Identifies raw materials where `Forecasted Demand > In-Stock Inventory`.
   - Auto-groups shortfalls by wholesale suppliers (*Amul Dairy Gold Wholesale*, *Puratos Callebaut Distr.*, *Kavita Packaging Co.*).
   - Generates formal Purchase Orders with PO Numbers, required delivery timestamps, unit rates, and total procurement estimates.

---

## 🎯 Verified Hackathon Demo Scenario

The application is pre-seeded with 12 orders totaling **22 / 25 capacity units on December 24 (Christmas Eve)**.

### Step-by-Step Demo Flow:
1. **Click the Top Banner**: Click `[ 🚀 Run 1-Click Demo Walkthrough ]` or manually customize:
   - **Weight**: `2.5 kg` (2-Tier celebration profile)
   - **Flavor**: `Black Forest Signature` (Multiplier 1.1x, Base ₹600/kg)
   - **Message**: `"Happy Birthday Rahul"`
   - **Date**: `December 24, 2026` (Christmas Eve Gala)
2. **Observe Price Calculator**:
   - Displays exact **₹1,650** (`2.5kg × ₹660/kg = ₹1,650`).
3. **Confirm the Pre-Order**:
   - Order `#CC-261224-xxx` is confirmed with an itemized digital receipt & QR code.
4. **Switch to Baker's Demand & Capacity Ops Dashboard**:
   - **Capacity Jump**: December 24 capacity jumps from **22/25 to 24/25 cakes** (96% booked, only 1 slot remaining!).
   - **Bulk Cream Surge**: Whipping cream requirement jumps from **5,475g to 6,225g** — an exact **+750 grams increase** (`2.5kg × 300g/kg BOM ratio`)!
   - **Procurement PO**: Click *"Generate Supplier Purchase Orders"* to see the supplier PO for any shortfall ingredients.

---

## 🏗️ Architecture & Tech Stack

```
crumbcraft-bakery/
├── data/
│   └── bakery_store.json      # Persistent catalog, 10 BOM recipes, pantry inventory, 15 seed orders
├── public/
│   ├── index.html            # Single-page application (Customer Portal + Baker Ops)
│   ├── css/
│   │   └── styles.css        # Artisanal responsive design system, variables, animations, print layout
│   └── js/
│       ├── visualizer.js     # Dynamic SVG cake renderer with tiers, drip, script & toppings
│       ├── customizer.js     # Price engine, state manager, presets, photo uploader
│       ├── calendar.js       # Month grid, festival highlights, capacity indicator & checks
│       ├── dashboard.js      # Baker ops, BOM explosion calculator, supplier PO generator
│       ├── receipt.js        # Itemized invoice & SVG QR code generator
│       └── app.js            # Dual-mode controller (REST API sync + local fallback)
├── server.js                 # Standalone Node.js REST API server (zero external dependencies)
├── package.json
└── README.md
```

### Key Technical Advantages:
- **Zero-Dependency Node.js Server**: Built with `node:http`, `node:fs`, `node:path`. Instant startup, no npm install risks or external network blockers.
- **Dual-Mode Autonomous Architecture**:
  - When running via `npm start` (`http://localhost:3000`), connects to the Express/HTTP REST API.
  - When opened directly in a browser (`file:///.../index.html`), automatically activates the client-side reactive engine with identical BOM math and state persistence!

---

## 💻 Running the Application

### Option 1: Node.js Server (Recommended)
```bash
# In the project directory:
node server.js
```
Then open your browser at:
👉 **`http://localhost:3000`**

### Option 2: Direct Browser Launch
Open `public/index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari).

---

## 📡 REST API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/catalog` | `GET` | Returns flavors, frostings, shapes, weights, colors, addons, festival dates. |
| `/api/capacity?month=2026-12` | `GET` | Returns daily booked units, capacity limits, slots left, and status. |
| `/api/capacity/:date` | `GET` | Returns detailed capacity and order list for a specific date. |
| `/api/orders` | `GET` | Lists all festival pre-orders (filterable by date & status). |
| `/api/orders` | `POST` | Validates capacity, calculates price server-side, books order, and updates capacity. |
| `/api/orders/:id/status` | `PATCH` | Updates order stage (`preparing`, `baking`, `frosted`, `ready`, `delivered`). |
| `/api/analytics/bom?date=YYYY-MM-DD` | `GET` | Bill-of-Materials explosion comparing demand vs pantry inventory. |
| `/api/purchase-orders/generate?date=...` | `GET` | Auto-groups ingredient shortfalls into supplier Purchase Orders. |
| `/api/admin/capacity` | `POST` | Updates baker daily threshold or emergency overrides. |
| `/api/admin/reset` | `POST` | Resets store back to initial hackathon demo state (22/25 on Dec 24). |

---

## 🏆 Hackathon Evaluation Checklist
- [x] Interactive Cake Customizer with 0.5kg to 5kg weight, 10 rich flavors, shapes, frostings, and custom messages.
- [x] Live Dynamic Price Calculator with integer paise precision and itemized breakdown.
- [x] Festival Pre-Order Calendar with daily capacity indicators and urgency alerts.
- [x] Bakery Production Capacity Planner enforcing daily thresholds (max 25 cakes).
- [x] Bill-of-Materials (BOM) Ingredient Forecaster with linear explosion formula.
- [x] Digital Order Receipt with itemized specs, delivery slot, and dynamic QR code.
- [x] 2.5D/3D Layer Cake Visualizer updating colors, tiers, and inscriptions in real time.
- [x] Edible Photo Cake uploader with sugar sheet overlay preview.
- [x] Early-Bird Festival Discount Engine (15% savings + coupons).
- [x] Automated Supplier Purchase Order Generator with PDF/Print export.
- [x] Verified Demo Scenario: 2.5kg Black Forest on Dec 24 displays ₹1,650, capacity jumps 22/25 to 24/25, Whipping Cream increases by 750g.
