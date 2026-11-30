import {gsap} from './vendor/gsap/index.js';
import {initCrowd} from './about-crowd.js?v=123';

// About, page 2: the profile. A sunburst of cobalt rays from a point right of centre; six of them are wide beams
// with a line of the profile set into them, cream on cobalt, no card behind. The camera arrives here by diving
// into the middle of the name on page 1 and pulling back out of the burst's centre.

const SVG='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const n=document.createElementNS(SVG,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n;};
export const BURST={x:1080,y:380};

export function seeded(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

// Beam angles (degrees, SVG: 0 points right, 90 down), one per fact, scattered among the rays like they are:
// role, now, before, engines, 3D, story. Long lines get the flatter angles; nothing points down into the figure.
export const BEAM_ANGLES=[204,172,149,331,353,229];
export function beamAngles(count=6){return BEAM_ANGLES.slice(0,count);}
const angleGap=(a,b)=>Math.abs(((a-b)%360+540)%360-180);

// Thin rays all around, kept off the beams so the text stays legible.
export function thinRays(cx,cy,{count=34,seed=3,reach=2200,avoid=BEAM_ANGLES,clear=6,arc=[0,360]}={}){
  const rand=seeded(seed),out=[];
  for(let i=0;i<count;i++){
    const deg=arc[0]+(i+rand())/count*(arc[1]-arc[0]);
    const norm=(deg%360+360)%360;
    if(avoid.some(b=>angleGap(norm,b)<clear))continue;
    const a=norm*Math.PI/180,spread=.01+rand()*.045,start=70+rand()*40;
    const p=(ang,r)=>`${(cx+Math.cos(ang)*r).toFixed(1)},${(cy+Math.sin(ang)*r).toFixed(1)}`;
    out.push({points:[p(a-spread*.2,start),p(a-spread,reach),p(a+spread,reach),p(a+spread*.2,start)].join(' '),soft:i%3===1});
  }
  return out;
}

// Near big, far small: walking out from the burst (far) along a beam, each glyph is set a little larger.
// Sizes come back in reading order; innerFirst says whether reading starts at the burst (beams pointing right)
// or ends there (beams pointing left). rOut is where the line ends on the outside.
export function perspectiveSizes(text,rIn,{base=12,slope=.042,adv=.62,innerFirst=false,from=rIn}={}){
  const chars=[...text],sizes=new Array(chars.length);let r=from;
  const order=innerFirst?chars.map((_,i)=>i):chars.map((_,i)=>chars.length-1-i);
  for(const i of order){const size=base+slope*(r-rIn);sizes[i]=size;r+=size*(chars[i]===' '?.3:/[\u2e80-\u9fff\uff00-\uffef]/u.test(chars[i])?1:adv);}
  return {chars,sizes,rOut:r};
}

// The tunnel: rectangles around the burst growing geometrically outward (the burst is far away), alternate
// bands faintly filled, lines thickening as they come near.
export function tunnelRings(cx,cy,{count=13,first=34,grow=1.32,aspect=1.6}={}){
  const out=[];
  for(let n=0;n<count;n++){
    const w=first*grow**n,h=w/aspect,w2=w*grow,h2=h*grow;
    const rect=(a,b)=>`M${(cx-a).toFixed(1)},${(cy-b).toFixed(1)}H${(cx+a).toFixed(1)}V${(cy+b).toFixed(1)}H${(cx-a).toFixed(1)}Z`;
    out.push({d:rect(w,h),w:.6+n*.22,band:false});
    if(n%2)out.push({d:rect(w2,h2)+rect(w,h),w:0,band:true});
  }
  return out;
}
export function tunnelSpokes(cx,cy,{count=28,reach=2400}={}){
  return Array.from({length:count},(_,i)=>{const a=(i+.5)/count*Math.PI*2;return {x:cx+Math.cos(a)*reach,y:cy+Math.sin(a)*reach};});
}

// A comic-book blast: a jagged star with uneven spikes.
export function blastPoints(cx,cy,rIn,rOut,spikes=13,seed=5){
  const rand=seeded(seed),pts=[];
  for(let i=0;i<spikes*2;i++){
    const a=(i/(spikes*2))*Math.PI*2+(rand()-.5)*.18,r=i%2?rIn*(.8+rand()*.35):rOut*(.72+rand()*.5);
    pts.push(`${(cx+Math.cos(a)*r).toFixed(1)},${(cy+Math.sin(a)*r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function initProfile(root){
  const beamsSvg=root.querySelector('.pf-beams'),layers=[...root.querySelectorAll('.pf-layer')];
  // Backdrop: the crosswalk crowd (about-crowd.js), cream and cobalt, a few walkers under red PERSON boxes.
  const crowdCanvas=root.querySelector('.pf-crowd'),crowd=crowdCanvas?initCrowd(crowdCanvas):null;

  const {x:cx,y:cy}=BURST;
  const rays=root.querySelector('.pf-rays'),turn=el('g',{class:'pf-turn'});
  rays.replaceWith(turn);turn.append(rays);
  for(const r of thinRays(cx,cy,{count:34}).concat(thinRays(cx,cy,{count:30,seed:11,arc:[105,255]})))rays.append(el('polygon',{points:r.points,class:r.soft?'soft':''}));
  const pins=root.querySelector('.pf-pins');
  for(const [x,y] of [[1080,60],[880,70],[1370,700]]){
    // Outer group: placed and dropped in by the arrival; inner group: bobs. Separate transforms, no tug-of-war.
    const g=el('g',{transform:`translate(${x} ${y})`}),inner=el('g',{class:'bob'});
    inner.append(el('path',{d:'M0 0C-6-14-24-26-24-44a24 24 0 0 1 48 0C24-26 6-14 0 0z'}),el('circle',{cx:0,cy:-44,r:8}));
    g.append(inner);pins.append(g);
  }

  // The beams: one per fact in the (visually hidden, readable) list.
  const facts=[...root.querySelectorAll('.pf-facts li')];
  const fan=el('g',{class:'pf-fan'});beamsSvg.append(fan);
  const beams=beamAngles(facts.length).map((deg,i)=>{
    const lead=i===0,r0=120,rIn=r0+40,r1=2200,rand=seeded(40+i);
    // Beams pointing right read outward from the burst; beams pointing left read in toward it.
    const right=Math.cos(deg*Math.PI/180)>0,dir=right?1:-1;
    const tune={...(lead?{base:16,slope:.05}:{base:12,slope:.04+rand()*.008}),innerFirst:right};
    // The beam is a wedge that keeps pace with the type: narrow at the far (inner) end, wide where it is near.
    const half=r=>(tune.base+tune.slope*Math.max(0,r-rIn))*.8+5+rand()*3;
    const hIn=half(r0),hOut=half(r1);
    const wedge=[[cx+dir*r0,cy-hIn],[cx+dir*r1,cy-hOut],[cx+dir*r1,cy+hOut],[cx+dir*r0,cy+hIn]].map(([x,y])=>`${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const g=el('g',{transform:`rotate(${(right?deg:deg-180).toFixed(2)} ${cx} ${cy})`});
    const side=el('polygon',{points:wedge,class:'pf-beam-side',transform:'translate(0 7)'}),bar=el('polygon',{points:wedge,class:'pf-beam'});
    const text=el('text',{x:cx+dir*rIn,y:cy,'text-anchor':right?'start':'end','dominant-baseline':'central',class:lead?'pf-line lead':'pf-line'});
    const put=(set,cls,scale=1)=>set.chars.forEach((ch,j)=>{const t=el('tspan',{class:cls,'font-size':(set.sizes[j]*scale).toFixed(2)});t.textContent=ch;text.append(t);});
    function updateText(){
      const key=facts[i].dataset.k+'   ',value=facts[i].textContent.trim();
      const first=perspectiveSizes(right?key:value,rIn,tune);
      const second=perspectiveSizes(right?value:key,rIn,{...tune,from:first.rOut});
      text.replaceChildren();put(right?first:second,'k',.42);put(right?second:first,'v');
    }
    updateText();
    g.append(side,bar,text);fan.append(g);
    return {g,bar,side,text,updateText};
  });
  root.closest('#about')?.addEventListener('about-copychange',()=>{
    for(const beam of beams)beam.updateText();
  });

  // The blast where the head was: a jagged star, a cream core, and streaks flying out along the rays.
  const boom=root.querySelector('.pf-boom'),streaks=root.querySelector('.pf-streaks');
  const blastOut=el('polygon',{points:blastPoints(cx,cy,46,104,13,5),class:'pf-blast'}),blastIn=el('polygon',{points:blastPoints(cx,cy,26,62,11,9),class:'pf-blast-core'});
  boom.append(blastOut,blastIn);
  const boomP={s:1,a:0};
  const drawBoom=()=>boom.setAttribute('transform',`translate(${cx} ${cy}) rotate(${boomP.a.toFixed(2)}) scale(${boomP.s.toFixed(3)}) translate(${-cx} ${-cy})`);
  drawBoom();
  const throb=gsap.timeline({repeat:-1,paused:true,repeatRefresh:true})
    .to(boomP,{s:'random(1.04,1.14)',a:'random(-7,7)',duration:.09,ease:'steps(1)',onUpdate:drawBoom})
    .to(boomP,{s:'random(.9,.98)',a:'random(-4,4)',duration:.11,ease:'steps(1)',onUpdate:drawBoom})
    .to(boomP,{s:1,a:0,duration:.5,ease:'power2.out',onUpdate:drawBoom});
  const flights=Array.from({length:22},(_,i)=>{
    const line=el('line',{class:'pf-streak'});streaks.append(line);
    const f={r:0,len:0,o:0,a:0,line};
    const draw=()=>{const c=Math.cos(f.a),s=Math.sin(f.a),r2=f.r+f.len;
      line.setAttribute('x1',(cx+c*f.r).toFixed(1));line.setAttribute('y1',(cy+s*f.r).toFixed(1));
      line.setAttribute('x2',(cx+c*r2).toFixed(1));line.setAttribute('y2',(cy+s*r2).toFixed(1));line.setAttribute('opacity',f.o.toFixed(2));};
    // Streaks never fly down into the figure.
    const pick=()=>{let d;do d=Math.random()*360;while(d>55&&d<125);return d*Math.PI/180;};
    f.a=pick();
    return gsap.timeline({repeat:-1,repeatRefresh:true,paused:true,delay:i*.09,onRepeat(){f.a=pick();}})
      .fromTo(f,{r:70,len:10,o:1},{r:()=>500+Math.random()*700,len:()=>60+Math.random()*120,o:0,duration:()=>.7+Math.random()*.6,ease:'power2.in',onUpdate:draw},0);
  });

  // Loops: rays turn, sparks blink, pins bob. Paused when the page is not on screen.
  // Ray transforms are written as attributes around the burst centre (no transform-origin bookkeeping).
  const rayP={spin:0,x:0,y:0,turn:0,lean:0};
  const drawRays=()=>{rays.setAttribute('transform',`translate(${rayP.x.toFixed(2)} ${rayP.y.toFixed(2)}) rotate(${rayP.spin.toFixed(3)} ${cx} ${cy})`);
    turn.setAttribute('transform',`rotate(${rayP.turn.toFixed(3)} ${cx} ${cy})`);fan.setAttribute('transform',`rotate(${rayP.lean.toFixed(3)} ${cx} ${cy})`);};
  drawRays();
  const spin=gsap.to(rayP,{spin:360,duration:240,ease:'none',repeat:-1,paused:true,onUpdate:drawRays});
  const sparks=gsap.to(root.querySelectorAll('.pf-sparks path'),{scale:.4,transformOrigin:'50% 50%',duration:.6,ease:'steps(3)',repeat:-1,yoyo:true,stagger:{each:.35,repeat:-1,yoyo:true},paused:true});
  const bob=gsap.to(pins.querySelectorAll('.bob'),{y:'-=10',duration:1.1,ease:'sine.inOut',repeat:-1,yoyo:true,stagger:{each:.22,repeat:-1,yoyo:true},paused:true});
  // The PERSON box on the figure re-acquires now and then.
  const tag=root.querySelector('.pf-tag');
  const lock=gsap.timeline({repeat:-1,repeatDelay:1.6,paused:true,repeatRefresh:true})
    .to(tag,{x:'random(-8,8)',y:'random(-6,6)',scale:'random(.97,1.04)',transformOrigin:'50% 50%',duration:.06,ease:'steps(1)'})
    .to(tag,{opacity:.35,duration:.05,ease:'steps(1)',yoyo:true,repeat:3})
    .to(tag,{x:0,y:0,scale:1,duration:.3,ease:'power3.out'});
  const loops=[spin,sparks,bob,throb,lock,...flights,...(crowd?[crowd]:[])];
  let active=false;
  const setActive=v=>{if(v===active)return;active=v;loops.forEach(l=>v?l.resume():l.pause());};

  // Depth: the layers sit at different distances from a camera looking at the burst; all of them scale about the
  // burst so it stays put, and the world turns a little (the left, where the type is, comes toward you).
  // Depth without 3D: a tunnel grid that recedes into the burst, wedge beams, type near big / far small,
  // and layers that drift by different amounts with the pointer. Everything stays flat vector, so it stays sharp.
  const geo={bx:0,by:0};
  function layout(){
    // Layers are 1.36x the frame (room to turn); their viewBox is widened to match, so the art keeps its scale.
    const art=root.querySelector('.pf-illustration');
    const W=art.offsetWidth,H=art.offsetHeight,LW=W*1.36,LH=H*1.36,sc=Math.max(W/1440,H/900);
    const lx=LW/2+(cx-720)*sc,ly=LH/2+(cy-450)*sc;
    geo.bx=-.18*W+lx;geo.by=-.18*H+ly;crowd?.resize();
    root.style.setProperty('--bx',geo.bx.toFixed(1)+'px');root.style.setProperty('--by',geo.by.toFixed(1)+'px');
    layers.forEach(l=>{l.style.setProperty('--lx',lx.toFixed(1)+'px');l.style.setProperty('--ly',ly.toFixed(1)+'px');});
  }
  layout();
  // Pointer parallax: far layers drift little, near layers more. The burst-centred layers move together.
  const DEPTH={'l-grid':.35,'l-rays':1,'l-mid':.7,'l-beams':1,'pf-flat':1,'l-front':1.9};
  const drift=[...layers,root.querySelector('.pf-flat')].map(n=>{const k=[...n.classList].map(c=>DEPTH[c]).find(v=>v!==undefined)??1;
    return {k,x:gsap.quickTo(n,'x',{duration:1.1,ease:'power3'}),y:gsap.quickTo(n,'y',{duration:1.1,ease:'power3'})};});

  // Pointer: the world turns toward the pointer, the fan leans, the far layers drift.
  const lean=gsap.quickTo(rayP,'lean',{duration:1,ease:'power3',onUpdate:drawRays});
  const far=gsap.quickTo(rayP,'x',{duration:1.2,ease:'power3',onUpdate:drawRays}),farY=gsap.quickTo(rayP,'y',{duration:1.2,ease:'power3',onUpdate:drawRays});
  root.addEventListener('pointermove',e=>{
    if(!active||e.pointerType==='touch')return;
    const r=root.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width*2-1,ny=(e.clientY-r.top)/r.height*2-1;
    lean(ny*-2.2);far(nx*-6);farY(ny*-4);drift.forEach(d=>{d.x(nx*-10*d.k);d.y(ny*-6*d.k);});
  });
  root.addEventListener('pointerleave',()=>{lean(0);far(0);farY(0);drift.forEach(d=>{d.x(0);d.y(0);});});

  // The arrival, as a timeline from 0 to 1 the transition scrubs: beams shoot out of the centre, then the lines.
  const arrive=gsap.timeline({paused:true});
  arrive.fromTo(boomP,{s:0},{s:1,duration:.3,ease:'back.out(3)',onUpdate:drawBoom},0);
  beams.forEach((b,i)=>arrive.from([b.side,b.bar],{scaleX:0,svgOrigin:`${cx} ${cy}`,duration:.45,ease:'power3.out'},i*.06));
  arrive
    .from(beams.map(b=>b.text),{x:60,opacity:0,duration:.35,stagger:.07,ease:'power2.out'},.25)
    .from(root.querySelectorAll('.pf-orbit, .pf-steps, .pf-floor'),{opacity:0,duration:.3},.1)
    .from(pins.children,{y:'-=300',opacity:0,duration:.35,ease:'bounce.out',stagger:.05},.35);
  return {setActive,arrive,turn:{set(a){rayP.turn=a;drawRays();}},burst:BURST,layout,burstAt:()=>({x:geo.bx,y:geo.by})};
}

// Reveal the profile through the centre of the name, keeping the poster behind the aperture.
export function createDive({stage,kv,target,portal,profile,arrive,turn,burstAt,layout}){
  const turnP={a:-35},camera={offset:1};
  let dx=0,dy=0;
  const setX=gsap.quickSetter(profile,'x','px'),setY=gsap.quickSetter(profile,'y','px');
  const placeCamera=()=>{setX(dx*camera.offset);setY(dy*camera.offset);};
  const measure=()=>{
    let x=target.offsetWidth/2,y=target.offsetHeight*.55;
    for(let n=target;n&&n!==kv;n=n.offsetParent){x+=n.offsetLeft;y+=n.offsetTop;}
    const px=kv.offsetLeft+x,py=kv.offsetTop+y;
    layout();const burst=burstAt();
    dx=px-burst.x;dy=py-burst.y;
    kv.style.transformOrigin=`${x}px ${y}px`;
    profile.style.transformOrigin=`${burst.x}px ${burst.y}px`;
    portal.style.setProperty('--cx',px+'px');portal.style.setProperty('--cy',py+'px');
    profile.style.setProperty('--cx',burst.x+'px');profile.style.setProperty('--cy',burst.y+'px');
    placeCamera();
  };
  measure();
  const tl=gsap.timeline({paused:true});
  // The profile opens out of the letter. Its opaque surface covers the poster naturally.
  tl.fromTo(kv,{scale:1},{scale:1.8,duration:.48,ease:'power2.inOut',immediateRender:false},0)
    .fromTo(portal,{autoAlpha:0},{autoAlpha:.6,duration:.12,ease:'sine.inOut',immediateRender:false},.1)
    .to(portal,{autoAlpha:0,duration:.2,ease:'sine.out'},.22)
    .fromTo(profile,{scale:2.7},{scale:1,duration:.64,ease:'power2.out',immediateRender:false},.12)
    .fromTo(camera,{offset:1},{offset:0,duration:.64,ease:'power2.out',onUpdate:placeCamera,immediateRender:false},.12)
    .set(profile,{autoAlpha:1},.16)
    .fromTo(profile,{'--r':'0%'},{'--r':'155%',duration:.53,ease:'power1.inOut',immediateRender:false},.16)
    .fromTo(turnP,{a:-35},{a:0,duration:.58,ease:'power2.out',immediateRender:false,onUpdate:()=>turn.set(turnP.a)},.16)
    .to(arrive,{progress:1,duration:.46,ease:'none'},.27)
    .set({},{},1);
  return {
    timeline:tl,
    seek:gsap.quickTo(tl,'progress',{duration:.45,ease:'power2.out'}),
    relayout:measure
  };
}
