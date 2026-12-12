(() => {
  'use strict';

  // Only these public checks can change their status via GitHub Actions.
  // A passing mock test cannot mark a live request, report or offer as verified.
  const steps = {
    routing: 'Routing, consent, pageview and source checks',
    sdk: 'Isolated Web SDK behavior',
    target: 'Target Lab consent and delivery behavior',
    cdn: 'Verify published Launch and record site / library pairing',
    links: 'Internal links and local assets',
    browser: 'Browser E2E (desktop and mobile)'
  };
  const snapshot = {
    // PR #23, push run 48988029889, last verified CDN log entry in UTC.
    stamp: '2026-12-12T14:53:27Z', run: 'passed',
    checks: {routing:'passed', sdk:'passed', target:'passed', cdn:'passed', links:'unknown', browser:'unknown'}
  };
  // Dated evidence is maintained in the manual review section of health.html.
  const manual = {transport:'observed', workspace:'manual', delivery:'manual'};
  const repo = 'takafumisakurai/tsakurai.github.io';
  const endpoint = 'https://api.github.com/repos/' + repo + '/actions/';
  const names = {
    observed: ['Observed','通信確認済み'], passed: ['Passed','合格'], failed: ['Check failed','要調査'], unknown:['No result','記録なし'],
    running: ['In progress','実行中'], manual:['Unverified','未確認'], skipped:['Not run','未実施']
  };
  function state(item) {
    if (!item) return 'unknown';
    if (item.status !== 'completed') return ['queued','in_progress','waiting','pending','requested'].includes(item.status) ? 'running' : 'unknown';
    if (item.conclusion === 'success') return 'passed';
    if (['skipped','cancelled'].includes(item.conclusion)) return 'skipped';
    return 'failed';
  }
  async function readRun(request) {
    const result = await request(endpoint + 'workflows/measurement-checks.yml/runs?branch=master&event=push&per_page=1');
    const run = result?.workflow_runs?.[0];
    if (!run || !Number.isSafeInteger(run.id) || run.id < 1 ||
        run.head_branch !== 'master' || run.event !== 'push' ||
        run.path !== '.github/workflows/measurement-checks.yml' ||
        run.repository?.full_name !== repo ||
        !Number.isFinite(Date.parse(run.updated_at)) ||
        Date.parse(run.updated_at) < Date.parse(snapshot.stamp)) throw Error('No verified run');
    const resultJobs = await request(endpoint + 'runs/' + run.id + '/jobs?filter=latest&per_page=5');
    const job = resultJobs.jobs.find(item => item.run_id === run.id && item.head_sha === run.head_sha &&
      item.name === 'Routing, consent and published library' && item.run_attempt === run.run_attempt);
    if (!job && run.status === 'completed') throw Error('No matching job');
    const checks = {};
    for (const [key, title] of Object.entries(steps)) {
      checks[key] = state(job?.steps?.find(step => step.name === title));
    }
    // Never project commit messages, contributors or raw response fields into the DOM.
    return {stamp:run.updated_at, run:state(run), checks};
  }
  if (typeof document === 'undefined') {
    module.exports = {steps, snapshot, manual, state, readRun};
    return;
  }

  const published = window.location.origin === 'https://www.tsakurai.com';
  const $ = id => document.getElementById('health-' + id);
  const update = $('update');
  const rows = [...$('ledger').querySelectorAll('details[data-check]')];
  const totals = {routing:20,cdn:3,manual:Object.values(manual).filter(state=>state === 'manual').length};
  const text = (en, ja) => document.documentElement.lang === 'ja' ? ja : en;
  const format = new Intl.DateTimeFormat('sv-SE', {dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tokyo'});
  for (const key of Object.keys(totals)) {
    const strip = document.querySelector('[data-stat="' + key + '"] .health-strip');
    for (let i=0; i<totals[key]; i++) strip.append(document.createElement('i'));
  }
  let report = snapshot, busy = false, unavailable = false;
  function showOpen(only) {
    $('open').setAttribute('aria-pressed',String(only));
    $('all').setAttribute('aria-pressed',String(!only));
    for (const row of rows) row.hidden = only && ['passed','observed'].includes(row.querySelector('.check-result').dataset.state);
  }
  function render() {
    const archive = report === snapshot;
    const label = key => text(...names[key]);
    $('source').textContent = archive ? text('Recorded checks · PR #23','検証記録 · PR #23') :
      (unavailable ? text('Last retrieved','前回の取得結果') : text('Latest push','直近の更新')) + ' · ' + label(report.run);
    $('stamp').textContent = format.format(new Date(report.stamp)) + ' JST';
    $('context').textContent = busy ? text('Checking for a newer run…','最新の実行結果を確認しています…') :
      unavailable ? text('Could not refresh. Showing the dated record above.','更新できないため、上記の日時の記録を表示中です。') :
      archive ? text('Archived release. The published page checks for newer results.','過去の記録です。公開版では新しい実行結果を取得します。') :
      text('GitHub Actions · Results for the latest push to master. Updates may precede deployment.',
        'GitHub Actions · master更新時の結果です。サイトの公開より先に更新される場合があります。');
    for (const el of document.querySelectorAll('[data-stat]')) {
      const key = el.dataset.stat;
      const status = report.checks[key] || 'manual';
      el.dataset.state = status;
      const note = document.createElement('span');
      note.textContent = label(status);
      el.querySelector('.health-count').replaceChildren(String(totals[key]),note);
    }
    for (const row of rows) {
      const status = manual[row.dataset.check] || report.checks[row.dataset.check] || 'unknown';
      const node = row.querySelector('.check-result');
      node.dataset.state = status;
      node.textContent = label(status);
    }
    showOpen($('open').getAttribute('aria-pressed') === 'true');
    update.disabled = busy;
  }
  async function refresh() {
    if (busy || !published) return;
    busy = true;
    render();
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 7500);
    try {
      report = await readRun(async url => {
        const response = await fetch(url, {
          credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
          signal:controller.signal, cache:'no-cache'
        });
        if (!response.ok) throw Error('Status unavailable');
        return response.json();
      });
      unavailable = false;
    } catch (_) {
      unavailable = true;
    } finally {
      clearTimeout(deadline);
      busy = false;
      render();
    }
  }
  $('all').addEventListener('click',()=>showOpen(false));
  $('open').addEventListener('click',()=>showOpen(true));
  document.addEventListener('lab:language', render);
  render();
  if (published) {
    update.hidden = false;
    update.addEventListener('click',refresh);
    refresh();
  }
})();
