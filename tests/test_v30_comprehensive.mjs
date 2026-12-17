import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../js/v30.js';

const v = globalThis.MGH_V30;

// 1. Calendar & Asia/Manila timezone tests
assert.equal(v.isLeapYear(2024), true);
assert.equal(v.isLeapYear(2025), false);
assert.equal(v.isLeapYear(2026), false);
assert.equal(v.isLeapYear(2000), true);
assert.equal(v.isLeapYear(1900), false);
assert.equal(v.daysInMonth(2024, 2), 29);
assert.equal(v.daysInMonth(2026, 2), 28);
assert.equal(v.firstWeekdayOfMonth(2026, 12), 2); // Dec 1, 2026 is Tuesday

const now = new Date('2026-12-17T08:30:00+08:00');
const expectedOptions = ['today','yesterday','7d','30d','this_week','last_week','this_month','last_month','last_3m','last_6m','12m','year','last_year','all','custom','calendar'];
assert.deepEqual(v.DATE_RANGE_OPTIONS.map(o => o.key), expectedOptions);

assert.equal(v.resolveDateRange('today', '', '', now).dayCount, 1);
assert.equal(v.resolveDateRange('yesterday', '', '', now).startStr, '2026-12-16');
assert.equal(v.resolveDateRange('7d', '', '', now).dayCount, 7);
assert.equal(v.resolveDateRange('30d', '', '', now).dayCount, 30);
assert.equal(v.resolveDateRange('12m', '', '', now).startStr, '2026-01-01');
assert.equal(v.resolveDateRange('last_year', '', '', now).startStr, '2025-01-01');
assert.equal(v.resolveDateRange('last_year', '', '', now).endStr, '2025-12-31');

// Reversed & future custom range protection
const revCustom = v.resolveDateRange('custom', '2026-12-30', '2026-12-10', now);
assert.equal(revCustom.startStr, '2026-12-10');
assert.equal(revCustom.endStr, '2026-12-17'); // clamped to today in Asia/Manila

// Midnight boundary test (UTC+8)
const midnightStats = v.computeSalesStats({
  rawOrders: [
    { id: 1, total: 500, subtotal: 500, status: 'Delivered', payment_method: 'GCash', payment_status: 'Paid', created_at: '2026-12-16T15:59:59Z', order_items: [] }, // 23:59:59 Manila Dec 16
    { id: 2, total: 700, subtotal: 700, status: 'Delivered', payment_method: 'GCash', payment_status: 'Paid', created_at: '2026-12-16T16:00:00Z', order_items: [] }  // 00:00:00 Manila Dec 17
  ],
  rangeKey: 'today',
  now
});
assert.equal(midnightStats.totalRevenue, 700, 'Midnight boundary in Asia/Manila must separate Dec 16 23:59:59 from Dec 17 00:00:00');
assert.equal(midnightStats.totalOrders, 1);

// 2. Financial, ₱798 bug, and Net Profit tests
const mockProds = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  sku: `TST-${String(i + 1).padStart(3, '0')}`,
  name: `Test Part ${i + 1}`,
  brand: i % 2 === 0 ? 'Yamaha' : 'Honda',
  category: i < 6 ? 'Engine' : 'Brakes',
  price: (i + 1) * 100,
  stock: i === 11 ? 0 : 20,
  image: 'img.jpg',
  colors: i === 4 ? ['Black', 'Red'] : [],
  variants: [],
  catalog_warning: i === 8 ? 'Pending verification' : ''
}));

const mockOrders = [
  { id: 101, total: 569, subtotal: 520, delivery_fee: 49, status: 'Cancelled', payment_method: 'GCash (Demo)', payment_status: 'Refunded', created_at: '2026-12-13T07:16:46Z', order_items: [{ product_id: 1, product_name: 'Test Part 1', qty: 1, price: 520, cost_price_at_sale: 300 }] },
  { id: 102, total: 229, subtotal: 180, delivery_fee: 49, status: 'Cancelled', payment_method: 'GCash (Demo)', payment_status: 'Refunded', created_at: '2026-12-16T02:51:13Z', order_items: [{ product_id: 2, product_name: 'Test Part 2', qty: 1, price: 180, cost_price_at_sale: 100 }] },
  { id: 103, total: 1000, subtotal: 1000, delivery_fee: 0, status: 'Shipped', payment_method: 'Cash on Delivery', payment_status: 'Unpaid', created_at: '2026-12-16T10:00:00+08:00', order_items: [{ product_id: 3, product_name: 'Test Part 3', qty: 2, price: 500, cost_price_at_sale: 300 }] },
  { id: 104, total: 2400, subtotal: 2400, delivery_fee: 0, status: 'Delivered', payment_method: 'PayPal', payment_status: 'Paid', created_at: '2026-12-17T01:00:00+08:00', order_items: [{ product_id: 4, product_name: 'Test Part 4', qty: 3, price: 800, cost_price_at_sale: 500 }] },
  { id: 105, total: 900, subtotal: 900, delivery_fee: 0, status: 'Pending', payment_method: 'MariBank', payment_status: 'Pending', created_at: '2026-12-17T02:00:00+08:00', order_items: [{ product_id: 6, product_name: 'Test Part 6', qty: 1, price: 900, cost_price_at_sale: 500 }] },
  { id: 106, total: 400, subtotal: 400, delivery_fee: 0, status: 'Shipped', payment_method: 'GCash', payment_status: 'Rejected', created_at: '2026-12-17T03:00:00+08:00', order_items: [{ product_id: 7, product_name: 'Test Part 7', qty: 1, price: 400, cost_price_at_sale: 200 }] },
  { id: 107, total: 600, subtotal: 600, delivery_fee: 0, status: 'Pending', payment_method: 'GCash', payment_status: 'Refund Pending', created_at: '2026-12-17T04:00:00+08:00', order_items: [{ product_id: 8, product_name: 'Test Part 8', qty: 1, price: 600, cost_price_at_sale: 350 }] }
];

const fin = v.computeSalesStats({
  rawOrders: mockOrders,
  products: mockProds,
  categories: [{ name: 'Engine' }, { name: 'Brakes' }],
  operatingExpenses: [{ id: 1, category: 'Rent', description: 'Shop rent', amount: 500, expense_date: '2026-12-15' }],
  rangeKey: '7d',
  now
});

assert.equal(fin.unpaidRevenue, 1000, 'Pending COD must only include active unpaid COD');
assert.equal(fin.paidRevenue, 2400, 'Collected payments must only include verified Paid');
assert.equal(fin.totalRevenue, 3400, 'Recognized revenue = Paid + Pending COD');
assert.equal(fin.pendingPrepaidRevenue, 900);
assert.equal(fin.refundedRevenue, 798);
assert.equal(fin.refundPendingRevenue, 600);
assert.equal(fin.cogs, 2 * 300 + 3 * 500); // 2100
assert.equal(fin.grossProfit, 3400 - 2100); // 1300
assert.equal(fin.totalExpenses, 500);
assert.equal(fin.netProfit, 800);
assert.ok(Math.abs(fin.profitMargin - (800 / 3400) * 100) < 0.01);
assert.equal(fin.seriesRevs.reduce((s, x) => s + x, 0), fin.totalRevenue, 'Graph total must equal Recognized Revenue');

// Ranking checks: Highest vs Lowest (must include zero-sales products!)
assert.equal(fin.rankedProducts[0].id, 4);
assert.equal(fin.lowestProducts[0].revenue, 0);
assert.ok(fin.lowestProducts.length === 12);

// Product readiness checks
assert.equal(v.evaluateProductReadiness(mockProds[4]).status, 'Pending Review');
assert.equal(v.evaluateProductReadiness(mockProds[4]).reason, 'Missing Variant Inventory');
assert.equal(v.evaluateProductReadiness(mockProds[8]).status, 'Pending Review');
assert.equal(v.evaluateProductReadiness(mockProds[11]).status, 'Out of Stock');
assert.equal(v.evaluateProductReadiness(mockProds[0]).status, 'Ready to Sell');

// 3. Live Supabase read-only reconciliation
const env = fs.readFileSync('js/env.js', 'utf8');
const sbUrl = env.match(/SUPABASE_URL:\s*"([^"]+)"/)?.[1];
const sbKey = env.match(/SUPABASE_ANON_KEY:\s*"([^"]+)"/)?.[1];
if (sbUrl && sbKey) {
  const prodRes = await fetch(`${sbUrl}/rest/v1/products?select=*&order=id`, { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } });
  const liveProds = await prodRes.json();
  const varRes = await fetch(`${sbUrl}/rest/v1/product_variants?select=*&order=id`, { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } });
  const liveVars = await varRes.json();
  assert.equal(liveProds.length, 40);
  const eng5 = liveProds.find(p => p.sku === 'ENG-005');
  assert.equal(v.evaluateProductReadiness({ ...eng5, variants: liveVars.filter(x => x.product_id === eng5.id) }).status, 'Pending Review');
  console.log('LIVE SUPABASE READINESS AUDIT:', liveProds.filter(p => v.evaluateProductReadiness({ ...p, variants: liveVars.filter(x => x.product_id === p.id) }).status !== 'Ready to Sell').map(p => p.sku));
}

console.log('ALL V30 COMPREHENSIVE TESTS PASSED');
