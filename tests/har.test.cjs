'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {analyze,sample} = require('../js/har.js');
const html = fs.readFileSync('lab/har.html','utf8');
const source = fs.readFileSync('js/har.js','utf8');
assert.doesNotMatch(source,/\bfetch\(|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|\.cookie\b|\.headers\b|\.response\.content|console\./);
assert.doesNotMatch(html,/measurement\.js|<form|<script[^>]+src="https?:/);
assert.match(html,/connect-src 'none'/);
const demo = analyze(sample());
assert.equal(demo.total,7);
assert.deepEqual(demo.rows.map(r=>r.kind),['target','aa','edge','aa','aa','edge']);
assert.deepEqual(demo.rows.filter(r=>r.flagged).map(r=>r.id),[6,7]);
assert.equal(demo.rows[4].repeat,5);
assert.equal(demo.rows[5].code,503);
assert.equal(demo.rows[0].offset,0);
assert.deepEqual(demo.rows[0].fields,['execute.mboxes']);
assert.ok(demo.rows[2].fields.includes('xdm.commerce.purchases'));
assert.ok(demo.rows[4].fields.includes('eVar4'));
assert.ok(demo.rows[5].fields.includes('event20'));

const secret = 'DO_NOT_REVEAL';
const envelope = entries => ({log:{entries}});
const analyzeList = entries => analyze(envelope(entries)).rows;
const line = (path,ms=0,body=null,code=200) => ({
  startedDateTime:new Date(1740010000000+ms).toISOString(),
  serverIPAddress:'192.0.2.10',time:130.9,
  request:{url:'https://'+secret+'.example'+path,method:body?'POST':'GET',
    headers:[{name:'Authorization',value:secret}],cookies:[{name:'id',value:secret}],postData:body?{text:body}:null},
  response:{status:code,content:{text:'<img src=x>'+secret}}
});
const data = '/b/ss/suite/1/JS-2/s566?v250='+secret+'&c75='+secret+'&v251=a&c76=b&v1x=bad&ev=event1000%3A'+secret+'%2Cpurchase%2Cevent9999%2C'+secret+'&mid='+secret;
const post = 'pageName='+secret+'&v1='+secret+'&prop10=value&events=event8%3D3&c.&v2='+secret+'&.c';
const custom = {eVars:{eVar55:secret},props:{prop4:secret},[secret]:secret};
const edge = JSON.stringify({events:[{xdm:{_experience:{analytics:{customDimensions:custom,event1to100:{event20:{id:secret},event999:{value:3}}}},
  commerce:{purchases:{value:1}},identityMap:{[secret]:secret},[secret]:secret},data:{__adobe:{analytics:{eVar10:secret,events:'event9:'+secret}}}}]});
const target = JSON.stringify({execute:{mboxes:[{name:secret}]},prefetch:{views:[{name:secret}]},notifications:[{id:secret}]});
const capture = [
  line(data,1001),line(data,0),line(data,2001),
  line('/b/ss/site/1/JS-2/s01',2050,post),line('/b/ss/site/1/JS-2/s02',2100,post.replace('value','other')),
  line('/ee/va6/v1/interact?configId=one&requestId=abc',2500,edge),
  line('/ee/va6/v1/interact?configId=one&requestId=def',2700,edge),
  line('/ee/va6/v1/interact?configId=two&requestId=def',2800,edge),
  line('/rest/v1/delivery?client='+secret,3200,target,400),
  line('/favicon.ico',10,null,500),line('/anything?src=/b/ss/site'),line('/ee/v1/other'),line('/rest/v1/delivery'),
  line('/b/ss/test',3500,null,0),
  {request:{url:'https://lab.tt.omtrdc.net/rest/v1/delivery',method:'POST',postData:{text:target}}},
  null, [], {request:{method:'HEAD',url:'https://domain.invalid/b/ss/fake'}},
  {request:{method:'POST',url:'data:/ee/v1/collect'}},
  {request:{method:'GET',url:'invalid'}},
  {request:{method:'GET',url:'https://site.test/b/ss/suite',queryString:[{name:'v2',value:secret}]},time:-1},
  {request:{method:'POST',url:'https://site.test/b/ss/suite',postData:{params:[{name:'events',value:'scAdd,event4=2'}]}}}
];
const rows = analyzeList(capture);
assert.equal(rows.length,13);
assert.deepEqual(rows.map(r=>r.id),[2,1,3,4,5,6,7,8,9,14,15,21,22]);
assert.deepEqual(rows.filter(r=>r.repeat).map(r=>[r.id,r.repeat]),[[3,1],[7,6]]);
assert.equal(rows[0].time,131);
assert.deepEqual(rows[0].fields,['eVar250','prop75','events','event1000','purchase']);
assert.deepEqual(rows[3].fields,['pageName','eVar1','prop10','events','event8']);
assert.deepEqual(rows[5].fields,['xdm','xdm.commerce.purchases','xdm._experience.analytics','eVar55','prop4','event20','data.__adobe.analytics','eVar10','events','event9']);
assert.deepEqual(rows[8].fields,['execute.mboxes','prefetch.views','notifications']);
assert.ok(rows[8].flagged && rows[9].flagged);
assert.equal(rows[9].code,null);
assert.equal(rows[10].offset,null);
assert.equal(rows[11].time,null);
assert.deepEqual(rows[11].fields,['eVar2']);
assert.deepEqual(rows[12].fields,['events','scAdd','event4']);
const forbidden = /DO_NOT_REVEAL|do_not_reveal|192\.0\.2|Authorization|https?:|tt\.omtrdc|<img|174001|2025-|identityMap|requestId|abc|suite|SKU1/;
assert.doesNotMatch(JSON.stringify(rows),forbidden);
assert.doesNotMatch(JSON.stringify(demo),forbidden);
assert.throws(()=>analyze({log:{entries:{}}}),/invalid/);
assert.throws(()=>analyze(envelope(new Array(10001))),/rows/);
assert.equal(analyzeList([]).length,0);
const partial = analyzeList([line('/ee/v1/collect',0,'{'),line('/b/ss/site',1001,'v1='+'z'.repeat(131072)),
  line('/b/ss/site',1201,'a=z&'.repeat(513)),line('/b/ss/site',1202,Array.from({length:100},(_,i)=>'v'+(i+1)+'=x').join('&'))]);
assert.ok(partial.every(r=>r.partial && !r.repeat));
assert.equal(partial.at(-1).fields.length,48);

class Element {
  children = [];
  listeners = {};
  dataset = {};
  style = {};
  textContent = '';
  append(...nodes) {
    for (const child of nodes) {
      child.previousElementSibling = this.children.at(-1);
      this.children.push(child);
    }
  }
  replaceChildren(...nodes) { this.children=[]; this.append(...nodes); }
  addEventListener(key,listener) { this.listeners[key]=listener; }
  setAttribute(key,value) { this[key]=value; }
  fire(type='click',event={}) { return this.listeners[type](event); }
  scrollIntoView() {}
  get text() {return [this.textContent,...this.children.map(e=>e.text)].join(' ');}
}
const elements = Object.fromEntries(Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>[m[1],new Element()]));
const get = id => elements['har-'+id];
const hd = id => elements['hd-'+id];
const document = Object.assign(new Element(),{
  getElementById:id=>elements[id] || get('list').children.find(child=>child.id===id),
  createElement:()=>new Element()
});
let ja = false;
const window = Object.assign(new Element(),{LabUI:{text:(en,jp)=>ja?jp:en}});
const scope = vm.createContext({document,window,URL,URLSearchParams,location:{hash:''}});
const incident = {window:{},document:{getElementById:()=>null},URL,URLSearchParams};
vm.runInNewContext(source,incident);
assert.equal(incident.window.HarCapture.analyze(sample()).rows.length,6);
vm.runInContext(fs.readFileSync('js/har-qa.js','utf8'),scope);
vm.runInContext(source,scope);
vm.runInContext(fs.readFileSync('js/order-sample.js','utf8'),scope);
vm.runInContext(fs.readFileSync('js/har-diff.js','utf8'),scope);
assert.equal(hd('inspect-before')['aria-pressed'],'true');
assert.equal(hd('comparison').hidden,true);
assert.equal(get('timeline').hidden,false);
const detail = () => get('list').children.filter(el=>el.className==='har-detail' && !el.hidden);
assert.match(get('status').text,/6 of 7/);
assert.ok(!get('results').hidden);
assert.match(detail()[0].text,/Matches #05/);
get('list').children[0].fire();
assert.equal(detail().length,1);
assert.match(detail()[0].text,/execute.mboxes/);
get('list').children[0].fire();
assert.equal(detail().length,0);
get('flag').checked = true;
get('flag').fire('change');
assert.equal(get('list').children.length,4);
get('edge').fire();
assert.match(get('list').text,/503/);
get('target').fire();
assert.match(get('list').text,/No matches/);
hd('demo').fire();
assert.equal(get('flag').checked,false);
hd('spec').fire();
assert.equal(elements.spec.open,true);
assert.match(get('spec-status').text,/A · 1 \/ 4 matched.*B · 4 \/ 4 matched/);
assert.match(get('spec').text,/eVar155.*eVar161.*Possible repeat/);
assert.equal(get('export').disabled,false);
get('scope').value='aa';
get('scope').fire('change');
assert.match(get('spec-status').text,/B · 2 \/ 2 matched/);
assert.doesNotMatch(get('spec').text,/W3/);
get('scope').value='auto';
ja = true;
document.fire('lab:language');
assert.match(get('spec').text,/未検出.*値の相違.*重複候補/);
assert.equal(get('checklist').href,'/lab/qa.html?lang=ja');
assert.equal(get('spec').children[0].children[1].children[0].href,'/lab/qa.html?lang=ja#analytics');
assert.equal(get('spec').children[0].children[4].children[0].href,'/lab/qa.html?lang=ja#sdk');
assert.equal(get('trouble').rel,'noopener noreferrer');
hd('demo').fire();
document.fire('lab:language');
assert.match(get('status').text,/7件のうち6件/);
const fake = {name:secret+'.HAR',size:500,text:async()=>'\uFEFF'+JSON.stringify(envelope(capture))};
const drop = (...files)=>hd('before').fire('drop',{preventDefault(){},dataTransfer:{files}});
(async()=>{
  await drop(fake);
  assert.ok(!get('pages').hidden);
  assert.equal(get('list').children.length,16);
  assert.doesNotMatch(get('status').text+get('list').text,forbidden);
  get('next').fire();
  assert.equal(get('list').children.length,10);
  get('prev').fire();
  assert.equal(get('position').text,'1 / 2');
  assert.equal(hd('inspect-after').disabled,true);
  hd('compare').fire();
  assert.equal(get('timeline').hidden,true);
  assert.match(hd('status').text,/Bに修正後/);
  await hd('after').fire('drop',{preventDefault(){},dataTransfer:{files:[{...fake,
    text:async()=>JSON.stringify(envelope([capture[0]]))}]}});
  assert.equal(hd('comparison').hidden,false);
  assert.match(hd('before-state').text,/13件が対象/);
  assert.match(hd('after-state').text,/1件が対象/);
  hd('inspect-after').fire();
  assert.equal(get('timeline').hidden,false);
  assert.match(get('status').text,/修正後.*1件のうち1件/);
  assert.match(get('list').text,/eVar250/);
  hd('inspect-before').fire();
  assert.match(get('status').text,/修正前.*13件/);
  assert.doesNotMatch(Object.values(elements).map(el=>el.text).join(' '),forbidden);
  hd('clear').fire();
  assert.equal(get('spec').children.length,0);
  assert.equal(get('export').disabled,true);
  assert.ok(get('results').hidden);
  assert.equal(get('list').children.length,0);
  assert.equal(hd('list').children.length,0);
  assert.equal(hd('services').children.length,0);
  assert.equal(hd('inspect-before').disabled,true);
  assert.equal(hd('inspect-after').disabled,true);
  for (const files of [[fake,fake],[{...fake,name:'test.json'}],[{...fake,size:8388609}],
    [{...fake,text:async()=>'<html>'+secret}],[{...fake,text:async()=>{throw Error(secret);}}]]) {
    await drop(...files);
    assert.ok(get('results').hidden && hd('before-state').className==='hd-error');
    assert.doesNotMatch(hd('before-state').text,forbidden);
  }
  let finish;
  const pending=drop({...fake,text:()=>new Promise(resolve=>{finish=resolve;})});
  hd('demo').fire();
  finish('bad');
  await pending;
  assert.match(get('status').text,/7件のうち6件/);
  hd('before-file').files=[fake];
  await hd('before-file').fire('change');
  assert.match(get('status').text,/ローカル/);
  window.fire('pagehide');
  assert.ok(get('results').hidden);
  assert.equal(get('list').children.length,0);
  console.log('PASS HAR patterns, masked fields, timing, repeat detection, malformed input, local file/drop, filters, paging, language and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
