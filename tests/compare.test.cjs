'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {compare, group} = require('../js/compare.js');

const example = compare('all', 'member', 60);
assert.equal(example.events.length, 12);
assert.deepEqual(example.aa.ids, ['D1','D2','D3']);
assert.deepEqual(example.cja.ids, ['M1','M2']);
assert.deepEqual(example.aa.rows.map(r=>r.group), [1,2,1,2,3,3,4,5,4,5,6,7]);
assert.deepEqual(example.cja.rows.map(r=>r.group), [1,2,1,2,1,1,2,1,2,1,1,3]);
assert.equal(example.sameTimeout.count,6);
assert.equal(example.aa.rows[7].gap,49);
assert.equal(example.cja.rows[7].gap,37);

const boundary = [0,30,61].map(minute=>({device:'D1',minute}));
assert.deepEqual(group(boundary,'device',30).rows.map(r=>r.start),[true,false,true]);
for (const channel of ['all','web','app']) {
  const matched = compare(channel,'device',30);
  assert.deepEqual(matched.aa,matched.cja);
  for (const key of ['member','device']) {
    let last = Infinity;
    for (const timeout of [5,30,45,60,120]) {
      const {events,aa,cja} = compare(channel,key,timeout);
      assert.equal(events.length, {all:12,web:9,app:3}[channel]);
      assert.deepEqual(aa.rows.map(r=>r.event),cja.rows.map(r=>r.event));
      assert.equal(cja.count,cja.rows.filter(r=>r.start).length);
      assert.ok(cja.count <= last && cja.count >= cja.ids.length);
      last = cja.count;
    }
  }
}

const html = fs.readFileSync('lab/compare.html','utf8');
const source = fs.readFileSync('js/compare.js','utf8');
assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]), ['/js/lab-shell.js','/js/compare.js','/js/resource-links.js', '/js/discovery.js','/js/lab-share.js','/js/lab-export.js']);
assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|tsMeasurement)\b/);
class Node {
  constructor(tag){this.tag=tag;}
  children=[];
  style={setProperty(key,value){this[key]=value;}};
  append(...nodes) {this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(event,fn){this[event]=fn;}
  setAttribute(key,value){this[key]=value;}
  querySelectorAll(tag){return this.children.flatMap(n=>n.tag===tag?[n]:n.querySelectorAll(tag));}
}
const nodes={};
for(const [,tag,id] of html.matchAll(/<([\w-]+)[^>]*\sid="([^"]+)"/g)) {
  assert.ok(!nodes[id],id);
  nodes[id]=new Node(tag);
}
for (const [,id,options] of html.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  nodes[id].value=options.match(/value="([^"]+)" selected/)?.[1] ?? options.match(/value="([^"]+)"/)?.[1];
}
const document=Object.assign(new Node('document'),{getElementById:id=>nodes[id],createElement:tag=>new Node(tag)});
let ja=false;
vm.runInNewContext(source,{document,window:{LabUI:{text:(en,jp)=>ja?jp:en}}});
assert.equal(nodes['aa-visits'].textContent,7);
assert.equal(nodes['cja-visits'].textContent,3);
assert.equal(nodes.rows.children.length,12);
assert.match(nodes['aa-explain'].textContent,/49 min/);
nodes.rows.children[4].click();
assert.equal(nodes.inspect.value,'5');
assert.equal(nodes.rows.querySelectorAll('button')[4]['aria-pressed'],'true');
nodes.align.click();
assert.equal(nodes['cja-visits'].textContent,7);
nodes.channel.value='app';
nodes.channel.change();
assert.equal(nodes['aa-hits'].textContent,3);
assert.equal(nodes.rows.children.length,3);
nodes.inspect.value='11';
nodes.inspect.change();
assert.match(nodes['cja-explain'].textContent,/90 min/);
ja=true;
document['lab:language']();
assert.match(nodes['cja-explain'].textContent,/90分/);
assert.equal(nodes.inspect.value,'11');
nodes.channel.value='web';
nodes.channel.change();
assert.equal(nodes.inspect.value,'1');
nodes.reset.click();
assert.equal(nodes.inspect.value,'8');
assert.equal(nodes['cja-visits'].textContent,3);
assert.equal(nodes['aa-chart'].children.length,4);
assert.equal(nodes['cja-chart'].children.length,3);
assert.match(nodes.breakdown.textContent,/6セッション/);
console.log('PASS Analytics vs CJA · 30 configurations, row grouping, boundaries, settings, action selection and language');
