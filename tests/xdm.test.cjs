'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

const page = readFileSync('lab/xdm.html', 'utf8');
const js = readFileSync('js/xdm.js', 'utf8');

function setup(allowCopy = false, hash = "") {
  class Element {
    dataset = {};
    attrs = {};
    children = [];
    value = '';
    handlers = {};
    addEventListener(type, fn) { this.handlers[type] = fn; }
    fire(type) { return this.handlers[type](); }
    setAttribute(key, value) { this.attrs[key] = value; }
    append(...items) { this.children.push(...items); }
    replaceChildren() { this.children = []; }
    select() { this.selected = true; }
    focus() { this.focused = true; }
  }
  const items = Object.create(null);
  for (const [, id] of page.matchAll(/ id="([^"]+)"/g)) {
    assert.ok(!items[id], id);
    items[id] = new Element();
  }
  const presets = [...page.matchAll(/data-preset="([^"]+)"/g)].map(([,key]) => {
    const preset = new Element(); preset.dataset.preset = key;
    return preset;
  });
  const get = id => items['map-' + id];
  get('route').value = 'xdm';
  let ja = false;
  const document = Object.assign(new Element(), {
    querySelectorAll: () => presets, getElementById: id => items[id],
    createElement: () => new Element()
  });
  const copied = [];
  const window = new Element();
  window.LabUI = { text: (en, jp) => ja ? jp : en };
  const navigator = { clipboard: { async writeText(value) {
    if (!allowCopy) throw Error('copy blocked');
    copied.push(value);
  } } };
  vm.runInNewContext(readFileSync('js/receipt-sample.js','utf8'),{window,location:{hash}});
  vm.runInNewContext(js, { window, document, URL, TextEncoder, navigator });
  return {
    get, copied, window, sample: key => presets.find(el => el.dataset.preset === key).fire('click'),
    data: () => {get('route').value = 'data';get('route').fire('change');},
    edit(obj) {get('source').value = typeof obj === 'string' ? obj : JSON.stringify(obj);get('source').fire('input');},
    output: () => JSON.parse(get('output').value),
    japanese() {ja = true;document.fire('lab:language');}
  };
}

test('XDM mapper converts page, download and purchase examples with exclusive routes', () => {
  assert.doesNotMatch(page, /measurement\.js|src="https?:/);
  assert.doesNotMatch(js, /eval\(|innerHTML|localStorage|sessionStorage|fetch\(|sendBeacon|XMLHttpRequest/);
  const app = setup();
  const pageHit = app.output().xdm;
  assert.equal(pageHit.web.webPageDetails.name, 'Studio / Catalog');
  assert.equal(pageHit.web.webPageDetails.siteSection, 'Studio');
  assert.equal(pageHit.marketing.trackingCode, 'winter26');
  assert.equal(pageHit._experience.analytics.customDimensions.props.prop2, 'grid');
  assert.equal(pageHit._experience.analytics.event101to200.event160.value, 2);
  app.sample('link');
  const link = app.output().xdm;
  assert.equal(link.web.webInteraction.type, 'download');
  assert.deepEqual(link._experience.analytics.event1to100.event12, {value:1,id:'CATALOG01'});
  assert.equal(link.web.webPageDetails, undefined);
  app.sample('purchase');
  const purchase = app.output().xdm;
  assert.deepEqual(purchase.commerce.order, {currencyCode:'JPY',purchaseID:'LAB1201'});
  assert.equal(purchase.commerce.purchases.value, 1);
  assert.deepEqual(purchase.productListItems[0],{SKU:'NB01',quantity:2,priceTotal:2400,productCategories:[{categoryID:'Paper'}]});
  assert.equal(purchase.productListItems.length, 2);
  app.data();
  const data = app.output();
  assert.equal(data.xdm,undefined);
  assert.equal(data.data.__adobe.analytics.events,'purchase,event101=2');
  assert.equal(data.data.__adobe.analytics.products,'Paper;NB01;2;2400,Ink;IN03;1;980');
  app.sample('link');
  assert.equal(app.output().data.__adobe.analytics.linkType, 'd');
});

test('XDM mapper handles event boundaries, list fallback and omitted link fields', () => {
  const app = setup();
  app.edit({pageName:'Studio "Home": first page',eVar250:'end',prop75:'last',list1:'red|blue',events:'event100,event101,event1000=2.5,scAdd'});
  const obj = app.output(), a = obj.xdm._experience.analytics;
  assert.equal(a.customDimensions.eVars.eVar250, 'end');
  assert.equal(a.customDimensions.props.prop75, 'last');
  assert.deepEqual(obj.data.__adobe.analytics, {list1:'red|blue'});
  assert.equal(obj.xdm.commerce.productListAdds.value, 1);
  assert.equal(a.event1to100.event100.value, 1);
  assert.equal(a.event101to200.event101.value, 1);
  assert.equal(a.event901to1000.event1000.value, 2.5);
  assert.equal(app.get('fields').children.length, 8);
  app.edit({linkType:'e', linkURL:'https://exit.example/a?secret=private#private',pageName:'ignore'});
  assert.deepEqual(app.output().xdm.web, {webInteraction:{type:'exit',URL:'https://exit.example/a'}});
  assert.equal(app.get('notices').children.length, 2);
  app.edit({pageName:'あ'.repeat(34)});
  assert.equal(app.get('notices').children.length,1);
});

test('invalid hits remove stale JSON and block copy without executing input', () => {
  const app = setup();
  for (const input of [
    '', '[]','null','alert(1)',{pageName:3},{linkType:'o'},{linkName:'Newsletter'},
    {pageName:'Page',events:'event1001'}, {pageName:'Page',events:'event7,event7=2'},
    {pageName:'Page',events:'event1:too-long-ID'}, {pageName:'Page',eVar251:'x'},
    {pageName:'Page',prop76:'x'}, {pageName:'Page','s.pageName':'same'},
    {pageName:'Page',purchaseID:'123'}, {pageName:'Page',products:'p;sku;bad;1'},
    {pageName:'Page',products:'p;sku;2;100;event1=2'}, {pageURL:'javascript:alert(1)'},
    '{"pageName":"a","pageName":"b"}', '{"pageName":"a","__proto__":"x"}',
    {pageName:'Page',constructor:'x'}, {pageName:'a'.repeat(16385)}
  ]) {
    app.edit(input);
    assert.equal(app.get('source').attrs['aria-invalid'], 'true');
    assert.equal(app.get('copy').disabled, true);
    assert.equal(app.get('output').value, '');
    assert.equal(app.get('fields').children.length, 0);
  }
  app.get('restore').fire('click');
  assert.equal(app.get('copy').disabled,false);
  app.edit({pageName:'</textarea><script>alert(1)</script>'});
  assert.match(app.output().xdm.web.webPageDetails.name, /<script>/);
  app.window.fire('pagehide');
  assert.doesNotMatch(app.get('source').value, /<script>/);
});

test('XDM mapper allows explicit copy with a manual fallback and language switching', async () => {
  const app = setup(true);
  app.sample('purchase');
  const contents = app.get('output').value;
  app.japanese();
  assert.match(app.get('summary').textContent,/ページ表示/);
  assert.equal(app.get('output').value, contents);
  await app.get('copy').fire('click');
  assert.deepEqual(app.copied,[contents]);
  const fallback = setup();
  await fallback.get('copy').fire('click');
  assert.equal(fallback.get('output').selected,true);
  assert.equal(fallback.get('output').focused,true);
});

test('migration receipts map to the same corrected payload and never carry edits in links', () => {
  for (const id of ['M101','M102','M103']) {
    const app=setup(false,'#'+id);
    const sample=app.window.ReceiptSample;
    const plain=obj=>JSON.parse(JSON.stringify(obj));
    assert.deepEqual(JSON.parse(app.get('source').value),plain(sample.legacy(sample.initial)));
    assert.deepEqual(app.output().xdm,plain(sample.expected(sample.initial)));
    assert.equal(app.get('receipt').hidden,false);
    app.edit({pageName:'private-entry'});
    assert.equal(app.get('migration').href,'/lab/migration.html#'+id);
    assert.equal(app.get('web').href,'/lab/web-sdk.html#'+id);
    app.sample('page');
    assert.equal(app.get('receipt').hidden,true);
    app.sample('M103');
    assert.equal(app.output().xdm.productListItems[0].priceTotal,4800);
  }
  assert.equal(setup(false,'#M101?bad').get('receipt').hidden,true);
});
