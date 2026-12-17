const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
const {day}=require("../js/sales.js");

const base=process.env.MGH_TEST_URL||"http://127.0.0.1:3002";
const evidence=process.env.MGH_SHOTS;
const now=new Date().toISOString();
const date=day(now);
const orders=Array.from({length:12},(_,i)=>({
  id:i+1,order_code:`FIXTURE-${i+1}`,customer_name:"Test customer",status:"Delivered",
  payment_status:i<10?"Paid":"Refunded",payment_verified_at:now,created_at:now,payment_method:"GCash",
  total:(i+1)*100,subtotal:(i+1)*100,order_items:[{id:i+1,product_id:i+1,qty:i+1,price:100}]
}));

async function login(browser,role,width){
  const page=await browser.newPage({viewport:{width,height:width<600?844:1000},hasTouch:width<600,
    isMobile:width<600,acceptDownloads:true});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://cdn.jsdelivr.net/**",route=>process.env.MGH_CDN?
    route.fulfill({path:path.join(process.env.MGH_CDN,route.request().url().includes("supabase")?"supabase.js":"qr.js"),contentType:"application/javascript"}):
    route.continue());
  await page.route("**/rest/v1/orders?*",route=>route.fulfill({json:orders}));
  await page.route(/\/rest\/v1\/(verified_product_costs|order_item_cost_snapshots|operating_expenses|suppliers|purchase_orders)\?/,route=>route.fulfill({json:[]}));
  await page.goto(base+"/#/login");
  await page.locator('[data-action="portal"][data-value="owner"]').click();
  const form=page.locator("#owner-login-form");
  await form.locator("[name=email]").fill(`beta.${role}@motogearhub.test`);
  await form.locator("[name=password]").fill(role==="admin"?"BetaAdmin2026!":"BetaStaff2026!");
  await form.locator("button.pill-btn").click();
  await page.waitForURL(role==="admin"?"**/#/owner":"**/#/admin/orders");
  return {page,errors};
}

async function screenshot(page,name){
  if(!evidence)return;
  fs.mkdirSync(evidence,{recursive:true});
  await page.screenshot({path:path.join(evidence,name+".png"),animations:"disabled"});
}

async function clickRoute(page,route){
  await page.evaluate(value=>{location.hash=value},route);
}

async function verify(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const {page,errors}=await login(browser,"admin",1366);
    await page.locator("#date-range").selectOption("today");
    const points=page.locator(".sales-revenue-point");
    assert.equal(await points.count(),1);
    await points.first().focus();
    await page.keyboard.press("Enter");
    assert.match(await page.locator("#sales-floating-tip").innerText(),/₱5,500[\s\S]+Orders: 10[\s\S]+Units Sold: 55/);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#sales-floating-tip").count(),0);
    await page.locator(".seg-pills").getByRole("button",{name:"7D"}).click();
    assert.equal(await points.count(),7);
    await page.locator("#date-range").selectOption("calendar");
    let dialog=page.getByRole("dialog");
    assert.equal(await dialog.locator(".sales-month").count(),12);
    const year=Number(date.slice(0,4));
    await dialog.getByRole("combobox",{name:"Calendar year"}).selectOption("2024");
    assert.equal(await dialog.locator('[data-day="2024-02-29"]').count(),1);
    await dialog.getByRole("button",{name:"Next year"}).click();
    assert.equal(await dialog.locator('[data-day="2025-02-29"]').count(),0);
    await dialog.getByRole("button",{name:"Previous year"}).click();
    await dialog.getByRole("button",{name:"Cancel"}).click();
    assert.equal(await page.locator("#date-range").inputValue(),"7d");
    await page.locator("#date-range").selectOption("custom");
    dialog=page.getByRole("dialog");
    await dialog.getByRole("combobox",{name:"Calendar year"}).selectOption(String(year));
    await dialog.locator(`[data-day="${date}"]`).click();
    assert(await dialog.getByRole("button",{name:"Apply"}).isDisabled());
    await dialog.locator(`[data-day="${date}"]`).click();
    await screenshot(page,"calendar");
    await dialog.getByRole("button",{name:"Apply"}).click();
    await page.locator(".sales-calendar").waitFor({state:"detached"});
    assert.equal(await page.locator("#date-range").inputValue(),"custom");
    await clickRoute(page,"/owner/products-performance");
    assert.equal(await page.locator("#date-range").inputValue(),"custom");
    const bars=page.locator(".product-rank-bar");
    const tip=page.locator("#sales-floating-tip");
    const ranking=page.locator("#performance-table tbody tr");
    assert.equal(await bars.count(),8);
    const matched=[];
    for(let index=0;index<8;index++){
      await bars.nth(index).hover();
      const text=await tip.innerText();
      const cells=await ranking.nth(index).locator("td").allTextContents();
      for(const value of cells.slice(1))assert(text.includes(value));
      matched.push({rank:index+1,product:cells[1],sku:cells[2],revenue:cells[4],units:cells[5],stock:cells[6]});
    }
    await bars.first().hover();
    await screenshot(page,"highest-sales");
    await page.locator("#performance-mode").selectOption("lowest");
    assert.equal(await bars.count(),8);
    const lowest=[];
    for(let index=0;index<8;index++){
      await bars.nth(index).hover();
      const text=await tip.innerText();
      const cells=await ranking.nth(index).locator("td").allTextContents();
      assert.match(text,/Total Sales: ₱0/);
      assert.match(text,/Units Sold: 0/);
      assert.equal(await bars.nth(index).locator(".product-rank-plot > span").evaluate(el=>el.getBoundingClientRect().height),0);
      for(const value of cells.slice(1))assert(text.includes(value));
      lowest.push({rank:index+1,product:cells[1],sku:cells[2],revenue:cells[4],units:cells[5],stock:cells[6]});
    }
    await bars.first().focus();
    await page.keyboard.press("Enter");
    assert.match(await tip.innerText(),/Tied revenue/);
    await screenshot(page,"lowest-sales");
    await page.keyboard.press("Escape");
    assert.equal(await tip.count(),0);
    const expected=await ranking.first().locator("td").allTextContents();
    await page.locator("#performance-search").fill(expected[2]);
    await page.locator("#performance-cat-filter").selectOption(expected[3]);
    assert.equal(await bars.count(),1);
    const [download]=await Promise.all([page.waitForEvent("download"),page.locator('[data-action="quick-export-csv"]').click()]);
    const csv=fs.readFileSync(await download.path(),"utf8");
    assert(csv.includes(expected[2]));
    assert(csv.includes(expected[4]));
    assert(csv.includes("Custom Date Range"));
    await page.locator("#performance-search").fill("no physical product");
    assert.equal(await bars.count(),0);
    await clickRoute(page,"/owner/reports");
    await page.locator('[data-value="Revenue"]').click();
    const report=await page.locator(".dash-content table").innerText();
    assert.match(report,/₱5,500/);
    const [reportCsv]=await Promise.all([page.waitForEvent("download"),page.locator('[data-action="export"][data-value="csv"]').click()]);
    const [reportPdf]=await Promise.all([page.waitForEvent("download"),page.locator('[data-action="export"][data-value="pdf"]').click()]);
    assert.match(fs.readFileSync(await reportCsv.path(),"utf8"),/5,500/);
    const pdf=fs.readFileSync(await reportPdf.path(),"utf8");
    assert.match(pdf,/^%PDF-1\.4/);
    assert.match(pdf,/5,500/);
    await page.getByRole("button",{name:"Edit dates"}).click();
    dialog=page.getByRole("dialog");
    await dialog.getByRole("button",{name:"Reset"}).click();
    await dialog.getByRole("button",{name:"Apply"}).click();
    await page.locator(".sales-calendar").waitFor({state:"detached"});
    assert.equal(await page.locator("#date-range").inputValue(),"all");
    await page.locator("#date-range").selectOption("calendar");
    dialog=page.getByRole("dialog");
    await dialog.getByRole("combobox",{name:"Calendar year"}).selectOption("2024");
    await dialog.getByRole("combobox",{name:"Selection mode"}).selectOption("month");
    await dialog.locator('[data-month="2024-02-01"]').click();
    assert.match(await dialog.getByRole("status").innerText(),/February 1, 2024.*February 29, 2024/);
    await dialog.getByRole("combobox",{name:"Selection mode"}).selectOption("year");
    await dialog.getByRole("button",{name:"Select 2024"}).click();
    assert.match(await dialog.getByRole("status").innerText(),/January 1, 2024.*December 31, 2024/);
    await dialog.getByRole("combobox",{name:"Selection mode"}).selectOption("day");
    await dialog.locator('[data-day="2024-02-29"]').click();
    assert.match(await dialog.getByRole("status").innerText(),/February 29, 2024 · Asia\/Manila/);
    await dialog.getByRole("combobox",{name:"Selection mode"}).selectOption("range");
    await dialog.locator('[data-day="2024-12-31"]').click();
    await dialog.getByRole("button",{name:"Next year"}).click();
    await dialog.locator('[data-day="2025-01-01"]').click();
    assert.match(await dialog.getByRole("status").innerText(),/December 31, 2024.*January 1, 2025/);
    await dialog.getByRole("button",{name:"Apply"}).click();
    await page.locator(".sales-calendar").waitFor({state:"detached"});
    assert.match(await page.locator(".sales-range-control small").innerText(),/December 31, 2024.*January 1, 2025/);
    console.log("PASS full month, full year, individual dates and cross-year range");
    assert.deepEqual(errors,[]);
    console.log("PASS calendar, revenue graph, chart and report parity, highest/lowest, filters, keyboard, PDF and CSV");
    console.log("Ranking evidence",JSON.stringify({matched,lowest}));

    const staff=await login(browser,"staff",1366);
    await clickRoute(staff.page,"/admin");
    await staff.page.locator("#date-range").selectOption("today");
    assert.match(await staff.page.locator(".overview-main-grid").innerText(),/₱5,500/);
    assert.equal(await staff.page.getByText("Net Profit",{exact:true}).count(),0);
    assert.deepEqual(staff.errors,[]);
    const mobile=await login(browser,"admin",390);
    await clickRoute(mobile.page,"/owner/products-performance");
    const mobileBar=mobile.page.locator(".product-rank-bar").first();
    await mobileBar.tap();
    const mobileTip=mobile.page.locator("#sales-floating-tip");
    assert(await mobileTip.isVisible());
    const bounds=await mobileTip.boundingBox();
    assert(bounds.x>=0&&bounds.x+bounds.width<=390);
    await mobile.page.locator("h1").tap();
    assert.equal(await mobileTip.count(),0);
    assert(await mobile.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await mobile.page.locator("#date-range").selectOption("calendar");
    assert.equal(await mobile.page.locator(".sales-month").count(),12);
    assert(await mobile.page.locator(".sales-calendar").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.deepEqual(mobile.errors,[]);
    console.log("PASS Staff shared revenue restrictions, mobile tap, dismissal, viewport and calendar layout");
  }finally{await browser.close()}
}

verify().catch(error=>{console.error(error);process.exitCode=1});
