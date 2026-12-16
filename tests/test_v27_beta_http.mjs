import assert from "node:assert/strict";

const BASE = "http://127.0.0.1:3002";
const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC", "base64");

async function login(email, password) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const d = await r.json();
  assert.equal(r.status, 200);
  return { token: d.access_token, userId: d.user.id };
}

async function uploadBucket(tok, bucket, objPath, buf, mimeType) {
  const fd = new FormData();
  fd.append("", new Blob([buf], { type: mimeType }), objPath.split("/").pop());
  return fetch(`${BASE}/storage/v1/object/${bucket}/${objPath}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok}` },
    body: fd
  });
}

async function rpc(tok, fn, body) {
  const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return { status: r.status, data: await r.json() };
}

async function patchOrder(tok, orderId, body) {
  const r = await fetch(`${BASE}/rest/v1/orders?id=eq.${orderId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json", Accept: "application/vnd.pgrst.object+json" },
    body: JSON.stringify(body)
  });
  return { status: r.status, data: await r.json() };
}

const cust = await login("beta.customer@motogearhub.test", "BetaCust2026!");
const staff = await login("beta.staff@motogearhub.test", "BetaStaff2026!");
const admin = await login("beta.admin@motogearhub.test", "BetaAdmin2026!");

// 1. Default empty merchant credentials + demo-only non-misleading instructions
const anonGet = await fetch(`${BASE}/rest/v1/merchant_payment_settings`);
assert.equal(anonGet.status, 401);
const custGet0 = await fetch(`${BASE}/rest/v1/merchant_payment_settings`, { headers: { Authorization: `Bearer ${cust.token}` } });
const seedRows = await custGet0.json();
assert.equal(seedRows.length, 3);
assert.ok(seedRows.every(r => r.recipient_name === "" && r.account_identifier === "" && r.qr_image_path === "" && /Do not send real money/i.test(r.instructions)));
console.log("PASS (1. Anon blocked 401; default merchant payment rows have zero invented credentials and demo-safe text)");

// 2. Staff & Customer blocked from managing merchant payment settings & QR uploads
assert.equal((await uploadBucket(cust.token, "merchant-payment-qr", "GCash/cust.png", TINY_PNG, "image/png")).status, 403);
assert.equal((await uploadBucket(staff.token, "merchant-payment-qr", "GCash/stf.png", TINY_PNG, "image/png")).status, 403);
assert.equal((await rpc(cust.token, "admin_upsert_merchant_payment_setting", { p_method: "GCash", p_recipient_name: "Hack", p_account_identifier: "0999" })).status, 403);
assert.equal((await rpc(staff.token, "admin_upsert_merchant_payment_setting", { p_method: "GCash", p_recipient_name: "Hack", p_account_identifier: "0999" })).status, 403);
console.log("PASS (2. Customer and Staff blocked 403 from merchant QR upload and channel settings)");

// 3. Admin configures GCash + disables PayPal -> server rejects disabled/unsupported payment bypasses while preserving COD
const qrPath = `GCash/qr_${Date.now()}.png`;
assert.equal((await uploadBucket(admin.token, "merchant-payment-qr", qrPath, TINY_PNG, "image/png")).status, 200);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "GCash", p_is_enabled: true, p_recipient_name: "MotoGearHub Demo",
  p_account_identifier: "09178889900", p_instructions: "Demonstration Mode: Do not send real money. Use simulated ref & test proof.",
  p_qr_image_path: qrPath
})).status, 200);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "PayPal", p_is_enabled: true, p_recipient_name: "MotoGearHub Demo", p_account_identifier: "bad-email"
})).status, 400);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "PayPal", p_is_enabled: false, p_recipient_name: "MotoGearHub Demo",
  p_account_identifier: "pay@motogearhub.demo", p_instructions: "Demonstration Mode: Temporarily disabled.", p_qr_image_path: ""
})).status, 200);

const proofPath = `${cust.userId}/proof_v27_${Date.now()}.png`;
assert.equal((await uploadBucket(cust.token, "payment-proofs", proofPath, TINY_PNG, "image/png")).status, 200);

const stockBefore = (await (await fetch(`${BASE}/rest/v1/products`)).json()).find(p => p.id === 1).stock;
const bypassPayPal = await rpc(cust.token, "place_order_secure", {
  p_customer_name: "Beta Customer", p_customer_email: "beta.customer@motogearhub.test", p_customer_phone: "0917",
  p_delivery_address: "Manila", p_payment_method: "PayPal (Demo)", p_notes: "", p_discount_code: "",
  p_items: [{ product_id: 1, qty: 2 }], p_idempotency_key: `bypass-pp-${Date.now()}`,
  p_payment_reference: `PP-BYPASS-${Date.now()}`, p_payment_proof_path: proofPath
});
assert.equal(bypassPayPal.status, 400);
assert.match(bypassPayPal.data.message, /disabled/i);

const bypassCard = await rpc(cust.token, "place_order_secure", {
  p_customer_name: "Beta Customer", p_customer_email: "beta.customer@motogearhub.test", p_customer_phone: "0917",
  p_delivery_address: "Manila", p_payment_method: "Credit Card", p_notes: "", p_discount_code: "",
  p_items: [{ product_id: 1, qty: 2 }], p_idempotency_key: `bypass-cc-${Date.now()}`,
  p_payment_reference: `CC-BYPASS-${Date.now()}`, p_payment_proof_path: proofPath
});
assert.equal(bypassCard.status, 400);
assert.match(bypassCard.data.message, /Unsupported/i);
const stockAfterBypass = (await (await fetch(`${BASE}/rest/v1/products`)).json()).find(p => p.id === 1).stock;
assert.equal(stockAfterBypass, stockBefore, "Stock must NOT change on blocked payment bypass attempts");

// COD still succeeds with PayPal disabled
const codRes = await rpc(cust.token, "place_order_secure", {
  p_customer_name: "Beta Customer", p_customer_email: "beta.customer@motogearhub.test", p_customer_phone: "0917",
  p_delivery_address: "Manila", p_payment_method: "Cash on Delivery", p_notes: "", p_discount_code: "",
  p_items: [{ product_id: 1, qty: 1 }], p_idempotency_key: `cod-ok-${Date.now()}`,
  p_payment_reference: "", p_payment_proof_path: ""
});
assert.equal(codRes.status, 200);
const codId = codRes.data[0].order_id;
console.log("PASS (3. Disabled PayPal & unsupported Card blocked 400 without stock leak; COD preserved)");

// 4. Re-enable PayPal & place GCash order -> approve -> strict Paid -> Refund Pending -> Refunded lifecycle
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "PayPal", p_is_enabled: true, p_recipient_name: "MotoGearHub Demo",
  p_account_identifier: "pay@motogearhub.demo", p_instructions: "Demonstration Mode: Do not send real money.", p_qr_image_path: ""
})).status, 200);

const gcRes = await rpc(cust.token, "place_order_secure", {
  p_customer_name: "Beta Customer", p_customer_email: "beta.customer@motogearhub.test", p_customer_phone: "0917",
  p_delivery_address: "Manila", p_payment_method: "GCash (Demo)", p_notes: "", p_discount_code: "",
  p_items: [{ product_id: 1, qty: 1 }], p_idempotency_key: `gc-ok-${Date.now()}`,
  p_payment_reference: `GC-${Date.now()}`, p_payment_proof_path: proofPath
});
assert.equal(gcRes.status, 200);
const gcId = gcRes.data[0].order_id;

assert.equal((await patchOrder(staff.token, gcId, { payment_status: "Refund Pending" })).status, 400);
assert.equal((await patchOrder(staff.token, gcId, { payment_status: "Refunded" })).status, 400);
assert.equal((await rpc(staff.token, "staff_review_payment", { p_order_id: gcId, p_decision: "Approved", p_reason: "" })).status, 200);
assert.equal((await patchOrder(staff.token, gcId, { payment_status: "Refunded" })).status, 400, "Paid -> Refunded direct skip must fail");
assert.equal((await patchOrder(staff.token, gcId, { payment_status: "Refund Pending" })).status, 400, "Direct PATCH without refund workflow must fail");
assert.equal((await rpc(cust.token, "staff_process_refund", { p_order_id: gcId, p_target_status: "Refund Pending", p_reason: "Hack" })).status, 403);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: gcId, p_target_status: "Refund Pending", p_reason: "" })).status, 400);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: gcId, p_target_status: "Refunded", p_reason: "Skip" })).status, 400);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: gcId, p_target_status: "Refund Pending", p_reason: "Customer requested refund" })).status, 200);
assert.equal((await patchOrder(staff.token, gcId, { payment_status: "Paid" })).status, 400, "Refund Pending -> Paid must fail");
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: gcId, p_target_status: "Refunded", p_reason: "GCash refund sent" })).status, 200);
assert.equal((await patchOrder(admin.token, gcId, { payment_status: "Pending" })).status, 400, "Refunded must be terminal");
assert.equal((await patchOrder(staff.token, gcId, { status: "Shipped" })).status, 400, "Refunded prepaid order cannot proceed to Shipped");

// COD Unpaid -> Paid -> Refund Pending -> Refunded (direct Paid -> Refunded blocked; Refunded cannot proceed to Delivered)
assert.equal((await patchOrder(staff.token, codId, { payment_status: "Paid" })).status, 200);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: codId, p_target_status: "Refunded", p_reason: "Skip" })).status, 400);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: codId, p_target_status: "Refund Pending", p_reason: "COD return" })).status, 200);
assert.equal((await rpc(staff.token, "staff_process_refund", { p_order_id: codId, p_target_status: "Refunded", p_reason: "Cash refunded" })).status, 200);
assert.equal((await patchOrder(staff.token, codId, { status: "Delivered" })).status, 400, "Refunded COD order cannot proceed to Delivered");

const sigRes = await fetch(`${BASE}/storage/v1/object/sign/merchant-payment-qr/${qrPath}`, {
  method: "POST",
  headers: { Authorization: `Bearer ${cust.token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ expiresIn: 60 })
});
const sigJson = await sigRes.json();
assert.equal((await fetch(`${BASE}/storage/v1${sigJson.signedURL}`)).status, 200);
console.log("PASS (4. Strict Paid -> Refund Pending -> Refunded enforced for Prepaid & COD; signed QR 200)");

// V26 proof regression using fresh isolated orders, including replay after checkout.
for(const wallet of ["GCash","PayPal","MariBank"]){
  const ref = "V29-" + wallet + "-" + Date.now();
  const proof = cust.userId + "/" + ref + ".png";
  const body = {p_customer_name:"Beta Customer",p_customer_email:"beta.customer@motogearhub.test",
    p_customer_phone:"09170000000",p_delivery_address:"Test Store",p_payment_method:wallet+" (Demo)",
    p_items:[{product_id:1,qty:1}],p_idempotency_key:ref,p_payment_reference:ref};
  const submit = data=>rpc(cust.token,"place_order_secure",data);
  assert.equal((await submit(body)).status,400);
  assert.equal((await uploadBucket(cust.token,"payment-proofs",proof,TINY_PNG,"image/png")).status,200);
  body.p_payment_proof_path=proof;
  const stock=async()=>(await (await fetch(BASE+"/rest/v1/products")).json()).find(p=>p.id===1).stock;
  const before=await stock();
  const order = await submit(body);
  assert.equal(order.status,200);
  const id = order.data[0].order_id;
  assert.equal((await submit(body)).data[0].order_id,id);
  assert.equal(await stock(),before-1);
  const secondProof=proof.replace(".png","-second.png");
  assert.equal((await uploadBucket(cust.token,"payment-proofs",secondProof,TINY_PNG,"image/png")).status,200);
  const duplicate=await submit({...body,p_idempotency_key:ref+"2",p_payment_proof_path:secondProof});
  assert.equal(duplicate.status,409);
  assert.match(duplicate.data.message,/duplicate transaction reference/i);
  const review=(p_decision,p_reason)=>rpc(staff.token,"staff_review_payment",{p_order_id:id,p_decision,p_reason});
  assert.equal((await review("Rejected","")).status,400);
  assert.equal((await review("Rejected","Please resubmit")).status,200);
  assert.equal((await rpc(cust.token,"resubmit_payment_proof",{p_order_id:id,p_payment_reference:ref+"B",p_payment_proof_path:secondProof})).status,200);
  assert.equal((await review("Approved","")).status,200);
  assert.equal((await patchOrder(staff.token,id,{status:"Cancelled"})).status,400);
  assert.equal((await rpc(staff.token,"staff_process_refund",{p_order_id:id,p_target_status:"Refund Pending",p_reason:"Return",p_cancel_order:true})).status,200);
  assert.equal(await stock(),before);
  console.log("PASS "+wallet+" proof, duplicate reference, checkout replay, review, resubmission and cancellation");
}
