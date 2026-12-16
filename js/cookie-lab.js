(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const text = (en, ja) => window.LabUI.text(en, ja);
  const sample = byId('sample-mode');
  const browser = byId('browser-mode');
  const groups = ['cookie', 'local', 'session'];
  const exampleBefore = { cookie: ['preferences'], local: ['theme'], session: ['demo_step'] };
  const exampleAfter = { cookie: ['AMCV_DEMO', 'preferences', 's_cc'], local: ['theme'], session: [] };
  let baseline = exampleBefore;
  let latest = exampleAfter;

  // Discard cookie values immediately. Do not decode any portion of the cookie string.
  function readNames(group) {
    try {
      const names = new Set();
      if (group === 'cookie') {
        for (const entry of document.cookie.split(';')) {
          const separator = entry.indexOf('=');
          if (separator <= 0) continue;
          const name = entry.slice(0, separator).trim();
          if (name) names.add(name);
        }
      } else {
        const storage = group === 'local' ? window.localStorage : window.sessionStorage;
        for (let index = 0; index < storage.length; index++) {
          const name = storage.key(index);
          if (name !== null) names.add(name);
        }
      }
      return [...names].sort();
    } catch {
      // A blocked storage API must not appear as an empty snapshot or a deletion.
      return null;
    }
  }

  function snapshot() {
    return {
      time: new Date().toLocaleTimeString('ja-JP', { hour12: false }),
      cookie: readNames('cookie'),
      local: readNames('local'),
      session: readNames('session')
    };
  }

  function adobeMatch(name) {
    if (/^s_(cc|sq|vi|fid|ecid)$/.test(name)) return 'Adobe Analytics';
    if (/^AMCVS?_/.test(name)) return 'Adobe ECID';
    if (/^mbox(EdgeCluster)?$/.test(name)) return 'Adobe Target';
    if (/^kndctr_/.test(name)) return 'Adobe Web SDK';
    return '';
  }

  function renderChoice() {
    const choice = window.tsMeasurement?.getStatus?.().consent;
    byId('measurement-choice-status').textContent = choice === 'granted' ? text('Allowed', '許可')
      : choice === 'denied' ? text('Declined', '拒否')
      : choice === 'pending' ? text('No choice yet', '未選択')
      : text('Status unavailable', '設定を確認できません');
  }

  function row(group, name, change) {
    const item = document.createElement('li');
    const key = document.createElement('code');
    const mask = document.createElement('span');
    const status = document.createElement('small');
    const match = group === 'cookie' && adobeMatch(name);
    key.textContent = name || text('(empty key)', '（空のキー）');
    mask.textContent = '••••';
    item.dataset.change = change;
    const label = {
      added: text('+ Added', '＋ 追加'),
      removed: text('− Removed', '− 削除'),
      same: text('Unchanged', '変化なし'),
      unknown: text('No baseline', '基準なし')
    }[change];
    status.textContent = match ? label + ' · ' + text('Possible ' + match, match + ' の可能性') : label;
    item.append(key, mask, status);
    return item;
  }

  function render() {
    const live = latest !== exampleAfter;
    sample.setAttribute('aria-pressed', String(!live));
    browser.setAttribute('aria-pressed', String(live));
    byId('sample-description').hidden = live;
    byId('browser-controls').hidden = !live;
    const counts = { added: 0, removed: 0, same: 0, unknown: 0 };
    let partial = false;
    for (const group of groups) {
      const list = byId(group + '-names');
      list.replaceChildren();
      const before = new Set(baseline[group]);
      const after = new Set(latest[group]);
      const names = new Set([...after, ...before]);
      const blocked = latest[group] === null;
      if (blocked || baseline[group] === null) partial = true;
      if (blocked || names.size === 0) {
        const message = document.createElement('li');
        message.textContent = blocked ? text('Access unavailable', '取得できません') : text('No visible names', '取得できる項目なし');
        list.append(message);
        continue;
      }
      for (const name of names) {
        const change = baseline[group] === null ? 'unknown' : !before.has(name) ? 'added' : !after.has(name) ? 'removed' : 'same';
        counts[change]++;
        list.append(row(group, name, change));
      }
    }
    const summary = text(
      counts.added + ' added · ' + counts.removed + ' removed · ' + counts.same + ' unchanged',
      '追加 ' + counts.added + ' 件 · 削除 ' + counts.removed + ' 件 · 変化なし ' + counts.same + ' 件'
    );
    byId('snapshot-diff').textContent = summary + (partial ? text(' · Incomplete comparison', ' · 一部の項目は比較できません') : '');
    byId('snapshot-time').textContent = live
      ? text('Baseline ', '基準 ') + baseline.time + text(' → Latest ', ' → 最新 ') + latest.time
      : text('Example · Before → After', 'サンプル · 変更前 → 変更後');
    renderChoice();
  }

  sample.addEventListener('click', () => {
    baseline = exampleBefore;
    latest = exampleAfter;
    render();
  });
  browser.addEventListener('click', () => {
    if (latest === exampleAfter) {
      baseline = latest = snapshot();
      render();
    }
  });
  byId('refresh-names').addEventListener('click', () => {
    latest = snapshot();
    render();
  });
  byId('reset-baseline').addEventListener('click', () => {
    baseline = latest;
    render();
  });
  document.addEventListener('ts:consent-changed', renderChoice);
  document.addEventListener('lab:language', render);
  render();
})();
