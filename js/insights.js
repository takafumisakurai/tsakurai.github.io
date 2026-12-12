(() => {
  'use strict';
  const filters = Array.from(document.querySelectorAll('[data-topic]'));
  const notes = Array.from(document.querySelectorAll('.note'));
  function show(topic, target) {
    for (const button of filters) {
      button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    }
    for (const note of notes) note.hidden = topic !== 'all' && note.dataset.section !== topic;
    const first = target || notes.find(note => !note.hidden);
    for (const note of notes) note.open = note === first;
  }
  function goToNote() {
    const target = notes.find(note => '#' + note.id === location.hash);
    if (target) {
      show('all', target);
      target.scrollIntoView({block:'start'});
    }
  }
  for (const button of filters) button.addEventListener('click', () => {
    show(button.dataset.topic);
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (_) { /* Embedded preview. */ }
    }
  });
  document.addEventListener('lab:language', () => {
    document.getElementById('topics').setAttribute('aria-label', window.LabUI.text('Topics', 'テーマ'));
  });
  window.addEventListener('hashchange', goToNote);
  document.addEventListener('DOMContentLoaded', goToNote, {once:true});
})();
