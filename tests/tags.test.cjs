'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {replay, runBatch, choices, scenarios, fixed, samples} = require('../js/tags.js');

for (const [config, expected] of [
  [scenarios.missing, [83, 83, 17, 0, false]],
  [scenarios.early, [0, 0, 100, 0, false]],
  [scenarios.twice, [200, 0, 0, 100, false]],
  [fixed, [100, 100, 0, 0, true]]
]) {
  const {total, once, missed, duplicate, pass, blocked} = runBatch(config);
  assert.deepEqual([total, once, missed, duplicate, pass], expected);
  assert.equal(blocked, 4);
}
const trace = (config, sample) => replay(config, sample).steps.map(s => [s.id, s.outcome]);
assert.deepEqual(trace(scenarios.early, samples.standard), [['B','empty'], ['A','prepared']]);
assert.deepEqual(trace(scenarios.missing, samples.express), [['A','excluded'], ['B','empty']]);
assert.deepEqual(trace(fixed, samples.denyExpress), [['A','denied'], ['B','denied']]);
assert.deepEqual(trace(fixed, samples.startExpress), [['A','unmatched'], ['B','unmatched']]);
const premature = {...fixed, A:{...fixed.A, action:'both'}, B:{...fixed.B, event:'start', action:'both'}};
assert.equal(runBatch(premature).once, 100);
assert.equal(runBatch(premature).blocked, 2);
assert.equal(runBatch(premature).pass, false);

// Every combination must keep consent, isolate each event and account for all sends.
const rules = [];
for (const event of Object.keys(choices.event))
  for (const condition of Object.keys(choices.condition))
    for (const action of Object.keys(choices.action)) rules.push({event, condition, action});
for (const A of rules) for (const B of rules) for (const order of ['AB','BA']) {
  const batch = runBatch({order,A,B});
  assert.equal(batch.results.denyExpress.sends, 0);
  assert.equal(batch.results.denyStandard.sends, 0);
  assert.equal(batch.missed + batch.once + batch.duplicate, 100);
  assert.equal(batch.once + batch.duplicate * 2, batch.total);
  assert.equal(batch.pass, Object.values(batch.results).every(run => run.sends === run.expected));
  for (const {steps} of Object.values(batch.results)) assert.equal(steps.map(s => s.id).join(''), order);
}

const html = fs.readFileSync('lab/tags.html', 'utf8');
const js = fs.readFileSync('js/tags.js','utf8');
assert.match(html,/connect-src 'none'/);
assert.deepEqual([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]), ['/js/lab-shell.js','/js/order-sample.js','/js/tags.js','/js/resource-links.js', '/js/discovery.js','/js/lab-share.js','/js/lab-export.js']);
assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|eval|tsMeasurement)\b|document\.cookie/);

class Element {
  handlers = {};
  dataset = {};
  children = [];
  get options() { return this.children; }
  setAttribute(key,value){ this[key] = value; }
  addEventListener(type, handler){ this.handlers[type] = handler; }
  fire(type='click'){ this.handlers[type](); }
  append(...nodes){ this.children.push(...nodes); }
  replaceChildren(...nodes){ this.children = nodes; }
}
const fields = {};
for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
  assert.equal(fields[id],undefined);
  fields[id] = new Element();
}
const presets = [...html.matchAll(/data-case="([^"]+)"/g)].map(([,name])=>Object.assign(new Element(), {dataset:{case:name}}));
assert.deepEqual(presets.map(p=>p.dataset.case),Object.keys(scenarios));
assert.deepEqual([...html.split('id="tag-example"')[1].split('</select>')[0].matchAll(/value="([^"]+)"/g)].map(m=>m[1]),Object.keys(samples));
const document = Object.assign(new Element(), {
  getElementById: id=>fields[id],
  createElement: ()=>new Element(),
  querySelectorAll: selector=>selector==='[data-case]' ? presets : []
});
const get = id=>fields['tag-'+id];
const change = (id,value)=>{ get(id).value=value; get(id).fire('change'); };
let japanese=false;
const window=Object.assign(new Element(),{OrderSample:require('../js/order-sample.js'),LabUI:{text:(en,ja)=>japanese?ja:en}});
const location={hash:''};
vm.runInNewContext(js,{document,window,location});
assert.equal(get('score').textContent,83);
assert.equal(get('match').href,'/lab/reconcile.html#express');
assert.equal(get('meter').children.filter(m=>m.dataset.sends==='0').length,17);
change('condition-A','both');
assert.equal(get('score').textContent,100);
assert.equal(get('hint').dataset.pass,'true');
assert.equal(get('match').href,'/lab/reconcile.html#express-fixed');
presets[1].fire();
assert.equal(get('rank-B').textContent,'10');
assert.equal(get('trace').children[0].children[0].textContent,'Rule B');
change('order','AB');
assert.equal(get('score').textContent,100);
presets[2].fire();
assert.match(get('stats').textContent,/200 sends/);
change('example','denyExpress');
assert.match(get('outcome').textContent,/Pass/);
japanese=true;
document.fire('lab:language');
assert.match(get('stats').textContent,/重複 100件/);
assert.equal(get('trace').children[0].children[1].textContent,'同意なし');
assert.equal(get('action-A').options[0].textContent,'データ作成');
change('event-B','start');
change('action-B','both');
assert.equal(get('hint').dataset.pass,'false');
assert.match(get('hint').textContent,/購入開始時/);
get('fix').fire();
assert.equal(get('hint').dataset.pass,'true');
assert.equal(get('example').value,'denyExpress');
get('reset').fire();
assert.equal(get('example').value,'express');
assert.equal(get('outcome').dataset.pass,'false');
location.hash='#express-fixed';
window.fire('hashchange');
assert.equal(get('score').textContent,100);
assert.equal(get('meter').children[83].title,'P-084');
location.hash='#tag-result-title';
window.fire('hashchange');
assert.equal(get('score').textContent,100);
location.hash='#express';
window.fire('hashchange');
assert.equal(get('score').textContent,83);
console.log('PASS Tags Simulator · 648 rule combinations, trace, corrections, consent, controls and both languages');
