'use strict';
const assert = require('node:assert/strict');
const {readFileSync: read} = require('node:fs');
const vm = require('node:vm');
const index = read('index.html','utf8');
const targets = [...index.matchAll(/data-lab="(.*?)" href="(.*?)"/g)].map(m=>m[2]);
assert.deepEqual(targets, ['/lab/reconcile.html', '/lab/har-diff.html', '/lab/evaluator.html', '/lab/tags.html', '/lab/migration.html', '/lab/data-view.html',
  '/lab/flow.html','/lab/evar.html','/lab/classification.html','/lab/attribution.html',
  '/lab/profile.html','/lab/compare.html','/lab/xdm.html','/lab/identity.html','/lab/segments.html',
  '/lab/web-sdk.html','/5.html#catalog','/lab/target/','/pdf_embed/index.html',
  '/customlink/custom_scroll.html','/3.html','/Cookie/index.html','/5.html#commerce']);
for (const target of targets) {
  const [path,anchor] = target.slice(1).split('#');
  const page = read(path.endsWith('/') ? path + 'index.html' : path, 'utf8');
  if (anchor) assert.ok(page.includes('id="' + anchor + '"'), target);
  assert.ok(read('sitemap_with_titles.html','utf8').includes('href="' + target + '"'));
}
assert.doesNotMatch(read('sitemap_with_titles.html','utf8'), /href="\/(docs|login|misc)\//);
for (const path of ['docs/index.html','misc/1.html','misc/2.html','misc/3.html','login/index.html','login/home.html']) {
  assert.match(read(path,'utf8'), /name="robots" content="noindex/);
}
assert.equal((index.match(/data-open="/g)||[]).length, 4);
const nodes = {};
class Element {
  children = [];
  listeners = {};
  value = '';
  addEventListener(type,fn) {this.listeners[type]=fn;}
  fire(type) {return this.listeners[type]();}
  append(...children) {this.children.push(...children);}
  appendChild(child) {this.append(child);}
  replaceChildren() {this.children=[];}
  focus() {this.focused=true;}
}
for (const [,id] of index.matchAll(/\sid="(feed-[^"]+)"/g)) nodes[id]=new Element();
const $ = id => nodes['feed-'+id];
const document = Object.assign(new Element(),{
  documentElement:{lang:'en'}, getElementById:id=>nodes[id],
  createTextNode:text=>text, createElement:()=>new Element()
});
const sandbox = Object.assign(new Element(),{document,TextDecoder,TextEncoder});
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['js/feed-validator.js','js/feed-ui.js']) {
  vm.runInContext(read(file,'utf8'),sandbox,{filename:file});
}
const upload = (size,arrayBuffer) => {
  $('file').files=[{size,arrayBuffer}];
  return $('file').fire('change');
};
(async () => {
  assert.equal($('status').textContent,'No issues found');
  $('broken').fire('click');
  assert.match($('status').textContent,/3 errors/);
  assert.equal($('issues').children.length,4);
  document.documentElement.lang='ja';
  document.fire('portfolio:language');
  assert.match($('status').textContent,/警告 1件/);
  $('clear').fire('click');
  assert.equal($('csv').value,'');
  assert.equal($('issues').children.length,0);
  $('csv').value='あ'.repeat(700000);
  $('csv').fire('input');
  $('run').fire('click');
  assert.match($('status').textContent,/2 MiB/);
  await upload(2100000,()=>assert.fail('Oversized file must not be read'));
  assert.match($('status').textContent,/2 MiB/);
  await upload(1,async()=>new Uint8Array([255]));
  assert.match($('status').textContent,/UTF-8/);
  const bytes = new TextEncoder().encode(sandbox.FeedValidator.sample);
  let resolve;
  const pending=upload(bytes.length,()=>new Promise(fn=>{resolve=fn;}));
  $('broken').fire('click');
  resolve(bytes);
  await pending;
  assert.equal($('csv').value,sandbox.FeedValidator.brokenSample);
  await upload(bytes.length,async()=>bytes);
  assert.equal($('csv').value,sandbox.FeedValidator.sample);
  $('csv').value='customer-example';
  $('csv').fire('input');
  $('validator').fire('close');
  assert.equal($('csv').value,sandbox.FeedValidator.sample);
  console.log('PASS portfolio navigation, local CSV input, limits, decoding, language, stale reads and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
