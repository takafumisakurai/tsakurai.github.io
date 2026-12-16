(() => {
  'use strict';
  const duration = 24, rate = 24000;
  const marks = [25, 50, 75, 100];
  // Codes are invented for the lab's own example custom link mapping.
  const events = {
    play: ['event201', 'Play', '再生'],
    pause: ['event202', 'Pause', '一時停止'],
    resume: ['event203', 'Resume', '再開'],
    seek: ['event204', 'Seek', 'シーク'],
    waiting: ['event205', 'Buffer start', '読み込み待ち開始'],
    ready: ['event206', 'Buffer end', '読み込み待ち終了'],
    25: ['event207', '25% mark', '25% 通過'],
    50: ['event208', '50% mark', '50% 通過'],
    75: ['event209', '75% mark', '75% 通過'],
    100: ['event210', '100% · End reached', '100% · 再生完了']
  };

  function session() {
    return {position:0, played:0, buffered:0, marks:new Set(), log:[], sequence:0};
  }

  function record(s, type) {
    const {position, played, buffered} = s;
    s.log.unshift({id:++s.sequence, type, position, played, buffered});
    if (s.log.length > 40) s.log.pop();
  }

  function seek(s, position) {
    if (!Number.isFinite(position)) return;
    s.position = Math.min(duration, Math.max(0, position));
    record(s, 'seek');
  }

  function advance(s, elapsed) {
    if (!(elapsed > 0)) return;
    const end = Math.min(duration, s.position + elapsed);
    // A slow frame can cross several boundaries. Snapshot each one at its own time.
    for (const mark of marks) {
      const point = duration * mark / 100;
      if (s.position < point && end >= point && !s.marks.has(mark)) {
        s.played += point - s.position;
        s.position = point;
        s.marks.add(mark);
        record(s, mark);
      }
    }
    s.played += end - s.position;
    s.position = end;
  }

  function payload(entry) {
    return {
      's.linkType':'o',
      's.linkName':'audio.' + (typeof entry.type === 'number' ? 'milestone.' : '') + entry.type,
      's.events':events[entry.type][0],
      's.eVar21':'Low Tide',
      's.eVar22':entry.position.toFixed(2),
      's.eVar23':entry.played.toFixed(2),
      's.eVar24':entry.buffered.toFixed(2)
    };
  }

  // Eight bars at 80 BPM. Build a single PCM track so the waveform and sound
  // agree even when the listener moves the playhead between notes.
  function synth() {
    const pcm = new Float32Array(duration * rate);
    const tau = Math.PI * 2, sin = Math.sin;
    const chords = [[50,57,60,64],[46,53,57,62],[48,55,62,64],[45,52,55,60]];
    let seed = 67;
    function note(at, midi, length, level, decay) {
      const start = Math.round(at * rate);
      const end = Math.min(pcm.length, start + Math.round(length * rate));
      const step = tau * 440 * Math.pow(2, (midi-69)/12) / rate;
      for (let i=start;i<end;i++) {
        const phase = step * (i-start);
        const envelope = Math.min(1, (i-start)/200, (end-i)/1400) * Math.exp(-decay*(i-start)/rate);
        pcm[i] += level * envelope * (sin(phase) + .22 * sin(phase*2.002) + .10 * sin(phase*3));
      }
    }
    for (let bar=0;bar<8;bar++) {
      const chord = chords[bar % 4], start = bar*3;
      chord.forEach((midi,n) => note(start+n*.026,midi,2.98,.054,.72));
      note(start,chord[0]-12,1.8,.20,.68);
      note(start+1.875,chord[1]-12,1.04,.14,1.4);
      const tune = bar%2 ? [1,3,2,0] : [3,1,0,2];
      tune.forEach((n,j) => {
        const time=start+[0,.56,1.125,2.25][j];
        if (bar<4 && j===1) return;
        note(time,chord[n]+12,1.6,.115,4.2);
        note(time+.375,chord[n]+12,.95,.035,4);
      });
      if (bar === 7) continue;
      for(let beat=0;beat<4;beat++) {
        const offset = Math.round((start+beat*.75)*rate);
        if(beat%2===0 || bar>3) {
          for(let n=0;n<rate*.35;n++) {
            const t=n/rate;
            pcm[offset+n]+=.31 * sin(tau*(55*t+1.9*(1-Math.exp(-34*t)))) * Math.exp(-15*t);
          }
        }
        for(let n=0;n<rate*.09;n++) {
          seed = Math.imul(1664525,seed)+1013904223 | 0;
          const hiss=(seed/2147483648)*Math.exp(-n*48/rate);
          pcm[offset+n+rate*.375] += .038*hiss;
          if (bar>0 && beat%2) pcm[offset+n] += .06*hiss;
        }
      }
    }
    for (let i=0;i<pcm.length;i++) pcm[i] *= Math.min(1,(pcm.length-i)/rate,i/128);
    return pcm;
  }

  function waveform(pcm) {
    let d='';
    for (let col=0;col<200;col++) {
      let peak=0;
      const first = Math.floor(col*pcm.length/200);
      const last = Math.floor((col+1)*pcm.length/200);
      for(let i=first;i<last;i++) peak=Math.max(peak,Math.abs(pcm[i]));
      const h=Math.max(1,Math.round(46*Math.pow(peak,.72)));
      d+='M'+(4*col+.6)+' '+(47-h)+'h2.8v'+(2*h)+'h-2.8Z';
    }
    return d;
  }

  if (typeof document === 'undefined') {
    module.exports={duration,rate,session,record,seek,advance,payload,synth,waveform};
    return;
  }
  const t=window.LabUI.text;
  const el=name=>document.getElementById('ma-'+name);
  const track=synth();
  el('bars').setAttribute('d',waveform(track));
  const badges=marks.map(mark=>{
    const li=document.createElement('li'), b=document.createElement('b'), label=document.createElement('span');
    b.textContent=mark+'%';
    li.append(b,label);
    el('marks').append(li);
    return {mark,li,label};
  });
  let s=session(), mode='idle', ctx, gain, buffer, source, silent=false;
  let last=0, begun=0, timer=0, frame=0, generation=0, drag=null, pinned=null;
  const seconds=n=>n.toFixed(1)+t('s','秒');
  const display=(node,str)=>{if(node.textContent!==str)node.textContent=str;};
  const states={
    idle:['Ready','準備完了'], loading:['Starting…','準備中'], playing:['Playing','再生中'],
    buffering:['Buffering','読み込み待ち'], paused:['Paused','一時停止中'], ended:['End','終了']
  };

  function renderLog() {
    if (!s.log.includes(pinned)) pinned=null;
    const box=el('log');
    for (const row of Array.from(box.children)) if(!s.log.includes(row.entry)) row.remove();
    for(const entry of s.log.slice().reverse()) {
      let row=document.getElementById('ma-row-'+entry.id);
      if (!row) {
        row=document.createElement('li');
        row.id='ma-row-'+entry.id;
        row.entry=entry;
        const btn=document.createElement('button');
        btn.type='button';
        btn.append(document.createElement('span'), document.createElement('code'));
        btn.addEventListener('click',()=>{pinned=entry;renderLog();});
        row.append(btn);
        box.prepend(row);
      }
      const btn=row.firstChild;
      const [,en,ja]=events[entry.type];
      btn.firstChild.textContent=t(en,ja);
      btn.lastChild.textContent=seconds(entry.position);
      btn.setAttribute('aria-pressed',String((pinned||s.log[0])===entry));
    }
    el('empty').hidden=!!s.log.length;
    el('follow').hidden=!pinned;
    el('preview').textContent=s.log.length
      ? JSON.stringify(payload(pinned||s.log[0]),null,2)
      : t('Play or seek to record an event…','再生するか、再生位置を変えると記録が始まります。');
  }

  function paint(position=s.position) {
    const fraction=position/duration;
    const seekBar=el('seek');
    if (!drag) seekBar.value=position.toFixed(1);
    seekBar.setAttribute('aria-valuetext',seconds(position)+' / '+seconds(duration));
    el('cursor').style.left=(100*fraction)+'%';
    el('fill').setAttribute('width',String(800*fraction));
    display(el('position'),seconds(position));
    display(el('played'),seconds(s.played));
    display(el('buffered'),seconds(s.buffered));
    display(el('count'),s.marks.size+' / 4');
    for(const {mark,li,label} of badges) {
      const hit=s.marks.has(mark), skip=!hit && position>=mark*duration/100;
      const status=hit?'hit':skip?'skip':'pending';
      if (li.dataset.mark!==status) li.dataset.mark=status;
      display(label,hit?t('Counted','記録済み'):skip?t('Skipped','スキップ'):t('Pending','未到達'));
    }
  }

  function render() {
    const active=mode==='playing'||mode==='buffering';
    display(el('label'),active?t('Pause','一時停止'):mode==='ended'?t('Replay','もう一度'):t('Play','再生'));
    el('icon').setAttribute('d',active?'M3 2h4v14H3zM11 2h4v14h-4z':'M3 2L16 9L3 16Z');
    display(el('status'),t(...states[mode]));
    el('silent').hidden=!silent;
    el('volume').disabled=silent;
    el('stall').disabled=mode!=='playing';
    el('play').setAttribute('aria-disabled',String(mode==='loading'));
    el('skip').disabled=el('seek').disabled=mode==='loading';
    if(mode==='ended') el('skip').disabled=true;
    paint();
    renderLog();
  }

  const now=()=>silent ? performance.now()/1000 : ctx.currentTime;
  function sampleClock() {
    if(mode==='playing' && !drag) {
      const time=now();
      advance(s,time-last);
      last=time;
    }
    if(mode==='buffering') s.buffered=begun+(performance.now()/1000-last);
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if(source) {
      source.onended=null;
      source.stop();
      source.disconnect();
      source=null;
    }
  }
  function finish() {
    advance(s,duration-s.position);
    stop();
    mode='ended';
    render();
  }
  function refresh() {
    const sequence=s.sequence;
    sampleClock();
    if(mode==='playing' && s.position>=duration) return finish();
    if(s.sequence!==sequence) renderLog();
    paint();
    frame=requestAnimationFrame(refresh);
  }
  function startSource() {
    mode='playing';
    last=now();
    if(!silent) {
      source=ctx.createBufferSource();
      source.buffer=buffer;
      source.connect(gain);
      source.onended=finish;
      source.start(0,s.position);
    }
    render();
    frame=requestAnimationFrame(refresh);
  }

  async function play() {
    if(s.position>=duration) s=session();
    const id=++generation;
    mode='loading';
    render();
    let resumeTimer;
    try {
      if (!ctx && !silent) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        ctx=new Audio();
        gain=ctx.createGain();
        gain.gain.value=Number(el('volume').value)/100;
        gain.connect(ctx.destination);
        buffer=ctx.createBuffer(1,track.length,rate);
        buffer.getChannelData(0).set(track);
      }
      if(!silent && ctx.state!=='running') {
        // An embedded player can leave resume pending when audio is blocked.
        await Promise.race([ctx.resume(),new Promise(resolve=>{
          resumeTimer=setTimeout(resolve,2000);
        })]);
        if(id!==generation)return;
        silent=ctx.state!=='running';
      }
    } catch(_) {
      if(id!==generation)return;
      silent=true;
    } finally {
      if(resumeTimer)clearTimeout(resumeTimer);
    }
    if(id!==generation)return;
    record(s,s.played?'resume':'play');
    startSource();
  }
  function pause() {
    sampleClock();
    stop();
    if(mode==='buffering') record(s,'ready');
    if(s.position>=duration) return finish();
    mode='paused';
    record(s,'pause');
    render();
  }
  function beginSeek() {
    if(drag) return;
    sampleClock();
    stop();
    if(mode==='buffering') record(s,'ready');
    drag={wasPlaying:mode==='playing'||mode==='buffering'};
    mode='paused';
  }
  function jump(target) {
    beginSeek();
    const resume=drag.wasPlaying;
    drag=null;
    seek(s,target);
    if(s.position===duration) mode='ended';
    else if(resume) return startSource();
    render();
  }
  el('seek').addEventListener('input',e=>{
    beginSeek();
    paint(Number(e.target.value));
  });
  el('seek').addEventListener('change',e=>jump(Number(e.target.value)));
  for(const type of ['blur','pointercancel']) {
    el('seek').addEventListener(type,e=>{if(drag) jump(Number(e.target.value));});
  }
  el('play').addEventListener('click',()=>{
    if(mode==='loading')return;
    if(mode==='playing'||mode==='buffering')pause();
    else play();
  });
  el('volume').addEventListener('input',e=>{
    if(gain) gain.gain.setTargetAtTime(Number(e.target.value)/100,ctx.currentTime,.01);
  });
  el('skip').addEventListener('click',()=>{
    beginSeek();
    jump(s.position+8);
  });
  el('stall').addEventListener('click',()=>{
    if(mode!=='playing')return;
    sampleClock();
    if(s.position>=duration)return finish();
    stop();
    mode='buffering';
    last=performance.now()/1000;
    begun=s.buffered;
    record(s,'waiting');
    render();
    frame=requestAnimationFrame(refresh);
    timer=setTimeout(()=>{
      sampleClock();
      stop();
      record(s,'ready');
      startSource();
    },2000);
  });
  el('reset').addEventListener('click',()=>{
    generation++;
    stop();
    drag=null;
    s=session();
    mode='idle';
    render();
  });
  el('follow').addEventListener('click',()=>{pinned=null;el('log').scrollTop=0;renderLog();});
  document.addEventListener('lab:language',render);
  window.addEventListener('pagehide',()=>{
    if(mode==='playing'||mode==='buffering')pause();
    generation++;
    if(mode==='loading'){mode='paused';render();}
    if(ctx)ctx.close().catch(()=>{});
    ctx=null;
    gain=null;
    buffer=null;
  });
  render();
})();
