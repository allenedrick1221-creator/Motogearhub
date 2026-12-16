let purchasing={suppliers:[],orders:[],error:""};

async function fetchPurchasing(){
  if(!isAdminOnly()||!sb)return;
  const userId=session.id;
  try{
    const [suppliers,orders]=await Promise.all([
      fetchRows(()=>sb.from("suppliers").select("id,name,contact,phone,email").order("id")),
      fetchRows(()=>sb.from("purchase_orders").select("id,supplier_id,product_id,variant_id,quantity,created_at,received_at")
        .order("id",{ascending:false}))
    ]);
    if(session?.id===userId)purchasing={suppliers,orders,error:""};
  }catch{
    if(session?.id===userId)purchasing={...purchasing,error:"Supplier and purchase order records could not be loaded."};
  }
}

function supplierEditor(supplier={}){
  const fields=[["name","Supplier name"],["contact","Contact Person"],["phone","Phone"],["email","Email"]];
  openModal(modal(supplier.id?"Edit Supplier":"Add Supplier",`<form id="supplier-form" data-id="${supplier.id||""}" class="form-grid">
    ${fields.map(([field,label])=>`<label class="field">${label}<input name="${field}" type="${field==="email"?"email":"text"}"
    value="${esc(supplier[field]||"")}" maxlength="160" ${field==="name"?"required":""}></label>`).join("")}
    <button class="pill-btn">Save Supplier</button></form>`));
}

function purchaseEditor(){
  const selections=products.flatMap(product=>{
    const variants=getProductVariants(product);
    if(product.variants?.length)return variants.map(variant=>[`${product.id}:${variant.id}`,`${variant.sku} · ${product.name} · ${variant.variant_label}`]);
    return getProductColors(product).length?[]:[[`${product.id}:`,`${product.sku} · ${product.name}`]];
  });
  openModal(modal("Create Purchase Order",`<form id="purchase-order-form" class="form-grid">
    <label class="field">Supplier<select name="supplier_id" required><option value="">Select supplier</option>
    ${purchasing.suppliers.map(supplier=>`<option value="${supplier.id}">${esc(supplier.name)}</option>`).join("")}</select></label>
    <label class="field">Product or variant<select name="selection" required><option value="">Select product or variant</option>
    ${selections.map(([value,label])=>`<option value="${value}">${esc(label)}</option>`).join("")}</select></label>
    <label class="field">Quantity<input name="quantity" required type="number" step="1" min="1" max="2147483647"></label>
    <button class="pill-btn">Create Purchase Order</button></form>`));
}

function adminSuppliers(path){
  const po=path.endsWith("/purchase-orders");
  return adminLayout(`<div class="section-title"><div><h1>Suppliers &amp; Purchase Orders</h1></div>
    <button class="pill-btn" data-action="${po?"create-po":"supplier-edit"}" ${purchasing.error?"disabled":""}>${po?"Create Purchase Order":"Add Supplier"}</button></div>
    <div class="tabs"><a class="tab ${!po?"active":""}" href="#/admin/suppliers">Suppliers</a>
    <a class="tab ${po?"active":""}" href="#/admin/purchase-orders">Purchase Orders</a></div>
    ${purchasing.error?`<p role="alert">${esc(purchasing.error)}</p>`:po?purchaseOrdersTable():suppliersTable()}`,path);
}

function suppliersTable(){
  return `<div class="actions panel"><input id="supplier-search" class="input" aria-label="Search suppliers" placeholder="Search suppliers…"></div>
    <div class="panel table-wrap"><table class="table" id="suppliers-table"><thead><tr><th>Supplier</th><th>Contact Person</th>
    <th>Phone</th><th>Email</th><th>Actions</th></tr></thead><tbody>
    ${purchasing.suppliers.map(s=>`<tr data-search="${esc([s.name,s.contact,s.email].join(" ").toLowerCase())}">
      <td><b>${esc(s.name)}</b></td><td>${esc(s.contact)}</td><td>${esc(s.phone)}</td><td>${esc(s.email)}</td>
      <td><button class="outline-btn" data-action="supplier-edit" data-id="${s.id}">Edit</button></td></tr>`).join("")||
      '<tr><td colspan="5">No suppliers recorded.</td></tr>'}</tbody></table></div>`;
}

function purchaseOrdersTable(){
  return `<div class="panel table-wrap"><table class="table"><thead><tr><th>Reference</th><th>Supplier</th><th>Product</th>
    <th>Date</th><th>Units</th><th>Receiving</th></tr></thead><tbody>
    ${purchasing.orders.map(order=>{
      const product=products.find(p=>p.id===order.product_id);
      const variant=product?.variants?.find(v=>v.id===order.variant_id);
      const supplier=purchasing.suppliers.find(s=>s.id===order.supplier_id);
      return `<tr><td>PO-${order.id}</td><td>${esc(supplier?.name||"—")}</td>
        <td>${esc(product?.name||"—")}${variant?" · "+esc(variant.variant_label):""}</td>
        <td>${esc(MotoSales.day(order.created_at))}</td><td>${order.quantity}</td>
        <td>${order.received_at?`<span class="status green">Received ${esc(MotoSales.day(order.received_at))}</span>`:
          `<button class="outline-btn" data-action="receive-po" data-id="${order.id}">Receive stock</button>`}</td></tr>`;
    }).join("")||'<tr><td colspan="6">No purchase orders recorded.</td></tr>'}</tbody></table></div>`;
}

async function savePurchasing(form){
  if(!sb||!isAdminOnly())return;
  const button=form.querySelector("button");
  if(button.disabled)return;
  button.disabled=true;
  try{
    const values=Object.fromEntries(new FormData(form));
    let result;
    if(form.id==="supplier-form"){
      const table=sb.from("suppliers");
      result=form.dataset.id?await table.update(values).eq("id",form.dataset.id):await table.insert(values);
    }else{
      const [product,variant]=values.selection.split(":");
      result=await sb.from("purchase_orders").insert({supplier_id:values.supplier_id,product_id:product,
        variant_id:variant||null,quantity:values.quantity});
    }
    if(result.error){toast(result.error.message);return;}
    await fetchPurchasing();
    $("#modal")?.remove();
    render();
    toast("Record saved");
  }finally{button.disabled=false}
}

async function receivePurchase(id,button){
  if(!sb||!isAdminOnly()||button.disabled)return;
  button.disabled=true;
  try{
    const {data,error}=await sb.rpc("receive_purchase_order",{p_order_id:id});
    if(error){toast(error.message);return}
    await Promise.all([fetchPurchasing(),loadProducts({background:true})]);
    queueLiveRefresh("movements");
    render();
    toast(data?"Purchase stock received":"Purchase order already received");
  }finally{button.disabled=false}
}
