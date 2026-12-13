'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/history.js');
require('../advanced/processing.js');
const historyModel = Advanced.modules.history.model;
const processing = Advanced.modules.processing.model;
const {orders} = Advanced.context('history');
const sum = values => values.reduce((a,b) => a+b, 0);
const {rows, cube} = historyModel.build(orders);

assert.equal(rows.length, 1000);
assert.equal(cube.length, 6);
assert.equal(cube[5][0], sum(orders.map(o=>o.cja)));
assert.equal(cube[5][0], 11016000);
assert.equal(cube[5][2], 11520000);
assert.equal(cube[5][2|8], 12000000);
assert.equal(cube[5][255], 11480000);
assert.deepEqual(historyModel.build(orders.slice().reverse()).cube, cube);
assert.equal(cube[4][0],0);
assert.equal(cube[4][1],0);
assert.equal(cube[4][2],504000);
assert.equal(cube[4][3],0); // normalization affects only the new batch
assert.equal(cube[3][0],2597200);
assert.equal(cube[3][255],2745300);
for (let m=0; m<256; m++) {
  assert.equal(sum(cube.slice(0,5).map(v=>v[m])), cube[5][m]);
  assert.equal(cube[5][m], cube[5][m & (2|8|128)]);
  for (const v of cube) {
    const shares = historyModel.shapley(v,m);
    const delta=v[m]-v[0];
    assert.ok(Math.abs(sum(shares)-delta)<1e-7);
    shares.forEach((credit,i)=>{if (!(m & (1<<i))) assert.equal(credit,0);});
    assert.equal(sum(historyModel.apportion(shares,delta)),delta);
  }
}
assert.deepEqual(historyModel.shapley([0,0,0,80],3),[40,40]);
assert.deepEqual(historyModel.shapley([0,0,0,-80],3),[-40,-40]);
assert.deepEqual(historyModel.shapley([10,15,18,28],1),[5,0]);
assert.deepEqual(historyModel.shapley([10,15,18,28],3),[7.5,10.5]);
// Independently enumerate all 8! possible revision orderings for Email.
const email=cube[3], accumulated=Array(8).fill(0);
let paths=0;
function permutations(mask,credits) {
  if (mask===255) {
    paths++;
    credits.forEach((v,i)=>{accumulated[i]+=v;});
    return;
  }
  for (let i=0; i<8; i++) {
    const next=mask|(1<<i);
    if (next===mask) continue;
    credits[i]=email[next]-email[mask];
    permutations(next,credits);
  }
}
permutations(0,[]);
assert.equal(paths,40320);
assert.deepEqual(historyModel.shapley(email,255),accumulated.map(n=>n/paths));

const events=processing.source(orders);
assert.equal(events.length,3000);
assert.ok(events.every((e,i)=>!i||events[i-1].time<=e.time));
const idFor = reason=>orders.find(o=>o.reason===reason).id;
const run = (options,reason)=>processing.replay(events,options,reason?idFor(reason):'');
const raw=run({},'duplicate');
assert.equal(raw.revenue,9156000);
assert.equal(raw.orders,763);
assert.equal(raw.counts[5]-raw.counts[6],54);
assert.equal(raw.steps.length,7);
assert.equal(raw.steps[6].ok,false);
assert.equal(raw.steps[6].data.duplicate,true);
assert.equal(raw.trace.length,3);
assert.equal(raw.counts.length,11);
assert.ok(raw.counts.every((n,i)=>!i||raw.counts[i-1]>=n));
for (const o of orders) {
  assert.equal(sum(Object.values(raw.purchases.get(o.id)||{})),o.aa);
}
for (const reason of ['tag','currency','route']) {
  const failed=run({},reason);
  assert.equal(failed.steps.length,2);
  assert.equal(failed.steps[1].data.status,reason);
}
const fixed = {key:'ledger',intake:'fixed'};
const clean = run(fixed,'duplicate');
assert.equal(clean.revenue,11640000);
assert.equal(clean.orders,970);
assert.equal(clean.steps.length,11);
assert.equal(run(fixed,'consent').steps[1].data.status,'pending');
assert.equal(run({key:'off'}).orders,817);
// A second order by the same shopper bridges an eight-minute gap.
const overlap=processing.replay(events,{timeout:5},'K0491');
assert.equal(overlap.totals.Unassigned,raw.revenue-11800);
assert.deepEqual(overlap.purchases.get('K0491'),{Email:11800});
assert.deepEqual(overlap.trace.slice(1,4).map(r=>r.order),['K0491','K0530','K0491']);
assert.equal(overlap.steps[4].data.gapMinutes,4);
assert.equal(run({expire:'hit'}).totals.Unassigned,raw.revenue);
assert.ok(run({identity:'member'}).visitors < raw.visitors);
assert.ok(run({timeout:5}).sessions>run({timeout:60}).sessions);
assert.equal(run({segment:'Mobile'}).revenue+run({segment:'Desktop'}).revenue,raw.revenue);
assert.deepEqual(processing.allocate(101,['A','B','A'],'linear'),{A:67,B:34});
assert.deepEqual(processing.allocate(101,['A','B'],'first'),{A:101});
assert.deepEqual(processing.allocate(101,[],'last'),{Unassigned:101});
for (const attribution of ['first','linear','last'])
for (const identity of ['member','device'])
for (const expire of ['hit','session','visitor'])
for (const mapping of ['channel','code']) {
  const r=run({...fixed,attribution,identity,expire,mapping});
  assert.equal(r.revenue,clean.revenue);
  assert.equal(sum(Object.values(r.totals)),r.revenue);
  for (const o of orders) assert.equal(sum(Object.values(r.purchases.get(o.id)||{})),o.reason==='consent'?0:o.amount);
}
const valid=orders.find(o=>o.reason==='ok');
const retry=events.filter(e=>e.order===valid.id);
retry.push({...retry[2],time:retry[2].time+1});
assert.equal(processing.replay(retry,fixed).orders,1);
assert.equal(processing.replay(retry,{...fixed,key:'off'}).orders,2);
const gapCheck=[{...retry[1],time:0},{...retry[2],time:30}];
assert.equal(processing.replay(gapCheck,{timeout:30}).sessions,1);
assert.equal(processing.replay(gapCheck,{timeout:29}).sessions,2);
assert.deepEqual(processing.source(orders),events);
// Verify that the self-contained worker and cooperative fallback produce
// identical reports, even when browser features are missing.
const vm=require('node:vm');
const payload={events,settings:{...fixed,attribution:'linear'},rounds:10};
const sync=[], offThread=[];
const schedule=fn=>fn();
let tick=0;
processing.loadRunner(payload,msg=>sync.push(msg),schedule,()=>tick++);
const self={postMessage:msg=>offThread.push(msg)};
tick=0;
vm.runInNewContext(processing.workerCode(),{self,queueMicrotask:schedule,performance:{now:()=>tick++}});
self.onmessage({data:payload});
assert.deepEqual(JSON.parse(JSON.stringify(offThread)),sync);
assert.equal(sync.length,10);
assert.equal(sync.at(-1).events,30000);
assert.equal(sync.at(-1).revenue,clean.revenue*payload.rounds);
assert.equal(sync.at(-1).orders,clean.orders*payload.rounds);
assert.equal(sync.at(-1).residual,0);
console.log('Advanced history + processing passed: 256 subsets × 6 reports, 40,320 independent permutations, 3,000 events and per-order allocation checks.');
