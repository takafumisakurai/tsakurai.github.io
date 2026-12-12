'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');

const html = readFileSync('lab/challenges.html','utf8');
const code = readFileSync('js/challenges.js','utf8');
assert.deepEqual(Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]),
  ['/js/lab-shell.js','/js/challenges.js?v=2', '/js/discovery.js']);
assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|sendBeacon|cookie|localStorage|sessionStorage|innerHTML|tsMeasurement)\b/);
// Local-only interaction. Canonical/social links and schema identifiers are inert metadata.
assert.doesNotMatch(html.replace(/<!-- public catalog -->[\s\S]*?<!-- end catalog -->/,' '),/https?:|github\.com|measurement\.js/);

class Node {
  children=[]; events={}; style={}; dataset={}; attributes={};
  textContent=''; checked=false; disabled=false; hidden=false;
  addEventListener(type,fn){this.events[type]=fn;}
  emit(type,event){this.events[type](event);}
  setAttribute(key,value){this.attributes[key]=value;}
  removeAttribute(key){delete this.attributes[key];}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  focus(){this.focused=true;}
  scrollIntoView(){}
}
function setup(hash='') {
  const nodes = new Map();
  for (const [tag,id] of html.matchAll(/<[^>]*\sid="([^"]+)"[^>]*>/g)) {
    assert(!nodes.has(id),id);
    nodes.set(id,Object.assign(new Node(),{id,hidden:tag.includes(' hidden'),disabled:tag.includes(' disabled')}));
  }
  let ja=false;
  const window=Object.assign(new Node(),{LabUI:{text:(en,jp)=>ja?jp:en}});
  const document=Object.assign(new Node(),{getElementById:id=>nodes.get(id),createElement:()=>new Node()});
  const location={hash};
  vm.runInNewContext(code,{window,document,location});
  const el = key=>nodes.get('case-'+key);
  function click(key){assert(!el(key).disabled&&!el(key).hidden,key);el(key).emit('click');}
  return {
    el,click,location,
    go(hash){location.hash=hash;window.emit('hashchange');},
    language(value){ja=value;document.emit('lab:language');},
    choose(key){assert(!el(key).disabled);el(key).checked=true;el(key).emit('change');click('check');}
  };
}

const {el,click,go,language,choose,location}=setup();
assert.equal(el('title').textContent,'Missing Purchase');
assert.equal(el('check').disabled,true);
assert.deepEqual(el('comparison').children.map(row=>row.children[1].textContent),['100','83']);
assert.deepEqual(el('tabs').children.map(t=>t.textContent),['Network','Data Layer','Adobe Tags','Consent','Analytics']);
el('tabs').children[0].emit('keydown',{key:'ArrowLeft',preventDefault(){}});
assert.equal(el('panels').children[4].hidden,false);
assert.equal(el('tabs').children[4].tabIndex,0);
el('tabs').children[4].emit('keydown',{key:'Home',preventDefault(){}});
assert.equal(el('panels').children[0].hidden,false);
assert.match(el('viewed').textContent,/2 \/ 5/);
click('help');assert(!el('hint').hidden);
click('help');assert(el('hint').hidden);
const solutions = ['b','c','a','b','c'];
const titles=['Missing Purchase','Double Add','Lost Campaign','Quiet Checkout','Midnight Split'];
solutions.forEach((correct,i)=>{
  const direct=setup('#case-'+(i+1));
  assert.equal(direct.el('title').textContent,titles[i]);
  assert.equal(el('title').textContent,titles[i]);
  assert.equal(el(i+1).attributes['aria-current'],'step');
  for (const [j,tab] of el('tabs').children.entries()) {
    tab.emit('click');
    const panel=el('panels').children[j];
    assert(!panel.hidden && panel.children[0].children.length===3);
    assert(panel.children[1].textContent.length>20);
    assert.equal(el('panels').children.filter(x=>!x.hidden).length,1);
  }
  for (const key of ['a','b','c'].filter(choice=>choice!==correct)){
    choose(key);
    assert.equal(el('feedback').dataset.correct,'false');
    assert(el('next').hidden && el('resolution').hidden);
    assert.equal(el('progress').value,i);
    assert(el('reason').textContent.length>30);
    click('retry');assert(el('check').disabled && el('feedback').hidden);
  }
  choose(correct);
  assert.equal(el('progress').value,i+1);
  assert.equal(el('feedback').dataset.correct,'true');
  assert.equal(el('analyzer').hidden,i!==0);
  assert.equal(el('practice').hidden,i>1);
  if (i < 2) assert.equal(el('practice').href, '/lab/case-study.html#'+(i ? 'duplicate':'purchase'));
  assert.equal(el('steps').children.length,3);
  language(true);
  assert.match(el('verdict').textContent,/正解/);
  assert.match(el('reason').textContent,/[ぁ-ん]/);
  assert(el(correct).checked && el(correct).disabled);
  assert.equal(el('tabs').children[4].tabIndex,0);
  language(false);
  if(i<4){click('next');assert.equal(location.hash,'#case-'+(i+2));}
});
assert(el('next').hidden);
assert.match(el('verdict').textContent,/All five/);
go('#case-3');assert(el('a').checked && !el('feedback').hidden);
click('retry');assert.equal(el('progress').value,4);
go('#case-5');click('next');assert.equal(location.hash,'#case-3');
click('reset');click('cancel');assert.equal(el('progress').value,4);
click('reset');click('clear');assert.equal(el('progress').value,0);
assert(el('feedback').hidden && el('check').disabled);
assert.equal(location.hash,'#case-1');
go('#case-2');go('#case-999');assert.equal(el('title').textContent,titles[0]);
console.log('PASS five debugging cases, 25 evidence views, 15 diagnoses, keyboard tabs, language, deep links, hints and reset');
