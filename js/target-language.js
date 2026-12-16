(() => {
  'use strict';
  // The Target SDK adapter owns these diagnostics. Leave the offers, logs,
  // consent choices and QA parameters untouched when switching languages.
  const messages = new Map(Object.entries({
    '計測を許可しました': ['Measurement enabled.','granted','no-events'],
    '計測を停止しました': ['Measurement stopped.','off','consent-blocked'],
    '同意設定を確認できません。再読み込みしてください。': ['Could not confirm your choice. Reload this page.','off','consent-error'],
    'Targetへ配信をリクエストしています': ['Requesting an experience from Target…','granted','requesting'],
    'Targetの体験を表示しました': ['Target experience displayed.','granted','displayed'],
    '該当する配信はありません。アクティビティの状態・条件・QA指定を確認してください。': ['No offer matched. Check the activity status, audience rules and QA settings.','granted','unmatched'],
    '配信または表示通知に失敗しました。再確認してください。': ['The delivery request or display notification failed. Select “Check delivery again”.',null,'delivery-error'],
    '成果イベントへのEdge応答を確認しました': ['Edge responded to the conversion event.',null,'conversion'],
    '成果送信に失敗しました': ['Conversion request failed.',null,'conversion-error'],
    'Adobe Web SDKを読み込んでいます': ['Loading Adobe Web SDK…','granted','loading'],
    'SDKの初期設定に失敗しました。再読み込みしてください。': ['SDK setup failed. Reload this page.',null,'sdk-start-error'],
    'SDKを読み込めません。再度許可ボタンを押してください。': ['The SDK failed to load. Select “Allow measurement” to try again.',null,'sdk-start-error'],
    'Target Activity QAの指定を検出しました。QAレポートで確認してください。': ['This link uses Activity QA. Check the QA report for results.'],
    '通常配信モード。以前のQA状態が続く場合は「Target QAを終了」を使ってください。': ['Regular delivery is on. If a previous QA session is still active, select “Exit Target QA”.'],
    '計測を許可済み': ['Measurement is on.','granted','no-events'],
    '計測を拒否しています': ['Measurement is off.','denied','consent-blocked'],
    '同意前のため、Adobe SDKを読み込んでいません': ['Waiting for consent. The Adobe SDK has not loaded.','pending','consent-blocked'],
  }));
  for (const id of ['status', 'qa-state']) {
    const element = document.getElementById(id);
    let source;
    function update() {
      const current = element.textContent;
      if (messages.has(current)) source = current;
      else if (!source || current !== messages.get(source)[0]) {
        if (id === 'status') window.LabUI.targetStatus?.('unknown');
        return;
      }
      const [en, permission, result] = messages.get(source);
      if (id === 'status') window.LabUI.targetStatus?.(permission, result);
      const label = window.LabUI.text(en, source);
      if (current !== label) element.textContent = label;
    }
    update();
    new MutationObserver(update).observe(element, {childList:true});
    document.addEventListener('lab:language', update);
  }
})();
