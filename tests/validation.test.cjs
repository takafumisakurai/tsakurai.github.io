'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');

const script = readFileSync('js/validation-tracking.js', 'utf8');
const read = number => readFileSync(number + '.html', 'utf8');
const pages = [1, 2, 3, 4].map(read);
for (const html of pages) {
  assert.match(html, /<header data-lab-header>/);
  assert.match(html, /<script defer src="\/js\/lab-shell\.js"/);
  assert.match(html, /href="\/css\/lab-shell\.css"/);
  assert.equal((html.match(/src="\/js\/measurement\.js\?v=/g) || []).length, 1);
}
assert.match(pages[0], /<button[^>]+id="logoButton"[^>]*>\s*<img[^>]+id="dogecoinLogo"/);
assert.match(pages[1], /<button[^>]+aria-labelledby="imageAction"[^>]*>\s*<img[^>]+id="bitcoin-img"/);
assert.match(pages[2], /href="4\.html" data-ja="ページ遷移を試す →"/);

function openPage(number, search = '') {
  const html = pages[number - 1];
  const pathname = '/' + number + '.html';
  const calls = [], timers = [], handlers = {};
  const nav = html.match(/<nav class="test-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  const links = Array.from(html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>/g), ([tag, href]) => ({
    href: href.replaceAll('&amp;', '&'),
    dataset: {},
    getAttribute(key) { return this[key]; },
    setAttribute(key, value) { this[key] = value; },
    classList: {contains(name) { return tag.match(/class="([^"]+)"/)?.[1].split(' ').includes(name); }},
    closest(selector) { return selector === '.test-nav' ? nav.includes(tag) : this; }
  }));
  const log = {
    children: [],
    prepend(item) { this.children.unshift(item); },
    get lastElementChild() { return {remove: () => this.children.pop()}; }
  };
  const status = {classList: {toggle() {}}};
  const document = {
    documentElement: {lang: 'en'},
    getElementById(id) { return {'tracking-log':log, 'tracking-status':status}[id]; },
    createElement() { return {children: [], append(...nodes) { this.children.push(...nodes); }}; },
    querySelectorAll(selector) { return selector === 'a[href]' ? links : []; },
    addEventListener(name, cb) { handlers[name] = cb; }
  };
  const window = {
    location: {pathname, search, href: 'https://www.tsakurai.com' + pathname + search},
    setTimeout(fn) { timers.push(fn); },
    tsMeasurement: {track(...args) { calls.push(args); return 'consent-blocked'; }}
  };
  vm.runInNewContext(script, {document, window, URL, URLSearchParams});
  while (timers.length) timers.shift()();
  return {links, calls, status, log, document, handlers};
}

for (const n of [1, 2, 4]) {
  const demo = openPage(n);
  const slots = demo.links.map(a => a.dataset.aaSlot);
  for (const slot of ['brand', 'self_nav', 'nav', n === 4 ? 'cta' : 'next']) assert.ok(slots.includes(slot));
  for (const link of demo.links.filter(a => a.dataset.aaTo === '5.html')) {
    const url = new URL(link.href, 'https://www.tsakurai.com');
    assert.equal(url.hash, '#catalog');
    assert.equal(url.searchParams.get('aa_nav'), 'signalscope_p' + n + '_to_p5_' + link.dataset.aaSlot);
    if (n === 4) assert.equal(url.searchParams.get('codex'), '6f6c85b');
  }
}
const source = openPage(3);
const jump = source.links.find(link => link.dataset.aaTo === '4.html' && link.dataset.aaSlot === 'cta');
assert.ok(source.links.some(a => a.dataset.aaTransition === 'signalscope_p3_to_p4_nav'));
source.handlers.click({target:jump});
assert.equal(source.calls[0][0], 'page_transition_click');
assert.equal(source.calls[0][2].fixture.vars.eVar120, 'signalscope_p3_to_p4_cta');
const next = openPage(4, new URL(jump.href, 'https://www.tsakurai.com').search);
assert.equal(next.calls.length, 1);
assert.equal(next.calls[0][0], 'page_transition_arrival');
assert.equal(next.calls[0][2].fixture.vars.eVar120, 'signalscope_p3_to_p4_cta');
assert.match(next.status.textContent, /Local only/);
next.document.documentElement.lang = 'ja';
next.handlers['lab:language']();
assert.match(next.status.textContent, /計測オフ/);
assert.equal(next.calls.length, 1, 'Changing language must not replay events.');
const cta = next.links.find(a => a.dataset.aaSlot === 'cta');
for (let i = 0; i < 7; i++) next.handlers.click({target:cta});
assert.equal(next.log.children.length, 6);
assert.equal(next.calls.at(-1)[2].fixture.vars.eVar120, 'signalscope_p4_to_p5_cta');
console.log('PASS Analytics test navigation, preserved catalog parameters, local log and language switching');
