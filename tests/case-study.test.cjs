'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {replay} = require('../js/case-study.js');
const html = fs.readFileSync('lab/case-study.html','utf8');
const source = fs.readFileSync('js/case-study.js','utf8');
assert.doesNotMatch(source, /\b(?:fetch|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|tsMeasurement|localStorage|sessionStorage|cookie)\b/);
// Local-only interaction. Canonical/social links and schema identifiers are inert metadata.
assert.doesNotMatch(html.replace(/<!-- public catalog -->[\s\S]*?<!-- end catalog -->/,' '), /measurement\.js|https?:|github\.com/);
assert.match(html, /data-lab-header="projects"/);
assert.match(html, /href="\/lab\/assistant.html#purchase"/);

for (const cart of [false,true]) {
  for (let mask=0; mask<8; mask++) {
    const config = [1,2,4].map(bit=>Boolean(mask & bit));
    const [first, second, once] = config;
    const result = replay(cart,config);
    assert.equal(result.total,cart ? 24 : 100);
    assert.equal(result.reported,cart ? (+first + +second) * 24 : (first * 83 + second * 17));
    assert.equal(result.checks.length,cart ? 6 : 4);
    assert.equal(result.pass,cart ? !first && second && once : first && second && once);
    assert.equal(result.checks.at(-1).actual,0);
    assert.equal(result.checks.at(-2).actual,once ? 0 : +first + +second);
    assert.deepEqual(result, replay(cart,config), 'Each verification is isolated');
  }
}
// A matching total can hide either wrong ownership or duplicate sends on refresh.
assert.equal(replay(true,[true,false,true]).reported,24);
assert.equal(replay(true,[true,false,true]).pass,false);
assert.equal(replay(false,[true,true,false]).reported,100);
assert.equal(replay(false,[true,true,false]).pass,false);

class Element {
  attributes = {}; events = {}; dataset = {}; style = {}; children = [];
  value = ''; checked = false; hidden = false; disabled = false; textContent = '';
  addEventListener(type,fn) { this.events[type] = fn; }
  emit(type) { return this.events[type](); }
  setAttribute(key,value) { this.attributes[key] = value; }
  removeAttribute(key) { delete this.attributes[key]; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  scrollIntoView() {}
}

function setup(hash='',clipboard) {
  const nodes = new Map();
  for (const [tag,id] of html.matchAll(/<[^>]*\sid="([^"]+)"[^>]*>/g)) {
    assert(!nodes.has(id),id);
    nodes.set(id,Object.assign(new Element(),{id,hidden:tag.includes(' hidden')}));
  }
  const el = id=>nodes.get('study-'+id);
  el('steps').children = Array.from({length:5},()=>new Element());
  const document = Object.assign(new Element(),{getElementById:id=>nodes.get(id),createElement:()=>new Element()});
  let japanese=false;
  const window = Object.assign(new Element(),{OrderSample:require('../js/order-sample.js'),LabUI:{text:(en,ja)=>japanese?ja:en}});
  const location = {hash};
  vm.runInNewContext(source,{document,window,location,navigator:{clipboard}});
  return {
    el,location,
    click(id='action') {
      assert(!el(id).hidden && !el(id).disabled,id);
      return el(id).emit('click');
    },
    set(id,value=true) { el(id).checked=value; el(id).emit('change'); },
    lang(ja) { japanese=ja; document.emit('lab:language'); },
    route(hash) { location.hash=hash; window.emit('hashchange'); },
    step(index) {
      for (const [i,key] of ['intake','diagnosis','rule','tests','report'].entries()) {
        assert.equal(el(key).hidden,i!==index);
        assert.equal(el('steps').children[i].attributes['aria-current'],i===index?'step':undefined);
      }
    }
  };
}

function complete(ui,cart) {
  const {el,click,set,step,lang} = ui;
  step(0);
  assert.equal(el('actual').textContent,cart?48:83);
  assert.equal(el('replay').hidden,true);
  click();
  step(1);
  assert.equal(el('evidence').children.length,4);
  assert.equal(el('investigate').href,'/lab/challenges.html#case-'+(cart?2:1));
  assert(el('action').disabled);
  set('a');
  click();
  step(1);
  assert(!el('reason').hidden);
  lang(true);
  assert.match(el('reason').textContent,/。/);
  lang(false);
  set(cart?'c':'b');
  click();
  step(2);
  // Run with the original rule first and ensure the report is gated.
  click();
  step(3);
  assert(el('verdict').hidden);
  click();
  assert.equal(el('verdict').dataset.ok,'false');
  assert.equal(el('after').textContent,cart?48:83);
  assert.equal(el('results').children.length,cart?6:4);
  click();
  step(2);
  assert(el('replay').hidden);
  if (cart) set('first',false);
  else set('second');
  set('once',false);
  assert.match(el('preview').textContent,/send again/);
  click();
  click();
  assert.equal(el('after').textContent,cart?24:100);
  assert.equal(el('verdict').dataset.ok,'false');
  click();
  set('once');
  click();
  click();
  assert.equal(el('verdict').dataset.ok,'true');
  assert.equal(el('actual').textContent,cart?48:83);
  assert.equal(el('after').textContent,cart?24:100);
  click();
  step(4);
  assert.equal(el('draft').lang,'en');
  assert.match(el('draft').value,cart?/24 cart additions/:/17-order gap/);
  assert.equal(el('assistant').href,'/lab/assistant.html#'+(cart?'duplicate':'purchase'));
  click('ja');
  assert.match(el('draft').value,/検証環境/);
  el('draft').value='テスト';
  el('draft').emit('input');
  click('en');
  assert.equal(el('draft').lang,'en');
  assert.notEqual(el('draft').value,'テスト');
  lang(true);
  assert.equal(el('draft').lang,'en');
  click('ja');
  assert.equal(el('draft').value,'テスト');
  lang(false);
}

const ui=setup();
complete(ui,false);
ui.click();
assert.equal(ui.location.hash,'#duplicate');
complete(ui,true);
ui.click('reset');
ui.click('cancel');
ui.click('reset');
ui.click('clear');
ui.step(0);
ui.route('#purchase');
ui.step(4);
assert.equal(ui.el('draft').value,'テスト');
ui.click('copy');
assert(ui.el('draft').selected);
ui.click('back');
ui.step(3);
ui.click('back');
ui.step(2);
assert(ui.el('replay').hidden);
assert.equal(setup('#duplicate').el('title').textContent,'Double Add');
assert.equal(setup('#bad').el('title').textContent,'Missing Purchase');
console.log('PASS case study · two incidents, all 16 rule configurations, replay gates, bilingual drafts, deep links and reset');
