(() => {
  'use strict';
  const testing = typeof module !== 'undefined' && module.exports;
  const {analyze, sample, maxFile, timeline} = testing ? require('./har.js') : window.HarCapture;
  const products = {aa:'Analytics', edge:'Web SDK', target:'Target'};
  const kinds = Object.keys(products);
  const slots = ['before','after'];
  const pageSize = 10;

  // Compute totals from the same redacted timeline, without rereading the file.
  function totals({rows,total}) {
    const services = {};
    for (const kind of kinds) {
      services[kind] = {volume:0, repeats:0, partial:0, codes:{}, fields:{}};
    }
    for (const row of rows) {
      const service = services[row.kind];
      service.volume++;
      if (row.repeat) service.repeats++;
      if (row.partial) service.partial++;
      const code = row.code ?? 'unknown';
      service.codes[code] = (service.codes[code] || 0) + 1;
      for (const field of row.fields) service.fields[field] = (service.fields[field] || 0) + 1;
    }
    return {services,total,matches:rows.length};
  }

  function summarize(archive) {
    return totals(analyze(archive));
  }

  function repeatExample() {
    const after = sample();
    // Replay the same checkout with one Analytics purchase send and no eVar4.
    const entries = after.log.entries;
    entries.splice(5,1);
    for (const {request,response} of entries) {
      if (request.url.includes('/b/ss/')) {
        request.url = request.url.replace('&v4=standard','');
        if (request.postData) request.postData.text = request.postData.text.replace('&v4=standard','&v9=express');
      }
      if (response.status === 503) response.status = 200;
    }
    return [sample(),after];
  }

  function expressExample(orders) {
    return [false,true].map(fixed => orders.capture(orders.express(fixed).requests));
  }

  function diff(before, after) {
    const keys = new Set([...Object.keys(before),...Object.keys(after)]);
    return Array.from(keys, name => {
      const a = before[name] || 0, b = after[name] || 0;
      const state = !b ? 'missing' : !a ? 'new' : a === b ? 'same' : 'changed';
      return {name,a,b,state};
    });
  }
  function compare(before, after) {
    const services = [], fields = [];
    const order = {missing:0,new:1,changed:2,same:3};
    for (const kind of kinds) {
      const a = before.services[kind], b = after.services[kind];
      const codes = diff(a.codes,b.codes).sort((l,r)=>l.name.localeCompare(r.name));
      services.push({kind,a,b,codes});
      for (const item of diff(a.fields,b.fields)) fields.push({...item,kind});
    }
    fields.sort((l,r) => order[l.state]-order[r.state] ||
      l.kind.localeCompare(r.kind) || l.name.localeCompare(r.name,'en',{numeric:true}));
    return {services,fields};
  }
  if (testing) {
    module.exports = {summarize,samples:()=>repeatExample().map(summarize),compare,expressExample};
    return;
  }
  const get = key => document.getElementById('hd-'+key);
  const t = (en,ja) => window.LabUI.text(en,ja);
  const node = (tag,content,css) => {
    const element = document.createElement(tag);
    if (css) element.className = css;
    if (content !== undefined) element.textContent = content;
    return element;
  };
  const pair = (a,b) => a+' → '+b;
  const issues = {
    file:['Choose one .har file.','拡張子が .har のファイルを1つ選択してください。'],
    size:['Maximum file size is 8 MiB.','8 MiB以内のファイルを選択してください。'],
    rows:['Limit the capture to 10,000 entries.','通信が10,000件以内のファイルを選択してください。'],
    invalid:['Expected HAR JSON with a log.entries array.','log.entries 配列を含むHAR形式のJSONを指定してください。']
  };
  const captures = {};
  const homeView = document.getElementById('har-single') ? 'before' : 'compare';
  let view = homeView;
  let result = null, filter = 'all', page = 0;
  function drawServices() {
    const max = Math.max(1,...result.services.flatMap(s=>[s.a.volume,s.b.volume]));
    for (const {kind,a,b,codes} of result.services) {
      const item = node('div');
      item.append(node('h3',products[kind]));
      function bar(label,n,phase) {
        const row = node('div',undefined,'hd-bar');
        const track = node('span'), fill = node('span',undefined,phase);
        fill.style.width = (100*n/max)+'%';
        track.append(fill);
        row.append(node('span',label),track,node('strong',String(n)));
        item.append(row);
      }
      bar(t('Before','修正前'),a.volume,'hd-a');
      bar(t('After','修正後'),b.volume,'hd-b');
      if (!a.volume && !b.volume) {
        item.append(node('p',t('No requests matched.','該当する通信なし。'),'lab-note'));
      } else {
        const metrics = node('dl');
        function metric(label,counts) {
          const line = node('div');
          line.append(node('dt',label),node('dd',counts));
          metrics.append(line);
        }
        metric(t('Possible repeats','重複候補'),pair(a.repeats,b.repeats));
        for (const code of codes) metric(code.name === 'unknown' ? t('No status','応答不明') : 'HTTP '+code.name,pair(code.a,code.b));
        if (a.partial || b.partial) metric(t('Partial reads','一部未解析'),pair(a.partial,b.partial));
        item.append(metrics);
      }
      get('services').append(item);
    }
  }

  function drawList() {
    const labels = {
      missing:t('Before only','修正前のみ検出'), new:t('After only','修正後のみ検出'),
      same:t('Same count','同数'), changed:t('Count changed','件数変化')
    };
    get('filters').setAttribute('aria-label',t('Filter fields and events by service','項目とイベントをサービス別に絞り込む'));
    for (const key of ['all',...kinds]) get(key).setAttribute('aria-pressed',String(key===filter));
    const fields = result.fields.filter(f => (filter === 'all' || f.kind===filter) &&
      (!get('changed').checked || f.state!=='same'));
    const start = page*pageSize;
    const range = fields.slice(start,start+pageSize);
    get('count').textContent = fields.length
      ? (start+1)+'–'+(start+range.length)+' / '+fields.length+t(' names','項目')
      : t('No names match this filter. Try showing all fields.','該当する項目はありません。表示条件を変更してみてください。');
    get('list').replaceChildren();
    for (const {kind,name,a,b,state} of range) {
      const line = node('div',undefined,'hd-field');
      const counts = node('strong');
      function count(side,n) {
        if (!n) return node('span','0');
        const button = node('button',String(n));
        button.type = 'button';
        const phase = side==='before' ? t('Before','修正前') : t('After','修正後');
        button.setAttribute('aria-label',phase+' · '+products[kind]+' · '+name+' · '+
          t('Inspect '+n+(n===1?' request':' requests'),n+'件の通信を調べる'));
        button.addEventListener('click',()=>{
          view = side;
          drawView({kind,name});
          get('inspect-'+side).focus({preventScroll:true});
          get('views').scrollIntoView({block:'start'});
        });
        return button;
      }
      counts.append(count('before',a),node('span','→'),count('after',b));
      line.append(node('span',products[kind]),node('code',name),node('span',labels[state],'hd-'+state),counts);
      get('list').append(line);
    }
    get('pager').hidden = fields.length <= pageSize;
    get('position').textContent = fields.length ? page+1+' / '+Math.ceil(fields.length/pageSize) : '';
    get('prev').disabled = page===0;
    get('next').disabled = start+range.length>=fields.length;
  }

  function drawView(selection) {
    const comparing = view==='compare';
    get('views').setAttribute('aria-label',t('Capture view','表示する通信'));
    get('comparison').hidden = !comparing;
    get('compare').setAttribute('aria-pressed',String(comparing));
    for (const side of slots) {
      const button = get('inspect-'+side);
      button.setAttribute('aria-pressed',String(view===side));
      button.disabled = !captures[side].data;
    }
    timeline(comparing ? null : view,captures[view],selection);
  }
  function render() {
    drawView();
    const spec = captures.before.source === 'spec';
    const example = captures.before.source === 'sample' || captures.before.source === 'express' || spec;
    const express = captures.before.source === 'express';
    get('demo').setAttribute('aria-pressed',String(captures.before.source==='sample'));
    get('express').setAttribute('aria-pressed',String(express));
    get('spec')?.setAttribute('aria-pressed',String(spec));
    window.HarQA?.render(captures);
    get('case').hidden = !express;
    for (const side of slots) {
      const {data,error,source} = captures[side];
      const label = get(side+'-state');
      label.className = error ? 'hd-error' : 'lab-note';
      label.textContent = error ? t(...issues[error]) :
        data ? (example ? t('Sample','サンプル') : t('Local HAR','ローカルHAR')) +
          ' · '+t(data.matches+' of '+data.total+' matched',data.total+'件中'+data.matches+'件が対象') :
          source==='loading' ? t('Reading locally…','読み込み中…') : t('Drop a .har here','ここに .har をドロップ');
    }
    get('services').replaceChildren();
    get('list').replaceChildren();
    get('count').textContent = '';
    get('position').textContent = '';
    get('results').hidden = !result;
    let message = '';
    if (result) {
      const missing = result.fields.filter(f=>f.state==='missing').length;
      const added = result.fields.filter(f=>f.state==='new').length;
      const partial = result.services.some(s=>s.a.partial || s.b.partial);
      if (express) {
        message = t('Purchase requests rose from 83 to 100. Check the order IDs to see whether each order appears exactly once.',
          '購入リクエストは83件から100件に増えました。全注文を1回ずつ計測できたかは件数だけでは判断できません。');
      } else if (spec) {
        message=t('The second capture restores eVar155 and sends event160 once. Check the QA panel for value changes that field counts miss.',
          '修正後は eVar155 を追加し、event160 の送信を1回にしました。件数に表れない値の変更は上の仕様照合で確認できます。');
      } else if (example) {
        message = t('Sample checkout · The number of possible repeats fell by one. We detected eVar4 only before the fix and eVar9 only after. Was that switch intentional?',
          '購入サンプル · 重複候補は1件減りました。eVar4は修正前のみ、eVar9は修正後のみ検出しました。意図した変更か確認しましょう。');
      } else {
        message = t('Recognized field and event names by service · Before only '+missing+' · After only '+added+'.',
          'サービス別に項目名とイベント名を比較しました。修正前のみ検出したものは'+missing+'件、修正後のみ検出したものは'+added+'件です。');
        if (!captures.before.data.matches || !captures.after.data.matches) {
          message = t('At least one capture has no matching requests. Verify the recorded steps and supported paths.',
            '片方または両方に対象通信がありません。記録した操作と対応パスを確認してください。');
        }
        if (partial) message += t(' Some payloads were read only in part. Unread fields can appear on just one side even when sent in both.',
          ' 一部の送信内容を解析できませんでした。両方で送信した項目でも片方だけに表示される場合があります。');
      }
      drawServices();
      drawList();
    } else if (captures.before.data || captures.after.data) {
      message = captures.before.data
        ? t('A is ready. Add the HAR file recorded after the fix to B to compare the two.', '修正前のAを読み込みました。Bに修正後のHARを追加してください。')
        : t('B is ready. Add the HAR file recorded before the fix to A to compare the two.', '修正後のBを読み込みました。Aに修正前のHARを追加してください。');
    }
    get('status').textContent = message;
  }

  function update() {
    const {before,after} = captures;
    result = before.data && after.data ? compare(before.data,after.data) : null;
    page = 0;
    filter = 'all';
    get('changed').checked = true;
    render();
  }
  function fromHAR(archive,source) {
    const analysis = analyze(archive);
    return {analysis,source,data:totals(analysis)};
  }
  function reset(source) {
    const pair = source==='express' ? expressExample(window.OrderSample)
      : source==='spec' ? window.HarQA.sample()
      : source==='sample' ? repeatExample() : [];
    slots.forEach((side,i)=>{
      captures[side] = pair[i] ? fromHAR(pair[i],source) : {};
      get(side+'-file').value = '';
    });
    view = source ? homeView : 'compare';
    update();
  }
  async function load(side,files) {
    // Switching to a local capture invalidates both sides of a built-in example.
    const file = files?.[0], count = files?.length;
    if (['sample','express','spec'].includes(captures.before.source)) reset();
    view = 'compare';
    const task = {source:'loading'};
    captures[side] = task;
    get(side+'-file').value = '';
    if (count !== 1 || !/\.har$/i.test(file?.name)) task.error = 'file';
    else if (file.size > maxFile) task.error = 'size';
    update();
    if (task.error) return;
    try {
      const raw = await file.text();
      if (captures[side]!==task) return;
      captures[side] = fromHAR(JSON.parse(raw.replace(/^\uFEFF/,'')),'local');
      // Detect the first capture, then switch to comparison once both are present.
      view = captures.before.data && captures.after.data ? 'compare' : side;
    } catch (error) {
      if (captures[side]!==task) return;
      task.error = error?.message==='rows' ? 'rows' : 'invalid';
    }
    update();
  }
  for (const side of slots) {
    get('inspect-'+side).addEventListener('click',()=>{
      if (captures[side].data) { view = side; drawView(); }
    });
    const input = get(side+'-file'), drop = get(side);
    get(side+'-choose').addEventListener('click',()=>input.click());
    input.addEventListener('change',()=>{ if (input.files.length) return load(side,input.files); });
    drop.addEventListener('dragover',e=>{ e.preventDefault(); drop.dataset.drag = 'true'; });
    drop.addEventListener('dragleave',()=>{ drop.dataset.drag = 'false'; });
    drop.addEventListener('drop',e=>{
      e.preventDefault();
      drop.dataset.drag = 'false';
      return load(side,e.dataTransfer.files);
    });
  }
  for (const type of ['drop','dragover']) document.addEventListener(type,e=>e.preventDefault());
  for (const key of ['all',...kinds]) get(key).addEventListener('click',()=>{
    if (!result) return;
    filter = key;
    page = 0;
    drawList();
  });
  for (const delta of [-1,1]) get(delta===1?'next':'prev').addEventListener('click',()=>{
    if (!result) return;
    page += delta;
    drawList();
    get('fields').scrollIntoView({block:'start'});
  });
  get('changed').addEventListener('change',()=>{ if (result) { page=0; drawList(); } });
  get('compare').addEventListener('click',()=>{view='compare';drawView();});
  get('demo').addEventListener('click',()=>reset('sample'));
  get('express').addEventListener('click',()=>reset('express'));
  if (window.HarQA) get('spec').addEventListener('click',()=>{
    document.getElementById('har-scope').value='auto';
    reset('spec');
  });
  get('clear').addEventListener('click',()=>reset());
  document.addEventListener('lab:language',render);
  window.addEventListener('pagehide',()=>reset());
  reset(location.hash==='#express' ? 'express' : location.hash==='#spec' && window.HarQA ? 'spec' : 'sample');
})();
