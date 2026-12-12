'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {simulate,position} = require('../js/flow.js');
const html = fs.readFileSync('lab/flow.html','utf8');
const script = fs.readFileSync('js/flow.js','utf8');

assert.doesNotMatch(script, /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|innerHTML|localStorage|sessionStorage|tsMeasurement)\b/);
assert.doesNotMatch(html, /measurement\.js|<script[^>]+src="https?:/);
const actions = {
  page:'web.webPageDetails.pageViews.value',
  cart:'commerce.productListAdds.value',
  purchase:'commerce.purchases.value'
};
for (const [action, field] of Object.entries(actions)) {
  assert.ok(html.includes('value="' + action + '"'));
  for (const [scenario, count] of Object.entries({normal:4,network:1,route:2,dataset:3,person:4})) {
    assert.ok(html.includes('value="' + scenario + '"'));
    const stages = simulate(action,scenario);
    assert.equal(stages.length,count);
    assert.deepEqual(stages.filter(s => s.halt), scenario === 'normal' ? [] : stages.slice(-1));
    for (const stage of stages) {
      for (const key of ['title','view','body','hint']) {
        assert.equal(stage[key].length,2);
        assert.ok(stage[key].every(Boolean));
      }
    }
    const [sdk, edge, aep, cja] = stages.map(stage => stage.sample);
    assert.equal(field.split('.').reduce((row, key) => row[key],sdk.xdm),1);
    assert.equal(Boolean(sdk.xdm._demo), scenario !== 'person');
    if (edge) {
      assert.equal(edge.edgeStatus,200);
      assert.equal(edge.platformService,scenario !== 'route');
      assert.equal(edge.eventType,sdk.xdm.eventType);
      assert.equal(edge.eventDataset === null,scenario === 'route');
    }
    if (aep) {
      assert.equal(aep.row.timestamp,sdk.xdm.timestamp);
      assert.equal(aep.dataset,edge.eventDataset);
      assert.equal(aep.datasetInConnection,scenario !== 'dataset');
    }
    if (cja) {
      assert.equal(cja.dataset,aep.dataset);
      assert.equal(cja.personID,sdk.xdm._demo?.memberId ?? null);
      assert.equal(cja.rowsAdded + cja.rowsSkipped,1);
      assert.equal(cja.rowsSkipped,scenario === 'person' ? 1 : 0);
      assert.equal(cja.metric.field,field);
      assert.equal(cja.metric.value,scenario === 'person' ? null : 1);
    }
  }
}
assert.deepEqual(position(1.2,false),{stage:1,fraction:0});
assert.deepEqual(position(1.75,false),{stage:1,fraction:.5});
assert.deepEqual(position(1.75,true),{stage:1,fraction:0});
assert.equal(position(1.98,false).fraction > .98,true);

// Run controls against actual IDs with a deterministic frame clock.
class Element {
  dataset = {};
  attrs = {};
  events = {};
  children = [];
  setAttribute(k,v) {this.attrs[k]=v;}
  querySelector(q) {return this[q] ||= new Element();}
  addEventListener(type,f) {this.events[type]=f;}
  append(child) {this.children.push(child);}
  focus() {this.focused=true;}
  trigger(type='click') {
    assert.ok(!this.disabled && !this.hidden);
    this.events[type]();
  }
}
const elements = Object.fromEntries([...html.matchAll(/ id="(flow-[\w-]+)"/g)].map(([,id]) => [id,new Element()]));
const get = name => elements['flow-'+name];
const document = Object.assign(new Element(),{
  getElementById:id=>elements[id],
  createElement:()=>new Element()
});
let ja=false, clock=0, scheduled=null, id=0;
const motion={matches:false};
const window = Object.assign(new Element(),{
  LabUI:{text:(en,jp)=>ja?jp:en},
  matchMedia:()=>motion,devicePixelRatio:2
});
let arcs=0;
const grad = {addColorStop(){}};
const ctx = {
  createRadialGradient:()=>grad, createLinearGradient:()=>grad,
  beginPath(){},closePath(){},moveTo(){},lineTo(){},scale(){},save(){},restore(){},translate(){},
  fillRect(){},fill(){},ellipse(){},clearRect(){},stroke(){},setTransform(){},
  arc(x,y,r) {arcs++;assert.ok([x,y,r].every(Number.isFinite));}
};
const canvas = Object.assign(get('scene'),{clientWidth:920,clientHeight:252,getContext:()=>ctx});
get('event').value='purchase';
get('scenario').value='normal';
get('speed').value='1';
vm.runInNewContext(script,{document,window,
  requestAnimationFrame(fn) {assert.equal(scheduled,null);scheduled=fn;return ++id;},
  cancelAnimationFrame(frame) {assert.equal(frame,id);scheduled=null;}
});
function advance(n) {
  for (let i=0;i<n && scheduled;i++) {
    const fn = scheduled;
    scheduled=null;
    clock+=200;
    fn(clock);
  }
}
assert.equal(get(0).attrs['aria-pressed'],'true');
assert.ok(arcs > 8);
assert.equal(canvas.width,1840);
get('play').trigger();
advance(12);
get('play').trigger();
assert.equal(scheduled,null);
assert.equal(get('play').textContent,'Resume');
get('play').trigger();
advance(7);
assert.equal(get(1).attrs['aria-pressed'],'true');
get('step').trigger();
assert.equal(get(2).attrs['aria-pressed'],'true');
assert.equal(scheduled,null);
get('step').trigger();
assert.match(get('stage').textContent,/Orders/);
assert.equal(get('play').textContent,'Replay');
get('play').trigger();
assert.equal(get(0).attrs['aria-pressed'],'true');
document.hidden=true;
document.events.visibilitychange();
assert.equal(scheduled,null);
document.hidden=false;
get('scenario').value='route';
get('scenario').trigger('change');
assert.equal(get(2).disabled,true);
get(1).trigger();
assert.equal(get('fix').hidden,false);
ja=true;
document.trigger('lab:language');
assert.match(get('stage').textContent,/AEPに転送/);
get('fix').trigger();
assert.equal(get('scenario').value,'normal');
assert.equal(get('fix').hidden,true);
assert.equal(get('play').focused,true);
motion.matches=true;
get('speed').value='2';
advance(30);
assert.equal(scheduled,null);
assert.match(get('stage').textContent,/注文数/);
get('reset').trigger();
assert.equal(get(0).attrs['aria-pressed'],'true');
canvas.clientWidth=320;
canvas.clientHeight=376;
window.trigger('resize');
assert.equal(canvas.width,640);
assert.equal(canvas.height,752);
get('event').value='page';
get('event').trigger('change');
get('scenario').value='person';
get('scenario').trigger('change');
get(3).trigger();
assert.equal(get('assist').hidden,false);
get('scenario').value='network';
get('scenario').trigger('change');
assert.equal(get('play').disabled,true);
assert.equal(get('fix').hidden,false);
assert.match(get('payload').textContent,/pageViews/);
console.log('PASS Data Flow Visualizer · 15 traces, animated transport, reduced motion, routing, skipped records and bilingual recovery');
