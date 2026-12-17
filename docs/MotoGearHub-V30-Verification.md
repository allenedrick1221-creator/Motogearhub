# MotoGearHub V30 verification and release report

V30 was built from V29 commit `d6e74e2072ce814ed570edde3887b5f37a67aabc`. GitHub `main` and the Vercel production deployment reference `cbd0bf13bd94c314dddf6f8723fd2d52e44dd70a`. Business workflows were exercised with isolated fixtures. Production checks queried release metadata, catalogue records, financial aggregates, and the public website without making test transactions.

The brief was the only uploaded reference. The calendar, rounded range control, and orange charts use the existing MotoGearHub interface as the visual baseline.

## Issues and corrections

| Issue | Root cause | V30 change |
|---|---|---|
| Pending COD included unrelated orders | V29 subtracted Paid totals from all recorded order totals | Classify verified payments, pending COD, pending prepaid, and refunds independently. Recognize sales on the Manila payment verification date. |
| Graph and exports could disagree | Separate date math, order eligibility, chart buckets, and report preview logic | Use shared date, revenue, product, and bucket calculations. Render report tables and exports from identical report records. |
| Product chart misrepresented low and zero sales | Rankings were sliced before filtering, and zero values drew positive bars | Rank the filtered catalogue. Use real revenue and stock for both ranking modes. Support pointer, keyboard, and touch interaction on every bar and its label. |
| Verified profit was unavailable | Capital costs and expenses were absent from the schema | Add Admin-only costs, historical cost snapshots, and expenses. Use N/A for profit when cost coverage is incomplete. |
| Variant inventory was incomplete or vulnerable to stale edits | ENG-005 had shared stock only. Existing variant edits used separate requests for parent and variant rows | Keep unverified variants blocked. Validate and allocate counted inventory atomically. Lock edits, reject stale counts, and retain variant identity. |
| Some modules lagged | Realtime covered orders and merchant payment settings. Supplier and purchase entry was browser-local | Add catalogue, inventory movement, and booking publications with polling fallback. Store supplier and purchase records in Supabase. Receive purchase stock atomically via the existing stock movement workflow. |
| Concurrent retries could error after waiting on inventory | The legacy idempotency pre-check ran before row locking | Serialize the same customer and checkout key, and acquire product locks in a consistent order. |
| Source-only files were served from the website | Vercel previously served the repository root as the static output | Publish only the compiled static storefront assets. |

## Production financial reconciliation

The figures below were read from Supabase for the Manila all-time period on December 17, 2026. The Dashboard, Sales Report, and Export columns describe the isolated verification coverage. No production Admin sign-in was used. The legacy figures were recomputed using the V29 rules against the same snapshot.

| Metric | Dashboard | Supabase | Sales Report | Export | Status |
|---|---|---:|---|---|---|
| Recognized revenue | ₱5,500 in fixture | ₱10,115,650 | ₱5,500 in fixture | ₱5,500 in CSV and PDF | PASS |
| Collected payments | Verified paid fixture matched | ₱10,115,650 | Same fixture rules | Same report rows | PASS |
| Pending COD | ₱501 in isolated fixture and ₱0 from the two refunds | ₱197,604 | Shared fixture classification | Shared report rows | PASS |
| Pending prepaid | ₱299 in isolated fixture | ₱134,715 | Shared fixture classification | Shared report rows | PASS |
| Recorded orders | Fixture dates and eligibility tested | 1,625 | 1,625 production records queried | Production count export | NOT TESTED |
| Verified paid orders | 10 in browser fixture | 1,568 | 10 in fixture | Same period report | PASS |
| Units sold | 55 in browser tooltip | 4,849 | 55 in fixture | Same period report | PASS |
| Average order value | Paid-order denominator tested | ₱6,451.31 | Same fixture calculation | Production export | NOT TESTED |
| Historical COGS and profit | N/A with incomplete costs | 0 verified cost records at rollout | N/A with incomplete costs | Production profit export | NOT TESTED |
| Operating expenses | Admin role tested with an isolated expense | 0 production entries at rollout | Expense report available | Production expense export | NOT TESTED |
| Live Admin dashboard reconciliation | Live Admin session | Read-only database aggregate verified | Live Admin session | Live Admin session | NOT TESTED |

The V29 total recorded revenue was ₱10,459,597. Its Pending COD formula returned ₱343,947. V30 recognizes ₱10,115,650, with ₱197,604 in active unpaid COD and ₱134,715 in pending prepaid. The ₱798 from two refunded prepaid orders contributes zero to recognized revenue and Pending COD. One delivered COD order for ₱8,900 lacks verification. It remains outside recognized revenue and the active COD queue.

Product revenue uses the historical discounted merchandise subtotal. Collected delivery fees are part of order revenue. Any verified shipping cost belongs in recorded expenses. Historical costs are captured at checkout. The production cost and expense tables were empty at release, so historical profit requires verified source records. The detailed recognition rules are in [README.md](../README.md).

## Catalogue audit

Forty catalogue rows were reviewed in production. Required metadata fields and stock were present. Thirty-seven products passed the record-level readiness checks. Three products remain restricted.

- ENG-005 needs physically counted quantities for Black, White, Red, Gold, and Blue. The counts must total 138. The warehouse count was rechecked after the migrations.
- OIL-002 needs confirmation of the true package size and the corresponding selling price.
- HEL-001 needs verified sizes and documentation for its applicable safety certification.

| 1 | ENG-001 | Spark Plug CR7HSA | — | Readiness validation applied | 300 recorded | Ready to Sell |
| 2 | ENG-002 | Drive Chain 428HSB | — | Readiness validation applied | 76 recorded | Ready to Sell |
| 3 | ENG-003 | Piston Kit Standard | — | Readiness validation applied | 45 recorded | Ready to Sell |
| 4 | ENG-004 | Clutch Plate Set | — | Readiness validation applied | 60 recorded | Ready to Sell |
| 5 | ENG-005 | CNC Oil Filler Cap | Missing verified color quantities | Pending Review reason and Admin corrective action shown | 138 recorded | Pending Review |
| 6 | BRK-001 | Front Brake Pads | — | Readiness validation applied | 89 recorded | Ready to Sell |
| 7 | BRK-002 | Disc Rotor 220mm (E-Series) | — | Readiness validation applied | 40 recorded | Ready to Sell |
| 8 | BRK-003 | Rear Shock Absorber | — | Readiness validation applied | 80 recorded | Ready to Sell |
| 9 | BRK-004 | Fork Seal Kit | — | Readiness validation applied | 70 recorded | Ready to Sell |
| 10 | BRK-005 | CNC Adjustable Brake Lever | — | Readiness validation applied | 35 recorded | Ready to Sell |
| 11 | TIR-001 | Tubeless Tire 90/80-17 (Pilot Street 2) | — | Readiness validation applied | 55 recorded | Ready to Sell |
| 12 | TIR-002 | Tubeless Tire 70/90-17 (Diablo Rosso Sport) | — | Readiness validation applied | 35 recorded | Ready to Sell |
| 13 | TIR-003 | Alloy Mag Wheel 17in | — | Readiness validation applied | 120 recorded | Ready to Sell |
| 14 | TIR-004 | Inner Tube 2.75-17 | — | Readiness validation applied | 150 recorded | Ready to Sell |
| 15 | TIR-005 | CNC Valve Stem Caps, 2 pcs | — | Readiness validation applied | 60 recorded | Ready to Sell |
| 16 | ELE-001 | Battery 12V (YT6A) | — | Readiness validation applied | 65 recorded | Ready to Sell |
| 17 | ELE-002 | LED Headlight Bulb H4 | — | Readiness validation applied | 85 recorded | Ready to Sell |
| 18 | ELE-003 | LED Turn Signal Set | — | Readiness validation applied | 100 recorded | Ready to Sell |
| 19 | ELE-004 | Electric Horn 12V | — | Readiness validation applied | 90 recorded | Ready to Sell |
| 20 | ELE-005 | CNC Bar-End LED Turn Signals | — | Readiness validation applied | 125 recorded | Ready to Sell |
| 21 | OIL-001 | Engine Oil 7100 4T 10W-40, 1L | — | Readiness validation applied | 246 recorded | Ready to Sell |
| 22 | OIL-002 | Gear Oil Transmax Axle 80W-90 | Pack size and selling price need verification | Pending Review reason and Admin corrective action shown | 200 recorded | Pending Review |
| 23 | OIL-003 | Brake Fluid DOT 4 (RBF 600, 500ml) | — | Readiness validation applied | 120 recorded | Ready to Sell |
| 24 | OIL-004 | Chain Lube C2 Road 400ml | — | Readiness validation applied | 110 recorded | Ready to Sell |
| 25 | OIL-005 | CNC Magnetic Drain Plug | — | Readiness validation applied | 80 recorded | Ready to Sell |
| 26 | HEL-001 | Full-Face Helmet | Size and safety certification need verification | Pending Review reason and Admin corrective action shown | 125 recorded | Pending Review |
| 27 | HEL-002 | Riding Gloves | — | Readiness validation applied | 50 recorded | Ready to Sell |
| 28 | HEL-003 | Riding Jacket | — | Readiness validation applied | 118 recorded | Ready to Sell |
| 29 | HEL-004 | Rain Suit Set | — | Readiness validation applied | 130 recorded | Ready to Sell |
| 30 | HEL-005 | CNC Helmet Lock Hook | — | Readiness validation applied | 45 recorded | Ready to Sell |
| 31 | EXH-001 | Slip-On Muffler | — | Readiness validation applied | 65 recorded | Ready to Sell |
| 32 | EXH-002 | Air Filter Element | — | Readiness validation applied | 60 recorded | Ready to Sell |
| 33 | EXH-003 | Scooter Air Filter Element | — | Readiness validation applied | 75 recorded | Ready to Sell |
| 34 | EXH-004 | Exhaust Gasket Set | — | Readiness validation applied | 95 recorded | Ready to Sell |
| 35 | EXH-005 | CNC Exhaust Hanger Bracket | — | Readiness validation applied | 80 recorded | Ready to Sell |
| 36 | BOD-001 | Side Mirror Set (Stealth Max Style) | — | Readiness validation applied | 55 recorded | Ready to Sell |
| 37 | BOD-002 | Handle Grips | — | Readiness validation applied | 120 recorded | Ready to Sell |
| 38 | BOD-003 | Phone Holder | — | Readiness validation applied | 40 recorded | Ready to Sell |
| 39 | BOD-004 | Windshield Visor | — | Readiness validation applied | 78 recorded | Ready to Sell |
| 40 | BOD-005 | CNC Fuel Tank Cap | — | Readiness validation applied | 72 recorded | Ready to Sell |

## Calendar and product chart evidence

The browser and unit suites exercised Manila midnight, leap day, all standard presets, year navigation, date and custom range selection, Reset, Cancel, Apply, empty results, and synchronized chart and report views.

- [Calendar screenshot](v30-evidence/calendar.png)
- [Highest-sales tooltip screenshot](v30-evidence/highest-sales.png)
- [Lowest-sales tooltip screenshot](v30-evidence/lowest-sales.png)
- [Test output](v30-evidence/verification.log)

The following are isolated browser fixture records. The tests matched all visible bars to the product ranking table, and matched the filtered lowest-sales record to CSV. Ranking ties use units sold and SKU in a deterministic order.

### Highest Sales

| Rank | Product | Revenue | Units Sold | Tooltip | Report Match | Status |
|---:|---|---:|---:|---|---|---|
| 1 | CNC Adjustable Brake Lever (BRK-005) | ₱1,000 | 10 | PASS | Ranking table matched | PASS |
| 2 | Fork Seal Kit (BRK-004) | ₱900 | 9 | PASS | Ranking table matched | PASS |
| 3 | Rear Shock Absorber (BRK-003) | ₱800 | 8 | PASS | Ranking table matched | PASS |
| 4 | Disc Rotor 220mm (E-Series) (BRK-002) | ₱700 | 7 | PASS | Ranking table matched | PASS |
| 5 | Front Brake Pads (BRK-001) | ₱600 | 6 | PASS | Ranking table matched | PASS |
| 6 | CNC Oil Filler Cap (ENG-005) | ₱500 | 5 | PASS | Ranking table matched | PASS |
| 7 | Clutch Plate Set (ENG-004) | ₱400 | 4 | PASS | Ranking table matched | PASS |
| 8 | Piston Kit Standard (ENG-003) | ₱300 | 3 | PASS | Ranking table matched | PASS |

### Lowest Sales

| Rank | Product | Revenue | Units Sold | Tooltip | Report Match | Status |
|---:|---|---:|---:|---|---|---|
| 1 | Side Mirror Set (Stealth Max Style) (BOD-001) | ₱0 | 0 | PASS | Ranking table matched and CSV checked | PASS |
| 2 | Handle Grips (BOD-002) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 3 | Phone Holder (BOD-003) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 4 | Windshield Visor (BOD-004) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 5 | CNC Fuel Tank Cap (BOD-005) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 6 | Battery 12V (YT6A) (ELE-001) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 7 | LED Headlight Bulb H4 (ELE-002) | ₱0 | 0 | PASS | Ranking table matched | PASS |
| 8 | LED Turn Signal Set (ELE-003) | ₱0 | 0 | PASS | Ranking table matched | PASS |

## Synchronization verification

| Action | Admin | Staff | Customer | Database | Status |
|---|---|---|---|---|---|
| Verify or reject prepaid proof | Payment audit and authorized records | Approve or reject | Rejection, resubmission and confirmation visible | V27 and V29 isolated tests | PASS |
| Receive purchase order | Received once and status updated | Stock updates without refresh | Product stock updates without refresh | Variant and parent stock plus one movement | PASS |
| Create and confirm future booking | Booking list available | Confirmed in browser | Account changed to Confirmed without refresh | Isolated booking persisted | PASS |
| Refund and paid cancellation | Authorized status and reason | Refund and fulfillment guard | Refund status visible | Audit history and existing restock safeguards tested | PASS |
| Shared sales metrics | Revenue ₱5,500 in fixture | Revenue ₱5,500 in fixture | Account restricted to own records | Shared eligibility and date rules | PASS |
| Historical cost access | Authorized | Denied | Denied | RLS and immutable cost snapshots | PASS |
| Supabase Realtime publication | Subscriptions configured | Subscriptions configured | Own-record policies retained | Six published tables confirmed | PASS |
| Hosted Realtime delivery after a production write | Read-only production smoke | Read-only production smoke | Read-only production smoke | Isolation tests covered polling fallback | NOT TESTED |

## Test evidence

| Test | Evidence | Status |
|---|---|---|
| Syntax and production build | Node syntax checks, npm build, static output checks, Vercel Preview and Production builds | PASS |
| Calendar ranges, timezone, leap day, and midnight boundaries | `tests/test_v30_sales.cjs` and `tests/test_v30_browser.cjs` | PASS |
| Desktop, tablet, and mobile | Chromium at 1366, 768, and 390 pixels. Calendar and tooltip overflow checks. V29 browser regressions on desktop and mobile. | PASS |
| Product ranks and tooltip behavior | Twelve transaction fixtures, all eight bars per mode, deterministic zero-revenue ties, search, category, keyboard, and mobile tap | PASS |
| Financial math, catalog authorization, and rollback | PGlite V30 suite. Historical snapshot tested across a later price update. | PASS |
| Concurrent checkout and rollback | Fresh PostgreSQL 17. Duplicate checkout returned the same order, last-unit requests produced one sale, and rollback preserved the order. | PASS |
| Payment methods and proof workflows | V27 database and HTTP regressions for COD, GCash, PayPal, and MariBank. V29 browser approval and rejection, resubmission, shipping guard, refund, and paid-cancellation tests. | PASS |
| ENG-005 variant selection and readiness | Isolated color count fixture. White selected the expected price, image, and stock. SQL rejected zeroed allocation, stale inventory, and duplicate SKU. | PASS |
| Receipt and tracking | Isolated COD receipt totals, PDF download, print action, and QR decoded to tracking | PASS |
| Notifications and live fallback | Browser roles refreshed inventory and booking status without a manual reload | PASS |
| V21 through V26 standalone suites | No standalone V21–V26 suites were present in the checkout. Their exercised paths remain covered by the available regressions. | NOT TESTED |
| Full month, full year, individual day, and cross-year custom range | Selected and applied in Chromium. The calendar handled February 29 and the December–January boundary. | PASS |
| Multi-year exports from the live production dataset | Production Admin report exports were outside the read-only public smoke | NOT TESTED |

## Changes and migrations

- `js/sales.js` and `js/sales-ui.js` implement date periods, sales aggregation, reporting buckets, the interactive calendar, and chart tooltips. `js/script.js` connects them to existing surfaces. `index.html` and `css/style.css` load and style the new controls.
- `js/finance.js` and `js/purchasing.js` provide Admin finance, supplier, and purchasing workflows. `beta_server.js` exposes equivalent isolated demonstration flows.
- `build.js`, `package.json`, `vercel.json`, and `.gitignore` control the public static build. `README.md` documents accounting rules and local verification.
- `tests/test_v30_sales.cjs`, `tests/test_v30_browser.cjs`, `tests/test_v30_sync_browser.cjs`, `tests/test_v30_database.mjs`, and `tests/test_v30_postgres.mjs` contain verification. The V29 browser runner accepts an isolated test URL override.

| Supabase migration | Applied version | Database change | Status |
|---|---|---|---|
| `v30_financial_reporting` | `20261216235636` | Admin costs, protected order line snapshots and operating expenses | PASS |
| `v30_catalogue_sync` | `20261216235642` | Active state, variant checks, atomic Admin edits, and Realtime publications | PASS |
| `v30_purchasing` | `20261216235646` | Supabase suppliers, purchase orders, and idempotent inventory receiving | PASS |
| `v30_checkout_serialization` | `20261216235650` | Advisory lock for checkout retries and deterministic product lock order | PASS |

Matching `supabase_rollback_v30_*.sql` files are included. The prior Vercel deployment is `dpl_AKhjyppcmBpJwdyPgKaTem76UAsB`. The rollback path restores application behavior and retains business records. The post-migration verification still counted 1,625 order records and 40 catalogue rows.

## Deployment

| Service | Version | Verification | Status |
|---|---|---|---|
| GitHub | `main` at `cbd0bf13bd94c314dddf6f8723fd2d52e44dd70a` | Verified remote ref and commit | PASS |
| Supabase | `uqgkvtstntvonjhdokoe`, four V30 migrations | Migration ledger, triggers, publication, sensitive role grants, and baseline record counts | PASS |
| Vercel Preview | `dpl_9TaxQS7JrXacw5YEqPgwrfPK4LJb` | READY for the verified V30 commit | PASS |
| Vercel Production | `dpl_9Sg91aCxfKRdtr23pFQQxCWqNLqy` | READY, alias assigned to the production domain, and public assets matched to the release commit | PASS |
| Production public smoke | V30 | Public catalogue loaded, ENG-005 remained restricted, a ready product was purchasable at the UI gate, and the Owner portal required authentication. Repository-only routes returned HTTP 404. | PASS |

[GitHub release commit](https://github.com/allenedrick1221-creator/Motogearhub/commit/cbd0bf13bd94c314dddf6f8723fd2d52e44dd70a) · [Vercel production deployment](https://vercel.com/allenedrick09242006-4476s-projects/motogearhub/9Sg91aCxfKRdtr23pFQQxCWqNLqy) · [Live production website](https://motogearhub.vercel.app/)

## Open verification and owner inputs

The three catalogue records above still require owner input. Historical financial reports require verified product costs and expense records. The configured wallet instructions continue to identify demonstration transfers as simulated. No real transfer was attempted. Browser-local purchase drafts from V29 remain in their original browsers and were excluded from verified purchase and receiving records. No supplier details or cost values were invented.

The project security advisor reported two pre-existing security-definer views for PrintHub before rollout. They are outside the MotoGearHub changes. [Supabase advisor documentation](https://supabase.com/docs/guides/database/database-linter?lint=0010_security_definer_view)

