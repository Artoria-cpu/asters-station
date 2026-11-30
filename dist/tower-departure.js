import {gsap} from './vendor/gsap/index.js';

// Wheel deltas are CSS pixels after line/page normalization. A quiet gap starts a new gesture.
export function createExitGesture(){
  let distance=0,last=-Infinity;
  return {
    reset(){distance=0;last=-Infinity;},
    push(delta,now,threshold){
      if(!delta)return 0;
      if(now-last>190||distance*delta<0)distance=0;
      last=now;distance+=delta;
      if(Math.abs(distance)<threshold)return 0;
      distance=0;return Math.sign(delta);
    }
  };
}

export function initTowerDeparture(root,button,reduced,getStop,getDestination,resumeLink,actions={},sceneChanged=()=>{}){
  const layout=root.querySelector('.tower-layout'),drawing=root.querySelector('.tower-drawing');
  const controls=Array.from(layout.querySelectorAll('.tower-readout,.tower-nav,.tower-side'));
  const pack=root.parentElement?.querySelector('#game-pack-stage'),heading=pack?.previousElementSibling;
  const gesture=createExitGesture();
  let phase='approach',direction=1,lastWheel=-Infinity,ignoreTail=false,arrivalTime=-Infinity,lastStrength=0,returnTail=false;
  let finger=null,timeline=null,crossed=false,modelWheel=false;
  const ready=()=>root.hasAttribute('data-ready');
  const aligned=()=>phase==='building'||phase==='browse'||phase==='leaving'||phase==='restoring'||phase==='pack';
  function setPhase(value){
    if(root.dataset.towerDeparture===value)return;
    phase=value;root.dataset.towerDeparture=value;
    const hidePack=!reduced.matches&&value!=='pack'&&value!=='passed';
    if(pack)pack.inert=hidePack;
    if(heading)heading.inert=hidePack;
    sceneChanged();
  }
  setPhase('approach');
  function browse(){
    setPhase('browse');gesture.reset();finger=null;modelWheel=false;
    arrivalTime=performance.now();ignoreTail=arrivalTime-lastWheel<190;
  }
  function restore(){
    timeline?.kill();timeline=null;layout.inert=false;root.tabIndex=0;
    gsap.set([drawing,...controls,button],{clearProps:'transform,opacity,visibility'});
    actions.spin?.(0);actions.reveal?.(0);setPhase('approach');gesture.reset();
  }
  root.addEventListener('tower-enter',()=>{
    if(reduced.matches||phase!=='approach')return;
    setPhase('building');window.scrollTo({top:getStop(),behavior:'instant'});
  });
  function enter(){
    if((phase!=='approach'&&phase!=='building')||reduced.matches||Math.abs(window.scrollY-getStop())>innerHeight*.55)return;
    browse();window.scrollTo({top:getStop(),behavior:'instant'});
  }
  function finish(){
    setPhase('passed');crossed=false;actions.reveal?.(null);
    if(resumeLink())return;
    if(direction<0||reduced.matches)window.scrollTo({top:getDestination(direction),behavior:'instant'});
  }
  function returned(){
    layout.inert=false;root.tabIndex=0;
    gsap.set([drawing,...controls,button],{clearProps:'transform,opacity,visibility'});
    actions.spin?.(0);actions.reveal?.(0);
    browse();returnTail=ignoreTail;resumeLink();
  }
  function syncDeparture(){
    if(!timeline)return;
    const t=timeline.time(),labels=timeline.labels;
    if(direction>0&&t>=labels.pack)setPhase('pack');
    else if(timeline.reversed()&&t<=labels.slide)setPhase('restoring');
    else setPhase('leaving');
  }
  function returnFromPack(){
    if(!timeline||direction<0||reduced.matches||actions.packOpening?.())return false;
    // The complete pack and the departed tower share this exact position on the paper.
    // Reuse the outward playhead, including its original slide distance and selected layer.
    window.scrollTo({top:getStop(),behavior:'instant'});
    actions.reveal?.(1);setPhase('pack');timeline.reverse();
    return true;
  }
  function leave(sign=1){
    if(!ready()||(!reduced.matches&&phase!=='browse')||phase==='passed')return;
    direction=sign;setPhase('leaving');gesture.reset();
    if(layout.contains(document.activeElement))root.focus({preventScroll:true});
    layout.inert=true;root.tabIndex=-1;
    timeline?.kill();timeline=null;
    if(reduced.matches){finish();return;}
    const spin={value:0},ink={value:0};
    timeline=gsap.timeline({paused:true,onUpdate:syncDeparture,onComplete:finish,onReverseComplete:returned})
      .to([...controls,button],{autoAlpha:0,y:-8,duration:.22,ease:'power2.in'})
      .addLabel('slide')
      .to(spin,{value:1,duration:.85,ease:'power2.inOut',onUpdate:()=>actions.spin?.(spin.value)},'slide')
      .to(drawing,{x:()=>-(drawing.getBoundingClientRect().right+innerWidth*.12),
        rotation:-9,duration:.85,transformOrigin:'50% 52%',ease:'power2.in'},'slide');
    if(sign>0)timeline.addLabel('pack')
      .to(ink,{value:1,duration:2.25,ease:'none',onUpdate:()=>actions.reveal?.(ink.value)});
    timeline.play();
  }
  function update(y){
    const stop=getStop();
    if(phase==='passed'){
      const distance=(y-stop)*direction;
      if(distance>8)crossed=true;
      if((direction<0&&!ready())||(crossed&&distance<=1)||distance<-1){
        if(direction>0&&!reduced.matches&&Math.abs(distance)<innerHeight*.48&&ready()){
          if(returnFromPack())return;
          if(actions.packOpening?.()){
            crossed=false;window.scrollTo({top:stop,behavior:'instant'});return;
          }
        }
        restore();
        if(ready()&&Math.abs(distance)<innerHeight*.48)enter();
      }
    }
    if(phase==='browse'&&!ready()){restore();return;}
    if(phase==='approach'&&ready()&&Math.abs(y-stop)<=1&&!reduced.matches)browse();
  }
  function surfaceAt(target,x,y){
    if(target?.closest?.('a,input,select,textarea,summary,dialog,[popover],button:not(.tower-hit)'))return false;
    const box=drawing.getBoundingClientRect();
    return x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
  }
  function route(delta,event,threshold,fromTouch=false){
    if(reduced.matches||event.ctrlKey||event.metaKey||event.defaultPrevented)return;
    if(phase==='passed'&&direction>0&&delta<0&&Math.abs(window.scrollY-getStop())<=1&&ready()){
      if(event.target?.closest?.('dialog[open],[popover]:popover-open,input,textarea,select,[contenteditable="true"]'))return;
      if(actions.packOpening?.()||returnFromPack())event.preventDefault();
      return;
    }
    if(phase==='leaving'||phase==='pack'||phase==='restoring'){
      event.preventDefault();
      if(Math.abs(delta)>=2&&timeline){
        if(delta*direction>=0)timeline.play();
        else if(timeline.time()>0)timeline.reverse();
        else{timeline.pause();returned();}
      }
      return;
    }
    if(phase!=='browse')return;
    if(event.target?.closest?.('dialog[open],[popover]:popover-open,input,textarea,select,button,a,[contenteditable="true"]')){
      gesture.reset();return;
    }
    event.preventDefault();
    if(fromTouch){
      if(Math.abs(delta)>=threshold)leave(Math.sign(delta));
    }else{
      const sign=gesture.push(delta,performance.now(),threshold);
      if(sign)leave(sign);
    }
  }
  // Decide once, before the page wheel handler. The space between moving slabs belongs to the column.
  window.addEventListener('wheel',event=>{
    if(event.ctrlKey||event.metaKey||event.defaultPrevented)return;
    const now=performance.now(),strength=Math.abs(event.deltaY),fresh=now-lastWheel>190;
    if(fresh||strength>lastStrength*1.4+2||(now-arrivalTime>350&&strength>=12&&strength>=lastStrength))ignoreTail=false;
    lastWheel=now;lastStrength=strength;
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    if(returnTail&&phase==='browse'){
      if(ignoreTail&&delta*direction<0){event.preventDefault();return;}
      returnTail=false;
    }
    if((phase==='browse'||(reduced.matches&&phase!=='passed'&&ready()))&&surfaceAt(event.target,event.clientX,event.clientY)){
      event.preventDefault();gesture.reset();
      if(Math.abs(event.deltaX)<=strength)actions.wheel?.(delta,fresh||!modelWheel);
      modelWheel=true;return;
    }
    modelWheel=false;
    if(ignoreTail&&phase==='browse'&&!event.target?.closest?.('button,input,dialog,[popover]')){event.preventDefault();return;}
    route(Math.abs(event.deltaX)>strength?0:delta,event,Math.min(220,Math.max(150,innerHeight*.22)));
  },{capture:true,passive:false});
  window.addEventListener('touchstart',event=>{
    gesture.reset();const t=event.touches[0];
    finger=event.touches.length===1?{x:t.clientX,y:t.clientY,lastY:t.clientY,model:phase==='browse'&&surfaceAt(event.target,t.clientX,t.clientY)}:null;
  },{capture:true,passive:true});
  window.addEventListener('touchmove',event=>{
    if(event.touches.length!==1){finger=null;return;}
    if(finger?.model){event.preventDefault();return;}
    const next=event.touches[0],delta=finger?finger.y-next.clientY:0;
    if(finger&&Math.abs(next.clientX-finger.x)>Math.abs(delta))return;
    const move=finger?finger.lastY-next.clientY:0;
    if(finger)finger.lastY=next.clientY;
    route(phase==='browse'?delta:move,event,Math.min(135,Math.max(82,innerHeight*.13)),true);
  },{capture:true,passive:false});
  window.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented)return;
    if(phase!=='browse'){
      if(event.target?.closest?.('input,textarea,select,dialog,[popover],[contenteditable="true"]'))return;
      if(['PageUp','ArrowUp','PageDown','ArrowDown',' '].includes(event.key))
        route(['PageUp','ArrowUp'].includes(event.key)||event.shiftKey?-80:80,event,1);
      return;
    }
    if(event.target?.closest?.('input,textarea,select,dialog,[popover],[contenteditable="true"]'))return;
    if(event.target?.closest?.('button,a')&&!['PageDown','PageUp'].includes(event.key))return;
    if(!['PageDown','PageUp','End','Home',' ','ArrowUp','ArrowDown'].includes(event.key))return;
    if(event.target===root&&[' ','Home','End','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')leave(['PageUp','Home'].includes(event.key)||event.shiftKey?-1:1);
  },{capture:true});
  reduced.addEventListener('change',()=>{
    if(!reduced.matches||!timeline||!aligned()||phase==='browse')return;
    if(timeline.reversed()){timeline.pause(0,true);restore();}
    else{timeline.pause(timeline.duration(),true);finish();}
  });
  button.addEventListener('click',()=>leave());
  return {enter,leave,update,aligned,reset:restore,holds:()=>phase!=='passed',
    navigate(top){
      if(!aligned())return false;
      if(phase==='browse')leave(top>=getStop()?1:-1);
      return true;
    }};
}
