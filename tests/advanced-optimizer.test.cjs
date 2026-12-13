'use strict';
const assert = require('node:assert/strict');
require('../advanced/core.js');
require('../advanced/optimizer.js');

const {defaults,scenario,solve,evaluate,simulate} = Advanced.modules.optimizer.model;
const {rng} = Advanced.context('optimizer');
const settings = defaults();
const rows = scenario(settings);
const reference = evaluate(rows, rows.map(r => r.base));
const proposed = evaluate(rows, solve(rows, settings.budget, settings.objective));
const close = (a,b,epsilon = 1e-8) => assert.ok(Math.abs(a-b) < epsilon, a + ' vs ' + b);
assert.deepEqual(reference.spend,[420,260,200,120]);
assert.deepEqual(proposed.spend,[372,175,300,153]);
assert.equal(proposed.cost,1000);
close(proposed.profit,690.6794280814638);
close(proposed.cac,31246.052030385617);
close(proposed.cac * proposed.customers,1e9,1e-5);
close(proposed.profit,proposed.counts.reduce((gross,c,i) => gross + c * settings.ltv[i] * .5 / 1e6,0) - 1000);
assert.equal(evaluate(rows,[0,0,0,0]).cac,null);
assert.deepEqual(solve(scenario({...settings,band:0}),1000,'fixed'),reference.spend);
assert.throws(() => solve(rows,499,'fixed'),RangeError);
assert.throws(() => solve(rows,1501,'fixed'),RangeError);

const fitted = scenario(settings,[1.7,.6,.8,.5]);
close(fitted[0].customers(200),1.7 * rows[0].customers(200));
assert.ok(solve(fitted,1000,'fixed')[0] > proposed.spend[0]);
for (const r of rows) {
  assert.equal(r.customers(0),0);
  assert.ok(r.gain(0) > r.gain(100) && r.gain(100) > r.gain(500));
}

// Validate against exhaustive search on a small integer grid, including idle money.
const tiny = rows.map((r,i) => ({...r,lower:i%2,upper:i+4,
  customers:x => r.customers(100*x), gain:x => (r.gross(100*(x+1))-r.gross(100*x))/100,
  gross:x => r.gross(100*x)/100}));
for (const objective of ['fixed','customers','cap']) {
  const score = p => objective === 'customers' ? p.customers : p.profit;
  for (const budget of [2,7,13,20]) {
    let best = -Infinity;
    for (let a=0; a<=4; a++) for (let b=1; b<=5; b++)
      for (let c=0; c<=6; c++) for (let d=1; d<=7; d++) {
        const total = a+b+c+d;
        if (objective === 'cap' ? total > budget : total !== budget) continue;
        best = Math.max(best,score(evaluate(tiny,[a,b,c,d])));
      }
    close(score(evaluate(tiny,solve(tiny,budget,objective))),best);
  }
}

// All common settings, including scenarios forced to spend below break-even.
for (const budget of [600,800,1000,1200,1400]) {
  for (const band of [0,15,30,50,100,1000]) for (const margin of [15,50,75]) {
    const s = scenario({...settings,budget,band,margin,locked:[false,true,false,false]});
    const base = evaluate(s,s.map(r => r.base));
    const plan = objective => {
      const choice = evaluate(s,solve(s,budget,objective));
      assert.equal(choice.spend[1],s[1].base);
      assert.ok(choice.spend.every((v,i) => Number.isInteger(v) && s[i].lower <= v && v <= s[i].upper));
      if (objective === 'cap') assert.ok(choice.cost <= budget);
      else assert.equal(choice.cost,budget);
      return choice;
    };
    const profit = plan('fixed'), reach = plan('customers'), cap = plan('cap');
    assert.ok(profit.profit >= base.profit - 1e-9);
    assert.ok(profit.profit >= reach.profit - 1e-9);
    assert.ok(reach.customers >= profit.customers - 1e-9);
    assert.ok(cap.profit >= profit.profit - 1e-9);
    if (cap.cost < budget) assert.ok(s.every((r,i) => cap.spend[i] === r.upper || r.gain(cap.spend[i]) <= 1));
  }
}

const sim = simulate(reference,proposed,30,rng(261214));
assert.equal(sim.draws.length,2000);
assert.deepEqual(sim,simulate(reference,proposed,30,rng(261214)));
assert.ok(sim.p10 < sim.p50 && sim.p50 < sim.p90);
assert.equal(sim.wins,1933);
assert.ok(sim.draws.every(Number.isFinite));
const same = simulate(reference,reference,80,rng(9));
assert.ok(same.draws.every(x => x === 0));
assert.equal(same.wins,0);
const flat = simulate(reference,proposed,0,rng(261214));
close(flat.p10,proposed.profit-reference.profit);
close(flat.p90,flat.p10);
assert.equal(flat.wins,2000);

// Smoke-test all dynamic labels and graphics without a browser or dependencies.
for (const lang of ['en','ja']) {
  const elements = new Map();
  const root = {
    querySelector(sel) {
      if (!elements.has(sel)) elements.set(sel,{});
      return elements.get(sel);
    },
    querySelectorAll(){return [];}
  };
  const ctx = Advanced.context('optimizer',lang);
  ctx.shared.mediaMultipliers = [1.7,.6,.8,.5];
  Advanced.modules.optimizer.render(root,ctx);
  assert.match(root.innerHTML,lang === 'en' ? /Annual budget/ : /年間予算/);
  for (const key of ['curve','hist']) assert.match(root.querySelector('[data-'+key+']').innerHTML,/<svg/);
  assert.equal(root.querySelector('[data-source]').hidden,false);
  assert.equal(root.querySelector('[data-factor="0"]').textContent,'1.70×');
  assert.doesNotMatch(JSON.stringify([...elements.values()]),/NaN|undefined|Infinity/);
  delete ctx.shared.mediaMultipliers;
}
console.log('Optimizer · constraints, global optimum, unit economics, paired simulations and bilingual output passed.');
