const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(scenario='ab-manual',value='pending',late=false,query='?private=secret',schema='html-content-item'){
 const calls=[],scripts=[],els={},listeners={};
 for(const id of ['status','results','allow','deny','request','convert','target-primary','proposal-count','render-count','conversion-count','qa-state','segment','product'])els[id]={innerHTML:'default',value:id==='segment'?'alpha':'notebook',addEventListener(n,f){this[n]=f}};
 const proposition={id:'AT:test',scope:'tsakurai-lab-'+scenario,scopeDetails:{activity:{id:'test'}},items:[{schema:'https://ns.adobe.com/personalization/'+schema,data:{content:'offer'}}]};
 let release;
 const sdk=(command,options)=>{calls.push({command,options});if(command==='sendEvent'&&options.decisionScopes)return late?new Promise(r=>release=()=>r({propositions:[proposition]})):Promise.resolve({propositions:[proposition]});if(command==='applyPropositions'){els['target-primary'].innerHTML='offer';return Promise.resolve({propositions:options.propositions})}return Promise.resolve({});};
 const w={addEventListener:(n,f)=>listeners[n]=f};
 const d={querySelector:()=>({dataset:{scenario}}),getElementById:id=>els[id]||null,addEventListener:(n,f)=>listeners[n]=f,createElement:()=>({}),head:{appendChild(s){scripts.push(s.src);w.alloy=sdk;s.onload()}}};
 const localStorage={value:JSON.stringify({value,expires:Date.now()+100000}),getItem(){return this.value},setItem(k,v){this.value=v}};
 const location={href:`https://www.tsakurai.com/lab/target/${scenario}.html${query}`,origin:'https://www.tsakurai.com',search:query};
 vm.runInNewContext(fs.readFileSync('js/target-lab.js','utf8'),{window:w,document:d,localStorage,location,Date,URL,URLSearchParams,Promise});
 return {calls,scripts,els,listeners,localStorage,release:()=>release()};
}
(async()=>{
 const t=setup();await tick();assert.equal(t.scripts.length,0);t.els.allow.click();await tick();
 assert.equal(t.calls[0].options.datastreamId,'1863354f-3cdb-4ee6-a5e7-0a3dc2832245');assert.equal(t.calls[0].options.clickCollectionEnabled,false);
 assert.deepEqual(t.calls.map(c=>c.command),['configure','setConsent','sendEvent','applyPropositions','sendEvent']);
 assert.equal(t.calls.at(-1).options.xdm._experience.decisioning.propositions[0].scopeDetails.activity.id,'test');
 assert.ok(!JSON.stringify(t.calls).includes('secret'));assert.ok(!JSON.stringify(t.calls).includes('analytics'));
 t.els.convert.click();await tick();assert.equal(t.calls.at(-1).options.xdm._experience.decisioning.propositions[0].scope,'tsakurai-lab-ab-manual-conversion');
 t.localStorage.value=JSON.stringify({value:'denied',expires:Date.now()+10000});t.listeners.storage({key:'tsakurai.measurement-consent.v1'});await tick();const count=t.calls.length;t.els.convert.click();t.els.request.click();await tick();assert.equal(t.calls.length,count);assert.equal(t.els['target-primary'].innerHTML,'default');assert.equal(t.els.convert.disabled,true);
 const race=setup('ab-manual','granted',true);await tick();race.els.deny.click();race.release();await tick();assert.equal(race.calls.filter(c=>c.command==='applyPropositions').length,0);assert.equal(race.els['target-primary'].innerHTML,'default');
 const xt=setup('xt','granted');await tick();assert.equal(xt.calls.find(c=>c.command==='sendEvent').options.xdm.web.webPageDetails.siteSection,'alpha');
 const rec=setup('recommendations','granted');await tick();assert.equal(rec.calls.find(c=>c.command==='sendEvent').options.data.__adobe.target['entity.id'],'ts-lab-notebook');
 const control=setup('recommendations','granted',false,'','default-content-item');await tick();assert.equal(control.els['target-primary'].innerHTML,'default');assert.equal(control.calls.filter(c=>c.command==='applyPropositions').length,0);assert.equal(control.calls.at(-1).options.xdm._experience.decisioning.propositions[0].scope,'tsakurai-lab-recommendations');assert.equal(control.els.convert.disabled,false);control.els.convert.click();await tick();assert.equal(control.calls.at(-1).options.xdm._experience.decisioning.propositions[0].scope,'tsakurai-lab-recommendations-conversion');
 const unknown=setup('recommendations','granted',false,'','unknown-item');await tick();assert.equal(unknown.els.convert.disabled,true);assert.equal(unknown.calls.filter(c=>c.command==='sendEvent').length,1);
 const qa=setup('ab-manual','granted',false,'?private=secret&at_preview_token=test-token&at_preview_index=1_2&at_preview_listed_activities_only=true');await tick();
 const qaEvent=qa.calls.find(c=>c.command==='sendEvent').options;qa.calls[0].options.onBeforeEventSend(qaEvent);
 assert.equal(new URL(qaEvent.xdm.web.webPageDetails.URL).searchParams.get('at_preview_token'),'test-token');assert.equal(new URL(qaEvent.xdm.web.webPageDetails.URL).searchParams.get('at_preview_index'),'1_2');assert.ok(!JSON.stringify(qa.calls).includes('secret'));assert.ok(qa.els['qa-state'].textContent.includes('QAの指定'));
 const exit=setup('ab-manual','granted',false,'?at_qa_mode=&private=secret');await tick();assert.equal(new URL(exit.calls.find(c=>c.command==='sendEvent').options.xdm.web.webPageDetails.URL).search,'?at_qa_mode=');
 for(const file of fs.readdirSync('lab/target').filter(f=>f.endsWith('.html'))){const html=fs.readFileSync('lab/target/'+file,'utf8');assert.ok(html.includes('noindex,nofollow'));assert.ok(!/measurement\.js|launch-|AppMeasurement/.test(html));}
 console.log('PASS Target Lab: consent, isolated routing, render-before-display, conversion scope, cross-tab withdrawal, delayed-response withdrawal, XT, Recommendations and page isolation');
})().catch(e=>{console.error(e);process.exitCode=1});

// All seven activities share the portfolio shell but keep their original
// Target controls and QA links. The activity list never loads the adapter.
const targetIndex=fs.readFileSync('lab/target/index.html','utf8');
const targetPages=fs.readdirSync('lab/target').filter(file=>file.endsWith('.html'));
assert.equal(targetPages.length,8);
for (const file of targetPages) {
 const page=fs.readFileSync('lab/target/'+file,'utf8');
 for (const part of ['data-lab-header','class="lab-main"','/css/lab-shell.css','/js/lab-shell.js','/lab/web-sdk.html','/1.html']) {
  assert.ok(page.includes(part),file+' '+part);
 }
 if (file==='index.html') {
  assert.ok(!page.includes('target-lab.js'));
  continue;
 }
 const key=file.replace('.html','');
 assert.ok(targetIndex.includes('href="'+file+'"'));
 assert.ok(page.includes('href="/lab/target/"'));
 assert.ok(page.includes('data-scenario="'+key+'"'));
 assert.ok(page.includes('href="'+file+'?at_qa_mode="'));
 assert.equal(page.match(/<script src="\/js\/target-lab\.js" defer><\/script>/g)?.length,1);
 assert.ok(page.includes('src="/js/target-language.js"'));
 for (const id of ['status','results','allow','deny','request','convert','exit-qa','qa-state','target-primary','mvt-heading','proposal-count','render-count','conversion-count']) {
  assert.equal(page.split('id="'+id+'"').length,2,file+' '+id);
 }
 assert.equal(page.includes('id="segment"'),key==='xt');
 assert.equal(page.includes('id="product"'),key==='recommendations');
 for (const id of ['target-secondary','mvt-message']) {
  assert.equal(page.includes('id="'+id+'"'),['mvt','ap'].includes(key));
 }
 // Changing language must not overwrite the live offer or MVT changes.
 const stage=page.match(/<section class="experiment"[\s\S]+?<\/section>/)[0];
 assert.doesNotMatch(stage,/data-ja=/);
 assert.match(stage,/fallback-en/);
 assert.match(stage,/fallback-ja/);
}

// Run the presentation layer against the adapter's real initial strings,
// then simulate later status changes, including an unknown message.
{
 const pending=setup(),qa=setup('ab-manual','pending',false,'?at_preview_token=qa');
 const status=pending.els.status, qaState=qa.els['qa-state'];
 const jaStatus=status.textContent,jaQA=qaState.textContent,observers=new Map(),updates=[];
 let japanese=false;
 class Observer {
  constructor(fn){this.fn=fn;}
  observe(el){observers.set(el,this.fn);}
 }
 const document={
  getElementById:id=>({status,'qa-state':qaState})[id],
  addEventListener(type,fn){assert.equal(type,'lab:language');updates.push(fn);}
 };
 const window={LabUI:{text:(en,ja)=>japanese?ja:en}};
 vm.runInNewContext(fs.readFileSync('js/target-language.js','utf8'),{window,document,MutationObserver:Observer});
 assert.match(status.textContent,/Waiting for consent/);
 assert.match(qaState.textContent,/Activity QA/);
 japanese=true;updates.forEach(fn=>fn());
 assert.equal(status.textContent,jaStatus);
 assert.equal(qaState.textContent,jaQA);
 pending.els.deny.click();observers.get(status)();
 assert.equal(status.textContent,'計測を停止しました');
 japanese=false;updates.forEach(fn=>fn());
 assert.equal(status.textContent,'Measurement stopped.');
 observers.get(status)();
 assert.equal(status.textContent,'Measurement stopped.');
 status.textContent='New SDK status';observers.get(status)();
 japanese=true;updates.forEach(fn=>fn());
 assert.equal(status.textContent,'New SDK status');
 assert.equal(pending.calls.length,0);
 assert.equal(pending.scripts.length,0);
 console.log('PASS Target directory and activity markup, isolated offers, bilingual consent and QA status updates');
}
