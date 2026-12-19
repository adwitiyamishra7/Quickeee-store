# VERGE — Premium Sneaker E-commerce Store

A complete, responsive frontend shopping application built for the **Quickeee Software Development Intern** engineering assignment using **Vanilla JavaScript (ES Modules), semantic HTML, and CSS** with **Vite**.

No React, UI libraries, or backend services are used — all pricing rules, coupon validations, mock checkout flows, and state persistence run cleanly in the browser.

---

## Quick Start

```bash
npm install
npm run dev      # Starts Vite dev server
npm run build    # Produces optimized production build in dist/
npm run preview  # Serves the production build locally
```

---

## Features & Screens

### 1. Product Listing (`#/`)
- **13 curated products** (12 sneakers across Running, Lifestyle, Minimal, Basketball, Trail, and Skate, plus 1 under-₹999 footwear care kit so the ₹999 free-delivery rule is naturally testable).
- Cohesive studio product photography served locally from `public/images/products/`.
- Product brand, name, colorway, selling price, original MRP, and calculated discount percentage.
- **Search** (brand, name, category, colorway — debounced), **Category chips**, **Price range filter**, and **Sort** (Featured, Price Low→High, Price High→Low, Highest Discount).
- Inline **size variant selector** per card + accessible **Quick View modal** with material specs and size selection.
- Brief initial **loading skeleton state**, **empty search/filter state** with Reset Filters, and live cart badge animation in the header.

### 2. Shopping Bag (`#/bag`)
- Thumbnail, brand, name, colorway, selected size, unit price, line total, and quantity.
- Quantity stepper (`−` / `+`), **inline variant/size changer** (merges quantities cleanly if switching to a size already in the bag), and Remove item button.
- **Free delivery progress bar**: free delivery strictly **above ₹999** (`subtotal > 999`); **₹49** delivery charge otherwise, displaying the exact shortfall needed.
- Complete synchronized **price breakdown**:
  1. Total MRP
  2. Product discount
  3. Coupon discount
  4. Delivery fee
  5. Final payable amount
- Direct link to Coupons screen + empty bag state with Continue Shopping.

### 3. Coupons (`#/coupons`)
- **7 coupons** covering flat discounts, percentage discounts with **maximum discount caps**, tiered minimum orders, and **1 expired coupon** (`MONSOON500`).
- Separate **Available** and **Unavailable** sections showing exact unavailability reasons (amount shortfall or expiry date).
- **Manual coupon entry** with trimming, case-insensitivity, and full validation (empty, unknown, expired, below min order, already applied).
- Strictly **one coupon applied at a time** (applying a new code replaces the previous one) and automatic redirect back to Shopping Bag with updated totals.

| Code | Type | Benefit | Min Order | Status |
|------|------|---------|-----------|--------|
| `WELCOME150` | Flat | ₹150 off | ₹500 | Active |
| `VERGE10` | Percent | 10% off (max ₹600) | ₹999 | Active |
| `STRIDE250` | Flat | ₹250 off | ₹1,999 | Active |
| `DROP20` | Percent | 20% off (max ₹1,200) | ₹4,500 | Active |
| `ARCHIVE750` | Flat | ₹750 off | ₹7,999 | Active |
| `COLLECTOR15` | Percent | 15% off (max ₹1,500) | ₹10,000 | Active |
| `MONSOON500` | Flat | ₹500 off | ₹2,000 | Expired (30 Sep 2026) |

### 4. Checkout & Payment (`#/checkout`)
- Pre-populated **mock saved address** with full support to **select, edit, or add new addresses** (validated Indian phone, PIN code, state, required fields).
- Order summary sidebar with item previews and live price breakdown.
- **4 Payment Methods (Mocked)**:
  1. **UPI** — Google Pay, PhonePe, Paytm quick picks + UPI ID validation (`name@bank`).
  2. **Credit / Debit Card** — Grouped number (`XXXX XXXX XXXX XXXX`), expiry (`MM / YY` non-expired check), CVV, cardholder name, **Visa / Mastercard / RuPay auto-detection**, and Luhn validation.
  3. **Net Banking** — 6 popular bank quick picks + dropdown of 16 Indian banks.
  4. **Cash on Delivery (COD)** — Strictly enabled only for **final payable amounts below ₹5,000**; disabled with clear explanation otherwise.
- Pay button displays the exact payable amount and stays disabled until address + payment details are valid.
- Simulated gateway **processing state** with strict double-submission prevention.
- **Mock Failure Flow**: Use UPI ID `fail@upi` to simulate a declined transaction with Retry & Switch Payment Method actions.

**Sample Test Cards (in-memory only — never stored or logged):**
- Visa: `4111 1111 1111 1111`
- Mastercard: `5555 5555 5555 4444`
- RuPay: `6070 0000 0000 0002`

### 5. Payment Success (`#/success`)
- Animated SVG checkmark confirmation.
- Unique mock order ID (`VRG-YYYYMMDD-XXXXXX`) with copy-to-clipboard button.
- Amount paid, masked payment method summary, current order date/time (`en-IN`), items summary, delivery address, and estimated delivery window (3–5 business days).
- **Continue Shopping** clears the bag and applied coupon and returns to the product listing.

---

## Architecture & Folder Structure

```
src/
  data/
    products.js         # 13 curated catalog items, categories, price filters
    coupons.js          # 7 coupons (flat, capped %, expired)
    banks.js            # Popular & full bank lists, Indian states, mock address
  state/
    store.js            # Lightweight pub/sub store synced with localStorage
  utils/
    pricing.js          # Pure currency, discount, delivery, coupon & summary math
    storage.js          # Safe localStorage / sessionStorage helpers
    validation.js       # Address, UPI, card Luhn/network/expiry/CVV validators
    dom.js              # Escaping, debounce, toast manager, dates, SVG icons
  components/
    navbar.js           # Sticky header, checkout stepper, animated live bag badge
    footer.js           # Persistent footer across all screens
    product-card.js     # Catalog card + skeleton loader
    cart-item.js        # Bag line item with size switcher & qty stepper
    price-summary.js    # Shared breakdown panel (Bag, Checkout, Success)
    quick-view.js       # Accessible product inspection modal
  screens/
    listing.js          # Screen 1: Editorial hero, filters, search, sort, grid
    bag.js              # Screen 2: Bag, free delivery bar, breakdown
    coupons.js          # Screen 3: Manual entry, available & unavailable lists
    checkout.js         # Screen 4: Address book, payment methods, failure flow
    success.js          # Screen 5: Receipt, animation, Continue Shopping
  styles/
    base.css            # Design tokens, typography, reset, focus visibility
    layout.css          # Shell, header, hero, grids, split layouts, footer
    components.css      # Buttons, cards, pills, forms, modal, toasts, animations
    responsive.css      # Fluid breakpoints from 360px mobile to 1440px+ desktop
  main.js               # Hash router and app bootstrap
```

---

## Key Engineering Decisions & Trade-offs

1. **Hash-based Routing (`#/`, `#/bag`, `#/coupons`, `#/checkout`, `#/success`)**: Works out-of-the-box on static hosts (Netlify, Vercel, GitHub Pages, `vite preview`) without needing server rewrite rules.
2. **Hydrating Cart from Product Catalog**: `localStorage` stores only `{ productId, size, quantity }`. Prices and MRP are hydrated dynamically from `products.js` via `calculateBagSummary()` so persisted carts never drift into stale or tampered prices.
3. **Rule Boundaries**:
   - Free delivery triggers strictly **above ₹999** (`subtotal > 999`); ₹999 or less incurs ₹49.
   - Coupon minimum order and free delivery are evaluated on **subtotal after product discount, before coupon discount** (standard Indian e-commerce convention).
   - COD eligibility (`finalTotal < 5000`) is evaluated on the **final payable amount**, so applying a coupon that drops a ₹5,200 cart below ₹5,000 unlocks COD immediately.
4. **Automatic Coupon Reconciliation**: Decreasing quantity or removing an item in the bag re-validates any applied coupon and removes it gracefully with a toast notification if the bag falls below the minimum order.
5. **Payment Safety**: Card inputs live strictly in ephemeral closure variables inside `checkout.js`. They are wiped immediately after mock order creation and are never written to `localStorage`, `sessionStorage`, or `console.log`. Only the card network name and last 4 digits appear in the order receipt.
6. **Under-₹999 Essential Included**: In addition to 12 full sneakers, 1 authentic footwear care kit (`Essential Care Kit` at ₹699) ensures evaluators can directly test the ₹49 delivery fee, free-delivery shortfall meter, and coupon eligibility transitions without artificial hacks.
7. **Receipt Refresh Safety**: The completed order snapshot is kept temporarily in `sessionStorage` so refreshing `#/success` preserves the confirmation receipt. Clicking **Continue Shopping** (or navigating away from Success) clears the bag, applied coupon, and order snapshot cleanly.

---

Made with ♥ by Adwitiya Mishra.
