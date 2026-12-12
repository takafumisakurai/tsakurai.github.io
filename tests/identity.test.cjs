'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const IdentityJourney = require('../js/identity-journey.js');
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
assert.deepEqual([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]), ['/js/lab-shell.js','/js/identity-journey.js','/js/identity.js','/js/resource-links.js', '/js/discovery.js']);
assert.doesNotMatch(script, /\b(localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon|innerHTML)\b|document\.cookie/);

class Element {
  dataset = {};
  handlers = {};
  children = [];
  addEventListener(name, fn) {this.handlers[name] = fn;}
  setAttribute(name, value) {this[name] = value;}
  fire(name = 'click') {this.handlers[name]();}
  scrollIntoView() { this.scrolled = true; }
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
vm.runInNewContext(script, {document,location:{hash:''},window:{IdentityJourney,LabUI:{text:(en,ja) => japanese ? ja : en}}});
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

const j = k => fields['journey-'+k];
const change = (k,v) => {j(k).value = v; j(k).fire('change');};
assert.doesNotMatch(fs.readFileSync('js/identity-journey.js','utf8'),
  /\b(localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon|innerHTML|tsMeasurement)\b|document\.cookie/);
assert.equal(j('method').disabled,true);
assert.match(j('owner').textContent,/Aki \+ Ren/);
change('rule','latest');
assert.equal(fields['owners-1'].textContent, 'Ren');
assert.equal(j('method').disabled,false);
assert.match(j('profile').textContent,/東京 · ゴールド/);
assert.match(j('outcome').textContent,/Renは東京のゴールド会員に該当/);
change('method','priority');
assert.match(j('outcome').textContent,/対象外/);
assert.match(j('profile').textContent,/大阪 · シルバー/);
assert.match(j('open').href,/^\/lab\/profile.html#journey.shared.keep.latest.priority.csa.normal$/);
change('visit','clear');
assert.match(j('device').textContent,/DEMO-002 · E04/);
assert.match(j('outcome').textContent,/保留/);
change('visit','deny');
assert.match(j('device').textContent,/読み取りなし/);
assert.match(j('link').textContent,/過去/);
assert.equal(j('method').disabled,true);
change('visit','renew');
assert.match(j('device').textContent,/DEMO-002 · E02/);
assert.equal(j('method').disabled,false);
change('visit','restore');
assert.match(j('device').textContent,/DEMO-001 · E02/);
assert.match(j('reason').textContent,/復元/);
examples[2].fire();
assert.equal(j('owner').textContent,'Aki · M01');
assert.match(j('outcome').textContent,/東京のゴールド会員に該当/);
j('reset').fire();
assert.equal(j('rule').value,'all');
assert.equal(j('method').value,'time');
assert.equal(j('visit').value,'keep');
japanese=false;
vm.runInNewContext(script,{document,location:{hash:'#journey.shared.keep.latest.time.sca.late'},
  window:{IdentityJourney,LabUI:{text:(en,ja) => japanese ? ja : en}}});
assert.equal(fields.journey.scrolled,true);
assert.equal(j('owner').textContent,'Ren · M02');
assert.match(j('tip').textContent,/Store → CRM → App.*10:00/);
assert.match(j('outcome').textContent,/outside/);
assert.equal(j('open').href,'/lab/profile.html#journey.shared.keep.latest.time.sca.late');
const {preset,signIns,evaluate,encode,decode} = IdentityJourney;
for (const a of 'xarAR') for (const b of 'xarAR') for (const c of 'xarAR') {
  const id = a+b+c;
  const events = signIns(id);
  // Custom histories are reduced to their active links, not serialized.
  const summary = preset(events.concat(events));
  for (const latest of [false,true]) {
    assert.deepEqual(graph(events,latest),graph(signIns(summary),latest));
    const state = {scenario:id,method:'time',latest,visit:'keep',order:['crm','store','app'],delayed:false};
    assert.deepEqual(decode(encode(state)),state);
    const visit=evaluate(state);
    if (visit.status==='linked') {
      assert.ok(graph(events,latest).active[1].has(visit.member));
      assert.equal(graph(events,latest).connected,false);
    }
  }
}
for (const suffix of ['shared.keep.latest.time.csa.normal.EXTRA','Aki@example.org','xss.keep.all.time.csa.late','shared.keep.latest.time.ccc.normal','shared.keep.latest.time.csa.normal?data=1']) {
  assert.equal(decode('#journey.'+suffix),null);
}
console.log('PASS Customer Identity · cookie/consent, graph, 250 enum round trips, audience and return path');
