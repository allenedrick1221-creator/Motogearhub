// Run against a fresh local beta_server.js only. No production credentials or URLs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.MGH_TEST_URL||'http://127.0.0.1:3002';
const width=Number(process.argv[2]||1366),mobile=width<700;
const shots=process.env.MGH_SHOTS;
const errors=[],layout=[];
const action=(p,a)=>p.locator('[data-action="'+a+'"]');
const save=(p,id)=>p.locator('[data-form="'+id+'"]').click();
const closed=p=>p.locator('#modal').waitFor({state:'detached'});
const goto=async(p,path)=>{await p.goto(base+'/#/'+path);};
async function check(p,label) {
  await p.evaluate(()=>document.fonts.ready);
  const problems=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#modal,.modal,.modal-body,#product-form,#admin-order-form,#resubmit-proof-form')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.id||el.className||'page',el.scrollWidth,el.clientWidth]));
  if(problems.length){layout.push([label,problems]); console.log('OVERFLOW',label,problems);}
  if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({animations:'disabled',path:shots+'/'+width+'-'+label+'.png'});}
}
async function login(browser,role){
  const p=await browser.newPage({viewport:{width,height:mobile?844:840},isMobile:mobile,hasTouch:mobile});
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message)});
  p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url().split('?')[0])});
  if(process.env.MGH_CDN){
    await p.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({path:process.env.MGH_CDN+'/'+(route.request().url().includes('supabase')?'supabase.js':'qr.js'),contentType:'application/javascript'}));
  }
  await goto(p,'login');
  assert.equal(await p.evaluate(()=>window.__MGH_ENV__?.SUPABASE_URL),base);
  const customer=role==='customer';
  await p.locator('[data-action="portal"][data-value="'+(customer?'customer':'owner')+'"]').click();
  const form=p.locator(customer?'#customer-login':'#owner-login-form');
  await form.locator('[name=email]').fill('beta.'+role+'@motogearhub.test');
  await form.locator('[name=password]').fill('Beta'+({customer:'Cust',staff:'Staff',admin:'Admin'})[role]+'2026!');
  await form.locator('button.pill-btn').click();
  await p.waitForURL('**/#/'+({customer:'account',admin:'owner',staff:'admin/orders'})[role]);
  console.log('PASS login',role);
  return p;
}
async function test(browser){
  const [admin,staff,c]=await Promise.all(['admin','staff','customer'].map(r=>login(browser,r)));
  await goto(c,'products/5');
  await c.getByText(/Color stock unverified/).first().waitFor();
  assert(await action(c,'add-detail').isDisabled());
  await goto(admin,'admin/products');
  const edit=async id=>{await admin.locator('[data-action=product-edit][data-id="'+id+'"]').click();await admin.locator('#product-form').waitFor();};
  await edit(5);
  await action(admin,'init-color-variants').click();
  const values=admin.locator('[data-var-field=stock]');
  assert.equal(await values.count(),5);
  assert.deepEqual(await values.evaluateAll(els=>els.map(x=>+x.value)),[0,0,0,0,0]);
  await values.first().scrollIntoViewIfNeeded();
  await check(admin,'variants');
  {
    await save(admin,'product-form');
    assert(await admin.locator('#product-form').isVisible(),'must not write zero over shared inventory');
    assert.equal((await (await fetch(base+'/rest/v1/products')).json()).find(x=>x.id===5).stock,40);
  }
  for(const [i,n] of [10,9,8,7,6].entries())await values.nth(i).fill(String(n));
  await admin.locator('[data-var-field=price]').nth(1).fill('975');
  await save(admin,'product-form');await closed(admin);
  await c.reload();await c.locator('.variant-btn').filter({hasText:'White'}).click();
  await c.getByText(/9 available/).first().waitFor();
  assert.match(await c.locator('.detail-price').innerText(),/975/);
  assert.match(await c.locator('.detail-main-image img').getAttribute('src'),/white/);
  assert(await action(c,'add-detail').isEnabled());
  await check(c,'white');
  console.log('PASS stock, price and color image');
  await edit(22);
  await admin.locator('[name=catalog_warning]').fill('');
  await save(admin,'product-form');await closed(admin);
  await admin.reload();await edit(22);
  const warning=await admin.locator('[name=catalog_warning]').inputValue();
  assert.equal(warning,'');
  await admin.locator('.modal-head .close').click();
  await goto(c,'products/1');
  await action(c,'buy-now').click();
  for(const [k,v] of Object.entries({first:'Beta',last:'Customer',phone:'09170000000',email:'beta.customer@motogearhub.test',addr:'Test Store',city:'Iloilo',province:'Iloilo',zip:'5000'}))await c.locator('#checkout-delivery-form [name='+k+']').fill(v);
  await action(c,'checkout-next').click();
  await c.locator('[name=pay][value=GCash]').check();
  const proof={name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC','base64')};
  await c.locator('[name=gcashNumber]').fill('09170000000');
  await c.locator('[name=paymentRef]').fill('DEMO-'+width);
  await c.locator('#payment-proof-file').setInputFiles(proof);
  await c.getByText('test.png',{exact:false}).first().waitFor();
  assert.equal(await c.locator('[name=paymentRef]').inputValue(),'DEMO-'+width);
  assert.equal(await c.locator('[name=gcashNumber]').inputValue(),'09170000000');
  await check(c,'payment');
  await action(c,'checkout-next').click();
  await c.getByText('Place Order',{exact:true}).click();
  await c.waitForURL('**/checkout/confirmation?order=*');
  const code=new URLSearchParams(c.url().split('?')[1]).get('order');
  console.log('PASS prepaid checkout',code);
  const open=async(p,order=code)=>{
    await p.goto(base+'/#/admin/orders');await p.reload();
    await p.locator('[data-action=admin-order][data-value="'+order+'"]').click();
    await p.locator('#admin-order-form').waitFor();
  };
  await staff.reload();
  await staff.locator('#order-status').selectOption('With Proof');
  await staff.locator('[data-action=admin-order][data-value="'+code+'"]').click();
  const proofImg=staff.locator('img[alt="Proof"]');
  await proofImg.waitFor();await proofImg.evaluate(img=>img.decode());
  await check(staff,'review');
  const reject=staff.locator('[data-decision=Rejected]');
  await reject.click();assert(await reject.isVisible());
  await staff.locator('#review-rejection-reason').fill('Please upload a readable receipt');
  await reject.click();await closed(staff);
  await goto(c,'account');await c.reload();
  await c.locator('[data-action=order-detail][data-value="'+code+'"]').click();
  await check(c,'rejection');
  const reason=await c.locator('#modal').innerText();
  assert(reason.includes('Please upload a readable receipt'));
  await c.locator('#modal [data-action=resubmit-proof-modal]').click();
  await c.locator('#resubmit-proof-form [name=paymentRef]').fill('NEW-'+width);
  await c.locator('#resubmit-proof-file').setInputFiles(proof);
  await c.locator('#resubmit-proof-preview img').waitFor();
  await check(c,'resubmit');
  await save(c,'resubmit-proof-form');await closed(c);
  await goto(admin,'admin/orders');await open(admin);
  await admin.locator('[data-decision=Approved]').click();await closed(admin);
  await open(staff);
  const pay=staff.locator('select[name=payment_status]');
  assert.equal(await pay.inputValue(),'Paid');
  console.log('PASS reject, resubmit, approve');
  await pay.selectOption('Refund Pending');
  await staff.locator('#refund-confirm-box').waitFor();
  await save(staff,'admin-order-form');assert(await pay.isVisible());
  await staff.locator('#refund-reason').fill('Requested return');
  await save(staff,'admin-order-form');assert(await pay.isVisible());
  await staff.locator('#refund-confirm-check').check();
  await check(staff,'refund');
  await save(staff,'admin-order-form');await closed(staff);
  await open(staff);assert.equal(await pay.inputValue(),'Refund Pending');
  await pay.selectOption('Refunded');
  await staff.locator('#refund-reason').fill('DEMO RETURN 29');
  await staff.locator('#refund-confirm-check').check();
  await save(staff,'admin-order-form');await closed(staff);
  await open(staff);assert.equal(await pay.inputValue(),'Refunded');
  for(const s of ['Processing','Shipped','Delivered'])assert.equal(await staff.locator('select[name=status] option[value="'+s+'"]').getAttribute("disabled"),"");
  assert((await staff.locator('#modal').innerText()).includes('DEMO RETURN 29'));
  await check(staff,'audit');
  console.log('PASS mandatory reason + confirmation, refund audit, shipping guard');
  await staff.locator('.modal-head .close').click();
  const loginRes=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'beta.staff@motogearhub.test',password:'BetaStaff2026!'})});
  const headers={'Content-Type':'application/json',Authorization:'Bearer '+(await loginRes.json()).access_token};
  const legacy=await (await fetch(base+'/rest/v1/__beta_seed_legacy',{method:'POST',headers,body:'{}'})).json();
  await staff.reload();
  await staff.locator('#order-status').selectOption('Without Proof');
  await staff.locator('[data-action=admin-order][data-value="'+legacy.order_code+'"]').click();
  const approve=staff.locator('[data-decision=Approved]');
  await approve.click();assert(await approve.isVisible());
  await staff.locator('#review-rejection-reason').fill('Demo manual review');
  await approve.click();await closed(staff);
  await open(staff,legacy.order_code);
  await staff.locator('select[name=status]').selectOption('Cancelled');
  assert.equal(await pay.inputValue(),'Refund Pending');
  await staff.locator('#refund-reason').fill('Cancel after payment');
  await staff.locator('#refund-confirm-check').check();
  await save(staff,'admin-order-form');await closed(staff);
  await open(staff,legacy.order_code);
  assert.equal(await pay.inputValue(),'Refund Pending');
  assert.equal(await staff.locator('select[name=status]').inputValue(),'Cancelled');
  assert((await staff.locator('#modal').innerText()).includes('Cancel after payment'));
  console.log('PASS proof filters, legacy manual verification, audited paid cancellation');
  assert.deepEqual(errors,[]);assert.deepEqual(layout,[]);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{await test(browser);console.log('PASS '+width);}
 catch(e){for(const ctx of browser.contexts())for(const p of ctx.pages()){console.log(p.url(),(await p.locator('body').innerText()).slice(-260));}throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
