'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const read = file => readFileSync(file, 'utf8');
const resourceScripts = id => ['case-study', 'challenges', 'analyzer'].includes(id) ? [] : ['/js/resource-links.js'];
const scriptsFor = id => {
  const shared = {
    'case-study':['order-sample'],
    assistant:['assistant-cases'],
    har:['har-qa'],
    analyzer:['trace-model','order-sample','reconcile-model'],
    identity:['identity-journey'],
    profile:['identity-journey'],
    xdm:['receipt-sample']
  };
  return ['/js/lab-shell.js', ...(shared[id] || []).map(file=>'/js/'+file+'.js'), '/js/'+id+'.js',
    ...(id==='har' ? ['/js/order-sample.js','/js/har-diff.js'] : []), ...resourceScripts(id), '/js/discovery.js',
    ...(['evar','attribution','classification','profile','compare','segments'].includes(id)?['/js/lab-share.js','/js/lab-export.js']:[])];
};
const home = read('index.html');
const notebook = read('insights.html');
const map = read('sitemap_with_titles.html');
const xml = read('sitemap.xml');
assert.equal((home.match(/<article data-category=/g) || []).length, 9);
assert.equal((home.match(/data-group="practice"/g) || []).length, 6);
assert.equal((home.match(/data-group="models"/g) || []).length, 9);
assert.equal((home.match(/data-group="implementation"/g) || []).length, 8);
assert.match(home, /href="\/insights.html"/);
assert.match(home, /id="analyze-trace"[^>]+href="\/lab\/analyzer.html"/);
assert.doesNotMatch(home + notebook, /href="https?:\/\/(?:www\.)?github\.com/i);

assert.deepEqual([...home.matchAll(/class="project" data-project="([^"]+)" href="([^"]+)"/g)].map(m=>m.slice(1)),
  ['incident','har','assistant','challenges','analyzer'].map(id=>[id,'/lab/'+id+'.html']));
for (const [group, label, total] of [['all','All',23],['practice','Practice',6],['models','Data',9],['implementation','Implementation',8]]) {
  assert.match(home, new RegExp('data-scope="' + group + '"[^>]+ ' + total + '">'+ label + ' ' + total + '</button>'));
}
for (const id of ['case-study','har','assistant','flow','evar','classification','attribution','profile']) {
  const route = '/lab/' + id + '.html';
  const link = 'href="' + route + '"';
  assert.ok(home.includes(link) && map.includes(link), route);
  assert.ok(read('llms.txt').includes('https://www.tsakurai.com' + route));
  const markup = read(route.slice(1));
  assert.match(markup, /class="lab-main"/);
  assert.match(markup, /href="\/privacy\.html"/);
  assert.doesNotMatch(markup, /github\.com|measurement\.js|https?:\/\/assets\.adobedtm\.com/i);
  assert.equal(markup.includes('data-lab-header="projects"'), ['case-study','har','assistant'].includes(id));
  const sources = [...markup.matchAll(/<script\b[^>]*src="([^"?]+)/g)].map(m=>m[1]);
  assert.deepEqual(sources, scriptsFor(id));
  assert.doesNotMatch(read('js/' + id + '.js'), /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon\s*\(|tsMeasurement|localStorage|sessionStorage)/);
  assert.equal(xml.includes('<loc>https://www.tsakurai.com' + route + '</loc>'), true);
}

const projects = ['challenges', 'analyzer'];
for (const id of [...projects, 'compare', 'xdm', 'identity', 'segments']) {
  const route = '/lab/' + id + '.html';
  const page = read(route.slice(1));
  const link = 'href="' + route + '"';
  assert.ok(home.includes(link) && map.includes(link), route);
  assert.equal(xml.includes('<loc>https://www.tsakurai.com' + route + '</loc>'), id !== 'xdm');
  assert.equal(page.includes('data-lab-header="projects"'), projects.includes(id));
  assert.doesNotMatch(page, /href="https?:\/\/(?:www\.)?github\.com/i);
  const scripts = [...page.matchAll(/<script\b[^>]*src="([^"?]+)/g)].map(m => m[1]);
  assert.deepEqual(scripts, scriptsFor(id));
  for (const script of scripts) {
    assert.doesNotMatch(read(script.slice(1)), /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon\s*\()/);
  }
  const note = page.match(/href="\/insights\.html#([\w-]+)"/)[1];
  const body = notebook.split('id="' + note + '"')[1]?.split('</details>')[0];
  assert.ok(body?.includes('href="' + route), route + ' should have a field note with a return link');
}

function element(data = {}) {
  return Object.assign({
    addEventListener(type, handler) { this[type] = handler; },
    setAttribute(name, value) { this[name] = value; },
    scrollIntoView() { this.scrolled = true; }
  }, data);
}
const filters = [...notebook.matchAll(/<button data-topic="(\w+)"/g)].map(([, topic]) => element({ dataset: { topic } }));
const notes = [...notebook.matchAll(/<details class="note" data-section="(\w+)" id="([\w-]+)"/g)]
  .map(([, section, id]) => element({ id, dataset: { section } }));
assert.equal(notes.length, 10);
assert.equal(new Set(notes.map(note => note.id)).size, 10);
assert.equal((notebook.match(/class="note-try"/g) || []).length, 10);
assert.deepEqual(filters.map(f => f.dataset.topic), ['all', 'diagnosis', 'data', 'implementation']);
const topics = element();
const document = element({
  querySelectorAll: selector => ({ '[data-topic]': filters, '.note': notes })[selector],
  getElementById: id => id === 'topics' ? topics : null
});
const location = { pathname: '/insights.html', search: '', hash: '#tablet' };
const history = { replaceState(_, __, next) { assert.equal(next, '/insights.html'); location.hash = ''; } };
const window = element({ LabUI: { text: (en, ja) => ja } });
vm.runInNewContext(read('js/insights.js'), { document, location, history, window });
document.DOMContentLoaded();
assert.equal(notes.find(note => note.open).id, 'tablet');
document['lab:language']();
assert.equal(topics['aria-label'], 'テーマ');
for (const [i, count] of [[1,3], [2,3], [3,4], [0,10]]) {
  filters[i].click();
  assert.equal(location.hash, '');
  assert.equal(notes.filter(note => !note.hidden).length, count);
  assert.equal(notes.filter(note => !note.hidden && note.open).length, 1);
  assert.deepEqual(filters.filter(f => f['aria-pressed'] === 'true'), [filters[i]]);
}
for (const target of notes) {
  filters[1].click();
  location.hash = '#' + target.id;
  window.hashchange();
  assert.deepEqual(notes.filter(note => note.open), [target]);
  assert.ok(!target.hidden && target.scrolled);
}
console.log('PASS nine projects, twenty-three labs, six linked exercises, private inputs, ten field notes, filters and deep links');
