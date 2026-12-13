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

async function uploadQr(tok, objPath, buf, mimeType) {
  const fd = new FormData();
  fd.append("", new Blob([buf], { type: mimeType }), objPath.split("/").pop());
  return fetch(`${BASE}/storage/v1/object/merchant-payment-qr/${objPath}`, {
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

const cust = await login("beta.customer@motogearhub.test", "BetaCust2026!");
const staff = await login("beta.staff@motogearhub.test", "BetaStaff2026!");
const admin = await login("beta.admin@motogearhub.test", "BetaAdmin2026!");

// 1. Default empty merchant credentials
const anonGet = await fetch(`${BASE}/rest/v1/merchant_payment_settings`);
assert.equal(anonGet.status, 401);
const custGet0 = await fetch(`${BASE}/rest/v1/merchant_payment_settings`, { headers: { Authorization: `Bearer ${cust.token}` } });
const seedRows = await custGet0.json();
assert.equal(seedRows.length, 3);
assert.ok(seedRows.every(r => r.recipient_name === "" && r.account_identifier === "" && r.qr_image_path === ""));
console.log("PASS (1. Anon blocked 401; default merchant payment rows have zero invented credentials)");

// 2. Staff & Customer blocked from managing merchant payment settings & QR uploads
assert.equal((await uploadQr(cust.token, "GCash/cust.png", TINY_PNG, "image/png")).status, 403);
assert.equal((await uploadQr(staff.token, "GCash/stf.png", TINY_PNG, "image/png")).status, 403);
assert.equal((await rpc(cust.token, "admin_upsert_merchant_payment_setting", { p_method: "GCash", p_recipient_name: "Hack", p_account_identifier: "0999" })).status, 403);
assert.equal((await rpc(staff.token, "admin_upsert_merchant_payment_setting", { p_method: "GCash", p_recipient_name: "Hack", p_account_identifier: "0999" })).status, 403);
console.log("PASS (2. Customer and Staff blocked 403 from merchant QR upload and channel settings)");

// 3. Admin uploads GCash QR + updates GCash, PayPal, MariBank -> Customer signs QR URL
const qrPath = `GCash/qr_${Date.now()}.png`;
const upAdm = await uploadQr(admin.token, qrPath, TINY_PNG, "image/png");
assert.equal(upAdm.status, 200);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "GCash", p_is_enabled: true, p_recipient_name: "MotoGearHub Store",
  p_account_identifier: "09178889900", p_instructions: "Send exact amount via GCash then upload screenshot.",
  p_qr_image_path: qrPath
})).status, 200);
const badPaypal = await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "PayPal", p_is_enabled: true, p_recipient_name: "MotoGearHub", p_account_identifier: "bad-email"
});
assert.equal(badPaypal.status, 400);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "PayPal", p_is_enabled: true, p_recipient_name: "MotoGearHub PayPal",
  p_account_identifier: "pay@motogearhub.demo", p_instructions: "Send via PayPal Demo then upload proof.", p_qr_image_path: ""
})).status, 200);
assert.equal((await rpc(admin.token, "admin_upsert_merchant_payment_setting", {
  p_method: "MariBank", p_is_enabled: true, p_recipient_name: "MotoGearHub Mari",
  p_account_identifier: "8800-1122-3344", p_instructions: "Transfer exact total to MariBank Demo then upload proof.", p_qr_image_path: ""
})).status, 200);

const sigRes = await fetch(`${BASE}/storage/v1/object/sign/merchant-payment-qr/${qrPath}`, {
  method: "POST",
  headers: { Authorization: `Bearer ${cust.token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ expiresIn: 60 })
});
const sigJson = await sigRes.json();
const qrFetch = await fetch(`${BASE}/storage/v1${sigJson.signedURL}`);
assert.equal(qrFetch.status, 200);
console.log("PASS (3. Admin configured GCash/PayPal/MariBank + uploaded QR; Customer fetched signed QR 200)");
