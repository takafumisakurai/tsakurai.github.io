'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {duration, rate, session, synth, waveform, seek, advance, payload} = require('../js/media.js');
const html = readFileSync('lab/media.html','utf8');
const source = readFileSync('js/media.js','utf8');
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html+source,/measurement\.js|sendBeacon|localStorage|sessionStorage|fetch\(|XMLHttpRequest|WebSocket|\.innerHTML/);
assert.ok(html.includes('href="/5.html#media"'));

const pcm=synth();
assert.equal(pcm.length,duration*rate);
assert.ok(pcm.every(n=>Number.isFinite(n)&&Math.abs(n)<1));
assert.ok(pcm.some(n=>Math.abs(n)>.2));
assert.equal(waveform(pcm).split('M').length-1,200);

// Slow updates still capture distinct values at the correct positions.
const first=session();
advance(first,25);
assert.deepEqual(first.log.map(e=>e.position),[24,18,12,6]);
assert.equal(first.played,24);
assert.equal(payload(first.log[0])['s.linkName'],'audio.milestone.100');
advance(first,1);
assert.equal(first.played,24);
assert.equal(first.log.length,4);

// Skipping does not count as listening. Replaying adds time but milestone
// deduplication lasts for the current session.
const second=session();
advance(second,2);
seek(second,14);
advance(second,5);
assert.deepEqual([...second.marks],[75]);
assert.equal(second.played,7);
assert.equal(second.log[0].played,6);
seek(second,0);
advance(second,24);
assert.equal(second.played,31);
assert.deepEqual([...second.marks],[75,25,50,100]);
assert.equal(second.log.filter(e=>e.type===75).length,1);
const skipped=session();
seek(skipped,999);
assert.equal(skipped.position,24);
assert.equal(skipped.played,0);
assert.equal(skipped.marks.size,0);
seek(skipped,NaN);
assert.equal(skipped.position,24);
for(let i=0;i<60;i++)seek(skipped,-i);
assert.equal(skipped.log.length,40);
assert.equal(skipped.position,0);

// Drive the same controls as the page with deterministic audio and wall clocks.
const ids=new Map();
class Element {
  children=[]; attributes={}; dataset={}; style={}; handlers={};
  append(...items) {this.children.push(...items);}
  prepend(row) {row.parent=this;this.children.unshift(row);ids.set(row.id,row);}
  remove() {this.parent.children.splice(this.parent.children.indexOf(this),1);ids.delete(this.id);}
  get firstChild() {return this.children.at(0);}
  get lastChild() {return this.children.at(-1);}
  addEventListener(type,f) {this.handlers[type]=f;}
  setAttribute(name,value) {this.attributes[name]=value;}
  emit(type) {return this.handlers[type]({target:this});}
}
for (const [,id] of html.matchAll(/ id="(ma-[^"]+)"/g)) {
  assert.ok(!ids.has(id),id);
  ids.set(id,new Element());
}
const document=Object.assign(new Element(),{getElementById:id=>ids.get(id),createElement:()=>new Element()});
let seconds=0,tick,timeout,channel,ja=false;
const starts=[];
class AudioContext {
  state='running';
  get currentTime(){return seconds;}
  createGain(){return {gain:{},connect(){}};}
  createBuffer(ch,length,freq) {
    assert.deepEqual([ch,length,freq],[1,rate*duration,rate]);
    return {getChannelData:()=>new Float32Array(length)};
  }
  createBufferSource(){
    channel={connect(){},disconnect(){},stop(){this.stopped=true;},start(_,offset){starts.push(offset);}};
    return channel;
  }
  close(){return Promise.resolve();}
}
const window=Object.assign(new Element(),{AudioContext,LabUI:{text:(en,jp)=>ja?jp:en}});
const el=k=>ids.get('ma-'+k);
el('volume').value=40;
vm.runInNewContext(source,{
  window,document,performance:{now:()=>seconds*1000},
  requestAnimationFrame(fn){tick=fn;return 1;},cancelAnimationFrame(){tick=null;},
  setTimeout(fn,ms){assert.equal(ms,2000);timeout=fn;return 2;},clearTimeout(){timeout=null;}
});
assert.equal(starts.length,0);
assert.equal(el('status').textContent,'Ready');
const click=name=>el(name).emit('click');
click('play');
seconds=1;tick();
click('skip');
assert.deepEqual(starts,[0,9]);
assert.equal(el('marks').firstChild.dataset.mark,'skip');
assert.equal(el('played').textContent,'1.0s');
click('stall');
assert.ok(channel.stopped);
seconds=3; timeout();
assert.equal(el('played').textContent,'1.0s');
assert.equal(el('position').textContent,'9.0s');
assert.equal(el('buffered').textContent,'2.0s');
assert.equal(starts.at(-1),9);
el('log').lastChild.firstChild.emit('click');
seconds=7;tick();
assert.equal(el('count').textContent,'1 / 4');
assert.equal(JSON.parse(el('preview').textContent)['s.linkName'],'audio.play');
click('follow');
assert.equal(JSON.parse(el('preview').textContent)['s.eVar23'],'4.00');
click('play');
assert.equal(tick,null);
seconds=12;
click('play');
assert.equal(starts.at(-1),13);
el('seek').value='19';
el('seek').emit('input');
assert.ok(channel.stopped);
el('seek').emit('change');
assert.equal(starts.at(-1),19);
seconds=17;
channel.onended();
assert.equal(el('played').textContent,'10.0s');
assert.equal(el('position').textContent,'24.0s');
assert.equal(el('count').textContent,'2 / 4');
assert.equal(el('label').textContent,'Replay');
click('play');
assert.equal(starts.at(-1),0);
assert.equal(el('log').children.length,1);
click('stall');
seconds=18;
click('play');
assert.equal(timeout,null);
assert.equal(el('buffered').textContent,'1.0s');
ja=true;document.emit('lab:language');
assert.equal(el('status').textContent,'一時停止中');
click('reset');
assert.equal(el('played').textContent,'0.0秒');
assert.equal(el('log').children.length,0);
assert.equal(el('count').textContent,'0 / 4');
window.emit('pagehide');
delete window.AudioContext;
click('play');
assert.equal(el('silent').hidden,false);
seconds=20;
tick();
assert.equal(el('played').textContent,'2.0秒');
click('reset');
console.log('PASS media synth, seeks, milestones, buffering, playback clock, payload selection, localization and reset');
