const glyphs = '.:+*', colours = ['#dcecff','#90e7e2','#b9fc9d','#e8aecf'];
const arrow = ['@','@@','@.@','@..@','@...@','@@@','  @@','   @'];

export function typeCursorGlyphs(previous, point, now, animate = true) {
  const cells=new Map(),target=new Map(),x=point.x,y=point.y;
  let order=0;
  arrow.forEach((row,r)=>[...row].forEach((char,c)=>{
    if(char===' ')return;
    const gx=x+c*4,gy=y+r*4;
    target.set(`${gx}:${gy}`,{x:gx,y:gy,char,order:order++});
  }));
  if(animate)for(const [key,cell]of previous) {
    // Old ink stays at its original location until backspaced; it never slides or fades.
    if(!target.has(key)&&cell.born<=now&&cell.erase>now)
      cells.set(key,{...cell,erase:Number.isFinite(cell.erase)?cell.erase:now+.03+(order-1-cell.order)*.005});
  }
  for(const [key,cell]of target) {
    const old=previous.get(key);
    cells.set(key,{...cell,born:animate?(old&&old.erase>now?old.born:now+cell.order*.005):now,erase:Infinity});
  }
  for(const key of cells.keys())if(cells.size>160&&!target.has(key))cells.delete(key);
  return cells;
}

export function cursorParticles(from, to, seconds, seed = 0) {
  if (!from || seconds <= 0 || seconds > .15) return [];
  const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy),speed=distance/seconds;
  if (speed < 650 || distance < 4) return [];
  const count=Math.min(20,Math.ceil(distance/12)),particles=[];
  for(let i=0;i<count;i++) {
    const t=(i+.5)/count,x=from.x+dx*t,y=from.y+dy*t;
    particles.push({x,y,vx:0,vy:0,age:0,life:.24,char:':',colour:0});
    for(let j=0;j<2;j++) {
      const n=seed+i*17+j*53,angle=n*2.39996,gain=25+Math.min(speed,2400)*.055;
      particles.push({x,y,vx:Math.cos(angle)*gain-dx/distance*35,vy:Math.sin(angle)*gain-dy/distance*35,
        age:0,life:.3+(n%7)*.045,char:glyphs[n%glyphs.length],colour:1+n%3});
    }
  }
  return particles;
}

export function advanceCursorParticles(particles, seconds) {
  return particles.filter(p=>p.age+seconds<p.life).map(p=>({...p,age:p.age+seconds,
    x:p.x+p.vx*seconds,y:p.y+p.vy*seconds,vx:p.vx*Math.exp(-5*seconds),vy:p.vy*Math.exp(-5*seconds)}));
}

export function createScreenCursor(canvas, {getScreenViewport, canAnimate}) {
  const ctx=canvas.getContext('2d');
  if(!ctx)return {setActive(){},setHot(){}};
  let width=0,height=0,active=false,point=null,clip=null,particles=[],ink=new Map(),request=0,last=0,moved=0,seed=0,hot=false;
  const typing=now=>[...ink.values()].some(cell=>cell.born>now||Number.isFinite(cell.erase));
  function paint(now=performance.now()/1000) {
    ctx.clearRect(0,0,width,height);
    ctx.save();
    if(clip){ctx.beginPath();ctx.rect(clip.x,clip.y,clip.width,clip.height);ctx.clip();}
    ctx.font='700 7px "Courier New",monospace';ctx.textBaseline='alphabetic';
    const tip=ctx.measureText('@');
    for(const p of particles) {
      ctx.globalAlpha=Math.pow(1-p.age/p.life,1.5)*.8;ctx.fillStyle=colours[p.colour];
      ctx.fillText(p.char,Math.round(p.x/4)*4,Math.round(p.y/5)*5);
    }
    ctx.globalAlpha=1;
    if(point) {
      ctx.fillStyle=hot?'#b9fc9d':'#e6f2ff';ctx.shadowColor='#90e7e2';ctx.shadowBlur=4;
      // Align the visible ink of the arrow tip, rather than its font baseline, to the hotspot.
      for(const cell of ink.values())if(cell.born<=now&&cell.erase>now)ctx.fillText(cell.char,cell.x+tip.actualBoundingBoxLeft,cell.y+tip.actualBoundingBoxAscent);
      ctx.shadowBlur=0;
    }
    ctx.restore();
    canvas.dataset.particles=String(particles.length);canvas.dataset.visible=String(!!point);
    canvas.dataset.typing=String(typing(now));canvas.dataset.erasing=String([...ink.values()].filter(cell=>Number.isFinite(cell.erase)).length);
  }
  function clear() {
    point=null;clip=null;particles=[];ink.clear();moved=0;cancelAnimationFrame(request);request=0;
    document.body.classList.remove('screen-pointer-active');paint();
  }
  function tick(now) {
    request=0;
    if(!active||document.hidden){clear();return;}
    if(canAnimate()) {
      particles=advanceCursorParticles(particles,Math.min(.05,(now-last)/1000));
      for(const [key,cell]of ink)if(cell.erase<=now/1000)ink.delete(key);
    } else {particles=[];if(point)ink=typeCursorGlyphs(ink,point,now/1000,false);}
    last=now;paint(now/1000);
    if(particles.length||typing(now/1000))request=requestAnimationFrame(tick);
  }
  function resize() {
    width=canvas.clientWidth;height=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    clear();
  }
  document.addEventListener('pointermove',event=>{
    const rect=canvas.getBoundingClientRect(),screen=getScreenViewport();
    if(!active||document.hidden||event.pointerType==='touch'||event.target.closest('.lens-debug-toggle,:popover-open')||
      event.clientX<screen.left||event.clientX>=screen.right||event.clientY<screen.top||event.clientY>=screen.bottom){clear();return;}
    const sx=width/rect.width,sy=height/rect.height;
    const now=performance.now(),next={x:(event.clientX-rect.left)*sx,y:(event.clientY-rect.top)*sy};
    clip={x:(screen.left-rect.left)*sx,y:(screen.top-rect.top)*sy,width:screen.width*sx,height:screen.height*sy};
    if(canAnimate())particles=[...particles,...cursorParticles(point,next,(now-moved)/1000,seed++)].slice(-160);
    else particles=[];
    ink=typeCursorGlyphs(ink,next,now/1000,canAnimate());
    point=next;moved=now;
    document.body.classList.add('screen-pointer-active');paint(now/1000);
    if((particles.length||typing(now/1000))&&!request){last=now;request=requestAnimationFrame(tick);}
  },{passive:true});
  document.addEventListener('pointerout',event=>{if(!event.relatedTarget)clear();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  document.addEventListener('scroll',clear,{passive:true,capture:true});
  window.addEventListener('blur',clear);
  new ResizeObserver(resize).observe(canvas);resize();
  return {setActive(value){active=value;if(!value)clear();else if(!canAnimate()){
    particles=[];if(point)ink=typeCursorGlyphs(ink,point,performance.now()/1000,false);
    cancelAnimationFrame(request);request=0;paint(performance.now()/1000);
  }},setHot(value){hot=value;}};
}
