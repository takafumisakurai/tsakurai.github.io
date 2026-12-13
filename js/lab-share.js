(() => {
  'use strict';

  // Version 1 stores choices, never rendered results. Each position uses a
  // closed vocabulary independent of translated labels and DOM option order.
  const allocation = 'last first linear', expiry = 'hit visit purchase day never';
  const touch = '-1 0 1 2 3 4';
  const rule = ['complete start','both standard express','prepare send both'];
  const schema = {
    evar: [allocation,expiry,allocation,expiry,'same next','0 1'],
    attribution: ['720 168 24 1','1 3 7 14',/^(?:[1-9]\d{0,5}|1000000)$/,touch,touch,touch,touch,touch,'0 1 2 3 4'],
    classification: ['em- so- se- em-hello em-fall em-trial','email social search','1 2 3','replace blank',
      'email social search unset raw','0 1 2 3'],
    'data-view': ['revenue orders','0 5000 10000','recent original off','10 30 60','5 7 8 9 11 13 14',
      'email search social all','event session person','first last linear'],
    segments: ['buy cart search help product home','both 1 2','hit visit visitor'],
    compare: ['all web app','member device','5 30 45 60 120','1 2 3 4 5 6 7 8 9 10 11 12'],
    tags: ['AB BA',...rule,...rule,'standard express startStandard startExpress denyStandard denyExpress','missing early twice'],
    migration: ['partial full xdm','unit line','fixed actual omit','0 1 2'],
    profile: ['tier city interest joined','demo visit',/^(?:shared|separate|return|[xarAR]{3})$/,
      'keep restore renew clear deny','latest all','time priority','csa cas sca sac asc acs','normal late']
  };
  function valid(id, values) {
    if (!Object.hasOwn(schema,id) || !Array.isArray(values) || values.length !== schema[id].length) return false;
    if (!schema[id].every((rule,i) => typeof values[i] === 'string' &&
      (typeof rule === 'string' ? rule.split(' ').includes(values[i]) : rule.test(values[i])))) return false;
    if (id === 'evar') return [0,2].every(i => values[i] !== 'linear' || ['hit','visit'].includes(values[i+1]));
    if (id === 'compare' && values[0] !== 'all') {
      const channel = ['5','6','11'].includes(values[3]) ? 'app' : 'web';
      return channel === values[0];
    }
    if (id === 'profile' && values[1] === 'demo') return values.slice(2,5).join('.') === 'separate.keep.all';
    return true;
  }
  const prefix = id => '#sim1.' + id + '.';
  function encode(id, values) {
    return valid(id,values) ? prefix(id) + values.join('.') : null;
  }
  function decode(id, hash) {
    if (typeof hash !== 'string' || hash.length > 160 || !hash.startsWith(prefix(id))) return null;
    const values = hash.slice(prefix(id).length).split('.');
    return valid(id,values) ? values : null;
  }

  function capture(id, keys, doc) {
    const get = key => doc.getElementById(key);
    const all = selector => Array.from(doc.querySelectorAll(selector));
    const pressed = nodes => String(nodes.findIndex(node => node.getAttribute('aria-pressed') === 'true'));
    // The reconciliation lab already has stable links for its two fixtures.
    if (id === 'reconcile') {
      const hash = get('rc-counts').hash;
      return /^#(?:audit-[01]{3}|express(?:-fixed)?)$/.test(hash) ? hash : null;
    }
    if (id === 'profile') {
      const journey = get('pf-explore').hash;
      if (!journey.startsWith('#journey.')) return null;
      const field = ['tier','city','interest','joined'][pressed(all('#pf-fields .pf-field'))];
      return encode(id,[field,get('pf-journey').hidden ? 'demo' : 'visit',...journey.split('.').slice(1)]);
    }
    const values = keys.map(key => {
      const control = get(key);
      return control.type === 'checkbox' ? (control.checked ? '1' : '0') : control.value;
    });
    switch (id) {
      case 'attribution':
        values.push(String(Number(get('at-revenue').value)),...all('#at-path select').map(node => node.value),
          pressed(all('#at-bars button')));
        break;
      case 'classification':
        values.push(pressed([get('cl-all'), ...all('#cl-months .cl-month')]));
        break;
      case 'segments':
        values.push(doc.querySelector('.seg-options input:checked')?.value);
        break;
      case 'tags':
        values.push(get('tag-example').value,doc.querySelector('.tag-cases [aria-pressed="true"]')?.dataset.case);
        break;
      case 'migration':
        values.push(pressed(all('button[id^="mig-order-"]')));
        break;
    }
    return encode(id,values);
  }

  function replay(id, keys, hash, doc) {
    const values = decode(id,hash);
    if (!values) return false;
    const get = key => doc.getElementById(key);
    const all = selector => Array.from(doc.querySelectorAll(selector));
    const change = key => get(key).dispatchEvent(new Event('change',{bubbles:true}));
    if (id === 'profile') {
      doc.dispatchEvent(new CustomEvent('lab:profile-replay',{detail:{
        field:values[0], visit:values[1] === 'visit', journey:'#journey.' + values.slice(2).join('.')
      }}));
      return true;
    }
    // Apply a preset before overriding the controls it resets.
    if (id === 'tags') all('.tag-cases [data-case]').find(node => node.dataset.case === values[8]).click();
    keys.forEach((key,i) => {
      // Changing channel rebuilds the event picker.
      if (id === 'compare' && key === 'inspect') change('channel');
      if (get(key).type === 'checkbox') get(key).checked = values[i] === '1';
      else get(key).value = values[i];
    });
    switch (id) {
      case 'attribution':
        get('at-revenue').value = values[2];
        all('#at-path select').forEach((node,i) => { node.value = values[i+3]; });
        all('#at-bars button')[values[8]].click();
        break;
      case 'classification':
        [get('cl-all'), ...all('#cl-months .cl-month')][values[5]].click();
        break;
      case 'segments':
        all('.seg-options input').find(node => node.value === values[2]).checked = true;
        change('seg-action');
        break;
      case 'tags':
        get('tag-example').value = values[7];
        change('tag-example');
        break;
      case 'migration':
        get('mig-run').click();
        get('mig-order-'+values[3]).click();
        break;
      case 'compare':
        change('inspect');
        break;
      default:
        change(keys[0]);
    }
    return true;
  }

  function mount(id, keys, doc) {
    const get = key => doc.getElementById(key);
    const button = get('lab-share'), fallback = get('lr-link'), notice = get('lr-notice');
    const t = window.LabUI.text;
    const status = doc.createElement('p');
    status.className = 'lab-note lr-replay';
    status.setAttribute('role','status');
    status.hidden = true;
    doc.querySelector('.lab-intro').append(status);
    let restored = null;
    let sequence = 0;
    function localize() {
      fallback.setAttribute('aria-label',t('Link to these settings','現在の設定を再現するリンク'));
      if (restored !== null) {
        status.textContent = restored ? t('Shared settings applied. You can change them below.',
          '共有された設定を適用しました。下の項目から変更できます。') :
          t('This settings link is invalid or unsupported. No settings were applied.',
          'この設定リンクは無効か、未対応の形式です。設定を適用できませんでした。');
      }
    }
    function restore() {
      const hash = window.location.hash;
      if (/^#sim\d/.test(hash)) restored = replay(id,keys,hash,doc);
      else if (id === 'reconcile' && /^#(?:audit-[01]{3}|express(?:-fixed)?)$/.test(hash)) restored = true;
      else restored = null;
      status.hidden = restored === null;
      localize();
    }
    function clear() {
      sequence++;
      fallback.hidden = true;
      fallback.value = '';
    }
    function edited() {
      restored = null;
      status.hidden = true;
    }
    button.addEventListener('click',async () => {
      clear();
      const token = sequence;
      const hash = capture(id,keys,doc);
      if (!hash) {
        notice.textContent = t('Check the settings and try again.','設定内容を確認してから、もう一度お試しください。');
        return;
      }
      // Each supported simulator has a Japanese page with its own title and
      // social preview. Force English on the default page even if the recipient
      // prefers Japanese. Never inherit query strings or unrelated fragments.
      const host = window.location.origin;
      const base = /^https?:\/\//.test(host) ? host : 'https://www.tsakurai.com';
      const path = '/lab/' + id + '.html';
      const url = base + t(path + '?lang=en', '/ja' + path) + hash;
      try {
        await navigator.clipboard.writeText(url);
        if (token === sequence) notice.textContent = t('Settings link copied.','設定リンクをコピーしました。');
      } catch {
        if (token !== sequence) return;
        notice.textContent = t('Copy the selected link to share these settings.','選択されたリンクをコピーしてください。');
        fallback.value = url;
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
      }
    });
    doc.addEventListener('lab:language',localize);
    window.addEventListener('hashchange',restore);
    button.hidden = false;
    restore();
    return {clear,edited};
  }

  if (typeof document === 'undefined') module.exports = {encode,decode,capture,replay,mount};
  else window.LabShare = {mount};
})();
