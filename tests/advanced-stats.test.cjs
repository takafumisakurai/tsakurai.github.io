'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/experiment.js');
require('../advanced/causal.js');
const {cohort, rng} = Advanced.context('experiment');
const {experiment,causal} = Advanced.modules;
const {compare, stats, chance, peek, sampleSize} = experiment.model;
const {market, audience, fit, media} = causal.model;
const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b) < tol, a + ' ≈ ' + b);
const {full,broken,segments,std,result} = compare(cohort);
assert.deepEqual(full.map(r=>[r.n,r.k]),[[10000,500],[10000,480]]);
assert.deepEqual(broken.map(r=>[r.n,r.k]),[[10000,500],[8000,480]]);
near(stats(...broken).lift,.2);
assert.ok(stats(...broken).srm < 1e-20);
assert.ok(result.srm > .9999);
near(result.lift,-.04);
near(result.diff,-.002);
near(result.p,.51238,.00001);
near(result.lower,-.00798349,1e-7);
near(result.upper,.00398349,1e-7);
near(result.posterior,.256304,1e-6);
for (const [a,b] of segments) assert.ok(a.k/a.n < b.k/b.n);
near(std[0],.045);
near(std[1],.0545);
near(chance(1,1,2,1),2/3);
near(chance(7,15,8,10)+chance(8,10,7,15),1);
near(chance(500,9500,500,9500),.5);
assert.equal(sampleSize(.05,.005),31235);
assert.ok(sampleSize(.05,.0025) > sampleSize(.05,.005));
for (const n of [1,2,5,10,20,30]) {
  const trial = peek(rng(6581),n);
  assert.ok(trial.ever >= trial.end && trial.end > .035 && trial.end < .065);
  if (n===1) near(trial.ever,trial.end);
  if (n===30) assert.ok(trial.ever > .2);
}
const base = market(rng(107),12,0);
near(base.weights.reduce((a,b)=>a+b,0),1);
assert.ok(base.rmse < .6 && Math.abs(base.synthetic-12) < .5);
for (const lift of [-10,0,20]) {
  for (const shock of [-10,0,10]) {
    const m = market(rng(107),lift,shock);
    assert.deepEqual(m.weights,base.weights);
    for (const method of ['did','synthetic']) near(m[method] - base[method], lift + shock - 12);
  }
}
const random = audience(cohort,rng(235),'random');
const selection = audience(cohort,rng(235),'selection');
const hidden = audience(cohort,rng(235),'hidden');
assert.ok(Math.abs(random.naive - random.truth)<.01);
assert.ok(Math.abs(selection.matched-selection.truth)<Math.abs(selection.naive-selection.truth));
assert.ok(hidden.matched - hidden.truth > .025);
for (const m of [random, selection, hidden]) {
  assert.equal(m.rows[2].n,980);
  assert.ok(m.rows.every(r=> r.propensity>0 && r.propensity<1));
}
const coeff = fit([[1,0],[1,1],[1,2]], [1,3,5]);
near(coeff[0],1); near(coeff[1],2);
assert.throws(()=>fit([[1,2],[2,4]],[0,0]),RangeError);
const correct = media(rng(1181), true, .35);
assert.ok(correct.multipliers.every(v=>Math.abs(v-1)<.1));
for (const seasonal of [false,true]) {
  for (const decay of [0,.35,.7]) {
    const m = media(rng(1181),seasonal,decay);
    assert.deepEqual(m.rows.map(r=>r.actual),correct.rows.map(r=>r.actual));
    assert.ok(m.multipliers.every(v=>v>=.1 && v<=3));
    assert.ok(m.rmse>=correct.rmse);
    if (!seasonal) assert.ok(m.rows[0].estimate > correct.rows[0].estimate);
  }
}
console.log('PASS Advanced Lab · sample ratio, inference, confounding, peeking, synthetic controls, matching and media mix');
