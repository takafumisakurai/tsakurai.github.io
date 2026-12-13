const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
function setup(path='/', search='', consent='granted',host='www.tsakurai.com',stage='production', options={}){
 const callbacks={},timers=[],scripts=[],hits=[];
 const d={readyState:'loading',referrer:'https://example.org/path?secret=test#private',documentElement:{dataset:{}},addEventListener:(n,cb)=>callbacks[n]=cb,dispatchEvent:()=>{},getElementById:()=>null,createElement:()=>({}),head:{appendChild:e=>scripts.push(e)}};
 function element(tag){return {tag,children:[],style:{},dataset:{},hidden:false,setAttribute(k,v){this[k]=v;},appendChild(child){this.children.push(child);if(tag==='head'&&child.src)scripts.push(child);return child;},insertBefore(child){this.children.unshift(child);},addEventListener(n,cb){this[n]=cb;},querySelector(){return this.children.find(e=>e.tag==='button');}};}
 const main=element('main');d.head=element('head');d.body=element('body');d.body.appendChild(main);d.createElement=element;d.querySelector=selector=>selector==='main'?main:null;d.querySelectorAll=()=>[];d.visibilityState='visible';d.documentElement.scrollHeight=1200;
 const find=(node,id)=>node.id===id?node:node.children.map(e=>find(e,id)).find(Boolean);d.getElementById=id=>find(d.body,id);
 const location={pathname:path,search,hostname:host,origin:'https://'+host,href:'https://'+host+path+search,reload:()=>{location.reloaded=true;}};
 const w={setTimeout:cb=>timers.push(cb),_satellite:{environment:{stage}}};
 w.addEventListener=(n,cb)=>callbacks[n]=cb;w.setInterval=()=>1;w.clearInterval=()=>{};w.innerHeight=800;w.scrollY=0;
 const storage=options.storage || {value:JSON.stringify({value:consent,expires:Date.now()+100000}),getItem(){return this.value},setItem(k,v){this.value=v;}};
 const session=options.session || {};w.sessionStorage={getItem:k=>session[k]||null,setItem:(k,v)=>{session[k]=v},removeItem:k=>{delete session[k]}};
 w.history={state:null,replaceState(st,title,url){if(options.historyFails)throw Error('blocked');const u=new URL(url);location.search=u.search;location.href=u.href;}};
 const scope={window:w,document:d,location,localStorage:storage,URL,URLSearchParams,CustomEvent:function(){},Date,Map,setTimeout:w.setTimeout,clearTimeout:()=>{},_satellite:w._satellite};
 vm.createContext(scope);vm.runInContext(readFileSync('js/measurement.js','utf8'),scope);
 const s={contextData:{},sa(id){this.account=id;},clearVars(){for(const key of Object.keys(this))if(/^(eVar|prop)\d+$|^(contextData|events|products|purchaseID|campaign|pageName|pageURL|channel)$/.test(key))delete this[key];this.contextData={};},t(){this.doPlugins(this);if(!this.abort)hits.push(JSON.parse(JSON.stringify({type:'page',...this})));},tl(o,type,name){this.doPlugins(this);if(!this.abort)hits.push(JSON.parse(JSON.stringify({type,name,...this})));}};
 scope.s=s;vm.runInContext(readFileSync('adobe/analytics-tracker.js','utf8'),scope);
 return {w,d,s,location,hits,scripts,storage,session,callbacks,ready:()=>callbacks.DOMContentLoaded(),rerun:()=>vm.runInContext(readFileSync('js/measurement.js','utf8'),scope),flush:()=>{while(timers.length)timers.shift()();},start:()=>{w.tsMeasurement.connect(s);s.t();s.clearVars();}};
}
let cases=0;
function test(name,fn){fn();cases++;console.log('PASS '+name);}
test('pending consent blocks event storage and SDK load',()=>{const a=setup('/','','pending');assert.equal(a.w.tsMeasurement.track('email_click',{}),'consent-blocked');assert.equal(a.w.adobeDataLayer.length,0);assert.equal(a.scripts.length,0);});
test('initial page view precedes queued clicks, clearVars isolates each hit',()=>{const a=setup();a.w.tsMeasurement.track('email_click',{placement:'contact',destination:'email'});a.start();assert.equal(a.hits.length,1);assert.equal(a.hits[0].events,'event151');a.flush();assert.equal(a.hits.length,2);assert.equal(a.hits[1].events,'event153');assert.equal(a.hits[1].eVar154,'contact');a.w.tsMeasurement.track('section_view',{section:'impact'});assert.equal(a.hits[2].eVar154,'');assert.equal(a.hits[2].events,'event155');});
test('initial page view restores dimensions after delayed SDK work clears scalar variables',()=>{const a=setup('/','?ts_qa=1');a.w.tsMeasurement.connect(a.s);delete a.s.events;for(let i=151;i<=162;i++)delete a.s['eVar'+i];a.s.t();assert.equal(a.hits[0].events,'event151');assert.equal(a.hits[0].eVar152,'page_view');assert.equal(a.hits[0].eVar157,'2026-09-13.1');assert.equal(a.hits[0].eVar158,'true');assert.equal(a.s.trackingServerSecure,'takafumisakurai.data.adobedc.net');assert.equal(a.s.ssl,true);});
test('production, Lab, localhost and QA route to distinct physical suites',()=>{assert.equal(setup().s.account,'tsisakurai');for(const a of [setup('/5.html'),setup('/','?ts_qa=1'),setup('/','','granted','127.0.0.1','development'),setup('/','','granted','www.tsakurai.com','staging')])assert.equal(a.s.account,'egeo1xxtsakurailab');});
test('URL/query, form contents and arbitrary payload fields do not reach Analytics',()=>{const a=setup('/','?email=private%40example.com&cid=approved_campaign');a.start();a.flush();a.w.tsMeasurement.track('pdf_interaction',{document_id:'playground-document',pdf_event:'TEXT_SEARCH',searchTerm:'private@example.com',destination:'private@example.com',pdf_url:'https://private.example/a?token=secret'});const json=JSON.stringify(a.hits);assert.ok(!json.includes('private@example'));assert.ok(!json.includes('?secret'));assert.ok(!json.includes('pdf_url'));assert.equal(a.hits[0].campaign,'approved_campaign');assert.equal(a.hits[0].pageURL,'https://www.tsakurai.com/');});
test('unknown paths have fixed ID without user identifiers',()=>{const a=setup('/person/private@example.com');a.start();assert.equal(a.hits[0].pageName,'tsakurai:not-found');assert.equal(a.hits[0].pageURL,'https://www.tsakurai.com/not-found');});
test('direct visits never turn the current URL into a referrer, including QA and 404s',()=>{
 const {appMeasurementPages}=JSON.parse(readFileSync('adobe/release-manifest.json','utf8'));
 for(const path of [...appMeasurementPages,'/missing/private-123'])for(const query of ['','?ts_qa=1']){
  const page=path==='/index.html'?'/':path==='/404.html'||path==='/missing/private-123'?'/not-found':path;
  const a=setup(path,query);
  a.d.referrer='';
  a.start();a.flush();
  assert.equal(a.hits[0].referrer,'',path+query);
  assert.equal(a.hits[0].pageURL,a.location.origin+page);
  assert.equal(a.hits[0].eVar161,query?'qa':'production');
  assert.doesNotMatch(JSON.stringify(a.hits),/private-123/);
 }
});
test('only absolute HTTP(S) referrers without credentials are accepted',()=>{
 const a=setup();
 for(const value of [undefined,null,42,'',' ','not a URL','/5.html','//example.org','#section','?q=x','https:example.org','https:///host','https://','https://user:password@example.org','data:text/plain,secret','javascript:void(0)']){
  assert.equal(a.w.tsMeasurement.cleanURL(value),'',String(value));
 }
});
test('the Adobe setup receives only known site paths or an external origin',()=>{
 const origin='https://www.tsakurai.com';
 for(const [input,expected] of [
  [origin+'/index.html',origin+'/'],[origin+'/5.html',origin+'/5.html'],
  [origin+'/Cookie/',origin+'/Cookie/index.html'],[origin+'/cases.html',origin+'/cases.html'],
  [origin+'/person/private-123',origin+'/not-found'],[origin+'/docs/private-123/',origin+'/not-found'],
  ['https://example.org/private-123','https://example.org/'],['http://example.org:8080/private-123','http://example.org:8080/']
 ]){
  const a=setup('/','?ts_qa=1');
  a.d.referrer=input+'?email=private-123#secret';
  a.start();a.flush();
  assert.equal(a.hits[0].referrer,expected,input);
  assert.equal(a.hits[0].eVar161,'qa');
  assert.doesNotMatch(JSON.stringify(a.hits),/private-123|secret/);
 }
});
test('directory aliases use the same Lab paths before Adobe Launch without dropping URL state',()=>{
 const normalize=readFileSync('js/lab-path.js','utf8');
 function go(path,blocked=false) {
  const location=new URL('https://www.tsakurai.com'+path+'?ts_qa=1&foo=a%20b#section');
  const history={state:{sample:1},replaceState(state,title,url){
   if(blocked)throw Error('blocked');
   assert.equal(state,this.state);
   location.href=url;
  }};
  vm.runInNewContext(normalize,{URL,location,history});
  assert.equal(location.search,'?ts_qa=1&foo=a%20b');
  assert.equal(location.hash,'#section');
  return location.pathname;
 }
 for(const dir of ['/Cookie/','/docs/','/login/','/pdf_embed/']) {
  const file=dir+'index.html';
  const markup=readFileSync(file.slice(1),'utf8');
  assert.match(markup,/<script src="\/js\/lab-path\.js"><\/script>[\s\S]*<script src="\/js\/measurement\.js\?/);
  assert.equal(go(dir),file);
  assert.equal(go(file),file);
  assert.equal(go(dir,true),dir);
  const a=setup(go(dir));a.ready();a.start();a.flush();
  assert.equal(a.scripts.filter(s=>s.src.includes('lab-status.js')).length,1);
  assert.equal(a.hits.length,1);
  assert.equal(a.hits[0].pageName,'tsakurai:'+file.slice(1));
  assert.equal(a.hits[0].pageURL,'https://www.tsakurai.com'+file);
  assert.equal(a.hits[0].contextData['ts.page_id'],file.slice(1));
  assert.equal(a.hits[0].account,'egeo1xxtsakurailab');
 }
 for(const path of ['/','/docs/archive/','/unknown/','/cookie/','/404.html'])assert.equal(go(path),path);
});
test('privacy and 404 pages use the bilingual home shell and keep the consent adapter',()=>{
 for(const path of ['privacy.html','404.html']){
  const html=readFileSync(path,'utf8');
  assert.match(html,/data-lab-header="home"/);
  assert.match(html,/<h1 data-ja="[^"]+">/);
  assert.match(html,/href="\/css\/lab-shell\.css"/);
  assert.match(html,/src="\/js\/lab-shell\.js"/);
  assert.match(html,/href="\/sitemap_with_titles\.html"/);
  assert.match(html,/href="\/"/);
  assert.match(html,/src="\/js\/measurement\.js\?/);
  if(path==='404.html')assert.doesNotMatch(html,/(?:src|href)="(?!\/)/);
  else {
   assert.ok(html.indexOf('id="privacy-settings"')>0&&html.indexOf('id="privacy-settings"')<html.indexOf('class="privacy-section"'));
   assert.match(html,/src="\/js\/privacy\.js"/);
  }
 }
});
test('native simulated purchases are Lab-only and repeat clicks are blocked',()=>{const a=setup('/5.html');a.start();a.flush();const fixture={vars:{purchaseID:'LAB-1234567890123'}};assert.equal(a.w.tsMeasurement.track('commerce_purchase_complete',{}, {fixture}),'sdk-called');assert.equal(a.hits[1].events,'event160,purchase');assert.equal(a.hits[1].products,';LAB-SKU-001;1;19800');assert.equal(a.w.tsMeasurement.track('commerce_purchase_complete',{}, {fixture}),'duplicate-blocked');assert.equal(a.hits.length,2);const b=setup();b.start();b.flush();b.w.tsMeasurement.track('commerce_purchase_complete',{}, {fixture});assert.equal(b.hits[1].events,'event160');assert.equal(b.hits[1].products,undefined);});
test('virtual page navigation sends one page hit with route dimension',()=>{const a=setup('/5.html');a.start();a.flush();a.w.tsMeasurement.track('spa_virtual_page_view',{route:'route-a'},{pageView:true});assert.equal(a.hits.length,2);assert.equal(a.hits[1].pageName,'tsakurai:5.html:route-a');assert.equal(a.hits[1].eVar160,'route-a');});
test('declining after consent blocks future sends and reloads SDK',()=>{const a=setup();a.start();a.flush();a.w.tsMeasurement.setConsent('denied');assert.equal(a.location.reloaded,true);assert.equal(a.w.tsMeasurement.track('email_click',{}),'consent-blocked');assert.equal(a.hits.length,1);});
test('once-only scroll events do not double count',()=>{const a=setup();a.start();a.flush();for(let n=0;n<5;n++)a.w.tsMeasurement.track('scroll_depth',{depth:'50'},{once:'depth:50'});assert.equal(a.hits.length,2);assert.equal(a.hits[1].events,'event156');});
test('other-tab withdrawal stops events, clears queued data and reloads loaded SDKs',()=>{
 const a=setup();a.ready();a.w.tsMeasurement.track('email_click',{});a.start();
 a.storage.setItem('',JSON.stringify({value:'denied',expires:Date.now()+100000}));a.callbacks.storage({key:'tsakurai.measurement-consent.v1'});a.flush();
 assert.equal(a.w.tsMeasurement.allowed(),false);assert.equal(a.location.reloaded,true);assert.equal(a.w.adobeDataLayer.length,0);assert.equal(a.hits.length,1);assert.equal(a.w.tsMeasurement.track('email_click',{}),'consent-blocked');
});
test('send-time checks and page restore fail closed for cleared or expired consent',()=>{
 for(const value of [null,'invalid-json',JSON.stringify({value:'granted',expires:1})]){const a=setup();a.start();a.flush();a.storage.value=value;assert.equal(a.w.tsMeasurement.track('email_click',{}),'consent-blocked');assert.equal(a.hits.length,1);assert.equal(a.location.reloaded,true);}
 const a=setup();a.ready();a.storage.value=null;a.callbacks.pageshow();assert.equal(a.w.tsMeasurement.getStatus().consent,'pending');assert.equal(a.d.getElementById('measurement-consent').hidden,false);
});
test('revocation during diagnostic loading prevents deferred Launch loading',()=>{
 const a=setup('/','?ts_qa=1&ts_debug=1');a.ready();const debug=a.scripts.find(s=>String(s.src).includes('measurement-debug'));a.w.tsMeasurement.setConsent('denied');debug.onload();assert.equal(a.scripts.filter(s=>String(s.src).includes('launch-')).length,0);
});
test('QA survives Privacy and home navigation, mirrors URL for published Target condition, and exits explicitly',()=>{
 const session={};for(const [path,query] of [['/','?ts_qa=1'],['/privacy.html',''],['/5.html',''],['/','']]){const a=setup(path,query,'granted','www.tsakurai.com','production',{session});a.start();a.flush();assert.equal(a.s.account,'egeo1xxtsakurailab');assert.equal(a.hits[0].eVar161,'qa');assert.equal(new URLSearchParams(a.location.search).get('ts_qa'),'1');}
 const exit=setup('/','?ts_qa=0','granted','www.tsakurai.com','production',{session});assert.equal(exit.s.account,'tsisakurai');assert.equal(setup('/','','granted','www.tsakurai.com','production',{session}).s.account,'tsisakurai');assert.equal(setup().s.account,'tsisakurai');
});
test('failed QA URL restoration prevents loading legacy Tags with a production Target condition',()=>{const a=setup('/','','granted','www.tsakurai.com','production',{session:{'tsakurai.measurement-qa.v1':'1'},historyFails:true});a.ready();assert.equal(a.scripts.filter(s=>String(s.src).includes('launch-')).length,0);});
console.log(`${cases} tests passed; mock SDK behavior only, not network/reporting proof.`);

module.exports={setup};
