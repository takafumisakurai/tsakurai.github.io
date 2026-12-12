'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {summarize,samples,compare} = require('../js/har-diff.js');
const html = fs.readFileSync('lab/har-diff.html','utf8');
const script = fs.readFileSync('js/har-diff.js','utf8');
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/measurement\.js|<form|<script[^>]+src="https?:/);
assert.doesNotMatch(script,/\bfetch\(|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|\.cookie\b|\.headers\b|\.response\.content|console\./);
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
  get text() {return [this.textContent,...this.children.map(e=>e.text)].join(' ');}
}
const nodes = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const get = id => nodes['hd-'+id];
const document = Object.assign(new Element(),{getElementById:key=>nodes[key],createElement:()=>new Element()});
let japanese = false;
const window = Object.assign(new Element(),{LabUI:{text:(en,ja)=>japanese?ja:en}});
const scope = vm.createContext({document,window,URL,URLSearchParams});
vm.runInContext(fs.readFileSync('js/har.js','utf8'),scope);
vm.runInContext(script,scope);
assert.match(get('status').text,/eVar4/);
assert.match(get('services').text,/HTTP 503 1 → 0/);
assert.match(get('list').text,/eVar9 After only 0 → 1/);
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
  console.log('PASS HAR Diff counts, service isolation, field changes, response codes, file selection, drag and drop, masking, filters, races and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
