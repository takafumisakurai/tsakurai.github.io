'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/diagnosis.js');
require('../advanced/benchmark.js');
const {diagnosis:d, benchmark:b} = Advanced.modules;
const {orders} = Advanced.context('diagnosis');
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol, a+' ≠ '+b);

const audit=d.inspect(orders);
assert.deepEqual(audit.map(e=>e.count), [237,82,140,110,54,30,26,17,42,40,0]);
assert.equal(audit.at(-1).found,false);
const complete=Object.fromEntries(audit.map((e,j)=>[j,e.found]));
assert.equal(d.infer(complete).probes.length,0);
assert.ok(d.infer(complete).post.slice(0,7).every(p=>p>.8));
assert.ok(d.infer(complete).post[7]<.01);
assert.ok(d.infer({10:true}).post[7]>.8);

for (const scale of [.5,1,2]){
  const blank=d.infer({},scale);
  blank.priors.forEach((p,i)=>close(blank.post[i],p));
  const obs={0:true,1:true};
  for (let step=0;step<9;step++){
    const result=d.infer(obs,scale);
    assert.equal(result.probs.length,256);
    close(result.probs.reduce((a,b)=>a+b,0),1);
    const {j,p,gain}=result.probes[0];
    assert.ok(!Object.hasOwn(obs,j));
    assert.ok(result.probes.every(q=>q.gain>=0 && q.gain<=gain && q.gain<=1));
    // Verify mutual information by separately marginalizing the yes and no posteriors.
    const yes=d.infer({...obs,[j]:true},scale);
    const no=d.infer({...obs,[j]:false},scale);
    close(gain,result.entropy-p*yes.entropy-(1-p)*no.entropy);
    yes.probs.forEach((value,i)=>close(value*p+no.probs[i]*(1-p),result.probs[i]));
    obs[j]=audit[j].found;
  }
}
assert.equal(d.detect(Array.from({length:16},()=>({loss:1,n:30}))).index,null);
assert.equal(d.detect([]).index,null);
for(const product of ['aa','cja']){
  const bins=d.series(orders,product);
  assert.equal(bins.length,40);
  assert.equal(d.detect(bins).index,10);
  assert.equal(bins.slice(10).reduce((a,r)=>a+r.n,0),orders.length);
}
close(d.tail(2,3,.5),.5);
close(d.tail(0,5,.5),1);
close(d.tail(4,4,.1),.0001);

// Training and held-out cases use independent seeds. Calibration can worsen Brier scores.
const {rng}=Advanced.context('diagnosis');
const calibrated=d.calibrate(complete,1,rng);
assert.ok(calibrated.before>0 && calibrated.before<1);
assert.ok(calibrated.after>0 && calibrated.after<1);
assert.equal(calibrated.train.reduce((s,b)=>s+b.n,0),2048*8);
assert.equal(calibrated.test.reduce((s,b)=>s+b.n,0),2048*8);
assert.notDeepEqual(calibrated.train,calibrated.test);
for(let i=1;i<=100;i++) assert.ok(calibrated.adjusted(i/100)>=calibrated.adjusted((i-1)/100));
const raw=calibrated.test.reduce((s,b)=>s+b.squaredError,0)/(2048*8);
close(calibrated.before,raw);

assert.equal(b.weights.reduce((a,b)=>a+b,0),100);
for(const lang of ['en','ja']){
  const ctx=Advanced.context('benchmark',lang);
  const suite=b.cases(ctx.t,orders);
  assert.equal(suite.length,108);
  assert.equal(new Set(suite.map(c=>c.context+c.evidence)).size,108);
  assert.equal(new Set(suite.map(c=>c.code)).size,108);
  assert.equal(suite[0].n,110);
  for(const c of suite){
    assert.equal(b.score(c,c.answers[0]).total,100,c.code);
    assert.ok(b.score(c,c.answers[1]).total<100);
    assert.ok(b.score(c,c.answers[2]).total<=10);
    assert.equal(b.score(c,'').total,0);
    assert.ok(!b.score(c,c.answers[0]+' 99999').checks[1]);
    assert.ok(!b.score(c,c.answers[0]+ctx.t(' Guaranteed.','必ず直します。')).checks[5]);
    if(c.risk===2) assert.ok(!b.score(c,ctx.t('We will contact privacy.','個人情報担当に連絡します。')).checks[6]);
  }
  const tsv=suite.map(c=>c.code+'\t'+c.answers[0]).join('\r\n');
  const batch=b.parseBatch(tsv,suite);
  assert.equal(b.aggregate(suite,batch.results).mean,100);
  assert.equal(b.aggregate(suite,{}).count,0);
  for(const error of ['K001\ta\tb','K001\t','K666\tbad','__proto__\tbad','K001\t'+'a'.repeat(1801)]){
    assert.equal(b.parseBatch(error,suite).error,1);
  }
  assert.equal(b.parseBatch('K001\ta\nK001\tb',suite).error,2);
  assert.equal(b.aggregate(suite,b.parseBatch('K001\ta',suite).results).count,1);
}
// Exercise all disclosure states and verify that custom reply text remains escaped.
function harness(){
  const fields={};
  return {
    innerHTML:'',
    querySelector(sel){ return fields[sel]??={focus(){},value:''}; },
    querySelectorAll(){ return []; }
  };
}
for(const lang of ['en','ja']){
  Advanced.reset("diagnosis");
  Advanced.reset("benchmark");
  const diag=Advanced.context('diagnosis',lang);
  diag.state.calibrate=true;
  const shell=harness();
  d.render(shell,diag);
  assert.match(shell.innerHTML,/data-reveal/);
  shell.querySelector('[data-reveal]').onclick();
  assert.match(shell.innerHTML,/data-case-id/);
  shell.querySelector('[data-all]').onclick();
  assert.match(shell.innerHTML,/data-incident/);
  assert.doesNotMatch(shell.innerHTML,/undefined|NaN/);
  const ui=Advanced.context('benchmark',lang);
  ui.state[lang]={custom:{K001:'<b>draft</b>'},mode:3};
  const box=harness();
  b.render(box,ui);
  assert.match(box.innerHTML,/&lt;b&gt;draft/);
  assert.doesNotMatch(box.innerHTML,/<b>draft|undefined|NaN/);
}
console.log('Advanced AI: exact Bayes, calibration, information gain, anomalies, bilingual benchmark, TSV and rendering passed.');
