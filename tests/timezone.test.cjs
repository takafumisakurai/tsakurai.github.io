'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {times,dateInZone} = require('../js/timezone.js');
const html=readFileSync('2.html','utf8');
const script=readFileSync('js/timezone.js','utf8');
assert.match(html,/id="timezone"/);
assert.match(html,/href="\/insights.html#date-window"/);
assert.match(html,/href="\/lab\/challenges.html#case-5"/);
assert.doesNotMatch(script,/\b(fetch|XMLHttpRequest|sendBeacon|tsMeasurement|localStorage|sessionStorage|innerHTML)\b/);
assert.deepEqual(dateInZone('14:59',true),{date:10,clock:'23:59'});
assert.deepEqual(dateInZone('15:00',true),{date:11,clock:'00:00'});
assert.deepEqual(dateInZone('23:59',true),{date:11,clock:'08:59'});
assert.equal(times.length,12);
assert.equal(times.filter(t=>dateInZone(t,true).date===10).length,9);
assert.deepEqual(times.slice(9),['16:30','18:15','22:00']);
assert.ok(readFileSync('js/challenges.js','utf8').includes(times.slice(9).join(' · ')+' UTC'));
assert.deepEqual(times.slice(9).map(t=>dateInZone(t,true).clock),['01:30','03:15','07:00']);
class Element {
  events={};dataset={};children=[];
  append(...children){ this.children.push(...children); }
  addEventListener(name,cb){ this.events[name]=cb; }
  setAttribute(key,value){ this[key]=value; }
}
const fields=Object.fromEntries([...html.matchAll(/id="(tz-[^"]+)"/g)].map(m=>[m[1],new Element()]));
const doc=Object.assign(new Element(),{getElementById:key=>fields[key],createElement:()=>new Element()});
let ja=false;
vm.runInNewContext(script, {window:{LabUI:{text:(en,jp)=>ja ? jp : en}},document:doc});
const field=key=>fields['tz-'+key];
const totals=()=>['today','tomorrow','total'].map(k=>field(k).textContent);
assert.deepEqual(totals(),[9,3,12]);
assert.match(field('detail').textContent,/16:30 UTC.*Jun 11 01:30 JST/);
const buttons=field('orders').children;
assert.equal(buttons.length,12);
assert.equal(new Set(buttons.map(el=>el['aria-label'].slice(0,4))).size,12);
buttons[11].events.click();
field('utc').events.click();
assert.deepEqual(totals(),[12,0,12]);
assert.equal(buttons[11]['aria-pressed'],'true');
assert.match(buttons[11]['aria-label'],/Jun 10 22:00 UTC/);
ja=true;
doc.events['lab:language']();
field('jst').events.click();
assert.deepEqual(totals(),[9,3,12]);
assert.match(buttons[11]['aria-label'],/6月11日 07:00 JST/);
assert.match(field('detail').textContent,/6月10日 22:00 UTC.*6月11日 07:00 JST/);
console.log('PASS Time zone simulator · exact midnight, all orders, 9 + 3, selected ID and language');
