'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const markup=fs.readFileSync('lab/assistant.html','utf8');
const source=fs.readFileSync('js/assistant.js','utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
assert.match(markup,/connect-src 'none'/);
assert.doesNotMatch(source,/fetch\(|innerHTML|localStorage|sessionStorage|XMLHttpRequest|sendBeacon/);
class Element {
  value=''; dataset={}; events={}; children=[];
  addEventListener(type,fn){this.events[type]=fn;}
  fire(type,event={}){return this.events[type](event);}
  replaceChildren(...c){this.children=c;}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  setAttribute(name,value){this[name]=value;}
}
function boot({hash='',api,ja=false}={}) {
  const nodes=Object.fromEntries([...markup.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
  nodes.phase.value='1';
  const fields=Array.from(markup.matchAll(/data-(ticket|kind|output)="([^"]+)"/g),([,name,key])=>Object.assign(new Element(),{dataset:{[name]:key}}));
  const document=Object.assign(new Element(),{
    createElement:()=>new Element(),getElementById:id=>nodes[id],
    querySelectorAll:s=>fields.filter(n=>s.slice(6,-1) in n.dataset)
  });
  const window=Object.assign(new Element(),{LanguageModel:api,LabUI:{text:(a,b)=>ja?b:a}});
  const location={hash};
  vm.runInNewContext(fs.readFileSync('js/assistant-cases.js','utf8'),{window});
  vm.runInNewContext(source,{document,window,location,navigator:{},AbortController});
  const click=name=>(nodes[name]||fields.find(f=>Object.values(f.dataset).includes(name))).fire('click');
  return {nodes,click,location,window,phase:n=>{nodes.phase.value=String(n);nodes.phase.fire('change');},translate:()=>{ja=!ja;document.fire('lab:language');}};
}
test('Assistant · all 36 samples, scope isolation, manual edits, copy fallback and deep links',async()=>{
  const {nodes:n,click,phase,translate,location,window}=boot();
  assert.ok(n.generate.hidden && n['download-box'].hidden);
  const samples=new Set();
  for (const id of ['purchase','duplicate','person']) {
    click(id);
    for (const step of [0,1,2]) {
      phase(step);
      assert.equal(n.evidence.children.length,step+1);
      for(const lang of ['en','ja']) {
        click(lang);
        for(const kind of ['plan','reply']) {
          click(kind);
          assert.equal(n.draft.lang,lang);
          assert.ok(n.draft.value.length>30);
          samples.add(n.draft.value);
          assert.equal((n.prompt.value.match(/\[\d\]/g)||[]).length,step+1);
        }
      }
    }
  }
  assert.equal(samples.size,36);
  click('purchase');phase(0);click('en');
  assert.doesNotMatch(n.prompt.value,/express|refresh|sandbox/);
  n.draft.value='My own draft';n.draft.fire('input');
  n.request.value='Shorter please';n.request.fire('input');
  assert.match(n.prompt.value,/Shorter please/);
  assert.doesNotMatch(n.prompt.value,/My own draft/);
  click('duplicate');
  assert.doesNotMatch(n.prompt.value,/Shorter please/);
  click('purchase');assert.equal(n.draft.value,'My own draft');
  translate();assert.equal(n.draft.lang,'en');assert.match(n.question.textContent,/注文/);
  assert.equal(n.source.href,'https://experienceleague.adobe.com/ja/docs/experience-platform/tags/ui/rules');
  assert.match(n.source.textContent,/ルール ↗/);
  await click('copy-draft');assert.ok(n.draft.selected);
  click('clear');assert.equal(n.request.value,'');assert.notEqual(n.draft.value,'My own draft');
  location.hash='#person';window.fire('hashchange');assert.match(n.question.textContent,/CJA/);assert.equal(n.verify.href,'/lab/flow.html#person');
  assert.match(n.source.href,/\/ja\/docs\/.*\/manage-connections$/);
  assert.match(n.source.textContent,/接続の管理 ↗/);
  const fromCase=boot({hash:'#duplicate',ja:true}).nodes;
  assert.equal(fromCase.source.href,'https://experienceleague.adobe.com/ja/docs/analytics/components/metrics/cart-additions');
  assert.equal(fromCase.phase.value,'2');assert.match(fromCase.draft.value,/24回/);
  assert.equal(fromCase.verify.href,'/lab/case-study.html#duplicate');
});
test('Assistant · explicit model download, correct language, prompt, progress and cleanup',async()=>{
  let calls=0, lastConfig, asked, disposed=0;
  const api={
    async availability(config){lastConfig=config;return calls?'available':'downloadable';},
    async create(options){
      calls++;
      assert.equal(options.expectedOutputs[0].languages[0],'ja');
      assert.equal(JSON.stringify(options.expectedInputs), JSON.stringify(lastConfig.expectedInputs));
      options.monitor({addEventListener:(_,fn)=>fn({loaded:.4})});
      return {prompt:async question=>{asked=question;return '端末内の出力 <b>sample</b>';},destroy:()=>disposed++};
    }
  };
  const {nodes:n,click}=boot({api,ja:true});
  await settle();assert.equal(calls,0);assert.equal(n['download-box'].hidden,false);
  await click('generate');assert.equal(calls,0);
  const expected=n.prompt.value;
  await click('download-ai');await settle();
  assert.equal(calls,1);assert.equal(asked,expected);
  assert.match(asked,/Japanese/);assert.match(asked,/83件/);
  assert.equal(n.draft.value,'端末内の出力 <b>sample</b>');
  assert.match(n['draft-origin'].textContent,/端末内/);assert.equal(disposed,1);
  assert.ok(!n.generate.hidden && !n.generate.disabled && !n.draft.readOnly);
  click('restore');assert.doesNotMatch(n.draft.value,/端末内の出力/);
});
test('Assistant · aborted and failed model calls cannot replace drafts',async()=>{
  let resolve, signal, destroy=0, fail=false;
  const api={availability:async()=>'available',async create(config){
    signal=config.signal;
    if(fail) throw new Error('unavailable');
    return {prompt:()=>new Promise(done=>{resolve=done;}),destroy:()=>destroy++};
  }};
  const {nodes:n,click}=boot({api});
  await settle();
  const pending=click('generate');await settle();
  assert.equal(n.draft.readOnly,true);click('stop');assert.ok(signal.aborted);resolve('obsolete');await pending;
  assert.equal(destroy,1);assert.notEqual(n.draft.value,'obsolete');
  const second=click('generate');await settle();click('person');resolve('wrong ticket');await second;
  assert.match(n.draft.value,/Person ID/);
  const original=n.draft.value;
  fail=true;await click('generate');await settle();
  assert.equal(n.draft.value,original);assert.match(n['model-state'].textContent,/failed/);
});

test('Assistant · carry just the case and evidence stage, never the draft or prompt',()=>{
  for(const id of ['purchase','duplicate','person']) for(const step of [1,2,3]) {
    const {nodes:n,phase}=boot({hash:'#'+id+'-'+step});
    assert.equal(n.evidence.children.length,step);
    n.draft.value='Private draft';n.draft.fire('input');
    n.request.value='Private request';n.request.fire('input');
    assert.equal(n.evaluate.href,'/lab/evaluator.html#'+id+(step===3?'':'-'+step));
    phase(2);
    assert.equal(n.evaluate.href,'/lab/evaluator.html#'+id);
    assert.doesNotMatch(n.counts.href,/Private/);
  }
});
