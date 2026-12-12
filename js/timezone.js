(() => {
  'use strict';
  // Same twelve synthetic purchases as Debugging Challenge 05, in UTC.
  // Day offsets use minutes from June 10 UTC, independent of browser locale.
  const times = ['00:10','01:32','04:45','05:20','07:12','09:35','11:42','13:15','14:59','16:30','18:15','22:00'];
  const pad = n => String(n).padStart(2, '0');

  function dateInZone(time, jst) {
    const [h,m] = time.split(':').map(Number);
    const minutes = h * 60 + m + (jst ? 540 : 0);
    const date = 10 + Math.floor(minutes / 1440);
    return {date, clock:pad(Math.floor(minutes / 60) % 24) + ':' + pad(minutes % 60)};
  }

  if (typeof document === 'undefined') {
    module.exports = {times,dateInZone};
    return;
  }
  const get = id => document.getElementById('tz-' + id);
  const t = window.LabUI.text;
  let jst = true, selected = 9;
  const rows = times.map((time, i) => {
    const id = 'T-' + pad(i + 1);
    const button = document.createElement('button');
    const label = document.createElement('span');
    const clock = document.createElement('strong');
    button.type = 'button';
    button.append(label,clock);
    button.addEventListener('click', () => { selected = i; render(); });
    get('orders').append(button);
    return {button, id, label, clock, time};
  });
  function render() {
    const zone = jst ? 'JST' : 'UTC';
    get('jst').setAttribute('aria-pressed', String(jst));
    get('utc').setAttribute('aria-pressed', String(!jst));
    let today = 0;
    rows.forEach(({button,id,label,clock,time},i) => {
      const local = dateInZone(time,jst);
      if (local.date === 10) today++;
      button.dataset.date = local.date;
      const day = t('Jun ' + local.date, '6月' + local.date + '日');
      label.textContent = id;
      clock.textContent = local.clock;
      button.setAttribute('aria-label', [id,day,local.clock,zone].join(' '));
      button.setAttribute('aria-pressed',String(i === selected));
      if (local.date === 11) label.textContent += t(' +1d',' 翌日');
    });
    get('today').textContent = today;
    get('tomorrow').textContent = rows.length - today;
    get('total').textContent = rows.length;
    const {id,time} = rows[selected];
    const tokyo = dateInZone(time,true);
    get('detail').textContent = id + '  ·  ' +
      t('Jun 10 ', '6月10日 ') + time + ' UTC  →  ' +
      t('Jun ' + tokyo.date + ' ', '6月' + tokyo.date + '日 ') + tokyo.clock + ' JST';
  }
  get('jst').addEventListener('click', () => {jst = true; render();});
  get('utc').addEventListener('click', () => {jst = false; render();});
  document.addEventListener('lab:language',render);
  render();
})();
