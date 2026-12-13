'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {summarize,samples,compare,expressExample} = require('../js/har-diff.js');
const html = fs.readFileSync('lab/har-diff.html','utf8');
const script = fs.readFileSync('js/har-diff.js','utf8');
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/measurement\.js|<form|<script[^>]+src="https?:/);
assert.doesNotMatch(script,/\bfetch\(|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|\.cookie\b|\.headers\b|\.response\.content|console\./);
const orderSample = require('../js/order-sample.js');
const express = expressExample(orderSample).map(summarize);
assert.deepEqual(express.map(e=>e.matches),[83,100]);
assert.deepEqual(express.map(e=>e.services.aa.repeats),[0,0]);
assert.deepEqual(compare(...express).fields.find(f=>f.name==='purchase'),
  {name:'purchase',a:83,b:100,state:'changed',kind:'aa'});
assert.doesNotMatch(JSON.stringify(express),/P-0|P-100|demo.example/);
// The two public entry points must share every control and stylesheet.
const single=fs.readFileSync('lab/har.html','utf8');
const workbench = page=>page.slice(page.indexOf('<noscript>'));
assert.equal(workbench(html),workbench(single));
for (const page of [html,single]) {
  for (const path of ['/js/har.js','/js/har-diff.js','/js/order-sample.js','/css/har.css','/css/har-diff.css']) assert.ok(page.includes(path));
  const ids=[...page.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
}
const [before,after] = samples();
const sample = compare(before,after);
assert.deepEqual([before.matches,after.matches],[6,5]);
assert.equal(sample.services.length,3);
assert.equal(before.services.aa.repeats,1);
assert.equal(after.services.aa.repeats,0);
assert.deepEqual(sample.fields.filter(f=>['missing','new'].includes(f.state)),[
  {name:'eVar4',a:3,b:0,state:'missing',kind:'aa'},
  {name:'eVar9',a:0,b:1,state:'new',kind:'aa'}
]);
assert.deepEqual(sample.services.find(s=>s.kind==='edge').codes,[
  {name:'200',a:1,b:2,state:'changed'},{name:'503',a:1,b:0,state:'missing'}
]);
assert.ok(compare(before,before).fields.every(f=>f.state==='same'));
assert.equal(compare(after,before).fields.find(f=>f.name==='eVar4').state,'new');

const har = (...entries)=>({log:{entries}});
const secret = 'NEVER_INCLUDE_THIS';
const request = (path, body, status=200)=>({
  request:{method:'POST',url:'https://site.example'+path,postData:{text:body}},
  response:{status,content:{text:secret}}
});
const capture = har(
  request('/b/ss/'+secret,'events=event1,event1&v1='+secret),
  request('/ee/v1/collect',JSON.stringify({events:[{data:{__adobe:{analytics:{events:'event1',eVar1:secret}}}}]}),0),
  request('/ee/v1/collect','invalid'+secret,404),
  request('/other','v4=no')
);
const safe = summarize(capture);
assert.equal(safe.matches,3);
assert.equal(safe.services.aa.fields.event1,1);
assert.equal(safe.services.edge.fields.event1,1);
assert.equal(safe.services.edge.codes.unknown,1);
assert.equal(safe.services.edge.partial,1);
assert.doesNotMatch(JSON.stringify(safe),/NEVER_INCLUDE_THIS|site\.example|https?:/);
const empty = summarize(har());
assert.ok(compare(safe,empty).fields.every(f=>f.state==='missing'));
assert.ok(compare(empty,safe).fields.every(f=>f.state==='new'));
assert.throws(()=>summarize({log:{}}),/invalid/);
assert.throws(()=>summarize({log:{entries:new Array(10001)}}),/rows/);

class Element {
  textContent = '';
  children = [];
  dataset = {};
  listeners = {};
  style = {};
  append(...els) {this.children.push(...els);}
  replaceChildren(...els) {this.children = els;}
  addEventListener(type,fn) {this.listeners[type]=fn;}
  setAttribute(name,value) {this[name]=value;}
  fire(type='click',event={}) {return this.listeners[type](event);}
  scrollIntoView() {}
  focus() {this.focused=true;}
  get text() {return [this.textContent,...this.children.map(e=>e.text)].filter(Boolean).join(' ');}
}
const nodes = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const get = id => nodes['hd-'+id];
const document = Object.assign(new Element(),{getElementById:key=>nodes[key],createElement:()=>new Element()});
let japanese = false;
const window = Object.assign(new Element(),{LabUI:{text:(en,ja)=>japanese?ja:en}});
const scope = vm.createContext({document,window,URL,URLSearchParams,location:{hash:'#express'}});
vm.runInContext(fs.readFileSync('js/order-sample.js','utf8'),scope);
vm.runInContext(fs.readFileSync('js/har-qa.js','utf8'),scope);
vm.runInContext(fs.readFileSync('js/har.js','utf8'),scope);
vm.runInContext(script,scope);
assert.equal(get('case').hidden,false);
assert.equal(get('compare')['aria-pressed'],'true');
assert.match(get('list').text,/purchase Count changed 83 → 100/);
const field = name => get('list').children.find(line=>line.children[1].text===name);
const drill = (name,side)=>field(name).children[3].children[side==='before'?0:2].fire();
drill('purchase','before');
assert.match(nodes['har-status'].text,/83 of 83/);
assert.equal(get('inspect-before').focused,true);
assert.equal(nodes['har-field'].hidden,false);
assert.match(nodes['har-field'].text,/purchase/);
nodes['har-next'].fire();
assert.equal(nodes['har-position'].text,'2 / 11');
get('inspect-after').fire();
assert.match(nodes['har-status'].text,/100 of 100/);
assert.equal(nodes['har-field'].hidden,true);
get('inspect-before').fire();
assert.equal(nodes['har-position'].text,'2 / 11');
assert.equal(nodes['har-field'].hidden,false);
nodes['har-field'].fire();
assert.equal(nodes['har-field'].hidden,true);
get('compare').fire();
assert.equal(nodes['har-timeline'].hidden,true);
assert.equal(get('comparison').hidden,false);
get('demo').fire();
assert.equal(get('case').hidden,true);
assert.match(get('status').text,/eVar4/);
assert.match(get('services').text,/HTTP 503 1 → 0/);
assert.match(get('list').text,/eVar9 After only 0 → 1/);
drill('eVar9','after');
assert.equal(nodes['har-count'].text,'1–1 / 1 requests');
assert.match(nodes['har-list'].text,/eVar9/);
assert.doesNotMatch(nodes['har-list'].text,/eVar4/);
get('compare').fire();
drill('eVar4','before');
assert.equal(nodes['har-count'].text,'1–3 / 3 requests');
assert.match(nodes['har-list'].text,/eVar4/);
assert.doesNotMatch(nodes['har-list'].text,/eVar9/);
get('compare').fire();
assert.match(get('filters')['aria-label'],/fields and events by service/);
get('edge').fire();
assert.equal(get('list').children.length,0);
get('changed').checked=false;
get('changed').fire('change');
assert.match(get('list').text,/xdm.commerce.purchases/);
get('all').fire();
assert.equal(get('pager').hidden,false);
get('next').fire();
assert.match(get('position').text,/2 \/ 2/);
get('prev').fire();
assert.equal(get('prev').disabled,true);

const fake = {name:secret+'.HAR',size:400,text:async()=>'\uFEFF'+JSON.stringify(capture)};
const drop = (side,...files)=>get(side).fire('drop',{preventDefault(){},dataTransfer:{files}});
(async()=>{
  await drop('after',fake);
  assert.equal(get('results').hidden,true);
  assert.match(get('before-state').text,/Drop/);
  get('before-file').files=[fake];
  await get('before-file').fire('change');
  assert.equal(get('results').hidden,false);
  assert.match(get('services').text,/No status 1 → 1/);
  assert.match(get('status').text,/only in part/);
  assert.doesNotMatch(Object.values(nodes).map(el=>el.text).join(' '),/NEVER_INCLUDE_THIS|site\.example/);
  japanese=true;
  document.fire('lab:language');
  assert.match(get('services').text,/応答不明/);
  assert.match(get('after-state').text,/4件中3件/);
  // eVar48 is present in both payloads, but the second one reaches the parser limit earlier.
  const params = Array.from({length:48},(_,i)=>'v'+(i+1)+'=x').join('&');
  const bounded = body=>({...fake,text:async()=>JSON.stringify(har(request('/b/ss/sample',body)))});
  await drop('before',bounded(params));
  await drop('after',bounded('v49=x&'+params));
  assert.match(get('filters')['aria-label'],/項目とイベントをサービス別/);
  assert.match(get('list').text,/eVar48 修正前のみ検出 1 → 0/);
  assert.match(get('list').text,/eVar49 修正後のみ検出 0 → 1/);
  assert.match(get('status').text,/修正前のみ検出したものは1件.*修正後のみ検出したものは1件.*両方で送信/);
  assert.doesNotMatch(get('list').text+get('status').text,/消失|追加|消えた/);
  japanese=false;
  document.fire('lab:language');
  assert.match(get('list').text,/eVar48 Before only 1 → 0/);
  assert.match(get('list').text,/eVar49 After only 0 → 1/);
  assert.match(get('status').text,/Recognized field and event names.*Before only 1.*After only 1.*even when sent in both/);
  assert.doesNotMatch(get('list').text+get('status').text,/missing|removed|added|new field/i);
  japanese=true;
  document.fire('lab:language');
  for (const files of [[fake,fake],[{...fake,name:'input.txt'}],[{...fake,size:8388609}],
    [{...fake,text:async()=>'<html>'+secret}],[{...fake,text:async()=>{throw new Error(secret);}}]]) {
    await drop('after',...files);
    assert.ok(get('results').hidden);
    assert.equal(get('after-state').className,'hd-error');
    assert.doesNotMatch(get('after-state').text,/NEVER_INCLUDE_THIS/);
    assert.equal(get('services').children.length,0);
  }
  let finish;
  const pending = drop('after',{...fake,text:()=>new Promise(resolve=>{ finish=resolve; })});
  get('clear').fire();
  finish(JSON.stringify(capture));
  await pending;
  assert.ok(get('results').hidden);
  assert.match(get('after-state').text,/ドロップ/);
  await Promise.all([drop('before',fake),drop('after',fake)]);
  assert.equal(get('results').hidden,false);
  window.fire('pagehide');
  assert.ok(get('results').hidden);
  assert.equal(get('list').children.length,0);
  get('demo').fire();
  assert.match(get('status').text,/重複候補/);
  get('express').fire();
  assert.match(get('status').text,/83件から100件/);
  await drop('before',fake);
  assert.equal(get('case').hidden,true);
  assert.equal(get('inspect-after').disabled,true);
  assert.equal(get('inspect-before')['aria-pressed'],'true');
  const late = drop('after',{...fake,text:()=>new Promise(resolve=>{finish=resolve;})});
  window.fire('pagehide');
  finish(JSON.stringify(capture));
  await late;
  assert.equal(get('list').children.length,0);
  assert.equal(nodes['har-list'].children.length,0);
  assert.equal(nodes['har-field'].text,'');
  assert.equal(get('inspect-after').disabled,true);
  assert.equal(get('inspect-before').disabled,true);
  console.log('PASS unified inspector, drilldown on A/B, filter restoration, incident replay, HAR Diff counts, service isolation, field changes, response codes, file selection, drag and drop, masking, filters, races and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
