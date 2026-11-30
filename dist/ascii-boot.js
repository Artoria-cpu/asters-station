const clamp = value => Math.max(0, Math.min(1, value));

function mix(value) {
  value=Math.imul(value^(value>>>16),0x21f0aaad);
  value=Math.imul(value^(value>>>15),0x735a2d97);
  return (value^(value>>>15))>>>0;
}

function noise(x,y) {
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const at=(a,b)=>mix(Math.imul(a,0x9e3779b1)^Math.imul(b,0x85ebca77))/4294967296;
  const a=at(ix,iy),b=at(ix+1,iy),c=at(ix,iy+1),d=at(ix+1,iy+1);
  return a+(b-a)*sx+(c-a+(d-c-b+a)*sx)*sy;
}

function cellField(x,y,seed) {
  const u=x+.12*Math.sin(y*5.5),v=y+.1*Math.sin(x*6);
  // Coherent large patches connect into a wipe; fine noise only roughens the moving edge.
  return {arrival:.48+x*1.35+y*.2+noise(u*3.4+1.7,v*3+4.1)*.7+noise(x*11+8,y*11+3)*.13+seed*.025};
}

function sampleCell(field,seconds,state={}) {
  const progress=clamp((seconds-field.arrival)/.26);
  state.opacity=1-progress*progress*(3-2*progress);
  state.dx=0;state.dy=0;
  return state;
}

export function bootCell(x, y, seconds, seed = 0) {
  return sampleCell(cellField(x,y,seed),seconds);
}

export function createAsciiBoot(canvas, {start = true, onReveal = () => {}} = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.hidden = true; onReveal(); return {play(){},setPaused(){},setReduced(){}}; }
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz@#$%&*+=:;!?/[]{}<>|~^_-', ink = '#dce8fa';
  const cw=4,ch=6;
  let width=0,height=0,cells=[],elapsed=0,last=0,frame=-1,running=false,paused=false,revealed=false,request=0;
  const blueSeconds=.48;
  function reveal() { if(!revealed){revealed=true;onReveal();} }
  function stop() {
    running=false;canvas.hidden=true;canvas.dataset.phase='done';cancelAnimationFrame(request);reveal();
    removeEventListener('keydown',skip);
  }
  function skip(event) { if(event.key==='Escape')stop(); }
  function draw() {
    ctx.clearRect(0,0,width,height);ctx.font='6px "Courier New",monospace';ctx.textBaseline='middle';ctx.fillStyle='#233565';
    if(elapsed<blueSeconds){
      ctx.fillStyle='#214cb8';ctx.globalAlpha=1;ctx.fillRect(0,0,width,height);canvas.dataset.phase='blue';return;
    }
    // The unreached surface stays opaque until the erosion front crosses each cell.
    for(const cell of cells) {
      sampleCell(cell.field,elapsed,cell.state);
      ctx.globalAlpha=cell.state.opacity;ctx.fillRect(cell.x,cell.y,cw+1,ch+1);
    }
    for(const cell of cells) {
      const state=cell.state;if(state.opacity<.003)continue;
      const changing=elapsed>cell.field.arrival,epoch=Math.floor(elapsed*(changing?24:cell.cadence)+cell.phase);
      if(epoch!==cell.epoch) {
        const hash=mix(cell.hash^Math.imul(epoch+1,0x9e3779b1));
        cell.epoch=epoch;cell.glyph=chars[hash%chars.length];cell.block=hash%7<2;
      }
      const {glyph,x,y}=cell;
      ctx.globalAlpha=state.opacity;
      if(changing&&cell.block){ctx.fillStyle=ink;ctx.fillRect(x,y,cw,ch);ctx.fillStyle='#233565';}
      else {ctx.fillStyle=ink;ctx.globalAlpha=state.opacity*(.35+cell.seed*.6);}
      ctx.fillText(glyph,x,y+ch*.5);
    }
    ctx.globalAlpha=1;canvas.dataset.phase=elapsed<.48?'cover':'dissolve';
  }
  function tick(now) {
    if(!running)return;
    if(!paused&&!document.hidden)elapsed+=Math.min(.1,(now-last)/1000);
    last=now;
    if(elapsed>=3.2){stop();return;}
    const next=Math.floor(elapsed*16);if(next!==frame){frame=next;draw();}
    request=requestAnimationFrame(tick);
  }
  function resize() {
    const ratio=Math.min(devicePixelRatio||1,2);width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    const cols=Math.ceil(width/cw),rows=Math.ceil(height/ch);cells=[];
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++) {
      const hash=mix(Math.imul(col+1,0x9e3779b1)^Math.imul(row+1,0x85ebca77)),seed=hash/4294967296;
      cells.push({x:col*cw,y:row*ch,seed,hash,cadence:4+hash%10,phase:((hash>>>10)%1024)/1024,epoch:-1,state:{},field:cellField(col/cols,row/rows,seed)});
    }
    if(running)draw();
  }
  function play() {
    cancelAnimationFrame(request);elapsed=0;frame=-1;revealed=false;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){stop();return;}
    running=true;canvas.hidden=false;last=performance.now();resize();
    addEventListener('keydown',skip);
    request=requestAnimationFrame(tick);
  }
  new ResizeObserver(resize).observe(canvas);if(start)play();else stop();
  return {play,setPaused(value){paused=value;last=performance.now();},setReduced(value){if(value)stop();}};
}
