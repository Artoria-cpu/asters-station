import {gsap} from './vendor/gsap/index.js';
import {paperRow} from './scroll-scene.js?v=92';
import {printTrails,trailPath} from './games-ink.js?v=94';

const flights=[[-1,0],[0,-1],[0,1],[0,-1],[1,0]];

export function gamesImpactTimeline(slots,word,shine,onComplete){
  const tl=gsap.timeline({paused:true,onComplete});
  slots.forEach(({slot,glyph},index)=>{
    const [x,y]=flights[index],start=index*.195,hit=start+.40;
    // Accelerate into the stop, hold the compression, then let the sheet recoil.
    tl.set(slot,{visibility:'visible'},start)
      .fromTo(slot,{'--flight':0},{'--flight':1,duration:.40,ease:'power2.in',immediateRender:false},start)
      .set(glyph,{xPercent:-x*14,yPercent:-y*14,scaleX:x?.71:1.17,scaleY:y?.71:1.17},hit)
      .to(glyph,{xPercent:x*4,yPercent:y*4,scaleX:x?1.065:.965,scaleY:y?1.065:.965,duration:.11,ease:'power3.out'},hit+.065)
      .to(glyph,{xPercent:0,yPercent:0,scaleX:1,scaleY:1,duration:.14,ease:'sine.inOut'},hit+.175)
      .fromTo(word,{xPercent:0,yPercent:0},{xPercent:-x*1.85,yPercent:-y*12,duration:.035,ease:'power3.out',immediateRender:false},hit)
      .to(word,{xPercent:x*.50,yPercent:y*3.1,duration:.075,ease:'power2.out'},hit+.045)
      .to(word,{xPercent:0,yPercent:0,duration:.07,ease:'sine.out'},hit+.12);
  });
  tl.set(shine,{opacity:1,position:0},1.53)
    .to(shine,{position:1,duration:.73,ease:'sine.inOut'},1.53)
    .set(shine,{opacity:0},2.26);
  return tl;
}

export function createGamesImpact(heading,reduced){
  const doc=heading.ownerDocument,view=doc.defaultView,camera=heading.closest('.scroll-camera');
  const word=doc.createElement('span');
  word.className='games-impact-word';word.setAttribute('aria-hidden','true');
  // Use the curved scene for typography and projection, then paint the complete mark
  // once in viewport coordinates. No intersecting or oversized 3D ink layers.
  const svgTag=(tag,attrs={})=>{
    const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;
  };
  const art=svgTag('svg',{'class':'games-impact-art','aria-hidden':'true',focusable:'false'});
  const defs=svgTag('defs'),mask=svgTag('mask',{id:'games-ink-mask',maskUnits:'userSpaceOnUse',x:0,y:0,width:'100%',height:'100%',fill:'white'});
  const gradient=svgTag('linearGradient',{id:'games-sheen',gradientUnits:'userSpaceOnUse'});
  for(const [offset,color] of [[0,'#173c33'],[.29,'#437365'],[.49,'#d3ead9'],[.57,'#98bea9'],[.74,'#426d5f'],[1,'#173c33']]){
    gradient.append(svgTag('stop',{offset,'stop-color':color}));
  }
  const fill=svgTag('rect',{width:'100%',height:'100%',fill:'#173c33',mask:'url(#games-ink-mask)'});
  defs.append(mask,gradient);art.append(defs,fill);heading.closest('.world-plane').before(art);
  const slots=Array.from(heading.textContent.trim(),(letter,index)=>{
    const [x,y]=flights[index],slot=doc.createElement('span'),glyph=doc.createElement('span');
    slot.className='games-impact-slot';glyph.className='games-impact-glyph';
    const baseline=doc.createElement('i');baseline.className='games-ink-baseline';
    function pin(left,top){const p=doc.createElement('i');p.style.left=left;p.style.top=top;baseline.append(p);return p;}
    const across=pin('1em','0'),above=pin('0','-.72em');
    glyph.append(baseline,letter);slot.append(glyph);word.append(slot);
    const group=svgTag('g',{'data-letter':letter}),path=svgTag('path'),text=svgTag('text',{'font-size':160,'font-family':'Syne, Arial, sans-serif','font-weight':780});
    text.textContent=letter;group.append(path,text);mask.append(group);
    return {slot,glyph,letter,x,y,baseline,across,above,group,path,text};
  });
  heading.append(word);heading.dataset.enhanced='';
  const shine={position:0,opacity:0},tl=gamesImpactTimeline(slots,word,shine);
  let sampledFont=false,rows=[],lastBend=-1,lastHeight=-1,frame=0,disposed=false,progress=0,bend=0,pull=0;
  function paint(){
    if(disposed)return;
    const w=camera.clientWidth,h=view.innerHeight;
    const rect=word.getBoundingClientRect();
    const visible=!reduced.matches&&progress>0&&heading.style.visibility!=='hidden'&&rect.top<h&&rect.bottom>-h;
    art.style.display=visible?'block':'none';
    if(!visible)return;
    if(!sampledFont){printTrails(word,heading,slots);sampledFont=true;}
    if(bend!==lastBend||h!==lastHeight){
      rows=[];const height=Math.max(1,h-38);
      for(let i=-64;i<=64;i++){
        const row=paperRow(height*i/32,height,bend);
        rows.push({y:row.y+12,width:row.width});
        if(row.y>h*2)break;
      }
      lastHeight=h;lastBend=bend;
    }
    function widthAtY(y){
      let lo=0,hi=rows.length-1;
      while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m].y<y)lo=m;else hi=m;}
      const a=rows[lo],b=rows[hi],t=Math.max(0,Math.min(1,(y-a.y)/(b.y-a.y)));
      return a.width+(b.width-a.width)*t;
    }
    // As the modeller takes the floor, carry the solid tip of the M off the top of the sheet.
    const tipHeight=h*(1-pull*pull*(3-2*pull));
    for(const part of slots){
      const {slot,x,y}=part,shown=slot.style.visibility==='visible'&&!!part.trail;
      part.group.style.display=shown?'':'none';if(!shown)continue;
      const origin=part.baseline.getBoundingClientRect(),u=part.across.getBoundingClientRect(),v=part.above.getBoundingClientRect();
      const cell=slot.getBoundingClientRect(),remaining=1-Number(slot.style.getPropertyValue('--flight'));
      const tx=origin.x+remaining*(x<0?-cell.right:x>0?w-cell.left:0);
      const ty=origin.y+remaining*(y<0?-cell.bottom:y>0?h-cell.top:0);
      const a=(u.x-origin.x)/160,b=(u.y-origin.y)/160,c=(origin.x-v.x)/115.2,d=(origin.y-v.y)/115.2;
      const project=(px,py)=>({x:tx+a*px+c*py,y:ty+b*px+d*py});
      part.text.setAttribute('transform',`matrix(${a} ${b} ${c} ${d} ${tx} ${ty})`);
      part.path.setAttribute('d',trailPath(part,project,w,tipHeight,widthAtY));
    }
    if(shine.opacity){
      const band=Math.max(48,w*.135),middle=-band+(w+2*band)*shine.position;
      gradient.setAttribute('x1',middle-band/2);gradient.setAttribute('x2',middle+band/2);
      gradient.setAttribute('y1',h*.5);gradient.setAttribute('y2',h*.5-band*.16);
    }
    fill.setAttribute('fill',shine.opacity?'url(#games-sheen)':'#173c33');
  }
  function reprint(){sampledFont=false;if(!disposed&&!frame)frame=view.requestAnimationFrame(()=>{frame=0;paint();});}
  const resize=new view.ResizeObserver(reprint);resize.observe(word);doc.fonts.ready.then(reprint);
  return {art,update(value,curvature=0,hold=0){progress=value;bend=curvature;pull=Math.min(1,hold/.17);tl.totalProgress(value,true);paint();},
    destroy(){disposed=true;resize.disconnect();view.cancelAnimationFrame(frame);tl.kill();art.remove();word.remove();delete heading.dataset.enhanced;}};
}
