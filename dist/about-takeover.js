import {initRoute} from './about-route.js?v=118';
import {gsap} from './vendor/gsap/index.js';
import {ScrollTrigger} from './vendor/gsap/ScrollTrigger.js';
import {initNameChapter} from './about-signal.js?v=123';
import {initProfile,createDive} from './about-profile.js?v=123';

// Small seeded random so every visit builds the same figure and rays.
export function seeded(seed=1){
  let t=seed>>>0;
  return ()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};
}

// Paper strips placed where the pose's alpha is solid. alpha: Uint8 array (cols*rows), returns % positions.
export function stripLayout(alpha,cols,rows,word='GAMEDESIGN',seed=7){
  const rand=seeded(seed),out=[];let n=0;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(alpha[y*cols+x]<140||rand()>.8)continue;
    const jitterX=(rand()-.5)*.8,jitterY=(rand()-.5)*.8;
    out.push({x:(x+jitterX)/cols*100,y:(y+jitterY)/rows*100,w:3.2+rand()*5,h:1.05+rand()*.9,r:(rand()-.5)*70,ch:word[n++%word.length],fall:rand()});
  }
  return out;
}

// Rays leave one point and run off the screen; alternate a deep and a soft tone.
export function rayPolygons(cx,cy,count=26,seed=3,reach=1900){
  const rand=seeded(seed),rays=[];
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2+(rand()-.5)*.18,spread=.012+rand()*.05,start=60+rand()*40;
    const p=(ang,r)=>`${(cx+Math.cos(ang)*r).toFixed(1)},${(cy+Math.sin(ang)*r).toFixed(1)}`;
    rays.push({points:[p(a-spread*.2,start),p(a-spread,reach),p(a+spread,reach),p(a+spread*.2,start)].join(' '),soft:i%3===1});
  }
  return rays;
}

export function chapterAt(time,marks){let current=marks[0][0];for(const [name,at] of marks)if(time>=at)current=name;return current;}

const SVG='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs)=>{const el=document.createElementNS(SVG,tag);for(const k in attrs)el.setAttribute(k,attrs[k]);return el;};

// The strip figure: a four-point star (the brand mark), drawn to a small canvas and sampled.
export function starPath(ctx,cx,cy,r,waist=.16){
  ctx.beginPath();
  for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,rr=i%2?r*waist:r;ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}
  ctx.closePath();
}
function buildStrips(figure){
  const cols=40,rows=46,c=document.createElement('canvas');c.width=cols;c.height=rows;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#000';
  starPath(ctx,cols/2,rows/2,rows*.49,.34);ctx.fill();
  ctx.beginPath();ctx.arc(cols/2,rows/2,rows*.17,0,Math.PI*2);ctx.fill();
  const data=ctx.getImageData(0,0,cols,rows).data,alpha=new Uint8Array(cols*rows);
  for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
  const frag=document.createDocumentFragment();
  for(const s of stripLayout(alpha,cols,rows,figure.dataset.word)){
    const el=document.createElement('i');el.className='mj-strip';el.textContent=s.ch;el.dataset.fall=s.fall.toFixed(3);
    el.style.cssText=`--x:${s.x.toFixed(2)}%;--y:${s.y.toFixed(2)}%;--w:${s.w.toFixed(2)}%;--h:${s.h.toFixed(2)}%;--r:${s.r.toFixed(1)}deg;--fs:${(s.h*.62).toFixed(2)}vh`;
    frag.append(el);
  }
  figure.append(frag);return [...figure.children];
}

function buildSchool(root){
  const rays=root.querySelector('.sc-rays');
  for(const r of rayPolygons(890,296))rays.append(svgEl('polygon',{points:r.points,class:r.soft?'soft':''}));
  const pins=root.querySelector('.sc-pins');
  for(const [x,y] of [[310,560],[1150,700],[985,170],[205,265],[1265,385],[560,770],[860,560]]){
    const g=svgEl('g',{transform:`translate(${x} ${y})`});
    g.append(svgEl('path',{d:'M0 0C-6-14-24-26-24-44a24 24 0 0 1 48 0C24-26 6-14 0 0z'}),svgEl('circle',{cx:0,cy:-44,r:8}));
    pins.append(g);
  }
}

// A hand-drawn eye: jittered lid strokes and a ring of iris hairlines.
function buildEye(svg){
  const rand=seeded(11),lids=svg.querySelector('.bi-lids'),iris=svg.querySelector('.bi-iris');
  const stroke=(d,w)=>svgEl('path',{d,'stroke-width':w});
  for(let i=0;i<7;i++){
    const j=()=>(rand()-.5)*10;
    lids.append(stroke(`M${20+j()} ${118+j()}Q${200+j()} ${-4+j()*1.6} ${380+j()} ${108+j()}`,1+rand()*1.6));
    if(i<5)lids.append(stroke(`M${40+j()} ${126+j()}Q${200+j()} ${222+j()} ${362+j()} ${118+j()}`,.8+rand()*1.2));
  }
  for(let i=0;i<5;i++)lids.append(stroke(`M${70+i*12+(rand()-.5)*8} ${70-i*4}l${-8-rand()*10} ${-14-rand()*10}`,1));
  for(let i=0;i<90;i++){
    const a=i/90*Math.PI*2+(rand()-.5)*.05,r1=20+rand()*8,r2=48+rand()*16;
    iris.append(stroke(`M${(200+Math.cos(a)*r1).toFixed(1)} ${(116+Math.sin(a)*r1).toFixed(1)}L${(200+Math.cos(a)*r2).toFixed(1)} ${(116+Math.sin(a)*r2).toFixed(1)}`,.7+rand()*.9));
  }
  for(let i=0;i<3;i++)iris.append(svgEl('circle',{cx:200+(rand()-.5)*3,cy:116+(rand()-.5)*3,r:60+i*2+rand()*2,fill:'none',stroke:'currentColor','stroke-width':1+rand(),class:'ring'}));
  iris.append(svgEl('circle',{cx:200,cy:116,r:19,class:'pupil'}),svgEl('circle',{cx:210,cy:106,r:5,fill:'#fbfbff'}));
  iris.style.color='#1515ff';
}

function topOf(el){const plane=document.getElementById('world-plane');let t=0;for(let n=el;n&&n!==plane;n=n.offsetParent)t+=n.offsetTop;return t;}

// Each chapter: 0–.5 it arrives with the page, .5–.7 it holds, .7–1 it leaves.
const CHAPTERS={
  major(tl,ch){
    const strips=[...ch.querySelectorAll('.mj-strip')],fallers=strips.filter(s=>parseFloat(s.style.getPropertyValue('--y'))>55);
    tl.from(strips,{x:()=>gsap.utils.random(-500,500),y:()=>gsap.utils.random(-300,500),rotation:()=>gsap.utils.random(-180,180),opacity:0,duration:.4,stagger:{amount:.12,from:'random'}},0)
      .from(ch.querySelectorAll('.mj-title span'),{yPercent:110,opacity:0,duration:.22,stagger:.06},.12)
      .from(ch.querySelector('.mj-rule'),{scaleX:0,duration:.2},.26)
      .from(ch.querySelectorAll('.mj-meta > div, .tk-kicker'),{x:-30,opacity:0,stagger:.03,duration:.15},.3)
      .from(ch.querySelector('.mj-side'),{opacity:0,duration:.1},.4)
      .to(fallers,{y:()=>gsap.utils.random(260,600),x:()=>gsap.utils.random(-120,160),rotation:()=>gsap.utils.random(-140,140),opacity:0,duration:.3,ease:'power1.in',stagger:{amount:.12,from:'end'}},.66);
  },
  school(tl,ch){
    tl.from(ch.querySelector('.sc-grid'),{opacity:0,duration:.15},0)
      .from(ch.querySelectorAll('.sc-tex i'),{clipPath:'inset(0% 0% 100% 0%)',duration:.2,ease:'steps(8)',stagger:.04},.04)
      .from(ch.querySelector('.sc-person'),{y:120,opacity:0,duration:.2},.1)
      .from(ch.querySelectorAll('.sc-rays polygon'),{scale:0,svgOrigin:'890 296',duration:.25,stagger:{amount:.12,from:'random'}},.15)
      .from(ch.querySelectorAll('.sc-orbit, .sc-steps'),{opacity:0,duration:.12},.24)
      .from(ch.querySelectorAll('.sc-pins g'),{y:'-=320',opacity:0,duration:.2,ease:'bounce.out',stagger:.03},.26)
      .from(ch.querySelectorAll('.sc-pin-label'),{clipPath:'inset(0% 100% 0% 0%)',duration:.12,ease:'steps(10)',stagger:.05},.4)
      .from(ch.querySelectorAll('.sc-sparks path'),{scale:0,transformOrigin:'50% 50%',duration:.12,stagger:.03},.36)
      .from(ch.querySelectorAll('.tk-kicker, .sc-title span, .sc-place'),{y:40,opacity:0,stagger:.04,duration:.15},.3)
      .from(ch.querySelector('.sc-pixel'),{opacity:0,duration:.1,ease:'steps(5)'},.42)
      .to(ch.querySelector('.sc-rays'),{rotation:16,svgOrigin:'890 296',duration:.8,ease:'none'},.2);
  },
  bio(tl,ch){
    tl.from(ch.querySelector('.bi-tag span'),{clipPath:'inset(0% 100% 0% 0%)',duration:.18,ease:'steps(14)'},.04)
      .from(ch.querySelectorAll('.bi-tag i, .bi-bars i'),{scaleX:0,stagger:.02,duration:.15},.06)
      .from(ch.querySelector('.bi-file'),{opacity:0,duration:.1,ease:'steps(4)'},.1)
      .from(ch.querySelectorAll('.bi-lids path'),{opacity:0,stagger:{amount:.2},duration:.03},.08)
      .from(ch.querySelector('.bi-iris'),{scale:0,svgOrigin:'200 116',duration:.2,ease:'back.out(1.4)'},.24)
      .from(ch.querySelectorAll('.tk-kicker, .bi-title'),{clipPath:'inset(0% 100% 0% 0%)',duration:.18,ease:'steps(18)',stagger:.06},.26)
      .from(ch.querySelector('.bi-text'),{opacity:0,duration:.08},.28)
      .fromTo(ch.querySelectorAll('.bi-text mark'),{'--open':0},{'--open':1,duration:.05,stagger:.03,ease:'none'},.3);
  },
  exp(tl,ch){
    tl.from(ch.querySelector('.ex-band'),{scaleY:0,duration:.2},0)
      .from(ch.querySelectorAll('.ex-lines circle, .ex-lines ellipse, .ex-lines path'),{opacity:0,stagger:{amount:.15},duration:.05},.05)
      .from(ch.querySelectorAll('.ex-dots'),{clipPath:'inset(0% 0% 100% 0%)',duration:.2,ease:'steps(12)',stagger:.06},.1)
      .from(ch.querySelector('.ex-orb'),{scale:.4,opacity:0,transformOrigin:'50% 50%',duration:.25},.12)
      .from(ch.querySelectorAll('.tk-kicker, .ex-title'),{clipPath:'inset(0% 100% 0% 0%)',duration:.18,ease:'steps(12)',stagger:.05},.16)
      .from(ch.querySelectorAll('.ex-card'),{x:i=>i%2?-260:260,opacity:0,clipPath:'inset(0% 0% 60% 0%)',duration:.14,stagger:.06},.2)
      .to(ch.querySelector('.ex-star'),{rotation:180,svgOrigin:'1180 112',duration:1,ease:'none'},0);
  }
};

export async function initAboutChapters(){
  const chapters=[...document.querySelectorAll('.about-ch')];
  if(!chapters.length)return null;
  const byName=n=>chapters.find(c=>c.dataset.chapter===n);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Chapters can be taken out of the page one by one; build only what is there.
  const major=byName('major'),school=byName('school'),bio=byName('bio');
  if(major)buildStrips(major.querySelector('.mj-figure'));
  if(school)buildSchool(school);
  if(bio)buildEye(bio.querySelector('.bi-eye'));
  const route=document.querySelector('.ch-route');if(route)initRoute(route,{reduced});
  const nameArt=byName('name')?.querySelector('#about-kv');
  const name=nameArt?initNameChapter(nameArt):null;
  const profileRoot=byName('name')?.querySelector('.pf');
  const profile=profileRoot?initProfile(profileRoot):null;
  if(reduced){name?.setActive(false);profile?.arrive.progress(1);return {mode:'static'};}

  function trackName(ch){
    const depth=name.scrub(gsap.timeline({paused:true}));
    const stage=ch.querySelector('.ab-stage'),hold=ch.querySelector('.scene-hold');
    const dive=profile&&stage&&hold?createDive({stage,kv:nameArt,target:nameArt.querySelectorAll('.kv-letters > span')[2],
      portal:stage.querySelector('.ab-portal'),profile:profileRoot,arrive:profile.arrive,turn:profile.turn,burstAt:profile.burstAt,layout:profile.layout}):null;
    const seam=()=>topOf(ch)+(document.getElementById('world-plane')?.offsetTop||0);
    let near=false,travel=0,pin=0;
    if(dive){
      const seek=self=>{
        pin=gsap.utils.clamp(0,1,(self.progress-.1)/.8);
        dive.seek(pin);update();
      };
      const pages=ScrollTrigger.create({start:seam,end:()=>seam()+hold.offsetHeight,onUpdate:seek,
        onRefresh(self){seek(self);dive.relayout();}});
      installPageStops(pages,nameArt);
      document.fonts?.ready.then(()=>dive.relayout());
    }
    function update(){
      const visible=Number(nameArt.dataset.sheetProgress??Math.min(1,travel/.58));
      const progress=introAt(visible,Number(nameArt.dataset.introStart??.5));
      name.setActive(near&&progress>0&&pin<.42);
      profile?.setActive(near&&pin>.43);
      name.seek(progress);
      depth.progress(progress*.5+(visible>=1?Math.max(0,travel-.5):0));
    }
    function sync(self){
      near=self.isActive;travel=self.progress;ch.classList.toggle('is-near',near);update();
    }
    nameArt.addEventListener('about-sheet-progress',update);
    update();
    return ScrollTrigger.create({start:()=>topOf(ch)-innerHeight,end:()=>topOf(ch)+ch.offsetHeight,
      onToggle:sync,onUpdate:sync,onRefresh:sync});
  }
  gsap.registerPlugin(ScrollTrigger);
  const triggers=chapters.map(ch=>{
    if(ch.dataset.chapter==='name'&&name)return trackName(ch);
    const tl=gsap.timeline({defaults:{ease:'power2.out'}});
    CHAPTERS[ch.dataset.chapter]?.(tl,ch);
    const back=ch.querySelectorAll('[data-layer="back"]'),front=ch.querySelectorAll('[data-layer="front"]');
    if(back.length)tl.fromTo(back,{'--sy':'60px'},{'--sy':'-60px',duration:1,ease:'none'},0);
    if(front.length)tl.fromTo(front,{'--sy':'200px'},{'--sy':'-200px',duration:1,ease:'none'},0);
    const layers=[...back].map(n=>[n,-8]).concat([...front].map(n=>[n,28])).map(([n,k])=>({k,x:gsap.quickTo(n,'x',{duration:.9,ease:'power3'}),y:gsap.quickTo(n,'y',{duration:.9,ease:'power3'})}));
    ch.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=ch.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width*2-1,ny=(e.clientY-r.top)/r.height*2-1;layers.forEach(l=>{l.x(nx*l.k);l.y(ny*l.k*.5);});});
    ch.addEventListener('pointerleave',()=>layers.forEach(l=>{l.x(0);l.y(0);}));
    tl.set({},{},1);
    return ScrollTrigger.create({animation:tl,scrub:.5,invalidateOnRefresh:true,
      start:()=>topOf(ch)-innerHeight,end:()=>topOf(ch)+ch.offsetHeight,
      onToggle:self=>ch.classList.toggle('is-near',self.isActive)});
  });

  if(bio){
    const iris=bio.querySelector('.bi-iris');
    const eyeX=gsap.quickTo(iris,'x',{duration:.5,ease:'power3'}),eyeY=gsap.quickTo(iris,'y',{duration:.5,ease:'power3'});
    bio.addEventListener('pointermove',e=>{
      const r=bio.getBoundingClientRect();
      eyeX(gsap.utils.clamp(-22,22,((e.clientX-r.left)/r.width-.5)*60));eyeY(gsap.utils.clamp(-10,10,((e.clientY-r.top)/r.height-.35)*30));
    });
  }

  let pending;const refresh=()=>{clearTimeout(pending);pending=setTimeout(()=>ScrollTrigger.refresh(),150);};
  new ResizeObserver(refresh).observe(document.getElementById('world-plane')||document.body);
  return {mode:'live',triggers,name};
}

// A stroke may stop at the next page in its direction. If native scrolling has
// already crossed that stop, hold the current frame until the next stroke.
export function aboutPageStop(y,delta,origin,first,second,introComplete){
  if(delta>0 && y>=first-1 && y<second-1)
    return introComplete && origin>=first-1 ? second : y;
  if(delta<0){
    if(y>second+1 && y+delta<=second) return second;
    if(y>first+1 && y<=second+1) return origin>second+1 ? y : first;
  }
  return null;
}

function installPageStops(pages,art){
  let last=-Infinity,origin=0,direction=0,held=false,anim=null;
  const interrupt=()=>{anim?.kill();anim=null;held=false;last=-Infinity;};
  for(const type of ['pointerdown','touchstart','keydown','resize'])addEventListener(type,interrupt,{passive:true});
  addEventListener('wheel',event=>{
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||!event.deltaY||
      event.target.closest?.('dialog[open],[popover]:popover-open,textarea,input,select,[contenteditable="true"]')||
      matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const now=performance.now(),y=scrollY,sign=Math.sign(event.deltaY);
    if(direction!==sign)interrupt();
    if(now-last>=350){origin=y;held=false;}
    direction=sign;last=now;
    if(anim||held){event.preventDefault();return;}
    const first=pages.start,second=first+.95*(pages.end-first);
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    const target=aboutPageStop(y,delta,origin,first,second,art.dataset.introState==='complete');
    if(target===null)return;
    event.preventDefault();held=true;
    if(target===y)return;
    const playhead={y};
    anim=gsap.to(playhead,{y:target,duration:Math.min(2.4,.7+Math.abs(target-y)/1500),ease:'power2.inOut',
      onUpdate:()=>scrollTo({top:playhead.y,behavior:'instant'}),onComplete:()=>{anim=null;held=true;}});
  },{capture:true,passive:false});
}

// The measured threshold corresponds to the lip of the sheet crossing the viewport midpoint.
export const introAt=(visible,start=.5)=>Math.max(0,Math.min(1,(visible-start)/(1-start)));

if(typeof document!=='undefined')initAboutChapters();
