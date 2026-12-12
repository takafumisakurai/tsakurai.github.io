(() => {
  'use strict';
  const MAX_FILE = 8 * 1024 * 1024;
  const MAX_ROWS = 10000;
  const MAX_BODY = 128 * 1024;
  const MAX_PARAMETERS = 512;
  const MAX_FIELDS = 48;
  const PAGE_SIZE = 8;
  const products = {aa:'Analytics', edge:'Web SDK', target:'Target'};
  const isObject = obj => !!obj && typeof obj === 'object' && !Array.isArray(obj);
  const has = (obj, key) => isObject(obj) && Object.hasOwn(obj,key);
  const eventNames = new Set(['purchase','prodView','scOpen','scAdd','scRemove','scView','scCheckout']);
  const eventCode = s => /^event(?:[1-9]\d{0,2}|1000)$/.test(s);
  const sample = () => {
    function row(offset, time, status, path, body) {
      const request = {url:'https://demo.example' + path,method:body ? 'POST' : 'GET'};
      if (body) request.postData = {text:typeof body === 'string' ? body : JSON.stringify(body)};
      return {startedDateTime:new Date(1700000000000 + offset).toISOString(),time,request,response:{status}};
    }
    const purchase = 'events=purchase,event12&v4=standard&c2=receipt&products=%3BSKU1%3B1%3B42';
    return {log:{entries:[
      row(0,64,200,'/receipt'),
      row(38,260,200,'/rest/v1/delivery?client=demo',{execute:{mboxes:[{name:'receipt'}]}}),
      row(102,141,200,'/b/ss/lab/1/JS-2/s1?pageName=checkout&v4=standard&c2=cart&events=scCheckout'),
      row(380,285,200,'/ee/v1/interact?configId=example',{events:[{xdm:{
        web:{webPageDetails:{pageViews:{value:1}}},commerce:{purchases:{value:1}},productListItems:[{SKU:'SKU1'}]
      }}]}),
      row(620,128,200,'/b/ss/lab/1/JS-2/s2',purchase),
      row(702,115,200,'/b/ss/lab/1/JS-2/s3',purchase),
      row(822,195,503,'/ee/v1/collect?configId=example',{events:[{xdm:{web:{webInteraction:{type:'other'}}},
        data:{__adobe:{analytics:{events:'event20',eVar2:'receipt'}}}}]})
    ]}};
  };

  function endpoint(url) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
    const path = url.pathname;
    if (/^\/b\/ss\/[^/]+(?:\/|$)/.test(path)) return 'aa';
    if (/^\/ee\/(?:[a-z0-9_-]+\/)?v1\/(?:interact|collect)\/?$/i.test(path)) return 'edge';
    if (/^\/rest\/v1\/delivery\/?$/.test(path) &&
      (/(^|\.)tt\.omtrdc\.net$/i.test(url.hostname) || url.searchParams.has('client'))) return 'target';
  }

  // Rebuild field names from a closed vocabulary. No input values, arbitrary key
  // names, hosts, identifiers, dates or raw payloads are passed to the renderer.
  function inspectRequest(request, url, kind) {
    const names = new Set();
    let partial = false;
    function add(name) {
      if (names.size < MAX_FIELDS) names.add(name);
      else if (!names.has(name)) partial = true;
    }
    function variable(name, value) {
      if (name.length > 20) return;
      const match = /^(v|eVar|c|prop)([1-9]\d{0,2})$/.exec(name);
      if (match) {
        const prop = match[1] === 'prop' || match[1] === 'c';
        const index = Number(match[2]);
        if (index <= (prop ? 75 : 250)) add((prop ? 'prop' : 'eVar') + index);
      } else if (name === 'events' || name === 'ev') {
        add('events');
        if (typeof value !== 'string') return;
        const tokens = value.split(',',MAX_PARAMETERS + 1);
        if (tokens.length > MAX_PARAMETERS) partial = true;
        for (const token of tokens.slice(0,MAX_PARAMETERS)) {
          const code = token.split(/[:=]/,1)[0].trim();
          if (eventNames.has(code) || eventCode(code)) add(code);
        }
      } else if (['pageName','products','purchaseID','channel','pe','linkType','currencyCode'].includes(name)) add(name);
    }
    function fields(obj) {
      if (!isObject(obj)) return;
      const keys = Object.keys(obj);
      if (keys.length > MAX_PARAMETERS) partial = true;
      for (const key of keys.slice(0,MAX_PARAMETERS)) variable(key,obj[key]);
    }
    function edgeEvent(event) {
      if (!isObject(event)) { partial = true; return; }
      const xdm = event.xdm;
      if (isObject(xdm)) {
        add('xdm');
        for (const path of ['eventType','web.webPageDetails','web.webInteraction','commerce.purchases',
          'commerce.order','commerce.productViews','commerce.productListAdds','commerce.checkouts','productListItems']) {
          const parts = path.split('.');
          const obj = parts.length === 1 ? xdm : xdm[parts[0]];
          if (has(obj,parts[parts.length-1])) add('xdm.' + path);
        }
        const analytics = xdm._experience?.analytics;
        if (isObject(analytics)) {
          add('xdm._experience.analytics');
          fields(analytics.customDimensions?.eVars);
          fields(analytics.customDimensions?.props);
          for (let n=1; n<=901; n+=100) {
            const group = analytics['event'+n+'to'+(n+99)];
            if (!isObject(group)) continue;
            for (let e=n; e<n+100; e++) if (has(group,'event'+e)) add('event'+e);
          }
        }
      }
      const data = event.data?.__adobe?.analytics;
      if (isObject(data)) {
        add('data.__adobe.analytics');
        fields(data);
      }
    }
    function decodeBody(body) {
      let obj;
      try { obj = JSON.parse(body); } catch (_) { partial = true; return; }
      if (!isObject(obj)) { partial = true; return; }
      if (kind === 'edge') {
        if (Array.isArray(obj.events)) {
          if (obj.events.length > 100) partial = true;
          for (const event of obj.events.slice(0,100)) edgeEvent(event);
        } else if (has(obj,'event')) edgeEvent(obj.event);
        else edgeEvent(obj);
      } else if (kind === 'target') {
        for (const key of ['execute','prefetch']) {
          for (const field of ['mboxes','pageLoad','views']) {
            if (has(obj[key],field)) add(key + '.' + field);
          }
        }
        if (has(obj,'notifications')) add('notifications');
      } else fields(obj);
    }
    // Bounded parsing protects the UI even when a single entry has a very
    // large POST body. The comparison key exists only during this analysis.
    function pairs(params) {
      if (!Array.isArray(params)) return '';
      if (params.length > MAX_PARAMETERS) { partial = true; return ''; }
      const pairs = new URLSearchParams();
      let length = 0;
      for (const pair of params) {
        if (typeof pair?.name !== 'string' || typeof pair.value !== 'string') { partial = true; continue; }
        length += pair.name.length + pair.value.length;
        if (length > MAX_BODY) { partial = true; return ''; }
        pairs.append(pair.name,pair.value);
      }
      return pairs.toString();
    }
    function form(text) {
      if (!text) return [];
      if (text.length > MAX_BODY || text.split('&',MAX_PARAMETERS+1).length > MAX_PARAMETERS) {
        partial = true;
        return [];
      }
      const params = new URLSearchParams(text);
      if (kind === 'aa') {
        let nested = false;
        for (const [key, value] of params) {
          if (key === 'c.' || key === 'cid.') nested = true;
          else if (key === '.c' || key === '.cid') nested = false;
          else if (!nested) variable(key,value);
        }
      }
      if (kind === 'edge') params.delete('requestId');
      if (kind === 'aa') params.delete('t');
      return [...params];
    }
    const query = form(url.search || pairs(request.queryString));
    const post = request.postData;
    let body = '';
    if (request.method === 'POST') {
      if (typeof post?.text === 'string' && post.text.length > MAX_BODY) partial = true;
      else if (post?.encoding === 'base64') partial = true;
      else {
        body = typeof post?.text === 'string' && post.text ? post.text : pairs(post?.params);
        if (!body || body.length > MAX_BODY) partial = true;
        else if (kind === 'aa' && !body.trimStart().startsWith('{')) form(body);
        else decodeBody(body);
      }
    }
    const path = kind === 'aa' ? url.pathname.replace(/\/s\d+\/?$/,'') : url.pathname;
    const key = !partial && names.size && (body || query.length)
      ? JSON.stringify([request.method,url.origin,path,query,body]) : null;
    return {fields:[...names],partial,key};
  }

  function analyze(archive) {
    const entries = archive?.log?.entries;
    if (!Array.isArray(entries)) throw new Error('invalid');
    if (entries.length > MAX_ROWS) throw new Error('rows');
    const rows = [];
    entries.forEach((entry,i) => {
      const request = entry?.request;
      if (!['GET','POST'].includes(request?.method) || typeof request.url !== 'string' || request.url.length > MAX_BODY) return;
      let url;
      try { url = new URL(request.url); } catch (_) { return; }
      const kind = endpoint(url);
      if (!kind) return;
      const status = entry.response?.status;
      const code = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
      const time = Number.isFinite(entry.time) && entry.time >= 0 && entry.time <= 86400000 ? Math.round(entry.time) : null;
      const start = typeof entry.startedDateTime === 'string' && entry.startedDateTime.length <= 64 &&
        /^\d{4}-\d{2}-\d{2}T/.test(entry.startedDateTime) ? Date.parse(entry.startedDateTime) : NaN;
      rows.push({id:i+1,kind,method:request.method,code,time,start:Number.isFinite(start) ? start : null,
        ...inspectRequest(request,url,kind)});
    });
    rows.sort((a,b)=>(a.start ?? Infinity) - (b.start ?? Infinity) || a.id-b.id);
    const origin = rows[0]?.start;
    const previous = new Map();
    for (const row of rows) {
      const {key,start} = row;
      delete row.key;
      delete row.start;
      row.offset = start === null ? null : start - origin;
      if (key && row.offset !== null) {
        const last = previous.get(key);
        if (last && row.offset - last.offset <= 1000) row.repeat = last.id;
        previous.set(key,row);
      }
      row.flagged = row.code === null || row.code >= 400 || !!row.repeat;
    }
    return {total:entries.length,rows};
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {analyze,sample,maxFile:MAX_FILE};
    return;
  }
  // Share the bounded, redacting parser with the comparison page only.
  if (document.getElementById('har-diff')) {
    window.HarCapture = Object.freeze({analyze,sample,maxFile:MAX_FILE});
    return;
  }
  const el = id => document.getElementById('har-' + id);
  const text = (en,ja) => window.LabUI.text(en,ja);
  const node = (tag,value,cls) => {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (cls) item.className = cls;
    return item;
  };
  const errors = {
    file:['Select a single .har file.','拡張子が .har のファイルを1つ選んでください。'],
    size:['Choose a smaller capture, up to 8 MiB.','8 MiB以内のファイルを選んでください。'],
    rows:['Choose a capture with 10,000 or fewer entries.','通信が10,000件以内のファイルを選んでください。'],
    invalid:['Could not read HAR data. Check that the file is JSON with a log.entries array.','HARを読み込めませんでした。JSON形式で log.entries 配列を含むことを確認してください。']
  };
  const number = n => String(n).padStart(2,'0');
  function ms(n) {
    return n === null ? '—' : n < 1000 ? n+' ms' : n < 60000 ? (n/1000).toFixed(2)+' s' :
      n < 3600000 ? Math.round(n/60000)+' min' : n < 86400000 ? Math.round(n/3600000)+' h' : Math.round(n/86400000)+' d';
  }
  const filters = ['all',...Object.keys(products)];
  let revision = 0, state = 'empty', result = null, issue, active = 'all', page = 0, opened;
  function detail(row) {
    const panel = node('div',undefined,'har-detail');
    panel.id = 'har-details-'+row.id;
    const names = node('div'), notes = node('div');
    names.append(node('h3',text('Recognized fields and events','検出した項目とイベント')));
    if (row.fields.length) {
      const list = node('ul');
      for (const field of row.fields) list.append(node('li',field));
      names.append(list);
    } else names.append(node('p',text('No supported field names found.','対象の項目名は見つかりませんでした。')));
    if (row.partial) names.append(node('p',text('Part of the request was missing or skipped.','送信内容の一部が未記録、または解析対象外です。')));
    notes.append(node('h3',text('What to check','確認のポイント')));
    if (row.repeat) notes.append(node('p',text('Matches #'+number(row.repeat)+' within one second. Check for a retry or a second trigger.','1秒以内に #'+number(row.repeat)+' と同じ送信内容を検出しました。再試行やイベントの二重発火を確認します。')));
    if (row.code === null) notes.append(node('p',text('No usable HTTP status. Check the capture for a canceled or blocked request.','HTTPステータスは不明です。通信のキャンセルやブロックの有無を確認します。')));
    else if (row.code >= 400) notes.append(node('p',row.code < 500
      ? text('Check the request settings and whether the endpoint accepted this format.','リクエストの設定と、送信先が受け付ける形式を確認します。')
      : text('The server returned an error. Check service availability and any later retries.','サーバーエラーです。サービスの稼働状況と、その後の再試行を確認します。')));
    else if (row.code >= 300) notes.append(node('p',text('Check whether the response led to another request.','続いて別の通信が発生したか確認します。')));
    else if (!row.repeat) notes.append(node('p',text('Match the field names to your test action. Confirm processing in the destination product.','テスト操作と項目名を照合し、送信先の製品で処理結果を確認します。')));
    notes.append(node('p',text('Start from first match','最初の対象通信からの経過')+' · '+ms(row.offset)));
    panel.append(names,notes);
    return panel;
  }
  function line(row,first,span) {
    const button = node('button',undefined,'har-row');
    button.type = 'button';
    button.dataset.kind = row.kind;
    const service = node('span');
    service.append(node('b',products[row.kind]),node('small',row.method));
    const code = node('span',row.code ?? '—', row.code === null || row.code >= 400 ? 'fault' : row.code >= 300 ? 'review' : 'good');
    const track = node('span',undefined,'har-track');
    track.setAttribute('aria-hidden','true');
    if (row.offset !== null && row.time !== null) {
      const bar = node('span');
      bar.style.left = 'min(calc(100% - 3px),'+ ((row.offset-first)/span*100)+'%)';
      bar.style.width = row.time/span*100+'%';
      track.append(bar);
    }
    const flags = [];
    if (row.repeat) flags.push(text('Repeat?','重複候補'));
    if (row.code === null) flags.push(text('Unknown','応答不明'));
    else if (row.code >= 400) flags.push(text('Error','エラー'));
    const flag = node('span',flags.join(' · ') || '—','har-flag '+ (row.code === null || row.code >= 400 ? 'fault' : 'review'));
    button.append(node('span',number(row.id),'num'),service,code,track,node('span',ms(row.time),'har-latency'),flag,node('span','','arrow'));
    const panel = detail(row);
    panel.hidden = opened !== row.id;
    button.setAttribute('aria-expanded',String(!panel.hidden));
    button.setAttribute('aria-controls',panel.id);
    button.addEventListener('click',()=>{
      const open = panel.hidden;
      if (opened !== null) {
        const old = el('details-'+opened);
        if (old) {
          old.hidden = true;
          old.previousElementSibling.setAttribute('aria-expanded','false');
        }
      }
      opened = open ? row.id : null;
      panel.hidden = !open;
      button.setAttribute('aria-expanded',String(open));
    });
    el('list').append(button,panel);
  }
  function drawList(selectFirst) {
    const flaggedOnly = el('flag').checked;
    for (const product of filters) el(product).setAttribute('aria-pressed',String(active === product));
    const filtered = result.rows.filter(row=>(active === 'all' || row.kind === active) && (!flaggedOnly || row.flagged));
    const from = page*PAGE_SIZE;
    const rows = filtered.slice(from,from+PAGE_SIZE);
    if (selectFirst) opened = (rows.find(row=>row.flagged) || rows[0])?.id ?? null;
    el('list').replaceChildren();
    el('count').textContent = (rows.length ? (from+1)+'–'+(from+rows.length)+' / ' : '') + filtered.length + text(' requests','件');
    let span = 0;
    const first = rows[0]?.offset;
    for (const row of rows) if (row.offset !== null && row.time !== null) span = Math.max(span,row.offset-first+row.time);
    el('axis').replaceChildren(node('span',span ? '0' : '—'),node('span',span ? ms(span) : ''));
    for (const row of rows) line(row,first,span || 1);
    if (!rows.length) el('list').append(node('p',text('No matches. Try another filter.','該当する通信がありません。条件を変更してください。'),'har-empty'));
    el('pages').hidden = filtered.length <= PAGE_SIZE;
    el('position').textContent = (page+1)+' / '+Math.ceil(filtered.length/PAGE_SIZE);
    el('prev').disabled = !page;
    el('next').disabled = from+rows.length >= filtered.length;
  }
  function render(reset = false) {
    el('error').hidden = !issue;
    el('error').textContent = issue ? text(...errors[issue]) : '';
    el('results').hidden = !result?.rows.length;
    el('status').textContent = state === 'loading' ? text('Reading locally…','ブラウザ内で読み込み中…')
      : state === 'empty' && !issue ? text('Cleared. Load the sample or select a file.','クリアしました。サンプルまたはファイルを選んでください。') : '';
    el('totals').replaceChildren();
    el('list').replaceChildren();
    if (!result) return;
    const {rows,total} = result;
    el('status').textContent = (state === 'sample' ? text('Sample checkout','サンプル購入') : text('Local file','ローカルファイル')) + ' · ' +
      text(rows.length+' of '+total+' entries matched Adobe request patterns.',total+'件のうち'+rows.length+'件がAdobeの通信パターンに一致しました。');
    if (!rows.length) return;
    function totalItem(label,count) {
      const item = node('div');
      item.append(node('dt',label),node('dd',String(count)));
      el('totals').append(item);
    }
    totalItem(text('Requests','対象通信'),rows.length);
    totalItem(text('Repeats?','重複候補'),rows.filter(r=>r.repeat).length);
    totalItem(text('HTTP errors','HTTPエラー'),rows.filter(r=>r.code >= 400).length);
    totalItem(text('No status','応答不明'),rows.filter(r=>r.code === null).length);
    drawList(reset);
  }
  function replace(next,analysis = null,error = null) {
    revision++;
    state = next;
    result = analysis;
    issue = error;
    el('file').value = '';
    el('flag').checked = false;
    active = 'all';
    page = 0;
    opened = null;
    render(true);
  }
  async function load(files) {
    const file = files?.[0];
    if (files?.length !== 1 || !/\.har$/i.test(file?.name)) return replace('empty',null,'file');
    if (file.size > MAX_FILE) return replace('empty',null,'size');
    replace('loading');
    const token = revision;
    try {
      const contents = await file.text();
      if (revision !== token) return;
      const parsed = analyze(JSON.parse(contents.replace(/^\uFEFF/,'')));
      replace('local',parsed);
    } catch (error) {
      if (revision === token) replace('empty',null,error?.message === 'rows' ? 'rows' : 'invalid');
    }
  }
  el('choose').addEventListener('click',()=>el('file').click());
  el('file').addEventListener('change',()=>{ if (el('file').files.length) return load(el('file').files); });
  el('demo').addEventListener('click',()=>replace('sample',analyze(sample())));
  el('clear').addEventListener('click',()=>replace('empty'));
  for (const kind of filters) el(kind).addEventListener('click',()=>{
    if (!result) return;
    active = kind;
    page = 0;
    drawList(true);
  });
  el('flag').addEventListener('change',()=>{ if (result) { page = 0; drawList(true); } });
  for (const delta of [-1,1]) el(delta === 1 ? 'next' : 'prev').addEventListener('click',()=>{
    if (!result) return;
    page += delta;
    drawList(true);
    el('results').scrollIntoView({block:'start'});
  });
  // Keep accidental file drops outside the panel from replacing this page.
  for (const type of ['dragover','drop']) document.addEventListener(type,e=>e.preventDefault());
  const drop = el('drop');
  drop.addEventListener('dragover',e=>{ e.preventDefault(); drop.dataset.drag = 'true'; });
  drop.addEventListener('dragleave',()=>{ drop.dataset.drag = 'false'; });
  drop.addEventListener('drop',e=>{
    e.preventDefault();
    drop.dataset.drag = 'false';
    return load(e.dataTransfer.files);
  });
  document.addEventListener('lab:language',()=>render());
  window.addEventListener('pagehide',()=>{ if (state==='local' || state==='loading') replace('empty'); });
  replace('sample',analyze(sample()));
})();
