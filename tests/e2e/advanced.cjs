'use strict';
// Run with tests/e2e/run.cjs in the site's isolated fixture context.
const assert = require('node:assert/strict');
const markers = {
  incident:'.ic-case', experiment:'[data-audit]', history:'[data-kpis]', identity:'#id-totals',
  processing:'[data-metrics]', causal:'[data-estimate]', diagnosis:'[data-all]',
  journey:'#jr-summary', benchmark:'[data-case]', optimizer:'[data-stats]'
};

// Catch horizontal page overflow but allow individual scrollable data tables.
async function layout(page) {
  const result=await page.evaluate(async()=>{
    await document.fonts.ready;
    const doc=document.documentElement;
    return {overflow:doc.scrollWidth-doc.clientWidth,content:document.querySelector('#workspace').innerText};
  });
  assert.ok(result.overflow <= 1, page.url()+' overflows by '+result.overflow+'px');
  assert.ok(result.content.trim().length>40,page.url()+' empty workspace');
  assert.doesNotMatch(result.content,/\b(?:undefined|NaN)\b/,page.url());
}

module.exports = async function advanced(page, origin) {
    const viewport = page.viewportSize();
    const lang = viewport.width < 700 ? 'ja' : 'en';
    const start = origin + '/advanced.html';
    const workspace=page.locator('#workspace');
    const get=selector=>workspace.locator(selector);
    const click=selector=>get(selector).click();
    const copy=selector=>get(selector).innerText();
    const route=slug=>start+'#'+lang+'/'+slug;
    const seen=new Set();
    async function check(slug) {
      await page.waitForURL(route(slug));
      await get(markers[slug]).waitFor({state:'visible'});
      await layout(page);

      seen.add(slug);
      console.log('Checked', viewport.width, lang, slug);
    }
    async function visit(slug) {
      await page.goto(route(slug));
      await check(slug);
    }
    async function follow(selector,slug) {
      await click(selector);
      await check(slug);
    }

    await page.goto(route('home'));
    await page.locator('.case-link').first().waitFor();
    assert.equal(await page.locator('.case-link').count(),10);
    await page.locator('[data-topic="ai"]').click();
    assert.equal(await page.locator('.case-link:visible').count(),2);
    await page.goto(route('engineering'));
    await page.locator('#run-all').click();
    await page.locator('#validation').filter({hasText:'10 / 10'}).waitFor();
    await layout(page);
    // Reconcile two receipts with a shared key, run the SQL subset, test and grade.
    await visit('incident');
    assert.equal(await get('.ic-grid i').count(),1000);
    assert.match(await copy('.metrics'),/9,156,000/);
    await click('[data-step="1"]');
    await get('[data-sql]').fill('SELECT id FROM orders WHERE purchase_id = \'K0002\' ORDER BY id');
    await click('[data-run]');
    assert.match(await copy('[data-result]'),/K0002[\s\S]*K0006/);
    await get('[data-result] td button').last().click();
    assert.match(await copy('.ic-table'),/K0006/);
    await click('[data-partner]');
    assert.match(await copy('.ic-table'),/K0002/);
    await click('[data-step="1"]');
    await get('[data-sql]').fill('SELECT x FROM absent');
    await click('[data-run]');
    assert.equal(await get('[data-result] table').count(),0);
    await click('[data-template="6"]');
    assert.match(await copy('[data-result]'),/264000/);
    for (const [i,value] of ['2484000','984000','264000'].entries()) {
      await get('[data-gap="'+i+'"]').fill(value);
    }
    await layout(page);
    await click('[data-step="2"]');
    for (const kind of ['causes','fixes']) {
      for (const field of ['tag','duplicate','route','currency','late','filter']) {
        await get('[data-choice="'+kind+'"][value="'+field+'"]').check();
      }
    }
    const answer=(key,value)=>get('[data-question="'+key+'"]').selectOption(value);
    await answer('trace','pair');
    await answer('proof','status');
    await answer('check','unique');
    await click('[data-test]');
    assert.match(await copy('[data-replay]'),/11,640,000/);
    await layout(page);
    await click('[data-step="3"]');
    await answer('customer','scope');
    await answer('executive','ledger');
    await click('[data-submit]');
    assert.equal(await copy('[data-grade] > h3'),'100 / 100');
    await click('[data-grade] summary');
    await layout(page);

    // Transfer one receipt through time, processing and journey reconstruction.
    await visit('history');
    assert.match(await copy('[data-proof]'),/^256/);
    await get('[data-revision="0"]').uncheck();
    assert.match(await copy('[data-proof]'),/^128/);
    await get('[data-order]').selectOption('K0006');
    await follow('[data-engine]','processing');
    assert.equal(await get('[data-purchase]').inputValue(),'K0006');
    assert.match(await copy('[data-metrics]'),/9,156,000/);
    await click('[data-preset="1"]');
    assert.match(await copy('[data-metrics]'),/11,640,000/);
    await click('[data-stage="0"]');
    assert.equal(await get('[data-stage="0"]').getAttribute('aria-pressed'),'true');
    await visit('journey');
    assert.equal(await get('#jr-order').inputValue(),'6');
    await click('[data-moment="45"]');
    assert.equal(await get('#jr-cutoff').inputValue(),'45');
    await click('#jr-missing');
    assert.equal(await get('#jr-missing').getAttribute('aria-pressed'),'true');
    await follow('#jr-identity','identity');
    await click('details:has(#id-pairs) summary');
    const pairs=await copy('#id-pairs');
    await get('[data-id-setting="policy"]').selectOption('exclude');
    assert.notEqual(await copy('#id-pairs'),pairs);
    await get('[data-id-setting="chance"]').selectOption('0');
    await get('[data-id-setting="reset"]').selectOption('0');
    assert.match(await copy('#id-pairs'),/FP 0 · FN 0/);
    assert.equal(await get('#id-conflict').isDisabled(),true);

    // The denominator changes the sign. Carry the media fit into the optimizer.
    await visit('experiment');
    assert.match(await copy('[data-audit]'),/\+20\.00%/);
    await click('[data-base="1"]');
    assert.match(await copy('[data-audit]'),/[-−]4\.00%/);
    assert.match(await copy('[data-audit]'),/95%/);
    await follow('[data-causal]','causal');
    const initial=await copy('[data-estimate]');
    await get('[data-shock]').selectOption('10');
    assert.notEqual(await copy('[data-estimate]'),initial);
    await follow('[data-apply]','optimizer');
    await get('[data-unlink]').waitFor();
    await get('[data-opt="budget"]').selectOption('800');
    assert.match(await copy('[data-savings]'),/800 \/ 800/);
    await click('[data-unlink]');
    assert.equal(await get('[data-source]').isHidden(),true);
    await layout(page);

    await visit('diagnosis');
    await click('[data-reveal]');
    await click('[data-all]');
    await get('[data-incident]').waitFor();
    await click('[data-restart]');
    await get('[data-reveal]').waitFor();
    await visit('benchmark');
    assert.equal(await get('[data-case] option').count(),108);
    await click('[data-style="0"]');
    const example=await get('[data-answer]').inputValue();
    assert.ok(example.length>10);
    await click('[data-run]');
    assert.equal(await get('[data-style="3"]').getAttribute('aria-pressed'),'true');
    await click('[data-next]');
    await click('[data-prev]');
    assert.equal(await get('[data-answer]').inputValue(),example);
    await get('details').filter({has:page.locator('[data-tsv]')}).locator('summary').click();
    await get('[data-tsv]').fill('K001\t'+example.replace(/[\t\n\r]+/g,' '));
    await click('[data-batch]');
    assert.match(await copy('[data-status]'),/ 1$/);
    await layout(page);
    assert.deepEqual([...seen].sort(),Object.keys(markers).sort());
};
