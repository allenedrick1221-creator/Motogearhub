// V30 Interactive Browser UI & Mobile Responsive Verification against local beta_server.js
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const BASE = 'http://127.0.0.1:3002';
const SHOTS_DIR = process.env.MGH_SHOTS || path.resolve(__dirname, '../../../.gemini/antigravity/brain/69066884-06b8-4f27-8c21-9e3b254e2baa/v30_shots');

async function waitForServer(url, ms = 10000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('beta_server.js did not start in time');
}

async function checkLayoutAndShot(page, name, width) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const els = [document.documentElement, ...document.querySelectorAll('#modal, .modal, .v30-cal-grid, .v30-prod-chart')];
    return els.filter(el => el.scrollWidth > el.clientWidth + 2).map(el => ({ id: el.id || el.className, sw: el.scrollWidth, cw: el.clientWidth }));
  });
  assert.equal(overflow.length, 0, `Horizontal overflow at ${width}px on ${name}: ${JSON.stringify(overflow)}`);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const shotPath = path.join(SHOTS_DIR, `${width}-${name}.png`);
  await page.screenshot({ animations: 'disabled', path: shotPath });
  console.log('SHOT:', shotPath);
}

async function login(browser, role, width) {
  const mobile = width < 700;
  const page = await browser.newPage({ viewport: { width, height: mobile ? 844 : 840 }, isMobile: mobile, hasTouch: mobile });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}/#/login`);
  const isCust = role === 'customer';
  await page.locator(`[data-action="portal"][data-value="${isCust ? 'customer' : 'owner'}"]`).click();
  const form = page.locator(isCust ? '#customer-login' : '#owner-login-form');
  await form.locator('[name=email]').fill(`beta.${role}@motogearhub.test`);
  await form.locator('[name=password]').fill(`Beta${{ customer: 'Cust', staff: 'Staff', admin: 'Admin' }[role]}2026!`);
  await form.locator('button.pill-btn').click();
  await page.waitForURL(`**/#/${{ customer: 'account', admin: 'owner', staff: 'admin/orders' }[role]}`);
  return { page, errors };
}

(async () => {
  const srv = spawn(process.execPath, ['beta_server.js'], { stdio: 'ignore' });
  let browser;
  try {
    await waitForServer(`${BASE}/`);
    const chromePath = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
      ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
      : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    browser = await chromium.launch({ executablePath: chromePath, headless: true });

    // 1. Desktop (1366x840) Admin, Staff, Customer
    const { page: admin, errors: adminErrs } = await login(browser, 'admin', 1366);
    await admin.locator('.v30-date-btn').waitFor();
    await admin.locator('.v30-date-btn').click();
    const optCount = await admin.locator('.v30-date-opt').count();
    assert.equal(optCount, 16, 'Date dropdown must have all 16 options');
    await checkLayoutAndShot(admin, 'overview-dropdown', 1366);

    // Open Calendar View -> verify 12 months
    await admin.locator('.v30-date-opt[data-value="calendar"]').click();
    await admin.locator('.v30-cal-modal').waitFor();
    assert.equal(await admin.locator('.v30-cal-card').count(), 12, 'Calendar must show 12 months');
    await checkLayoutAndShot(admin, 'calendar-12m', 1366);

    // Select a month & Apply
    await admin.locator('.v30-cal-head').first().click();
    await admin.locator('[data-action="v30-cal-apply"]').click();
    await admin.locator('.v30-cal-modal').waitFor({ state: 'detached' });

    // Interactive Top Products chart: Highest Sales & Lowest Sales tooltips
    await admin.goto(`${BASE}/#/owner/products-performance`);
    await admin.locator('.v30-prod-col').first().waitFor();
    await admin.locator('.v30-prod-col').first().hover();
    await admin.locator('#v30-float-tip.show').waitFor();
    const highTip = await admin.locator('#v30-float-tip').innerText();
    assert.match(highTip, /Highest Sales/);
    assert.match(highTip, /SKU/);
    assert.match(highTip, /Category/);
    assert.match(highTip, /Total Sales/);
    assert.match(highTip, /Units Sold/);
    assert.match(highTip, /Available Stock/);
    assert.match(highTip, /Period/);
    await checkLayoutAndShot(admin, 'top-products-highest', 1366);

    await admin.locator('#performance-rank-mode').selectOption('lowest');
    await admin.locator('.v30-prod-col').first().hover();
    await admin.locator('#v30-float-tip.show').waitFor();
    const lowTip = await admin.locator('#v30-float-tip').innerText();
    assert.match(lowTip, /Lowest Sales/);
    await checkLayoutAndShot(admin, 'top-products-lowest', 1366);

    // Admin Products Readiness
    await admin.goto(`${BASE}/#/admin/products`);
    await admin.locator('#products-table').waitFor();
    const tblTxt = await admin.locator('#products-table').innerText();
    assert.match(tblTxt, /Pending Review/);
    assert.match(tblTxt, /Ready to Sell/);
    await checkLayoutAndShot(admin, 'admin-products-readiness', 1366);

    // Admin Expenses & Profit
    await admin.goto(`${BASE}/#/owner/expenses`);
    await admin.locator('#v30-expense-form').waitFor();
    await checkLayoutAndShot(admin, 'owner-expenses', 1366);

    // Staff role restriction check
    const { page: staff, errors: staffErrs } = await login(browser, 'staff', 1366);
    await staff.goto(`${BASE}/#/owner/expenses`);
    await staff.waitForURL('**/#/admin/orders');
    console.log('PASS desktop Staff restriction & Admin flows');

    // 2. Mobile (390x844) responsiveness check
    const { page: mAdmin, errors: mErrs } = await login(browser, 'admin', 390);
    await mAdmin.locator('.v30-date-btn').waitFor();
    await checkLayoutAndShot(mAdmin, 'overview', 390);
    await mAdmin.locator('.v30-date-btn').click();
    await mAdmin.locator('.v30-date-opt[data-value="calendar"]').click();
    await mAdmin.locator('.v30-cal-modal').waitFor();
    await checkLayoutAndShot(mAdmin, 'calendar-12m', 390);
    await mAdmin.locator('[data-action="v30-cal-cancel"]').last().click();
    await mAdmin.goto(`${BASE}/#/owner/products-performance`);
    await mAdmin.locator('.v30-prod-col').first().waitFor();
    await mAdmin.locator('.v30-prod-col').first().tap();
    await checkLayoutAndShot(mAdmin, 'top-products-mobile', 390);

    assert.equal(adminErrs.length + staffErrs.length + mErrs.length, 0, 'Unexpected pageerrors');
    console.log('ALL V30 BROWSER & MOBILE TESTS PASSED');
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})();
