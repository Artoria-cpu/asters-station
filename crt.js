import { renderRatio } from './render-budget.js';

export function refreshState(seconds, reduced = false) {
  if (reduced || seconds >= 1.8) return { low: 1, high: 1, scan: 1, active: false };
  const time = Math.max(0, seconds), secondPass = time >= .75;
  return { low: secondPass ? .5 : .22, high: secondPass ? 1 : .5,
    scan: secondPass ? (time - .75) / 1.05 : time / .75, active: true };
}

export function signalSlices(seconds, width, height, reduced = false) {
  if(reduced || seconds<0 || seconds>=1.8)return [];
  const tick=Math.floor(seconds*14),strength=1-seconds/1.8,bands=34,result=[];
  for(let band=0;band<bands;band++) {
    const hash=(band*197+tick*83)%997;
    if(hash/997>.16+strength*.38)continue;
    const y=Math.floor(band*height/bands),end=Math.floor((band+1)*height/bands);
    result.push({y,height:end-y,offset:Math.round((hash%19-9)*width*.004*strength),colour:hash%3});
  }
  return result;
}

export function createCrt(source, canvas, monitor, { reduced = false, onSignal = () => {} } = {}) {
  const ctx = canvas.getContext('2d'), sample = document.createElement('canvas');
  const small = sample.getContext('2d'), tile = document.createElement('canvas');
  if (!ctx || !small) throw new Error('CRT canvas unavailable');
  const halo = document.createElement('canvas'), glow = halo.getContext('2d');
  if (!glow) throw new Error('CRT glow unavailable');
  const bloom=document.createElement('canvas'),bloomContext=bloom.getContext('2d');
  if (!bloomContext) throw new Error('CRT bloom unavailable');
  const signal = document.createElement('canvas'), buffer = signal.getContext('2d');
  if (!buffer) throw new Error('CRT signal buffer unavailable');
  let elapsed = reduced ? 2 : 0, last = performance.now(), previous = '', paused = false, active = true, highlighted = false, pattern, signalKey = '';
  function resize() {
    const ratio = renderRatio(canvas.clientWidth,canvas.clientHeight,devicePixelRatio||1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    halo.width = Math.ceil(canvas.width / 4); halo.height = Math.ceil(canvas.height / 4);
    bloom.width=halo.width;bloom.height=halo.height;
    signal.width=canvas.width;signal.height=canvas.height;
    tile.width = tile.height = Math.max(3, Math.round(3 * ratio));
    const dots = tile.getContext('2d'), unit = tile.width;
    dots.fillStyle = 'rgba(255,255,255,.56)'; dots.fillRect(0, 0, unit, unit);
    dots.fillStyle = '#fff'; dots.beginPath(); dots.arc(unit / 2, unit / 2, unit * .41, 0, Math.PI * 2); dots.fill();
    pattern = ctx.createPattern(tile, 'repeat'); previous = '';
  }
  function draw(quality, from, height) {
    if (height <= 0) return;
    if(quality!==1){
      const w=Math.max(1,Math.round(source.width*quality)),h=Math.max(1,Math.round(source.height*quality));
      if(sample.width!==w)sample.width=w;if(sample.height!==h)sample.height=h;
      small.drawImage(source,0,0,w,h);
    }
    ctx.save(); ctx.beginPath(); ctx.rect(0, from, canvas.width, height); ctx.clip();
    ctx.imageSmoothingEnabled = quality === 1;
    ctx.drawImage(quality===1?source:sample, 0, 0, canvas.width, canvas.height); ctx.restore();
  }
  function paint(now) {
    requestAnimationFrame(paint);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!active || document.hidden) return;
    if (!paused) elapsed += dt;
    const state = refreshState(elapsed, reduced);
    const signalTick = state.active ? Math.floor(elapsed * 16) : -1;
    if (signalTick !== signalKey) { signalKey = signalTick; onSignal({...state,tick:signalTick}); }
    const key = `${source.dataset.revision}:${canvas.width}:${highlighted}:${state.active ? Math.floor(elapsed * 30) : 'ready'}`;
    if (key === previous) return;
    previous = key;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    draw(state.low, 0, canvas.height);
    if (state.active) {
      ctx.clearRect(0, 0, canvas.width, canvas.height * state.scan);
      draw(state.high, 0, canvas.height * state.scan);
      buffer.clearRect(0,0,signal.width,signal.height);buffer.drawImage(canvas,0,0);
      for(const slice of signalSlices(elapsed,canvas.width,canvas.height)) {
        const {y,height,offset,colour}=slice;
        ctx.clearRect(0,y,canvas.width,height);
        ctx.drawImage(signal,0,y,canvas.width,height,offset,y,canvas.width,height);
        ctx.save();ctx.beginPath();ctx.rect(0,y,canvas.width,height);ctx.clip();
        ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.4;
        ctx.fillStyle=['#8efbc5','#86dff5','#e4a7f2'][colour];ctx.fillRect(0,y,canvas.width,height);
        ctx.globalCompositeOperation='screen';ctx.globalAlpha=.22;
        ctx.drawImage(signal,0,y,canvas.width,height,-offset*.5,y+1,canvas.width,height);ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = pattern; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    // White glyphs need more opacity, not just brighter RGB values, to light up on hover.
    if(highlighted){ctx.save();ctx.globalAlpha=.85;ctx.drawImage(source,0,0,canvas.width,canvas.height);ctx.restore();}
    glow.clearRect(0, 0, halo.width, halo.height); glow.drawImage(canvas, 0, 0, halo.width, halo.height);
    // Blur at quarter size, then composite once; preserve the full-resolution glyph core.
    bloomContext.clearRect(0,0,bloom.width,bloom.height);bloomContext.save();bloomContext.globalCompositeOperation='screen';
    for(const [radius,alpha]of highlighted?[[.55,1],[2,.8],[7,.34]]:[[1.25,.95],[4.5,.5],[11.25,.24]]){
      bloomContext.globalAlpha=alpha;bloomContext.filter=`blur(${radius}px)`;bloomContext.drawImage(halo,0,0);
    }
    bloomContext.restore();ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(bloom,0,0,canvas.width,canvas.height);ctx.restore();
    canvas.dataset.resolution = String(state.low); canvas.dataset.refreshing = String(state.active);
    canvas.dataset.highlighted=String(highlighted);
    monitor.classList.toggle('refreshing', state.active); monitor.style.setProperty('--beam', state.scan);
  }
  new ResizeObserver(resize).observe(canvas); resize(); requestAnimationFrame(paint);
  return {
    refresh() { elapsed = reduced ? 2 : 0; previous = ''; signalKey = ''; },
    setPaused(value) { paused = value; },
    setActive(value) { active = value; last = performance.now(); },
    setHighlighted(value) { highlighted = !!value; },
    setReduced(value) { reduced = value; if (value) elapsed = 2; previous = ''; }
  };
}
