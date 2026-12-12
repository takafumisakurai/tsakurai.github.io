(() => {
  'use strict';
  // The Target SDK adapter owns these diagnostics. Leave the offers, logs,
  // consent choices and QA parameters untouched when switching languages.
  const messages = new Map(Object.entries({
    '計測を許可しました': 'Measurement enabled.',
    '計測を停止しました': 'Measurement stopped.',
    '同意設定を確認できません。再読み込みしてください。': 'Could not confirm your choice. Reload this page.',
    'Targetへ配信をリクエストしています': 'Requesting an experience from Target…',
    'Targetの体験を表示しました': 'Target experience displayed.',
    '該当する配信はありません。アクティビティの状態・条件・QA指定を確認してください。': 'No matching offer. Check activity status, audience rules and QA settings.',
    '配信または表示通知に失敗しました。再確認してください。': 'Delivery or display notification failed. Check delivery again.',
    '成果イベントへのEdge応答を確認しました': 'Edge responded to the conversion event.',
    '成果送信に失敗しました': 'Conversion request failed.',
    'Adobe Web SDKを読み込んでいます': 'Loading Adobe Web SDK…',
    'SDKの初期設定に失敗しました。再読み込みしてください。': 'SDK setup failed. Reload this page.',
    'SDKを読み込めません。再度許可ボタンを押してください。': 'The SDK could not load. Select “Allow measurement” to retry.',
    'Target Activity QAの指定を検出しました。QAレポートで確認してください。': 'Activity QA detected. Check your QA report.',
    '通常配信モード。以前のQA状態が続く場合は「Target QAを終了」を使ってください。': 'Regular delivery. If a previous QA session persists, select “Exit Target QA”.',
    '計測を許可済み': 'Measurement is on.',
    '計測を拒否しています': 'Measurement is off.',
    '同意前のため、Adobe SDKを読み込んでいません': 'Waiting for consent. The Adobe SDK has not loaded.'
  }));
  for (const id of ['status', 'qa-state']) {
    const element = document.getElementById(id);
    let source;
    function update() {
      const current = element.textContent;
      if (messages.has(current)) source = current;
      else if (!source || current !== messages.get(source)) return;
      const label = window.LabUI.text(messages.get(source), source);
      if (current !== label) element.textContent = label;
    }
    update();
    new MutationObserver(update).observe(element, {childList:true});
    document.addEventListener('lab:language', update);
  }
})();
