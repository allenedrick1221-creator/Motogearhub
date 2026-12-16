const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
const jsQR=require("jsqr");
const {PNG}=require("pngjs");
const {addDays,day}=require("../js/sales.js");

const base=process.env.MGH_TEST_URL||"http://127.0.0.1:3002";
const accounts={admin:["owner","BetaAdmin2026!","owner"],staff:["owner","BetaStaff2026!","admin/orders"],
  customer:["customer","BetaCust2026!","account"]};
const action=(page,name)=>page.locator(`[data-action="${name}"]`);
const route=(page,hash)=>page.evaluate(value=>location.hash=value,hash);

async function login(browser,role,width=1280){
  const page=await browser.newPage({viewport:{width,height:960},acceptDownloads:true});
  page.setDefaultTimeout(24500);
  if(process.env.MGH_CDN)await page.route("https://cdn.jsdelivr.net/**",route=>route.fulfill({
    path:path.join(process.env.MGH_CDN,route.request().url().includes("supabase")?"supabase.js":"qr.js"),
    contentType:"application/javascript"
  }));
  const [portal,password,destination]=accounts[role];
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base+"/#/login");
  await page.locator(`[data-action="portal"][data-value="${portal}"]`).click();
  const form=page.locator(role==="customer"?"#customer-login":"#owner-login-form");
  await form.locator("[name=email]").fill(`beta.${role}@motogearhub.test`);
  await form.locator("[name=password]").fill(password);
  await form.locator("button.pill-btn").click();
  await page.waitForURL(`**/#/${destination}`);
  assert.equal(await page.evaluate(()=>window.__MGH_ENV__.SUPABASE_URL),base);
  return {page,errors};
}

async function verify(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try {
    const [{page:admin,errors:adminErrors},{page:staff,errors:staffErrors},{page:buyer,errors:buyerErrors}]=
      await Promise.all([login(browser,"admin",768),login(browser,"staff"),login(browser,"customer")]);
    await admin.locator("#date-range").selectOption("calendar");
    const dialog=admin.locator(".sales-calendar");
    assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await dialog.getByRole("button",{name:"Cancel"}).click();
    await route(staff,"/admin/inventory");
    await route(buyer,"/products/1");
    await buyer.getByText(/300 available/).first().waitFor();
    await route(admin,"/admin/suppliers");
    await action(admin,"supplier-edit").click();
    await admin.locator('#supplier-form [name=name]').fill("Isolated V30 supplier");
    await admin.locator('#supplier-form button[type=submit], #supplier-form button.pill-btn').click();
    await admin.getByText("Isolated V30 supplier",{exact:true}).waitFor();
    await route(admin,"/admin/purchase-orders");
    await action(admin,"create-po").click();
    const po=admin.locator("#purchase-order-form");
    await po.locator("[name=supplier_id]").selectOption({label:"Isolated V30 supplier"});
    await po.locator("[name=selection]").selectOption("1:");
    await po.locator("[name=quantity]").fill("3");
    await po.locator("button.pill-btn").click();
    await action(admin,"receive-po").click();
    await admin.getByText(/^Received/).waitFor();
    await buyer.getByText(/303 available/).first().waitFor();
    const stockRow=staff.locator("#inventory-view tr").filter({hasText:"Spark Plug CR7HSA"});
    await stockRow.getByText(/303/).first().waitFor();
    console.log("PASS Admin purchase receiving, Staff inventory, and Customer stock converge by fallback polling without reload");

    await action(buyer,"buy-now").click();
    for(const [name,value] of Object.entries({first:"Beta",last:"Customer",phone:"09170000000",email:"beta.customer@motogearhub.test",
      addr:"Isolated Test Store",city:"Iloilo",province:"Iloilo",zip:"5000"})) {
      await buyer.locator(`#checkout-delivery-form [name=${name}]`).fill(value);
    }
    await action(buyer,"checkout-next").click();
    await buyer.locator('[name=pay][value="Cash on Delivery"]').check();
    await action(buyer,"checkout-next").click();
    await buyer.getByText("Place Order",{exact:true}).click();
    await buyer.waitForURL("**/checkout/confirmation?order=*");
    const receipt=buyer.locator("#order-receipt");
    await receipt.waitFor();
    const receiptText=await receipt.innerText();
    assert.match(receiptText,/Cash on Delivery/);
    assert.match(receiptText,/₱229/);
    const [pdf]=await Promise.all([buyer.waitForEvent("download"),action(buyer,"download-receipt-pdf").click()]);
    assert.match(fs.readFileSync(await pdf.path(),"utf8"),/PHP 229/);
    await buyer.evaluate(()=>{window.print=()=>{window.testPrinted=true}});
    await action(buyer,"print-receipt").click();
    assert(await buyer.evaluate(()=>window.testPrinted));
    const qr=receipt.locator('svg').filter({has:buyer.locator('path')}).last();
    const png=PNG.sync.read(await qr.screenshot({scale:"device"}));
    const decoded=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);
    assert(decoded&&new URL(decoded.data).hash.startsWith("#/track-order"));
    console.log("PASS COD placement, receipt totals, PDF download, print action, and QR decoding");

    await route(staff,"/admin/installation-bookings");
    await route(buyer,"/installation");
    const booking=buyer.locator("#installation-form");
    const preferred=addDays(day(),2);
    await booking.locator("[name=date]").fill(preferred);
    await booking.locator("[name=date]").dispatchEvent("change");
    await buyer.locator(`[data-action="select-slot"][data-value="01:00 PM"]`).click();
    await booking.locator("button.pill-btn").click();
    await buyer.getByText("Installation booked",{exact:true}).waitFor();
    await route(buyer,"/account");
    await buyer.getByRole("button",{name:"Installation Bookings",exact:true}).click();
    await buyer.getByText(new RegExp(preferred)).waitFor();
    await action(staff,"advance-booking").first().click();
    await buyer.locator(".account-layout").getByText("Confirmed",{exact:true}).waitFor();
    assert.deepEqual([...adminErrors,...staffErrors,...buyerErrors],[]);
    console.log("PASS future booking, customer booking history, Staff confirmation and Customer status refresh");
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error);process.exitCode=1});
