'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { setup } = require('./measurement.test.cjs');

function page(path, consent) {
  const harness = setup(path, '', consent);
  const { d, w, location } = harness;
  const create = d.createElement;
  d.createElement = tag => Object.assign(create(tag), {
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; }
  });
  const elements = {};
  const html = readFileSync(path.slice(1), 'utf8');
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) elements[id] = d.createElement('div');
  d.getElementById = id => elements[id];
  w.location = location;
  w.LabUI = { text: (en, ja) => w.japanese ? ja : en };
  const run = script => runInNewContext(readFileSync('js/' + script + '.js', 'utf8'), {
    window: w, document: d, URL, URLSearchParams
  });
  return { ...harness, elements, run };
}

for (const consent of ['pending', 'denied', 'granted']) {
  const lab = page('/3.html', consent);
  const { elements, hits, w, run } = lab;
  const anchor = readFileSync('3.html', 'utf8').match(/<a class="([^"]+)" href="(4\.html)"/);
  const link = Object.assign(lab.d.createElement('a'), {
    href: anchor[2], getAttribute(key) { return this[key]; },
    classList: { contains: token => anchor[1].split(' ').includes(token) },
    closest: () => null
  });
  lab.d.querySelectorAll = selector => selector === 'a[href]' ? [link] : [];
  run('validation-tracking');
  assert.match(link.href, /^4\.html\?aa_nav=signalscope_p3_to_p4_cta&aa_from=3\.html&aa_to=4\.html&aa_slot=cta$/);
  run('link-tracking-lab');
  const active = consent === 'granted';
  if (active) {
    lab.start();
    lab.flush();
  }
  for (const [id, type, name] of [
    ['customLinkButton', 'o', 'lab_custom_action'],
    ['downloadLinkButton', 'd', 'lab_download_asset'],
    ['exitLinkButton', 'e', 'lab_exit_link'],
    ['scenarioForm', 'o', 'lab_form_submit']
  ]) {
    if (id === 'scenarioForm') {
      let prevented = false;
      elements.scenarioSelect.value = 'campaign-debug';
      elements.scenarioForm.submit({ preventDefault() { prevented = true; } });
      assert.ok(prevented);
    } else elements[id].click();
    const [, label, event, result] = elements['link-history'].children[0].children;
    assert.equal(label.textContent[0], type);
    assert.equal(event.textContent, name);
    assert.ok(elements['link-feedback'].textContent.includes('s.tl(true, "' + type + '", "ts:' + name + '")'));
    assert.equal(result.textContent, active ? 'SDK called' : 'Local only · measurement off');
    if (active) {
      assert.equal(hits.at(-1).type, type);
      assert.equal(hits.at(-1).name, 'ts:' + name);
    }
  }
  assert.equal(hits.length, active ? 5 : 0);
  assert.doesNotMatch(JSON.stringify([hits, w.adobeDataLayer]), /campaign-debug/);
  if (!active) assert.equal(w.adobeDataLayer.length, 0);
  elements.scenarioSelect.value = 'arbitrary-text';
  elements.scenarioForm.submit({ preventDefault() {} });
  assert.equal(elements['link-history'].children.length, 4);
  w.japanese = true;
  lab.callbacks['lab:language']();
  assert.match(elements['link-feedback'].textContent, /計測オフ|呼び出し済み/);
  for (let i = 0; i < 4; i++) elements.customLinkButton.click();
  assert.equal(elements['link-history'].children.length, 6);
  elements.clearHistory.click();
  assert.equal(elements['link-history'].children.length, 0);
}
const queued = page('/3.html', 'granted');
queued.run('validation-tracking');
queued.run('link-tracking-lab');
queued.elements.downloadLinkButton.click();
assert.match(queued.elements['link-feedback'].textContent, /Waiting for SDK/);
assert.equal(queued.hits.length, 0);
console.log('PASS link types, consent, local history and fixed form scenarios');

const lab = page('/Cookie/index.html', 'denied');
const { d, w, elements } = lab;
let reads = 0;
let cookie = 's_cc=private; malformed=%FF=private; s_cc=other; =private; ignored';
Object.defineProperty(d, 'cookie', { get() { reads++; return cookie; } });
w.localStorage = { length: 1, key: () => 'local-key' };
w.sessionStorage = { length: 1, key: () => 'session-key' };
lab.run('cookie-lab');
assert.equal(reads, 0);
assert.match(elements['snapshot-diff'].textContent, /2 added · 1 removed · 2 unchanged/);
elements['browser-mode'].click();
assert.equal(reads, 1);
assert.match(elements['snapshot-diff'].textContent, /0 added · 0 removed · 4 unchanged/);
assert.match(JSON.stringify(elements['cookie-names']), /Possible Adobe Analytics/);
assert.doesNotMatch(JSON.stringify(elements), /private|%FF|ignored/);
assert.equal(elements['local-names'].children[0].children[0].textContent, 'local-key');
assert.equal(elements['session-names'].children[0].children[0].textContent, 'session-key');
cookie = 'malformed=new-private; new-cookie=private';
lab.callbacks['ts:consent-changed']();
w.japanese = true;
lab.callbacks['lab:language']();
assert.match(elements['snapshot-diff'].textContent, /変化なし 4 件/);
w.japanese = false;
lab.callbacks['lab:language']();
assert.equal(reads, 1);
elements['refresh-names'].click();
assert.match(elements['snapshot-diff'].textContent, /1 added · 1 removed · 3 unchanged/);
elements['refresh-names'].click();
assert.match(elements['snapshot-diff'].textContent, /1 added · 1 removed · 3 unchanged/);
elements['reset-baseline'].click();
assert.equal(reads, 3);
assert.match(elements['snapshot-diff'].textContent, /0 added · 0 removed · 4 unchanged/);
Object.defineProperty(w, 'localStorage', { get() { throw Error('blocked'); } });
elements['refresh-names'].click();
assert.match(elements['snapshot-diff'].textContent, /0 removed · 3 unchanged · Incomplete comparison/);
assert.equal(elements['local-names'].children[0].textContent, 'Access unavailable');
elements['sample-mode'].click();
assert.doesNotMatch(JSON.stringify(elements), /new-cookie|local-key|private|session-key/);
assert.equal(lab.hits.length, 0);
assert.equal(w.adobeDataLayer.length, 0);
console.log('PASS examples, explicit reads, masked values, separate keys, stable baseline and blocked storage');
