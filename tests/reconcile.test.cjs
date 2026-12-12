'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {replay, reconcile, pageRows} = require('../js/reconcile.js');
const html = fs.readFileSync('lab/reconcile.html', 'utf8');
const source = fs.readFileSync('js/reconcile.js', 'utf8');
assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|\.cookie|localStorage|sessionStorage|tsMeasurement|innerHTML/);
assert.doesNotMatch(html, /measurement\.js|<script[^>]+src="https?:/);

const initial = reconcile(replay());
assert.deepEqual([initial.orders, initial.sent, initial.reported], [100,102,100]);
assert.deepEqual([initial.book, initial.sales], [381700,384300]);
assert.deepEqual(initial.counts,{ok:92, missing:4, extra:4});
assert.deepEqual(pageRows(initial.rows, 'missing', 0).slice.map(r=>r.id), ['P-007','P-021','P-066','P-087']);
assert.deepEqual(pageRows(initial.rows, 'extra', 0).slice.map(r=>r.id), ['P-013','P-044','P-072','P-098']);
assert.equal(pageRows(initial.rows, 'issues', 0).total, 8);
assert.equal(pageRows(initial.rows, 'all', 9).slice[9].id, 'P-100');
assert.equal(initial.rows[6].hits.length, 0);
assert.equal(initial.rows[20].hits[0].destination, 'Test');
assert.deepEqual(initial.rows[12].hits.map(h => h.source), ['Tags','Legacy']);

// A different physical ordering of the logs cannot alter the result of joining by ID.
for (const express of [false,true]) for (const route of [false,true]) for (const legacy of [false,true]) {
  const records = replay({express, route, legacy});
  records.requests.reverse();
  records.report.unshift(...records.report.splice(15,20));
  const result = reconcile(records);
  const missing = (express ? 0 : 2) + (route ? 0 : 2);
  const extra = legacy ? 0 : 4;
  assert.deepEqual(result.counts, {ok:100-missing-extra, missing, extra});
  assert.equal(result.sent, 100 - (express ? 0 : 2) + extra);
  assert.equal(result.reported, 100 - missing + extra);
  assert.equal(new Set(records.requests.map(r=>r.request)).size, result.sent);
  for (const row of result.rows) {
    for (const entry of row.entries) {
      assert.equal(entry.id, row.id);
      assert.equal(entry.amount, row.amount);
      assert.ok(row.hits.some(r => r.id === row.id && r.request === entry.request && r.destination === 'Shop'));
    }
  }
  if (express && route && legacy) {
    assert.equal(result.sales, result.book);
    assert.equal(pageRows(result.rows,'issues',0).total,0);
    assert.ok(result.rows.every(r => r.entries.length === 1 && r.hits.length === 1));
  }
}
assert.deepEqual(reconcile(replay()), initial);

// Exercise the actual UI listeners against the identifiers present in the template.
class Element {
  events = {};
  children = [];
  isConnected = true;
  setAttribute(k, v) { this[k] = v; }
  addEventListener(k, fn) { this.events[k] = fn; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  focus() { this.focused = true; }
  scrollIntoView() { this.scrolled = true; }
}
const nodes = Object.fromEntries([...html.matchAll(/\bid="(rc-[^"]+)"/g)].map(([,id])=>[id,new Element()]));
const get = key => nodes['rc-' + key];
const document = Object.assign(new Element(), {
  getElementById:id => nodes[id],
  createElement:() => new Element()
});
let ja = false;
get('filter').value = 'issues';
const location = {hash:''};
const window = Object.assign(new Element(),{LabUI:{text:(en,jp)=>ja ? jp : en}});
const history={replaceState(_state,_title,hash){location.hash=hash;}};
const context=vm.createContext({document,window,location,history});
for(const src of ['order-sample','reconcile-model','reconcile']) {
  assert.ok(html.includes('src="/js/'+src+'.js"'));
  vm.runInContext(fs.readFileSync('js/'+src+'.js','utf8'),context);
}
assert.equal(get('counts').href,'/lab/analyzer.html#audit-000');
assert.equal(get('map').children.length,100);
assert.equal(get('rows').children.length,8);
assert.match(get('delta').textContent,/\+¥2,600/);
const first = get('rows').children[0];
first.open = true;
first.events.toggle();
ja = true;
document.events['lab:language']();
assert.equal(get('rows').children[0].open,true);
assert.match(get('rows').children[0].children[1].children[2].textContent,/簡易購入/);
for (const fix of ['route','legacy','express']) {
  get(fix).checked = true;
  get(fix).events.change();
}
assert.match(get('summary').textContent,/一致しました/);
assert.equal(location.hash,'#audit-111');
assert.equal(get('count').textContent,'0');
assert.equal(get('pages').hidden,true);
get('filter').value = 'all';
get('filter').events.change();
assert.equal(get('pages').hidden,false);
assert.equal(get('prev').disabled,true);
get('next').events.click();
assert.equal(get('count').textContent, '11–20 / 100');
get('prev').events.click();
assert.equal(get('count').textContent, '1–10 / 100');
get('reset').events.click();
assert.equal(get('filter').value,'issues');
assert.equal(get('rows').children.length,8);
assert.equal(get('rows').children[0].open,false);
assert.equal(get('legacy').checked,false);
for (const hash of ['#express','#express-fixed']) {
  location.hash=hash;
  window.events.hashchange();
  const fixed=hash==='#express-fixed';
  assert.equal(get('sends').textContent,fixed ? 100 : 83);
  assert.equal(get('route-option').hidden,true);
  assert.equal(get('har').href,'/lab/har-diff.html#express');
  assert.equal(get('missing').textContent,fixed ? 0 : 17);
  assert.equal(get('counts').href,'/lab/analyzer.html'+hash);
  if(!fixed) assert.equal(get('rows').children[0].children[0].children[0].textContent,'P-084');
}
get('reset').events.click();
assert.equal(get('counts').href,'/lab/analyzer.html#express');
get('sample').value='audit';
get('sample').events.change();
assert.equal(get('sends').textContent,102);
assert.equal(get('route-option').hidden,false);
for(let i=0; i<8; i++){
  location.hash='#audit-'+i.toString(2).padStart(3,'0');
  window.events.hashchange();
  const model=window.Reconciliation;
  assert.equal(get('counts').href,'/lab/analyzer.html'+location.hash);
  assert.equal(get('sends').textContent,model.records(model.decode(location.hash)).requests.length);
}
assert.equal(window.Reconciliation.decode('#express-fixed/extra'),null);
console.log('PASS Data Reconciliation · order ID joins, revenue, eight repair combinations, evidence, filters, paging and language');
