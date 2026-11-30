export const WHEEL_SCREENS_PER_SECOND=1.2;
export const SCREEN_PAGE_TRAVEL=.36;
// A wheel has no release event. Only a quiet interval separates strokes, including line-mode wheels.
const WHEEL_GESTURE_GAP_MS=220;

export function createWheelLimiter(speed=WHEEL_SCREENS_PER_SECOND,burstSeconds=.1){
  const capacity=speed*burstSeconds;let budget=capacity,last=null;
  return (delta,now,pixelsPerScreen)=>{
    budget=Math.min(capacity,budget+(last===null?0:Math.max(0,now-last)/1000*speed));last=now;
    const amount=Math.min(Math.abs(delta)/pixelsPerScreen,budget);budget-=amount;
    return Math.sign(delta)*amount*pixelsPerScreen;
  };
}

export function createDeparture({threshold=140,distance=900,secondPage=false,travel=secondPage?SCREEN_PAGE_TRAVEL:1.12,onStart=()=>{},onUpdate=()=>{},onReset=()=>{},canFinish=()=>true}={}){
  let phase='ready',amount=0,shift=0;
  const emit=()=>onUpdate(shift,phase);
  function reset(){const fallen=['falling','sliding','profile','clear'].includes(phase);phase='ready';amount=shift=0;if(fallen)onReset();emit();}
  return {
    get phase(){return phase;},get shift(){return shift;},get active(){return phase==='falling';},
    get atEnd(){return phase==='profile'||phase==='clear';},
    input(delta){
      if(phase==='clear'||phase==='profile'){
        if(delta>=0)return false;
        if(!secondPage){reset();return true;}
      }
      amount=Math.max(0,Math.min(distance,amount+delta));
      shift=amount/distance*travel;
      if(!amount){reset();return true;}
      if(phase==='ready'||phase==='nudge'){
        if(amount>=threshold){phase='falling';onStart();}
        else phase='nudge';
      }
      if(amount===distance)phase=secondPage?'profile':'clear';
      else if(phase==='profile'||phase==='clear')phase='sliding';
      emit();return true;
    },
    advance(){
      if(phase==='falling'&&canFinish()){phase='sliding';emit();}
    },
    reset,
    skip(){phase=secondPage?'profile':'clear';shift=travel;amount=distance;emit();}
  };
}

export function initScreenExit({enabled=()=>true,entryReady=()=>true,instantPages=()=>false,onPin=()=>{},beforeLeave=()=>true,isPaused=()=>false,isLocked=()=>false,pageScale=()=>1,limitPageStep=value=>value,burstSeconds=.1,...callbacks}){
  const distance=callbacks.distance??(callbacks.secondPage?Math.max(70,Math.min(120,innerHeight*.12)):Math.max(220,Math.min(380,innerHeight*.4)));
  const travel=callbacks.travel??(callbacks.secondPage?SCREEN_PAGE_TRAVEL:1.12);
  const threshold=callbacks.threshold??(callbacks.secondPage?distance*.2:140);
  const motion=createDeparture({distance,travel,threshold,...callbacks}),limitWheel=createWheelLimiter(WHEEL_SCREENS_PER_SECOND,burstSeconds);
  let request=0,leftHome=false,touchY=0,touchX=0,singleTouch=false,touchOwned=false,pageRemainder=0;
  let gesture=0,edgeGesture=-1,earlyGesture=-1,lastWheel=-Infinity,pinned=true;
  onPin(true);
  function pin(value){
    if(pinned!==value){pinned=value;onPin(value);}
  }
  function holdAtEdge(){edgeGesture=gesture;pageRemainder=0;pin(true);}
  function prepare(done){
    if(!entryReady()||!beforeLeave())return false;
    done?.();return true;
  }
  function tick(){
    request=0;
    if(!isPaused()&&!document.hidden)motion.advance();
    schedule();
  }
  function schedule(){if(motion.active&&!request)request=requestAnimationFrame(tick);}
  const interactive=target=>target?.closest?.('button,summary,input,textarea,select,[contenteditable="true"],[popover]:popover-open,dialog[open]');
  const localScroll=target=>target?.closest?.('input,textarea,select,[contenteditable="true"],[popover]:popover-open,dialog[open]');
  function consume(delta,event,wheel=false){
    if(window.scrollY>1||!delta||event.ctrlKey||event.metaKey||localScroll(event.target))return;
    if(!entryReady())earlyGesture=gesture;
    if(earlyGesture===gesture||isLocked()){event.preventDefault();return;}
    if(delta>0&&(motion.phase==='ready'||motion.phase==='nudge')&&!prepare()){event.preventDefault();return;}
    if(motion.phase!=='falling'&&!enabled()){pin(false);return;}
    if(motion.atEnd&&delta>0){
      if(edgeGesture===gesture)event.preventDefault();
      else pin(false);
      return;
    }
    pin(true);
    if(instantPages())delta=Math.sign(delta)*distance;
    else if(wheel){delta=limitWheel(delta,performance.now(),distance/travel);if(!delta){event.preventDefault();return;}}
    if(motion.input(delta,performance.now())){
      event.preventDefault();
      if(callbacks.secondPage&&motion.atEnd)holdAtEdge();
    }
    schedule();
  }
  function movePage(delta,event,continueSwipe=false){
    const scale=pageScale();
    // A swipe cancelled earlier cannot turn into a native pan halfway through.
    // Finish that finger's movement at 1:1; new gestures use the browser default.
    if(scale==null&&!continueSwipe){pageRemainder=0;return;}
    event.preventDefault();
    const amount=scale==null?delta:limitWheel(delta,performance.now(),innerHeight*scale);
    if(!amount)return;
    const before=window.scrollY,step=limitPageStep(amount+pageRemainder);
    if(step)window.scrollBy({top:step,behavior:'instant'});
    // Some scroll containers round each call to a whole pixel.
    const remainder=step-(window.scrollY-before);
    pageRemainder=Math.abs(remainder)<1?remainder:0;
  }
  addEventListener('wheel',event=>{
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||localScroll(event.target))return;
    if(isLocked()){event.preventDefault();return;}
    const horizontal=Math.abs(event.deltaX)>Math.abs(event.deltaY);
    const delta=(horizontal?event.deltaX:event.deltaY)*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    if(!delta)return;
    const now=event.timeStamp>0?event.timeStamp:performance.now();
    if(now-lastWheel>=WHEEL_GESTURE_GAP_MS)gesture++;
    lastWheel=now;
    consume(delta,event,true);
    if(!event.defaultPrevented)movePage(delta,event);
  },{passive:false});
  addEventListener('keydown',event=>{
    if(event.defaultPrevented||localScroll(event.target)||event.ctrlKey||event.metaKey||event.altKey)return;
    const down=event.key==='PageDown'||(event.key===' '&&!event.shiftKey&&!interactive(event.target));
    const step=down?innerHeight*.9:event.key==='ArrowDown'?40:0;
    if(step&&window.scrollY>1){
      const allowed=limitPageStep(step);
      if(allowed!==step){
        event.preventDefault();if(allowed)window.scrollBy({top:allowed,behavior:'instant'});return;
      }
    }
    if(interactive(event.target))return;
    if(event.key==='Home'&&window.scrollY<=1){edgeGesture=-1;pin(true);motion.reset();return;}
    const amount={End:distance,ArrowDown:40,PageDown:innerHeight*.55,' ':innerHeight*.55,ArrowUp:-40,PageUp:-innerHeight*.55}[event.key];
    if(amount){
      if(!event.repeat){gesture++;lastWheel=-Infinity;}
      consume(amount,event);
    }
  });
  addEventListener('touchstart',event=>{
    gesture++;lastWheel=-Infinity;touchOwned=false;singleTouch=event.touches.length===1;
    if(!entryReady())earlyGesture=gesture;
    touchY=event.touches[0]?.clientY||0;touchX=event.touches[0]?.clientX||0;
  },{passive:true});
  addEventListener('touchmove',event=>{
    if(!singleTouch||event.touches.length!==1)return;
    const finger=event.touches[0],x=finger.clientX??touchX,delta=touchY-finger.clientY,dx=x-touchX;
    touchX=x;touchY=finger.clientY;
    // Once the browser owns a native pan, it carries the finger across the sheet boundary.
    if(event.cancelable===false)return;
    if(!delta||Math.abs(dx)>Math.abs(delta)||event.defaultPrevented||localScroll(event.target))return;
    consume(delta,event,true);
    if(!event.defaultPrevented)movePage(delta,event,touchOwned);
    if(event.defaultPrevented)touchOwned=true;
  },{passive:false});
  addEventListener('scroll',()=>{
    if(window.scrollY>0){
      if(pinned){
        window.scrollTo({top:0,behavior:'instant'});
        return;
      }
      leftHome=true;if(!motion.atEnd)motion.skip();
    }else if(leftHome){
      leftHome=false;pin(true);
      if(motion.phase==='profile')holdAtEdge();else motion.reset();
    }
  },{passive:true});
  return {
    get phase(){return motion.phase;},prepare,
    reset(){leftHome=false;pageRemainder=0;edgeGesture=-1;pin(true);motion.reset();},
    skip(){pageRemainder=0;edgeGesture=-1;pin(false);motion.skip();}
  };
}
