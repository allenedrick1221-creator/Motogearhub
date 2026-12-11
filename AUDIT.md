# MotoGearHub System Audit

Audited codebase (`index.html`, `css/style.css`, `js/script.js`, `server.js`, `supabase_schema.sql`, `README.md`, `js/env.example.js`, `.gitignore`) and prior browser verification runs on `http://localhost:3000/#/`.

## Findings

| Problem | Where | Severity | Fix |
|---|---|---|---|
| Mobile **Filters** button does nothing and `.filter-panel` stays hidden on screens `<= 760px` | `js/script.js` (`listing`), `css/style.css` (`@media(max-width:760px)`) | High | Add `data-action="filters"` toggle handler and `.filter-panel.open` drawer styles on mobile |
| Placing an order does not decrement `products.stock` or prevent ordering out-of-stock items | `js/script.js` (`checkout-next`, `updateCart`, `detail`, `productCard`) | High | Add stock availability check and decrement `products.stock` (via Supabase RPC or authenticated order flow) |
| **Fits my bike** checkbox (`#fit-bike`), **Availability** radios (`All Items` / `In Stock`), and Home bike finder (`?fits=...`) do not filter products | `js/script.js` (`getFilteredProducts`, `bindPage`) | Medium | Wire `fits`, `#fit-bike`, and `input[name="stock"]` into `getFilteredProducts()` and `bindPage()` |
| Admin & Owner `<select>` filters (`#admin-cat-filter`, `#admin-brand-filter`, `#order-status`, customer status, inventory status, performance category) have no change handlers | `js/script.js` (`bindPage`, `adminProducts`, `adminOrdersPage`, `ownerCustomers`, `ownerInventory`, `ownerProducts`) | Medium | Wire `onchange` filtering for all Admin/Owner table `<select>` controls |
| Admin Inventory **Inventory** tab cannot switch back from **Movement History** tab | `js/script.js` (`adminInventory`, click handler) | Medium | Add `data-action="show-inventory"` and toggle `.active` class on both tabs |
| Customer `Total Purchases` column always shows `₱0` in Admin & Owner customer tables | `js/script.js` (`loadUserData`) | Medium | Aggregate real `total` per `user_id` from `adminOrders` |
| Route navigation via `hashchange` does not scroll back to the top of the page | `js/script.js` (`window.addEventListener("hashchange", ...)`) | Medium | Scroll to `(0, 0)` on `hashchange` |
| Header `a.pill-btn` (`Login`) text sits top-aligned inside button; `aria-label` on password toggle stays `"Show password"` when visible | `css/style.css` (`.pill-btn`, `.outline-btn`, `.dark-btn`), `js/script.js` (`toggle-pw`) | Medium | Add `display:inline-flex;align-items:center;justify-content:center` to pill/outline/dark link buttons and update `aria-label` on `toggle-pw` |
| Track Order (`#/track-order`) always shows hardcoded `"In transit"` instead of looking up real order status | `js/script.js` (`track-form`) | Medium | Match real order from loaded `orders`/`adminOrders` (or Supabase lookup) and show `"Order not found"` for unknown codes |
| Category item counts in header dropdown and Home cards are hardcoded (`5` / `8`) | `js/script.js` (`storefront`, `home`, `listing`) | Low | Compute counts dynamically from `products` |
| Admin Categories, Suppliers/POs, and Settings tabs use mock toasts instead of Supabase persistence | `js/script.js` (`adminCategories`, `adminSuppliers`, `adminSettings`) | Low | Back with Supabase tables if/when those modules are needed |
| `README.md` does not mention copying `js/env.example.js` to `js/env.js` | `README.md` | Low | Add `js/env.example.js` instructions to `README.md` |

## Security & Keys Check
- **No secret / `service_role` keys** in the codebase or GitHub (`js/env.js` is gitignored and only contains `SUPABASE_URL` and `SUPABASE_ANON_KEY`).
- **Row Level Security (RLS)** is enabled on all Supabase tables (`profiles`, `products`, `cart_items`, `addresses`, `wishlist_items`, `orders`, `order_items`, `installation_bookings`, `stock_movements`, `contact_messages`) plus `product-images` storage bucket.
- **Role protection**: `render()` and Supabase RLS block Guest/Customer from Admin/Owner routes and data, and `Staff` is restricted to Orders, Inventory, and Installation Bookings.

## Missing Features to Consider (Ordered by Importance)
1. **Live Order Tracking by Order Code (Public/Authenticated RPC)**: Allow customers to track any order code safely without exposing other customers' personal info.
2. **Low-Stock Email / Dashboard Alerts & Auto-Reorder Thresholds**: Highlight low-stock items on Admin/Owner dashboards with one-click restock.
3. **Email Order Receipts & Status Change Notifications**: Send automated order confirmation and shipping status emails via Supabase Edge Functions / Resend.
4. **Customer Product Reviews & Ratings**: Let verified buyers submit star ratings and written reviews stored in a `product_reviews` table.
5. **Discount / Promo Code Table in Supabase**: Move `RIDEON10` into a `promo_codes` table with expiry and percentage/fixed rules.
6. **Saved Bike Garage**: Save the customer's motorcycle brand/model/year in `profiles` for instant `"Fits my bike"` filtering.
7. **Admin CSV/PDF Invoice & Sales Report Date Filters**: Filter sales reports by date range (`Today`, `7 Days`, `30 Days`, `This Year`).
