'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(file,'utf8');
const {find,entries,tours,symptoms,localeHref}=require('../js/discovery.js');
const {trace,identify}=require('../js/guide.js');

const base='https://www.tsakurai.com/4.html?ts_qa=1&cid=private#local';
for (const [href,expected] of [
  ['/sitemap_with_titles.html','/sitemap_with_titles.html?lang=ja'],
  ['/Cookie/index.html','/Cookie/index.html?lang=ja'],
  ['/customlink/custom_scroll.html','/customlink/custom_scroll.html?lang=ja'],
  ['/lab/web-sdk.html#M103','/lab/web-sdk.html?lang=ja#M103'],
  ['/pdf_embed/1.html','/pdf_embed/1.html?lang=ja'],
  ['/lab/target/','/lab/target/?lang=ja'],
  ['/lab/target/xt.html?at_qa_mode=','/lab/target/xt.html?at_qa_mode=&lang=ja'],
  ['/lab/migration.html?lang=en&tour=15#M101','/lab/migration.html?lang=ja&tour=15#M101'],
  ['5.html?aa_from=4.html#catalog','5.html?aa_from=4.html&lang=ja#catalog'],
  ['/ja/lab/incident.html?lang=en#trial','/ja/lab/incident.html#trial'],
  ['/#lab','/?lang=ja#lab']
]) {
  assert.equal(localeHref(href,base,'ja'),expected);
  assert.equal(localeHref(expected,base,'ja'),expected);
  assert.equal(new URL(localeHref(expected,base,'en'),base).searchParams.get('lang'),'en');
}
for (const href of ['#lab','','/ja/','/login/index.html','/misc/2.html','/example.pdf','//elsewhere.org/','https://elsewhere.org/a.html','mailto:user@example.org','?only=1']) {
  assert.equal(localeHref(href,base,'ja'),href);
}
const paths = new Set(entries.map(e=>e.path));
assert.equal(paths.size, entries.length);
const directory = read('sitemap_with_titles.html');
const notes=read('insights.html');
const home=read('index.html');
const canonical = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname));
const directoryLinks = new Set();
for (const [tag,path] of directory.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"[^>]*>/g)) {
  directoryLinks.add(path);
  // Translations share one bilingual search entry. Verify both destinations.
  if (path.startsWith('/ja/') && path!=='/ja/') {
    assert.match(tag,/hreflang="ja"/);
    assert.ok(canonical.has(path) && paths.has(path.slice(3)),path);
    assert.ok(read(path.slice(4)).includes('hreflang="ja" href="https://www.tsakurai.com'+path+'"'),path);
  } else assert.ok(paths.has(path),path);
}
for (const path of canonical) {
  assert.ok(directoryLinks.has(path),'Missing canonical link in HTML site map: '+path);
  if (path.startsWith('/projects/')) {
    assert.ok(read('start.html').includes('href="'+path+'"'),path);
  }
}
for(const [,id] of notes.matchAll(/class="note" data-section="\w+" id="([^"]+)"/g)){
  assert.ok(paths.has('/insights.html#'+id),id);
}
for(const entry of entries){
  const [path,hash]=entry.path.split('#');
  const file=path.slice(1)+(path.endsWith('/')?'index.html':'');
  const markup=read(file);
  if(hash)assert.ok(markup.includes('id="'+hash+'"'),entry.path);
  const prefix = file === 'advanced.html' ? '' : '/';
  assert.equal(markup.split('src="'+prefix+'js/discovery.js"').length,2,file);
  assert.equal(markup.split('href="'+prefix+'css/discovery.css"').length,2,file);
  assert.ok(find(entry.en).some(e=>e.path===entry.path),entry.en);
  assert.ok(find(entry.ja).some(e=>e.path===entry.path),entry.ja);
}
assert.equal(find(' ＨＡＲ　差分 ')[0].path,'/lab/har-diff.html');
assert.equal(find('ＡＩ 根拠')[0].path,'/lab/evaluator.html');
assert.equal(find('ＡＩ回答')[0].path,'/lab/evaluator.html');
assert.equal(find('HAR差分')[0].path,'/lab/har-diff.html');
assert.equal(find('Web SDK移行')[0].path,'/lab/migration.html');
assert.equal(find('CJA シミュレーター')[0].path,'/lab/data-view.html');
assert.equal(find('注文 突合')[0].path,'/lab/reconcile.html');
assert.equal(find('アドビ タグ')[0].path,'/lab/tags.html');
assert.deepEqual(new Set(find('404 cookie').map(e=>e.path)),new Set(['/cases.html#alias','/cases.html','/insights.html#page-id']));
for(const [,urls] of symptoms) for(const path of urls) assert.ok(paths.has(path),path);
for(const [path,queries] of [
  ['/lab/case-study.html#duplicate',['二重計上','カートの二重カウント','counted twice','Double-counting','Duplicate events']],
  ['/lab/incident.html',['注文数が少ない','購入件数が少ない','ＣＶが合わない','注文 が 足りない','missing orders','Why are purchases low?']],
  ['/lab/reconcile.html',['売上が合わない','金額のズレ','Sales mismatch']],
  ['/lab/troubleshoot.html',['反映されない','データが取れない','data not showing up','No data']],
  ['/lab/troubleshoot.html#cross',['CJAとAnalyticsの集計が合わない','Missing data in CJA']],
  ['/lab/tags.html',['タグが発火しない','Rule not firing']],
  ['/lab/har.html#spec',['計測仕様の自動照合','HAR specification check']],
  ['/glossary.html#ecid',['ECIDとは何ですか？','what is an ecid?']],
  ['/glossary.html#merge-policy',['マージポリシーとは','What is a merge policy?']]
])for(const query of queries) {
  const results=find(query).map(item=>item.path);
  assert.equal(results[0],path,query);
  assert.equal(results.length,new Set(results).size,query);
}
assert.equal(find('<img src=x>').length,0);
assert.ok(find('')[0].path==='/start.html');
assert.doesNotMatch(read('js/discovery.js')+read('js/guide.js'),/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|tsMeasurement|sessionStorage|localStorage|innerHTML)\b/);

const start=read('start.html');
const tourPages=new Set();
for(const [minutes,targets] of Object.entries(tours)){
  const block=start.split('id="tour-'+minutes+'">')[1].split('</section>')[0];
  const items=[...block.matchAll(/<li><a href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(items,targets.map(path=>path+'?tour='+minutes));
  assert.equal([...block.matchAll(/>(\d+) min<\/span>/g)].reduce((n,m)=>n+Number(m[1]),0),Number(minutes));
  for(const path of targets){
    tourPages.add(path);
    assert.ok(paths.has(path),path);
    assert.ok(home.includes('href="'+path+'"'),path);
    const html=read(path.slice(1));
    assert.doesNotMatch(html,/measurement\.js|adobedtm\.com|web-sdk-lab\.js|target-lab\.js|github\.com/i);
  }
}
assert.equal(tourPages.size,9);
for(const choice of ['granted','pending','denied']){
  for(const [source,output] of Object.entries({home:'Portfolio',qa:'Lab',checkout:'Lab',sdk:'Lab',target:'Adobe Target',local:'This browser'})){
    const allowed=choice==='granted'||source==='local';
    const en=trace(source,choice,false),ja=trace(source,choice,true);
    assert.equal(en[3],allowed?output:'No send');
    assert.ok(ja.every(Boolean) && en.every(Boolean));
    assert.notEqual(en[4],ja[4]);
    if(!allowed)assert.equal(ja[3],'送信なし');
  }
}
for(const path of ['/Cookie/','/docs/','/login/','/pdf_embed/']){
  assert.deepEqual(identify(path),['tsakurai:not-found','tsakurai:'+path.slice(1)+'index.html']);
}
assert.deepEqual(identify('/unknown/'),['tsakurai:not-found','tsakurai:not-found']);
assert.equal(new Set(identify('/Cookie/index.html')).size,1);

// Exercise the search dialog and the step controls with a small DOM double.
class El {
  constructor(tag){this.tag=tag;}
  matches(tag){return this.tag===tag;}
  events={}; children=[];dataset={};value='';classList={add(){},remove(){},toggle(){}};
  setAttribute(key,value){this[key]=value;}
  getAttribute(key){return this[key];}
  hasAttribute(key){return Object.hasOwn(this,key);}
  addEventListener(type,handler){(this.events[type]??=[]).push(handler);}
  fire(type,props={}){for(const h of this.events[type]||[])h({target:this,preventDefault(){},...props});}
  insertBefore(el){this.children.unshift(el);}
  insertAdjacentElement(where,el){this[where]=el;}
  append(...els){this.children.push(...els);}
  replaceChildren(){this.children=[];}
  querySelector(tag){return this.children.find(el=>el.tag===tag);}
  focus(){this.fire('focus');}
  select(){}
  scrollIntoView(){}
  click(){this.clicked=true;this.fire('click');}
  showModal(){this.open=true;}
  close(){this.open=false;this.fire('close');}
}
function page(path,query,home=false,deferred=false){
  const doc=new El('document'), mount=new El(), main=new El();
  doc.dispatchEvent=e=>{ doc.lastEvent=e; };
  doc.readyState=deferred?'interactive':'complete';
  doc.querySelectorAll=()=>[];
  doc.documentElement={lang:'en'};doc.body=new El('body');
  doc.createElement=tag=>new El(tag);doc.createElementNS=(ns,tag)=>new El(tag);
  doc.querySelector=sel=>({'header[data-lab-header] .lab-nav':mount,'.mast .tools':home?mount:null,main})[sel];
  const win=new El(),location={search:query,pathname:path,href:new URL(path+query,base).href};
  const querySelector=doc.querySelector;
  if(deferred) doc.querySelector=()=>null;
  vm.runInNewContext(read('js/discovery.js'),{window:win,location,document:doc,URL,URLSearchParams,CustomEvent: class {constructor(type,init){this.type=type;this.detail=init.detail;}}});
  if(deferred){
    assert.equal(doc.body.children.length,0);
    doc.querySelector=querySelector;
    doc.fire('DOMContentLoaded');
    assert.equal(mount.children.length,1);
    assert.equal(doc.body.children.length,1);
  }
  return {doc,main,mount,win,location};
}
for(const route of ['/1.html','/2.html','/3.html','/4.html','/Cookie/index.html']) {
  const {doc,mount}=page(route,'?lang=ja',false,true);
  doc.documentElement.lang='ja';doc.fire('lab:language');
  assert.equal(mount.children[0]['aria-label'],'サイト内検索');
  doc.fire('keydown',{key:'k',ctrlKey:true});
  assert.ok(doc.body.children[0].open);
}
for(const [minutes,steps] of Object.entries(tours)){
  steps.forEach((path,i)=>{
    const {main,doc}=page(path,'?tour='+minutes);
    const summary='/start.html#tour-'+minutes;
    for(const strip of [main.beforebegin,main.afterend]){
      assert.equal(strip.children[0].href,summary);
      assert.equal(strip.children[2].href,steps[i+1]?steps[i+1]+'?tour='+minutes:summary);
    }
    doc.documentElement.lang='ja';doc.fire('lab:language');
    assert.ok(main.beforebegin.children[0].textContent.includes('分コース'));
  });
}
assert.equal(page('/cases.html','?tour=constructor').main.beforebegin,undefined);
const cart=page('/lab/case-study.html','?tour=5');
for (const hash of ['#duplicate','#purchase','#unknown']) {
  cart.location.hash=hash;cart.win.fire('hashchange');
  for(const el of [cart.main.beforebegin,cart.main.afterend]) {
    assert.equal(el.children[2].href,'/lab/evaluator.html?tour=5'+(hash==='#duplicate'?hash:''));
  }
}
for(const home of [true,false]){
  const {doc,mount}=page('/','',home);
  const modal=doc.body.children[0],button=mount.children[0];
  button.click();
  const [head,count,hint,results]=modal.children;
  const input=head.children[0];
  assert.ok(modal.open);
  input.value='HAR';input.fire('input');
  assert.deepEqual(new Set(results.children.map(item=>item.href)),new Set([
    '/lab/har.html','/lab/har-diff.html','/lab/har.html#spec','/glossary.html#har'
  ]));
  assert.ok(hint.hidden);
  modal.fire('keydown',{key:'ArrowDown',target:input});
  const other=results.children[1];
  modal.fire('keydown',{key:'Enter',target:input});
  assert.ok(other.clicked && !modal.open);
  assert.equal(doc.lastEvent?.detail,home ? other.href : undefined);
  assert.equal(doc.lastEvent?.type,home ? 'portfolio:result' : undefined);
  doc.documentElement.lang='ja';doc.fire(home?'portfolio:language':'lab:language');
  doc.fire('keydown',{key:'k',metaKey:true});
  assert.equal(input.value,'');
  assert.equal(button['aria-label'],'サイト内検索');
  assert.ok(modal.open);
  input.value='no-hits-here';input.fire('input');
  assert.equal(count.textContent,'0件の検索結果');
  assert.ok(!hint.hidden);
  assert.deepEqual(results.children.map(item=>item.href),['/lab/troubleshoot.html?lang=ja','/glossary.html?lang=ja','/sitemap_with_titles.html?lang=ja']);
  modal.fire('keydown',{key:'Enter',target:input});
  assert.ok(modal.open,'No automatic navigation for an unmatched search');
  modal.fire('keydown',{key:'ArrowDown',target:input});
  modal.fire('keydown',{key:'Enter',target:input,isComposing:true});
  assert.ok(modal.open);
  modal.fire('keydown',{key:'Escape',target:input,isComposing:true});
  assert.ok(modal.open);
  modal.fire('keydown',{key:'Escape',target:input});
  assert.ok(!modal.open);
  assert.equal(input.value,'');
  button.click();
  head.children[1].click();
  doc.fire('keydown',{key:'K',ctrlKey:true});
  assert.ok(modal.open);
}
// Run the guide controls with the same IDs and language events as the HTML.
for(const slug of ['start','cases','architecture']){
  const source=read(slug+'.html');
  const nodes=new Map([...source.matchAll(/\sid="([^"]+)"/g)].map(m=>[m[1],new El()]));
  const buttons=Array.from(source.matchAll(/data-min="(\d+)"/g),m=>Object.assign(new El(),{dataset:{min:m[1]}}));
  const doc=new El('document'),win=new El('window'),pipe=new El();
  const location={hash:'#tour-5'};
  const history={replaceState(state,title,hash){location.hash=hash;}};
  doc.documentElement={lang:'en'};
  doc.getElementById=id=>nodes.get(id);
  doc.querySelectorAll=sel=>sel==='[data-min]'?buttons:[];
  doc.querySelector=sel=>sel==='.pipe'?pipe:null;
  const get=id=>nodes.get(id);
  if(slug==='cases'){get('example-path').value='/Cookie/';get('example-zone').value='hero';}
  if(slug==='architecture'){get('source-route').value='home';get('choice-route').value='granted';}
  vm.runInNewContext(read('js/guide.js'),{window:win,document:doc,location,history});
  if(slug==='start'){
    assert.equal(get('tour-5').hidden,false);
    for (const button of buttons) {
      button.click();
      const active='tour-'+button.dataset.min;
      assert.equal(location.hash,'#'+active);
      assert.equal(get(active).hidden,false);
      assert.equal(button['aria-pressed'],'true');
      assert.equal(buttons.filter(b=>b['aria-pressed']==='true').length,1);
    }
  }else if(slug==='architecture'){
    assert.equal(get('stage-result').textContent,'Portfolio');
    get('source-route').value='checkout';get('source-route').fire('change');
    assert.equal(get('stage-result').textContent,'Lab');
    get('choice-route').value='denied';get('choice-route').fire('change');
    assert.equal(get('stage-result').textContent,'No send');
    doc.documentElement.lang='ja';doc.fire('lab:language');
    assert.equal(get('stage-result').textContent,'送信なし');
    get('source-route').value='local';get('source-route').fire('change');
    assert.equal(get('stage-result').textContent,'このブラウザ');
  }else{
    assert.equal(get('current-id').textContent,'tsakurai:Cookie/index.html');
    get('example-path').value='/unknown/';get('example-path').fire('change');
    assert.equal(get('current-id').textContent,'tsakurai:not-found');
    get('example-zone').value='footer';get('example-zone').fire('change');
    assert.equal(get('zone-field').textContent,'placement=footer');
  }
}
console.log('PASS bilingual search, keyboard and dialog controls, all tour links, six routes with three consent states, and path examples');
