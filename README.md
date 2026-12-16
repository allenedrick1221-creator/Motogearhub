# MotoGearHub

Plain HTML, CSS, and JavaScript e-commerce storefront, admin dashboard, and owner portal connected to Supabase.

## Run on Localhost

1. Make sure [Node.js](https://nodejs.org/) is installed.
2. Open a terminal in this folder (`MotoGearHub-Vanilla`) and run:

```bash
node server.js
```

3. Open your browser to:

```
http://localhost:3000
```

## Environment Configuration

Copy `js/env.example.js` to `js/env.js` (gitignored) and fill in your Supabase keys, or set Vercel environment variables:
- `SUPABASE_URL` — Your Supabase Project URL
- `SUPABASE_ANON_KEY` — Your Supabase Publishable (`anon`) Key

Never commit the Supabase `service_role` or secret key.

## V30 reporting rules

- Reporting days use Asia/Manila. Recent-day presets include today, weeks start on Monday, and collection dates use the payment verification timestamp.
- Recognized revenue and collected payments include verified Paid orders that are not cancelled. Payment states Rejected, Cancelled, Refund Pending, and Refunded contribute no recognized revenue. Reports apply the current transaction state.
- Recorded orders and outstanding balances are grouped by order creation date. Pending COD includes Unpaid COD orders awaiting fulfillment or delivery. Pending prepaid includes active unpaid or pending non-COD payments. A delivered order with no verification remains a data reconciliation item.
- The order total includes collected delivery fees. Product revenue uses the historical discounted merchandise subtotal, allocated to order lines by recorded price and quantity in centavos. Variants roll up to the parent SKU. Shipping income is excluded from product revenue.
- Verified product costs are captured when an order line is created. The Admin enters operating expenses, including any verified shipping costs, by expense date. Historical orders with missing cost snapshots show N/A for COGS and profit. Profit margin is also N/A when recognized revenue is zero.
- The displayed refund report groups orders by creation date and shows their current refund status. Payment audit history retains individual refund transitions.

## V30 local verification

Start a fresh isolated browser-test server with `node beta_server.js 3002`. Use
`MGH_TEST_URL` to target another isolated beta port. The browser checks require
Playwright and Chromium. The sync test also uses jsQR and pngjs for receipt
scanning. Local SQL checks use PGlite, and the concurrent checkout check starts
an ephemeral PostgreSQL 17 container on the local Docker socket. None of these
tests requires production credentials.
