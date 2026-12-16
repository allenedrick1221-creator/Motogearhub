// MotoGearHub V25 — Isolated Controlled Beta Environment Server
// Completely isolated from production Supabase and live Vercel deployment.
// Run: node beta_server.js  (then open http://127.0.0.1:3002/)

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const PORT = Number(process.argv[2]) || 3002;
const HOST = "0.0.0.0";
const mime = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json"
};

const baseProducts = [
  [1,"ENG-001","Spark Plug CR7HSA","NGK",180,300,1,"Engine Parts",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Nickel-alloy center electrode, alumina ceramic insulator","NGK CR7HSA (4549) standard resistor spark plug (10mm thread, 12.7mm reach, 16mm hex). Verify exact spark plug heat range and thread fitment in your motorcycle owner's manual before ordering."],
  [2,"ENG-002","Drive Chain 428HSB","RK",1450,80,1,"Engine Parts",["Yamaha","Suzuki","Honda","Kawasaki"],[],"","Heat-treated carbon alloy steel (428HSB heavy-duty)","RK 428HSB heavy-duty non-O-ring motorcycle drive chain constructed from heat-treated alloy steel for commuter and underbone motorcycles. Verify required link count for your sprocket setup."],
  [3,"ENG-003","Piston Kit Standard","Parker Racing",1850,45,1,"Engine Parts",["Honda","Kawasaki"],[],"","Cast aluminum alloy with steel piston rings","Standard-bore replacement piston kit (product image shows Parker Racing / Bucci packaging) including piston, rings, wrist pin, and circlips. Verify exact bore diameter and engine code before ordering."],
  [4,"ENG-004","Clutch Plate Set","Yamaha Genuine",1200,60,1,"Engine Parts",["Yamaha"],["Mio i 125"],"","Stamped steel plate (Yamaha OEM 2LP-E6324-00)","Yamaha Genuine OEM clutch plate (part 2LP-E6324-00, PLATE, CLUTCH 2). Verified fitment for Yamaha Mio i 125; confirm part number before ordering for other models."],
  [5,"ENG-005","CNC Oil Filler Cap","Yoshimura",950,40,1,"Engine Parts",["Yamaha","Suzuki","Honda","Kawasaki"],[],"","6061-T6 billet aluminum, CNC-machined & anodized","Yoshimura CNC-machined billet aluminum oil filler cap (product images show Yoshimura-engraved cap) with safety-wire hole. Available in Black, White/Silver, Red, Gold, and Blue."],
  [6,"BRK-001","Front Brake Pads","Brembo",1650,90,2,"Brakes and Suspension",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","Sintered friction compound with copper-coated steel backing plate","Brembo front disc brake pad set formulated for predictable lever feel and consistent stopping power."],
  [7,"BRK-002","Disc Rotor 220mm (E-Series)","RCB",2800,40,2,"Brakes and Suspension",["Honda","Yamaha"],[],"","Heat-treated stainless steel","RCB E-Series 220mm drilled stainless steel brake disc rotor for heat dissipation and consistent braking response."],
  [8,"BRK-003","Rear Shock Absorber","YSS",4500,80,2,"Brakes and Suspension",["Yamaha","Suzuki","Honda"],[],"","Alloy steel coil spring (Red) with aluminum piggyback reservoir body (Silver)","YSS remote-reservoir rear shock absorber (shown in Red/Silver finish) with progressive coil spring and preload adjustability."],
  [9,"BRK-004","Fork Seal Kit","All Balls",650,70,2,"Brakes and Suspension",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","Elastomer nitrile rubber (NBR) with garter spring","All Balls Racing front fork oil and dust seal kit designed to prevent fork oil leaks and keep out road debris."],
  [10,"BRK-005","CNC Adjustable Brake Lever","Pazzo Racing",1850,35,2,"Brakes and Suspension",["Honda","Yamaha"],[],"","6061-T6 billet aluminum, CNC-machined (Black with Red adjuster)","Pazzo Racing CNC-machined aluminum brake lever (shown in Black with Red 6-position reach adjuster)."],
  [11,"TIR-001","Tubeless Tire 90/80-17 (Pilot Street 2)","Michelin",2100,55,3,"Tires and Wheels",["Yamaha","Suzuki","Honda","Kawasaki"],["Sniper 155","Raider R150","Smash 115","R15","Rouser NS160"],"","Reinforced silica rubber compound","Michelin Pilot Street 2 90/80-17 tubeless motorcycle tire with silica-reinforced tread compound for wet-road grip on 17-inch rims."],
  [12,"TIR-002","Tubeless Tire 70/90-17 (Diablo Rosso Sport)","Pirelli",5200,35,3,"Tires and Wheels",["Honda","Kawasaki","Yamaha","Suzuki"],["Sniper 155","Raider R150","Smash 115"],"","Sport-touring rubber compound","Pirelli Diablo Rosso Sport 70/90-17 tubeless motorcycle tire engineered for agile street handling on 17-inch wheels."],
  [13,"TIR-003","Alloy Mag Wheel 17in","RCB",6800,20,3,"Tires and Wheels",["Honda","Yamaha"],[],"","Die-cast aluminum alloy (Gold finish)","RCB 17-inch die-cast aluminum alloy mag wheel pair (shown in Gold finish)."],
  [14,"TIR-004","Inner Tube 2.75-17","Vimia",280,150,3,"Tires and Wheels",["Yamaha","Suzuki","Honda","Kawasaki"],["TMX 125","Barako II","Smash 115"],"","Butyl rubber with TR4 straight metal valve stem","Vimia motorcycle inner tube (2.25/2.50/2.75/3.00-17 compatible, TR4 valve stem) for 17-inch tube-type spoked wheels."],
  [15,"TIR-005","CNC Valve Stem Caps, 2 pcs","CNC Racing",480,60,3,"Tires and Wheels",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","6061-T6 billet aluminum, anodized Red","CNC Racing machined aluminum Schrader valve stem caps (pair, shown in Red)."],
  [16,"ELE-001","Battery 12V (YT6A)","Yuasa",1350,65,4,"Electrical and Lighting",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Lead-acid battery with ABS casing (Yuasa YT6A)","Yuasa YT6A 12V motorcycle battery delivering dependable starting power."],
  [17,"ELE-002","LED Headlight Bulb H4","Philips",1100,85,4,"Electrical and Lighting",["Yamaha","Suzuki","Honda","Kawasaki"],["TMX 125","Barako II","Rouser NS160"],"","Aluminum heatsink housing with polycarbonate lens","Philips H4 LED motorcycle headlight bulb engineered for focused beam cut-off and low power draw."],
  [18,"ELE-003","LED Turn Signal Set","Grey Orc",520,100,4,"Electrical and Lighting",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","ABS housing with polycarbonate amber lens","Grey Orc compact 12V LED turn signal pair with bright amber output."],
  [19,"ELE-004","Electric Horn 12V","Denso",380,90,4,"Electrical and Lighting",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Stamped steel diaphragm with ABS housing (110dB, 12V)","Denso Power Tone 12V electric motorcycle horn set (110dB rating)."],
  [20,"ELE-005","CNC Bar-End LED Turn Signals","Rizoma",3800,25,4,"Electrical and Lighting",["Yamaha","Suzuki","Honda","Kawasaki"],[],"","Anodized aluminum housing (Black) with amber LED lens","Rizoma CNC-machined billet aluminum bar-end LED turn signals (shown in Black)."],
  [21,"OIL-001","Engine Oil 7100 4T 10W-40, 1L","Motul",520,246,5,"Oils and Fluids",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","100% Synthetic 4-stroke motor oil (Motul 7100 4T, 10W-40, 1L)","Motul 7100 4T 10W-40 100% synthetic motorcycle engine oil (1 liter)."],
  [22,"OIL-002","Gear Oil Transmax Axle 80W-90","Castrol",180,200,5,"Oils and Fluids",["Honda","Yamaha","Suzuki"],[],"Pending verification: photo shows 4L container while listed price is ₱180. Purchasing is disabled until pack size and price are confirmed.","Extreme-pressure mineral gear lubricant (80W-90)","Castrol Transmax Axle 80W-90 gear lubricant."],
  [23,"OIL-003","Brake Fluid DOT 4 (RBF 600, 500ml)","Motul",450,120,5,"Oils and Fluids",["Yamaha","Suzuki","Honda","Kawasaki"],[],"","100% Synthetic polyglycol DOT 4 fluid (500ml)","Motul RBF 600 Factory Line DOT 4 synthetic hydraulic brake fluid (500ml)."],
  [24,"OIL-004","Chain Lube C2 Road 400ml","Motul",650,110,5,"Oils and Fluids",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","Aerosol synthetic chain lubricant (Motul C2, 400ml)","Motul C2 Chain Lube Road (400ml aerosol)."],
  [25,"OIL-005","CNC Magnetic Drain Plug","Gilles Tooling",520,80,5,"Oils and Fluids",["Honda","Yamaha"],[],"","CNC-machined billet aluminum (Silver) with magnetic tip","Gilles Tooling CNC-machined magnetic oil drain plug (shown in Silver)."],
  [26,"HEL-001","Full-Face Helmet","HJC",6800,25,6,"Helmets and Riding Gear",["Honda","Yamaha","Suzuki","Kawasaki"],[],"Pending verification: helmet sizing (M/L/XL) and safety certification (ECE/DOT) are unconfirmed. Purchasing is disabled until verified.","Polycarbonate composite shell with EPS liner (White)","HJC full-face street helmet (shown in White)."],
  [27,"HEL-002","Riding Gloves","Alpinestars",2400,50,6,"Helmets and Riding Gear",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Synthetic leather palm, breathable mesh, molded knuckle protector","Alpinestars short-cuff street riding gloves (shown in White/Black)."],
  [28,"HEL-003","Riding Jacket","Dainese",7500,18,6,"Helmets and Riding Gear",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Abrasion-resistant textile with mesh panels","Dainese street riding jacket (shown in Black/White/Red)."],
  [29,"HEL-004","Rain Suit Set","Raider",850,130,6,"Helmets and Riding Gear",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Waterproof PVC-coated polyester","Raider two-piece waterproof motorcycle rain suit."],
  [30,"HEL-005","CNC Helmet Lock Hook","CNC Racing",750,45,6,"Helmets and Riding Gear",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","6061-T6 billet aluminum, anodized Black","CNC Racing aluminum wall/garage helmet hook (shown in Black)."],
  [31,"EXH-001","Slip-On Muffler","Yoshimura",9800,15,7,"Exhaust and Air Filters",["Honda","Yamaha"],[],"","Stainless steel canister with carbon-style end cap","Yoshimura slip-on exhaust muffler."],
  [32,"EXH-002","Air Filter Element","K&N",2200,60,7,"Exhaust and Air Filters",["Yamaha","Suzuki"],[],"","Pleated filter media with urethane sealing frame","K&N round replacement air filter element."],
  [33,"EXH-003","Scooter Air Filter Element","Daytona",650,75,7,"Exhaust and Air Filters",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","Pleated filter paper with molded orange urethane frame","Daytona flat-panel scooter air filter element."],
  [34,"EXH-004","Exhaust Gasket Set","Athena",380,95,7,"Exhaust and Air Filters",["Honda","Yamaha"],[],"","High-temperature composite gasket material","Athena replacement exhaust gasket."],
  [35,"EXH-005","CNC Exhaust Hanger Bracket","Driven Racing",1150,30,7,"Exhaust and Air Filters",["Yamaha","Suzuki"],[],"","6061-T6 billet aluminum, anodized Black","Driven Racing CNC-machined aluminum exhaust hanger bracket."],
  [36,"BOD-001","Side Mirror Set (Stealth Max Style)","Rizoma",1400,55,8,"Body Parts and Accessories",["Honda","Kawasaki","Yamaha","Suzuki"],[],"","Anodized aluminum housing (Black) with anti-glare glass","Rizoma Stealth Max style motorcycle side mirror set (shown in Black)."],
  [37,"BOD-002","Handle Grips","Domino",650,120,8,"Body Parts and Accessories",["Honda","Yamaha","Suzuki","Kawasaki"],[],"","Dual-compound thermoplastic rubber (TPR)","Domino 22mm motorcycle handlebar grips."],
  [38,"BOD-003","Phone Holder","Quad Lock",2200,40,8,"Body Parts and Accessories",["Yamaha","Suzuki","Honda","Kawasaki"],[],"","Glass-filled nylon with stainless steel hardware (Black)","Quad Lock handlebar motorcycle phone mount."],
  [39,"BOD-004","Windshield Visor","Givi",1950,28,8,"Body Parts and Accessories",["Honda","Kawasaki","Yamaha"],[],"","Clear optical polycarbonate","Givi clear motorcycle windshield visor."],
  [40,"BOD-005","CNC Fuel Tank Cap","Rizoma",3200,22,8,"Body Parts and Accessories",["Honda","Yamaha"],[],"","6061-T6 billet aluminum, CNC-machined (Silver)","Rizoma CNC-machined billet aluminum keyless fuel tank cap (shown in Silver)."]
];

let dbProducts = baseProducts.map(r => ({
  id: r[0], sku: r[1], name: r[2], brand: r[3], price: r[4], original_price: r[4], stock: r[5],
  category_id: r[6], category: r[7], image: `assets/products/${r[1]}.jpg`,
  colors: r[0] === 5 ? ["Black","White","Red","Gold","Blue"] : [],
  color_images: r[0] === 5 ? { Black: "assets/products/ENG-005.jpg", White: "assets/products/ENG-005-white.jpg", Red: "assets/products/ENG-005-red.jpg", Gold: "assets/products/ENG-005-gold.jpg", Blue: "assets/products/ENG-005-blue.jpg" } : {},
  is_cnc: r[0] % 5 === 0, compatibility: r[8], fit_models: r[9], catalog_warning: r[10], material: r[11], description: r[12]
}));

let dbVariants = [];
let nextVariantId = 1;

const users = {
  "beta.customer@motogearhub.test": { id: "b1111111-1111-1111-1111-111111111111", email: "beta.customer@motogearhub.test", full_name: "Beta Customer", phone: "09171000001", role: "customer", status: "Active", pass: "BetaCust2026!", tok: "beta-tok-cust" },
  "beta.customer2@motogearhub.test": { id: "b4444444-4444-4444-4444-444444444444", email: "beta.customer2@motogearhub.test", full_name: "Beta Customer Two", phone: "09171000004", role: "customer", status: "Active", pass: "BetaCust2B2026!", tok: "beta-tok-cust2" },
  "beta.staff@motogearhub.test": { id: "b2222222-2222-2222-2222-222222222222", email: "beta.staff@motogearhub.test", full_name: "Beta Staff", phone: "09171000002", role: "staff", status: "Active", pass: "BetaStaff2026!", tok: "beta-tok-stf" },
  "beta.admin@motogearhub.test": { id: "b3333333-3333-3333-3333-333333333333", email: "beta.admin@motogearhub.test", full_name: "Beta Admin", phone: "09171000003", role: "admin", status: "Active", pass: "BetaAdmin2026!", tok: "beta-tok-adm" }
};
const tokens = {
  "beta-tok-cust": users["beta.customer@motogearhub.test"],
  "beta-tok-cust2": users["beta.customer2@motogearhub.test"],
  "beta-tok-stf": users["beta.staff@motogearhub.test"],
  "beta-tok-adm": users["beta.admin@motogearhub.test"]
};

const LATENCY_MS = Math.max(0, Number(process.env.BETA_LATENCY_MS || 0));
const FAIL_TABLES = new Set(String(process.env.BETA_FAIL_TABLES || "").split(",").map(s => s.trim()).filter(Boolean));
const signTokens = new Map();

let dbOrders = [];
let dbOrderItems = [];
let dbMovements = [];
let dbCart = [];
let dbBookings = [];
let dbAddresses = [];
let dbWishlist = [];
let dbExpenses = [];
const v30Costs = new Map();
const v30CostSnapshots = new Map();
const v30Suppliers = [];
const v30PurchaseOrders = [];
let v30Sequence=1;
let dbProofLogs = [];
const dbProofFiles = new Map();
const dbMerchantQrFiles = new Map();
const dbMerchantPaySettings = [
  { method: "GCash", is_enabled: true, recipient_name: "", account_identifier: "", instructions: "Demonstration Mode: Do not send real money. Use a simulated transaction reference and upload a test proof screenshot below.", qr_image_path: "", updated_by: null, updated_at: new Date().toISOString() },
  { method: "PayPal", is_enabled: true, recipient_name: "", account_identifier: "", instructions: "Demonstration Mode: Do not send real money. Use a simulated transaction reference and upload a test proof screenshot below.", qr_image_path: "", updated_by: null, updated_at: new Date().toISOString() },
  { method: "MariBank", is_enabled: true, recipient_name: "", account_identifier: "", instructions: "Demonstration Mode: Do not send real money. Use a simulated transaction reference and upload a test proof screenshot below.", qr_image_path: "", updated_by: null, updated_at: new Date().toISOString() }
];
let nextOrderId = 7001;

function parseUploadedImage(req, buf) {
  let cType = req.headers["content-type"] || "image/png";
  const m = cType.match(/boundary=([^\s;]+)/i);
  if (m) {
    const boundary = "--" + m[1].replace(/^"|"$/g, "");
    const bBuf = Buffer.from(boundary);
    let pos = 0;
    while (pos >= 0) {
      const start = buf.indexOf(bBuf, pos);
      if (start < 0) break;
      const headerStart = start + bBuf.length + 2;
      const sepIdx = buf.indexOf("\r\n\r\n", headerStart);
      if (sepIdx < 0) break;
      const headersPart = buf.slice(headerStart, sepIdx).toString("utf8");
      const nextB = buf.indexOf("\r\n" + boundary, sepIdx + 4);
      if (/filename=/i.test(headersPart)) {
        const ctMatch = headersPart.match(/Content-Type:\s*([^\r\n]+)/i);
        cType = ctMatch ? ctMatch[1].trim() : "application/octet-stream";
        buf = nextB > sepIdx + 4 ? buf.slice(sepIdx + 4, nextB) : buf.slice(sepIdx + 4);
        break;
      }
      pos = nextB >= 0 ? nextB + 2 : -1;
    }
  }
  const cleanType = String(cType || "").split(";")[0].trim().toLowerCase();
  return { buf, cleanType };
}

function restockCancelledOrder(ord) {
  const ref = "RESTOCK-" + ord.order_code;
  if (dbMovements.some(m=>m.reference===ord.order_code && m.type==="Stock Out") && !dbMovements.some(m => m.reference === ref)) {
    for (const it of dbOrderItems.filter(x => x.order_id === ord.id)) {
      if (it.variant_id) {
        const v = dbVariants.find(x => x.id === it.variant_id);
        if (v) v.stock += it.qty;
        const p = dbProducts.find(x => x.id === it.product_id);
        if (p) p.stock = dbVariants.filter(x => x.product_id === p.id).reduce((s, x) => s + x.stock, 0);
      } else {
        const p = dbProducts.find(x => x.id === it.product_id);
        if (p) p.stock += it.qty;
      }
      dbMovements.unshift({ id: Date.now() + Math.random(), product_id: it.product_id, variant_id: it.variant_id, variant_label: it.variant_label, product_name: it.product_name, type: "Stock In", qty: it.qty, reference: ref, created_at: new Date().toISOString() });
    }
  }
}

function readRawBody(req) {
  return new Promise(resolve => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

function readBody(req) {
  return new Promise(resolve => {
    let data = "";
    req.on("data", c => data += c);
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
  });
}
function json(res, code, obj) {
  const hdrs = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" };
  if (code === 204) {
    res.writeHead(204, hdrs);
    return res.end();
  }
  res.writeHead(code, { "Content-Type": "application/json", ...hdrs });
  res.end(JSON.stringify(obj));
}
function getAuthUser(req) {
  const tok = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return tokens[tok] || null;
}

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 200, {});
  const hostHeader = req.headers.host || `127.0.0.1:${PORT}`;
  const u = new URL(req.url || "/", `http://${hostHeader}`);
  const urlPath = u.pathname;

  if (urlPath === "/js/env.js") {
    res.writeHead(200, { "Content-Type": "application/javascript", "Cache-Control": "no-store" });
    return res.end(`window.__MGH_ENV__ = { SUPABASE_URL: window.location.origin, SUPABASE_ANON_KEY: "beta-isolated-anon-key" };\n`);
  }

  if (urlPath === "/auth/v1/token" && req.method === "POST") {
    const body = await readBody(req);
    const usr = users[String(body.email || "").toLowerCase()];
    if (!usr || body.password !== usr.pass) return json(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials" });
    const tok = usr.tok;
    return json(res, 200, { access_token: tok, token_type: "bearer", expires_in: 3600, refresh_token: tok, user: { id: usr.id, email: usr.email, user_metadata: { full_name: usr.full_name } } });
  }
  if (urlPath === "/auth/v1/user") {
    const usr = getAuthUser(req);
    if (!usr) return json(res, 401, { message: "Not authenticated" });
    return json(res, 200, { id: usr.id, email: usr.email, user_metadata: { full_name: usr.full_name } });
  }
  if (urlPath === "/auth/v1/logout") return json(res, 204, {});

  if (LATENCY_MS > 0 && (urlPath.startsWith("/rest/v1/") || urlPath.startsWith("/storage/"))) {
    await new Promise(r => setTimeout(r, LATENCY_MS));
  }

  if (urlPath.startsWith("/storage/v1/object/")) {
    const usr = getAuthUser(req);
    if (urlPath.startsWith("/storage/v1/object/sign/merchant-payment-qr/")) {
      const objPath = decodeURIComponent(urlPath.replace("/storage/v1/object/sign/merchant-payment-qr/", ""));
      if (req.method === "POST") {
        if (!usr) return json(res, 401, { message: "Authentication required" });
        const body = await readBody(req);
        const expiresIn = Math.max(1, Number(body.expiresIn || 600));
        const tok = crypto.randomBytes(16).toString("hex");
        signTokens.set(tok, { bucket: "merchant-payment-qr", path: objPath, exp: Date.now() + expiresIn * 1000 });
        return json(res, 200, { signedURL: `/object/sign/merchant-payment-qr/${objPath}?token=${tok}` });
      }
      if (req.method === "GET") {
        const tok = u.searchParams.get("token") || "";
        const entry = signTokens.get(tok);
        if (!entry || entry.bucket !== "merchant-payment-qr" || entry.path !== objPath || Date.now() > entry.exp) {
          return json(res, 400, { error: "InvalidJWT", message: "Signed URL expired or invalid" });
        }
        const stored = dbMerchantQrFiles.get(objPath);
        if (!stored) { res.writeHead(404); return res.end("Not found"); }
        res.writeHead(200, { "Content-Type": stored.type, "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
        return res.end(stored.buf);
      }
    }
    if (urlPath.startsWith("/storage/v1/object/merchant-payment-qr/")) {
      const objPath = decodeURIComponent(urlPath.replace("/storage/v1/object/merchant-payment-qr/", ""));
      if (req.method === "GET") return json(res, 403, { message: "Access denied: signed URL required" });
      if (req.method === "POST" || req.method === "PUT") {
        if (!usr) return json(res, 401, { message: "Authentication required" });
        if (usr.role !== "admin") return json(res, 403, { message: "Forbidden: only administrators can upload merchant QR images" });
        const raw = await readRawBody(req);
        const { buf, cleanType } = parseUploadedImage(req, raw);
        if (buf.length > 5242880) return json(res, 413, { message: "QR image must be 5 MB or smaller" });
        if (!["image/jpeg", "image/png", "image/webp"].includes(cleanType)) return json(res, 415, { message: "Only JPG, PNG, or WEBP images are allowed" });
        dbMerchantQrFiles.set(objPath, { buf, type: cleanType, size: buf.length, owner: usr.id });
        return json(res, 200, { Key: `merchant-payment-qr/${objPath}` });
      }
    }
    if (urlPath.startsWith("/storage/v1/object/sign/payment-proofs/")) {
      const objPath = decodeURIComponent(urlPath.replace("/storage/v1/object/sign/payment-proofs/", ""));
      if (req.method === "POST") {
        if (!usr) return json(res, 401, { message: "Authentication required" });
        const ownerId = objPath.split("/")[0];
        if (usr.role !== "admin" && usr.role !== "staff" && usr.id !== ownerId) return json(res, 403, { message: "Access denied" });
        const body = await readBody(req);
        const expiresIn = Math.max(1, Number(body.expiresIn || 600));
        const tok = crypto.randomBytes(16).toString("hex");
        signTokens.set(tok, { path: objPath, exp: Date.now() + expiresIn * 1000 });
        return json(res, 200, { signedURL: `/object/sign/payment-proofs/${objPath}?token=${tok}` });
      }
      if (req.method === "GET") {
        const tok = u.searchParams.get("token") || "";
        const entry = signTokens.get(tok);
        if (!entry || entry.path !== objPath || Date.now() > entry.exp) {
          return json(res, 400, { error: "InvalidJWT", message: "Signed URL expired or invalid" });
        }
        const stored = dbProofFiles.get(objPath);
        if (!stored) { res.writeHead(404); return res.end("Not found"); }
        res.writeHead(200, { "Content-Type": stored.type, "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
        return res.end(stored.buf);
      }
    }
    if (urlPath.startsWith("/storage/v1/object/payment-proofs/")) {
      const objPath = decodeURIComponent(urlPath.replace("/storage/v1/object/payment-proofs/", ""));
      if (req.method === "GET") return json(res, 403, { message: "Access denied: signed URL required" });
      if (req.method === "POST" || req.method === "PUT") {
        if (!usr) return json(res, 401, { message: "Authentication required" });
        const folderOwner = objPath.split("/")[0];
        if (folderOwner !== usr.id) return json(res, 403, { message: "Forbidden: proof path must start with user ID" });
        if (dbProofFiles.has(objPath)) return json(res, 409, { message: "The resource already exists" });
        const raw = await readRawBody(req);
        const { buf, cleanType } = parseUploadedImage(req, raw);
        if (buf.length > 5242880) return json(res, 413, { message: "Proof image must be 5 MB or smaller" });
        if (!["image/jpeg", "image/png", "image/webp"].includes(cleanType)) return json(res, 415, { message: "Only JPG, PNG, or WEBP images are allowed" });
        dbProofFiles.set(objPath, { buf, type: cleanType, size: buf.length, owner: usr.id });
        return json(res, 200, { Key: `payment-proofs/${objPath}` });
      }
    }
  }

  if (urlPath.startsWith("/rest/v1/")) {
    const table = urlPath.replace("/rest/v1/", "");
    const usr = getAuthUser(req);
    if (req.method === "GET" && FAIL_TABLES.has(table)) {
      return json(res, 500, { message: "Injected failure" });
    }
    const body = (req.method === "POST" || req.method === "PATCH") ? await readBody(req) : {};
    const single = (req.headers.accept || "").includes("vnd.pgrst.object+json");

    if (table === "profiles") {
      const idEq = u.searchParams.get("id")?.replace("eq.", "");
      const list = Object.values(users).map(({ pass, ...safe }) => safe).filter(x => !idEq || x.id === idEq);
      return json(res, 200, (single || idEq) ? (list[0] || null) : list);
    }
    if (table === "products") {
      if (req.method === "GET") return json(res, 200, dbProducts);
      if (req.method === "PATCH") {
        if (!usr || usr.role !== "admin") return json(res, 403, { message: "Only admins can edit products" });
        const idEq = Number(u.searchParams.get("id")?.replace("eq.", ""));
        const idx = dbProducts.findIndex(p => p.id === idEq);
        if (idx >= 0) dbProducts[idx] = { ...dbProducts[idx], ...body };
        return json(res, 200, single ? dbProducts[idx] : [dbProducts[idx]]);
      }
    }
    if (table === "rpc/admin_initialize_color_variants") {
      if (usr?.role !== "admin") return json(res,403,{message:"Admin only"});
      const product = dbProducts.find(p=>p.id===body.p_product_id);
      if (!product || dbVariants.some(v=>v.product_id===product.id)) return json(res,409,{message:"Reload the product"});
      const rows = body.p_variants, colors=body.p_product.colors;
      if (!rows.length || rows.length!==colors.length ||
          !colors.every(c=>rows.some(v=>v.attributes?.color===c && v.is_active)) ||
          rows.some(v=>!v.sku || !v.variant_label || !Number.isInteger(v.stock) || v.stock<0 || v.price<0 || dbVariants.some(x=>x.sku===v.sku)) ||
          new Set(rows.map(v=>v.sku)).size!==rows.length ||
          rows.reduce((total,v)=>total+v.stock,0)!==product.stock)
        return json(res,400,{message:"Invalid color counts or SKUs"});
      Object.assign(product,body.p_product,{id:product.id,stock:product.stock});
      dbVariants.push(...rows.map(v=>({...v,id:nextVariantId++,product_id:product.id})));
      return json(res,200,rows.length);
    }
    if (table === "rpc/admin_update_catalogue_product") {
      if (usr?.role!=="admin") return json(res,403,{message:"Administrator access required"});
      const product=dbProducts.find(p=>p.id===body.p_product_id);
      if(!product)return json(res,404,{message:"Product unavailable"});
      const existing=dbVariants.filter(v=>v.product_id===product.id);
      const actual=Object.fromEntries(existing.map(v=>[v.id,v.stock]));
      if(body.p_expected.stock!==product.stock||JSON.stringify(body.p_expected.variants)!==JSON.stringify(actual)) {
        return json(res,409,{message:"Inventory changed while this product was open"});
      }
      const variants=body.p_variants;
      if(variants.some(v=>v.id&&!existing.some(row=>row.id===v.id))||
        variants.some(v=>dbVariants.some(row=>row.sku===v.sku&&row.id!==v.id))||
        new Set(variants.map(v=>v.sku.toLowerCase())).size!==variants.length) {
        return json(res,400,{message:"Variant IDs or SKUs are invalid"});
      }
      for(const row of existing)if(!variants.some(v=>v.id===row.id))row.is_active=false;
      for(const row of variants){
        const old=existing.find(v=>v.id===row.id);
        if(old)Object.assign(old,row);
        else dbVariants.push({...row,id:nextVariantId++,product_id:product.id});
      }
      Object.assign(product,body.p_product,{id:product.id});
      if(existing.length||variants.length)product.stock=dbVariants.filter(v=>v.product_id===product.id&&v.is_active).reduce((sum,v)=>sum+v.stock,0);
      return json(res,200,{});
    }
    if (table === "product_variants") {
      if (req.method === "GET") return json(res, 200, dbVariants);
      if (req.method === "DELETE") {
        if (!usr || usr.role !== "admin") return json(res, 403, { message: "Admin only" });
        const idIn = u.searchParams.get("id")?.match(/\(([^)]+)\)/)?.[1]?.split(",").map(Number) || [];
        dbVariants = dbVariants.filter(v => !idIn.includes(v.id));
        return json(res, 200, []);
      }
      if (req.method === "PATCH" || req.method === "POST") {
        if (!usr || usr.role !== "admin") return json(res, 403, { message: "Admin only" });
        const idEq = Number(u.searchParams.get("id")?.replace("eq.", ""));
        if (req.method === "PATCH" && idEq) {
          const idx = dbVariants.findIndex(v => v.id === idEq);
          if (idx >= 0) dbVariants[idx] = { ...dbVariants[idx], ...body };
          return json(res, 200, dbVariants[idx] || {});
        }
        const nv = { ...body, id: nextVariantId++ };
        dbVariants.push(nv);
        return json(res, 201, nv);
      }
    }
    if (table === "stock_movements") return json(res, 200, dbMovements);
    if (table === "cart_items") {
      if (req.method === "GET") return json(res, 200, dbCart.filter(c => !usr || c.user_id === usr.id));
      if (req.method === "POST") { dbCart.push({ id: Date.now(), user_id: usr?.id, ...body }); return json(res, 201, dbCart); }
      if (req.method === "DELETE") { dbCart = dbCart.filter(c => c.user_id !== usr?.id); return json(res, 200, []); }
    }
    if (table === "addresses") {
      if (req.method === "GET") return json(res, 200, dbAddresses.filter(a => a.user_id === usr?.id));
      if (req.method === "POST") { const na = { id: Date.now(), ...body }; dbAddresses.push(na); return json(res, 201, single ? na : [na]); }
    }
    if (table === "wishlist_items") {
      if (req.method === "GET") return json(res, 200, dbWishlist.filter(w => w.user_id === usr?.id));
      if (req.method === "POST") { dbWishlist.push(body); return json(res, 201, body); }
      if (req.method === "DELETE") {
        const pid = Number(u.searchParams.get("product_id")?.replace("eq.", ""));
        dbWishlist = dbWishlist.filter(w => !(w.user_id === usr?.id && w.product_id === pid));
        return json(res, 200, []);
      }
    }
    if (table === "installation_bookings") {
      if (req.method === "GET") return json(res, 200, (usr?.role === "admin" || usr?.role === "staff") ? dbBookings : dbBookings.filter(b => b.user_id === usr?.id));
      if (req.method === "POST") {
        const clash = dbBookings.some(b => b.preferred_date === body.preferred_date && b.preferred_slot === body.preferred_slot && b.status !== "Cancelled");
        if (clash) return json(res, 409, { message: "Selected slot is already booked" });
        const nb = { id: Date.now(), created_at: new Date().toISOString(), ...body };
        dbBookings.unshift(nb);
        return json(res, 201, single ? nb : [nb]);
      }
      if (req.method === "PATCH") {
        const idEq = Number(u.searchParams.get("id")?.replace("eq.", ""));
        const bk = dbBookings.find(b => b.id === idEq);
        if (bk) Object.assign(bk, body);
        return json(res, 200, single ? bk : [bk]);
      }
    }
    if (["verified_product_costs","order_item_cost_snapshots","operating_expenses","suppliers","purchase_orders","rpc/receive_purchase_order"].includes(table)) {
      if (usr?.role !== "admin") return json(res,403,{message:"Administrator access required"});
      if (table === "verified_product_costs") {
        if (req.method === "GET") return json(res,200,[...v30Costs].map(([product_id,unit_cost])=>({product_id,unit_cost})));
        const id = Number(body.product_id || u.searchParams.get("product_id")?.replace("eq.",""));
        const cost = Number(body.unit_cost);
        if (!dbProducts.some(p=>p.id===id)||!Number.isFinite(cost)||cost<0) return json(res,400,{message:"Invalid verified cost"});
        v30Costs.set(id,cost);
        return json(res,201,{});
      }
      if (table === "order_item_cost_snapshots") {
        if (req.method !== "GET") return json(res,405,{message:"Snapshots are read-only"});
        return json(res,200,[...v30CostSnapshots].map(([order_item_id,unit_cost])=>({order_item_id,unit_cost})));
      }
      if (table === "operating_expenses") {
        if (req.method === "GET") return json(res,200,dbExpenses);
        if (!body.category?.trim()||!body.description?.trim()||Number(body.amount)<=0) return json(res,400,{message:"Enter a valid expense"});
        dbExpenses.unshift({id:v30Sequence++,...body});
        return json(res,201,{});
      }
      if (table === "suppliers") {
        if (req.method === "GET") return json(res,200,v30Suppliers);
        if (!body.name?.trim()) return json(res,400,{message:"Supplier name required"});
        const supplier=v30Suppliers.find(row=>row.id===Number(u.searchParams.get("id")?.replace("eq.","")));
        if (req.method==="PATCH"&&supplier) Object.assign(supplier,body);
        if (req.method==="POST") v30Suppliers.push({...body,id:v30Sequence++});
        return json(res,201,{});
      }
      if (table === "purchase_orders") {
        if (req.method==="GET") return json(res,200,v30PurchaseOrders);
        const supplier_id=Number(body.supplier_id),product_id=Number(body.product_id),variant_id=Number(body.variant_id)||null;
        const quantity=Number(body.quantity);
        const product=dbProducts.find(row=>row.id===product_id);
        const variants=dbVariants.filter(row=>row.product_id===product_id);
        const variantMatches=variant_id?variants.some(row=>row.id===variant_id&&row.is_active):!variants.length&&!product?.colors?.length;
        if (!product||!variantMatches||!Number.isInteger(quantity)||quantity<1||!v30Suppliers.some(row=>row.id===supplier_id)) {
          return json(res,400,{message:"Enter a supplier, product, and positive quantity"});
        }
        v30PurchaseOrders.unshift({id:v30Sequence++,supplier_id,product_id,variant_id,quantity,created_at:new Date().toISOString(),received_at:null});
        return json(res,201,{});
      }
      const order=v30PurchaseOrders.find(row=>row.id===Number(body.p_order_id));
      if (!order) return json(res,404,{message:"Purchase order unavailable"});
      if (order.received_at) return json(res,200,false);
      const product=dbProducts.find(row=>row.id===order.product_id);
      const variant=dbVariants.find(row=>row.id===order.variant_id);
      if (!product||(order.variant_id&&!variant?.is_active))return json(res,400,{message:"Product selection is unavailable"});
      if (variant) {
        variant.stock+=order.quantity;
        product.stock=dbVariants.filter(row=>row.product_id===product.id&&row.is_active).reduce((sum,row)=>sum+row.stock,0);
      } else product.stock+=order.quantity;
      order.received_at=new Date().toISOString();
      dbMovements.unshift({id:v30Sequence++,product_id:product.id,product_name:product.name,variant_id:variant?.id||null,
        variant_label:variant?.variant_label||"",qty:order.quantity,type:"Stock In",reference:"PO-"+order.id,created_at:order.received_at});
      return json(res,200,true);
    }
    if (table === "expenses") {
      if (req.method === "GET") return json(res, 200, dbExpenses);
      if (req.method === "POST") { const ex = { id: Date.now(), ...body }; dbExpenses.unshift(ex); return json(res, 201, single ? ex : [ex]); }
    }
    if (table === "payment_verification_logs") {
      if (!usr) return json(res, 401, { message: "Authentication required" });
      const oidEq = u.searchParams.get("order_id")?.replace("eq.", "");
      const list = dbProofLogs.filter(l => !oidEq || String(l.order_id) === String(oidEq));
      if (usr.role !== "admin" && usr.role !== "staff") {
        const myIds = new Set(dbOrders.filter(o => o.user_id === usr.id).map(o => String(o.id)));
        return json(res, 200, list.filter(l => myIds.has(String(l.order_id))));
      }
      return json(res, 200, list);
    }
    if (table === "orders") {
      if (req.method === "GET") {
        const codeEq = u.searchParams.get("order_code")?.replace("eq.", "");
        const list = ((usr?.role === "admin" || usr?.role === "staff") ? dbOrders : dbOrders.filter(o => o.user_id === usr?.id))
          .filter(o => !codeEq || o.order_code === codeEq)
          .map(o => ({ ...o, order_items: dbOrderItems.filter(oi => oi.order_id === o.id) }));
        return json(res, 200, single ? (list[0] || null) : list);
      }
      if (req.method === "PATCH") {
        if (!usr || (usr.role !== "admin" && usr.role !== "staff")) return json(res, 403, { message: "Only authorized staff or admin can modify order or payment status" });
        const idEq = Number(u.searchParams.get("id")?.replace("eq.", ""));
        const ord = dbOrders.find(o => o.id === idEq);
        if (!ord) return json(res, 404, { message: "Order not found" });
        if (body.payment_method !== undefined && body.payment_method !== ord.payment_method) return json(res,400,{message:"Payment method cannot be changed after checkout"});
        if (body.status==="Cancelled" && ord.status!=="Cancelled" && ord.payment_status==="Paid")
          return json(res,400,{message:"Cancelling a paid order requires the authorized refund workflow with a reason"});
        if ((body.status||ord.status)==="Cancelled" && body.payment_status==="Paid" && ord.payment_status!=="Paid")
          return json(res,400,{message:"Cannot collect payment on a cancelled order"});
        const wasCancelled = ord.status === "Cancelled";
        if (wasCancelled && body.status && body.status !== "Cancelled") return json(res, 400, { message: "Cancelled orders cannot be reopened; please create a new order" });
        if (!wasCancelled && body.status === "Cancelled" && (ord.status === "Shipped" || ord.status === "Delivered")) {
          return json(res, 400, { message: "Shipped or Delivered orders cannot be cancelled directly; process a return instead" });
        }
        const isPrepaid = !/^Cash on Delivery/i.test(ord.payment_method || "");
        if ((body.total !== undefined && Number(body.total) !== Number(ord.total)) ||
            (body.subtotal !== undefined && Number(body.subtotal) !== Number(ord.subtotal)) ||
            (body.delivery_fee !== undefined && Number(body.delivery_fee) !== Number(ord.delivery_fee))) {
          return json(res, 400, { message: "Order amounts cannot be modified after checkout" });
        }
        if (isPrepaid && body.payment_status && body.payment_status !== ord.payment_status && ["Paid", "Rejected"].includes(body.payment_status)) {
          return json(res, 400, { message: "Prepaid payments must be approved or rejected through payment verification" });
        }
        if (body.payment_status && body.payment_status !== ord.payment_status && ["Refund Pending", "Refunded"].includes(body.payment_status)) {
          return json(res, 400, { message: "Refunds must be processed through the authorized refund workflow with a reason" });
        }
        if (body.payment_status && body.payment_status !== ord.payment_status) {
          if (["Refunded", "Cancelled"].includes(ord.payment_status)) {
            return json(res, 400, { message: `Payment status ${ord.payment_status} is final and cannot be changed to ${body.payment_status}` });
          }
          if (ord.payment_status === "Refund Pending" && body.payment_status !== "Refunded") {
            return json(res, 400, { message: "Refund Pending orders can only transition to Refunded" });
          }
          if (body.payment_status === "Refund Pending" && ord.payment_status !== "Paid") {
            return json(res, 400, { message: `Only Paid orders can enter Refund Pending (current: ${ord.payment_status})` });
          }
          if (body.payment_status === "Refunded" && ord.payment_status !== "Refund Pending") {
            return json(res, 400, { message: `Refunded status requires Refund Pending first (Paid -> Refund Pending -> Refunded, current: ${ord.payment_status})` });
          }
          if (ord.payment_status === "Paid" && body.payment_status !== "Refund Pending") {
            return json(res, 400, { message: `Paid orders can only transition to Refund Pending (current transition: ${ord.payment_status} -> ${body.payment_status})` });
          }
          if (isPrepaid && body.payment_status === "Unpaid") {
            return json(res, 400, { message: "Prepaid orders cannot revert to Unpaid" });
          }
          if (ord.payment_status === "Rejected" && !["Pending", "Cancelled"].includes(body.payment_status)) {
            return json(res, 400, { message: "Rejected orders can only transition to Pending (via resubmission) or Cancelled" });
          }
          if (!isPrepaid && ["Unpaid", "Pending"].includes(ord.payment_status) && !["Paid", "Cancelled"].includes(body.payment_status)) {
            return json(res, 400, { message: `COD orders with status ${ord.payment_status} can only transition to Paid or Cancelled` });
          }
        }
        const nextPayStatus = body.payment_status || ord.payment_status;
        if (body.status && body.status !== ord.status && ["Processing", "Shipped", "Delivered"].includes(body.status)) {
          if (isPrepaid && nextPayStatus !== "Paid") {
            return json(res, 400, { message: `Prepaid orders must have payment approved (Paid) before moving to ${body.status}` });
          }
          if (["Refund Pending", "Refunded", "Cancelled"].includes(nextPayStatus)) {
            return json(res, 400, { message: `Orders with payment status ${nextPayStatus} cannot proceed to ${body.status}` });
          }
        }
        const prevPay = ord.payment_status;
        Object.assign(ord, body);
        if (ord.payment_status !== prevPay) {
          if (ord.payment_status === "Paid" && !ord.payment_verified_at) ord.payment_verified_at = new Date().toISOString();
          else if (["Pending", "Unpaid", "Rejected", "Cancelled"].includes(ord.payment_status)) ord.payment_verified_at = null;
        }
        if (!wasCancelled && body.status === "Cancelled") {
          if (prevPay === "Paid" && ord.payment_status === "Paid") ord.payment_status = "Refund Pending";
          else if ((prevPay === "Pending" || prevPay === "Unpaid") && ord.payment_status === prevPay) ord.payment_status = "Cancelled";
          restockCancelledOrder(ord);
        }
        const fullOrd = { ...ord, order_items: dbOrderItems.filter(oi => oi.order_id === ord.id) };
        return json(res, 200, single ? fullOrd : [fullOrd]);
      }
    }
    if (table === "merchant_payment_settings") {
      if (!usr) return json(res, 401, { message: "Authentication required" });
      if (req.method === "GET") return json(res, 200, dbMerchantPaySettings);
      if (req.method === "POST" || req.method === "PATCH") {
        if (usr.role !== "admin") return json(res, 403, { message: "Only administrators can modify merchant payment details" });
        const row = dbMerchantPaySettings.find(x => x.method === body.method);
        if (!row) return json(res, 400, { message: "Invalid payment method" });
        Object.assign(row, {
          is_enabled: body.is_enabled !== undefined ? Boolean(body.is_enabled) : row.is_enabled,
          recipient_name: String(body.recipient_name ?? row.recipient_name).trim().slice(0, 120),
          account_identifier: String(body.account_identifier ?? row.account_identifier).trim().slice(0, 120),
          instructions: String(body.instructions ?? row.instructions).trim().slice(0, 600),
          qr_image_path: String(body.qr_image_path ?? row.qr_image_path).trim().slice(0, 300),
          updated_by: usr.id,
          updated_at: new Date().toISOString()
        });
        return json(res, 200, single ? row : [row]);
      }
    }
    if (table === "rpc/admin_upsert_merchant_payment_setting") {
      if (!usr || usr.role !== "admin") return json(res, 403, { message: "Only administrators can manage merchant payment settings" });
      const row = dbMerchantPaySettings.find(x => x.method === body.p_method);
      if (!row) return json(res, 400, { message: "Unsupported payment method" });
      const acct = String(body.p_account_identifier || "").trim().slice(0, 120);
      if (row.method === "PayPal" && acct && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(acct)) {
        return json(res, 400, { message: "PayPal recipient account must be a valid email address" });
      }
      const qrPath = String(body.p_qr_image_path || "").trim().slice(0, 300);
      if (qrPath) {
        const storedQr = dbMerchantQrFiles.get(qrPath);
        if (!storedQr || !qrPath.startsWith(row.method + "/")) {
          return json(res, 400, { message: "Merchant QR image not found or invalid" });
        }
      }
      row.is_enabled = body.p_is_enabled !== undefined ? Boolean(body.p_is_enabled) : true;
      row.recipient_name = String(body.p_recipient_name || "").trim().slice(0, 120);
      row.account_identifier = acct;
      row.instructions = String(body.p_instructions || "").trim().slice(0, 600);
      row.qr_image_path = qrPath;
      row.updated_by = usr.id;
      row.updated_at = new Date().toISOString();
      return json(res, 200, row);
    }
    if (table === "rpc/get_booked_slots") {
      const slots = dbBookings.filter(b => b.preferred_date === body.p_date && b.status !== "Cancelled").map(b => ({ preferred_slot: b.preferred_slot }));
      return json(res, 200, slots);
    }
    if (table === "rpc/record_stock_movement") {
      if (!usr || (usr.role !== "admin" && usr.role !== "staff")) return json(res, 403, { message: "Staff or Admin access required" });
      const p = dbProducts.find(x => x.id === Number(body.p_product_id));
      const qty = Number(body.p_qty);
      if (!p || qty <= 0) return json(res, 400, { message: "Quantity must be positive" });
      if (body.p_type === "Stock Out" && p.stock < qty) return json(res, 400, { message: "Insufficient product stock for Stock Out" });
      p.stock += (body.p_type === "Stock In" ? qty : -qty);
      dbMovements.unshift({ id: Date.now(), product_id: p.id, variant_id: null, variant_label: "", product_name: p.name, type: body.p_type, qty, reference: body.p_reference || "", created_at: new Date().toISOString() });
      return json(res, 200, p.stock);
    }
    if (table === "rpc/track_order_public") {
      const code = String(body.p_order_code || "").trim().replace(/^#/, "");
      const ord = dbOrders.find(o => o.order_code.toLowerCase() === code.toLowerCase());
      if (!ord) return json(res, 200, []);
      return json(res, 200, [{ order_code: ord.order_code, status: ord.status, payment_method: ord.payment_method, total: ord.total, created_at: ord.created_at }]);
    }
    if (table === "rpc/place_order_secure") {
      if (!usr) return json(res, 401, { message: "Authentication required" });
      const existing = body.p_idempotency_key ? dbOrders.find(o => o.user_id === usr.id && o.idempotency_key === body.p_idempotency_key) : null;
      if (existing) return json(res, 200, [{ order_id: existing.id, order_code: existing.order_code, total: existing.total }]);
      const items = Array.isArray(body.p_items) ? body.p_items : [];
      if (!items.length) return json(res, 400, { message: "Cart is empty" });

      const payMethod = String(body.p_payment_method || "Cash on Delivery").trim();
      if (/(cardNumber|cvv|cardCvv)/i.test(payMethod)) {
        return json(res, 400, { message: "Direct card credentials are not permitted" });
      }
      const isCod = /^Cash on Delivery(\s|\(|$)/i.test(payMethod);
      const payRef = String(body.p_payment_reference || "").trim();
      const payProof = String(body.p_payment_proof_path || "").trim();
      if (!isCod) {
        const walletKey = /^GCash(\s|\(|$)/i.test(payMethod) ? "GCash" : /^PayPal(\s|\(|$)/i.test(payMethod) ? "PayPal" : /^MariBank(\s|\(|$)/i.test(payMethod) ? "MariBank" : "";
        if (!walletKey) return json(res, 400, { message: `Unsupported or invalid payment method: ${payMethod}` });
        const walletCfg = dbMerchantPaySettings.find(x => x.method === walletKey);
        if (!walletCfg || walletCfg.is_enabled === false) {
          return json(res, 400, { message: `${walletKey} payment method is currently disabled` });
        }
        if (!payRef) return json(res, 400, { message: "Transaction reference number is required for online wallet payments" });
        if (!payProof) return json(res, 400, { message: "Proof of payment image is required for online wallet payments" });
        if (!payProof.startsWith(usr.id + "/")) return json(res, 403, { message: "Invalid payment proof ownership" });
        if (!/\.(jpe?g|png|webp)$/i.test(payProof)) return json(res, 400, { message: "Invalid payment proof file type" });
        const storedProof = dbProofFiles.get(payProof);
        if (!storedProof || storedProof.size <= 0 || storedProof.size > 5242880 || !["image/jpeg", "image/png", "image/webp"].includes(storedProof.type)) {
          return json(res, 400, { message: "Payment proof file not found or invalid (JPG/PNG/WEBP, max 5 MB)" });
        }
        const refLow = payRef.toLowerCase();
        const dupRef = dbOrders.some(o => (o.payment_reference || "").trim().toLowerCase() === refLow) ||
          dbProofLogs.some(l => (l.payment_reference || "").trim().toLowerCase() === refLow);
        if (dupRef) return json(res, 409, { message: "Duplicate transaction reference number: this reference has already been used" });
        const dupProof = dbOrders.some(o => o.payment_proof_path === payProof) ||
          dbProofLogs.some(l => l.payment_proof_path === payProof);
        if (dupProof) return json(res, 409, { message: "This payment proof image was already submitted" });
      }

      const resolvedItems = [];
      let subtotal = 0;
      for (const it of items) {
        const p = dbProducts.find(x => x.id === Number(it.product_id));
        if (!p) return json(res, 400, { message: "Product not found" });
        if (p.catalog_warning) return json(res, 400, { message: p.catalog_warning });
        const v = it.variant_id ? dbVariants.find(x => x.id === Number(it.variant_id) && x.product_id === p.id && x.is_active !== false) : null;
        const unitPrice = v ? v.price : p.price;
        const qty = Number(it.qty || 0);
        if (!Number.isInteger(qty) || qty <= 0) return json(res, 400, { message: "Invalid item quantity" });
        if (v) {
          if (v.stock < qty) return json(res, 400, { message: `Only ${v.stock} left in stock for ${p.name} (${v.variant_label})` });
        } else {
          if (p.colors.length) return json(res, 400, { message: `Product ${p.name} (${p.sku}) requires verified per-color variant stock before purchase` });
          if (p.stock < qty) return json(res, 400, { message: `Only ${p.stock} left in stock for ${p.name}` });
        }
        subtotal += unitPrice * qty;
        resolvedItems.push({ p, v, qty, unitPrice, color: it.color || v?.variant_label || "", variant_label: it.variant_label || v?.variant_label || "" });
      }

      const newItems = [];
      for (const ri of resolvedItems) {
        if (ri.v) {
          ri.v.stock -= ri.qty;
          ri.p.stock = dbVariants.filter(x => x.product_id === ri.p.id && x.is_active !== false).reduce((s, x) => s + x.stock, 0);
        } else {
          ri.p.stock -= ri.qty;
        }
        newItems.push({ id: Date.now() + newItems.length, order_id: nextOrderId, product_id: ri.p.id, variant_id: ri.v?.id || null, product_name: ri.p.name, sku: ri.v?.sku || ri.p.sku, color: ri.color, variant_label: ri.variant_label, qty: ri.qty, price: ri.unitPrice });
      }

      const discount = String(body.p_discount_code || "").toUpperCase() === "RIDEON10" ? Math.round(subtotal * 0.1) : 0;
      const delivery = (subtotal - discount) >= 1500 ? 0 : 49;
      const total = Math.max(0, subtotal - discount + delivery);
      const code = "MGH-" + nextOrderId;
      const payStatus = isCod ? "Unpaid" : "Pending";
      const ord = { id: nextOrderId++, order_code: code, user_id: usr.id, customer_name: body.p_customer_name, customer_email: body.p_customer_email, customer_phone: body.p_customer_phone, delivery_address: body.p_delivery_address, payment_method: payMethod, payment_status: payStatus, payment_reference: isCod ? "" : payRef, payment_proof_path: isCod ? "" : payProof, payment_rejection_reason: "", payment_reviewed_by: null, payment_reviewer_name: "", payment_reviewed_at: null, payment_verified_at: null, status: "Pending", subtotal: Math.max(0, subtotal - discount), discount, delivery_fee: delivery, total, idempotency_key: body.p_idempotency_key, created_at: new Date().toISOString() };
      dbOrders.unshift(ord);
      dbOrderItems.push(...newItems);
      for (const item of newItems) {
        if(v30Costs.has(item.product_id))v30CostSnapshots.set(item.id,v30Costs.get(item.product_id));
      }
      for (const it of newItems) dbMovements.push({id:it.id,product_id:it.product_id,variant_id:it.variant_id,qty:it.qty,type:"Stock Out",reference:code,created_at:ord.created_at});
      if (!isCod) {
        dbProofLogs.unshift({ id: Date.now(), order_id: ord.id, order_code: ord.order_code, action: "Submitted", payment_method: payMethod, payment_reference: payRef, payment_proof_path: payProof, reason: "", actor_id: usr.id, actor_name: usr.full_name, created_at: new Date().toISOString() });
      }
      dbCart = dbCart.filter(c => c.user_id !== usr.id);
      return json(res, 200, [{ order_id: ord.id, order_code: ord.order_code, total: ord.total }]);
    }
    if (table === "rpc/staff_review_payment") {
      if (!usr || (usr.role !== "admin" && usr.role !== "staff")) return json(res, 403, { message: "Only authorized staff or admin can approve or reject payments" });
      const ord = dbOrders.find(o => o.id === Number(body.p_order_id));
      if (!ord) return json(res, 404, { message: "Order not found" });
      if (ord.status === "Cancelled") return json(res, 400, { message: "Cancelled orders cannot be reviewed" });
      if (/^Cash on Delivery/i.test(ord.payment_method || "")) return json(res, 400, { message: "Cash on Delivery orders do not use proof verification" });
      if (ord.payment_status !== "Pending") return json(res, 409, { message: `Payment was already reviewed (current status: ${ord.payment_status})` });
      const decision = body.p_decision;
      if (decision !== "Approved" && decision !== "Rejected") return json(res, 400, { message: "Invalid payment review decision" });
      const reason = String(body.p_reason || "").trim();
      if (!ord.payment_proof_path && !reason) return json(res, 400, { message: "Manual verification note is required for legacy orders without an uploaded proof" });
      if (decision === "Rejected" && !reason) return json(res, 400, { message: "Rejection reason is required when rejecting a payment" });
      const nowIso = new Date().toISOString();
      ord.payment_status = decision === "Approved" ? "Paid" : "Rejected";
      ord.payment_reviewed_by = usr.id;
      ord.payment_reviewer_name = usr.full_name;
      ord.payment_reviewed_at = nowIso;
      ord.payment_verified_at = decision === "Approved" ? nowIso : null;
      ord.payment_rejection_reason = decision === "Rejected" ? reason : "";
      const logReason = !ord.payment_proof_path ? `[Legacy Manual Verification] ${reason}` : reason;
      dbProofLogs.unshift({ id: Date.now(), order_id: ord.id, order_code: ord.order_code, action: decision, payment_method: ord.payment_method, payment_reference: ord.payment_reference, payment_proof_path: ord.payment_proof_path, reason: logReason, actor_id: usr.id, actor_name: usr.full_name, created_at: nowIso });
      return json(res, 200, { ok: true, order_id: ord.id, payment_status: ord.payment_status });
    }
    if (table === "rpc/staff_process_refund") {
      if (!usr || (usr.role !== "admin" && usr.role !== "staff")) return json(res, 403, { message: "Only authorized staff or admin can process refunds" });
      const target = body.p_target_status;
      const reason = String(body.p_reason || "").trim();
      if(reason.length>300) return json(res,400,{message:"Refund reason cannot exceed 300 characters"});
      if (target !== "Refund Pending" && target !== "Refunded") return json(res, 400, { message: `Invalid refund target status: ${target}` });
      if (!reason) return json(res, 400, { message: "Refund reason or reference is required" });
      const ord = dbOrders.find(o => o.id === Number(body.p_order_id));
      if (!ord) return json(res, 404, { message: "Order not found" });
      if (target === "Refund Pending" && ord.payment_status !== "Paid") return json(res, 400, { message: `Only Paid orders can enter Refund Pending (current: ${ord.payment_status})` });
      if (target === "Refunded" && ord.payment_status !== "Refund Pending") return json(res, 400, { message: `Refunded status requires Refund Pending first (Paid -> Refund Pending -> Refunded, current: ${ord.payment_status})` });
      const nowIso = new Date().toISOString();
      if (body.p_expected_status && body.p_expected_status!==ord.status) return json(res,409,{message:"Order status changed"});
      if (body.p_cancel_order && ["Shipped","Delivered"].includes(ord.status)) return json(res,400,{message:"Cannot cancel a shipped or delivered order"});
      if (body.p_cancel_order && ord.status!=="Cancelled"){ord.status="Cancelled";restockCancelledOrder(ord)}
      if (body.p_notes!=null) ord.notes=body.p_notes;
      ord.payment_status = target;
      ord.payment_reviewed_by = usr.id;
      ord.payment_reviewer_name = usr.full_name;
      ord.payment_reviewed_at = nowIso;
      dbProofLogs.unshift({ id: Date.now(), order_id: ord.id, order_code: ord.order_code, action: target, payment_method: ord.payment_method, payment_reference: ord.payment_reference, payment_proof_path: ord.payment_proof_path, reason, actor_id: usr.id, actor_name: usr.full_name, created_at: nowIso });
      return json(res, 200, { ok: true, order_id: ord.id, payment_status: target });
    }
    if (table === "__beta_seed_legacy" && req.method === "POST") {
      if (!usr || (usr.role !== "admin" && usr.role !== "staff")) return json(res, 403, { message: "Admin or staff required" });
      const cust = users["beta.customer@motogearhub.test"];
      const oid = nextOrderId++;
      const ord = { id: oid, order_code: `MGH-LEG-${oid}`, user_id: cust.id, customer_name: cust.full_name, customer_email: cust.email, customer_phone: cust.phone, delivery_address: "123 Legacy St, Manila", payment_method: String(body.payment_method || "GCash"), payment_status: "Pending", payment_reference: "", payment_proof_path: "", payment_rejection_reason: "", payment_reviewed_by: null, payment_reviewer_name: "", payment_reviewed_at: null, payment_verified_at: null, status: "Pending", subtotal: 180, discount: 0, delivery_fee: 49, total: 229, idempotency_key: null, created_at: new Date().toISOString() };
      dbOrders.unshift(ord);
      dbOrderItems.push({ id: Date.now() + 9, order_id: oid, product_id: 1, variant_id: null, product_name: "Spark Plug CR7HSA", sku: "ENG-001", color: "", variant_label: "", qty: 1, price: 180 });
      return json(res, 201, ord);
    }
    if (table === "rpc/resubmit_payment_proof") {
      if (!usr) return json(res, 401, { message: "Authentication required" });
      const ord = dbOrders.find(o => o.id === Number(body.p_order_id) && o.user_id === usr.id);
      if (!ord) return json(res, 404, { message: "Order not found or access denied" });
      if (ord.payment_status !== "Rejected" || ord.status === "Cancelled") return json(res, 400, { message: "Only rejected, active orders can resubmit payment proof" });
      const ref = String(body.p_payment_reference || "").trim();
      const proof = String(body.p_payment_proof_path || "").trim();
      if (!ref || !proof) return json(res, 400, { message: "Transaction reference and proof image are required" });
      if (!proof.startsWith(usr.id + "/")) return json(res, 403, { message: "Invalid payment proof ownership" });
      if (!/\.(jpe?g|png|webp)$/i.test(proof)) return json(res, 400, { message: "Invalid payment proof file type" });
      const storedProof = dbProofFiles.get(proof);
      if (!storedProof || storedProof.size <= 0 || storedProof.size > 5242880 || !["image/jpeg", "image/png", "image/webp"].includes(storedProof.type)) {
        return json(res, 400, { message: "Payment proof file not found or invalid (JPG/PNG/WEBP, max 5 MB)" });
      }
      const refLow = ref.toLowerCase();
      const dupRef = dbOrders.some(o => o.id !== ord.id && (o.payment_reference || "").trim().toLowerCase() === refLow) ||
        dbProofLogs.some(l => l.order_id !== ord.id && (l.payment_reference || "").trim().toLowerCase() === refLow);
      if (dupRef) return json(res, 409, { message: "Duplicate transaction reference number: this reference has already been used" });
      const dupProof = dbOrders.some(o => o.id !== ord.id && o.payment_proof_path === proof) ||
        dbProofLogs.some(l => l.order_id !== ord.id && l.payment_proof_path === proof);
      if (dupProof) return json(res, 409, { message: "This payment proof image was already submitted" });
      ord.payment_reference = ref;
      ord.payment_proof_path = proof;
      ord.payment_status = "Pending";
      ord.payment_rejection_reason = "";
      dbProofLogs.unshift({ id: Date.now(), order_id: ord.id, order_code: ord.order_code, action: "Resubmitted", payment_method: ord.payment_method, payment_reference: ref, payment_proof_path: proof, reason: "", actor_id: usr.id, actor_name: usr.full_name, created_at: new Date().toISOString() });
      return json(res, 200, { ok: true, order_id: ord.id, payment_status: "Pending" });
    }
    return json(res, 200, []);
  }

  let filePath = path.join(root, urlPath === "/" ? "index.html" : urlPath);
  if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, "index.html");
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(filePath).pipe(res);
}).listen(PORT, HOST, () => {
  console.log(`MotoGearHub V25 Isolated Beta Server running at http://127.0.0.1:${PORT}/`);
});
