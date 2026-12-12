'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {segment} = require('../js/segments.js');
const html = fs.readFileSync('lab/segments.html', 'utf8');
const source = fs.readFileSync('js/segments.js', 'utf8');
assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|\.cookie|tsMeasurement|innerHTML/);
assert.doesNotMatch(html, /measurement\.js|<script[^>]+src="https?:/);

const fixtures = {
  buy: [2, 6, 11], cart: [4, 13, 18], search: [2, 7, 13],
  product: [5, 16, 18], help: [1, 2, 5], home: [4, 12, 18]
};
for (const [action, expected] of Object.entries(fixtures)) {
  assert.ok(html.includes('option value="' + action + '"'));
  for (const period of ['both', '1', '2']) {
    for (const scope of ['hit', 'visit', 'visitor']) {
      const {rows, totals} = segment(action, period, scope);
      const all = rows.flatMap(row => row.events);
      if (period === 'both') assert.deepEqual([totals.hit, totals.visit, totals.visitor], expected);
      else {
        assert.ok(rows.every(row => String(row.day) === period));
        assert.equal(totals.visit, totals.visitor);
      }
      assert.equal(totals.all, period === 'both' ? 18 : 9);
      assert.equal(all.length, totals.all);
      assert.equal(all.filter(e => e.state === 'match').length, totals.hit);
      assert.equal(all.filter(e => e.state !== 'outside').length, totals[scope]);
      assert.ok(all.every(e => (e.state === 'match') === (e.name === action)));
      assert.ok(totals.hit <= totals.visit && totals.visit <= totals.visitor);
    }
  }
}
const forBuyer = (period, scope) => segment('buy', period, scope).rows
  .find(row => row.person === 'B' && row.day === 2).events.find(e => e.name === 'help').state;
assert.equal(forBuyer('both','visitor'), 'context');
assert.equal(forBuyer('both','visit'), 'outside');
assert.equal(forBuyer('2','visitor'), 'outside');
assert.equal(segment('help', '1', 'visitor').totals.visitor, 0);

// Simulate the page controls and redraws, including language changes.
class Element {
  children = [];
  events = {};
  nextElementSibling = {firstElementChild:{style:{}}};
  setAttribute(k,v) {this[k] = v;}
  append(...children) {this.children.push(...children);}
  replaceChildren() {this.children = [];}
  addEventListener(type,fn) {this.events[type] = fn;}
}
const nodes = Object.fromEntries([...html.matchAll(/\sid="(seg-[^"]+)"/g)].map(([,id]) => [id,new Element()]));
const node = id => nodes['seg-' + id];
const radios = ['hit','visit','visitor'].map(value => Object.assign(new Element(), {value, checked:value === 'visit'}));
const document = Object.assign(new Element(), {
  getElementById:id => nodes[id],
  querySelectorAll:() => radios,
  querySelector:selector => selector.includes(':checked') ? radios.find(r => r.checked) : radios[1],
  createElement:() => new Element()
});
let ja = false;
node('action').value = 'buy';
node('period').value = 'both';
vm.runInNewContext(source, {document,window:{LabUI:{text:(en,jp)=>ja?jp:en}}});
assert.equal(node('journeys').children.length,3);
assert.equal(node('visitor').textContent, '11 / 18');
assert.match(node('summary').textContent, /^6 included/);
radios[1].checked = false;
radios[2].checked = true;
radios[2].events.change();
assert.match(node('summary').textContent, /^11 included/);
node('action').value = 'help';
node('action').events.change();
assert.match(node('summary').textContent, /^5 included/);
node('period').value = '1';
node('period').events.change();
assert.match(node('summary').textContent, /^0 included/);
ja = true;
document.events['lab:language']();
assert.match(node('explanation').textContent, /サポート/);
assert.match(node('docs').href, /\/ja\//);
node('reset').events.click();
assert.equal(node('action').value, 'buy');
assert.equal(node('period').value, 'both');
assert.match(node('summary').textContent, /^抽出 6件/);
console.log('PASS Segment Visualizer · 54 filter combinations, cross-visit inclusion, control changes, bilingual state and reset');
