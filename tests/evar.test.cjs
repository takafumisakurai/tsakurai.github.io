'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {simulate,journey} = require('../js/evar.js');
const source = fs.readFileSync('js/evar.js','utf8');
const html = fs.readFileSync('lab/evar.html','utf8');
assert.doesNotMatch(source,/fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML/);
assert.doesNotMatch(html,/measurement\.js|<script[^>]+src="https?:/);

const example = journey(false,false);
const counts = (method,limit,hits = example) => simulate(hits,method,limit).totals;
assert.deepEqual(counts('last','visit'), {Search:{orders:1,yen:12000},None:{orders:2,yen:9000}});
assert.deepEqual(counts('last','purchase'), {Search:{orders:1,yen:12000},Cart:{orders:1,yen:6000},None:{orders:1,yen:3000}});
assert.deepEqual(counts('first','visit'), {Hero:{orders:1,yen:12000},None:{orders:2,yen:9000}});
assert.deepEqual(counts('linear','visit'), {Hero:{orders:.5,yen:6000},Search:{orders:.5,yen:6000},None:{orders:2,yen:9000}});
assert.deepEqual(counts('first','never'), {Hero:{orders:3,yen:21000}});
assert.deepEqual(counts('last','day'), {Search:{orders:1,yen:12000},Cart:{orders:2,yen:9000}});
assert.deepEqual(counts('last','day',journey(true,false)), counts('last','visit'));
assert.deepEqual(counts('last','hit',journey(true,true)), {None:{orders:2,yen:18000},Coupon:{orders:1,yen:3000}});
assert.deepEqual(counts('first','purchase',journey(true,true)), {Hero:{orders:1,yen:12000},Cart:{orders:1,yen:6000},Coupon:{orders:1,yen:3000}});
const before = JSON.stringify(example);
const trace = simulate(example,'first','purchase').rows;
assert.deepEqual(trace.map(row=>row.sources),[[1],[1],[1],[1],[5],[5],[],[]]);
assert.deepEqual(trace.map(row=>row.state),['set','keep','carry','carry','set','carry','empty','empty']);
assert.ok(trace[3].ends && trace[5].ends);
assert.equal(JSON.stringify(example),before);
assert.equal(simulate(example,'last','visit').rows[5].state,'boundary');
assert.equal(simulate(journey(true,false),'first','day').rows[5].state,'timeout');
assert.throws(()=>counts('last','week'),RangeError);
let configurations = 0;
for (const late of [true,false]) {
  for (const coupon of [true,false]) {
    const hits = journey(late,coupon);
    for (const a of ['last','first','linear']) {
      for (const e of ['visit','purchase','day','never','hit']) {
        if (a === 'linear' && !['hit','visit'].includes(e)) {
          assert.throws(()=>counts(a,e,hits),RangeError);
          continue;
        }
        const {rows,totals} = simulate(hits,a,e);
        assert.equal(rows.length,hits.length);
        assert.equal(Object.values(totals).reduce((n,row)=>n+row.orders,0),3);
        assert.equal(Object.values(totals).reduce((n,row)=>n+row.yen,0),21000);
        for (const [idx,row] of rows.entries()) {
          for (const id of row.sources) {
            assert.ok(id <= idx+1);
            assert.ok(row.values.includes(hits[id-1].sent));
            if (e === 'hit') assert.equal(id,idx+1);
            if (e === 'visit') assert.equal(hits[id-1].visit,hits[idx].visit);
          }
        }
        configurations++;
      }
    }
  }
}
assert.equal(configurations,48);

// Exercise browser updates while retaining selected controls and open hit rows.
class Element {
  constructor(tag) { this.tag = tag; }
  children = [];
  style = {};
  dataset = {};
  events = {};
  append(...nodes) {this.children.push(...nodes);}
  replaceChildren(...nodes) {this.children = nodes;}
  get options() {return this.children;}
  setAttribute(k,v) {this[k] = v;}
  addEventListener(type,fn) {this.events[type] = fn;}
  querySelectorAll(selector) {
    assert.equal(selector,'details[open]');
    return this.children.filter(e=>e.tag === 'details' && e.open);
  }
}
const ids = [...html.matchAll(/id="(ev-[\w-]+)"/g)].map(m=>m[1]);
const nodes = Object.fromEntries(ids.map(id => [id,new Element()]));
const get = key => nodes['ev-'+key];
for (const id of ['settings','docs']) get(id).href = 'https://experienceleague.adobe.com/en/docs/analytics/';
const document = Object.assign(new Element(), {
  getElementById:id=>nodes[id],createElement:tag=>new Element(tag)
});
let ja = false;
vm.runInNewContext(source,{document,window:{LabUI:{text:(en,jp)=>ja ? jp : en}}});
const change = (name,value) => {get(name).value = value;get(name).events.change();};
const details = () => get('timeline').children.filter(e => e.tag === 'details');
assert.equal(details().length,8);
assert.equal(details()[5].open,true);
assert.match(get('result').textContent,/Order 2/);
details()[1].open = true;
change('b-allocation','linear');
assert.equal(get('b-expiry').value,'visit');
assert.deepEqual(get('b-expiry').options.filter(o=>o.disabled).map(o=>o.value),['purchase','day','never']);
assert.match(get('result').textContent,/Order 1/);
assert.equal(details()[1].open,true);
change('b-allocation','last');
assert.ok(get('b-expiry').options.every(o=>!o.disabled));
change('b-expiry','day');
assert.match(get('result').textContent,/Order 2, Order 3/);
change('return','next');
assert.match(get('result').textContent,/same credit/);
get('coupon').checked = true;
get('coupon').events.change();
assert.equal(get('totals').children.length,5);
ja = true;
document.events['lab:language']();
assert.equal(get('b-expiry').value,'day');
assert.match(get('result').textContent,/3件とも/);
assert.match(get('docs').href,/ja\/docs/);
assert.ok(details()[1].open);
get('reset').events.click();
assert.match(get('result').textContent,/注文2/);
assert.equal(get('return').value,'same');
assert.equal(get('coupon').checked,false);
assert.equal(details()[1].open,false);
console.log('PASS Analytics Simulator · 48 scenarios, persistence, order and revenue totals, linear limits, bilingual controls and reset');
