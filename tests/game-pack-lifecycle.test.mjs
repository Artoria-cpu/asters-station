import test from 'node:test';
import assert from 'node:assert/strict';
import {bindPackScrollOpen} from '../dist/game-pack.js';

function setup(){
  const doc=new EventTarget(),view=new EventTarget(),frames=new Map();let time=0,frame=0,opened=0,active=false,ready=true;
  let rect={left:400,top:150,right:680,bottom:550,width:280,height:400};
  doc.defaultView=view;doc.hidden=false;
  Object.assign(view,{innerWidth:1080,innerHeight:720,performance:{now:()=>time},getComputedStyle:()=>({visibility:'visible'}),requestAnimationFrame:callback=>{frames.set(++frame,callback);return frame;}});
  const rig={getBoundingClientRect:()=>rect},trigger={ownerDocument:doc,disabled:false,hidden:false,querySelector:()=>rig,getBoundingClientRect:()=>({left:0,top:0,right:1080,bottom:720,width:1080,height:720})};
  const controller=bindPackScrollOpen({trigger,canScrollOpen:()=>ready,isOpen:()=>active,open(){opened++;active=true;}});
  const flush=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(callback=>callback(time));};
  function emit(name,properties={}){const event=new Event(name,{cancelable:true});Object.assign(event,properties);doc.dispatchEvent(event);return event;}
  const wheel=(deltaY=60,properties={})=>emit('wheel',{deltaY,deltaX:0,deltaMode:0,...properties});
  const point=(x,y,id=1)=>({clientX:x,clientY:y,identifier:id});
  flush();
  return {doc,view,trigger,controller,flush,emit,wheel,point,get opened(){return opened;},get active(){return active;},set time(value){time=value;},set ready(value){ready=value;},set rect(value){rect=value;},close(){active=false;controller.reset();flush();}};
}

test('entering the viewport cannot open the pack until a fresh downward wheel gesture',()=>{
  const ui=setup();ui.rect={left:400,top:650,right:680,bottom:1050,width:280,height:400};ui.controller.update();ui.flush();
  assert(!ui.wheel().defaultPrevented);
  ui.time=30;ui.rect={left:400,top:150,right:680,bottom:550,width:280,height:400};ui.controller.update();ui.flush();
  for(const time of [100,200,300,400]){ui.time=time;assert(!ui.wheel().defaultPrevented);}
  assert.equal(ui.opened,0,'continuous arrival momentum is not an opening gesture');
  ui.time=700;const event=ui.wheel();assert(event.defaultPrevented);assert(event.cancelBubble);assert.equal(ui.opened,1);
  ui.time=1000;assert(!ui.wheel().defaultPrevented);assert.equal(ui.opened,1,'a live dialog cannot open a second time');
});

test('closing ignores residual wheel momentum and permits a later deliberate gesture',()=>{
  const ui=setup();ui.time=400;ui.wheel();assert.equal(ui.opened,1);
  ui.time=450;ui.close();
  for(const time of [500,600,700,800,900,1000,1100,1200,1300]){ui.time=time;assert(!ui.wheel().defaultPrevented);}
  assert.equal(ui.opened,1);
  ui.time=1600;assert(ui.wheel().defaultPrevented);assert.equal(ui.opened,2);
});

test('wheel intent respects direction, browser gestures and pixel/line delta modes',()=>{
  const ui=setup();ui.time=400;assert(!ui.wheel(60,{ctrlKey:true}).defaultPrevented);
  ui.time=700;assert(!ui.wheel(60,{metaKey:true}).defaultPrevented);
  ui.time=1000;assert(!ui.wheel(60,{shiftKey:true}).defaultPrevented);
  ui.time=1300;assert(!ui.wheel(-100).defaultPrevented);
  ui.time=1600;assert(!ui.wheel(40,{deltaX:90}).defaultPrevented);
  ui.time=1900;assert(!ui.wheel(15).defaultPrevented);
  ui.time=1940;assert(!ui.wheel(15).defaultPrevented);
  ui.time=1980;assert(ui.wheel(20).defaultPrevented);assert.equal(ui.opened,1);
  ui.time=2200;ui.close();ui.time=3000;assert(ui.wheel(3,{deltaMode:1}).defaultPrevented);assert.equal(ui.opened,2);
});

test('only a new page-down touch swipe opens a ready visible pack',()=>{
  const ui=setup();ui.time=100;ui.emit('touchstart',{touches:[ui.point(500,500)]});
  ui.time=450;assert(!ui.emit('touchmove',{touches:[ui.point(500,400)]}).defaultPrevented);assert.equal(ui.opened,0);
  ui.emit('touchend',{touches:[]});ui.emit('touchstart',{touches:[ui.point(500,500)]});
  assert(!ui.emit('touchmove',{touches:[ui.point(550,480)]}).defaultPrevented,'a horizontal swipe remains native');
  assert(!ui.emit('touchmove',{touches:[ui.point(550,350)]}).defaultPrevented);assert.equal(ui.opened,0);
  ui.emit('touchend',{touches:[]});ui.emit('touchstart',{touches:[ui.point(500,500)]});
  assert(!ui.emit('touchmove',{touches:[ui.point(500,530)]}).defaultPrevented,'scrolling upward does not open');
  ui.emit('touchend',{touches:[]});ui.emit('touchstart',{touches:[ui.point(500,500)]});
  assert(!ui.emit('touchmove',{touches:[ui.point(503,475)]}).defaultPrevented);
  assert(ui.emit('touchmove',{touches:[ui.point(504,450)]}).defaultPrevented);assert.equal(ui.opened,1);
  ui.time=500;ui.close();ui.emit('touchstart',{touches:[ui.point(500,500)]});ui.time=1400;
  assert(!ui.emit('touchmove',{touches:[ui.point(500,400)]}).defaultPrevented,'a gesture begun during close cooldown stays unarmed');
  ui.emit('touchend',{touches:[]});ui.emit('touchstart',{touches:[ui.point(500,500),ui.point(600,500,2)]});
  assert(!ui.emit('touchmove',{touches:[ui.point(500,400),ui.point(600,400,2)]}).defaultPrevented);assert.equal(ui.opened,1);
  ui.emit('touchend',{touches:[]});ui.emit('touchstart',{touches:[ui.point(500,500)]});
  assert(ui.emit('touchmove',{touches:[ui.point(500,450)]}).defaultPrevented);assert.equal(ui.opened,2);
});

test('assembly readiness, page pause and the actual tilted rig determine eligibility',()=>{
  const ui=setup();ui.time=400;ui.ready=false;assert(!ui.wheel().defaultPrevented);
  ui.time=800;ui.ready=true;ui.trigger.disabled=true;assert(!ui.wheel().defaultPrevented);
  ui.trigger.disabled=false;ui.controller.setPaused(true);ui.flush();ui.time=1200;assert(!ui.wheel().defaultPrevented);
  ui.controller.setPaused(false);ui.flush();ui.time=1400;assert(!ui.wheel().defaultPrevented,'resume gets a new visible dwell');
  ui.time=1800;ui.doc.hidden=true;ui.emit('visibilitychange');ui.flush();assert(!ui.wheel().defaultPrevented);
  ui.doc.hidden=false;ui.emit('visibilitychange');ui.flush();ui.time=2200;
  ui.rect={left:400,top:500,right:680,bottom:900,width:280,height:400};ui.controller.update();ui.flush();assert(!ui.wheel().defaultPrevented,'the full button rectangle cannot hide an offscreen rig');
  ui.time=2400;ui.rect={left:400,top:150,right:680,bottom:550,width:280,height:400};ui.controller.update();ui.flush();
  ui.time=2800;assert(ui.wheel().defaultPrevented);assert.equal(ui.opened,1);
});
