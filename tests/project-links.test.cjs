'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = path => fs.readFileSync(path, 'utf8');
const home = read('index.html');
const map = read('sitemap_with_titles.html');
const locations = {
  'trace-classifier': 'classifier',
  'event-inspector': 'inspector',
  'signal-studio': 'studio',
  'target-feed-validator': 'feed-validator'
};
assert.match(read('lab/target/recommendations.html'), /href="\/#target-feed-validator"/);
for (const [key, dialog] of Object.entries(locations)) {
  assert.ok(map.includes('href="/#' + key + '"'));
  assert.ok(home.includes('data-open="' + dialog + '" id="' + key + '"'));
  assert.ok(home.includes('aria-controls="' + dialog + '"'));
  assert.ok(home.includes('<dialog id="' + dialog + '"'));
}

// Run the actual home handlers with only the DOM operations used by site.js.
function element(attrs = {}) {
  const listeners = {};
  return Object.assign({
    dataset:{}, addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) { for (const fn of listeners[type] || []) fn({target:this}); },
    click() { this.fire('click'); },
    focus() { this.focused = true; },
    setAttribute(name, value) { this[name] = value; },
    closest() { return this.article; },
    replaceChildren() {}, add() {}, querySelector() { return element(); },
    showModal() { assert.ok(!this.open); this.open=true; },
    close() { this.open=false; this.fire('close'); }
  }, attrs);
}
const items = Object.fromEntries([...home.matchAll(/\sid="([^"]+)"/g)].map(([,id]) => [id,element({id})]));
const buttons = Object.entries(locations).map(([id,open]) =>
  Object.assign(items[id], {dataset:{open}, article:element()}));
const dialogs = Object.values(locations).map(k => items[k]);
const groups = {'[data-open]':buttons, dialog:dialogs, '[data-filter]':[element({dataset:{filter:'all'}})],
  '[data-category]':buttons.map(b => b.article)};
const document = element({
  documentElement:element(), readyState:'interactive', dispatchEvent(){},
  getElementById:id => items[id], querySelector:() => element(), querySelectorAll:q => groups[q] || []
});
const hits = [];
const window = element({tsMeasurement:{track:(event,payload) => hits.push([event,payload.destination])}});
const location = {hash:'#trace-classifier'};
const history = {replaceState(state,title,hash){location.hash=hash;}};
vm.runInNewContext(read('js/site.js'), {
  window,document,location,history,setInterval(){},Option:class{},CustomEvent:class{},
  Signals:{forms:[{name:'Example'}],draw(){},covers(){}},
  TraceModel:{predict:()=>({label:'normal'})}
});
document.fire('DOMContentLoaded');
assert.ok(items.classifier.open);
for (const button of buttons) {
  button.article.hidden = true;
  location.hash='#'+button.id;
  window.fire('hashchange');
  const dialog = items[button.dataset.open];
  assert.ok(button.focused && dialog.open);
  assert.equal(dialogs.filter(d=>d.open).length,1);
  dialog.close();
  assert.equal(location.hash,'#projects');
}
assert.equal(hits.length,0,'Opening a deep link should not fabricate a project click');
buttons[0].click();
assert.deepEqual(hits,[['navigation_click','classifier']]);
location.hash='#about';
window.fire('hashchange');
assert.ok(dialogs.every(d=>!d.open));
assert.equal(location.hash,'#about');
console.log('PASS four home dialog links, focus, close, history and fixed navigation labels');
