import assert from "node:assert/strict";
import {spawn,spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
const files=name=>readFileSync(name,"utf8");
const docker=["--host=unix:///var/run/docker.sock"];
const name="mgh-v30-pg-"+process.pid;
const run=(args,options={})=>spawnSync("docker",[...docker,...args],{encoding:"utf8",...options});
const psql=(sql)=>{
  const result=run(["exec","-i",name,"psql","-XqAt","-v","ON_ERROR_STOP=1","-U","postgres"],{input:sql});
  if(result.status!==0)throw new Error(result.stderr||result.stdout);
  return result.stdout.trim();
};
const concurrent=sql=>new Promise(resolve=>{
  const proc=spawn("docker",[...docker,"exec","-i",name,"psql","-XqAt","-v","ON_ERROR_STOP=1","-U","postgres"]);
  let out="",err="";
  proc.stdout.on("data",data=>out+=data);
  proc.stderr.on("data",data=>err+=data);
  proc.stdin.end(sql);
  proc.on("close",status=>resolve({status,out:out.trim(),err}));
});
const fixture=files("tests/test_v29_payment_refund_audit.mjs");
const source=fixture.slice(fixture.indexOf("async function setupDb"),fixture.indexOf("async function asUser"));
const [first,second]=[...source.matchAll(/await db.exec\(`([\s\S]*?)`\);/g)].map(result=>result[1]);
const ids=Object.fromEntries([...fixture.matchAll(/const ((?:ADMIN|STAFF|CUST)_ID) = '([^']+)'/g)].map(match=>[match[1],match[2]]));
const base=first.replace(/\$\{(\w+)\}/g,(_,key)=>ids[key]);
const v23=files("supabase_migration_v23_inventory_audit.sql");
const restock=v23.slice(v23.indexOf("create or replace function public.restock_on_order_cancel"),v23.indexOf("-- 5. Enforce unverified"));
const checkout=(key,id=1)=>`set role authenticated;
  select order_id, order_code, total from public.place_order_secure(
    'Test buyer','checkout@fixture.test','09000000000','Test Delivery Address','Cash on Delivery','','',
    '[{"product_id":${id},"qty":1}]'::jsonb,'${key}','','');`;
try{
  const started=run(["run","-d","--rm","--name",name,"-e","POSTGRES_HOST_AUTH_METHOD=trust","postgres:17-alpine"]);
  assert.equal(started.status,0,started.stderr);
  for(let i=0;i<60;i++){
    if(run(["exec",name,"pg_isready","-U","postgres"]).status===0){
      await delay(500);
      if(run(["exec",name,"psql","-U","postgres","-tAc","select 1"]).status===0)break;
    }
    await delay(400);
  }
  psql([base,files("supabase_migration_v26_payment_verification.sql"),
    files("supabase_migration_v27_merchant_payment_config.sql"),restock,second,
    files("supabase_migration_v29_payment_refund_audit.sql"),
    "create table public.installation_bookings (id bigint primary key); create publication supabase_realtime;",
    ...["financial_reporting","catalogue_sync","purchasing","checkout_serialization"].map(
      suffix=>files(`supabase_migration_v30_${suffix}.sql`)),
    `update public.products set brand='Fixture',category='Fixture',image='assets/test.jpg',stock=1;
     insert into public.products(id,sku,name,brand,category,image,price,stock) values(2,'TEST-002','Test Pt. 2','Fixture','Fixture','assets/test.jpg',100,1);
     insert into public.verified_product_costs(product_id,unit_cost) values(1,35),(2,40);
     update _cfg.ctx set uid='${ids.CUST_ID}';`].join("\n"));
  const [sameA,sameB]=await Promise.all([concurrent(checkout("same-key")),concurrent(checkout("same-key"))]);
  for(const response of [sameA,sameB])assert.equal(response.status,0,response.err);
  assert.equal(sameA.out,sameB.out);
  assert.equal(psql("select count(*) from public.orders where idempotency_key='same-key'"),"1");
  assert.equal(psql("select count(*) from public.stock_movements where product_id=1 and type='Stock Out'"),"1");
  assert.equal(psql("select stock from public.products where id=1"),"0");
  assert.equal(psql("select unit_cost from public.order_item_cost_snapshots"),"35.00");
  console.log("PASS PostgreSQL 17 concurrent duplicate checkout returns the same order and deducts stock once");
  const lastUnit=await Promise.all([concurrent(checkout("last-unit-a",2)),concurrent(checkout("last-unit-b",2))]);
  assert.equal(lastUnit.filter(response=>response.status===0).length,1);
  assert.match(lastUnit.find(response=>response.status!==0).err,/Only 0 left in stock/);
  assert.equal(psql("select count(*) from public.stock_movements where product_id=2 and type='Stock Out'"),"1");
  assert.equal(psql("select stock from public.products where id=2"),"0");
  assert.equal(psql("select count(*) from public.order_item_cost_snapshots"),"2");
  console.log("PASS PostgreSQL 17 two simultaneous checkouts cannot oversell a last unit");
  assert.throws(()=>psql("set role authenticated; select private.place_order_secure('D','D','D','D','Cash on Delivery','','','[]',null,'','')"),/permission denied/);
  assert.throws(()=>psql("set role anon; select public.place_order_secure('D','D','D','D','Cash on Delivery','','','[]',null,'','')"),/permission denied/);
  psql(files("supabase_rollback_v30_checkout_serialization.sql"));
  assert.equal(psql("select count(*) from public.orders where idempotency_key='same-key'"),"1");
  console.log("PASS native checkout permissions and non-destructive serialization rollback");
}finally{
  run(["rm","-f",name]);
}
