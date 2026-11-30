const clamp=value=>Math.max(0,Math.min(1,value));
const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz@#$%&*+=:;!?/[]{}<>|~^_-';

export function streamCharacter(particle,seconds,origin) {
  const age=seconds-particle.delay;
  if(age<0)return null;
  const travel=Math.pow(age/.64,.88),length=Math.max(1,Math.hypot(particle.dx,particle.dy));
  const curl=Math.sin(travel*3.5+particle.phase)*Math.sin(Math.min(1,travel)*Math.PI)*length*.18;
  return {x:origin.x+particle.dx*travel-particle.dy/length*curl,
    y:origin.y+particle.dy*travel+particle.dx/length*curl,alpha:clamp(age/.035)*(1-clamp((seconds-1.12)/.53))};
}

export function transitionOpacity(seconds) {
  const value=seconds<1?clamp((seconds-.38)/.34):1-clamp((seconds-1)/.45);
  return value*value*(3-2*value);
}

export function createAsciiTransition(canvas,{canAnimate=()=>true,onActive=()=>{}}={}) {
  const ctx=canvas.getContext('2d');
  let active=false,committed=false,commit,request=0,last=0,elapsed=0,frame=-1,width=0,height=0,cells=[],origin;
  const blockScroll=event=>event.preventDefault();
  function finish() {
    cancelAnimationFrame(request);request=0;active=false;canvas.hidden=true;canvas.dataset.phase='done';
    removeEventListener('wheel',blockScroll);
    removeEventListener('touchmove',blockScroll);
    onActive(false);
  }
  function draw() {
    ctx.clearRect(0,0,width,height);ctx.font='8px "Courier New",monospace';ctx.textBaseline='middle';
    const coverage=transitionOpacity(elapsed);
    ctx.globalAlpha=coverage;ctx.fillStyle='#233565';ctx.fillRect(0,0,width,height);
    const occupied=new Set();let count=0;
    for(const cell of cells) {
      const point=streamCharacter(cell,elapsed,origin);
      if(!point||point.alpha<=0||point.x<0||point.y<0||point.x>width||point.y>height)continue;
      const key=Math.floor(point.y/4)*Math.ceil(width/4)+Math.floor(point.x/4);
      if(occupied.has(key))continue;occupied.add(key);count++;
      ctx.fillStyle=cell.seed%9===0?'#b9fc9d':cell.seed%7===0?'#90e7e2':'#dce8fa';
      for(let tail=cell.seed%3===0?2:0;tail>=0;tail--){
        const p=tail?streamCharacter(cell,elapsed-tail*.018,origin):point;if(!p)continue;
        ctx.globalAlpha=p.alpha*(tail?.18/tail:.55+(cell.seed%40)/100);
        ctx.fillText(cell.char,p.x,p.y);
      }
    }
    ctx.globalAlpha=1;
    canvas.dataset.coverage=coverage.toFixed(3);canvas.dataset.flowing=String(count);
    canvas.dataset.phase=elapsed<.74?'fill':elapsed<1?'covered':'reveal';
  }
  function resize() {
    if(!active)return;
    const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
    origin={x:clamp(origin.x/Math.max(1,width))*rect.width,y:clamp(origin.y/Math.max(1,height))*rect.height};
    width=rect.width;height=rect.height;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    cells=[];
    for(let y=-height*.15;y<height*1.15;y+=7)for(let x=-width*.15;x<width*1.15;x+=6){
      const seed=((Math.round(x)+4001)*73856093^(Math.round(y)+4001)*19349663)>>>0;
      cells.push({dx:x-origin.x,dy:y-origin.y,seed,delay:(seed%997)/997*.24,phase:(seed%101)/101*Math.PI*2,char:chars[seed%chars.length]});
    }
    draw();
  }
  function tick(now) {
    if(!active)return;
    elapsed+=Math.min(.05,(now-last)/1000);last=now;
    const next=Math.floor(elapsed*40);
    if(next!==frame){frame=next;draw();}
    // Leave a fully opaque frame on screen before changing the underlying section.
    if(elapsed>=.9&&!committed){committed=true;commit();}
    if(elapsed>=1.65){finish();return;}
    request=requestAnimationFrame(tick);
  }
  new ResizeObserver(resize).observe(canvas);
  return {
    get active(){return active;},
    play(point,navigate) {
      if(active)return;
      if(!ctx||!canAnimate()){navigate();return;}
      // The hidden canvas is measured after revealing it; origin stays in visual screen coordinates.
      canvas.hidden=false;
      const shown=canvas.getBoundingClientRect();
      width=shown.width;height=shown.height;
      if(!width||!height){canvas.hidden=true;navigate();return;}
      origin={x:clamp((point.x-shown.left)/width)*width,y:clamp((point.y-shown.top)/height)*height};
      canvas.dataset.originX=origin.x.toFixed(1);canvas.dataset.originY=origin.y.toFixed(1);
      active=true;committed=false;commit=navigate;elapsed=.045;frame=-1;last=performance.now();
      onActive(true);resize();
      addEventListener('wheel',blockScroll,{passive:false});addEventListener('touchmove',blockScroll,{passive:false});
      request=requestAnimationFrame(tick);
    }
  };
}
