'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const read = file => readFileSync(file, 'utf8');
const home = read('index.html');
const notebook = read('insights.html');
const map = read('sitemap_with_titles.html');
const xml = read('sitemap.xml');
assert.equal((home.match(/<article data-category=/g) || []).length, 6);
assert.equal((home.match(/data-group="models"/g) || []).length, 4);
assert.equal((home.match(/data-group="implementation"/g) || []).length, 8);
assert.match(home, /href="\/insights.html"/);
assert.match(home, /id="analyze-trace"[^>]+href="\/lab\/analyzer.html"/);
assert.doesNotMatch(home + notebook, /href="https?:\/\/(?:www\.)?github\.com/i);

const projects = ['challenges', 'analyzer'];
for (const id of [...projects, 'compare', 'xdm', 'identity', 'segments']) {
  const route = '/lab/' + id + '.html';
  const page = read(route.slice(1));
  const link = 'href="' + route + '"';
  assert.ok(home.includes(link) && map.includes(link), route);
  assert.equal(xml.includes('https://www.tsakurai.com' + route), projects.includes(id));
  assert.equal(page.includes('data-lab-header="projects"'), projects.includes(id));
  assert.doesNotMatch(page, /href="https?:\/\/(?:www\.)?github\.com/i);
  const scripts = [...page.matchAll(/<script\b[^>]*src="([^"?]+)/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['/js/lab-shell.js', ...(id === 'analyzer' ? ['/js/trace-model.js'] : []), '/js/' + id + '.js']);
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
console.log('PASS portfolio links, six local tools, private inputs, ten field notes, filters and deep links');
