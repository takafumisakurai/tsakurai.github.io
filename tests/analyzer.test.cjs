'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(file, 'utf8');
const html = read('lab/analyzer.html');
const source = read('js/analyzer.js');
assert.ok(html.indexOf('/js/trace-model.js') >= 0 && html.indexOf('/js/trace-model.js') < html.indexOf('/js/analyzer.js'));
assert.doesNotMatch(html, /measurement\.js|adobedtm|<form/i);
assert.doesNotMatch(source, /fetch\(|innerHTML|sendBeacon|localStorage|sessionStorage|XMLHttpRequest/);

class Element {
  children = [];
  listeners = {};
  value = '';
  textContent = '';
  addEventListener(type,fn) {this.listeners[type] = fn;}
  fire(type='click') {return this.listeners[type]();}
  setAttribute(key,value) {this[key] = value;}
  append(...nodes) {this.children.push(...nodes);}
  replaceChildren() {this.children = [];}
  focus() {this.focused=true;}
  select() {this.selected=true;}
  get text() {return [this.textContent,...this.children.map(el=>el.text)].join(' ');}
}
const nodes = Object.fromEntries(Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>[m[1],new Element()]));
const byId = id => nodes[id];
const document = Object.assign(new Element(),{createElement:()=>new Element(),getElementById:byId});
const location = {hash:''};
let ja=false;
const window = Object.assign(new Element(),{LabUI:{text:(en,jp)=>ja?jp:en}});
const navigator = {};
const ctx = vm.createContext({document,window,location,navigator});
vm.runInContext(read('js/trace-model.js'),ctx);
vm.runInContext(read('js/order-sample.js'),ctx);
vm.runInContext(read('js/reconcile-model.js'),ctx);
vm.runInContext(source,ctx);

const input=byId('batch-log'), draft=byId('reply'), ranking=byId('ranking');
function edit(data) {
  input.value = data;
  input.fire('input');
  assert.ok(byId('findings').hidden);
  assert.equal(draft.value,'');
  byId('analyze').fire();
}
function select(key) {
  byId('preset').value=key;
  byId('preset').fire('change');
}
function fragment(hash) { location.hash=hash; window.fire('hashchange'); }
assert.match(byId('flow-title').text,/17 fewer/);
assert.match(byId('predictions').text,/Missing sends · 5\/5/);
assert.match(draft.value,/100 actions, 83 send attempts/);
byId('reply-ja').fire();
assert.match(draft.value,/操作100件.*送信試行は83件/);
assert.doesNotMatch(draft.value,/[a-z]/i);
byId('reply-en').fire();
for(const [key,label] of Object.entries({purchase:'Missing sends',healthy:'Counts match',duplicate:'Extra sends',transport:'Delivery gap',reporting:'Reporting gap'})) {
  select(key);
  assert.ok(byId('predictions').text.includes(label));
  assert.ok(!byId('log-error').textContent);
  assert.ok(!byId('findings').hidden);
  assert.doesNotMatch(byId('volume').d,/NaN|Infinity/);
}
select('mixed');
assert.match(byId('flow-title').text,/hide gaps/);
assert.deepEqual(ranking.children.map(li=>li.children[0].textContent),['Extra sends','Delivery gap','Missing sends']);
assert.deepEqual(ranking.children.map(li=>li.children[1].textContent),['Gap of 10 · 1 batch','Gap of 6 · 1 batch','Gap of 4 · 1 batch']);
assert.match(draft.value,/individual counts differ/);
fragment('#trace=50,50,50,31');
assert.match(input.value,/50,50,50,31/);
assert.match(draft.value,/31 reported events/);
fragment('#trace=50,50,31,31');
assert.match(input.value,/50,50,31,31/);
assert.match(byId('predictions').text,/Delivery gap/);
fragment('#mixed');
assert.equal(ranking.children.length,3);
for(let i=0; i<8; i++){
  const bit = i.toString(2).padStart(3,'0');
  fragment('#audit-'+bit);
  const totals=byId('case-values').children.map(row=>row.children[1].textContent);
  const sends = 100 - (i&4 ? 0 : 2) + (i&1 ? 0 : 4);
  assert.deepEqual(totals,['100',String(sends),'—',String(sends-(i&2 ? 0 : 2))]);
  assert.equal(byId('case-trace').href,'/lab/reconcile.html#audit-'+bit);
  assert.ok(byId('csv-mode').hidden && byId('case-assist').hidden);
  assert.equal(draft.value,'');
}
for (const [hash,tag] of [['#express','purchase-1'],['#express-fixed','purchase-3'],['#cart','duplicate-1'],['#person','person-1']]) {
  fragment(hash);
  assert.equal(byId('case-assist').href,'/lab/assistant.html#'+tag);
  assert.ok(!byId('case-assist').hidden);
  assert.ok(!byId('case-counts').hidden);
  assert.equal(byId('findings').hidden,true);
}
fragment('#trace=private%40example.org');
assert.ok(!byId('csv-mode').hidden);
assert.doesNotMatch(input.value,/private/);
edit('20,10,5,5');
assert.match(byId('predictions').text,/Missing sends · 3\/5/);
assert.equal(ranking.children.length,2);
// Equal count differences. The model favors the larger relative drop in delivery.
edit('100,90,80,80');
assert.match(byId('predictions').text,/Delivery gap · 3\/5/);
assert.deepEqual(ranking.children.map(li=>li.children[0].textContent),['Delivery gap','Missing sends']);
assert.match(draft.value,/match send attempts to responses/);
edit('0,0,0,0');
assert.match(byId('predictions').text,/No activity/);
assert.doesNotMatch(byId('volume').d,/NaN|Infinity/);
edit('\uFEFFactions, attempted, accepted, reported\r\n'+'100,100,90,90\r\n'.repeat(24));
assert.match(draft.value,/2400 actions/);
assert.match(ranking.text,/Gap of 240 · 24 batches/);
for (const data of ['', 'a,b,c,d', 'private@example.com', 'actions,attempted,accepted,reported',
  '101,2,1,1', '1,2,3,4','2,2,1,2','5,,3,2','5,4,3,2,1','4.2,4,3,2','-1,0,0,0','0,0,0,0\n'.repeat(25),' '.repeat(4097)]) {
  edit(data);
  assert.ok(!byId('log-error').hidden);
  assert.doesNotMatch(byId('log-error').text,/private/);
  assert.equal(draft.value,'');
  assert.ok(byId('findings').hidden);
}
ja=true;
document.fire('lab:language');
assert.match(byId('log-error').text,/文字以内/);
select('mixed');
assert.match(draft.value,/内訳に差/);
assert.equal(draft.lang,'ja');
assert.match(ranking.text,/送信試行の超過/);
assert.doesNotMatch(draft.value,/[a-z]/i);
(async()=>{
  await byId('copy-reply').fire();
  assert.ok(draft.selected);
  let copied;
  navigator.clipboard={writeText:async text=>{copied=text;}};
  await byId('copy-reply').fire();
  assert.equal(copied,draft.value);
  assert.match(byId('copy-state').text,/コピーしました/);
  byId('clear-log').fire();
  assert.ok(input.focused);
  assert.equal(input.value,'');
  assert.equal(draft.value,'');
  console.log('PASS Analyzer k-NN, presets, hidden batch gaps, validation, language, deep links and clipboard fallback');
})().catch(error=>{console.error(error);process.exitCode=1;});
