// Keep the adapter's original consent nodes, callbacks and storage behavior.
document.addEventListener('DOMContentLoaded', () => {
  const settings = document.getElementById('privacy-settings');
  const action = document.getElementById('preference-action');
  const status = document.getElementById('preference-status');
  const cancel = document.getElementById('preference-cancel');
  const panel = document.getElementById('measurement-consent');
  const choice = document.getElementById('measurement-choice');
  if (!choice || !panel || !window.tsMeasurement) return;

  action.appendChild(choice);
  settings.insertBefore(panel, cancel);
  choice.setAttribute('aria-controls', panel.id);
  document.getElementById('preference-fallback').hidden = true;
  status.hidden = false;
  function showCurrentChoice() {
    const text = (en, ja) => document.documentElement.lang === 'ja' ? ja : en;
    const state = window.tsMeasurement.getStatus().consent;
    status.textContent = state === 'granted' ? text('Allowed', '許可しています')
      : state === 'denied' ? text('Declined', '拒否しています')
      : text('No choice yet', '未選択です');
    choice.textContent = text('Change measurement choice', '計測設定を変更');
    action.hidden = !panel.hidden;
    cancel.hidden = panel.hidden || state === 'pending';
  }
  choice.addEventListener('click', showCurrentChoice);
  cancel.addEventListener('click', () => {
    panel.hidden = true;
    showCurrentChoice();
    choice.focus();
  });
  panel.addEventListener('click', event => {
    if (panel.hidden && event.target.closest('button')) choice.focus();
  });
  document.addEventListener('ts:consent-changed', showCurrentChoice);
  document.addEventListener('lab:language', showCurrentChoice);
  showCurrentChoice();
}, {once: true});
