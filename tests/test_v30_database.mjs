import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

const db = new PGlite();
const sql = name => readFileSync(new URL("../"+name,import.meta.url),"utf8");
await db.exec(`
  create role authenticated;
  create role anon;
  create schema auth;
  create schema private;
  create function auth.uid() returns uuid language sql stable as
    $$ select '11111111-1111-4111-8111-111111111101'::uuid $$;
  create function private.is_admin() returns boolean language sql stable as
    $$ select current_setting('test.role',true)='admin' $$;
  create function private.is_staff_or_admin() returns boolean language sql stable as
    $$ select current_setting('test.role',true) in ('admin','staff') $$;
  grant usage on schema auth,private to authenticated;
  create table public.products (id bigint primary key, sku text, name text, brand text,
    price numeric, original_price numeric, stock integer, category_id integer, category text,
    image text, colors text[] default '{}', color_images jsonb default '{}', catalog_warning text default '');
  create table public.product_variants (id bigint generated always as identity primary key,
    product_id bigint references public.products,sku text unique,variant_label text,attributes jsonb,
    price numeric,stock integer,image text,is_active boolean);
  create table public.orders (id bigint primary key);
  create table public.order_items (id bigint primary key,order_id bigint references public.orders,
    product_id bigint,variant_id bigint,qty integer);
  create table public.stock_movements (id bigint generated always as identity primary key,product_id bigint,
    variant_id bigint,variant_label text,product_name text,type text,qty integer,reference text,created_by uuid);
  create table public.installation_bookings (id bigint primary key);
  create publication supabase_realtime;
  insert into public.products values (1,'TEST-1','Test Product','Test',100,100,40,1,'Test','assets/test.png',
    array[]::text[],'{}',''),
    (2,'ENG-005','Isolated color fixture','Test',950,950,10,1,'Test','assets/test.png',
      array['Red','Blue'],'{"Red":"assets/red.png","Blue":"assets/blue.png"}','');
  insert into public.orders values (1),(2);
  insert into public.order_items values (1,1,1,null,1);
  grant select,update on public.products to authenticated;
  grant select,insert,update on public.product_variants to authenticated;
`);
for (const migration of ["financial_reporting","catalogue_sync","purchasing"]) {
  await db.exec(sql(`supabase_migration_v30_${migration}.sql`));
}
const as = async (role, fn) => {
  await db.exec(`set test.role='${role}'; set role authenticated;`);
  try { return await fn(); } finally { await db.exec("reset role"); }
};
const list = async query => (await db.query(query)).rows;
await as("staff", async () => {
  await assert.rejects(db.exec("insert into public.verified_product_costs(product_id,unit_cost) values(1,40)"), /row-level security/);
  assert.equal((await list("select * from public.verified_product_costs")).length,0);
  assert.equal((await list("select * from public.suppliers")).length,0);
});
await as("admin", async () => {
  await db.exec(`insert into public.verified_product_costs(product_id,unit_cost) values(1,40);
    insert into public.operating_expenses(category,description,amount,expense_date) values('Shipping','Verified courier bill',49,current_date);`);
  await assert.rejects(db.exec("insert into public.operating_expenses(category,description,amount,expense_date) values('Shipping','Future',15,current_date+2)"), /check constraint/);
});
await db.exec("insert into public.order_items values (2,2,1,null,2)");
await as("admin", async () => {
  await db.exec("update public.verified_product_costs set unit_cost=60 where product_id=1");
  const snapshot = await list("select order_item_id,unit_cost from public.order_item_cost_snapshots");
  assert.deepEqual(snapshot.map(row=>[Number(row.order_item_id),Number(row.unit_cost)]),[[2,40]]);
});
for (const role of ["staff","customer"]) {
  await as(role,async()=>{
    for(const table of ["verified_product_costs","operating_expenses","order_item_cost_snapshots"]) {
      assert.equal((await list("select * from public."+table)).length,0);
    }
    await assert.rejects(db.exec("insert into public.operating_expenses(category,description,amount,expense_date) values('Test','Test',1,current_date)"),/row-level security/);
  });
}
console.log("PASS Admin-only financial records, immutable verified snapshot, missing historical cost and expense date validation");

const colors = [ {sku:"ENG-005-RED",variant_label:"Red",stock:3,price:950,attributes:{color:"Red"},is_active:true},
  {sku:"ENG-005-BLUE",variant_label:"Blue",stock:7,price:950,attributes:{color:"Blue"},is_active:true} ];
const initialize = rows => db.query("select public.admin_initialize_color_variants(2,'{}',$1::jsonb)",[JSON.stringify(rows)]);
await as("staff",()=>assert.rejects(initialize(colors),/administrators/));
await as("admin",async()=>{
  await assert.rejects(initialize([{...colors[0],stock:2},colors[1]]),/warehouse stock/);
  await assert.rejects(initialize([{...colors[0],price:0},colors[1]]),/positive price/);
  await assert.rejects(initialize([{...colors[0],sku:colors[1].sku},colors[1]]),/unique constraint/);
  await initialize(colors);
  await assert.rejects(initialize(colors),/already exist/);
});
const variants = await list("select id,sku,variant_label,attributes,price,stock,image,is_active from public.product_variants where product_id=2 order by id");
const expected = {stock:10,variants:Object.fromEntries(variants.map(v=>[v.id,v.stock]))};
const updateCatalogue = (edited,baseline) => db.query(
  "select public.admin_update_catalogue_product(2,'{}',$1::jsonb,$2::jsonb)",
  [JSON.stringify(edited),JSON.stringify(baseline)]);
await as("staff",()=>assert.rejects(updateCatalogue(variants,expected),/Administrator/));
await as("admin",async()=>{
  await assert.rejects(updateCatalogue(variants,{...expected,stock:11}),/Inventory changed/);
  await assert.rejects(updateCatalogue([{...variants[0],price:980},{...variants[1],price:0}],expected),/positive selling price/);
  assert.equal(Number((await list("select price from public.product_variants where sku='ENG-005-RED'"))[0].price),950);
  await updateCatalogue([{...variants[0],price:980},variants[1]],expected);
  assert.equal(Number((await list("select price from public.product_variants where sku='ENG-005-RED'"))[0].price),980);
});
console.log("PASS atomic existing variant edits and stale inventory rejection");
await assert.rejects(db.exec("insert into public.order_items values(3,2,2,null,1)"),/verified product variant/);
const redId=Number((await list("select id from public.product_variants where sku='ENG-005-RED'"))[0].id);
await db.exec(`insert into public.order_items values(3,2,2,${redId},1)`);
await db.exec("update public.products set is_active=false where id=2");
await assert.rejects(db.exec("insert into public.order_items values(4,2,2,1,1)"),/inactive/);
console.log("PASS color allocation counts, price, SKU uniqueness, variant-only checkout and inactive safeguard");

await as("admin",async()=>{
  await db.exec("insert into public.suppliers(name) values('Isolated supplier')");
  await assert.rejects(db.exec("insert into public.purchase_orders(supplier_id,product_id,quantity) values(1,2,5)"),/row-level security/);
  await db.exec(`insert into public.purchase_orders(supplier_id,product_id,variant_id,quantity) values(1,2,${redId},5)`);
});
const purchaseId=Number((await list("select id from public.purchase_orders"))[0].id);
await as("staff",()=>assert.rejects(db.exec(`select receive_purchase_order(${purchaseId})`),/Administrator/));
await as("admin",async()=>{
  assert.deepEqual(await list(`select receive_purchase_order(${purchaseId}) as received`),[{received:true}]);
  assert.deepEqual(await list(`select receive_purchase_order(${purchaseId}) as received`),[{received:false}]);
});
assert.equal((await list(`select stock from public.product_variants where id=${redId}`))[0].stock,8);
assert.equal((await list("select stock from public.products where id=2"))[0].stock,15);
assert.equal((await list(`select * from public.stock_movements where reference='PO-${purchaseId}'`)).length,1);
assert.equal((await list("select * from pg_publication_tables where pubname='supabase_realtime'")).length,4);
console.log("PASS purchase order receives variant inventory exactly once, stock movement, and Realtime publication");

for (const migration of ["purchasing","catalogue_sync","financial_reporting"]) {
  await db.exec(sql(`supabase_rollback_v30_${migration}.sql`));
}
assert.equal((await list("select * from public.order_item_cost_snapshots")).length,1);
assert.equal((await list("select * from public.purchase_orders")).length,1);
assert.equal((await list("select stock from public.products where id=2"))[0].stock,15);
console.log("PASS rollback instructions preserve purchases, inventory and cost snapshots");
await db.close();
