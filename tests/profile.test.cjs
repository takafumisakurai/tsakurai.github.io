'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const IdentityJourney = require('../js/identity-journey.js');
const {merge, datasets, keys} = require('../js/profile.js');
const html = readFileSync('lab/profile.html', 'utf8');
const script = readFileSync('js/profile.js', 'utf8');
assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|\.cookie|tsMeasurement|innerHTML/);
assert.doesNotMatch(html, /measurement\.js|<script[^>]+src="https?:|<form/);
assert.match(html, /href="\/lab\/identity.html"/);
assert.match(html, /experienceleague.adobe.com\/en\/docs\/experience-platform\/profile\/merge-policies\/overview/);
const names = Object.keys(datasets);
for (const first of names) {
  for (const second of names.filter(id => id !== first)) {
    const order = [first,second,...names.filter(id => id !== first && id !== second)];
    const snapshot = order.slice();
    for (const late of [false,true]) {
      const {time,priority,changes} = merge(order, late);
      assert.deepEqual(order, snapshot);
      assert.deepEqual(time.ranked.map(d => d.id),late ? ['crm','app','store'] : ['app','store','crm']);
      assert.deepEqual(priority.ranked.map(d => d.id),snapshot);
      const byField = profile => keys.map(k => profile.fields[k].value);
      assert.deepEqual(byField(time),[late ? 'Gold' : 'Silver', 'Tokyo','Books','2021']);
      assert.equal(time.matches,late);
      const tier = order.indexOf('crm') < order.indexOf('store') ? 'Gold' : 'Silver';
      const city = first === 'store' ? 'Osaka' : 'Tokyo';
      const interest = order.indexOf('store') < order.indexOf('app') ? 'Hiking' : 'Books';
      assert.deepEqual(byField(priority),[tier,city,interest,'2021']);
      assert.equal(priority.matches,tier === 'Gold' && city === 'Tokyo');
      assert.deepEqual(changes,keys.filter(k => time.fields[k].value !== priority.fields[k].value));
      assert.equal(priority.fields.city.source,first);
      for (const profile of [time,priority]) {
        assert.equal(profile.fields.joined.source,'crm');
        assert.equal(profile.fields.joined.candidates.length,1);
        for (const key of keys) {
          const attr = profile.fields[key];
          assert.equal(datasets[attr.source].values[key],attr.value);
          assert.equal(attr.source,attr.candidates[0].id);
        }
      }
    }
  }
}
assert.equal(datasets.crm.ingested,'09:10');
assert.equal(merge(names,true).time.ranked[0].updated,'09:05');

// Exercise the controls against the template. The shared shell emits lab:language.
let focus;
class Element {
  children = [];
  dataset = {};
  events = {};
  addEventListener(type, fn) { this.events[type] = fn; }
  fire(type='click') { this.events[type](); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(key,value) { this[key] = value; }
  focus() { focus = this; }
}
const elements = Object.fromEntries([...html.matchAll(/\bid="(pf-[^"]+)"/g)].map(([,key])=>[key,new Element()]));
const get = key => elements['pf-' + key];
get('time').checked = true;
const document = Object.assign(new Element(), {
  getElementById:id => elements[id],
  createElement:() => new Element()
});
let japanese = false;
vm.runInNewContext(script, {document,location:{hash:''},window:{IdentityJourney,LabUI:{text:(en,ja) => japanese ? ja : en}}});
const source = i => get('sources').children[i];
const up = i => source(i).children[0].children[2];
const down = i => source(i).children[0].children[3];
const select = i => get('fields').children[i].children[0].children[0].fire();
assert.equal(get('sources').children.length,3);
assert.equal(get('fields').children.length,4);
assert.equal(up(0).disabled,true);
assert.equal(down(2).disabled,true);
assert.equal(get('audience-time').textContent,'Out');
assert.equal(get('audience-priority').textContent,'In');
assert.equal(get('explore').href,'/lab/identity.html#journey.separate.keep.all.time.csa.normal');
assert.match(get('result').textContent,/Silver \(Store\)/);
assert.match(get('reason').textContent,/09:32/);
get('time').checked = false;
get('priority').checked = true;
get('priority').fire('change');
assert.match(get('result').textContent,/Gold \(CRM\)/);
assert.match(get('short').textContent,/Dataset precedence  →  In/);
assert.match(get('summary').textContent,/2 values differ/);
up(1).fire();
assert.equal(source(0).dataset.source,'store');
assert.equal(focus,down(0));
assert.equal(get('audience-priority').textContent,'Out');
assert.equal(get('audience-time').textContent,'Out');
assert.match(get('result').textContent,/Silver \(Store\)/);
select(3);
assert.match(get('reason').textContent,/Only CRM/);
down(0).fire();
assert.equal(source(0).dataset.source,'crm');
get('delay').checked = true;
get('delay').fire('change');
assert.equal(get('audience-time').textContent,'In');
assert.equal(get('audience-priority').textContent,'In');
select(2);
assert.match(get('result').textContent,/Hiking \(Store\)/);
japanese = true;
document.fire('lab:language');
assert.match(get('result').textContent,/登山.*店舗/);
assert.match(up(1)['aria-label'],/店舗の優先度を上げる/);
assert.match(get('summary').textContent,/1項目/);
get('reset').fire();
assert.equal(get('time').checked,true);
assert.equal(get('delay').checked,false);
assert.match(get('result').textContent,/シルバー/);
assert.equal(get('audience-time').textContent,'対象外');
assert.equal(get('audience-priority').textContent,'該当');
console.log('PASS AEP Profile Simulator · six rankings × two ingestion orders, field provenance, audience, focus, reset and language');

const runVisit = hash => {
  get('sources').replaceChildren(); get('fields').replaceChildren();
  vm.runInNewContext(script,{document,location:{hash},window:{IdentityJourney,LabUI:{text:(en,ja)=>japanese ? ja : en}}});
};
runVisit('#journey.shared.restore.latest.time.csa.normal');
assert.equal(get('journey').hidden,false);
assert.match(get('origin').textContent,/DEMO-001 → E02 → Ren · M02/);
assert.equal(get('id').textContent,'CRMID M02');
assert.equal(get('audience-time').textContent,'該当');
assert.equal(get('audience-priority').textContent,'対象外');
assert.match(get('result').textContent,/ゴールド.*店舗/);
get('time').checked=false;
get('priority').checked=true;
get('priority').fire('change');
assert.match(get('result').textContent,/シルバー.*CRM/);
assert.match(get('replay').textContent,/対象外/);
up(1).fire();
assert.match(get('replay').textContent,/に該当/);
get('delay').checked=true;
get('delay').fire('change');
assert.equal(get('audience-time').textContent,'対象外');
assert.equal(get('return').href,'/lab/identity.html#journey.shared.restore.latest.priority.sca.late');
const restored = IdentityJourney.decode('#'+get('return').href.split('#')[1]);
assert.equal(IdentityJourney.evaluate(restored).result.matches,true);
japanese=false;
runVisit('#journey.shared.deny.all.time.csa.normal');
assert.match(get('origin').textContent,/No profile/);
assert.match(get('context').textContent,/separate record/);
assert.match(get('replay').textContent,/on hold/);
console.log('PASS Profile handoff · Ren, different policies, rank and delay, consent-blocked fallback');
