'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('lab/evaluator.html', 'utf8');
const source = fs.readFileSync('js/evaluator.js', 'utf8');
assert.match(html, /connect-src 'none'/);
assert.doesNotMatch(source, /fetch\(|innerHTML|localStorage|sessionStorage|XMLHttpRequest|sendBeacon/);

class Element {
  constructor(tag) { this.tag = tag; }
  dataset = {};
  events = {};
  children = [];
  addEventListener(type, handler) { this.events[type] = handler; }
  fire(event = 'click') { this.events[event](); }
  setAttribute(key, value) { this[key] = value; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  focus() { this.focused = true; }
}
function start(hash = '') {
  let ja = false;
  const items = Object.fromEntries([...html.matchAll(/\bid="review-([^"]+)"/g)]
    .map(([, id]) => [id, new Element()]));
  const buttons = [...html.matchAll(/data-review="([^"]+)"/g)].map(([, review]) =>
    Object.assign(new Element('button'), {dataset: {review}}));
  const document = Object.assign(new Element(), {
    getElementById: id => items[id.slice('review-'.length)],
    createElement: tag => new Element(tag),
    querySelectorAll: query => query === '[data-review]' ? buttons : []
  });
  const window = Object.assign(new Element(), {LabUI: {text: (en, jp) => ja ? jp : en}});
  const location = new URL('https://example.test/lab/evaluator.html' + hash);
  vm.runInNewContext(fs.readFileSync('js/assistant-cases.js','utf8'),{window});
  vm.runInNewContext(source, {document, window, location});
  const options = index => items.claims.children[index].children[0].children[1].children.map(label => label.children[0]);
  function choose(index, key) {
    const inputs = options(index);
    inputs.forEach(input => { input.checked = input.value === key; });
    inputs.find(input => input.checked).fire('change');
  }
  return {items, buttons, window, location, options, choose, translate() { ja = !ja; document.fire('lab:language'); }};
}
test('Evaluator · four answer keys with cited evidence, bilingual progress, live corrections and revision', () => {
  const keys = {
    purchase: ['supported', 'contradicted', 'supported', 'unverified'],
    duplicate: ['contradicted', 'supported', 'unverified', 'supported'],
    person: ['unverified', 'supported', 'supported', 'contradicted'],
    edge: ['contradicted', 'supported', 'unverified', 'unverified']
  };
  const {items, buttons, choose, translate, options, location} = start();
  for (const id of Object.keys(keys)) {
    assert.equal(buttons.find(b => b['aria-pressed'] === 'true').dataset.review, id);
    assert.equal(items.result.hidden, true);
    assert.equal(items.claims.children.length, 4);
    items.check.fire();
    assert.ok(options(0)[0].focused);
    assert.equal(items.score.hidden, true);
    assert.match(items.missing.textContent, /sentence 1/);
    keys[id].forEach((answer, index) => choose(index, answer));
    choose(0, keys[id][1]);
    items.check.fire();
    assert.equal(items.result.hidden, false);
    assert.match(items.score.children[0].textContent, /3 \/ 4/);
    assert.equal(items.claims.children[0].children[1].dataset.match, 'false');
    choose(0, keys[id][0]);
    assert.match(items.score.children[0].textContent, /4 \/ 4/);
    translate();
    assert.match(items.revision.textContent, /。/);
    assert.match(items.score.children[0].textContent, /4 \/ 4 正解/);
    items.claims.children.forEach((item, index) => {
      assert.equal(options(index).find(i => i.checked).value, keys[id][index]);
      const note = item.children[1];
      assert.equal(note.dataset.match, 'true');
      assert.match(note.children[0].textContent, /正解 .*E[1-3]$/);
      assert.match(note.children[1].textContent, /。/);
    });
    translate();
    items.next.fire();
  }
  assert.equal(location.hash, '#purchase');
  assert.equal(items.result.hidden, false);
  items.reset.fire();
  assert.equal(items.score.hidden, true);
  assert.ok(options(0).every(r => !r.checked));
  buttons.find(button=>button.dataset.review==='edge').fire();
  assert.equal(location.hash, '#edge');
  assert.match(items.score.children[0].textContent, /4 \/ 4/);
});
test('Evaluator · direct links, back navigation, sanitized fallback and per-case choices', () => {
  const {items, window, location, choose, options} = start('#person');
  assert.match(items.question.textContent, /skipped/);
  choose(0, 'unverified');
  location.hash = 'edge';
  window.fire('hashchange');
  assert.match(items.question.textContent, /HTTP 200/);
  assert.ok(options(0).every(r => !r.checked));
  location.hash = 'person';
  window.fire('hashchange');
  assert.equal(options(0).find(i => i.checked).value, 'unverified');
  location.hash = 'constructor';
  window.fire('hashchange');
  assert.match(items.question.textContent, /production/);
});

test('Evaluator · evidence, verdicts and progress are scoped to each step',()=>{
  for(const id of ['purchase','duplicate','person']) {
    const {items,choose,options}=start('#'+id+'-1');
    assert.equal(items.evidence.children.length,1);
    assert.equal(items.assistant.href,'/lab/assistant.html#'+id+'-1');
    for (const step of [1,2]) {
      items.stage.value=String(step);
      items.stage.fire('change');
      assert.equal(items.evidence.children.length,step);
      assert.ok(options(0).every(input=>!input.checked));
      [step===1?'unverified':'supported','contradicted','supported','unverified'].forEach((key,i)=>choose(i,key));
      items.check.fire();
      assert.match(items.score.children[0].textContent,/4 \/ 4/);
    }
    items.stage.value='3';
    items.stage.fire('change');
    assert.equal(items.evidence.children.length,3);
    assert.equal(items.assistant.href,'/lab/assistant.html#'+id+'-3');
    assert.equal(start('#'+id+'-3').items.assistant.href,items.assistant.href);
    assert.ok(options(0).every(input=>!input.checked));
  }
});
