'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {sampleCSV,parse,report,titles}=require('../js/traffic.js');
const read=path=>fs.readFileSync(path,'utf8');
const html=read('traffic.html');
const js=read('js/traffic.js');
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/measurement\.js|<form|<script[^>]+src="https?:/);
assert.doesNotMatch(js,/\bfetch\(|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|\.cookie\b|console\./);
for(const [,id] of read('index.html').matchAll(/data-(?:project|lab|open)="([^"]+)"/g)){
  assert.ok(Object.hasOwn(titles,id),id);
}
const {rows}=parse(sampleCSV);
assert.equal(report(rows).total,327);
assert.equal(report(rows).current.id,'incident');
assert.equal(report(rows,'search').current.count,30);
assert.equal(report(rows,'search').all,72);
const detail=report(rows,'search','incident');
assert.equal(detail.total,65);
assert.deepEqual(detail.current,{id:'incident',count:12});
assert.equal(detail.all,120);
assert.deepEqual(detail.breakdown.map(x=>x.count),[72,36,12]);
const header='eVar154,eVar155,event152\n';
const valid=header+'hero,incident,9\nprojects,incident,1\n';
assert.equal(report(parse(valid).rows).all,10);
assert.equal(report(parse(header+'projects,incident,0').rows).total,0);
assert.equal(report(parse('\uFEFF"Clicks","DESTINATION","placement"\r\n"1,234","incident",  hero \r\n').rows).all,1234);
for(const [body,error] of [
  ['','empty'],['hero,incident','row'],['hero,incident,1,extra','row'],['__proto__,incident,0','placement'],
  ['hero,constructor,0','destination'],['hero,=NEVER_ECHO,5','destination'],['hero,incident,"1,20"','count'],
  ['hero,incident,1\nhero,incident,1','duplicate'],['hero,incident,9007199254740991\nsearch,incident,1','overflow'],
  ['hero,"incident,3','row'],['hero,incident,'+' '.repeat(300)+'"4"','row'],
  ...['-3','2.4','', '=1+1','1e3'].map(x=>['hero,incident,'+x,'count'])
]) {
  const failure=parse(header+body);
  assert.equal(failure.error,error,body);
  assert.doesNotMatch(JSON.stringify(failure),/NEVER_ECHO/);
}
assert.equal(parse('eVar154,eVar154,event152\nhero,incident,1').error,'header');
assert.equal(parse('x'.repeat(1024*1024+1)).error,'large');

class El {
  textContent=''; children=[]; dataset={}; style={}; events={}; classList={toggle(){}};
  setAttribute(k,v){this[k]=v;}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  addEventListener(event,fn){this.events[event]=fn;}
  fire(event='click'){return this.events[event]();}
  focus(){this.focused=true;}
}
const fields=Object.fromEntries([...html.matchAll(/ id="tr-([^"]+)"/g)].map(m=>[m[1],new El()]));
const document=Object.assign(new El(),{getElementById:id=>fields[id.slice(3)],createElement:()=>new El()});
let ja=false;
const window=Object.assign(new El(),{LabUI:{text:(en,jp)=>ja?jp:en}});
vm.runInNewContext(js,{document,window,Option:El});
assert.match(fields.origin.textContent,/Synthetic/);
assert.equal(fields.count.textContent,'120');
fields.source.value='search';
fields.source.fire('change');
assert.equal(fields.count.textContent,'72');
fields.list.children.find(b=>b.dataset.id==='incident').fire();
assert.equal(fields.count.textContent,'120');
ja=true;
document.fire('lab:language');
assert.equal(fields.name.textContent,'消えた17件の注文');
assert.equal(fields.source.value,'search');
const load=text=>{
  fields.file.files=[{text}];
  return fields.file.fire('change');
};
(async()=>{
  let finish;
  const old=load(()=>new Promise(resolve=>{finish=resolve;}));
  await load(()=>valid);
  finish(header+'hero,incident,99');
  await old;
  assert.equal(fields.count.textContent,'10');
  assert.equal(fields.reset.hidden,false);
  await load(()=>header+'hero,NEVER_ECHO,5');
  assert.match(fields.error.textContent,/読み込み失敗/);
  assert.doesNotMatch(fields.error.textContent,/NEVER_ECHO/);
  assert.equal(fields.count.textContent,'10');
  const late=load(()=>new Promise(resolve=>{finish=resolve;}));
  window.fire('pagehide');
  finish(valid);
  await late;
  assert.equal(fields.count.textContent,'120');
  assert.equal(fields.reset.hidden,true);
  await load(()=>header+'hero,incident,0');
  assert.equal(fields.count.textContent,'0');
  assert.doesNotMatch(fields.ring.style.background,/NaN/);
  fields.reset.fire();
  assert.equal(fields.count.textContent,'120');
  assert.match(fields.origin.textContent,/サンプル/);
  console.log('PASS local navigation CSV schema, placement shares, translated filters, file replacement and cleanup');
})().catch(err=>{console.error(err);process.exitCode=1;});
