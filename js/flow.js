(() => {
  'use strict';

  const fixtures = {
    page: {
      type:'web.webpagedetails.pageViews', field:'web.webPageDetails.pageViews.value',
      label:['Page views','ページ表示数'],
      body:{web:{webPageDetails:{name:'Field recorder', pageViews:{value:1}}}}
    },
    cart: {
      type:'commerce.productListAdds', field:'commerce.productListAdds.value',
      label:['Cart additions','カート追加数'],
      body:{commerce:{productListAdds:{value:1}}, productListItems:[{SKU:'REC-7',quantity:1}]}
    },
    purchase: {
      type:'commerce.purchases', field:'commerce.purchases.value',
      label:['Orders','注文数'],
      body:{commerce:{purchases:{value:1},order:{purchaseID:'P-081',currencyCode:'JPY',priceTotal:8900}},
        productListItems:[{SKU:'REC-7',quantity:1,priceTotal:8900}]}
    }
  };
  const stations = ['Web SDK','Edge Network','Adobe Experience Platform','Customer Journey Analytics'];
  const live = 'Shop · Production';
  const personField = '_demo.memberId';

  // Each snapshot is illustrative. An Edge response cannot certify a dataset write.
  function simulate(action, scenario) {
    const item = fixtures[action];
    const xdm = {eventType:item.type, timestamp:'2026-04-16T00:30:00Z', ...item.body};
    if (scenario !== 'person') xdm._demo = {memberId:'M-24'};
    const dataset = scenario === 'dataset' ? 'Shop · Test' : live;
    const routed = scenario !== 'route';
    const person = xdm._demo?.memberId ?? null;
    const records = [{
      view:['sendEvent input','sendEvent 入力例'], sample:{xdm},
      title:['Web SDK prepares an event','Web SDKでイベントを作成'],
      body:['The page builds an XDM object and passes it to the Web SDK. The SDK targets the configured datastream.','ページ上でXDMオブジェクトを組み立ててWeb SDKに渡し、設定したデータストリームに向けて送信します。'],
      hint:['Check the event type and the measure. The data view will sum the values of this field.','イベント種別と数値を確認しましょう。データビューで合計する項目はこちらです。'],
      field:item.field
    }];
    const halt = (title,body,hint) => {
      Object.assign(records[records.length - 1], {halt:true,title,body,hint});
      return records;
    };
    if (scenario === 'network') {
      records[0].sample.network = 'blocked before delivery';
      delete records[0].field;
      return halt(['Request blocked in the browser','ブラウザで通信がブロック'],
        ['The page built the event. A simulated network block stopped the request before it reached Edge.','イベントは作成されましたが、ブラウザで通信が遮断され、Edgeに到達しませんでした。'],
        ['Check the browser’s Network panel for a blocked request. This replay uses a permitted test environment with consent.','ブラウザのネットワークパネルでブロックの有無を確認します。再テストでは、計測への同意を得たうえで、送信が許可されたテスト環境を使います。']);
    }
    records.push({
      view:['Routing snapshot','転送設定の例'],
      sample:{eventType:item.type,edgeStatus:200,datastream:'Storefront',platformService:routed,
        eventDataset:routed ? dataset : null},
      title:['Edge selects a destination','Edgeで転送先を決定'],
      body:['The Edge Network receives the event. The datastream’s Platform service routes it to the selected event dataset.','Edge Networkがイベントを受信し、データストリームのPlatformサービスが指定のイベントデータセットへ転送します。'],
      hint:['HTTP 200 confirms a response from Edge. Check the destination dataset separately.','HTTP 200はEdgeからの応答を示します。転送先のデータセットは別途確認しましょう。'],
      field:dataset
    });
    if (!routed) {
      delete records[1].field;
      return halt(['No route to AEP','AEPに転送されない'],
        ['Edge returned HTTP 200. The datastream has no active Platform service, so no event goes to AEP in this trial.','EdgeはHTTP 200を返しましたが、この例ではデータストリームのPlatformサービスが無効なため、AEPには転送されません。'],
        ['Enable the Platform service on the sample datastream and select the production event dataset.','サンプルのデータストリームでPlatformサービスを有効にし、本番用イベントデータセットを指定します。']);
    }
    records.push({
      view:['Dataset excerpt','データセットの抜粋'],
      sample:{dataset,row:{_id:'event-081', ...xdm},datasetInConnection:dataset === live},
      title:['AEP stores one row','AEPに1行を保存'],
      body:['The event passed the sample schema checks. AEP stored the row in the dataset included in the CJA connection.','イベントはこの例のスキーマ検証を通過し、CJAの接続に含まれるデータセットに保存されました。'],
      hint:['Look for the event timestamp and the optional field this connection uses as Person ID.','イベント時刻と、この接続が人物IDに使う任意項目を確認しましょう。'],
      field:personField
    });
    if (dataset !== live) return halt(['The row went to the test dataset','テスト用データセットに保存'],
      ['AEP stored the event. The CJA connection reads only the production dataset, so this test row stays outside the report.','AEPには保存されましたが、CJAの接続が読み込むのは本番用だけです。テスト用の行はレポートの対象外です。'],
      ['Point the sample datastream to the dataset that the CJA connection reads. The replay sends a new example.','サンプルのデータストリームの転送先を、CJAの接続が読み込むデータセットに変更し、新しいイベントで試します。']);
    const value = item.field.split('.').reduce((obj, key) => obj[key], xdm);
    records.push({
      view:['Connection & data view','接続とデータビューの例'],
      sample:{dataset,personField,personID:person,rowsAdded:person ? 1 : 0,rowsSkipped:person ? 0 : 1,
        metric:{field:item.field,aggregation:'sum',value:person ? value : null}},
      title:[item.label[0] + '  +1',item.label[1] + '  ＋1'],
      body:['CJA imports the row for member M-24. Once processing finishes, the metric in the sample report increases by one.','CJAはこの行を会員M-24のデータとして取り込みます。処理が完了すると、レポートの該当する指標が1件増えます。'],
      hint:['Compare records added and skipped in the connection, then confirm which field the data view uses as its metric.','接続で追加・スキップされたレコード数を確認し、データビューの指標がどの項目を参照しているかを照合します。'],
      field:item.field
    });
    if (!person) return halt(['CJA skips the row','CJAが取り込みをスキップ'],
      ['AEP accepted the row without a member ID. The CJA connection requires that ID, so it skips the row and the report stays unchanged.','会員IDがなくてもAEPには保存できました。この接続では会員IDで人物を識別するため、CJAはこの行を取り込まず、指標も変わりません。'],
      ['Check skipped records and the connection’s Person ID setting. This replay includes the fictional member ID at the source.','スキップされたレコードと接続の人物ID設定を確認します。再テストでは送信元に架空の会員IDを設定します。']);
    return records;
  }

  // Each leg includes a hold for reading and a shorter animated transfer.
  function position(cursor, reduced) {
    const stage = Math.floor(cursor);
    const raw = Math.max(0, (cursor - stage - .5) * 2);
    return {stage, fraction:reduced ? 0 : raw * raw * (3 - 2 * raw)};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {simulate,position};
    return;
  }

  const get = id => document.getElementById('flow-' + id);
  const t = (...words) => window.LabUI.text(...words);
  const event = get('event'), scenario = get('scenario'), speed = get('speed');
  const play = get('play'), next = get('step'), reset = get('reset'), fix = get('fix');
  const buttons = stations.map((_, i) => get(i));
  const canvas = get('scene');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = canvas.getContext('2d');
  let frames, cursor = 0, frame = null, last = null, running = false;
  const stop = () => {
    running = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = last = null;
  };

  function render() {
    const index = Math.floor(cursor);
    const current = frames[index];
    const end = index === frames.length - 1;
    const label = current.halt ? t('Stopped','停止') : end ? t('Reported','集計済み') : t('Inspecting','確認中');
    buttons.forEach((button, i) => {
      const state = i < index ? 'pass' : i > index ? 'wait' : current.halt ? 'halt' : end ? 'pass' : 'here';
      button.setAttribute('aria-pressed', String(i === index));
      button.dataset.state = state;
      button.disabled = i >= frames.length;
      button.querySelector('small').textContent = i === index ? label : i < index ? t('Passed','通過')
        : button.disabled ? t('Unreached','未到達') : t('Waiting','待機中');
    });
    play.textContent = frames.length === 1 ? t('Blocked','通信遮断') : running ? t('Pause','一時停止') : end ? t('Replay','再生し直す')
      : cursor > 0 ? t('Resume','再開') : t('Play','再生');
    play.dataset.playing = String(running);
    play.disabled = frames.length === 1;
    next.disabled = end;
    fix.hidden = !current.halt;
    get('assist').hidden = !(current.halt && scenario.value === 'person');
    get('detail').dataset.halt = String(!!current.halt);
    get('station').textContent = '0' + (index + 1) + ' / ' + stations[index];
    get('stage').textContent = t(...current.title);
    get('summary').textContent = t(...current.body);
    get('hint').textContent = current.halt ? t('What to change','修正のポイント') : t('What to check','確認のポイント');
    get('check').textContent = t(...current.hint);
    if (current.field) {
      const code = document.createElement('code');
      code.textContent = current.field;
      get('check').append(code);
    }
    get('view').textContent = t(...current.view);
    get('payload').textContent = JSON.stringify(current.sample, null, 2);
    get('payload').scrollTop = 0;
    draw();
  }

  function tick(now) {
    if (!running) return;
    const stage = Math.floor(cursor);
    const elapsed = last === null ? 0 : Math.max(0, Math.min(200, now - last));
    last = now;
    cursor = Math.min(frames.length - 1, cursor + elapsed * Number(speed.value) / 2800);
    if (cursor >= frames.length - 1) stop();
    if (stage !== Math.floor(cursor)) render();
    else if (!reduced.matches) draw();
    if (running) frame = requestAnimationFrame(tick);
  }
  function start() {
    if (running || frames.length === 1) return;
    if (cursor === frames.length - 1) cursor = 0;
    running = true;
    render();
    frame = requestAnimationFrame(tick);
  }
  function seek(index) {
    stop();
    cursor = Math.min(index, frames.length - 1);
    render();
  }
  function load() {
    frames = simulate(event.value, scenario.value);
    seek(0);
  }
  play.addEventListener('click', () => {
    if (running) { stop(); render(); }
    else start();
  });
  next.addEventListener('click', () => seek(Math.floor(cursor) + 1));
  reset.addEventListener('click', () => seek(0));
  buttons.forEach((button, i) => button.addEventListener('click', () => seek(i)));
  for (const control of [event, scenario]) control.addEventListener('change',load);
  fix.addEventListener('click', () => {
    scenario.value = 'normal';
    load();
    start();
    play.focus();
  });
  document.addEventListener('visibilitychange', () => {
    if (running && document.hidden) { stop(); render(); }
  });
  document.addEventListener('lab:language',render);

  // Draw the same four stations across the desktop path or down the mobile path.
  // HTML buttons above the canvas keep all labels and controls keyboard accessible.
  const palette = ['#bea2ff', '#80baFF', '#62e6e2', '#87efa7'];
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(x,1));
  function dot(x,y,r,fill) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function path(points, stroke, width, fill) {
    ctx.beginPath();
    for (const [i, point] of points.entries()) {
      if (i === 0) ctx.moveTo(...point);
      else ctx.lineTo(...point);
    }
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  function glow(x,y,r,color) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color + '70');
    gradient.addColorStop(.42,color + '25');
    gradient.addColorStop(1,color + '00');
    dot(x,y,r,gradient);
  }
  function icon(index, color, phase) {
    const pulse = Math.sin(phase * tau);
    if (index === 0) {
      // Three transparent layers of one XDM event.
      for (let k=1;k>=-1;k--) {
        const y = k*(19 + pulse*1.75);
        const poly = [[-37,y],[0,y-17],[37,y],[0,y+17]];
        path(poly,color,1.3,k === -1 ? '#533ca8' : '#372a69');
        for (let i=1;i<=5;i++) {
          const x = i*5.5;
          path([[-37+x,y+x*17/37], [x,y-17+x*17/37]],color+'70',.75);
        }
      }
      dot(0,-19-pulse*1.75,3.3,'#fff');
    } else if (index === 1) {
      // An oblique wire globe. Meridians rotate with the active transfer.
      const project = (a,b) => {
        const x = 34*Math.cos(a)*Math.cos(b);
        const z = 34*Math.cos(a)*Math.sin(b);
        const y = 34*Math.sin(a);
        const v = y*.9397-z*.342;
        return [x*.866 - v*.5, x*.5 + v*.866];
      };
      dot(0,0,34,'#132b4a');
      for (let i=-4;i<=4;i++) {
        path(Array.from({length:33}, (_,k)=>project(i*.3,k*tau/32)),color+'aa',.9);
      }
      for (let i=0;i<12;i++) {
        const angle = (i + phase*2)*tau/12;
        path(Array.from({length:21}, (_,k)=>project(-Math.PI/2 + k*Math.PI/20,angle)),color+'95',.8);
      }
      path(Array.from({length:65}, (_,i)=>[34*Math.cos(tau*i/64),34*Math.sin(tau*i/64)]),color,1.5);
      dot(...project(.34,phase*tau),3,'white');
    } else if (index === 2) {
      for (let k=1;k>=-1;k--) {
        const y=k*(19 + 1.5*pulse);
        const arc = Array.from({length:29}, (_,i)=>[32*Math.cos(Math.PI*i/28), 11*Math.sin(Math.PI*i/28)+y]);
        path([...arc, ...arc.slice().reverse().map(([x,v]) => [x,v+8])],color,1,'#13474c');
        ctx.beginPath();
        ctx.ellipse(0,y,32,11,0,0,tau);
        ctx.fillStyle='#195460';
        ctx.fill();
        ctx.strokeStyle=color;
        ctx.lineWidth=1.4;
        ctx.stroke();
        for (let i=-2;i<=2;i++) path([[i*10,y-6],[i*10,y+6]],color+'70',.9);
        dot(-17,y+13,1.6,'#faffff');
      }
    } else {
      const heights = [24,43,32,64];
      heights.forEach((h,i) => {
        const x = -30+i*18, y = 31-h;
        path([[x,31],[x,y],[x+11,y],[x+11,31]],color,1.25,'#225040');
        path([[x,y],[x+5,y-5],[x+16,y-5],[x+11,y]],color,1,color+'90');
        path([[x+11,y],[x+16,y-5],[x+16,26],[x+11,31]],color,1,'#17352b');
        for (let j=28;j>y+1;j-=5) path([[x+2,j],[x+9,j]],color+'99',.8);
      });
      path([[-37,37],[33,37]],color+'99',1);
    }
  }

  function draw() {
    if (!ctx) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w*dpr), height = Math.round(h*dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const vertical = h > 300;
    const size = vertical ? .61 : Math.min(1,w/720);
    const gap = (vertical ? h : w)/4;
    const centers = stations.map((_,i) => vertical ? [49, gap*(i+.5)] : [gap*(i+.5),96]);
    const {stage, fraction} = position(cursor,reduced.matches);
    const phase = reduced.matches ? 0 : cursor-stage;
    const halt = frames[stage].halt;
    const color = halt ? '#ffaf7d' : palette[stage];

    ctx.fillStyle='#10121f';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#a294ef36';
    for(let x=10;x<w;x+=20) for(let y=10;y<h;y+=20) ctx.fillRect(x,y,1,1);
    glow(...centers[stage],vertical ? 105 : 210,color);
    const source = centers[stage], target = centers[stage+1] || source;
    const point = p => [source[0]+(target[0]-source[0])*p,source[1]+(target[1]-source[1])*p];

    for (let i=0;i<3;i++) {
      const from = centers[i], dest = centers[i+1];
      const active = i === stage && !halt;
      const alpha = active ? .76 : i<stage ? .53 : .23;
      const gradient = ctx.createLinearGradient(...from,...dest);
      gradient.addColorStop(0,palette[i]);
      gradient.addColorStop(1,palette[i+1]);
      ctx.globalAlpha=alpha;
      // Thin strands open into a spindle and rejoin exactly at the next station.
      for (let lane=-4;lane<=4;lane++) {
        const points = [];
        for(let n=0;n<=32;n++) {
          const p = n/32;
          const x = from[0]+(dest[0]-from[0])*p;
          const y = from[1]+(dest[1]-from[1])*p;
          const envelope = Math.sin(Math.PI*p)**2;
          const swell = 1+.18*Math.sin(2*tau*p + (active ? phase*tau : 0));
          const offset = lane*(vertical ? 2.9 : 6.5)*envelope*swell;
          points.push(vertical ? [x+offset,y] : [x,y+offset]);
        }
        path(points,gradient,lane===0 ? 1.5 : .58);
      }
      ctx.globalAlpha=1;
    }
    centers.forEach(([x,y],i)=>{
      const selected = i===stage;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(size,size);
      const ink = selected ? color : palette[i];
      if (selected) {
        glow(0,0,86,ink);
        for (let j=0;j<48;j++) {
          const angle = j*tau/48;
          const r = (j%6 ? 52 : 57);
          path([[Math.cos(angle)*49,Math.sin(angle)*49],[Math.cos(angle)*r,Math.sin(angle)*r]],ink+'b0',1.2);
        }
        ctx.beginPath();
        ctx.arc(0,0,61,phase*tau,phase*tau+.58);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      dot(0,0,43,'#111528');
      ctx.globalAlpha = selected || i<stage ? 1 : .67;
      icon(i,ink,selected ? phase : 0);
      ctx.restore();
    });
    if (fraction>0 && fraction<1) {
      for (let j=17;j>=0;j--) {
        const p = clamp(fraction-j*.014);
        dot(...point(p), 5.4-j*.26,color+(j>8 ? '45' : 'ac'));
      }
      glow(...point(fraction),26,'#ffffff');
      dot(...point(fraction),4.2,'#fff');
    }
  }
  if (typeof location !== 'undefined' && location.hash === '#person') scenario.value='person';
  load();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(get('track'));
  window.addEventListener('resize',draw);
  reduced.addEventListener?.('change',draw);
})();
