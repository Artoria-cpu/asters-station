import { roomView, roomVerticalOffset, FOREGROUND_DESK, ROOM_CAMERA_Y, ROOM_DISTANCE } from './room-motion.js?v=83';
import {initTowerDeparture} from './tower-departure.js?v=120';
import {packAssembledAt,pageScrollScale} from './games-sequence.js?v=119';
import {gsap} from './vendor/gsap/index.js';
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export function scrollPose(scroll, viewport, content) {
  const distance = Math.max(0, content - viewport), travel = clamp(scroll, 0, distance);
  return {travel, progress:distance ? travel / distance : 0};
}
export function isScrollActive(now, lastInput, reduced = false) { return !reduced && now - lastInput < 2000; }
export function pagePoint(position, height, bend) {
  if (bend < .0001) return {y:position,z:0,angle:0,stretch:1,widen:1};
  const distance = position / height * 2 - 1, edge = distance ** 2 / (1 + distance ** 2);
  const expanded = position + height * .36 * bend * (distance - Math.atan(distance));
  const edgeStretch = 1 + .72 * bend * edge, widen = 1 + .2 * bend * edge;
  const pivot = height * .52, center = height * .12, softness = height * .18;
  const far = .06 * bend, near = 1.08 * bend;
  const cy = Math.cos(far), sy = Math.sin(far), dy = Math.cos(near) - cy, dz = Math.sin(near) - sy;
  const softplus = value => Math.max(value, 0) + Math.log1p(Math.exp(-Math.abs(value)));
  const turn = softness * (softplus((expanded - center) / softness) - softplus((pivot - center) / softness));
  const blend = 1 / (1 + Math.exp(-(expanded - center) / softness));
  const ty = cy + dy * blend, tz = sy + dz * blend;
  return {y:pivot + cy * (expanded - pivot) + dy * turn,
    z:-height * .38 * bend + sy * (expanded - pivot) + dz * turn,
    angle:Math.atan2(tz,ty) * 180 / Math.PI,stretch:edgeStretch * Math.hypot(ty,tz),widen};
}
export function deskSurfaceAnchor(view,width,height){
  const viewport=height+38,span=(width+28)*720/viewport,desk=FOREGROUND_DESK;
  const frontZ=desk.z+desk.depth/2,bottomY=desk.y-desk.height/2;
  const pxPerUnit=viewport*864/720/(864*ROOM_DISTANCE-frontZ)*ROOM_DISTANCE/view.distance;
  return {x:(width-(span+desk.widthExtra)*pxPerUnit)/2,
    y:viewport/2+(ROOM_CAMERA_Y-bottomY)*pxPerUnit-view.travel-12-1,start:viewport};
}
// Project a cross-section of the sheet into the camera's content box.
export function paperRow(position,height,bend){
  const p=pagePoint(position,height,bend),origin=height*.34,perspective=height*1.2;
  const scale=perspective/Math.max(height*.04,perspective-p.z);
  return {y:origin+(p.y-origin)*scale,width:p.widen*scale,z:p.z};
}
export function surfacePath(travel, height, width, content, bend, anchor=null, radius=0) {
  const left = [], right = [];
  const start = Math.max(anchor?.start||0, travel - height * 2), end = Math.min(content, travel + height * 2);
  if(bend<.0001){
    const x=anchor&&start===anchor.start?anchor.x:0,y=anchor&&start===anchor.start?anchor.y:start-travel;
    const bottom=end-travel,r=end===content?radius:0;
    return `M${x},${y} L0,${start-travel} L0,${bottom-r} Q0,${bottom} ${r},${bottom} L${width-r},${bottom} Q${width},${bottom} ${width},${bottom-r} L${width},${start-travel} L${width-x},${y} Z`;
  }
  if(anchor&&start===anchor.start){left.push(`${anchor.x},${anchor.y}`);right.push(`${width-anchor.x},${anchor.y}`);}
  const round=end===content?Math.min(radius,(end-start)/2):0;
  const straight=end-round, count=Math.ceil((straight-start)/(height/100));
  function rowAt(position,inset=0){
    const row=paperRow(position-travel,height,bend);
    if(row.z>height*.96)return false;
    const x=width/2*(1-row.width)+inset*row.width;
    left.push(`${x},${row.y}`);right.push(`${width-x},${row.y}`);return true;
  }
  let inView=true;
  for(let i=0;i<=count&&inView;i++)inView=rowAt(start+(straight-start)*i/Math.max(1,count));
  if(round&&inView)for(let i=1;i<=12;i++){
    const angle=i*Math.PI/24;
    if(!rowAt(straight+round*Math.sin(angle),round*(1-Math.cos(angle))))break;
  }
  return `M${left.join(' L')} L${right.reverse().join(' L')} Z`;
}
export function initScrollScene(onHeroVisibility,onNavigate,onRoomView=()=>{},towerActions={}) {
  document.body.classList.add('scene-ready');
  history.scrollRestoration='manual';
  const journey = document.getElementById('scroll-journey'), camera = document.getElementById('scroll-camera'), plane = document.getElementById('world-plane');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const surface = document.createElementNS('http://www.w3.org/2000/svg','svg'), outline = document.createElementNS('http://www.w3.org/2000/svg','path');
  surface.setAttribute('class','page-surface'); surface.setAttribute('aria-hidden','true'); surface.append(outline); plane.before(surface);
  const sheet=document.getElementById('games'),tower=document.getElementById('game-tower');
  const packTrigger=document.getElementById('open-pack'),packStage=document.getElementById('game-pack-stage');
  const about=document.getElementById('about'),nameArt=document.getElementById('about-kv');
  const profileStage=document.getElementById('about-profile')?.parentElement;
  const liftEase=gsap.parseEase('power1.in');
  const introPending=()=>['ready','playing'].includes(nameArt?.dataset.introState);
  const panels = [...plane.querySelectorAll('.scene-panel')], sections = [...plane.querySelectorAll('section[id]')];
  const navLinks=[...document.querySelectorAll('.site-header nav a')];
  let layouts=[],sectionLayouts=[],dimensions,rendered='',currentSection,requested=false,bend=0,dismissed=false,lastInput=-Infinity,lastFrame=0,visible;
  let afterTower=null,linkDirection=1;
  function resumeLink(){
    const resume=afterTower;afterTower=null;resume?.();return Boolean(resume);
  }
  const exitButton=tower?.querySelector?.('[data-tower-continue]');
  const departure=exitButton?initTowerDeparture(tower,exitButton,reduced,()=>dimensions.towerStop,sign=>{
    const {gamesTop,towerHeight,viewport}=dimensions;
    if(sign<0)return Math.max(0,gamesTop-viewport*.16);
    if(reduced.matches)return topOf(document.getElementById('game-pack-stage'));
    return gamesTop+towerHeight+viewport*(packAssembledAt-1);
  },resumeLink,towerActions,()=>{rendered='';request();}):null;
  tower?.addEventListener('tower-ready',()=>{
    departure?.enter();
    if(afterTower&&departure&&!reduced.matches)departure.leave(linkDirection);
    else resumeLink();
  });
  nameArt?.addEventListener('about-intro-state',()=>{rendered='';request();});
  function topOf(element) { let top = 0; for(let node=element;node && node!==plane;node=node.offsetParent) top += node.offsetTop; return top; }
  function measure() {
    const viewport=innerHeight,height=Math.max(1,viewport-38);
    const lead=tower?parseFloat(getComputedStyle(tower).marginTop)||0:0;
    const towerCentre=tower?topOf(tower)+tower.offsetHeight/2:null;
    const towerStop=towerCentre===null?Infinity:Math.max(0,Math.round(towerCentre-viewport/2+plane.offsetTop));
    const fullSpan=(tower?.offsetHeight||0)+lead;
    // The assembled pack and the tower share a physical scroll position.
    const overlap=departure&&sheet&&!reduced.matches?Math.max(0,topOf(sheet)+fullSpan+(packAssembledAt-1)*viewport-towerStop+1):0;
    sheet?.style.setProperty('--tower-overlap',overlap+'px');
    const towerHeight=fullSpan-overlap,width=plane.offsetWidth,content=plane.offsetHeight;
    const frameOffset=(node,anchor)=>Math.min(0,towerStop+anchor-plane.offsetTop-topOf(node));
    const packOffset=packTrigger?frameOffset(packTrigger,viewport*.54-packTrigger.offsetHeight/2):0;
    const headingOffset=packStage?.previousElementSibling?frameOffset(packStage.previousElementSibling,Math.max(64,viewport*.15)):0;
    layouts=panels.map(element=>{const top=topOf(element),size=element.offsetHeight;let pivot=size/2;
      if(element.id==='game-pack-stage'&&width<=960){
        pivot=Math.min(pivot,viewport*.26);
        element.style.transformOrigin='50% '+pivot+'px';
      }else if(element.id==='game-pack-stage')element.style.transformOrigin='';
      return {element,top,size,center:top+pivot};});
    sectionLayouts=sections.map(element=>({id:element.id,top:topOf(element),height:element.offsetHeight}));
    const games=sectionLayouts.find(item=>item.id==='games');
    const banner=sectionLayouts.find(item=>item.id==='about');
    const paperEnd=games?games.top+games.height:(banner?.top??Infinity);
    const viewBottom=viewport-plane.offsetTop;
    // At the handoff the lower printed strip touches the viewport bottom in both layouts.
    const bannerHeight=banner?Math.min(banner.height,viewBottom):viewport*.86;
    const parkedEdge=profileStage&&!reduced.matches?paperEnd-banner.top-plane.offsetTop:(banner?viewBottom-bannerHeight:0);
    const nativeStart=paperEnd-parkedEdge, turnLength=Math.max(1,profileStage&&!reduced.matches?viewBottom-parkedEdge:bannerHeight);
    const radius=clamp(width*.037,20,62),perspective=Math.max(viewport*2.2,(games?.height??viewport)*1.45);
    const gamesTop=games?.top??0;
    // Tilt the card table before its lower edge enters the viewport. The deal still starts on a steady surface.
    const rollLead=clamp(nativeStart-turnLength-gamesTop-towerHeight-viewport*.58,0,viewport*.24);
    dimensions={width,content,viewport,height,nativeStart,paperEnd,parkedEdge,gamesTop,radius,turnLength,rollLead,perspective,towerHeight,towerCentre,towerStop,packOffset,headingOffset,aboutTop:banner?.top??paperEnd};
    if(nameArt)nameArt.dataset.introStart=String(Math.min(.8,viewport*.49/turnLength));
    if(sheet){
      about?.style.setProperty('--about-pin',-nativeStart+'px');
      sheet.style.setProperty('--sheet-radius',radius+'px');
      sheet.style.setProperty('--sheet-perspective',perspective+'px');
    }
    rendered='';
    journey.style.height = reduced.matches ? 'auto' : `${content+38+roomView(0,viewport).length}px`;
    surface.setAttribute('viewBox',`0 0 ${width} ${height}`);request();
  }
  function towerLimit(){
    return !reduced.matches&&tower&&(!tower.hasAttribute('data-ready')||departure?.holds())?dimensions.towerStop:Infinity;
  }
  function render(now) {
    requested = false;
    const {width,content,viewport,height}=dimensions;
    // Native jumps (End, scrollbar and focus) bypass the wheel/touch handlers.
    // Clamp before updating the model so a jump cannot fast-forward an offscreen build.
    departure?.update(window.scrollY);
    const top=departure?.aligned()&&!reduced.matches?dimensions.towerStop:Math.min(window.scrollY,towerLimit());
    if(Math.abs(window.scrollY-top)>.51)window.scrollTo({top,behavior:'instant'});
    const view=roomView(top,viewport,reduced.matches);
    const remaining=dimensions.nativeStart-view.travel;
    const motion=!reduced.matches;
    const atSeam=Math.abs(remaining)<.51;
    const native=remaining<=0&&!(motion&&atSeam&&introPending());
    const rollStart=dimensions.turnLength+dimensions.rollLead;
    const turning=motion&&!native&&remaining<=rollStart;
    const staging=motion&&!native&&remaining<viewport*1.4;
    const turnProgress=clamp(1-remaining/dimensions.turnLength,0,1);
    const uncovered=.24*turnProgress+.76*liftEase(turnProgress);
    // The same scroll interval lifts the paper and scrubs the artwork underneath it.
    if(motion&&nameArt){
      const progress=String(uncovered);
      if(nameArt.dataset.sheetProgress!==progress){
        nameArt.dataset.sheetProgress=progress;
        nameArt.dispatchEvent(new Event('about-sheet-progress'));
      }
    }
    journey.dataset.flow=native?'document':'scene';
    const active = !native && view.travel>0 && !dismissed && isScrollActive(now,lastInput,reduced.matches);
    const dt = Math.min(60,now-lastFrame||16); lastFrame=now;
    bend = reduced.matches ? 0 : bend + ((active?1:0)-bend)*(1-Math.exp(-dt/(active?140:230)));
    if(!active && bend<.001) bend=0;
    if(active&&bend>.999)bend=1;
    const position=1+(view.travel-dimensions.gamesTop-dimensions.towerHeight)/viewport;
    // Steady the card launch, then let the opened collection ride the sheet again.
    const deal=clamp(Math.min((position-1.51)/.18,(2.04-position)/.20),0,1);
    // Carry the curled Games sheet through the entire modelling shot, even after input stops.
    const towerAt=(dimensions.towerCentre-view.travel)/viewport;
    const towerDeparture=dimensions.towerCentre===null?0:clamp(.5-towerAt,0,1);
    const inspect=dimensions.towerCentre===null?0:clamp(Math.min((1.85-towerAt)/.4,(towerAt+.12)/.36),0,1);
    const end=clamp((remaining-rollStart)/(viewport*.12),0,1);
    const drafting=motion?inspect*inspect*(3-2*inspect):0;
    const surfaceBend=bend+(1-bend)*drafting;
    const curvature=Math.round(surfaceBend*(1-deal*deal*(3-2*deal))*end*end*(3-2*end)*1000)/1000;
    const pose = scrollPose(view.travel,height,content);
    const signature=`${pose.travel}:${view.distance}:${curvature}`;
    if(signature===rendered){if(active||bend)request();return;}
    rendered=signature;
    const parked=motion&&native&&!!about;
    journey.dataset.turn=turning?'lifting':parked?'parked':'rest';
    journey.dataset.aboutPin=staging?'on':'off';
    if(staging&&about){
      const mask=turning?0:Math.max(0,paperRow(dimensions.paperEnd-view.travel,height,curvature).y-(dimensions.aboutTop-dimensions.nativeStart));
      about.style.setProperty('--about-mask',mask+'px');
    }
    if((turning||parked)&&sheet){
      // Project a fixed hinge, then translate the sheet so its visible lip follows the accelerating lift.
      const length=dimensions.turnLength, hinge=dimensions.nativeStart-length-viewport*.07;
      const radius=dimensions.paperEnd-hinge, depth=dimensions.perspective;
      const lead=dimensions.rollLead, approach=lead?clamp((rollStart-remaining)/lead,0,1):1;
      const easedApproach=approach*approach*(3-2*approach);
      const entryAngle=18*lead/(viewport*.24);
      const angle=entryAngle*easedApproach+(64-entryAngle)*turnProgress*(.35+.65*turnProgress);
      const radians=angle*Math.PI/180, projected=radius*Math.cos(radians)/(1+radius*Math.sin(radians)/depth);
      // Match the incoming translation and the accelerating reveal at their shared edge.
      const before=1-approach;
      const approachTravel=lead*before*(.24+before*(1.52-.76*before));
      const edge=dimensions.parkedEdge+length*(1-uncovered)+approachTravel;
      journey.style.setProperty('--roll-backing',easedApproach);
      sheet.style.setProperty('--sheet-scroll',(parked?radius-projected:edge-hinge-projected)+'px');
      sheet.style.setProperty('--sheet-hinge',hinge-dimensions.gamesTop+'px');
      sheet.style.setProperty('--sheet-angle',-angle+'deg');
      sheet.style.setProperty('--sheet-shade',.32*angle/64);
    }
    const collectionVisible=['pack','passed'].includes(tower?.dataset.towerDeparture);
    const collectionBend=collectionVisible?curvature*clamp((position-1.68)/.26,0,1):curvature;
    const revealTravel=staging?dimensions.nativeStart:pose.travel;
    const section=sectionLayouts.findLast(element=>element.top<=pose.travel+height*.4);
    const games=sectionLayouts.find(element=>element.id==='games');
    const gamesReached=!!games&&pose.travel+height>=games.top+Math.min(games.height,height)*.2;
    const nextVisible=pose.travel<layouts[0].top+layouts[0].size*.95;
    journey.dataset.gamesReached=String(gamesReached);
    const anchor=!reduced.matches&&pose.travel<viewport?deskSurfaceAnchor({...view,travel:pose.travel},width,height):null;
    // A curved sheet may project above its first vertex. Keep it below the desk's front fascia.
    if(!native){
      surface.style.clipPath=anchor?`inset(${Math.max(0,anchor.y)}px -100vw -100vh)`:'';
      if(!turning)outline.setAttribute('d',surfacePath(pose.travel,height,width,Math.min(content,dimensions.paperEnd),curvature,anchor,dimensions.radius));
      for(const {element,center,top,size} of layouts) {
        // The next chapters sit on a separate plane underneath the lifting Games sheet.
        const below=element===profileStage||top>=dimensions.paperEnd;
        const collection=element.id==='game-pack-stage'||element===tower?.nextElementSibling;
        const panelBend=below?0:collection?collectionBend:curvature;
        const localTravel=below?revealTravel:pose.travel;
        const p=pagePoint(center-localTravel,height,panelBend);
        if(element.id==='top'&&!reduced.matches){
          const scale=1/view.distance;
          element.style.transform=`translate3d(0,${7*(1-scale)+roomVerticalOffset(view,viewport)-pose.travel}px,0) scale(${scale})`;
          element.style.visibility=pose.travel>=viewport?'hidden':'';
          element.style.setProperty('--stand','0deg');element.style.setProperty('--edge-stretch',1);element.style.setProperty('--edge-width',1);
          continue;
        }
        if(element===tower&&!reduced.matches){
          // The tower renderer supplies its own projection. Anchor it to the paper
          // without applying the sheet's tilt a second time to the model and controls.
          const offset=center-localTravel;
          const row=paperRow(offset,height,panelBend);
          const y=departure?.aligned()?offset:row.y+drafting*(offset-row.y);
          element.style.transform=`translate3d(0,${y-center}px,0)`;
          element.style.visibility=p.z>height*.96?'hidden':'';
          continue;
        }
        // Printed type shares the sheet's depth. Controls float slightly above it.
        const depth=element.id==='games-title'?p.z:p.z+panelBend*36;
        let framing=0;
        if(collectionVisible&&collection&&!reduced.matches){
          const offset=element===packStage?dimensions.packOffset:dimensions.headingOffset;
          framing=Math.min(0,offset+Math.max(0,pose.travel-dimensions.towerStop)*.65);
        }
        element.style.transform = reduced.matches ? 'none' : `translate3d(0,${p.y-center+framing}px,${depth}px) rotateX(${p.angle}deg) scale3d(${p.widen},${p.stretch},1)`;
        element.style.visibility = !reduced.matches && (p.z>height*.96 || element.id==='top' && pose.travel>=top+size+38) ? 'hidden' : '';
        element.style.setProperty('--stand',`${-p.angle-panelBend*8}deg`);
        element.style.setProperty('--edge-stretch',p.stretch); element.style.setProperty('--edge-width',p.widen);
      }
    }
    onRoomView({...view,travel:pose.travel,towerDeparture,towerSpan:dimensions.towerHeight,curvature,section:section?.id,gamesReached,heroVisible:nextVisible,headerOnLight:pose.travel>viewport*.98});
    journey.style.setProperty('--bend',curvature); journey.dataset.bend=curvature.toFixed(3);
    journey.dataset.progress=pose.progress.toFixed(3);
    journey.dataset.room=view.progress.toFixed(3);
    if(visible!==nextVisible) { visible=nextVisible; onHeroVisibility(visible); }
    if(currentSection!==section?.id){currentSection=section?.id;navLinks.forEach(link=>{if(link.hash==='#'+section?.id)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});}
    if(active||bend)request();
  }
  function request() {if(!requested){requested=true;requestAnimationFrame(render);}}
  function flatten(){afterTower=null;dismissed=true;lastInput=-Infinity;request();}
  function navigationTop(id,top){
    if(id==='about'&&!reduced.matches)return dimensions.nativeStart;
    return id==='top'?0:top+roomView(0,innerHeight,reduced.matches).length;
  }
  let userNavigated=false;
  function manualScroll(){afterTower=null;userNavigated=true;dismissed=false;lastInput=performance.now();request();}
  addEventListener('wheel',manualScroll,{passive:true});
  addEventListener('scroll',request,{passive:true});
  addEventListener('touchmove',manualScroll,{passive:true});
  addEventListener('pointerdown',flatten,{passive:true,capture:true});
  addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))manualScroll();});
  document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
    if(event.button>0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const target=document.getElementById(link.hash.slice(1)); if(!target||!plane.contains(target))return;
    event.preventDefault();userNavigated=true;
    const navigate=(instant=false)=>{
      flatten();if(instant)bend=0;
      const top=navigationTop(target.id,topOf(target));
      if(target.id==='top')departure?.reset();
      else if(departure?.aligned()&&!reduced.matches){
        linkDirection=top>=dimensions.towerStop?1:-1;afterTower=()=>navigate(instant);
        departure.navigate(top);return;
      }
      const limit=towerLimit();
      const behavior=instant||reduced.matches?'instant':'smooth';
      if(top>limit){
        linkDirection=top>=dimensions.towerStop?1:-1;afterTower=()=>navigate(instant);
        if(departure&&tower.hasAttribute('data-ready'))departure.leave();
        else window.scrollTo({top:limit,behavior});
        return;
      }
      history.replaceState(null,'',link.hash);
      window.scrollTo({top,behavior});
      if(!event.detail){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    };
    if(!onNavigate?.(event,link,navigate))navigate();
  }));
  plane.addEventListener('focusin',event=>{
    if(!event.target.matches(':focus-visible')||reduced.matches||journey.dataset.flow==='document')return;
    const panel=event.target.closest('.scene-panel'); if(panel){flatten();window.scrollTo({top:panel.id==='top'?0:Math.max(0,topOf(panel)+roomView(0,innerHeight,reduced.matches).length-camera.clientHeight*.2),behavior:'instant'});}
  });
  addEventListener('resize',measure); reduced.addEventListener('change',measure); new ResizeObserver(measure).observe(plane); measure();
  function restoreHome() {if(userNavigated)return;flatten();bend=0;if(location.hash)history.replaceState(null,'',location.pathname+location.search);window.scrollTo({top:0,behavior:'instant'});}
  const settleAnchor=()=>requestAnimationFrame(()=>requestAnimationFrame(restoreHome));
  if(document.readyState==='complete')settleAnchor();else addEventListener('load',settleAnchor,{once:true});
  addEventListener('pageshow',settleAnchor);
  return {
    pageScale(){
      if(!reduced.matches&&Math.abs(window.scrollY-dimensions.nativeStart)<.51&&introPending())return 1;
      return pageScrollScale(window.scrollY,dimensions.gamesTop,dimensions.viewport,dimensions.nativeStart,dimensions.towerHeight/dimensions.viewport);
    },
    limitPageStep(delta){
      if(reduced.matches)return delta;
      if(departure?.aligned())return 0;
      if(delta<=0)return delta;
      const toTower=towerLimit()-window.scrollY;
      if(delta>toTower)return Math.max(0,toTower);
      const remaining=dimensions.nativeStart-window.scrollY;
      if(Math.abs(remaining)<.51&&introPending())return 0;
      return remaining>.5?Math.min(delta,remaining):delta;
    },
    sectionTop(id){
      const section=sectionLayouts.find(section=>section.id===id);
      if(!section)return;
      return navigationTop(id,section.top);
    },
    jump(top){flatten();bend=0;window.scrollTo({top,behavior:'instant'});request();}
  };
}
