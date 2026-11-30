import { screenContentPoint } from './screen-lens.js';
import { characterViewport } from './character.js';

const clamp=value=>Math.max(0,Math.min(1,value));
const random=seed=>{const n=Math.sin(seed*127.1+311.7)*43758.5453;return n-Math.floor(n);};

export function makeRippleParticles(seed,count=2600) {
  return Array.from({length:count},(_,i)=>{
    const key=seed+i*7,offset=(random(key+1)+random(key+2)-1)*38;
    return {angle:(i+random(key)*.18)/count*Math.PI*2,phase:random(seed)*Math.PI*2,
      gain:1-Math.abs(offset)/95,offset,delay:0,life:3.1,colour:i%3};
  });
}

export function rippleParticle(p,time) {
  const age=Math.max(0,time-p.delay),angle=p.angle;
  const radius=600*(1-Math.exp(-age*.4))/.4;
  const wobble=1+.035*Math.sin(angle*3+p.phase-age*.8)+.018*Math.sin(angle*5-p.phase+age*.6);
  const distance=Math.max(0,radius*wobble+p.offset*clamp(age/.2));
  return {x:Math.cos(angle)*distance,y:Math.sin(angle)*distance,
    opacity:p.gain*clamp(age/.1)*Math.pow(1-clamp(age/p.life),1.3)};
}

export function createSignalRipple(canvas,{onFrame,onReach,isActive,getViewport,getLensViewport}) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz@#%&+=:;/[]{}<>';
  let width=0,height=0,waves=[],request=0,last=0,frame=-1;
  function resize(){width=canvas.clientWidth;height=canvas.clientHeight;waves=[];onFrame([]);}
  function tick(now) {
    const dt=Math.min(.1,(now-last)/1000);last=now;
    if(!isActive()||document.hidden){waves=[];onFrame([]);canvas.dataset.waves='0';request=0;return;}
    for(const wave of waves)wave.time+=dt;
    waves=waves.filter(wave=>wave.time<4.5);
    const next=Math.floor(now/50);
    if(frame!==next){
      frame=next;
      const {cw,ch,top,columns}=getViewport?.()??characterViewport(width,height),cells=new Map();
      const center=(x,y)=>({x:(Math.floor(x/cw)+.5)*cw,y:top+(Math.floor((y-top)/ch)+.5)*ch});
      for(const wave of waves) {
        for(let i=0;i<wave.particles.length;i++) {
          const particle=wave.particles[i],head=rippleParticle(particle,wave.time),old=rippleParticle(particle,wave.drawn);
          const to=center(wave.x+head.x,wave.y+head.y),from=center(wave.x+old.x,wave.y+old.y);
          // Only the drawn fragments can wake her; empty space between them cannot.
          if(!wave.hit&&head.opacity>.1&&onReach(from,to))wave.hit=true;
          for(let tail=3;tail>=0;tail--) {
            const point=rippleParticle(particle,wave.time-tail*.016),alpha=point.opacity*Math.pow(.69,tail);
            if(alpha<.015)continue;
            const x=wave.x+point.x,y=wave.y+point.y;
            if(x<0||x>=width||y<0||y>=height)continue;
            const col=Math.floor(x/cw),row=Math.floor((y-top)/ch),key=row*columns+col;
            const hash=Math.floor(random(key*7+Math.floor(wave.time*8)*43)*997);
            if((cells.get(key)?.opacity??0)<alpha)cells.set(key,{col,row,opacity:alpha,colour:particle.colour,char:chars[hash%chars.length],block:tail===0&&alpha>.16&&hash%9<2,
              head:tail===0,dx:Math.cos(particle.angle)*particle.gain,dy:Math.sin(particle.angle)*particle.gain});
          }
        }
        wave.drawn=wave.time;
      }
      onFrame([...cells.values()]);
    }
    canvas.dataset.waves=String(waves.length);
    request=waves.length?requestAnimationFrame(tick):0;
    if(!waves.length)onFrame([]);
  }
  document.getElementById('top').addEventListener('pointerdown',event=>{
    if(event.button!==0||event.target.closest('a,button')||!isActive())return;
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    const {x,y}=screenContentPoint(event.clientX,event.clientY,rect,width,height,getLensViewport?getLensViewport():rect);
    if(reduced.matches){onReach({x,y},{x,y});return;}
    waves=waves.slice(-2);waves.push({x,y,time:0,drawn:0,hit:false,particles:makeRippleParticles(Math.random()*10000)});
    if(!request){last=performance.now();request=requestAnimationFrame(tick);}
  });
  new ResizeObserver(resize).observe(canvas);resize();
}
