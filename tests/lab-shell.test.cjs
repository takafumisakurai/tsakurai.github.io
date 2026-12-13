'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync('js/lab-shell.js', 'utf8');
const pages = ['3.html','5.html','Cookie/index.html','customlink/custom_scroll.html','docs/index.html',
  'lab/web-sdk.html','pdf_embed/index.html','pdf_embed/1.html','sitemap_with_titles.html'];
for (const path of pages) {
  const html = fs.readFileSync(path,'utf8');
  for (const part of ['data-lab-header', 'class="lab-main"', '/css/lab-shell.css', '/js/lab-shell.js']) {
    assert.equal(html.split(part).length, 2, path+' '+part);
  }
  assert.match(html, /<script defer src="\/js\/lab-shell.js"/);
}

// Exercise translations after an asynchronous diagnostic update and when
// browsing with local storage disabled. Keep the original consent buttons.
function exercise(blocked, reader = null) {
  const observers = new Map();
  class Observer {
    constructor(fn) {this.fn=fn;}
    observe(el) {this.el=el;observers.set(el,this.fn);}
    disconnect() {observers.delete(this.el);}
  }
  class Element {
    textContent='';style={};dataset={};events={};
    addEventListener(type,fn) {(this.events[type] ||= []).push(fn);}
    dispatchEvent(event) {for (const fn of this.events[event.type]||[]) fn(event);}
    fire(type) {this.dispatchEvent({type});}
    setAttribute(key,value) {this[key]=value;}
  }
  const doc = new Element(), root = new Element(), main = new Element(), header = new Element();
  const lang = new Element(), theme = new Element(), button = new Element(), consent = new Element();
  const sdk = Object.assign(new Element(),{id:'status',textContent:'計測を停止しました'});
  const content = Object.assign(new Element(), {textContent:'Example',dataset:{ja:'例'}});
  const row = Object.assign(new Element(),{textContent:'未選択'});
  const settings = new Map([['portfolio.language','ja'],['portfolio.theme','dark']]);
  const localStorage={
    getItem(key){if(blocked)throw Error('blocked');return settings.get(key);},
    setItem(key,value){if(blocked)throw Error('blocked');settings.set(key,value);}
  };
  const body=new Element();
  body.appendChild=el=>{body.footer=el;};
  theme.querySelector=()=>new Element();
  header.querySelector=q=>q==='#lab-theme'?theme:lang;
  button.textContent='Allow measurement';
  consent.children=[new Element(),button];
  let diagnostic;
  Object.assign(doc,{
    body,documentElement:root,readyState:'interactive',
    querySelector:q=>({'[data-lab-header]':header,'.lab-main':main,'#live-measurement #status':sdk})[q],
    querySelectorAll:q=>q==='[data-ja]'?[content]:[],
    getElementById:id=>id==='measurement-consent'?consent:diagnostic,
    createElement:()=>new Element()
  });
  const ctx={document:doc,window:{},MutationObserver:Observer,localStorage,CustomEvent:class{constructor(type){this.type=type;}}};
  let assigned, replaced;
  if (reader) {
    root.lang = reader.lang;
    root.dataset.reader = reader.peer;
    const url = new URL(reader.path,'https://www.tsakurai.com');
    ctx.URL = URL;
    ctx.URLSearchParams = URLSearchParams;
    ctx.location = {href:url.href, search:url.search, hash:url.hash,
      assign:target=>{ assigned=target; }, replace:target=>{ replaced=target; }};
  }
  vm.runInNewContext(source,ctx);
  if (reader?.redirect) {
    assert.equal(replaced,reader.redirect);
    return;
  }
  doc.fire('DOMContentLoaded');
  if (reader) {
    assert.equal(replaced,undefined);
    assert.equal(root.lang,reader.lang);
    lang.fire('click');
    assert.equal(assigned,reader.peer+ctx.location.hash);
    return;
  }
  assert.equal(root.lang,blocked?'en':'ja');
  assert.equal(root.dataset.theme,blocked?'light':'dark');
  if(!blocked)lang.fire('click');
  assert.equal(content.textContent,'Example');
  assert.equal(sdk.textContent,'Measurement stopped.');
  diagnostic=Object.assign(new Element(),{querySelectorAll:()=>[row]});
  observers.get(main)();
  assert.equal(row.textContent,'Pending');
  row.textContent='拒否';
  observers.get(diagnostic)();
  assert.equal(row.textContent,'Declined');
  lang.fire('click');
  assert.equal(row.textContent,'拒否');
  assert.equal(sdk.textContent,'計測を停止しました');
  assert.equal(content.textContent,'例');
  assert.equal(consent.children[1],button);
  assert.equal(button.textContent,'計測を許可');
  assert.equal(ctx.window.LabUI.text('En','Ja'),'Ja');
  assert.match(body.footer.innerHTML,/privacy\.html/);
  theme.fire('click');
  assert.equal(root.dataset.theme,blocked?'dark':'light');
}
exercise(false);
exercise(true);
exercise(false,{lang:'en',peer:'/ja/insights.html',path:'/insights.html#people'});
exercise(true,{lang:'ja',peer:'/insights.html',path:'/ja/insights.html?lang=ja#people'});
exercise(false,{lang:'en',peer:'/ja/insights.html',path:'/insights.html?lang=ja#people',redirect:'/ja/insights.html#people'});
exercise(true,{lang:'ja',peer:'/insights.html',path:'/ja/insights.html?lang=en&tour=1#people',redirect:'/insights.html?tour=1#people'});
console.log('PASS lab header, theme, language, consent labels and delayed diagnostics with or without storage');

require('./lab-monitor.test.cjs');
