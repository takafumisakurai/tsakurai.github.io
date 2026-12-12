'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {analyze} = require('../js/attribution.js');
const x=[0,1,2,3,4];
const totals = (path,h=720,half=7,amount=12000) => analyze(path,h,half,amount).rows.map(r=>r.amounts);
const all = totals(x);
assert.deepEqual(all.slice(0,4),[[12000,0,0,0,0],[0,0,0,0,12000],[2400,2400,2400,2400,2400],[4800,800,800,800,4800]]);
assert.ok(all[4].every((v,i) => !i || v>=all[4][i-1]));
assert.deepEqual(totals([0,3,2,3,3])[2],[2400,7200,2400]);
assert.deepEqual(totals(x,24)[3],[6000,6000]);
assert.deepEqual(totals(x,2)[3],[12000]);
assert.deepEqual(analyze(x,1,7,12000).keys,[5]);
assert.deepEqual(analyze([-1,-1,-1,-1,-1],720,7,12000).keys,[5]);
assert.ok(totals(x,720,1)[4][4] > totals(x,720,14)[4][4]);
assert.deepEqual(totals(x,168,7,11)[2],[4,4,3]);
for (const path of [x,[0,3,2,3,3],[1,1,1,1,1],[2,1,4,-1,4],[-1,-1,-1,-1,-1]]) {
  for (const h of [1,24,168,720]) for(const half of [1,3,7,14]) for(const revenue of [1,137,12000,1000000]) {
    for (const row of totals(path,h,half,revenue)) {
      assert.equal(row.reduce((a,b)=>a+b,0),revenue);
      assert.ok(row.every(v=>v>=0 && Number.isInteger(v)));
    }
  }
}
class Element {
  events={}; style={setProperty(){}}; classList={toggle(){}}; children=[];
  get options(){return this.children;}
  setAttribute(k,v){this[k]=v;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  addEventListener(k,fn){this.events[k]=fn;}
}
const nodes=Object.fromEntries([...readFileSync('lab/attribution.html','utf8').matchAll(/id="at-([^"]+)"/g)].map(([,id])=>[id,new Element()]));
nodes.window.value='720'; nodes.half.value='7'; nodes.revenue.value='12000';
let ja = false;
const document=Object.assign(new Element(),{getElementById:id=>nodes[id.slice(3)],createElement:()=>new Element()});
vm.runInNewContext(readFileSync('js/attribution.js','utf8'),{document,window:{LabUI:{text:(a,b)=>ja?b:a}}});
assert.equal(nodes.active.textContent,'Linear');
nodes.bars.children[4].events.click();
assert.equal(nodes.active.textContent,'Time Decay');
nodes.window.value='1';nodes.window.events.change();
assert.match(nodes.description.textContent,/No touch/);
nodes.revenue.value='-1';nodes.revenue.events.input();
assert.ok(nodes.results.hidden && !nodes.error.hidden);
nodes.return.events.click();
assert.equal(nodes.credit.children[1].children[1].textContent,'¥7,200');
ja=true;document.events['lab:language']();
assert.match(nodes.description.textContent,/均等/);
nodes.reset.events.click();assert.equal(nodes.credit.children.length,5);
console.log('PASS Attribution Playground · five models, allocation totals, lookback windows, repeated channels and controls');
