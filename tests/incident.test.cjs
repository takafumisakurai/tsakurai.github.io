'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {express, capture} = require('../js/order-sample.js');
const {run,resume} = require('../js/incident.js');
const {analyze} = require('../js/har.js');
const {find} = require('../js/discovery.js');
const base = express(false), fixed = express(true);
assert.deepEqual(base.ledger, fixed.ledger);
assert.equal(new Set(base.ledger.map(o=>o.id)).size,100);
assert.equal(base.ledger.filter(o=>o.fast).length,17);
assert.equal(fixed.ledger[83].id,'P-084');
for (const [sample,n] of [[base,83],[fixed,100]]) {
  const rows=analyze(capture(sample.requests)).rows;
  assert.equal(rows.length,n);
  assert.ok(rows.every(r=>r.fields.includes('purchase') && r.fields.includes('purchaseID') && r.code===200));
  assert.deepEqual(sample.report.map(o=>o.id),sample.ledger.slice(0,n).map(o=>o.id));
}
for(let bits=0;bits<8;bits++){
  const standard=!!(bits&4), express=!!(bits&2), deduplicate=!!(bits&1);
  const result=run({standard,express,deduplicate});
  assert.equal(result.valid,bits===7);
  assert.equal(result.counts.missing,(!standard?83:0)+(!express?17:0));
  assert.equal(result.counts.extra,deduplicate?0:Number(express)+Number(standard));
  assert.equal(result.sent,result.purchases);
  const state=resume('#case-3-'+bits.toString(2).padStart(3,'0'));
  assert.deepEqual(state.rules,{standard,express,deduplicate});
  assert.equal(state.step,bits===7?3:2);
}
for (const hash of ['#case-5-111','#case-1-x','#case-3-1010','#alert','']) assert.equal(resume(hash).step,0);
for(const [search,path] of Object.entries({
  'SPA':'/5.html#spa','FPID':'/lab/web-sdk.html#fpid-title','フォーム':'/5.html#form',
  'キャンペーン':'/5.html#campaign','ログイン':'/5.html#account','動画':'/5.html#media',
  digitalData:'/5.html#data-layer', '時差':'/2.html#timezone', '模擬ショップ':'/lab/shop.html',
  'メディア計測ラボ':'/lab/media.html','Technical Support Lab':'/lab/incident.html',
  'Customer Identity':'/lab/identity.html#journey'
}))assert.equal(find(search)[0].path,path,search);
const source=path=>fs.readFileSync(path,'utf8');
for(const id of ['incident','shop','media']){
  const path='/lab/'+id+'.html', template=source(path.slice(1));
  assert.ok(source('start.html').includes('href="'+path+'"'));
  assert.ok(source('sitemap_with_titles.html').includes('href="'+path+'"'));
  assert.match(template,/connect-src 'none'/);
  assert.doesNotMatch(template,/measurement\.js|target-lab\.js|adobedtm\.com/);
  assert.doesNotMatch(source('js/'+id+'.js'),/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|tsMeasurement|localStorage|sessionStorage)\b/);
}
console.log('PASS one ledger across HAR and reports, 8 rule states, 12 search destinations, local-only exercises');

// Drive the interaction handlers in both languages using the actual script order in the page.
const vm = require('node:vm');
function exercise(lang) {
  class Element {
    constructor(tag){this.tag=tag;}
    children=[]; classes=new Set(); events={};
    classList={
      toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k),
      add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)
    };
    setAttribute(k,v){this[k]=v;}
    addEventListener(k,fn){(this.events[k]||=[]).push(fn);}
    fire(k){for(const fn of this.events[k]||[])fn();}
    replaceChildren(...els){this.children=els;}
    append(...els){this.children.push(...els);}
    querySelector(sel){return this.children.find(e=>e.classes.has(sel.slice(1)));}
    focus(){}
    scrollIntoView(){}
    get content(){return (this.textContent||'')+this.children.map(c=>c.content).join(' ');}
  }
  const template=source('lab/incident.html');
  const elements={};
  for (const [,tag,id] of template.matchAll(/<(\w+) [^<>]*?id="(ic-[\w-]+)"/g))elements[id]=new Element(tag);
  const document=new Element('document'),location={hash:''};
  const get=id=>elements['ic-'+id];
  document.getElementById=id=>elements[id] || get('work').children.find(el=>el.id===id);
  document.querySelector=()=>new Element('div');
  document.createElement=tag=>new Element(tag);
  const window={LabUI:{text:(en,ja)=>lang==='ja'?ja:en}};
  const history={replaceState(_state,_title,path){location.hash=path;}};
  const env=vm.createContext({URL, URLSearchParams, window,document,location,history});
  get('order').value=84;
  for(const [,file] of template.matchAll(/src="\/js\/([^"?]+)(?:\?[^"]*)?"/g)){
    if(!['lab-shell.js','discovery.js'].includes(file))vm.runInContext(source('js/'+file),env,{filename:file});
  }
  const advance=()=>get('next').fire('click');
  const goBack=()=>get('back').fire('click');
  const select=(n,checked=true)=>{
    const el=get('work').children.filter(c=>c.tag==='label')[n].children[0];
    el.checked=checked;
    el.fire('change');
  };
  const links=()=>get('links').children.map(el=>el.href);
  assert.equal(get('map').children.length,100);
  assert.match(get('count').content,/83/);
  assert.equal(get('id').textContent,'P-084');
  get('map').children[82].fire('click');
  assert.equal(get('id').textContent,'P-083');
  assert.ok(links().includes('/lab/assistant.html#purchase-1'));
  advance();
  select(0);advance();
  assert.ok(get('feedback').textContent);
  select(1);advance();
  assert.equal(location.hash,'#case-2-101');
  advance();
  assert.ok(get('feedback').textContent);
  select(1);select(2,false);
  assert.match(get('work').content,/102/);
  advance();
  assert.equal(location.hash,'#case-2-110');
  select(2);
  assert.ok(links().includes('/lab/reconcile.html#express-fixed'));
  assert.ok(links().includes('/lab/analyzer.html#express-fixed'));
  advance();
  assert.match(get('work').content,/381,700/);
  assert.equal(location.hash,'#case-3-111');
  goBack();advance();advance();
  assert.equal(location.hash,'#case-4-111');
  select(0);select(1);advance();
  assert.ok(get('feedback').textContent);
  select(1,false);select(2);advance();
  assert.ok(get('work').children.some(el=>el.href==='/lab/assistant.html#purchase-3'));
  assert.ok(links().includes('/lab/evaluator.html#purchase-3'));
  assert.match(get('work').content,lang==='ja'?/補完していません/:/not been restored/);
  advance();
  assert.equal(location.hash,'#case-0-101');
}
exercise('en');exercise('ja');
console.log('PASS bilingual incident simulation, incorrect answers, receipt replays, verified links, final review and reset');
