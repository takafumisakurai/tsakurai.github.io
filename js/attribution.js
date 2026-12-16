(() => {
  'use strict';
  const hours = [504, 216, 96, 18, 2];
  const models = ['First Touch','Last Touch','Linear','U Shaped','Time Decay'];
  const channels = [
    ['Paid search','検索広告','#724edf'], ['Social','SNS','#ed7851'],
    ['Display','ディスプレイ広告','#3287c4'], ['Email','メール','#139575'],
    ['Referral','参照元サイト','#cf9c23'], ['Unassigned','未割り当て','#858794']
  ];
  const initial = [0,1,2,3,4];
  function analyze(path, windowHours, halfDays, order) {
    const touches = path.map((id,i) => ({id,age:hours[i]})).filter(p => p.id >= 0 && p.age <= windowHours);
    const n = touches.length;
    const keys = n ? Array.from(new Set(touches.map(t => t.id))) : [5];
    const rows = models.map((_, model) => {
      const weights = touches.map(({age}, i) => {
        if (model === 0) return Number(i === 0);
        if (model === 1) return Number(i === n-1);
        if (model === 2 || (model === 3 && n <= 2)) return 1;
        if (model === 3) return (i === 0 || i === n-1) ? .4 : .2/(n-2);
        return Math.pow(2, -age/(halfDays*24));
      });
      const total = weights.reduce((a,b) => a+b, 0);
      const fractions = keys.map(key => n
        ? touches.reduce((a,v,i) => a + (v.id === key ? weights[i] : 0),0) / total : 1);
      const amounts = fractions.map(f => Math.floor(order*f));
      const left = order - amounts.reduce((a,b) => a+b,0);
      const remainder = fractions.map((f,i) => ({i, rest:f*order - amounts[i]}));
      remainder.sort((a,b) => b.rest - a.rest || a.i-b.i).slice(0,left).forEach(({i}) => amounts[i]++);
      return {amounts, fractions};
    });
    return {keys, n, rows};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {analyze};
  if (typeof document === 'undefined') return;
  const el = id => document.getElementById('at-'+id);
  const tr = (en,ja) => window.LabUI.text(en,ja);
  const yen = value => '¥' + value.toLocaleString('en-US');
  const channel = id => tr(...channels[id]);
  const make = (tag, value) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const swatch = id => {
    const dot = make('i');
    dot.style.setProperty('--ch',channels[id][2]);
    return dot;
  };
  const path = hours.map((age,i) => {
    const label = make('label'), time = make('small'), select = make('select');
    label.append(make('b'),time,select);
    for (let k = -1; k < channels.length-1; k++) {
      const option = make('option');
      option.value = String(k);
      select.append(option);
    }
    select.value = String(initial[i]);
    select.addEventListener('change',render);
    el('path').append(label);
    return {age, label, time, select};
  });
  let selected = 2;
  const buttons = models.map((name,i) => {
    const button = make('button'), stack = make('span');
    button.type = 'button';
    stack.className = 'stack';
    button.append(make('span',name),stack);
    button.addEventListener('click',()=>{selected=i; render();});
    el('bars').append(button);
    return {button,stack};
  });
  function render() {
    const revenue = Number(el('revenue').value);
    const ok = Number.isInteger(revenue) && revenue > 0 && revenue <= 1000000;
    el('revenue').setAttribute('aria-invalid',String(!ok));
    el('error').hidden = ok;
    el('results').hidden = !ok;
    const width = Number(el('window').value), half = Number(el('half').value);
    const choices = path.map(({age,label,time,select}) => {
      const id = Number(select.value);
      const stamp = age >= 24 ? tr(age/24+' days ago',age/24+'日前') : tr(age+'h ago',age+'時間前');
      const off = age > width || id === -1;
      time.textContent = stamp;
      label.classList.toggle('off',off);
      label.style.setProperty('--ch',channels[id]?.[2] || 'transparent');
      select.setAttribute('aria-label', stamp + (off ? tr(' · excluded',' · 対象外') : ''));
      Array.from(select.options).forEach((o,i)=>{o.textContent=i ? channel(i-1) : tr('Skip','なし');});
      return id;
    });
    if (!ok) return;
    const {keys,n,rows} = analyze(choices,width,half,revenue);
    el('meta').textContent = tr(n+' of 5 touches included','対象の接点 '+n+' / 5') + ' · ' + yen(revenue);
    el('legend').replaceChildren(...keys.map(k=>{
      const item = make('span');
      item.append(swatch(k),channel(k));
      return item;
    }));
    const head = make('tr');
    head.append(make('th',tr('Model','モデル')),...keys.map(k=>make('th',channel(k))));
    el('table').replaceChildren(head);
    buttons.forEach(({button,stack},i) => {
      const {amounts,fractions} = rows[i];
      button.setAttribute('aria-pressed',String(i === selected));
      button.setAttribute('aria-label',models[i]+' · '+keys.map((k,j)=>channel(k)+' '+yen(amounts[j])).join(', '));
      stack.replaceChildren(...keys.map((k,j)=>{
        const slice = swatch(k);
        slice.style.width = fractions[j]*100 + '%';
        slice.title = channel(k)+' · '+yen(amounts[j]);
        return slice;
      }));
      const row = make('tr');
      row.append(make('th',models[i]), ...amounts.map(v=>make('td', yen(v))));
      el('table').append(row);
    });
    const descriptions = [
      tr('The first eligible interaction earns the full order value.','期間内で最初の接点に全額を配分します。'),
      tr('The final eligible interaction earns the full order value.','期間内で最後の接点に全額を配分します。'),
      tr('Every eligible touchpoint gets an equal share. If a channel appears twice, it gets two shares.','期間内の各接点に均等に配分します。同じチャネルの接点が2つあれば、2つ分の金額をそのチャネルに割り当てます。'),
      tr('The first and last touchpoints each get 40%, and the rest share 20% equally. If there are only two touchpoints, each gets 50%.','最初と最後の接点に各40%、中間の接点に残りの20%を均等配分します。接点が2つなら各50%です。'),
      tr('Each '+half+'-day interval halves the weight of an older touch. The model splits the order value in proportion to these weights.',half+'日さかのぼるごとに重みが半減します。各接点の重みの比率で注文金額を分けます。')
    ];
    el('active').textContent = models[selected];
    el('description').textContent = n === 0 ? tr('No touch qualifies. Extend the window or add a channel.','対象の接点がありません。期間を広げるか、チャネルを選択してください。') :
      n === 1 ? tr('Only one touch qualifies, so all five models give it full credit.','対象が1つのため、どのモデルもその接点に全額を配分します。') : descriptions[selected];
    el('credit').replaceChildren(...keys.map((k,i)=>{
      const box=make('div'), title=make('dt');
      title.append(swatch(k),channel(k));
      box.append(title,make('dd',yen(rows[selected].amounts[i])));
      return box;
    }));
  }
  function preset(data) {
    path.forEach(({select},i)=>{select.value=String(data[i]);});
    el('window').value='720';
    el('half').value='7';
    el('revenue').value='12000';
    selected=2;
    render();
  }
  el('reset').addEventListener('click',()=>preset(initial));
  el('return').addEventListener('click',()=>preset([0,3,2,3,3]));
  el('revenue').addEventListener('input',render);
  for (const id of ['window','half']) el(id).addEventListener('change',render);
  document.addEventListener('lab:language',render);
  render();
})();
