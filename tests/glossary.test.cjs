'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('glossary.html','utf8');
const js=fs.readFileSync('js/glossary.js','utf8');
const {entries}=require('../js/discovery.js');
const {rows}=require('../js/reference.js');
assert.doesNotMatch(js,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|tsMeasurement|sessionStorage|localStorage|innerHTML)\b/);
assert.doesNotMatch(html,/measurement\.js|adobedtm\.com/);
assert.match(html,/connect-src 'none'/);
const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(match=>match[1]);
assert.equal(ids.length,new Set(ids).size);
class Element {
  events={}; value=''; hidden=false;
  addEventListener(type,handler){this.events[type]=handler;}
  fire(type,event){this.events[type](event);}
  setAttribute(key,value){this[key]=value;}
  focus(){this.focused=true;}
  scrollIntoView(){this.scrolled=true;}
}
const elements=new Map(ids.map(id=>[id,new Element()]));
const get=id=>elements.get(id);
const articles=[...html.matchAll(/<article id="([^"]+)" data-topic="([^"]+)" data-alias="([^"]*)">([\s\S]*?)<\/article>/g)].map(([,id,topic,alias,markup])=>{
  assert.ok(markup.includes('href="#'+id+'"'));
  assert.match(markup,/<p data-ja="[^"]+">[^<]+<\/p>/);
  const [path,hash]=markup.match(/<a href="(\/[^"]+)" data-ja=/)[1].split('#');
  const page=fs.readFileSync(path.slice(1),'utf8');
  if(hash)assert.ok(page.includes('id="'+hash+'"')||(path==='/reference.html'&&rows.some(row=>row.id===hash)),path+'#'+hash);
  const localized=[...markup.matchAll(/ data-ja="([^"]+)"/g)].map(m=>({dataset:{ja:m[1]}}));
  return Object.assign(get(id),{id,dataset:{topic,alias},textContent:markup.replace(/<[^>]*>/g,''),querySelectorAll:()=>localized});
});
assert.deepEqual(new Set(articles.map(article=>'/glossary.html#'+article.id)),
  new Set(entries.filter(entry=>entry.path.startsWith('/glossary.html#')).map(entry=>entry.path)));
const topics=[...html.matchAll(/<button type="button" data-topic="([^"]+)"/g)].map(m=>Object.assign(new Element(),{dataset:{topic:m[1]}}));
get('gl-terms').querySelectorAll=()=>articles;
get('gl-topics').querySelectorAll=()=>topics;
const document=Object.assign(new Element(),{getElementById:get});
let ja=false;
const window=Object.assign(new Element(),{LabUI:{text:(en,jp)=>ja?jp:en}});
const location={hash:'#ecid'};
vm.runInNewContext(js,{window,document,location});
const visible=()=>articles.filter(a=>!a.hidden).map(a=>a.id);
const filter=value=>{get('gl-query').value=value;get('gl-query').fire('input');};
assert.ok(get('ecid').scrolled);
assert.equal(visible().length,19);
for (const item of topics) {
  item.fire('click');
  assert.ok(visible().length);
  assert.equal(topics.filter(b=>b['aria-pressed']==='true').length,1);
  if (item.dataset.topic!=='all') assert.ok(visible().every(id=>get(id).dataset.topic===item.dataset.topic));
}
filter('ＥＣＩＤ');
assert.ok(get('gl-empty').hidden===false && !visible().length);
location.hash='#merge-policy';
window.fire('hashchange');
assert.equal(get('gl-query').value,'');
assert.ok(get('merge-policy').scrolled && !get('merge-policy').hidden);
filter('マージポリシー');
assert.deepEqual(visible(),['merge-policy']);
ja=true;
document.fire('lab:language');
assert.equal(get('gl-query')['aria-label'],'用語と実例を検索');
assert.deepEqual(visible(),['merge-policy']);
filter('Experience cloud ID');
assert.deepEqual(visible(),['ecid']);
document.fire('click',{target:{closest:()=>({hash:'#merge-policy'})}});
assert.ok(!get('merge-policy').hidden);
filter('unknown_keyword');
assert.equal(visible().length,0);
get('gl-reset').fire('click');
assert.ok(get('gl-query').focused && get('gl-empty').hidden);
assert.equal(visible().length,articles.length);
console.log('PASS 19 bilingual glossary terms, examples, topic filters, URL fragments and local search');
