'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/identity.js');
require('../advanced/journey.js');
const {resolve,layout} = Advanced.modules.identity.model;
const {signals, history, reconstruct} = Advanced.modules.journey.model;
const {rng,orders} = Advanced.context('journey');
const seed = 99071;
const run = (n,share,reset,policy) => resolve(n,share,reset,policy,rng(seed));

// A known pair of members shares one browser. Five IDs per real member.
// A fused component has 45 pairs. Exactly 20 belong together.
const fused = run(2,1,0,'all');
assert.equal(fused.components,1);
assert.equal(fused.tp,20);
assert.equal(fused.fp,25);
assert.equal(fused.fn,0);
assert.equal(fused.precision,20/45);
assert.equal(fused.recall,1);
assert.deepEqual([...fused.status],[1,1]);
const split = run(2,1,0,'exclude');
assert.equal(split.components,3);
assert.equal(split.precision,1);
assert.equal(split.recall,.8);
assert.equal(split.fn,4);
assert.deepEqual([...split.status],[0,2]);
const best = run(2,1,0,'latest');
assert.equal(best.precision,1);
assert.equal(best.recall,1);
assert.equal(best.components,2);

// In the worst case, every chain collapses within its own 100-member block.
const big = run(1_000_000,1,0,'all');
assert.equal(big.components,10_000);
assert.equal(big.largest,100);
assert.equal(big.suspect,10_000);
assert.equal(big.affected,1_000_000);
assert.equal(big.tp,10_000_000);
assert.equal(big.fp,10_000 * 500 * 499 / 2 - big.tp);
const lost = run(101,1,1,'all');
assert.equal(lost.components,202);
assert.equal(lost.tp,606);
assert.equal(lost.fn,404);
assert.equal(lost.lost,101);
assert.equal(lost.collisions,0);
assert.equal(lost.largest,1);

const graph = run(20_000,.35,.10,'all');
assert.equal(graph.components,15893);
assert.equal(graph.tp+graph.fn,200_000);
assert.equal(graph.bins.reduce((a,b)=>a+b),graph.components);
assert.equal(graph.status.filter(s=>s&1).length,graph.affected);
assert.equal(graph.status.filter(s=>s&2).length,graph.bins[0]);
assert.equal(graph.components,20_000+graph.lost-graph.collisions);
for (const grouped of [true,false]) {
  const map = layout(graph.status,grouped);
  assert.equal(map.counts.reduce((a,b)=>a+b),graph.status.length);
  for (let i=0;i<graph.status.length;i++) {
    assert.equal(map.member(map.cell(i)),i);
    assert.equal(graph.status[i],map.pixels[map.cell(i)]);
    if (grouped && i) assert.ok(map.pixels[i-1] <= map.pixels[i]);
  }
}
const stricter = run(20_000,.35,.10,'exclude');
assert.deepEqual(graph.evidence,stricter.evidence);
assert.ok(stricter.recall < graph.recall);
assert.ok(stricter.precision > graph.precision);
assert.equal(stricter.components,20_000 + graph.lost + graph.collisions);

// Different matching rules change attribution without changing the order.
const o = orders[1];
assert.equal(o.id,'K0002');
assert.equal(signals(o.person,rng),2);
const replay = (policy,cutoff=90,sort='at',drop=false) =>
  reconstruct(history(o,2,drop),o.person,cutoff,policy,sort);
const open = replay('all'), safe = replay('guard'), signed = replay('direct');
assert.equal(open.included.length,10);
assert.equal(open.risky,2);
assert.equal(open.first,'Social');
assert.equal(safe.first,'Email');
assert.equal(safe.included.length,8);
assert.equal(safe.verified,3);
assert.equal(safe.risky,0);
assert.equal(safe.disputed.size,1);
assert.equal(safe.rows.find(r=>r.kind==='enter').verdict,'ambiguous');
assert.equal(safe.rows.find(r=>r.kind==='out').verdict,'other');
assert.equal(safe.retries,1);
assert.equal(signed.included.length,3);
assert.equal(signed.first,undefined);
assert.deepEqual(safe.rows.find(r=>r.kind==='pickup').path,[o.person,'R0002']);
assert.equal(replay('guard',0).rows.length,0);
assert.equal(replay('guard',36).disputed.size,0);
assert.equal(replay('guard',38).disputed.size,1);
assert.equal(replay('guard',45).gap,true);
assert.equal(replay('guard',57).gap,false);
assert.equal(replay('guard',90,'at',true).gap,true);
assert.equal(replay('guard',64).retries,0);
assert.equal(replay('guard',65).retries,1);
assert.deepEqual(replay('guard',36).rows.find(r=>r.kind==='resume').path,[o.person,'A12562','B0002']);
assert.deepEqual(replay('guard',42).rows.find(r=>r.kind==='resume').path,[o.person,'B0002']);
const arrival = replay('guard',90,'received');
assert.equal(arrival.first,safe.first);
assert.ok(arrival.included.some((r,i)=>i && arrival.included[i-1].at > r.at));
assert.ok(safe.included.every((r,i)=>!i || safe.included[i-1].at <= r.at));

for (const order of orders) {
  const id = +order.person.slice(1)-1;
  const signal = signals(order.person,rng);
  assert.equal(signal,graph.evidence[id]);
  const events = history(order,signal,false);
  if (order.reason==='consent') {
    assert.deepEqual(events.map(r=>r.kind),['pay','pickup']);
    assert.ok(events.every(r=>r.tokens.length===1 && r.tokens[0].startsWith('R')));
  }
  const result = reconstruct(events,order.person,90,'guard','at');
  assert.equal(result.pending,0);
  assert.equal(result.included.filter(r=>r.kind==='pay').length,1);
  assert.equal(result.included.filter(r=>r.kind==='pickup').length,1);
  assert.equal(result.risky,0);
}
console.log('PASS Advanced graph · million-member collapse, split and join errors, 1,000 cross-checked journeys, as-of replay and consent.');
