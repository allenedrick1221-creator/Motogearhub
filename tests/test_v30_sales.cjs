const assert = require("node:assert/strict");
const sales = require("../js/sales.js");
const today = "2028-03-01";
const expected = [
  ["today",today,today],["yesterday","2028-02-29","2028-02-29"],
  ["7d","2028-02-24",today],["30d","2028-02-01",today],
  ["week","2028-02-28",today],["last-week","2028-02-21","2028-02-27"],
  ["month","2028-03-01",today],["last-month","2028-02-01","2028-02-29"],
  ["3m","2028-01-01",today],["6m","2027-10-01",today],["12m","2027-04-01",today],
  ["year","2028-01-01",today],["last-year","2027-01-01","2027-12-31"],["all",null,today]
];
for (const [key,start,end] of expected) assert.deepEqual(sales.resolve(key,null,today),{key,start,end});
assert.equal(sales.day("2027-12-31T15:59:59.999Z"),"2027-12-31");
assert.equal(sales.day("2027-12-31T16:00:00.000Z"),"2028-01-01");
assert.equal(sales.resolve("custom",{start:"2027-02-29",end:today},today),null);
assert.equal(sales.resolve("custom",{start:"2028-03-02",end:"2028-03-05"},today),null);
assert.equal(sales.resolve("custom",{start:today,end:"2028-02-29"},today),null);
console.log("PASS Manila midnight, leap day, every preset and invalid custom dates");

const products=Array.from({length:12},(_,i)=>({id:i+1,sku:`SKU-${String(i+1).padStart(2,"0")}`,
  category:i<9?"Engine":"Brakes",name:`Part ${i+1}`,stock:60-i}));
const base={status:"Pending",created_at:"2028-02-24T01:00:00Z",subtotal:399,total:399};
const fixtures=[
  {...base,id:1,payment_method:"GCash",payment_status:"Refunded"},
  {...base,id:2,payment_method:"PayPal",payment_status:"Refunded"},
  {...base,id:3,payment_method:"Cash on Delivery",payment_status:"Unpaid",total:501},
  {...base,id:4,payment_method:"MariBank",payment_status:"Pending",total:299},
  {...base,id:5,payment_method:"Cash on Delivery",payment_status:"Unpaid",status:"Cancelled"},
  {...base,id:6,payment_method:"GCash",payment_status:"Rejected"},
  {...base,id:7,payment_method:"GCash",payment_status:"Refund Pending"},
  {...base,id:8,payment_method:"GCash",payment_status:"Paid"},
  {...base,id:9,payment_method:"GCash",payment_status:"Paid",status:"Cancelled",payment_verified_at:"2028-02-26T00:00Z"},
  {...base,id:10,payment_method:"Cash on Delivery",payment_status:"Paid",subtotal:270,delivery_fee:49,total:319,
    payment_verified_at:"2028-02-28T16:00:00Z",
    order_items:[{id:1,product_id:1,variant_id:1,qty:1,price:100},{id:2,product_id:1,variant_id:2,qty:1,price:100},
      {id:3,product_id:2,qty:1,price:100}]},
  {...base,id:11,payment_method:"Cash on Delivery",payment_status:"Paid",subtotal:90,total:90,
    payment_verified_at:"2028-02-23T15:59:59.999Z",order_items:[{id:4,product_id:2,qty:1,price:90}]},
  {...base,id:12,payment_method:"Cash on Delivery",payment_status:"Paid",subtotal:90,total:90,
    payment_verified_at:"2028-03-01T16:00Z",order_items:[{id:5,product_id:3,qty:1,price:90}]}
];
const range=sales.resolve("7d",null,today);
const stats=sales.summarize([...fixtures,fixtures[9]],products,range);
assert.equal(stats.paidOrdersCount,1);
assert.equal(stats.totalRevenue,319);
assert.equal(stats.paidRevenue,319);
assert.equal(stats.unpaidRevenue,501);
assert.equal(sales.summarize(fixtures.slice(0,2),products,range).unpaidRevenue,0);
assert.equal(sales.summarize(fixtures.slice(0,2),products,range).totalRevenue,0);
assert.equal(stats.pendingPrepaidRevenue,299);
assert.equal(stats.refunded.length,2);
assert.equal(stats.refundPending.length,1);
assert.equal(stats.unitsSold,3);
assert.equal(stats.series.length,7);
assert.equal(stats.series.reduce((sum,p)=>sum+p.revenue,0),319);
assert.equal(stats.series.find(p=>p.revenue).exact,"February 29, 2028");
assert.equal(stats.rankedProducts[0].revenue,180);
assert.equal(stats.rankedProducts[1].revenue,90);
assert.equal(stats.rankedProducts.reduce((sum,p)=>sum+p.revenue,0),270);
assert.equal(sales.rank(stats.catalogueProducts,"lowest","Part 12","Brakes")[0].id,12);
assert.equal(sales.rank(stats.catalogueProducts,"lowest","","Brakes")[0].id,10);
assert.equal(sales.rank(stats.catalogueProducts,"lowest","","Brakes")[0].tied,true);
assert.equal(sales.rank(stats.catalogueProducts,"lowest","missing").length,0);
assert.equal(sales.summarize([],products,sales.resolve("all",null,today)).series.length,0);
console.log("PASS two refunded ₱399 prepaid orders, verified COD, one-time recognition, discounts, variants and rankings");
