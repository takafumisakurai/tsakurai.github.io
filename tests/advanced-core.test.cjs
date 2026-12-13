'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('../advanced/core.js');
require('../advanced/research.js');
const html=fs.readFileSync('advanced.html','utf8');
const {orders,cohort,fmt,esc,rng,metrics}=Advanced.context('core');
assert.equal(cohort.length,20000);
assert.equal(orders.length,1000);
const people=new Map(cohort.map(p=>[p.id,p]));
assert.equal(people.size,cohort.length);
const buyers=new Set(orders.map(o=>o.person));
assert.equal(buyers.size,980);
assert.ok(cohort.every(p=>p.purchased===buyers.has(p.id)));
for (const [i,o] of orders.entries()){
  assert.equal(o.id,'K'+String(i+1).padStart(4,'0'));
  for(const k of ['day','channel','device'])assert.equal(o[k],people.get(o.person)[k]);
  assert.ok(Object.isFrozen(o));
}
assert.deepEqual(Advanced.dataset().orders,orders);
assert.notDeepEqual(Advanced.dataset(260902).orders,orders);
for(const [key,v] of Object.entries({amount:12000000,aa:9156000,cja:11016000}))
  assert.equal(orders.reduce((s,o)=>s+o[key],0),v);
assert.equal(esc('<a>'),'&lt;a&gt;');
assert.equal(fmt(12000000),'12,000,000');
assert.equal(rng(12)(),rng(12)());
assert.doesNotMatch(metrics([['<a>','<svg>']]),/<a>|<svg>/);
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/measurement\.js|adobedtm\.com/);
assert.equal(Advanced.catalog.length,10);
for (const {id,refs} of Advanced.catalog){
  assert.ok(html.includes('src="advanced/'+id+'.js"') && html.includes('id="'+id+'"'));
  assert.ok(refs.every(n=>Advanced.references[n][1].startsWith('https://')));
  const script=fs.readFileSync('advanced/'+id+'.js','utf8');
  assert.doesNotMatch(script,/\b(?:fetch|eval|sendBeacon|XMLHttpRequest|localStorage|sessionStorage)\b/);
  require('../advanced/'+id+'.js');
  assert.equal(typeof Advanced.modules[id].render,'function');
}
assert.equal(Advanced.context('incident','ja').t('one','一'),'一');
console.log('PASS Advanced Lab catalog, fixed ledger, allocation links, local-only modules');
