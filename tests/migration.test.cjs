'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const html = readFileSync('lab/migration.html','utf8');
const source = readFileSync('js/migration.js','utf8');

assert.doesNotMatch(source,/fetch\(|innerHTML|sendBeacon|localStorage|XMLHttpRequest|sessionStorage|\beval\(/);
assert.doesNotMatch(html,/measurement\.js|src="https?:/);
for (const href of ['/lab/har-diff.html','/lab/xdm.html','/insights.html#xdm-events']) {
  assert.ok(html.includes('href="' + href + '"'));
}

class Element {
  dataset = {};
  style = {};
  attrs = {};
  events = {};
  children = [];
  addEventListener(name, fn) { this.events[name] = fn; }
  setAttribute(key, value) { this.attrs[key] = value; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  set selectedIndex(i) { this.value = this.options[i]; }
}

const nodes = {};
for (const [,id] of html.matchAll(/ id="([^"]+)"/g)) {
  assert.ok(!nodes[id],id);
  nodes[id] = new Element();
}
for (const [,id,body] of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)) {
  nodes[id].options = Array.from(body.matchAll(/option value="(\w+)"/g),m => m[1]);
  nodes[id].selectedIndex = 0;
}
const get = key => nodes['mig-' + key];
let japanese = false;
const document = Object.assign(new Element(),{getElementById:id=>nodes[id], createElement:()=>new Element()});
const window = {LabUI:{text:(en,ja) => japanese ? ja : en}};
const receipts = readFileSync('js/receipt-sample.js','utf8');
assert.doesNotMatch(receipts,/fetch\(|innerHTML|sendBeacon|localStorage|XMLHttpRequest|sessionStorage|\beval\(/);
vm.runInNewContext(receipts,{window,location:{hash:'#M101'}});
vm.runInNewContext(source,{window,document});
const select = (key,value) => {
  assert.ok(get(key).options.includes(value));
  get(key).value = value;
  get(key).events.change();
};
const click = id => get(id).events.click();
const figures = side => get('metrics').children.map(item => item.children[side].children[1].textContent);
const input = side => JSON.parse(get(side).textContent);

assert.deepEqual(figures(1), ['3','5','¥8,180','3']);
assert.deepEqual(figures(2), ['1','2','¥1,200','1']);
assert.match(get('status').textContent,/¥6,980/);
assert.equal(input('source').purchaseID,'M101');
assert.equal(get('legacy').href,'/lab/xdm.html#M101');
click('reset');
assert.equal(input('source').purchaseID,'M102');
assert.equal(input('candidate').data.__adobe.analytics.events,'event7');
assert.equal(input('candidate').data.__adobe.analytics.eVar5,'standard');
assert.equal(input('candidate').xdm._experience.analytics.customDimensions.eVars.eVar5,'express');
assert.equal(get('notes').children.length,2);
click('order-2');
assert.equal(get('notes').children.length,3);
assert.equal(input('source').products,';PN07;2;4800');
assert.equal(input('candidate').xdm.productListItems[0].priceTotal,2400);
select('events','xdm');
assert.match(get('status').textContent,/previous run/);
japanese = true;
document.events['lab:language']();
assert.match(get('status').textContent,/前回/);
assert.equal(input('candidate').data.__adobe.analytics.events,'event7');
assert.equal(input('source').purchaseID,'M103');
click('run');
assert.match(get('status').textContent,/売上差は¥3,600/);
assert.equal(input('candidate').data.__adobe.analytics.events,undefined);
assert.equal(get('notes').children.length,2);
japanese = false;
document.events['lab:language']();

// Independently check all combinations, including a monetary match with a wrong eVar.
let trials = 0;
for (const events of ['partial','full','xdm']) {
  for (const price of ['unit','line']) {
    for (const route of ['fixed','actual','omit']) {
      select('events',events);
      select('price',price);
      select('route',route);
      click('run');
      trials++;
      const lost = events === 'partial', short = price === 'unit';
      const total = lost ? (short ? '¥1,200' : '¥2,400') : (short ? '¥4,580' : '¥8,180');
      assert.deepEqual(figures(1),['3','5','¥8,180','3']);
      assert.deepEqual(figures(2),[lost ? '1':'3', lost ? '2':'5', total, {fixed:'1',actual:'3',omit:'0'}[route]]);
      assert.equal(get('status').dataset.match,String(!lost && !short && route === 'actual'));
      for (let i=0;i<3;i++) {
        click('order-' + i);
        const payload = input('candidate');
        assert.equal(get('map').href,'/lab/xdm.html#M10'+(i+1));
        assert.equal(get('web').href,'/lab/web-sdk.html#M10'+(i+1));
        const data = payload.data?.__adobe.analytics;
        assert.equal(payload.xdm.commerce.order.purchaseID,'M10' + (i+1));
        assert.equal(data?.events,i===0 || events==='xdm' ? undefined : lost ? 'event7':'purchase,event7');
        assert.equal(data?.eVar5, route==='fixed' ? 'standard':undefined);
        const expected = Number(lost && i!==0) + Number(short && i!==1) + Number(route==='omit' || (route==='fixed' && i!==0));
        assert.equal(get('order-' + i).attrs['aria-pressed'],'true');
        assert.equal(get('notes').children.length,expected || 1);
        if (!expected) assert.match(get('notes').children[0].textContent,/agree/);
      }
    }
  }
}
click('reset');
assert.equal(input('source').purchaseID,'M102');
assert.deepEqual(figures(2),['1','2','¥1,200','1']);
console.log('PASS Web SDK migration · ' + trials + ' mapping combinations, receipt traces, bilingual pending results and reset');
