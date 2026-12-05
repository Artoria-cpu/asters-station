import {gsap} from './vendor/gsap/index.js';

export const PACK_RELEASE=1.74;

// The card's linear start-to-slot movement plus this parabolic offset gives
// constant downward acceleration even when the landing row is far below it.
export function cardArcPercent(startY,cardHeight,rise){
  const up=Math.sqrt(rise+Math.max(0,startY)),down=Math.sqrt(rise+Math.max(0,-startY));
  return -25*(up+down)**2/cardHeight;
}

export function createPackTimeline({rig,tear,body,stack,inserts,flights,extract,handoff,onComplete,screen,camera,cardReflections=[],headroom=0,arcForCard=i=>-120-i*12,dim=null,spot=null}){
  const timeline=gsap.timeline({paused:true,defaults:{ease:'power2.out'},onComplete});
  timeline.addLabel('lift',0).addLabel('pull',.28).addLabel('tear',.58).addLabel('break',1.12).addLabel('open',1.14).addLabel('extract',1.39).addLabel('deal',PACK_RELEASE);
  timeline.to(rig,{x:4,y:-3,rotationX:39,rotationY:-18,rotation:0,duration:.13},'pull')
    .to(rig,{x:-3,y:-6,rotationX:36,rotationY:-14,duration:.13},.41)
    .to(rig,{x:4,y:-5,rotationX:33,rotationY:-18,duration:.12},.54)
    .to(rig,{x:-4,y:-4,rotationY:-14,duration:.12},.66)
    .to(rig,{x:3,y:-6,rotationY:-18,duration:.11},.78)
    .to(rig,{x:-2,y:-4,rotationY:-15,duration:.1},.89)
    .to(rig,{x:2,y:-5,rotationY:-17,duration:.09},.99)
    .to(rig,{x:0,y:0,rotationX:22,rotationY:-16,duration:.17,ease:'power3.out'},'break');
  timeline.to(tear,{x:6,y:-5,z:19,rotationX:-12,rotationY:-8,rotation:3,duration:.18},'tear')
    .to(tear,{x:25,y:-14,z:28,rotationX:-23,rotationY:-21,rotation:7,duration:.2,ease:'power1.inOut'},.76)
    .to(tear,{x:86,y:-58,z:52,rotationX:-35,rotationY:-34,rotation:20,duration:.3,ease:'power2.in'},'break')
    .to(tear,{x:143,y:-115,z:58,rotation:31,opacity:0,duration:.26,ease:'power1.in'},1.42);
  // The camera pushes in on the pack while it is torn, punches at the break, and pulls back out for the deal.
  if(camera)timeline.to(camera,{scaleX:1.17,scaleY:1.17,duration:.86,ease:'power2.inOut'},.26)
    .to(camera,{scaleX:1.24,scaleY:1.24,duration:.18,ease:'power3.out'},'break')
    .to(camera,{scaleX:1,scaleY:1,duration:.6,ease:'power2.inOut'},1.62);
  if(camera&&headroom)timeline.to(camera,{y:headroom,duration:.86,ease:'sine.inOut'},.72)
    .to(camera,{y:0,duration:1.07,ease:'sine.inOut'},2.50);
  // A fine tremble while the foil gives, before the hard shake of the break.
  if(screen)[[1,-1],[-2,1],[2,1],[-1,-2],[2,-1],[-2,2],[1,1],[-2,-1],[2,2],[-1,1]].forEach(([x,y],k)=>timeline.to(screen,{x,y,duration:.05,ease:'none'},.6+k*.05));
  if(screen)timeline.to(screen,{x:-3,y:2,duration:.035,ease:'none'},'break')
    .to(screen,{x:4,y:-2,duration:.05,ease:'none'},1.155)
    .to(screen,{x:-2,y:1,duration:.05,ease:'none'},1.205)
    .to(screen,{x:1,y:-1,duration:.06,ease:'none'},1.255)
    .to(screen,{x:0,y:0,duration:.1},1.315);
  // Both foil edges and every receiving surface read the same opening dimensions.
  timeline.to(rig,{'--tear-span':.28,'--tear-gap':.045,'--interior-light':.7,duration:.24,ease:'power1.in'},'tear')
    .to(rig,{'--tear-span':.79,'--tear-gap':.075,'--interior-light':.83,duration:.30,ease:'none'},.82)
    .to(rig,{'--tear-span':1,'--tear-gap':1,'--interior-light':1,duration:.52,ease:'power2.inOut'},'break')
    .to(rig,{'--tear-gap':.4,'--interior-light':.4,duration:.55,ease:'power2.out'},2.4);
  // As the stack leaves, the crown recedes while both welded edges stay put.
  timeline.to(rig,{'--pouch-empty':1,duration:.76,ease:'sine.inOut'},'extract+=.12');
  timeline.to(body,{rotationX:2,duration:.35},'open');
  timeline.to(rig,{rotationX:10,rotationY:-10,rotation:-2,duration:.54},'extract')
    .to(stack,{y:-extract,'--card-rise':extract+'px',duration:PACK_RELEASE-1.39,ease:'expo.in'},'extract');
  // The room goes dark around the pack and a spotlight drops onto it (flickering on like a stage light);
  // a glint runs across the foil as it tilts in the light, and again when it breaks. Lights come back for the deal.
  if(dim)timeline.to(dim,{opacity:.82,duration:.75,ease:'power2.inOut'},.12)
    .to(dim,{opacity:0,duration:.9,ease:'power2.inOut'},PACK_RELEASE+.1);
  if(spot)timeline.to(spot,{opacity:.75,duration:.04,ease:'none'},.5).to(spot,{opacity:.25,duration:.05,ease:'none'},.54)
    .to(spot,{opacity:1,duration:.06,ease:'none'},.6)
    .to(spot,{opacity:0,duration:.8,ease:'power2.in'},PACK_RELEASE+.1);
  timeline.fromTo(rig,{'--glint':-.35},{'--glint':1.35,duration:.62,ease:'sine.inOut',immediateRender:false},.52)
    .fromTo(rig,{'--glint':-.35},{'--glint':1.35,duration:.3,ease:'power2.out',immediateRender:false},'break');
  // Rainbow light: it leaks from the seam as the foil tears, flashes when it breaks, swells as the stack
  // rises and blows out with the deal. The rays keep turning slowly the whole time.
  timeline.to(rig,{'--burst':.35,duration:.5,ease:'power1.in'},'tear')
    .to(rig,{'--burst':1,'--burst-scale':1.18,duration:.08,ease:'power3.out'},'break')
    .to(rig,{'--burst':.62,'--burst-scale':1,duration:.24,ease:'power2.out'},1.2)
    .to(rig,{'--burst':1,'--burst-scale':1.1,duration:.3,ease:'power2.in'},'extract')
    .to(rig,{'--burst':1.25,'--burst-scale':1.55,duration:.06,ease:'power3.out'},PACK_RELEASE)
    .to(rig,{'--burst':0,'--burst-scale':1.9,duration:.75,ease:'power2.out'},PACK_RELEASE+.06)
    .fromTo(rig,{'--burst-turn':0},{'--burst-turn':70,duration:2.6,ease:'none',immediateRender:false},'tear');
  // The stack sinks a hair before it is fired out; the pack kicks back and the frame shakes as it goes.
  timeline.to(stack,{y:7,duration:.1,ease:'power2.out'},'extract-=.1')
    .to(rig,{y:16,duration:.06,ease:'power3.out'},PACK_RELEASE)
    .to(rig,{y:0,duration:.55,ease:'elastic.out(1,.38)'},PACK_RELEASE+.06);
  if(screen)timeline.to(screen,{x:5,y:-4,duration:.03,ease:'none'},PACK_RELEASE)
    .to(screen,{x:-4,y:3,duration:.045,ease:'none'},PACK_RELEASE+.03)
    .to(screen,{x:2,y:-2,duration:.05,ease:'none'},PACK_RELEASE+.075)
    .to(screen,{x:0,y:0,duration:.12},PACK_RELEASE+.125);
  timeline.call(handoff,[],PACK_RELEASE);

  timeline.to(inserts,{opacity:0,duration:.085},'deal');
  const fan=[-.94,.28,-.46,.94,-.72,.63,-.12,.44,.08];
  const heights=[.88,1.12,.96,1.05,.80,.99,.92,1.08,.84];
  const releaseStep=.10/Math.max(1,flights.length-1);
  flights.forEach((card,index)=>{
    const lane=index%fan.length,side=fan[lane],gain=heights[lane];
    const rest=parseFloat(card.style?.getPropertyValue?.('--rest-angle'))||0;
    const launch=PACK_RELEASE+.012+index*releaseStep,duration=1.60+.30*gain,half=duration/2,land=launch+duration;
    timeline.to(card,{opacity:1,duration:.045},launch)
      .fromTo(card,{clipPath:'inset(0 0 55% 0 round 6px)'},{clipPath:'inset(0 0 0% 0 round 6px)',duration:.08,immediateRender:false},launch)
      .to(card,{x:0,duration,ease:'sine.inOut'},launch)
      .to(card,{y:0,duration,ease:'none'},launch)
      .fromTo(card,{yPercent:0},{yPercent:()=>arcForCard(index,gain),duration:half,ease:'power1.out',immediateRender:false},launch)
      .to(card,{yPercent:0,duration:half,ease:'power1.in'},launch+half)
      .to(card,{xPercent:side*48,z:290+gain*70,rotation:side*28,rotationX:-42,rotationY:side*62,scaleX:1.18,scaleY:1.18,duration:duration*.21,ease:'expo.out'},launch)
      .to(card,{xPercent:side*85,z:104,rotation:side*39,rotationX:8,rotationY:-side*19,scaleX:.87,scaleY:.87,duration:duration*.30,ease:'sine.out'},launch+duration*.21)
      .to(card,{xPercent:0,z:0,rotation:rest+side*4,rotationX:3,rotationY:0,scaleX:1,scaleY:1,duration:duration*.49,ease:'power1.in'},launch+duration*.51)
      .to(card,{y:-12,rotation:rest-side*3.2,scaleX:1.03,scaleY:.97,duration:.08,ease:'power2.out'},land)
      .to(card,{y:0,rotation:rest,rotationX:0,scaleX:1,scaleY:1,duration:.2,ease:'back.out(2.2)'},land+.08);
    if(cardReflections[index])timeline.fromTo(cardReflections[index],{opacity:1},{opacity:0,duration:.8,ease:'power2.in',immediateRender:false},launch);
  });
  timeline.to(rig,{rotationX:42,rotationY:-16,rotation:0,duration:.5,ease:'power2.inOut'},2.4);
  return timeline;
}

export function packLocalPoint(corners,width,height,point){
  const [a,b,c,d]=corners,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x;
  const dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y,det=dx1*dy2-dx2*dy1;
  if(Math.abs(det)<1e-6)return null;
  const g=(dx3*dy2-dx2*dy3)/det,h=(dx1*dy3-dx3*dy1)/det;
  const ax=b.x-a.x+g*b.x,bx=d.x-a.x+h*d.x,ay=b.y-a.y+g*b.y,by=d.y-a.y+h*d.y;
  const xx=ax-point.x*g,xy=bx-point.x*h,yx=ay-point.y*g,yy=by-point.y*h,divisor=xx*yy-xy*yx;
  if(Math.abs(divisor)<1e-6)return null;
  return {x:((point.x-a.x)*yy-xy*(point.y-a.y))/divisor*width,y:(xx*(point.y-a.y)-(point.x-a.x)*yx)/divisor*height};
}

function layoutPoint(node,parent){
  let x=0,y=0;
  for(let element=node;element&&element!==parent;element=element.offsetParent){x+=element.offsetLeft||0;y+=element.offsetTop||0;}
  for(let element=node.parentNode;element&&element!==parent;element=element.parentNode){x-=element.scrollLeft||0;y-=element.scrollTop||0;}
  return {x,y};
}

export function createPackMotion({pack,stage,deck,cards,rig=pack.querySelector('.pack-shell'),scrub=false}){
  const doc=stage.ownerDocument,view=doc.defaultView??globalThis,camera=stage.querySelector('.pack-scene-content'),plane=camera||stage;
  const screen=stage.closest?.('.scroll-camera')||camera;
  const body=rig.querySelector('.pack-body');
  let stack=rig.querySelector('.pack-card-stack'),createdStack=false;
  if(!stack){stack=doc.createElement('span');stack.className='pack-card-stack';rig.append(stack);createdStack=true;}
  const priorStack=[...stack.children],prior={hidden:deck.hidden,visibility:deck.style.visibility,overflow:deck.style.overflow,inert:deck.inert};
  const transient=[];
  const element=(parent,className)=>{const node=doc.createElement('i');node.className=className;node.setAttribute('aria-hidden','true');parent.append(node);transient.push(node);return node;};
  const inserts=cards.map((_,index)=>{const node=doc.createElement('span');node.className='pack-insert';node.style.setProperty('--insert-index',index);return node;});
  stack.replaceChildren(...inserts);
  const markers=parent=>[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{
    const node=element(parent,'pack-coordinate-marker');node.style.left=x+'%';node.style.top=y+'%';return node;
  });
  const planeCorners=markers(plane),stackCorners=markers(stack);
  inserts.forEach(insert=>element(insert,'pack-card-spill'));
  element(rig,'pack-burst');element(body,'pack-glint');
  const dim=element(plane,'pack-dim'),spot=element(plane,'pack-spot'),floor=element(plane,'pack-spot-floor');
  plane.prepend(dim);pack.before(floor);pack.after(spot);
  const beam=doc.createElement('b');beam.className='ps-beam';spot.append(beam);
  const pool=element(body,'pack-spot-pool');

  // Aim the three light surfaces at the tilted foil, measuring once before the opening starts.
  const at=layoutPoint(pack,plane),packW=pack.offsetWidth||260,packH=pack.offsetHeight||380;
  const room=plane.getBoundingClientRect(),foil=body.getBoundingClientRect();
  let left=at.x,top=at.y,width=packW,height=packH,scaleY=1;
  if(room.width>0&&room.height>0&&foil.width>0&&foil.height>0){
    const scaleX=plane.offsetWidth/room.width;
    scaleY=plane.offsetHeight/room.height;
    left=(foil.left-room.left)*scaleX;top=(foil.top-room.top)*scaleY;
    width=foil.width*scaleX;height=foil.height*scaleY;
  }
  // Start above the viewport, with room for the camera to push in during the tear.
  const lift=(Math.max(0,room.top)+(view.innerHeight||room.height)*.45)*scaleY;
  const center=left+width/2,beamHeight=lift+top+height*.55;
  for(const node of [dim,spot]){
    node.style.setProperty('--px',center+'px');node.style.setProperty('--py',(top+height*.44)+'px');
    node.style.setProperty('--pw',width+'px');node.style.setProperty('--ph',height+'px');
  }
  spot.style.setProperty('--lift',lift+'px');
  spot.style.setProperty('--sh2',beamHeight+'px');
  spot.style.setProperty('--fade',String(100*(lift+top)/Math.max(1,beamHeight)));
  floor.style.setProperty('--fx',center+'px');floor.style.setProperty('--fy',(top+height)+'px');floor.style.setProperty('--fw',width+'px');
  let timeline,context,observer,settled=false,resetDone=false,resolve;
  const finished=new Promise(yes=>{resolve=yes;});
  function restore(){
    timeline?.kill();context?.revert();context=null;
    transient.forEach(node=>node.remove());stack.replaceChildren(...priorStack);if(createdStack)stack.remove();
    deck.hidden=prior.hidden;deck.style.visibility=prior.visibility;deck.style.overflow=prior.overflow;deck.inert=prior.inert;
    stage.removeAttribute('data-pack-measuring');observer?.disconnect();
    doc.removeEventListener('visibilitychange',onVisibility);view.removeEventListener?.('resize',finish);
  }
  function complete(){
    if(settled)return;settled=true;
    // Commit the opened foil in CSS before clearing temporary inline transforms.
    pack.setAttribute('data-pack-opened','');restore();resolve();
  }
  function reset(){
    if(resetDone)return;resetDone=true;
    if(!settled){settled=true;restore();resolve();}
    pack.removeAttribute('data-pack-opened');
  }
  function finish(){if(!settled){timeline.totalProgress(1,false);complete();}}
  function onVisibility(){if(doc.hidden)finish();}
  context=gsap.context(()=>{
    gsap.set(cards,{transformPerspective:3200,opacity:0,x:0,y:0,rotation:0,rotationX:0,rotationY:0,scaleX:1,scaleY:1,transformOrigin:'50% 50%',willChange:'transform,opacity'});
    stage.setAttribute('data-pack-measuring','');deck.hidden=false;deck.style.visibility='visible';deck.style.overflow='visible';deck.inert=true;
    if(camera)gsap.set(camera,{x:0,y:0,scaleX:1,scaleY:1,transformOrigin:`${(at.x+packW/2).toFixed(0)}px ${(at.y+packH*.4).toFixed(0)}px`,willChange:'transform'});
    if(screen&&screen!==camera)gsap.set(screen,{x:0,y:0,willChange:'transform'});
    gsap.set(rig,{rotationX:45,rotationY:-16,rotation:0,'--pouch-empty':0,'--tear-span':0,'--tear-gap':0,'--interior-light':0,'--burst':0,'--burst-scale':1,'--burst-turn':0,'--glint':-.35});
    gsap.set(body,{transformOrigin:'50% 0%'});
    gsap.set(rig.querySelector('.pack-tear'),{transformOrigin:'90% 100%',z:.5});
    const flights=cards,arcs=[];
    const viewportHeight=view.innerHeight||Math.min(800,stage.offsetHeight||720);
    const rise=Math.min(710,Math.max(320,viewportHeight*.60));
    const headroom=Math.min(165,viewportHeight*.15);
    const handoff=()=>{
      // Read projected corners once. All subsequent movement stays in the scrolling scene's local plane.
      const cornerPoint=node=>{const rect=node.getBoundingClientRect();return {x:rect.left,y:rect.top};};
      const corners=planeCorners.map(cornerPoint),bounds=plane.getBoundingClientRect(),pw=plane.offsetWidth||bounds.width,ph=plane.offsetHeight||bounds.height;
      const local=point=>packLocalPoint(corners,pw,ph,point)||{x:(point.x-bounds.left)*pw/Math.max(1,bounds.width),y:(point.y-bounds.top)*ph/Math.max(1,bounds.height)};
      const source=stackCorners.map(node=>local(cornerPoint(node)));
      const left=Math.min(...source.map(point=>point.x)),right=Math.max(...source.map(point=>point.x)),top=Math.min(...source.map(point=>point.y)),bottom=Math.max(...source.map(point=>point.y));
      const sourceWidth=Math.max(1,right-left),sourceHeight=Math.max(1,bottom-top),cx=(left+right)/2,cy=(top+bottom)/2;
      const destinations=flights.map(card=>({...layoutPoint(card,plane),width:Math.max(1,card.offsetWidth),height:Math.max(1,card.offsetHeight)}));
      destinations.forEach((slot,index)=>{
        const x=cx-slot.x-slot.width/2,y=cy-slot.y-slot.height/2;
        arcs[index]={y,height:slot.height,rise};
        gsap.set(flights[index],{x,y,xPercent:0,yPercent:0,z:0,scaleX:sourceWidth/slot.width,scaleY:sourceHeight/slot.height,rotation:(index-(flights.length-1)/2)*1.7,rotationY:28});
      });
    };
    const cardReflections=flights.map(card=>element(card,'pack-deal-reflection'));
    timeline=createPackTimeline({rig,tear:rig.querySelector('.pack-tear'),body,stack,inserts,flights,arcForCard:(i,gain)=>cardArcPercent(arcs[i].y,arcs[i].height,arcs[i].rise*gain),extract:Math.max(38,(pack.offsetHeight||360)*.23),handoff,onComplete:complete,screen,camera,cardReflections,headroom,dim,spot:[spot,pool,floor]});
  });
  if(scrub){
    let handedOff=false;
    return {finished,finish,cancel:reset,reset,seek(progress){
      // Capture the handoff at the mouth, even on a jump straight into the deal.
      const time=progress*timeline.duration();
      if(time>=PACK_RELEASE&&!handedOff){timeline.time(PACK_RELEASE,false);handedOff=true;}
      timeline.time(time,true);
    }};
  }
  const size=()=>[plane.offsetWidth,plane.offsetHeight,deck.offsetWidth,deck.offsetHeight].join(':'),initialSize=size();
  if(view.ResizeObserver){observer=new view.ResizeObserver(()=>{if(size()!==initialSize)finish();});observer.observe(plane);observer.observe(deck);}
  doc.addEventListener('visibilitychange',onVisibility);view.addEventListener?.('resize',finish);
  if(doc.hidden)finish();else timeline.play();
  return {finished,finish,cancel:reset,reset};
}

export function bindPackHover(trigger,enabled){
  const rig=trigger.querySelector('.pack-shell');let context,rotateX,rotateY,returning;
  function reset(){returning?.kill();returning=null;context?.revert();context=null;rotateX=rotateY=null;}
  trigger.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||!enabled())return;
    returning?.kill();returning=null;
    if(!context)context=gsap.context(()=>{rotateX=gsap.quickTo(rig,'rotationX',{duration:.32,ease:'power2.out'});rotateY=gsap.quickTo(rig,'rotationY',{duration:.32,ease:'power2.out'});});
    const rect=trigger.getBoundingClientRect();
    rotateX(45-(event.clientY-rect.top-rect.height/2)/rect.height*5);rotateY(-16+(event.clientX-rect.left-rect.width/2)/rect.width*8);
  });
  trigger.addEventListener('pointerleave',()=>{if(context)returning=gsap.to(rig,{rotationX:45,rotationY:-16,duration:.25,ease:'power2.out',overwrite:'auto',onComplete:reset});});trigger.addEventListener('blur',reset);
  return reset;
}
