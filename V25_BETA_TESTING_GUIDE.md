# MotoGearHub V25 — Controlled Beta Testing Guide

> **IMPORTANT**: This Beta Environment is **100% isolated** from production (`motogearhub.vercel.app`) and the live Supabase database. All payments (`GCash`, `PayPal`, `MariBank`, `Cash on Delivery`) are **Demonstration Only** — no real charges or production changes occur.

---

## 1. Launching & Accessing the Beta Environment
1. Start the isolated beta server from the project folder:
   ```powershell
   node beta_server.js
   ```
2. Open **http://127.0.0.1:3002/** in your desktop browser.
3. For **mobile testing & QR code scanning** on the same Wi-Fi network, replace `127.0.0.1` with your computer's local IP address (e.g., `http://192.168.x.x:3002/`).

---

## 2. Isolated Beta Test Accounts

| Role | Login Portal | Email | Password |
|---|---|---|---|
| **Customer** | `#/login` -> **Continue as Customer** | `beta.customer@motogearhub.test` | `BetaCust2026!` |
| **Staff** | `#/login` -> **Owner Access** | `beta.staff@motogearhub.test` | `BetaStaff2026!` |
| **Admin** | `#/login` -> **Owner Access** | `beta.admin@motogearhub.test` | `BetaAdmin2026!` |

---

## 3. Realistic Testing Scenarios & User Instructions

### Scenario 1: Catalog Browsing, Fitment Filters & Guarded Products (Guest / Customer)
1. Open `#/` and `#/products`.
2. Use **Fits my bike (verified)**:
   - Select `Honda` -> `Click 160` (verify `0 products found`, no brand-wide guessing).
   - Select `Honda` -> `TMX 125` (verify `2 products found`: `Inner Tube 2.75-17`, `LED Headlight Bulb H4`).
   - Clear filters.
3. Open `#/products/22` (`OIL-002`) and `#/products/26` (`HEL-001`): verify purchase buttons are disabled with `Pending Verification`.
4. Open `#/products/5` (`ENG-005` CNC Oil Filler Cap): click all 5 colorways (`Black`, `White`, `Red`, `Gold`, `Blue`) and verify the main image and thumbnail match each color.

### Scenario 2: Customer Cart, Demo Payment Checkout & Digital Receipt
1. Sign in as **Customer** (`beta.customer@motogearhub.test`).
2. Add `ENG-005 (Red)` (`5 available`) and `ENG-001` (`300 available`) to cart.
3. Open `#/cart`, apply promo code `RIDEON10` (10% discount), and click **Proceed to Checkout**.
4. Complete Step 1 (**Delivery**), inspect Step 2 (**Payment** — test `GCash (Demo only)` or `Cash on Delivery`; verify no credit card input fields exist), and click **Place Order** on Step 3 (**Review**).
5. On `#/checkout/confirmation?order=MGH-...`, verify:
   - Order number, date, customer name, **shipping address**, itemized products (`Variant: Red`), subtotal, discount, VAT (12% included), shipping fee, total, payment status (`Unpaid` or `Pending Verification`), and QR code.
6. Reopen `#/products/5` (`Red`) and confirm stock decreased from `5` to `4`.

### Scenario 3: Manual PDF Download, Receipt Printing & QR Scanning
1. On the Digital Receipt (`#/checkout/confirmation?order=MGH-...`):
   - Click **Download PDF** and verify the saved/printed PDF output is readable and unclipped.
   - Click **Print Receipt** and inspect the print preview: verify the receipt is horizontally centered on A4 without website navigation bars or extra blank pages.
2. Scan the receipt **QR Code** using a smartphone camera (or copy the QR link `#/track-order?order=MGH-...`):
   - Verify it opens the order tracking page.
   - Open the same tracking link in an Incognito/logged-out browser and confirm **no customer name or shipping address PII** is exposed publicly.

### Scenario 4: Mobile Usability (`390×844` or Smartphone)
1. Resize browser to mobile (`390×844`) or open the beta URL on a phone.
2. Verify the hamburger menu opens/closes, product cards stack without horizontal scrolling, and cart/checkout/receipt buttons are easy to tap.

### Scenario 5: Staff Order Management, Cancellation Restocking & Low-Stock Alerts
1. Logout, then sign in via **Owner Access** as **Staff** (`beta.staff@motogearhub.test`).
2. Try opening `#/owner` directly (verify access is denied and redirected to `#/admin/orders`).
3. Open `#/admin/orders`, click **View** on your test order, change **Order Status** to `Cancelled`, and save.
4. Open `#/admin/inventory` and verify:
   - `ENG-005` restocked back to `40` total units (`Red` back to `5`).
   - **Movement History** shows `RESTOCK-MGH-...` (`Stock In`).
   - **Low-Stock Alerts (< 35 units)** lists low-stock items accurately.

### Scenario 6: Admin Product Management, Stock Adjustments & Reports
1. Logout, then sign in via **Owner Access** as **Admin** (`beta.admin@motogearhub.test`).
2. Open `#/owner` (verify KPIs, sales chart, and top-selling products reflect your beta orders).
3. Open `#/admin/products`, edit `ENG-001` and save.
4. Open `#/admin/inventory`, click **+ Record Movement**:
   - Try `Stock Out` with quantity `999` (verify negative stock is rejected).
   - Record `Stock In` `+5` on `ENG-001` (verify `300 -> 305`).
5. Open `#/owner/reports` and test **Export PDF** and **Export Excel (CSV)**.
6. Open `#/installation`, book a slot, and verify a second booking for the same date & time slot is blocked.

---

## 4. Human Tester Checklist (Leave Blank Until Executed by Human Testers)

| # | Test Case | Tester Role | Result (`PASS` / `FAIL` / `BLOCKED`) | Notes / Bug ID |
|---|---|---|---|---|
| 1 | Landing page & mobile menu/layout (`390×844`) | Guest | | |
| 2 | `Fits my bike` verified filter & `ENG-005` 5 colorways | Guest | | |
| 3 | Blocked purchases on `OIL-002` & `HEL-001` | Guest | | |
| 4 | Customer login, `RIDEON10` cart, demo checkout | Customer | | |
| 5 | Digital receipt accuracy (items, VAT, address, status) | Customer | | |
| 6 | Manual **Download PDF** & **Print Receipt** (A4 layout) | Customer | | |
| 7 | **QR Code Scan** & unauthenticated tracking PII check | Customer | | |
| 8 | Staff role guard (`#/owner` blocked) & cancel restock | Staff | | |
| 9 | Low-stock alerts & negative stock prevention (`Stock Out`) | Staff / Admin | | |
| 10 | Admin product edit, reports (`CSV`/`PDF`), installation conflict | Admin | | |
