// Kinu Market · inferred components versus known test identities.
(() => {
  'use strict';

  // Each store has 100 members and no links to any other store. Reusing the
  // union-find arrays makes the exact computation feasible on small devices.
  const batch = 100, width = 5, capacity = batch * width;
  const pairs = n => n * (n - 1) / 2;
  function resolve(n, shared, reset, policy, random) {
    // One byte per account per field, regardless of the number of edges.
    const status = new Uint8Array(n), evidence = new Uint8Array(n), group = new Uint8Array(n);
    const parent = new Uint16Array(capacity);
    const size = new Uint16Array(capacity), accounts = new Uint16Array(capacity);
    function find(i) {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    }
    function join(a, b) {
      a = find(a); b = find(b);
      if (a === b) return;
      if (size[a] < size[b]) [a, b] = [b, a];
      parent[b] = a;
      size[a] += size[b];
      accounts[a] += accounts[b];
    }
    const bins = [0, 0, 0, 0, 0];
    let components = 0, predicted = 0, tp = 0, largest = 0, lost = 0, collisions = 0;
    let affected = 0, suspect = 0;
    for (let start = 0; start < n; start += batch) {
      const count = Math.min(n - start, batch);
      for (let j = 0; j < count * width; j++) {
        parent[j] = j;
        size[j] = 1;
        accounts[j] = +(j % width === 0);
      }
      for (let j = 0; j < count; j++) {
        const i = j * width;
        join(i, i + 1); // CRM ↔ email hash
        join(i, i + 2); // CRM ↔ signed-in app
        join(i + 2, i + 3); // app ↔ device
        const deleted = random() < reset;
        const conflict = random() < shared && j > 0;
        // The test label assigns the current browser to its latest signed-in
        // member. A new cookie has no sign-in on file, even after sharing.
        if (deleted) { evidence[start + j] = 1; lost++; continue; }
        if (conflict) {
          evidence[start + j] = 2;
          collisions++;
          if (policy === 'exclude') continue;
          if (policy === 'all') join(i + 4, i - width);
        }
        join(i, i + 4);
      }
      for (let j = 0; j < count * width; j++) {
        if (j % width === 0) {
          // The first four nodes are always together. The browser adds four
          // true pairs iff it joins the same component as the member.
          const index = start + j / width, root = find(j);
          const split = root !== find(j + 4);
          group[index] = accounts[root];
          status[index] = +(accounts[root] > 1) + 2 * split;
          tp += pairs(width - 1) + (split ? 0 : width - 1);
        }
        if (parent[j] !== j) continue;
        components++;
        predicted += pairs(size[j]);
        const k = accounts[j];
        bins[k === 0 ? 0 : k === 1 ? 1 : k <= 4 ? 2 : k < 10 ? 3 : 4]++;
        largest = Math.max(largest, k);
        if (k >= 2) affected += k;
        if (k >= 10) suspect++;
      }
    }
    return {status, evidence, group, components, largest, affected, suspect, bins, lost, collisions, tp,
      fp:predicted - tp, fn:n * pairs(width) - tp, precision:tp / predicted,
      recall:tp / (n * pairs(width))};
  }
  // Stable counting sort keeps the grouped map reversible at full scale.
  function layout(status, grouped) {
    const counts = [0,0,0,0];
    for (let i=0;i<status.length;i++) counts[status[i]]++;
    if (!grouped) return {counts, pixels:status, member:i=>i, cell:i=>i};
    let offset = 0;
    const offsets = counts.map(n => { const from=offset; offset+=n; return from; });
    const index = new Uint32Array(status.length), lookup = new Uint32Array(status.length);
    const pixels = new Uint8Array(status.length);
    for (let i=0;i<status.length;i++) {
      const k = offsets[status[i]]++;
      index[k] = i;
      lookup[i] = k;
      pixels[k] = status[i];
    }
    return {counts, pixels, member:i=>index[i], cell:i=>lookup[i]};
  }
  const colors = ['#c6d2ed', '#cf5860', '#4d37cc', '#904790'];
  const rgb = colors.map(hex => [1,3,5].map(i => parseInt(hex.slice(i, i+2), 16)));
  function mapView(canvas) {
    // Draw one point per account. The vertex index gives its position, so
    // only the measured status byte needs to cross the CPU/GPU boundary.
    const gl = canvas.getContext('webgl2', {antialias:false, preserveDrawingBuffer:true});
    if (!gl) {
      const context = canvas.getContext('2d');
      return statuses => {
        if (!context) return;
        const pixels = context.createImageData(canvas.width, canvas.height);
        for (let i = 0; i < statuses.length; i++) {
          pixels.data.set(rgb[statuses[i]], 4 * i);
          pixels.data[4 * i + 3] = 255;
        }
        context.putImageData(pixels, 0, 0);
      };
    }
    const program = gl.createProgram();
    function shader(type, code) {
      const codeObject = gl.createShader(type);
      gl.shaderSource(codeObject, '#version 300 es\n' + code);
      gl.compileShader(codeObject);
      gl.attachShader(program, codeObject);
      gl.deleteShader(codeObject);
    }
    shader(gl.VERTEX_SHADER, `
      layout(location=0) in float state;
      uniform int cols;
      uniform int rows;
      uniform vec3 palette[4];
      out vec3 shade;
      void main(){
        float x = (float(gl_VertexID % cols) + .5) / float(cols);
        float y = (float(gl_VertexID / cols) + .5) / float(rows);
        gl_Position = vec4(2.0*x - 1.0, 1.0 - 2.0*y, 0.0, 1.0);
        gl_PointSize = 1.0;
        shade = palette[int(state)];
      }`);
    shader(gl.FRAGMENT_SHADER, `
      precision highp float;
      in vec3 shade;
      out vec4 outColor;
      void main(){outColor = vec4(shade,1.0);}`);
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.uniform3fv(gl.getUniformLocation(program, 'palette[0]'), rgb.flat().map(x=>x/255));
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 1, gl.UNSIGNED_BYTE, false, 0, 0);
    function paint(statuses) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1i(gl.getUniformLocation(program, 'cols'), canvas.width);
      gl.uniform1i(gl.getUniformLocation(program, 'rows'), canvas.height);
      gl.bufferData(gl.ARRAY_BUFFER, statuses, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, statuses.length);
    }
    paint.release = () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
    return paint;
  }
  const person = index => 'P' + String(index + 1).padStart(5,'0');
  function drawDetail(graph, i, policy, t) {
    const old = graph.evidence[i] === 2, deleted = graph.evidence[i] === 1;
    const prior = old && policy === 'all', current = !deleted && !(old && policy === 'exclude');
    const active = '#4d37cc', absent = '#9aa9bc';
    const line = (a,b,c,d,stroke) => `<path d="M${a},${b} L${c},${d}" stroke="${stroke}" stroke-width="2" ${stroke===absent?'stroke-dasharray="4 4"':''}/>`;
    const box = (x,y,label,stroke=active) => `<rect x="${x-46}" y="${y-16}" width="92" height="32" rx="5" fill="white" stroke="${stroke}"/>
      <text x="${x}" y="${y+5}" text-anchor="middle" font-size="14" fill="#10274e">${label}</text>`;
    return `<svg aria-hidden="true" viewBox="0 0 330 184" style="width:100%;max-height:230px">
      ${line(54,93,54,24,active)}${line(54,93,54,160,active)}${line(54,160,165,160,active)}
      ${line(54,93,277,93,current ? active:absent)}
      ${old ? line(277,93,277,24,prior?colors[1]:absent)+box(277,24,person(i-1),prior?colors[1]:absent):''}
      ${box(54,24,t('Email hash','ハッシュ値'))}${box(54,93,person(i))}
      ${box(54,160,t('App ID','アプリID'))}${box(165,160,t('Device','端末ID'))}${box(277,93,'ECID',current?active:absent)}
    </svg>
    <p class="small">${deleted ? t('After a cookie reset, no login record links this browser to a member.', 'Cookieの再発行後、ブラウザと会員を結ぶ記録がありません。') :
      old ? t(`${person(i-1)} signed out, then ${person(i)} signed in on this browser.`,`${person(i-1)} のログアウト後に ${person(i)} が同じブラウザでログインしました。`) :
      t('Only one account has signed in on this browser.','このブラウザで確認できた会員は1人です。')}
      ${t(`CRM IDs in this group: ${graph.group[i]}. Dashed lines indicate inactive links. The diagram shows direct links only.`,
        `このグループには会員IDが${graph.group[i]}件あります。破線は未接続です。図には直接のリンクのみ表示しています。`)}</p>`;
  }

  function render(root, ctx) {
    const {t, fmt, metrics, state:s, orders, shared, rng} = ctx;
    s.grouped ??= true;
    s.n ??= 20000; s.chance ??= 35; s.reset ??= 10; s.policy ??= 'all';
    const order = orders.find(o => o.id === shared.orderId);
    if (order && order.id !== s.order) {
      s.i = Number(order.person.slice(1)) - 1;
      s.order = order.id;
    }
    const select = (name, label, items) => `<label>${label}<select data-id-setting="${name}">${items.map(([key, text]) =>
      `<option value="${key}" ${s[name] === key ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`;
    const labels = [t('Together','正常'),t('Merged','誤統合'),t('Split','分断'),t('Both','両方')];
    root.innerHTML = `<div class="stack">
      <div class="controls">
      ${select('n',t('Members','会員数'),[20000,100000,1000000].map(n => [n,fmt(n)]))}
      ${select('chance',t('Shared browser','ブラウザ共有率'),[0,5,15,35,80,100].map(v => [v,v+'%']))}
      ${select('reset',t('Cookie reset','Cookie再発行率'),[0,5,10,30,50,100].map(v => [v,v+'%']))}
      ${select('policy',t('Link policy','紐付けルール'),[
        ['all', t('All sign-ins','全ログインを採用')],
        ['latest', t('Latest only','最後の会員だけ採用')],
        ['exclude', t('Exclude shared','共有ブラウザを除外')]])}
      </div>
      <div id="id-totals" aria-live="polite"></div>
      <div class="grid2">
        <section class="panel stack">
          <h2>${t('Account map','会員ごとの統合結果')}</h2>
          <p class="muted small">${t('Each point is one member. Select a point or enter the member number to inspect links.','1つの点が会員1人を表します。点を選ぶか、会員番号を入力すると、IDのつながりを確認できます。')}</p>
          <div style="position:relative;align-self:center">
            <canvas style="width:100%;display:block;cursor:crosshair;image-rendering:pixelated" role="img"></canvas>
            <span id="id-cursor" style="position:absolute;border:2px solid #211b40;box-shadow:0 0 0 2px white;border-radius:50%;height:12px;width:12px;transform:translate(-50%,-50%);pointer-events:none"></span>
          </div>
          <div id="id-legend" class="row small"></div>
          <label class="small"><input type="checkbox" id="id-grouped" ${s.grouped?'checked':''}> ${t('Group points by outcome','判定結果ごとに点を並べる')}</label>
        </section>
        <section class="panel stack">
          <h2>${t('Inspect a member','会員のリンクを確認')}</h2>
          <div class="row">
            <label>${t('Member no.','会員番号')} <input style="width:8.5em" id="id-person" type="number" min="1" step="1"></label>
            <button id="id-conflict">${t('Next shared browser','次の共有例')}</button>
          </div>
          <div id="id-detail" aria-live="polite"></div>
          <button id="id-open"></button>
        </section>
      </div>
      <section class="panel stack">
        <h2>${t('Why does the headcount differ?','推定人数がずれる理由')}</h2>
        <div id="id-explain"></div>
        <div class="table-wrap" id="id-size"></div>
        <details><summary>${t('How this graph is scored','IDの統合精度を評価する方法')}</summary>
          <p>${t('The first 20,000 IDs use the experiment cohort. Larger runs add simulated members. Each group of 100 is isolated. Within it, a shared browser also links to the previous member. Resetting a cookie clears both links. The email hash, app ID and device ID always link to the CRM ID.','先頭2万人には実験と同じ会員IDを使用し、それ以降は架空の会員を追加します。100人ごとに独立したグループを作ります。共有ブラウザには直前の会員の履歴も残り、Cookie再発行で両者のリンクが消えます。メールアドレスのハッシュ値、アプリID、端末IDは常に会員IDにひも付けます。')}</p>
          <p>${t('Ground truth assigns the current ECID to the latest member even after a reset. This assumption favors the latest-login rule and cannot establish who actually used a device. Count every unordered ID pair connected by any path. Precision = TP / (TP + FP), recall = TP / (TP + FN).','正解データでは、Cookieの再発行後も、現在のECIDは最後にログインした会員のものと仮定します。この設定では最後のログインを採用する方式が有利になりますが、端末を実際に使った人までは特定できません。経路でつながるIDの組を順序にかかわらず一度ずつ数え、適合率 = TP / (TP + FP)、再現率 = TP / (TP + FN) とします。')}</p>
          <p id="id-pairs" class="mono"></p>
        </details>
      </section></div>`;
    const get = id => root.querySelector('#id-' + id);
    const canvas = root.querySelector('canvas'), paint = mapView(canvas);
    const byPerson = new Map(orders.map(o => [o.person,o]));
    let graph, map;
    function locate(i) {
      const cell = map.cell(i);
      get('cursor').style.left = ((cell % canvas.width + 0.5) / canvas.width * 100) + '%';
      get('cursor').style.top = ((Math.floor(cell / canvas.width) + 0.5) / canvas.height * 100) + '%';
    }
    function redraw() {
      map = layout(graph.status,s.grouped);
      paint(map.pixels);
      get('legend').innerHTML = labels.map((name,i)=>
        `<span><span style="color:${colors[i]}" aria-hidden="true">■</span> ${name} ${fmt(map.counts[i])}</span>`).join('');
    }
    function inspect(i) {
      i = s.i = Math.min(s.n-1,Math.max(0,Math.round(i)));
      locate(i);
      get('person').value = i+1;
      get('detail').innerHTML = `<span class="pill">${person(i)} · ${labels[graph.status[i]]}</span>${drawDetail(graph,i,s.policy,t)}`;
      const selected = order?.person === person(i) ? order : byPerson.get(person(i));
      get('open').textContent = selected ?
        t(`Trace order ${selected.id} →`,`注文 ${selected.id} の行動履歴を見る →`) :
        t('Find the next member with an order','注文のある次の会員へ');
      get('open').onclick = () => {
        if (selected) {
          shared.orderId = s.order = selected.id;
          ctx.go('journey');
        } else {
          let j = (i+1) % s.n;
          if (j >= 20000) j = 0;
          while (j !== i && !byPerson.has(person(j)) && j < 20000) j++;
          if (j === 20000) {
            j = 0;
            while (j < 20000 && !byPerson.has(person(j))) j++;
          }
          inspect(j);
        }
      };
    }
    function refresh() {
      shared.graphFixture = {chance:s.chance, reset:s.reset};
      const g = graph = resolve(s.n,s.chance/100,s.reset/100,s.policy,rng(99071));
      const singles = g.bins[0], extras = s.n + singles - g.components;
      const desc = t(`${fmt(g.affected)} members incorrectly merged, ${fmt(singles)} browser IDs left unlinked.`,`別の人と誤って統合された会員は${fmt(g.affected)}人、会員にひも付かなかったブラウザIDは${fmt(singles)}件です。`);
      get('totals').innerHTML = metrics([
        [t('Estimated people','推定人数'),fmt(g.components),t(`${fmt(s.n)} known members`,`実際の会員数 ${fmt(s.n)}人`)],
        [t('Precision','適合率'),fmt(g.precision*100,2)+'%'],
        [t('Recall','再現率'),fmt(g.recall*100,2)+'%'],
        [t('Largest group','最大の統合人数'),fmt(g.largest),t(`${fmt(g.suspect)} groups with ≥10 members`,`10人以上のグループ ${fmt(g.suspect)}件`)]]);
      canvas.setAttribute('aria-label',desc);
      const cols = s.n === 20000 ? 200 : s.n === 100000 ? 400 : 1000;
      canvas.width = cols; canvas.height = s.n/cols;
      redraw();
      get('person').max = s.n;
      get('conflict').disabled = !g.collisions;
      const example = orders.find(o=>g.evidence[+o.person.slice(1)-1]===2 && o.reason !== 'consent');
      inspect(s.i ?? (example ? +example.person.slice(1)-1 : Math.max(0,g.evidence.indexOf(2))));
      get('pairs').textContent = `TP ${fmt(g.tp)} · FP ${fmt(g.fp)} · FN ${fmt(g.fn)}`;
      get('explain').innerHTML = `<p>${desc} ${t('A merge lowers the estimate. An orphaned ECID raises it. The two errors can cancel.', '誤統合は推定人数を減らし、孤立したECIDは増やします。合計が一致していても両方の誤りが隠れることがあります。')}</p>
        <p class="note mono">${fmt(s.n)} − ${fmt(extras)} ${t('lost to merges','誤統合による減少')} + ${fmt(singles)} ${t('unlinked','分断による増加')} = ${fmt(g.components)}</p>`;
      get('size').innerHTML = `<table><thead><tr><th>${t('Members per group','グループ内の会員数')}</th>${['0','1','2–4','5–9','10+'].map(k=>`<th>${k}</th>`).join('')}</tr></thead>
        <tbody><tr><th>${t('Groups','グループ数')}</th>${g.bins.map(k=>`<td>${fmt(k)}</td>`).join('')}</tr></tbody></table>`;
    }
    get('person').onchange = e => inspect(Number(e.target.value || 1) - 1);
    get('conflict').onclick = () => {
      const first = graph.evidence.indexOf(2,s.i+1);
      inspect(first >= 0 ? first : graph.evidence.indexOf(2));
    };
    canvas.onclick = e => {
      const rect = canvas.getBoundingClientRect();
      const col = Math.floor((e.clientX-rect.left)/rect.width*canvas.width);
      const row = Math.floor((e.clientY-rect.top)/rect.height*canvas.height);
      inspect(map.member(Math.min(s.n-1,Math.max(0,row*canvas.width+col))));
    };
    get('grouped').onchange = e => {
      s.grouped = e.target.checked;
      redraw();
      locate(s.i);
    };
    root.querySelectorAll('[data-id-setting]').forEach(el => el.onchange = () => {
      const name = el.dataset.idSetting;
      s[name] = name === 'policy' ? el.value : +el.value;
      refresh();
    });
    refresh();
    return paint.release;
  }
  Advanced.register('identity',{model:{resolve,layout},render});
})();
