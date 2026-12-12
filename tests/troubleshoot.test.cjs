'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {tree,session,example} = require('../js/troubleshoot.js');
const template = fs.readFileSync('lab/troubleshoot.html','utf8');
const script = fs.readFileSync('js/troubleshoot.js','utf8');
assert.match(template,/connect-src 'none'/);
assert.doesNotMatch(template+script,/adobedtm|measurement\.js|tsMeasurement|localStorage|sessionStorage|fetch\(|sendBeacon|XMLHttpRequest|innerHTML/);
const seen = new Set();
const paths=[];
const run=session();
function checkPair(pair){
  assert.equal(pair.length,2);
  assert.ok(pair.every(x=>typeof x==='string' && x.trim()));
  assert.match(pair[1],/[ぁ-んァ-ン一-龥]/);
}
function visit(key,path) {
  assert.ok(!path.includes(key),'cycle '+key);
  const node=tree[key];
  assert.ok(node,key);
  assert.equal(run.current(),node);
  seen.add(key);
  checkPair(node.title);
  checkPair(node.note);
  const route=[...path,key];
  if (node.choices) {
    assert.ok(node.choices.length>=2);
    assert.equal(new Set(node.choices.map(row=>row[0])).size,node.choices.length);
    for(const [next,...labels] of node.choices) {
      checkPair(labels);
      assert.equal(run.choose(next),true);
      visit(next,route);
      run.rewind(path.length);
      assert.equal(run.current(),node);
    }
  } else {
    assert.ok(path.length>=2);
    assert.equal(run.choose('start'),false);
    checkPair(node.test);
    checkPair(node.check);
    checkPair(node.link.slice(1));
    const [file,id]=node.link[0].slice(1).split('#');
    assert.ok(fs.existsSync(file),file);
    if(id && id!=='duplicate')assert.ok(fs.readFileSync(file,'utf8').includes('id="'+id+'"'),file+'#'+id);
    paths.push(route);
  }
}
visit('start',[]);
assert.equal(seen.size,Object.keys(tree).length);
assert.equal(run.choose('constructor'),false);
assert.equal(run.answers.length,0);
example.forEach(run.choose);
assert.equal(run.current(),tree.skipped);
run.rewind(1);
assert.equal(run.current(),tree.missing);
run.choose('paused');
assert.equal(run.current(),tree.paused);
run.rewind(0);
assert.equal(run.current(),tree.start);

// Drive the rendered controls, including language changes midway through a case.
class Element {
  constructor(){this.dataset={};this.events={};this.children=[];}
  addEventListener(key,fn){this.events[key]=fn;}
  setAttribute(k,v){this[k]=v;}
  replaceChildren(){this.children=[];}
  append(...items){this.children.push(...items);}
  focus(){}
  scrollIntoView(){}
  click(){this.events.click();}
}
const nodes={};
for(const [,id] of template.matchAll(/id="(tr-[a-z-]+)"/g))nodes[id]=new Element();
const get=k=>nodes['tr-'+k];
const doc=new Element();
doc.createElement=()=>new Element();
doc.getElementById=id=>nodes[id];
let lang=0, printed=0;
vm.runInNewContext(script,{document:doc,window:{LabUI:{text:(...args)=>args[lang]},print(){printed++;}}});
for (const path of paths) {
  for(const step of path.slice(1)) get('options').children.find(b=>b.dataset.next===step).click();
  const result=tree[path[path.length-1]];
  assert.equal(get('title').textContent,result.title[lang]);
  assert.equal(get('actions').hidden,false);
  assert.equal(get('lab').href,result.link[0]);
  lang=1-lang;
  doc.events['lab:language']();
  assert.equal(get('test').textContent,result.test[lang]);
  assert.equal(get('path').children.length,path.length-1);
  get('reset').click();
  assert.equal(get('actions').hidden,true);
}
get('sample').click();
get('print').click();
assert.equal(printed,1);
get('back').click();
assert.equal(get('title').textContent,tree.consented.title[lang]);
get('path').children[0].children[0].click();
assert.equal(get('controls').hidden,true);
assert.equal(get('title').textContent,tree.start.title[lang]);
console.log('PASS troubleshooting guide, '+paths.length+' paths, bilingual summary, back, rewind and print');
