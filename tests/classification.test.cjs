'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {simulate} = require('../js/classification.js');
const html = fs.readFileSync('lab/classification.html', 'utf8');
const script = fs.readFileSync('js/classification.js', 'utf8');
assert.doesNotMatch(html, /measurement\.js|<script[^>]+src="https?:/);
assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|\.cookie|tsMeasurement/);

const base = simulate();
assert.deepEqual(base.months.map(m => [m.total,m.before,m.after]), [[35,5,13],[33,6,13],[32,8,17]]);
assert.deepEqual([base.orders,base.before,base.after,base.earlier,base.affected],[100,19,43,15,2]);
assert.equal(base.rows.find(r => r.code === 'em-fall').reason,'outside');
assert.equal(simulate({lookback:'2'}).after,52);
assert.equal(simulate({prefix:'em-fall',lookback:'2'},0).delta,7);
assert.equal(simulate({prefix:'em-fall',lookback:'2'},2).delta,0);
assert.equal(simulate({prefix:'em-hello'},0).delta,8);
assert.equal(simulate({prefix:'em-hello', policy:'blank'}).rows[0].reason,'protected');
assert.equal(simulate({policy:'blank'}).delta,7);
assert.equal(simulate({segment:'social'}).delta,-17);
assert.equal(simulate({segment:'unset'}).delta,-7);
assert.equal(simulate({segment:'raw'}).before,52);
assert.equal(simulate({prefix:'se-', channel:'search', segment:'search'}).delta,5);

const controls = Object.fromEntries([...html.matchAll(/<select id="cl-([a-z]+)">([\s\S]*?)<\/select>/g)]
  .map(([,name,body]) => [name,[...body.matchAll(/<option value="([^"]+)"/g)].map(m => m[1])]));
let tested = 0;
for (const prefix of controls.prefix) for (const channel of controls.channel)
for (const policy of controls.policy) for (const lookback of controls.lookback) {
  const settings = {prefix,channel,policy,lookback};
  const full = simulate(settings);
  for (const period of ['all',0,1,2]) {
    let before = 0, after = 0;
    const expected = period === 'all' ? 100 : [35,33,32][period];
    for (const segment of controls.segment) {
      const result = simulate({...settings, segment}, period);
      tested++;
      assert.equal(result.orders, expected);
      assert.equal(result.after - result.before, result.delta);
      assert.equal(result.rows.reduce((n,r) => n + r.delta,0),result.delta);
      assert.deepEqual(result.rows.map(r => r.after),full.rows.map(r => r.after));
      for (const row of result.rows) {
        if (!row.seen || !row.code.startsWith(prefix) || (policy === 'blank' && row.before !== 'unset')) {
          assert.equal(row.after,row.before);
        } else assert.equal(row.after,channel);
      }
      if (segment === 'raw') assert.equal(result.delta,0);
      else { before += result.before; after += result.after; }
    }
    assert.equal(before,expected);
    assert.equal(after,expected);
  }
}
assert.equal(tested,2160);
assert.deepEqual(simulate(),base);

class Element {
  children = [];
  style = {};
  events = {};
  setAttribute(k,v) {this[k] = v;}
  append(...children) {this.children.push(...children);}
  replaceChildren(...children) {this.children = children;}
  addEventListener(k,fn) {this.events[k] = fn;}
}
const nodes = Object.fromEntries([...html.matchAll(/id="(cl-[^"]+)"/g)].map(([,id]) => [id,new Element()]));
const el = id => nodes['cl-' + id];
for (const [name,options] of Object.entries(controls)) el(name).value = options[0];
for (const [,url,id] of html.matchAll(/href="(https:[^"]+)" id="(cl-doc-[^"]+)"/g)) nodes[id].href = url;
const document = Object.assign(new Element(), {
  createElement:() => new Element(), getElementById:id => nodes[id]
});
let ja = false;
const window = {LabUI:{text:(en,jp) => ja ? jp : en}};
vm.runInNewContext(script,{document,window});
assert.equal(el('rows').children.length,8);
assert.equal(el('months').children.length,3);
assert.equal(el('delta').textContent,'+24');
el('months').children[0].events.click();
assert.equal(el('all')['aria-pressed'],'false');
assert.equal(el('delta').textContent,'+8');
ja = true;
document.events['lab:language']();
assert.match(el('doc-rules').href,/\/ja\/docs\//);
assert.match(el('why').textContent,/9月/);
assert.equal(el('months').children[0]['aria-pressed'],'true');
el('policy').value = 'blank';
el('policy').events.change();
assert.equal(el('delta').textContent,'0');
el('all').events.click();
assert.equal(el('delta').textContent,'+7');
el('segment').value = 'raw';
el('segment').events.change();
assert.match(el('why').textContent,/em-/);
el('reset').events.click();
assert.equal(el('delta').textContent,'+24');
assert.equal(el('all')['aria-pressed'],'true');
console.log('PASS Classification Simulator · 2160 rule and report combinations, key history, order conservation and bilingual controls');
