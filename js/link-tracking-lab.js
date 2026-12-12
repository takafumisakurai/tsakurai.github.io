(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const text = (en, ja) => window.LabUI.text(en, ja);
  const log = byId('link-history');
  const feedback = byId('link-feedback');
  const clear = byId('clearHistory');
  const history = [];
  const labels = { o: 'Custom', d: 'Download', e: 'Exit' };
  const results = {
    called: ['SDK called', 'SDK 呼び出し済み'],
    queued: ['Waiting for SDK', 'SDK 待ち'],
    local: ['Local only · measurement off', 'このページのみ・計測オフ'],
    failed: ['SDK error', 'SDK エラー'],
    unavailable: ['SDK call unconfirmed', 'SDK 呼び出し未確認']
  };

  function measure(event) {
    // The shared adapter owns consent checks and maps o / d / e to AppMeasurement.
    if (!window.SignalScope || !window.SignalScope.trackAdobeLink) return 'unavailable';
    if (window.SignalScope.trackAdobeLink(event)) return 'called';
    const status = window.tsMeasurement?.getStatus?.();
    if (status?.consent === 'pending' || status?.consent === 'denied') return 'local';
    if (status?.event === event.linkName && status.result === 'queued') return 'queued';
    if (status?.event === event.linkName && status.result === 'sdk-error') return 'failed';
    return 'unavailable';
  }

  function render() {
    clear.disabled = history.length === 0;
    log.replaceChildren();
    const latest = history[0];
    feedback.textContent = latest
      ? text('Preview', 'プレビュー') + '  ·  s.tl(true, "' + latest.linkType + '", "ts:' + latest.linkName + '")  ·  ' + text(...results[latest.result])
      : text('Choose a link or try the form to preview the SDK call.', 'リンクかフォームを操作すると、SDK 呼び出しのプレビューが表示されます。');
    for (const entry of history) {
      const row = document.createElement('li');
      const time = document.createElement('time');
      const type = document.createElement('code');
      const name = document.createElement('strong');
      const detail = document.createElement('small');
      const result = document.createElement('span');
      time.textContent = entry.time;
      type.textContent = entry.linkType + ' · ' + labels[entry.linkType];
      name.textContent = entry.linkName;
      detail.textContent = entry.detail;
      name.append(detail);
      result.textContent = text(...results[entry.result]);
      row.append(time, type, name, result);
      log.append(row);
    }
  }

  function record(linkName, linkType, detail) {
    const event = { linkName, linkType, detail };
    const result = measure(event);
    history.unshift({ ...event, result, time: new Date().toLocaleTimeString('ja-JP', { hour12: false }) });
    history.length = Math.min(history.length, 6);
    render();
  }

  byId('customLinkButton').addEventListener('click', () => record('lab_custom_action', 'o', 'static-check'));
  byId('downloadLinkButton').addEventListener('click', () => record('lab_download_asset', 'd', 'download-link-type'));
  byId('exitLinkButton').addEventListener('click', () => record('lab_exit_link', 'e', 'exit-link-type'));
  byId('scenarioForm').addEventListener('submit', event => {
    event.preventDefault();
    const scenario = byId('scenarioSelect').value;
    if (['support-case', 'campaign-debug', 'tag-release'].includes(scenario)) {
      record('lab_form_submit', 'o', 'scenario=' + scenario);
    }
  });
  clear.addEventListener('click', () => {
    history.length = 0;
    render();
  });
  document.addEventListener('lab:language', render);
  render();
})();
