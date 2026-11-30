import {gsap} from './vendor/gsap/index.js';

// About, page 3: experience as a route. One pinned stage; while the scroll is held there, a line draws itself
// down a winding path, the view follows its head, and each stop lights up as the head reaches it. What is still
// ahead is a faint dotted line. Plain and flat: white ground, cobalt type, one line.

const SVG='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const n=document.createElementNS(SVG,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n;};

// The path: from under the title it wanders down the page. Between two stops it swings out wide on one side,
// curls through a loop near the middle, swings out the other way and comes into the next stop. Stops sit on
// the line; their text sits on the side the line is not passing. Units are px of the track.
export function routeGeometry(width,view,count){
  const top=view*.44,gap=view*.98,cx=width*.5,swing=Math.min(width*.34,520),r=Math.min(78,gap*.09);
  const pts=[],stops=[];
  pts.push({x:cx-swing*.95,y:top-view*.24},{x:cx-swing*.15,y:top-view*.17});
  for(let i=0;i<count;i++){
    const y=top+i*gap,side=i%2?1:-1,x=cx+side*swing*.3;
    pts.push({x,y});stops.push({x,y,side:-side});
    const last=i===count-1,dir=-side,tail=last?view*.62:gap;
    // out wide on the line's own side
    pts.push({x:cx+side*swing*.95,y:y+tail*.2},{x:cx+side*swing*1.02,y:y+tail*.34});
    // a loop near the middle while heading across
    const lx=cx+side*swing*.12,ly=y+tail*.52;
    pts.push({x:lx-dir*r*1.2,y:ly+r*.9},{x:lx+dir*r*.2,y:ly+r*1.1},{x:lx+dir*r*1.15,y:ly},{x:lx,y:ly-r},{x:lx-dir*r*1.05,y:ly-r*.1},{x:lx-dir*r*.2,y:ly+r*1.25});
    if(last){pts.push({x:cx-side*swing*.7,y:y+tail*.82},{x:cx-side*swing*1.1,y:y+tail*.98});break;}
    // out wide on the other side, then in toward the next stop
    pts.push({x:cx-side*swing*.95,y:y+gap*.72},{x:cx-side*swing*.72,y:y+gap*.88});
  }
  // Catmull-Rom through the points, written as cubic Béziers.
  const f=n=>n.toFixed(1),P=i=>pts[Math.max(0,Math.min(pts.length-1,i))];
  let d=`M${f(pts[0].x)},${f(pts[0].y)}`;
  for(let i=0;i<pts.length-1;i++){
    const p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
    d+=` C${f(p1.x+(p2.x-p0.x)/6)},${f(p1.y+(p2.y-p0.y)/6)} ${f(p2.x-(p3.x-p1.x)/6)},${f(p2.y-(p3.y-p1.y)/6)} ${f(p2.x)},${f(p2.y)}`;
  }
  return {d,stops,height:top+(count-1)*gap+view*.9};
}

export function initRoute(section,{reduced=false}={}){
  const stage=section.querySelector('.rt-stage'),track=section.querySelector('.rt-track'),svg=section.querySelector('.rt-line');
  const items=[...section.querySelectorAll('.rt-stop')];
  const ahead=el('path',{class:'rt-ahead'}),glow=el('path',{class:'rt-glow'}),line=el('path',{class:'rt-drawn'});
  const head=el('g',{class:'rt-head'});head.append(el('circle',{r:22,class:'halo'}),el('circle',{r:7,class:'dot'}));
  const marks=items.map(()=>el('circle',{r:9,class:'rt-mark'}));
  svg.append(ahead,glow,line,...marks,head);
  let geo=null,total=1,stopAt=[],state={p:0};

  function layout(){
    const W=stage.offsetWidth,V=stage.offsetHeight;
    geo=routeGeometry(W,V,items.length);
    track.style.height=geo.height+'px';
    svg.setAttribute('viewBox',`0 0 ${W} ${geo.height}`);svg.style.height=geo.height+'px';
    for(const p of [ahead,glow,line])p.setAttribute('d',geo.d);
    total=line.getTotalLength();
    // Where along the line each stop is (nearest point, sampled).
    const samples=[];for(let i=0;i<=1600;i++){const l=total*i/1600,pt=line.getPointAtLength(l);samples.push({l,x:pt.x,y:pt.y});}
    stopAt=geo.stops.map(s=>samples.reduce((a,b)=>Math.hypot(b.x-s.x,b.y-s.y)<Math.hypot(a.x-s.x,a.y-s.y)?b:a).l);
    marks.forEach((m,i)=>{m.setAttribute('cx',geo.stops[i].x);m.setAttribute('cy',geo.stops[i].y);});
    items.forEach((it,i)=>{const s=geo.stops[i];it.style.top=s.y+'px';
      if(s.side>0){it.style.left=(s.x+40)+'px';it.style.right='';it.classList.remove('is-left');}
      else{it.style.right=(W-s.x+40)+'px';it.style.left='';it.classList.add('is-left');}});
    draw();
  }
  function draw(){
    const len=total*state.p,pt=line.getPointAtLength(Math.max(.01,len)),V=stage.offsetHeight;
    line.style.strokeDasharray=`${len} ${total}`;glow.style.strokeDasharray=`${len} ${total}`;
    head.setAttribute('transform',`translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    // The view keeps the head a little above the middle of the screen.
    const shift=Math.max(0,Math.min(geo.height-V,pt.y-V*.46));
    track.style.transform=`translate3d(0,${(-shift).toFixed(1)}px,0)`;
    items.forEach((it,i)=>{const on=len>=stopAt[i]-4;it.classList.toggle('is-reached',on);marks[i].classList.toggle('is-reached',on);});
  }
  const to=p=>gsap.to(state,{p,duration:.4,ease:'power2.out',overwrite:true,onUpdate:draw});

  if(reduced){return;}
  layout();
  // Hold progress: a short rest at both ends.
  const hold=section.querySelector('.rt-hold');
  function readProgress(){
    const top=section.getBoundingClientRect().top;
    const p=Math.max(0,Math.min(1,(-top/Math.max(1,hold.offsetHeight)-.04)/.9));
    if(p!==last){last=p;to(p);}
  }
  let last=-1;
  addEventListener('scroll',readProgress,{passive:true});readProgress();
  let t;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(()=>{layout();readProgress();},150);});
  document.fonts?.ready.then(layout);
  return {layout};
}
