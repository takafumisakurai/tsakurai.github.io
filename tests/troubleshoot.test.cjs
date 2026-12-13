'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {tree,session,example,batch,exercise} = require('../js/troubleshoot.js');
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
for(const [,id] of template.matchAll(/id="(tr-[a-z-]+|cross|guide)"/g))nodes[id]=new Element();
const get=k=>nodes['tr-'+k];
const doc=new Element();
doc.createElement=()=>new Element();
doc.getElementById=id=>nodes[id];
let lang=0, printed=0;
const win=new Element();
win.location={hash:''};
win.LabUI={text:(...args)=>args[lang]};
win.print=()=>{printed++;};
vm.runInNewContext(script,{document:doc,window:win});
for (const path of paths) {
  for(const step of path.slice(1)) get('options').children.find(b=>b.dataset.next===step).click();
  const result=tree[path[path.length-1]];
  assert.equal(get('title').textContent,result.title[lang]);
  assert.equal(get('actions').hidden,false);
  assert.equal(get('lab').href,result.link[0]);
  assert.equal(get('practice-link').hidden,result!==tree.rows);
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


// Despite equal totals, the first discrepancy is at two different boundaries.
// Check the old batch stays intact and only the mapping fix needs new orders.
assert.equal(get('cross').hidden,true);
assert.equal(nodes.guide['aria-current'],'location');
function changeHash(hash){
  win.location.hash=hash;
  win.events.hashchange();
}
changeHash('#cross');
assert.equal(nodes.cross['aria-current'],'location');
assert.equal(get('grid').hidden,true);
assert.equal(get('cross').hidden,false);
const clickChoice=id=>get('choices').children.find(el=>el.dataset.choice===id).click();
let expectedPrint=printed;
for(const sample of ['A','B']){
  const current=batch(sample), after=batch(sample,true);
  const missing=sample==='A';
  assert.equal(current.length,4);
  assert.equal(current.filter(row=>row.added).length,missing?3:4);
  assert.deepEqual(current.filter(row=>!row.reported).map(row=>row.order),['T3']);
  assert.equal(current[2].express,true);
  assert.equal(!current[2].member,missing);
  assert.equal(after.length,4);
  assert.ok(after.every(row=>row.member && row.added && row.reported));
  assert.equal(after.some(row=>current.some(prev=>prev.order===row.order)),!missing);
  const ids=missing?['dataset','empty','connection','mapping']:['dataset','complete','panel','segment'];
  const tasks=exercise(sample);
  assert.deepEqual(tasks.map(task=>task.answer),ids);
  for(const [i,task] of tasks.entries()){
    for(const pair of [task.title,task.note,task.tip])checkPair(pair);
    for(const [,en,ja] of task.choices)checkPair([en,ja]);
    assert.equal(get('question').textContent,task.title[lang]);
    assert.equal(get('rows').children.length,4);
    assert.equal(get('choices').children.length,2);
    assert.equal(get('tip').textContent,'');
    const wrong=task.choices.find(([id])=>id!==ids[i]);
    clickChoice(wrong[0]);
    assert.equal(get('tip').textContent,task.tip[lang]);
    assert.equal(get('question').textContent,task.title[lang]);
    lang=1-lang;
    doc.events['lab:language']();
    assert.equal(get('tip').textContent,task.tip[lang]);
    assert.ok(get('doc').href.includes(lang?'/ja/docs/':'/en/docs/'));
    assert.equal(get('question').textContent,task.title[lang]);
    clickChoice(ids[i]);
    if(i===0) {
      changeHash('#guide');
      assert.equal(get('cross').hidden,true);
      assert.equal(get('grid').hidden,false);
      changeHash('#cross');
      assert.equal(get('question').textContent,tasks[1].title[lang]);
    }
  }
  assert.equal(get('result').hidden,false);
  assert.equal(get('choices').children.length,0);
  assert.equal(get('rows').children[2].children[0].textContent,missing?'R3':'T3');
  assert.equal(get('counts').children.at(-1).children[1].textContent,4);
  assert.ok(get('summary').textContent);
  get('save').click();
  assert.equal(printed,++expectedPrint);
  get('prev').click();
  assert.equal(get('result').hidden,true);
  assert.equal(get('question').textContent,tasks[3].title[lang]);
  clickChoice(ids[3]);
  get('other').click();
  assert.equal(get('result').hidden,true);
}
clickChoice('dataset');
get('retry').click();
assert.equal(get('question').textContent,exercise('A')[0].title[lang]);
get('switch').click();
assert.match(get('progress').textContent,/B/);
changeHash('#unknown');
assert.equal(get('cross').hidden,true);
assert.equal(get('grid').hidden,false);
console.log('PASS cross-product cases A/B, evidence, feedback, local retests, language, history and print');
