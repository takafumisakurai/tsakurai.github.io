'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(file,'utf8');
const {createShop} = require('../js/shop.js');
const window = {};
vm.runInNewContext(read('js/feed-validator.js'),{window});
const {products,shopSample,validate} = window.FeedValidator;
const sample = validate(shopSample);
assert.deepEqual([sample.rows,sample.columns,sample.errors,sample.warnings],[4,19,0,0]);
const rec = read('lab/target/recommendations.html');
const html = read('lab/shop.html');
assert.ok(rec.indexOf('shop-selection.js') < rec.indexOf('target-lab.js'));
assert.ok(rec.includes('href="/lab/shop.html"'));
assert.ok(html.includes('href="/#target-feed-validator"'));
assert.ok(html.includes('href="/5.html#commerce"'));
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/measurement\.js|target-lab\.js|adobedtm\.com|<form\b|<input\b/);
assert.doesNotMatch(read('js/shop.js') + read('js/shop-selection.js'),/innerHTML|localStorage|sessionStorage|fetch\(|sendBeacon\(|tsMeasurement|XMLHttpRequest/);

// Every link is limited to a fixed sample ID. No pasted cell or URL input is
// forwarded into Target's selector or the navigation back to the local shop.
function arrive(hash) {
  const picker = {value:'notebook',addEventListener(key,fn){this[key]=fn;}};
  const link = {}, label = {};
  const document = {getElementById:id=>({product:picker,'shop-link':link,'shop-item-id':label})[id]};
  vm.runInNewContext(read('js/shop-selection.js'),{location:{hash},document});
  return {picker,link,label};
}
for (const p of products) {
  const key = p.id.slice('ts-lab-'.length);
  assert.ok(shopSample.includes(p.id+','+p.name+','));
  assert.ok(rec.includes('<option value="'+key+'">'+p.name+'</option>'));
  assert.ok(html.includes('id="art-'+p.id+'"'));
  const {picker,link,label} = arrive('#'+p.id);
  assert.equal(picker.value,key);
  assert.equal(label.textContent,p.id);
  assert.equal(link.href,'/lab/shop.html#'+p.id);
  picker.value = 'mug';
  picker.change();
  assert.equal(link.href,'/lab/shop.html#ts-lab-mug');
}
assert.equal(arrive('#ts-lab-pen&private-text').picker.value,'notebook');
const shop = createShop(products);
const [a,b] = products.map(p=>p.id);
const state = shop.snapshot;
assert.ok(!shop.purchase() && !shop.checkout() && !shop.ship('courier'));
assert.ok(!shop.change('user-pasted-id',1) && !shop.view('__proto__'));
assert.ok(!shop.change(a,101) && !shop.change(a,.5) && !shop.change(a,-1));
assert.equal(state().events.length,0);
assert.ok(shop.view(a) && shop.change(a,2) && shop.change(b,1));
assert.equal(state().total,300);
assert.ok(shop.change(a,-1));
assert.equal(state().events[0].commerce.productListRemovals.value,1);
assert.ok(shop.checkout() && !shop.checkout());
assert.ok(!shop.change(a,1) && !shop.view(b));
assert.ok(!shop.ship('unrecognized') && shop.ship('courier'));
assert.equal(state().total,550);
shop.edit();
assert.equal(state().total,200);
assert.ok(shop.change(b,-1));
assert.equal(state().lines.length,1);
assert.ok(shop.checkout() && shop.ship('courier') && shop.purchase());
assert.equal(state().receipt,'DEMO-001');
assert.equal(state().events[0].commerce.order.priceTotal,450);
assert.equal(state().events[0].productListItems[0].SKU,a);
assert.equal(state().events[0].productListItems[0].quantity,1);
assert.ok(!shop.purchase() && !shop.checkout());
assert.equal(state().events.filter(row=>row.commerce.purchases).length,1);
shop.edit();
assert.equal(state().items,0);
assert.ok(shop.change(b,1) && shop.checkout() && shop.purchase());
assert.equal(state().receipt,'DEMO-002');
assert.equal(state().total,100);
shop.edit();
for (let i=0;i<40;i++) shop.view(a);
assert.equal(state().events.length,30);
console.log('PASS sample catalog, fixed Target IDs, cart transitions, shipping, order deduplication and local event traces');

// Exercise the actual feed picker. Editing the four-item sample must remove
// the routes, even if a locally valid row contains a different product ID.
{
  class Node {
    children = [];
    addEventListener(event,listener){this[event]=listener;}
    appendChild(el){this.children.push(el);}
    replaceChildren(){this.children=[];}
  }
  const nodes = {};
  for (const [,id] of read('index.html').matchAll(/id="(feed-[^"]+)"/g)) nodes[id] = new Node();
  const document = Object.assign(new Node(),{
    getElementById:id => nodes[id], createElement:()=>new Node(),documentElement:{lang:'en'}
  });
  const sandbox = {window:Object.assign(new Node(),window),document,TextEncoder};
  vm.runInNewContext(read('js/feed-ui.js'),sandbox);
  assert.equal(nodes['feed-product'].children.length,4);
  assert.equal(nodes['feed-next'].hidden,false);
  nodes['feed-product'].value = 'ts-lab-bag';
  nodes['feed-product'].change();
  assert.equal(nodes['feed-delivery'].href,'/lab/target/recommendations.html#ts-lab-bag');
  assert.equal(nodes['feed-preview'].href,'/lab/shop.html#ts-lab-bag');
  nodes['feed-csv'].value = shopSample.replace('ts-lab-bag','private-input');
  nodes['feed-csv'].input();
  assert.equal(nodes['feed-next'].hidden,true);
  nodes['feed-run'].click();
  assert.equal(nodes['feed-next'].hidden,true);
  assert.equal(nodes['feed-delivery'].href,'/lab/target/recommendations.html#ts-lab-bag');
  nodes['feed-shop'].click();
  assert.equal(nodes['feed-next'].hidden,false);
}

// Open a product deep link, add it, change locale without losing the cart,
// then place a test order. This also exercises the native dialog controls.
{
  const ids = new Map();
  class Node {
    constructor(tag) { this.tag=tag; this.children=[]; this.textContent=''; }
    set id(name) { ids.set(name,this); this.nameID=name; }
    get id() {return this.nameID;}
    get lastChild(){return this.children.at(-1);}
    append(...els){this.children.push(...els);}
    replaceChildren(...els){this.children=els;}
    setAttribute(key,value){this[key]=value;}
    addEventListener(event,listener){this[event]=listener;}
    showModal(){this.open=true;}
    close(){this.open=false;}
    focus(){}
  }
  for (const [,tag,id] of html.matchAll(/<(\w+) [^>]*?id="(shop-[^"]+)"/g)) {
    const node = new Node(tag);
    node.id = id;
  }
  const document = Object.assign(new Node(),{
    getElementById: id=>ids.get(id),createElement: tag=>new Node(tag),createElementNS: (ns,tag)=>new Node(tag)
  });
  let ja = false;
  const LabUI = {text:(en,jp)=>ja ? jp : en};
  vm.runInNewContext(read('js/shop.js'),{window:{...window,LabUI},document,location:{hash:'#ts-lab-pen'}});
  const order = ids.get('shop-order');
  assert.equal(ids.get('shop-detail').open,true);
  assert.equal(ids.get('shop-name').textContent,'Lab Pen');
  ids.get('shop-add').click();
  assert.equal(ids.get('shop-detail').open,false);
  ids.get('more-ts-lab-pen').click();
  assert.equal(ids.get('shop-sum').textContent,'¥200');
  ja = true;
  document['lab:language']();
  assert.equal(ids.get('shop-stage').textContent,'カート');
  assert.equal(ids.get('shop-sum').textContent,'¥200');
  order.lastChild.click();
  const courier = order.children.find(n=>n.tag==='fieldset').lastChild.children[0];
  courier.checked=true;
  courier.change();
  assert.equal(ids.get('shop-sum').textContent,'¥550');
  order.children.find(n=>n.textContent==='模擬注文を確定する').click();
  assert.equal(ids.get('shop-stage').textContent,'模擬注文が完了しました');
  const orderEvent=JSON.parse(ids.get('shop-log').children[0].lastChild.textContent);
  assert.equal(orderEvent.commerce.order.priceTotal,550);
  assert.equal(orderEvent.productListItems[0].SKU,'ts-lab-pen');
  assert.equal(ids.get('shop-rec').href,'/lab/target/recommendations.html#ts-lab-pen');
}
console.log('PASS feed-to-shop selection, custom input isolation, bilingual checkout UI and order trace');
