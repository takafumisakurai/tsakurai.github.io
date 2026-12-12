'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {scenarios, graph} = require('../js/identity.js');

for (const [events, latest, expected] of [
  [[], false, [0, 0]],
  [scenarios.separate, false, [3, 2]],
  [scenarios.shared, false, [4, 1]],
  [scenarios.shared, true, [3, 2]],
  [scenarios.return, false, [4, 1]],
  [scenarios.return, true, [3, 2]],
  [[[1, 1], [1, 1]], false, [1, 1]],
  [[[0, 1], [1, 1]], true, [1, 1]],
  [[[0, 0], [1, 0], [0, 2], [1, 2]], false, [4, 1]],
  [[[0, 0], [1, 0], [0, 2], [1, 2]], true, [2, 1]]
]) {
  const state = graph(events, latest);
  assert.deepEqual([state.links, state.groups], expected);
  assert.equal(state.connected, !latest && state.sharedBrowsers.length > 0);
}
assert.deepEqual([...graph(scenarios.shared, true).active[1]], [1]);
assert.deepEqual([...graph(scenarios.return, true).active[1]], [0]);
assert.deepEqual([...graph(scenarios.return, true).seen[1]], [0, 1]);

const html = fs.readFileSync('lab/identity.html', 'utf8');
const script = fs.readFileSync('js/identity.js', 'utf8');
assert.deepEqual([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]), ['/js/lab-shell.js','/js/identity.js','/js/resource-links.js', '/js/discovery.js']);
assert.doesNotMatch(script, /\b(localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon|innerHTML)\b|document\.cookie/);

class Element {
  dataset = {};
  handlers = {};
  children = [];
  addEventListener(name, fn) {this.handlers[name] = fn;}
  setAttribute(name, value) {this[name] = value;}
  fire(name = 'click') {this.handlers[name]();}
  replaceChildren() {this.children = [];}
  append(...children) {this.children.push(...children);}
}
const fields = {};
for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
  assert.equal(fields[id], undefined, id);
  fields[id] = new Element();
}
const examples = [...html.matchAll(/data-example="([^"]+)"/g)].map(([,example]) =>
  Object.assign(new Element(), {dataset:{example}}));
const rules = [...html.matchAll(/name="rule" value="([^"]+)"( checked)?/g)].map(([,value,checked]) =>
  Object.assign(new Element(), {value,checked:!!checked}));
let japanese = false;
const document = Object.assign(new Element(), {
  getElementById: id => fields[id],
  createElement: () => new Element(),
  querySelectorAll: selector => selector === '[data-example]' ? examples : rules
});
vm.runInNewContext(script, {document, window:{LabUI:{text:(en,ja) => japanese ? ja : en}}});
assert.equal(fields.groups.textContent, 1);
assert.equal(fields.history.children.length, 4);
assert.equal(fields['edge-0-1'].dataset.state, 'active');
assert.equal(examples[1]['aria-pressed'], 'true');
rules[0].checked=false;
rules[1].checked=true;
rules[1].fire('change');
assert.equal(fields.groups.textContent, 2);
assert.equal(fields['edge-0-1'].dataset.state, 'excluded');
assert.equal(fields['owners-1'].textContent, 'Ren');
fields['add-login'].fire();
assert.equal(fields['owners-1'].textContent, 'Aki');
assert.equal(examples[2]['aria-pressed'], 'true');
japanese=true;
document.fire('lab:language');
assert.match(fields.explanation.textContent,/E02 → Aki/);
assert.match(fields['graph-description'].textContent,/タブレット/);
fields.undo.fire();
assert.equal(fields['owners-1'].textContent, 'Ren');
examples[0].fire();
assert.equal(fields['edge-1-1'].dataset.state,'absent');
fields.member.value='1';
fields.browser.value='0';
fields['add-login'].fire();
assert.equal(fields['owners-0'].textContent,'Ren');
for (let i=0; i<4; i++) fields.undo.fire();
assert.equal(fields.undo.disabled,true);
assert.equal(fields.links.textContent,0);
fields.reset.fire();
assert.equal(fields.groups.textContent,1);
assert.equal(fields.links.textContent,4);
assert.match(fields.result.textContent,/同じグループ/);
console.log('PASS Identity Playground linking, shared browser, latest sign-in, scenarios, undo, reset and languages');
