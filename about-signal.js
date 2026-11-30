import {gsap} from './vendor/gsap/index.js';
import {isChinese} from './site-language.js';

// Deterministic barcode: the same string always prints the same bars.
export function barcode(text,width=160){
  let seed=0;for(const ch of text)seed=(seed*31+ch.charCodeAt(0))>>>0;
  const stops=[];let x=0,on=true;
  while(x<width){
    seed=(seed*1103515245+12345)>>>0;
    const w=on?1+seed%4:1+(seed>>5)%3;
    stops.push(`${on?'currentColor':'transparent'} ${x}px ${Math.min(width,x+w)}px`);x+=w;on=!on;
  }
  return `linear-gradient(90deg,${stops.join(',')})`;
}

// A box around a set of rectangles, padded; rects are {x,y,w,h} in the same space.
export function unionBox(rects,pad=0){
  const x1=Math.min(...rects.map(r=>r.x))-pad,y1=Math.min(...rects.map(r=>r.y))-pad;
  const x2=Math.max(...rects.map(r=>r.x+r.w))+pad,y2=Math.max(...rects.map(r=>r.y+r.h))+pad;
  return {x:x1,y:y1,w:x2-x1,h:y2-y1};
}

export function seeded(seed=1){let t=seed>>>0;return()=>{t=(t*1664525+1013904223)>>>0;return t/4294967296;};}

// Drips under one letter: where they hang, how far they run, how fast, and whether a drop lets go.
export function dripLayout(runs,bandBottom,rand,count=4){
  if(!Array.isArray(runs))runs=[runs];
  const out=[];
  for(let i=0;i<count;i++){
    const run=runs[i%runs.length],w=Math.min(run.w*.7,8+rand()*16),x=run.x+run.w*(.15+.7*rand())-w/2;
    out.push({x,y:bandBottom-30,w,len:70+rand()*(i%2?260:140),bulb:w*(.62+rand()*.32),delay:rand()*.5,falls:rand()<.28});
  }
  return out;
}

// The ribbon: a centre line across the whole frame and a width that swells and thins like a brush.
// A drip's neck: wide where it leaves the pool, thinning to a rope that feeds the bulb.
export function dripBody(x,y,w,len){
  if(len<=.5)return '';
  const c=x+w/2,top=w*(1.05+Math.min(1,len/60)*.55),neck=w*.38,foot=w*.5,k=Math.min(len,w*2.2);
  return `M${(c-top).toFixed(1)},${y.toFixed(1)}Q${(c-neck).toFixed(1)},${(y+k*.35).toFixed(1)} ${(c-neck).toFixed(1)},${(y+k).toFixed(1)}L${(c-foot).toFixed(1)},${(y+len).toFixed(1)}L${(c+foot).toFixed(1)},${(y+len).toFixed(1)}L${(c+neck).toFixed(1)},${(y+k).toFixed(1)}Q${(c+neck).toFixed(1)},${(y+k*.35).toFixed(1)} ${(c+top).toFixed(1)},${y.toFixed(1)}Z`;
}

// A sheet of paint on one letter. Its top edge slides down unevenly: the middle runs first, the edges lag.
export const CURTAIN_LAG=.38;
export function curtainGeo(x0,x1,top,bottom,rand,n=18){
  const lag=[];for(let i=0;i<n;i++){const t=i/(n-1);lag.push(CURTAIN_LAG*(.6*(1-Math.sin(Math.PI*t))+.4*rand()));}
  return {x0,x1,top,bottom,lag};
}

// The ribbon's centre line and its thickness at any x; the ribbon and the script that rides it share them.
export function ribbonCurve(width,midY,amp,seed=3,thick=16){
  const rand=seeded(seed),p1=rand()*6,p2=rand()*6;
  const yAt=x=>midY+amp*Math.sin(x/width*Math.PI*2*1.55+p1)+amp*.22*Math.sin(x/width*Math.PI*2*4.1+p2);
  const wAt=x=>thick*(.14+.86*Math.pow(.5+.5*Math.sin(x/width*Math.PI*2*2.3+p2),1.6));
  return {yAt,wAt};
}
export function ribbonPath(width,midY,amp,seed=3,steps=160,thick=16){
  const {yAt,wAt}=ribbonCurve(width,midY,amp,seed,thick),up=[],down=[];
  for(let i=0;i<=steps;i++){
    const x=-20+(width+40)*i/steps,y=yAt(x),dy=(yAt(x+1)-yAt(x-1))/2,len=Math.hypot(1,dy);
    const taper=Math.min(1,i/14,(steps-i)/14),w=wAt(x)*(.3+.7*taper);
    const nx=-dy/len,ny=1/len;
    up.push(`${(x+nx*w/2).toFixed(1)},${(y+ny*w/2).toFixed(1)}`);down.push(`${(x-nx*w/2).toFixed(1)},${(y-ny*w/2).toFixed(1)}`);
  }
  return `M${up.join('L')}L${down.reverse().join('L')}Z`;
}

// ASCII ramp for shading: 0 dark … 1 bright.
export const RAMP=' .,:;-=+*#%@';
export const shade=v=>RAMP[Math.max(0,Math.min(RAMP.length-1,Math.round(v*(RAMP.length-1))))];

const SVG='http://www.w3.org/2000/svg';
// Lights behind the glass letters: each trails the pointer at its own pace and offset (in letter heights).
const LIGHTS=[
  {color:'#ff5a1f',core:'#ffd2a0',r:1.05,ox:0,oy:0,lag:.45},
  {color:'#ff2d78',core:'#ff9cc4',r:.85,ox:-.75,oy:.3,lag:1.1},
  {color:'#ffbf2e',core:'#fff1b8',r:.5,ox:.42,oy:-.32,lag:.25},
  {color:'#6a4dff',core:'#c2b6ff',r:.95,ox:1.05,oy:.28,lag:1.6},
  {color:'#1fd3ff',core:'#b9f3ff',r:.42,ox:-1.3,oy:-.25,lag:2.1}];
// ABOUT ME: the solid black band of the edge mask spans 14%–87% of the frame; the word stays inside it, stretched tall.
const SIDE_BAND=.74,SIDE_STRETCH=1.55;
const el=(tag,attrs={})=>{const n=document.createElementNS(SVG,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n;};
const set=(n,attrs)=>{for(const k in attrs)n.setAttribute(k,attrs[k]);};
const within=(node,root)=>{let x=0,y=0;for(let n=node;n&&n!==root;n=n.offsetParent){x+=n.offsetLeft;y+=n.offsetTop;}return {x,y,w:node.offsetWidth,h:node.offsetHeight};};
const CODE=['tower.fire(nearest(enemies))','if (hp <= 0) respawn(player)','gold += wave * 12','loop: input → action → feedback','card.cost = base + tier','mqtt.publish("room/7", state)','boss.phase++','deck.shuffle(seed)'];

function drawAscii(canvas,root){
  const w=root.offsetWidth,h=root.offsetHeight;if(!w||!h)return null;
  const dpr=Math.min(2,devicePixelRatio||1);canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
  const size=Math.max(9,Math.round(h/58));ctx.font=`${size}px "Courier New",monospace`;ctx.textBaseline='top';
  const cw=size*.62,ch=size*1.05;
  const sx=w*.1,sy=h*.68,sr=h*.2,lx=.55,ly=-.6,lz=.58;
  for(let y=sy-sr;y<sy+sr;y+=ch)for(let x=sx-sr;x<sx+sr;x+=cw){
    const nx=(x-sx)/sr,ny=(y-sy)/sr,d=nx*nx+ny*ny;if(d>1)continue;
    const nz=Math.sqrt(1-d),v=Math.max(0,nx*lx+ny*ly+nz*lz);
    ctx.fillStyle=`rgba(200,203,220,${.25+v*.55})`;ctx.fillText(shade(v),x,y);
  }
  const tx=w*.76,ty=h*.42,tr=h*.27,rand=seeded(4);
  for(let y=ty-tr;y<ty+tr;y+=ch)for(let x=tx-tr;x<tx+tr;x+=cw){
    const ax=Math.abs(x-tx)/tr,ay=Math.abs(y-ty)/tr;
    if(Math.sqrt(ax)+Math.sqrt(ay)>1)continue;
    ctx.fillStyle='rgba(160,166,255,.55)';ctx.fillText('*+x#'[Math.floor(rand()*4)],x,y);
  }
  ctx.fillStyle='rgba(170,172,186,.5)';
  CODE.forEach((line,i)=>ctx.fillText(line,w*.58+(i%2)*size*2,h*.56+i*ch*1.1));
  return {sphere:{x:sx-sr,y:sy-sr,w:sr*2,h:sr*2},code:{x:w*.58-4,y:h*.56-4,w:size*.62*30,h:CODE.length*ch*1.1+8}};
}

function paintFilters(defs){
  // Goo: paint that is close together flows into one body (the drips grow out of the stroke, not off it).
  const goo=el('filter',{id:'kv-goo',filterUnits:'userSpaceOnUse'});
  goo.innerHTML=`<feGaussianBlur in="SourceGraphic" stdDeviation="7" result="g"/>
    <feColorMatrix in="g" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"/>`;
  defs.append(goo);
  return goo;
}

export function initNameChapter(root=document.getElementById('about-kv')){
  if(!root)return null;
  const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  qa('.kv-bars').forEach(bar=>{bar.style.background=barcode(bar.dataset.code||'aster',bar.offsetWidth||160);});
  const paint=q('.kv-paint'),letters=qa('.kv-letters > span'),boxesEl=q('.kv-boxes');
  let ascii=drawAscii(q('.kv-ascii'),root);
  // Frosted-glass letters: each letter box is clipped to its own glyph, so the backdrop blur (the light behind) shows
  // only inside the letter. A rim drawn from the glyph's outline (not its overlapping contours) catches the light.
  const glyphSvg=el('svg',{class:'kv-glyphs','aria-hidden':'true',width:0,height:0});
  const glyphDefs=el('defs');glyphSvg.append(glyphDefs);paint.append(glyphSvg);
  const rimF=el('filter',{id:'kv-rim',x:'-10%',y:'-10%',width:'120%',height:'120%'});
  rimF.innerHTML=`<feMorphology in="SourceAlpha" operator="erode" radius="1.6" result="e"/>
    <feComposite in="SourceAlpha" in2="e" operator="out" result="r"/>
    <feGaussianBlur in="r" stdDeviation="3" result="rb"/>
    <feFlood flood-color="#fff"/><feComposite in2="r" operator="in" result="rw"/>
    <feFlood flood-color="#dfe7ff" flood-opacity=".55"/><feComposite in2="rb" operator="in" result="glow"/>
    <feMerge><feMergeNode in="glow"/><feMergeNode in="rw"/></feMerge>`;
  glyphDefs.append(rimF);
  const tintGrad=el('linearGradient',{id:'kv-tint-grad',x1:0,y1:0,x2:.18,y2:1});
  tintGrad.innerHTML='<stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".4" stop-color="#fff" stop-opacity=".08"/><stop offset=".66" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/>';
  glyphDefs.append(tintGrad);
  // Frost: what is behind the glass (the ribbon, the lights) is blurred per letter (below); a fine grain sits on the surface.
  const grainF=el('filter',{id:'kv-grain',x:0,y:0,width:'100%',height:'100%'});
  grainF.innerHTML='<feTurbulence type="fractalNoise" baseFrequency=".95" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 -.18"/><feComposite in2="SourceGraphic" operator="in"/>';
  glyphDefs.append(grainF);
  LIGHTS.forEach((l,k)=>{const g=el('radialGradient',{id:'kv-light-'+k});g.innerHTML=`<stop offset="0" stop-color="${l.core}"/><stop offset=".35" stop-color="${l.color}" stop-opacity=".9"/><stop offset="1" stop-color="${l.color}" stop-opacity="0"/>`;glyphDefs.append(g);});
  const chars=letters.map(s=>s.textContent);
  const glyphs=letters.map((s,i)=>{
    const cp=el('clipPath',{id:'kv-glyph-'+i,clipPathUnits:'userSpaceOnUse'}),t=el('text');t.textContent=chars[i];cp.append(t);glyphDefs.append(cp);
    const probe=document.createElement('i');probe.className='kv-base';
    const rim=el('svg',{class:'kv-rim','aria-hidden':'true'}),rt=el('text',{filter:'url(#kv-rim)'});rt.textContent=chars[i];
    const bg=el('rect',{x:-20,y:-20,width:9999,height:9999,fill:'#050508'});
    // Each letter blurs only its own box (one shared 2400x1600 region, re-blurred every frame, was far too heavy).
    const frostI=el('filter',{id:'kv-frost-'+i,filterUnits:'userSpaceOnUse',x:-30,y:-30,width:300,height:300});frostI.innerHTML='<feGaussianBlur stdDeviation="9"/>';glyphDefs.append(frostI);
    const back=el('g',{filter:`url(#kv-frost-${i})`}),rib=el('path',{class:'kv-glass-rib',mask:'url(#kv-rib-reveal)'});
    const lights=LIGHTS.map((_,k)=>el('circle',{fill:`url(#kv-light-${k})`,r:0,'fill-opacity':0}));
    back.append(rib,...lights);
    const tint=el('rect',{x:0,y:0,width:'100%',height:'100%',fill:'url(#kv-tint-grad)'}),grain=el('rect',{x:0,y:0,width:'100%',height:'100%',filter:'url(#kv-grain)'});
    // Clipped inside its own SVG (not a CSS clip-path on the letter): stable while the lights move.
    const inside=el('g',{'clip-path':`url(#kv-glyph-${i})`});inside.append(bg,back,tint,grain);
    rim.append(inside,rt);
    s.append(probe,rim);return {t,rt,rim,probe,lights,rib,frost:frostI,box:null};
  });
  const fontOf=()=>{const cs=getComputedStyle(letters[0]);return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;};
  function layoutGlass(){
    const font=fontOf();
    letters.forEach((s,i)=>{const g=glyphs[i],y=g.probe.offsetTop;set(g.t,{x:0,y,style:`font:${font}`});set(g.rt,{x:0,y,style:`font:${font}`});set(g.rim,{width:s.offsetWidth,height:s.offsetHeight});g.box=within(s,paint);
      set(g.frost,{x:-30,y:-30,width:s.offsetWidth+60,height:s.offsetHeight+60});});
  }
  layoutGlass();
  // Where each letter has ink just above its baseline: drips only leave from there.
  function inkRuns(s,font){
    const w=Math.ceil(s.offsetWidth)+4,base=glyphs[letters.indexOf(s)].probe.offsetTop,c=document.createElement('canvas');c.width=w;c.height=Math.ceil(base)+4;
    const ctx=c.getContext('2d');ctx.font=font;ctx.fillText(chars[letters.indexOf(s)],0,base);
    const row=ctx.getImageData(0,Math.max(0,Math.round(base-5)),w,1).data,runs=[];let start=-1;
    for(let x=0;x<=w;x++){const on=x<w&&row[x*4+3]>128;if(on&&start<0)start=x;if(!on&&start>=0){if(x-start>6)runs.push({x:start,w:x-start});start=-1;}}
    return {runs:runs.length?runs:[{x:0,w:s.offsetWidth}],base};
  }

  // Base stroke: a flat cobalt sheet cut by the brush mask.
  const base=q('.kv-wet-base'),top=q('.kv-wet-top');
  const defs=el('defs'),goo=paintFilters(defs);
  const sMask=el('mask',{id:'kv-stroke-mask',maskUnits:'userSpaceOnUse'}),sImg=el('image',{href:'./about/stroke.webp',preserveAspectRatio:'none'});
  sMask.append(sImg);defs.append(sMask);
  const strokeRect=el('rect',{style:'fill:var(--paint)',mask:'url(#kv-stroke-mask)'});
    const glowGrad=el('radialGradient',{id:'kv-glow-grad'});
  glowGrad.innerHTML='<stop offset="0" stop-color="#ffb066"/><stop offset=".22" stop-color="#ff5a1f"/><stop offset=".55" stop-color="#e8240f" stop-opacity=".55"/><stop offset="1" stop-color="#e8240f" stop-opacity="0"/>';
  defs.append(glowGrad);
  base.append(defs,strokeRect);

  // The paint on the letters: the same cobalt filling each glyph, draining out of it from the top down
  // and leaving through drips at the foot of the letter (gooed together, flat).
  const topDefs=el('defs'),paintClip=el('clipPath',{id:'kv-glyph-paint'});topDefs.append(paintClip);
  const sheets=el('g',{'clip-path':'url(#kv-glyph-paint)',style:'fill:var(--paint)'});
  const topWet=el('g'),gooG=el('g',{filter:'url(#kv-goo)',style:'fill:var(--paint)'}),dripG=el('g');
  gooG.append(dripG);topWet.append(gooG);top.append(topDefs,sheets,topWet);
  const paintGlyphs=letters.map((s,i)=>{const t=el('text');t.textContent=chars[i];paintClip.append(t);return t;});
  const curtains=letters.map(()=>{const n=el('path');sheets.append(n);return {n,p:0,geo:null};});
  const drawCurtain=c=>{
    const g=c.geo;if(!g)return;
    const pts=g.lag.map((lag,i)=>{const e=Math.min(1,Math.max(0,(c.p*(1+CURTAIN_LAG)-lag)));return `${(g.x0+(g.x1-g.x0)*i/(g.lag.length-1)).toFixed(1)},${(g.top+(g.bottom-g.top)*Math.pow(e,1.25)).toFixed(1)}`;});
    set(c.n,{d:c.p>=1?'':`M${g.x0.toFixed(1)},${g.bottom.toFixed(1)}L${pts.join('L')}L${g.x1.toFixed(1)},${g.bottom.toFixed(1)}Z`});
  };
  const drips=[];
  letters.forEach(()=>{for(let i=0;i<4;i++){const body=el('path'),head=el('circle'),drop=el('circle',{r:0});dripG.append(body,head,drop);drips.push({body,head,drop});}});
  let geo={};
  function layoutPaint(){
    const w=paint.offsetWidth,h=paint.offsetHeight,rand=seeded(17),font=fontOf();
    for(const svg of [base,top])svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    set(sImg,{x:0,y:0,width:w,height:h});set(sMask,{x:0,y:0,width:w,height:h});set(strokeRect,{x:0,y:0,width:w,height:h});
    letters.forEach((s,li)=>{
      const r=within(s,paint),ink=inkRuns(s,font),foot=r.y+ink.base;
      set(paintGlyphs[li],{x:r.x,y:foot,style:`font:${font}`});
      const c=curtains[li];c.geo=curtainGeo(r.x-4,r.x+r.w+4,r.y,foot+6,seeded(31+li));drawCurtain(c);
      const runs=ink.runs.map(u=>({x:r.x+u.x,w:u.w})),count=Math.min(4,runs.length*2);
      dripLayout(runs,foot+26,rand).forEach((d,di)=>{
        const it=drips[li*4+di];Object.assign(it,d);it.unused=di>=count;
        set(it.body,{d:it.unused?'':dripBody(d.x,d.y,d.w,it.cur??0)});
        set(it.head,{cx:d.x+d.w/2,cy:d.y+(it.cur??0),r:it.unused?0:(it.headR??d.w*.42)});
        set(it.drop,{cx:d.x+d.w/2,cy:d.y+d.len});
      });
    });
    // Cover each neck, bulb and detached drop for its full flight, plus the blur kernel.
    const bounds=unionBox(drips.filter(it=>!it.unused).map(it=>{
      const half=Math.max(it.w*1.6,it.bulb),fall=it.falls?180+it.len*.4:0;
      return {x:it.x+it.w/2-half,y:it.y-it.bulb,w:2*half,h:it.len+fall+2*it.bulb};
    }),24);
    set(goo,{x:bounds.x,y:bounds.y,width:bounds.w,height:bounds.h});
    geo={w,h};
  }
  layoutPaint();

  // The ribbon: one brush line across the whole frame, in front of A, T, R and behind S, E.
  const ribBack=q('.r-back'),ribFront=q('.r-front');
  const ribDefs=el('defs'),frontClip=el('clipPath',{id:'kv-rib-front'}),reveal=el('mask',{id:'kv-rib-reveal',maskUnits:'userSpaceOnUse'}),revealRect=el('rect',{fill:'#fff'});
  reveal.append(revealRect);ribDefs.append(frontClip,reveal);ribBack.append(ribDefs);
  const ribB=el('path',{class:'rib',mask:'url(#kv-rib-reveal)'}),ribF=el('path',{class:'rib',mask:'url(#kv-rib-reveal)','clip-path':'url(#kv-rib-front)'});
  ribBack.append(ribB);ribFront.append(ribF);
  // The script rides the ribbon where it runs in from the left, before the name.
  const scriptLine=el('path',{id:'kv-script-line',fill:'none'});ribDefs.append(scriptLine);
  const script=el('text',{class:'kv-script-text',mask:'url(#kv-rib-reveal)'}),scriptPath=el('textPath',{href:'#kv-script-line','text-anchor':'middle',startOffset:'50%'});
  const ribbonCopy=()=>isChinese(root.ownerDocument)?'屏幕背后':'behind the screen';
  scriptPath.textContent=ribbonCopy();script.append(scriptPath);ribFront.append(script);
  function layoutRibbon(){
    const W=root.offsetWidth,H=root.offsetHeight,p=within(paint,root);
    for(const svg of [ribBack,ribFront]){Object.assign(svg.style,{left:-p.x+'px',top:-p.y+'px',width:W+'px',height:H+'px'});svg.setAttribute('viewBox',`0 0 ${W} ${H}`);}
    const lb=unionBox(letters.map(s=>{const r=within(s,paint);return {x:p.x+r.x,y:p.y+r.y,w:r.w,h:r.h};}));
    const mid=lb.y+lb.h*.5,amp=lb.h*.3,thick=lb.h*.2,d=ribbonPath(W,mid,amp,3,200,thick);ribB.setAttribute('d',d);ribF.setAttribute('d',d);
    const {yAt,wAt}=ribbonCurve(W,mid,amp,3,thick),x0=W*.02,x1=Math.max(x0+120,lb.x-14),pts=[];
    const fs=Math.max(16,Math.min(lb.h*.3,(x1-x0)/7.4));
    for(let i=0;i<=40;i++){const x=x0+(x1-x0)*i/40;pts.push(`${x.toFixed(1)},${(yAt(x)-wAt(x)/2-fs*.3).toFixed(1)}`);}
    scriptLine.setAttribute('d','M'+pts.join('L'));script.style.fontSize=fs.toFixed(1)+'px';
    frontClip.replaceChildren(...letters.filter((_,i)=>i%2===0).map(s=>{const r=within(s,paint);return el('rect',{x:p.x+r.x-4,y:0,width:r.w+8,height:H});}));
    set(revealRect,{x:-40,y:0,height:H,width:revealed?W+80:(revealRect.getAttribute('width')||0)});
    glyphs.forEach(g=>{const o=g.box||within(letters[glyphs.indexOf(g)],paint);set(g.rib,{d,transform:`translate(${-(p.x+o.x)} ${-(p.y+o.y)})`});});
  }
  let revealed=false;
  layoutRibbon();

  // ABOUT ME fills the right edge: measured at 100px, scaled to the frame's height.
  const side=q('.kv-side');
  const fitSide=()=>{side.style.setProperty('--side-size','100px');const len=side.offsetHeight;if(len)side.style.setProperty('--side-size',(100*root.offsetHeight*SIDE_BAND/SIDE_STRETCH/len).toFixed(1)+'px');};
  fitSide();
  const moonRow=q('.kv-moons');let moons=[];
  function layoutMoons(){
    const r=within(side,root),sideLeft=r.x+r.w*.2,W=root.offsetWidth;
    moonRow.style.right=Math.max(16,W-sideLeft+18)+'px';
    const one=moonRow.firstElementChild,size=one.offsetWidth,gap=parseFloat(getComputedStyle(moonRow).columnGap)||8;
    const n=Math.max(7,Math.floor((moonRow.offsetWidth+gap)/(size+gap)));
    while(moonRow.children.length<n){const m=document.createElement('span');m.className='kv-moon';moonRow.append(m);}
    while(moonRow.children.length>n)moonRow.lastElementChild.remove();
    moons=qa('.kv-moon');
  }
  layoutMoons();

  // Tracking boxes.
  const targets=[
    {id:'01',label:'name',lock:true,rect:()=>{const p=within(paint,root);return unionBox(letters.map(s=>{const r=within(s,paint);return {x:p.x+r.x,y:p.y+r.y+r.h*.12,w:r.w,h:r.h*.76};}),12);}},
    {id:'02',label:'alias',rect:()=>unionBox([within(q('.kv-code'),root)],8)},
    {id:'03',label:'ascii',rect:()=>ascii?{...ascii.sphere}:{x:0,y:0,w:10,h:10}},
    {id:'04',label:'prototype',rect:()=>unionBox([within(q('.kv-stamp.s-1'),root)],4)},
    {id:'05',get label(){return 'phases ×'+moonRow.children.length;},rect:()=>unionBox([within(q('.kv-moons'),root)],8)},
    {id:'06',label:'wireframe',rect:()=>unionBox([within(q('.kv-proto.p-1'),root)],4)},
    {id:'07',label:'about me',flip:true,rect:()=>{const r=within(side,root),h=r.h*SIDE_STRETCH,y=r.y-h/2,x=r.x+r.w*.2,right=Math.min(root.offsetWidth-4,r.x+r.w*1.2);return {x,y:y-6,w:right-x,h:h+12};}},
    {id:'09',label:'game code',rect:()=>ascii?{...ascii.code}:{x:0,y:0,w:10,h:10}},
    {id:'10',label:'build stamp',flip:true,rect:()=>unionBox([within(q('.kv-stamp.s-2'),root)],4)},
  ];
  const boxes=targets.map(t=>{const b=document.createElement('div');b.className='kv-box'+(t.lock?' lock':'')+(t.flip?' flip':'');const tag=document.createElement('b');b.append(tag);boxesEl.append(b);return {b,tag,t};});
  const names={'01':'姓名','02':'署名','03':'字符画','04':'原型','06':'线框','07':'关于我','09':'游戏代码','10':'版本印章'};
  function label(x,rand=Math.random){
    const zh=isChinese(root.ownerDocument),score=(.9+rand()*.09).toFixed(2);
    const name=zh?(names[x.t.id]||'月相 ×'+moonRow.children.length):x.t.label;
    return (zh?'对象 ':'Object ')+x.t.id+' · '+name+' '+score;
  }
  boxes.forEach(x=>{x.tag.textContent=label(x,()=>.5);});
  const cursor=document.createElement('div');cursor.className='kv-box cursor';const cursorTag=document.createElement('b');
  const cursorLabel=()=>isChinese(root.ownerDocument)?'对象 08 · 你':'Object 08 · you';
  cursorTag.textContent=cursorLabel();cursor.append(cursorTag);boxesEl.append(cursor);
  gsap.set(cursor,{width:110,height:110,autoAlpha:0});
  const placeBoxes=()=>boxes.forEach(({b,t})=>{const r=t.rect();Object.assign(b.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});});
  placeBoxes();
  const relayout=()=>{fitSide();layoutMoons();buildStrips();ascii=drawAscii(q('.kv-ascii'),root);layoutPaint();layoutGlass();layoutRibbon();placeBoxes();drawGlow();};
  document.fonts?.ready.then(relayout);
  new ResizeObserver(relayout).observe(root);

  // Pointer: depth, the visitor box, and the foil sheen.
  const depth=[[q('.kv-back'),-10],[q('.kv-mid'),6],[q('.kv-front'),30]].map(([node,k])=>({k,x:gsap.quickTo(node,'x',{duration:.9,ease:'power3'}),y:gsap.quickTo(node,'y',{duration:.9,ease:'power3'})}));
  const holo=q('.kv-holo'),foil={x:50,y:50},foilTo=gsap.quickTo(foil,'x',{duration:1.2,ease:'power3',onUpdate:()=>{holo.style.setProperty('--hx',foil.x.toFixed(1)+'%');holo.style.setProperty('--hy',foil.y.toFixed(1)+'%');}}),foilY=gsap.quickTo(foil,'y',{duration:1.2,ease:'power3'});
  const cx=gsap.quickTo(cursor,'x',{duration:.45,ease:'power3'}),cy=gsap.quickTo(cursor,'y',{duration:.45,ease:'power3'});
  const glowP={a:reduced.matches?1:0},idle={x:.5};let hovering=false;
  let glowTick=0;
  const lightP=LIGHTS.map(()=>({x:0,y:0}));
  function drawGlow(){const b=glowBox();glyphs.forEach(g=>{const o=g.box||{x:0,y:0};g.lights.forEach((c,k)=>set(c,{cx:lightP[k].x-o.x,cy:lightP[k].y-o.y,r:b.h*LIGHTS[k].r,'fill-opacity':glowP.a}));});}
  const glowBox=()=>{const r=letters.map(s=>within(s,paint));return unionBox(r.map(x=>({x:x.x,y:x.y,w:x.w,h:x.h})));};
  // Pointer-driven light moves repaint at half rate (they are soft and blurred anyway).
  const drawGlowSoft=()=>{if((glowTick=(glowTick+1)%2))return;drawGlow();};
  const lightTo=LIGHTS.map((l,k)=>({x:gsap.quickTo(lightP[k],'x',{duration:l.lag,ease:'power3',onUpdate:drawGlowSoft}),y:gsap.quickTo(lightP[k],'y',{duration:l.lag,ease:'power3',onUpdate:drawGlowSoft})}));
  const gx=x=>{const h=glowBox().h;lightTo.forEach((t,k)=>t.x(x+LIGHTS[k].ox*h));},gy=y=>{const h=glowBox().h;lightTo.forEach((t,k)=>t.y(y+LIGHTS[k].oy*h));};
  {const b=glowBox();lightP.forEach((p,k)=>{p.x=b.x+b.w*.5+LIGHTS[k].ox*b.h;p.y=b.y+b.h*.5+LIGHTS[k].oy*b.h;});drawGlow();}
  const drift=gsap.to(idle,{x:'random(0.05,0.95)',duration:'random(1.6,2.6)',ease:'sine.inOut',repeat:-1,repeatRefresh:true,paused:true,
    onUpdate(){if(hovering)return;const b=glowBox();gx(b.x+b.w*idle.x);gy(b.y+b.h*(.45+.15*Math.sin(idle.x*7)));}});
  paint.parentElement.addEventListener('pointerleave',()=>{hovering=false;});
  root.addEventListener('pointermove',e=>{
    if(!active||e.pointerType==='touch'||reduced.matches)return;
    {const pr=paint.getBoundingClientRect();hovering=true;gx((e.clientX-pr.left)*paint.offsetWidth/pr.width);gy((e.clientY-pr.top)*paint.offsetHeight/pr.height);}
    const r=root.getBoundingClientRect(),sx=root.offsetWidth/r.width,sy=root.offsetHeight/r.height;
    cx((e.clientX-r.left)*sx-55);cy((e.clientY-r.top)*sy-55);gsap.to(cursor,{autoAlpha:1,duration:.2,overwrite:'auto'});
    const nx=(e.clientX-r.left)/r.width,ny=(e.clientY-r.top)/r.height;
    depth.forEach(d=>{d.x((nx*2-1)*d.k);d.y((ny*2-1)*d.k*.5);});
    foilTo(15+nx*70);foilY(10+ny*80);
  });
  root.addEventListener('pointerleave',()=>{hovering=false;gsap.to(cursor,{autoAlpha:0,duration:.3,overwrite:'auto'});depth.forEach(d=>{d.x(0);d.y(0);});});

  // Loops (only while on screen).
  const spin=gsap.to(q('.kv-spin'),{rotation:360,svgOrigin:'800 330',duration:80,repeat:-1,ease:'none',paused:true});
  const back=gsap.to(q('.kv-spin-back'),{rotation:-360,svgOrigin:'800 330',duration:120,repeat:-1,ease:'none',paused:true});
  const wave={t:0};let tideTick=0;moons=qa('.kv-moon');
  const tide=gsap.to(wave,{t:1,duration:5.2,repeat:-1,ease:'none',paused:true,onUpdate(){if((tideTick=(tideTick+1)%3))return;moons.forEach((m,i)=>m.style.setProperty('--phase',(Math.sin(wave.t*Math.PI*2-i*.48)*.46).toFixed(3)));}});
  const ticker=gsap.delayedCall(.7,function tick(){boxes.forEach(x=>{x.tag.textContent=label(x);});ticker.restart(true);}).pause();
  let hunt=[];
  const extra=[];const loops=()=>[spin,back,tide,ticker,drift,...extra,...hunt];
  const motionButton=document.getElementById('motion');
  let active=false,played=false,freeIntro=null;
  const userPaused=()=>motionButton?.getAttribute('aria-pressed')==='true'||document.hidden;
  function sync(){
    const run=active&&!reduced.matches&&!userPaused();
    loops().forEach(l=>run?l.resume():l.pause());
    if(freeIntro&&freeIntro.progress()<1)freeIntro.paused(!run);
  }
  if(motionButton)new MutationObserver(sync).observe(motionButton,{attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('visibilitychange',sync);

  // A drip under gravity: it gathers, lets go, then the paint's own weight and thickness slow it down.
  function runDrip(it,at,tl){
    const s={len:0,r:it.w*.42};
    const draw=()=>{it.cur=s.len;it.headR=s.r;set(it.body,{d:dripBody(it.x,it.y,it.w,s.len)});set(it.head,{cy:it.y+s.len,r:s.r});};
    tl.to(s,{len:it.len*.12,r:it.bulb*.8,duration:.45,ease:'sine.in',onUpdate:draw},at+it.delay)
      .to(s,{len:it.len*.62,r:it.bulb,duration:.55,ease:'power2.in',onUpdate:draw},'>')
      .to(s,{len:it.len,duration:1.6+it.len/260,ease:'power3.out',onUpdate:draw},'>');
    if(it.falls){
      const d={y:0,o:1,r:it.bulb*.75};
      tl.set(it.drop,{attr:{r:0}},0)
        .to(d,{y:180+it.len*.4,o:0,duration:.9,ease:'power2.in',onStart(){set(it.drop,{cx:it.x+it.w/2});},onUpdate(){set(it.drop,{cy:it.y+it.len+d.y,r:d.r,'fill-opacity':d.o});}},at+it.delay+1.3)
        .to(s,{r:it.bulb*.7,duration:.3,onUpdate:draw},'<');
    }
  }

  // Info strips: each set is repeated to fill twice the width and runs as a seamless loop (top leftward,
  // bottom rightward). Scrolling pushes them along: down speeds them up, up runs them backwards.
  const strips=qa('.kv-strip'),marquees=[];
  function buildStrips(force=false){
    if(!force&&marquees.length&&strips.every(st=>st._w===st.offsetWidth))return;
    const progress=marquees.map(t=>t.progress());
    strips.forEach(st=>{st._w=st.offsetWidth;});
    marquees.forEach(m=>m.kill());marquees.length=0;
    // Every looping layer (dash line, ghost words at the back, the main row, stickers in front) repeats its
    // first child to twice the strip's width and slides by one unit, each at its own speed.
    strips.forEach((strip,si)=>{
      const dir=si?1:-1;
      strip.querySelectorAll('.st-loop').forEach(loop=>{
        loop.querySelectorAll(':scope > .clone').forEach(n=>n.remove());
        const unit=loop.firstElementChild,w=unit.offsetWidth;if(!w)return;
        const copies=Math.max(1,Math.ceil(strip.offsetWidth*2/w));
        for(let i=0;i<copies;i++){const c=unit.cloneNode(true);c.classList.add('clone');loop.append(c);}
        marquees.push(gsap.fromTo(loop,{x:dir<0?0:-w},{x:dir<0?-w:0,duration:w/(+loop.dataset.speed||40),ease:'none',repeat:-1,paused:true}).progress(progress[marquees.length]||0));
      });
    });
    qa('.st-bar').forEach(b=>{b.style.background=barcode(b.dataset.code,b.offsetWidth||140);});
    sync();
  }
  buildStrips();
  root.closest('#about')?.addEventListener('about-copychange',()=>{
    scriptPath.textContent=ribbonCopy();cursorTag.textContent=cursorLabel();
    boxes.forEach(x=>{x.tag.textContent=label(x,()=>.5);});
    fitSide();buildStrips(true);layoutRibbon();placeBoxes();
  });
  // Depth inside the strips: ghost words lag behind the pointer, stickers lead it.
  depth.push(...[[qa('.st-back'),-5],[qa('.st-front'),18]].map(([node,k])=>({k,x:gsap.quickTo(node,'x',{duration:.9,ease:'power3'}),y:gsap.quickTo(node,'y',{duration:.9,ease:'power3'})})));
  const drive={v:1};
  const setDrive=()=>marquees.forEach(m=>m.timeScale(drive.v||.0001));
  let lastY=scrollY;
  addEventListener('scroll',()=>{
    const dy=scrollY-lastY;lastY=scrollY;if(!active||reduced.matches)return;
    gsap.to(drive,{v:Math.max(-8,Math.min(8,1+dy*.12)),duration:.15,overwrite:true,onUpdate:setDrive,
      onComplete:()=>gsap.to(drive,{v:1,duration:1.2,ease:'power2.out',onUpdate:setDrive})});
  },{passive:true});
  const pieces=gsap.timeline({repeat:-1,paused:true});
  qa('.kv-strip .st-piece').forEach((n,i)=>pieces.to(n,{rotation:'+=90',duration:.35,ease:'back.out(2.4)'},i*.17+1.2));
  pieces.to({},{duration:.6});
  const stars=gsap.to(qa('.kv-strip .st-star, .kv-strip .st-ghost b'),{rotation:360,duration:7,ease:'none',repeat:-1,paused:true});
  const cells=qa('.kv-strip .st-check i');
  // Calm motion only on page 1: the checker cells breathe in a slow wave (no hard on/off blinking).
  const blink=gsap.to(cells,{opacity:.15,duration:1.4,ease:'sine.inOut',stagger:{each:.09,repeat:-1,yoyo:true},paused:true});
  const cursorBlink=gsap.to(qa('.kv-strip .st-blink'),{opacity:.25,duration:1.1,ease:'sine.inOut',repeat:-1,yoyo:true,paused:true});
  const bars=qa('.kv-strip .st-bar');
  const barTick=gsap.to({},{duration:1,repeat:-1,paused:true}); // barcodes stay still (they used to re-print every 0.28s)
  extra.push({resume(){marquees.forEach(m=>m.resume());},pause(){marquees.forEach(m=>m.pause());}},pieces,stars,blink,cursorBlink,barTick);

  // The intro is a timeline the scroll drives: down plays it forward, up rewinds it. Every step is reversible
  // (class switches read the playhead instead of firing once), and the boxes only hunt once it has fully played.
  const startHunt=()=>{if(hunt.length)return;hunt=boxes.map(({b})=>gsap.to(b,{x:'+=random(-4,4)',y:'+=random(-3,3)',duration:.55,ease:'sine.inOut',repeat:-1,yoyo:true,repeatRefresh:true}));sync();};
  const stopHunt=()=>{if(!hunt.length)return;hunt.forEach(t=>t.kill());hunt=[];};
  const states=()=>{const t=intro.time();
    paint.classList.toggle('is-done',t>=1.06);
    revealed=t>=4.3;
    if(intro.progress()>=1)startHunt();else if(hunt.length){stopHunt();intro.render(intro.totalTime(),true,true);}};
  const intro=gsap.timeline({paused:true,onUpdate:()=>states(),onComplete(){freeIntro=null;setIntroState('complete');}});
  function buildIntro(){
    const W=root.offsetWidth,H=root.offsetHeight;
    gsap.set(paint,{'--sweep':0});gsap.set(letters,{scaleY:.9});
    set(revealRect,{width:0});
    intro.fromTo(strips[0],{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.8,ease:'power3.inOut'},0)
      .fromTo(strips[1],{clipPath:'inset(0% 0% 0% 100%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.8,ease:'power3.inOut'},.15);
    intro.to(paint,{'--sweep':1,duration:1.05,ease:'power2.inOut'},0)
      .from('.kv-back > *:not(.kv-holo)',{opacity:0,duration:.8,stagger:.05,ease:'power1.out'},0)
      .from('.kv-holo',{opacity:0,duration:1.2},.6)
      .from('.kv-moon',{scale:.2,opacity:0,duration:.45,stagger:.035,ease:'power3.out'},.2)
      .from('.kv-hud',{opacity:0,rotation:-20,transformOrigin:'50% 50%',duration:1},.1)
      .fromTo(glowP,{a:0},{a:1,duration:1.4,ease:'power2.out',onUpdate:drawGlow},1.6);
    curtains.forEach((c,i)=>intro.to(c,{p:1,duration:1.35,ease:'power1.in',onUpdate:()=>drawCurtain(c)},1.1+i*.1));
    drips.forEach(it=>{if(!it.unused)runDrip(it,1.5,intro);});
    intro.to(letters,{scaleY:1,duration:.9,ease:'back.out(2.2)',stagger:.1},1.75)
      .to(revealRect,{attr:{width:W+80},duration:1.1,ease:'power2.inOut'},3.2)
      .from(['.kv-code','.kv-roles','.kv-side'],{opacity:0,duration:.5,stagger:.08},2.6)
      .from('.kv-streak, .kv-cross',{opacity:0,duration:.4,stagger:.06},2.8);
    boxes.forEach(({b},i)=>{
      const angle=(i/boxes.length)*Math.PI*2+.6,dist=Math.max(W,H)*.9;
      intro.from(b,{x:Math.cos(angle)*dist,y:Math.sin(angle)*dist*.7,rotation:(i%2?1:-1)*28,scale:1.7,opacity:0,filter:'blur(8px)',duration:.7,ease:'expo.out'},3.6+i*.08);
    });
  }
  function settle(){
    paint.classList.add('is-done');curtains.forEach(c=>{c.p=1;drawCurtain(c);});
    drips.filter(it=>!it.unused).forEach(it=>{it.cur=it.len;it.headR=it.bulb;set(it.body,{d:dripBody(it.x,it.y,it.w,it.len)});set(it.head,{cy:it.y+it.len,r:it.bulb});});
    revealed=true;set(revealRect,{width:root.offsetWidth+80});played=true;
  }
  if(reduced.matches)settle();else buildIntro();

  let targetProgress=0,rewindScale=null;
  function setIntroState(state){
    if(root.dataset.introState===state)return;
    root.dataset.introState=state;root.dispatchEvent(new Event('about-intro-state'));
  }
  setIntroState(reduced.matches?'complete':'ready');
  function play(){
    if(reduced.matches||intro.progress()>=1)return;
    played=true;freeIntro=intro;setIntroState('playing');intro.paused(!active||userPaused());
  }
  function seek(p){
    const next=gsap.utils.clamp(0,1,p);
    if(reduced.matches||next===targetProgress)return;
    const forward=next>targetProgress,current=intro.progress();
    // Rewind from the frame actually on screen, including any playback while the wheel was still.
    if(forward)rewindScale=null;
    else if(rewindScale===null)rewindScale=current/targetProgress;
    const target=forward?next:Math.min(1,next*rewindScale);
    targetProgress=next;played=next>0;
    gsap.killTweensOf(intro);
    if(forward&&current>=1){setIntroState('complete');return;}
    if(forward&&target<1&&(target-current)*intro.duration()<=.6){play();return;}
    freeIntro=null;intro.pause();setIntroState(played?'playing':'ready');
    gsap.to(intro,{progress:target,duration:.6,ease:'power2.out',overwrite:true,
      onComplete(){if(forward){if(target>=1)setIntroState('complete');else play();}}});
  }
  function scrub(tl){
    tl.fromTo(q('.kv-back'),{'--sy':'50px'},{'--sy':'-50px',duration:1,ease:'none'},0)
      .fromTo(q('.kv-front'),{'--sy':'200px'},{'--sy':'-200px',duration:1,ease:'none'},0)
      .fromTo(q('.kv-mid'),{'--sy':'18px'},{'--sy':'-18px',duration:1,ease:'none'},0)
      .fromTo(qa('.st-front'),{'--sy':'34px'},{'--sy':'-34px',duration:1,ease:'none'},0)
      .fromTo(qa('.st-back'),{'--sy':'-8px'},{'--sy':'8px',duration:1,ease:'none'},0);
    return tl;
  }
  return {scrub,play,seek,timeline:intro,setActive(v){if(active!==v){active=v;sync();}},get played(){return played;}};
}
