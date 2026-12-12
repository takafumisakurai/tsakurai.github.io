(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = window.LabUI.text;
  const input = $('gl-query'), buttons = [...$('gl-topics').querySelectorAll('button')];
  const normalize = s => s.normalize('NFKC').toLowerCase().trim().replace(/[\s_-]+/g,' ');
  // Read both languages before lab-shell translates the page. Keep the filter
  // in memory and use only authored term IDs for links.
  const terms = [...$('gl-terms').querySelectorAll('article')].map(el => ({
    el, topic:el.dataset.topic,
    text:normalize([el.dataset.topic, el.dataset.alias, el.textContent,
      ...[...el.querySelectorAll('[data-ja]')].map(item=>item.dataset.ja)].join(' '))
  }));
  let topic = 'all';
  function render() {
    const words = normalize(input.value).split(' ');
    let count = 0;
    for (const item of terms) {
      item.el.hidden = (topic !== 'all' && item.topic !== topic) || !words.every(word => item.text.includes(word));
      if (!item.el.hidden) count++;
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    $('gl-count').textContent = t(count+' of '+terms.length+' terms', terms.length+'語中 '+count+'語を表示');
    $('gl-empty').hidden = count > 0;
  }
  function clear() {
    topic = 'all';
    input.value = '';
    render();
  }
  function reveal() {
    const target = terms.find(item => '#'+item.el.id === location.hash);
    if (!target) return;
    if (target.el.hidden) clear();
    target.el.scrollIntoView({block:'center'});
  }
  function translate() {
    $('gl-topics').setAttribute('aria-label',t('Topic','分野'));
    input.setAttribute('aria-label',t('Search terms and examples','用語と実例を検索'));
    input.placeholder = t('Term or keyword','用語・キーワード');
    render();
  }
  for (const button of buttons) button.addEventListener('click', () => {
    topic = button.dataset.topic;
    render();
  });
  input.addEventListener('input',render);
  $('gl-reset').addEventListener('click',()=>{clear();input.focus();});
  window.addEventListener('hashchange',reveal);
  document.addEventListener('lab:language',translate);
  // The global search dialog may navigate to the current hash a second time.
  document.addEventListener('click',event=>{
    const link = event.target.closest('a[href^="/glossary.html"]');
    if (link && terms.some(item=>item.el.hidden && '#'+item.el.id === link.hash)) clear();
  });
  $('gl-tools').hidden = false;
  translate();
  reveal();
})();
