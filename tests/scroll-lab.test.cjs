const {measurement} = require('./adapter-sources.cjs');
'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {setup} = require('./measurement.test.cjs');

const html = readFileSync('customlink/custom_scroll.html', 'utf8');
const script = readFileSync('customlink/scroll-tracker.js', 'utf8');
const sections = [...html.matchAll(/data-section="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(sections, ['contents_1', 'contents_2', 'contents_3', 'contents_4', 'contents_5']);
assert.ok(html.includes(`    <!-- Adobe Launch -->
    <script src="${measurement}"></script>
    <!-- End Adobe Launch -->`));
assert.doesNotMatch(html, /data-depth=|event120|custom_scroll_contents|(?:href|src)="https?:/);
assert.equal((html.match(/class="first-view"/g) || []).length, 5);
assert.equal((html.match(/class="sdk-result"/g) || []).length, 5);

function lab(consent, start = false) {
    const app = setup('/customlink/custom_scroll.html', '', consent);
    const {w, d, callbacks} = app;
    app.ready();
    if (start) {
        app.start();
        app.flush();
    }
    const elements = {};
    function node() {
        const children = {};
        return {style: {}, dataset: {}, querySelector(selector) {return children[selector] ||= node();}};
    }
    const cards = sections.map(section => ({
        ...node(), dataset: {section}, top: 2000, height: 500,
        getBoundingClientRect() {return {top: this.top, bottom: this.top + this.height, height: this.height};}
    }));
    const steps = sections.map(node);
    d.querySelectorAll = selector => ({'.steps a': steps, '.scroll-trigger': cards})[selector];
    d.getElementById = id => elements[id] ||= node();
    w.innerHeight = 1000;
    d.documentElement.scrollHeight = 5000;
    vm.runInNewContext(script, {window: w, document: d});
    callbacks.DOMContentLoaded();
    function scroll(position, index, top = 400) {
        w.scrollY = position;
        cards.forEach((card, i) => {card.top = i === index ? top : 2000;});
        callbacks.scroll();
    }
    return {...app, elements, steps, cards, scroll};
}

for (const consent of ['pending', 'denied']) {
    const a = lab(consent);
    a.scroll(660, 0, 611); // Only 209px inside the top 82% of the viewport.
    assert.equal(a.elements['reached-count'].textContent, undefined);
    a.scroll(666, 0, 610); // Exactly 42% of the 500px card.
    assert.equal(a.elements['depth-value'].textContent, '17');
    assert.equal(a.elements['scroll-progress'].style.width, '17%');
    assert.equal(a.cards[0].querySelector('.local-depth').textContent, '17%');
    assert.equal(a.steps[0].querySelector('.first-view').textContent, '17%');
    assert.equal(a.cards[0].querySelector('.sdk-result').textContent, 'Local only');
    assert.equal(a.elements['reached-count'].textContent, '1 / 5');
    a.w.LabUI = {text: (en, ja) => ja};
    a.callbacks['lab:language']();
    assert.equal(a.cards[0].querySelector('.sdk-result').textContent, '画面表示のみ');
    assert.equal(a.w.adobeDataLayer.length, 0);
    assert.equal(a.hits.length, 0);
}
console.log('PASS local views, translation, exact threshold, silent Analytics without consent');

{
    const a = lab('granted', true);
    a.d.visibilityState = 'hidden';
    a.scroll(555, 0);
    assert.equal(a.hits.length, 1);
    a.d.visibilityState = 'visible';
    a.callbacks.visibilitychange();
    a.cards[1].height = 1250;
    a.scroll(1000, 1, 401); // A tall card needs 420px of the viewport.
    assert.equal(a.hits.length, 2);
    a.scroll(1100, 1, 400);
    a.scroll(1999, 2);
    a.scroll(2930, 3);
    a.scroll(3478, 4);
    a.scroll(3800, 4);
    a.scroll(1200, 1);
    a.callbacks.resize();
    const links = a.hits.slice(1);
    assert.equal(links.length, 5);
    assert.deepEqual(links.map(hit => hit.eVar153), sections);
    assert.deepEqual(links.map(hit => hit.eVar156), ['14', '28', '50', '73', '87']);
    for (const hit of links) {
        assert.equal(hit.type, 'o');
        assert.equal(hit.name, 'ts:lab_scroll_checkpoint');
        assert.equal(hit.events, 'event160');
        assert.equal(hit.eVar152, 'lab_scroll_checkpoint');
        assert.equal(hit.account, 'egeo1xxtsakurailab');
    }
    assert.equal(a.elements['reached-count'].textContent, '5 / 5');
    assert.equal(a.cards[4].querySelector('.sdk-result').textContent, 'SDK called · eVar156 = 87');
}
console.log('PASS five unique custom links with observed depth and correct Adobe mapping');

{
    const a = lab('pending');
    a.scroll(240, 0);
    a.scroll(1200, 1);
    a.w.scrollY = 1280;
    a.w.tsMeasurement.setConsent('granted');
    a.callbacks['ts:consent-changed']();
    assert.equal(a.cards[1].querySelector('.local-depth').textContent, '30%');
    assert.equal(a.cards[1].querySelector('.sdk-result').textContent, 'Queued · eVar156 = 32');
    a.start();
    a.flush();
    assert.deepEqual(a.hits.slice(1).map(hit => [hit.eVar153, hit.eVar156]), [['contents_2', '32']]);
    a.scroll(500, 0);
    assert.equal(a.hits.at(-1).eVar156, '13');
    a.w.tsMeasurement.setConsent('denied');
    a.scroll(2345, 2);
    assert.equal(a.hits.length, 3);
    assert.equal(a.cards[2].querySelector('.sdk-result').textContent, 'Local only');
}
console.log('PASS later consent uses live depth only, no replay, withdrawal stops tracking');

{
    const a = lab('denied');
    delete a.w.tsMeasurement;
    a.scroll(-25, 0);
    assert.equal(a.cards[0].querySelector('.local-depth').textContent, '0%');
    a.scroll(5555, 1);
    assert.equal(a.elements['depth-value'].textContent, '100');
    a.d.documentElement.scrollHeight = a.w.innerHeight;
    a.callbacks.resize();
    assert.equal(a.elements['depth-value'].textContent, '0');
}
console.log('PASS demo without bootstrap, overscroll clamping, non-scrollable document');
