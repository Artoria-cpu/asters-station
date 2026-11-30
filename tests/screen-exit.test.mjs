import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeparture,initScreenExit,createWheelLimiter,WHEEL_SCREENS_PER_SECOND,SCREEN_PAGE_TRAVEL} from '../dist/screen-exit.js';

test('wheel speed depends on elapsed time rather than event frequency and discards excess input',()=>{
  const totals=[];
  for(const frequency of [10,60,1000]){
    const limit=createWheelLimiter();let total=0;
    for(let i=0;i<=frequency*2;i++)total+=limit(100000,i*1000/frequency,720);
    assert(Math.abs(total-WHEEL_SCREENS_PER_SECOND*2.1*720)<1e-7,'two seconds plus the bounded 0.1-second initial burst');
    assert.equal(limit(100000,2000,720),0,'another event at the same instant gets no new budget');
    assert(limit(1,2100,720)<=1,'discarded distance cannot replay as queued inertia');totals.push(total);
  }
  assert(Math.max(...totals)-Math.min(...totals)<1e-7,'high-frequency devices cannot exceed the same time budget');
});

test('wheel axes, reversals and switching from TV units to page units share the same budget',()=>{
  const limit=createWheelLimiter();
  assert.equal(limit(10000,0,250),30);
  assert(!limit(-10000,0,720),'reversing does not refill spent TV budget');
  assert(Math.abs(limit(-10000,50,720)+43.2)<1e-9);
  assert.equal(limit(10000,50,250),0);
  assert(Math.abs(limit(10000,10000,720)-86.4)<1e-9,'a long idle cannot bank more than a tenth-second burst');
});

test('small scrolls stay exactly where released and do not trigger a fall',()=>{
 let starts=0;const state=createDeparture({onStart(){starts++;}});
 state.input(38,0);const stopped=state.shift;
 for(let i=0;i<20;i++)state.advance();
 assert.equal(state.shift,stopped);assert.equal(state.phase,'nudge');assert.equal(starts,0);
 state.input(-38,2500);assert.equal(state.phase,'ready');assert.equal(state.shift,0);
});

test('the fall can finish while content is stopped, and more scrolling continues from that exact point',()=>{
 let complete=false,starts=0;const state=createDeparture({distance:900,onStart(){starts++;},canFinish:()=>complete});
 state.input(180,0);const stopped=state.shift;
 for(let i=0;i<20;i++)state.advance();
 assert.equal(state.shift,stopped);assert.equal(state.phase,'falling');
 complete=true;state.advance();assert.equal(state.phase,'sliding');assert.equal(state.shift,stopped);
 state.input(100,2000);assert(state.shift>stopped);state.input(-100,2100);assert.equal(state.shift,stopped);
 state.input(720,2500);assert.equal(state.phase,'clear');assert.equal(starts,1);
 assert.equal(state.input(80,2900),false);
});

test('continuous wheel input continues downward as soon as the content clears, even while the offscreen fall finishes',()=>{
 let complete=false,starts=0;const state=createDeparture({onStart(){starts++;},canFinish:()=>complete});
 state.input(4000,0);
 assert.equal(state.phase,'clear');assert.equal(state.input(70,1),false);
 for(let i=0;i<12;i++){assert.equal(state.input(70,i*100),false);state.advance();}
 assert.equal(starts,1);complete=true;state.advance();assert.equal(state.phase,'clear');assert.equal(state.input(20,1201),false);
 assert.equal(state.input(100,1600),false);
});

test('reversing to the beginning restores the character; navigation can bypass and reset the departure',()=>{
 let resets=0;const state=createDeparture({canFinish:()=>false,onReset(){resets++;}});
 state.input(200,0);state.input(-200,500);assert.equal(state.phase,'ready');assert.equal(state.shift,0);assert.equal(resets,1);
 state.skip();assert.equal(state.phase,'clear');state.reset();assert.equal(state.phase,'ready');assert.equal(resets,2);
});

test('the introduction is the last TV page and releases further input after the gesture boundary permits it',()=>{
  let starts=0,resets=0;
  const state=createDeparture({distance:900,secondPage:true,onStart(){starts++;},onReset(){resets++;}});
  state.input(4000);assert.equal(state.phase,'profile');assert.equal(state.shift,SCREEN_PAGE_TRAVEL);
  for(let i=0;i<30;i++)state.advance();assert.equal(state.shift,SCREEN_PAGE_TRAVEL,'stopping the wheel freezes the page');
  for(const delta of [1,60,300,4000]){
    assert.equal(state.input(delta),false,'the motion state releases input once the input layer permits it');
    assert.equal(state.phase,'profile');assert.equal(state.shift,SCREEN_PAGE_TRAVEL,'the introduction stays on the TV as it leaves');
  }
  state.input(-100);assert.equal(state.phase,'sliding');assert(state.shift<SCREEN_PAGE_TRAVEL);
  state.input(100);assert.equal(state.phase,'profile');assert(state.atEnd);
  state.input(-4000);assert.equal(state.shift,0);assert.equal(state.phase,'ready');
  assert.equal(starts,1);assert.equal(resets,1);
  state.skip();assert.equal(state.phase,'profile');assert.equal(state.shift,SCREEN_PAGE_TRAVEL);
});

test('early input is discarded even if the character settles in the middle of a gesture',t=>{
  const keys=['document','window','innerHeight','addEventListener','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  const events={};let ready=false,plays=0,navs=0,now=0;
  t.mock.method(performance,'now',()=>now);
  globalThis.innerHeight=720;globalThis.document={hidden:false};
  globalThis.window={scrollY:0,scrollTo({top}){this.scrollY=top;},scrollBy({top}){this.scrollY+=top;}};
  globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.requestAnimationFrame=()=>1;
  const departure=initScreenExit({secondPage:true,entryReady:()=>ready,beforeLeave(){plays++;return true;}});
  const input=extra=>({target:{closest:()=>null},deltaX:0,deltaY:300,deltaMode:0,preventDefault(){this.defaultPrevented=true;},...extra});
  const send=(name,extra)=>{const event=input(extra);events[name](event);return event;};
  assert(send('keydown',{key:'PageDown'}).defaultPrevented);
  ready=true;assert(send('keydown',{key:'PageDown',repeat:true}).defaultPrevented);
  ready=false;events.touchstart({touches:[{clientY:450}]});
  ready=true;assert(send('touchmove',{touches:[{clientY:220}]}).defaultPrevented);
  ready=false;assert(send('wheel').defaultPrevented);assert.equal(departure.prepare(()=>navs++),false);
  window.scrollY=1600;events.scroll();assert.equal(window.scrollY,0);
  ready=true;for(let i=0;i<24;i++){now+=80;assert(send('wheel').defaultPrevented);}
  assert.equal(plays,0);assert.equal(navs,0);assert.equal(departure.phase,'ready');
  now+=300;send('wheel');assert(plays>0);assert.notEqual(departure.phase,'ready');assert.equal(window.scrollY,0);
});
test('one wheel speed limit covers the two TV pages and vertical travel without queues or duplicate axes',t=>{
  const keys=['document','window','innerHeight','addEventListener','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  const events={},scrolls=[],shifts=[];let locked=false,enabled=true,updates=0;
  let now=0;t.mock.method(performance,'now',()=>now);
  globalThis.innerHeight=720;globalThis.document={hidden:false};
  globalThis.window={scrollY:0,scrollBy(options){scrolls.push(options);this.scrollY=Math.max(0,this.scrollY+options.top);}};
  globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.requestAnimationFrame=()=>1;
  const departure=initScreenExit({secondPage:true,enabled:()=>enabled,isLocked:()=>locked,onUpdate(shift){updates++;shifts.push(shift);}});
  const wheel=(x,y,extra={})=>{
    const event={deltaX:x,deltaY:y,deltaMode:0,defaultPrevented:false,target:{closest:()=>null},preventDefault(){this.defaultPrevented=true;},...extra};
    events.wheel(event);return event;
  };
  assert(wheel(2,0).defaultPrevented);assert.equal(departure.phase,'nudge');assert.equal(window.scrollY,0);
  for(let i=0;i<500;i++)assert(wheel(10000,0).defaultPrevented);
  assert.equal(departure.phase,'falling','a short first scroll starts the transition without skipping the TV page');
  assert(Math.abs(shifts.at(-1)-.12)<1e-9,'the initial burst still moves at most 12% of a visible screen');
  for(let i=0;i<20&&departure.phase!=='profile';i++){now+=100;wheel(0,10000);}
  assert.equal(departure.phase,'profile');assert.equal(window.scrollY,0);
  assert(now>=200&&now<=300,'the short TV transition completes after a few small wheel steps');
  assert(SCREEN_PAGE_TRAVEL<=WHEEL_SCREENS_PER_SECOND*(now/1000+.1)+1e-9,'shorter travel never bypasses the visible speed cap');
  now+=16;assert(wheel(0,90).defaultPrevented);assert.equal(window.scrollY,0,'the remaining tail from the original wheel stays at the TV');
  now+=250;assert(wheel(0,1).defaultPrevented);assert.equal(window.scrollY,1,'a new wheel gesture after the profile starts vertical travel');
  now+=100;assert(wheel(240,20).defaultPrevented);assert(Math.abs(window.scrollY-87.4)<1e-9);
  assert(Math.abs(scrolls.at(-1).top-86.4)<1e-9);assert.equal(scrolls.at(-1).behavior,'instant');
  const settled=updates;events.scroll();assert.equal(updates,settled,'vertical scrolling does not keep rewriting the final TV page');
  assert.equal(departure.phase,'profile');
  now+=100;assert(wheel(10,180).defaultPrevented);assert.equal(scrolls.length,3,'vertical/diagonal input is applied once');
  const beforeReverse=window.scrollY;assert(wheel(-80,0).defaultPrevented);assert.equal(window.scrollY,beforeReverse,'reversal cannot create another burst');
  now+=100;assert(wheel(-80,0).defaultPrevented);assert.equal(window.scrollY,beforeReverse-80);
  const stopped=window.scrollY;
  for(const extra of [{ctrlKey:true},{metaKey:true},{target:{closest:()=>({})}},{defaultPrevented:true}])wheel(100,0,extra);
  assert.equal(window.scrollY,stopped,'zoom, nested controls, and already handled gestures remain untouched');
  locked=true;assert(wheel(100,0).defaultPrevented);assert.equal(window.scrollY,stopped);locked=false;
  now+=100;wheel(2,0,{deltaMode:1});assert.equal(window.scrollY,stopped+32,'ordinary small line-mode input is unchanged');
  now+=100;wheel(1,0,{deltaMode:2});assert(Math.abs(window.scrollY-stopped-32-86.4)<1e-9,'page-mode input is normalized before limiting');
  window.scrollY=0;events.scroll();assert.equal(departure.phase,'profile','returning to the TV preserves its last page');
  now+=100;assert(wheel(0,-40).defaultPrevented);assert.equal(departure.phase,'sliding','scrolling up then returns toward the title');
  window.scrollY=0;departure.reset();enabled=false;now+=100;wheel(100,0);
  assert(Math.abs(window.scrollY-86.4)<1e-9,'paused/reduced animation still permits capped horizontal page scrolling');
  window.scrollY=0;departure.reset();enabled=true;
  events.keydown({key:'PageDown',target:{closest:()=>null},preventDefault(){}});
  assert.equal(departure.phase,'profile','keyboard navigation does not spend the wheel budget');
  departure.reset();events.touchstart({touches:[{clientY:500}]});
  now+=100;
  events.touchmove({touches:[{clientY:0}],target:{closest:()=>null},preventDefault(){this.defaultPrevented=true;}});
  assert.equal(departure.phase,'falling','a fast swipe obeys the same initial speed budget as a wheel');
  window.scrollY=1400;
  events.touchstart({touches:[{clientY:300}]});
  events.touchmove({touches:[{clientY:365}],cancelable:false,target:{closest:()=>null},
    preventDefault(){assert.fail('a native pan already in progress cannot be cancelled');}});
  assert.equal(window.scrollY,1400,'native and scripted scrolling never move the page for the same touch');
});

test('the statement pauses briefly, accepts reversal, and requires a separate forward gesture',t=>{
  const keys=['document','window','innerHeight','addEventListener','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  const events={};let now=0,shift=0;
  t.mock.method(performance,'now',()=>now);
  globalThis.innerHeight=720;globalThis.document={hidden:false};
  globalThis.window={scrollY:0,scrollBy({top}){this.scrollY+=top;}};
  globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.requestAnimationFrame=()=>1;
  const departure=initScreenExit({secondPage:true,onUpdate:value=>shift=value});
  const wheel=(delta,elapsed=100)=>{
    now+=elapsed;
    const event={deltaX:0,deltaY:delta,deltaMode:0,defaultPrevented:false,target:{closest:()=>null},preventDefault(){this.defaultPrevented=true;}};
    events.wheel(event);assert(event.defaultPrevented);return event;
  };
  for(let i=0;i<3;i++)wheel(10000);
  assert.equal(departure.phase,'profile');assert.equal(shift,SCREEN_PAGE_TRAVEL);assert.equal(window.scrollY,0);
  for(let i=0;i<6;i++){wheel(30,30);assert.equal(window.scrollY,0);}
  wheel(-5,30);assert.equal(departure.phase,'sliding');assert(shift<SCREEN_PAGE_TRAVEL,'reverse input works immediately');
  wheel(10000);assert.equal(departure.phase,'profile');assert.equal(window.scrollY,0);
  wheel(10000,16);assert.equal(window.scrollY,0,'the same burst stops at the boundary');
  wheel(25,240);assert.equal(window.scrollY,25,'a distinct short wheel stroke works on its first packet');
  window.scrollY=0;departure.reset();
  for(let i=0;i<3;i++)wheel(10000);
  for(let i=0;i<90;i++)wheel(100*Math.pow(.935,i),16);
  assert.equal(window.scrollY,0,'a single decaying momentum tail never moves the page');
  wheel(18,22);assert.equal(window.scrollY,0,'momentum that briefly accelerates is still the first stroke');
  wheel(18,260);assert.equal(window.scrollY,18);
  window.scrollY=0;departure.reset();
  for(let i=0;i<26;i++)wheel(i%2?44:46,42);
  assert.equal(window.scrollY,0,'a continuously turning wheel stays at the CRT edge until released');
  window.scrollY=0;departure.reset();
  for(let i=0;i<3;i++)wheel(10000);
  for(const delta of [30,12,4,1])wheel(delta,12);
  wheel(12,18);assert.equal(window.scrollY,0,'a noisy touchpad tail cannot unlock the edge');
  for(let i=0;i<12;i++){now+=65;events.wheel({target:{closest:()=>null},deltaY:3,deltaX:0,deltaMode:1,preventDefault(){this.defaultPrevented=true;}});}
  assert.equal(window.scrollY,0,'line-mode notches must also stop at the boundary');
  wheel(12,260);assert.equal(window.scrollY,12,'the first packet of the next stroke continues');
  window.scrollY=0;departure.skip();
  window.scrollBy=function({top}){this.scrollY+=Math.round(top);};
  for(let i=0;i<5;i++)wheel(.2,16);
  assert.equal(window.scrollY,1,'subpixel input is carried across scrollBy calls');
  window.scrollY=0;wheel(2,100);assert.equal(window.scrollY,2,'explicit navigation can bypass the held boundary');
});

test('the statement stops a held key or single swipe, while the next press or swipe continues',t=>{
  const keys=['document','window','innerHeight','addEventListener','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  const events={};globalThis.innerHeight=720;globalThis.document={hidden:false};globalThis.window={scrollY:0,scrollBy({top}){this.scrollY+=top;}};
  let now=0;t.mock.method(performance,'now',()=>now);
  globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.requestAnimationFrame=()=>1;
  const departure=initScreenExit({secondPage:true});
  const input=extra=>({target:{closest:()=>null},defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra});
  const key=(key,repeat=false)=>{const event=input({key,repeat});events.keydown(event);return event;};
  assert(key('PageDown').defaultPrevented);assert.equal(departure.phase,'profile');
  for(let i=0;i<12;i++)assert(key('PageDown',true).defaultPrevented,'holding the key cannot move past the statement');
  assert(key('ArrowUp',true).defaultPrevented);assert.equal(departure.phase,'sliding','reverse keyboard input is not held');
  assert(key('PageDown').defaultPrevented);assert.equal(departure.phase,'profile');
  assert(!key('PageDown').defaultPrevented,'a second deliberate key press exits immediately');
  now+=420;assert(!key('PageDown').defaultPrevented,'a subsequent press resumes native navigation');
  key('Home');assert.equal(departure.phase,'ready');
  const touch=y=>{now+=100;const event=input({touches:[{clientY:y}]});events.touchmove(event);return event;};
  events.touchstart({touches:[{clientY:600}]});
  for(const y of [450,280,100])assert(touch(y).defaultPrevented);assert.equal(departure.phase,'profile');
  assert(touch(50).defaultPrevented,'the rest of the same swipe stops at the boundary');
  assert(touch(70).defaultPrevented);assert.equal(departure.phase,'sliding','the same finger can reverse without lifting');
  assert(touch(0).defaultPrevented);assert.equal(departure.phase,'profile');
  assert(touch(-50).defaultPrevented);
  events.touchstart({touches:[{clientY:400}]});assert(touch(350).defaultPrevented);assert.equal(window.scrollY,50,'the first movement of a new swipe exits immediately');
  now+=130;assert(touch(300).defaultPrevented);assert.equal(window.scrollY,100,'the next movement continues at the usual speed');
});
