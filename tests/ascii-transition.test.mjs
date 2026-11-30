import test from 'node:test';
import assert from 'node:assert/strict';
import {streamCharacter,transitionOpacity,createAsciiTransition} from '../dist/ascii-transition.js';

test('individual glyphs leave the click along curved paths and keep moving while navigation is covered',()=>{
  const origin={x:120,y:380},particle={dx:900,dy:-230,delay:.08,phase:.7};
  assert.equal(streamCharacter(particle,.04,origin),null);
  assert.deepEqual(streamCharacter(particle,.08,origin),{...origin,alpha:0});
  const a=streamCharacter(particle,.2,origin),b=streamCharacter(particle,.4,origin);
  assert(Math.hypot(b.x-origin.x,b.y-origin.y)>Math.hypot(a.x-origin.x,a.y-origin.y));
  assert(Math.abs((a.x-origin.x)*particle.dy-(a.y-origin.y)*particle.dx)>100,'the stream curves instead of expanding a stationary grid');
  assert.notDeepEqual(streamCharacter(particle,.8,origin),streamCharacter(particle,.95,origin));
  for(const time of [.74,.9,1])assert.equal(transitionOpacity(time),1);
  assert.equal(transitionOpacity(.045),0,'no full-screen background at launch');
  assert.equal(transitionOpacity(1.65),0);assert(streamCharacter(particle,1.65,origin).alpha<1e-9);
});

function withTransition(check,{motion=true,context=true}={}) {
  const keys=['devicePixelRatio','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','addEventListener','removeEventListener','performance'];
  const saved=Object.fromEntries(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  let now=1000,next=null,resize,marks=[],navigations=0;
  const states=[],listeners=new Map();
  const ctx={setTransform(){},clearRect(){marks=[];},fillRect(){},fillText(text,x,y){marks.push({text,x,y});}};
  const canvas={hidden:true,width:0,height:0,dataset:{},getContext:()=>context?ctx:null,
    getBoundingClientRect:()=>({left:14,top:12,width:canvas.hidden?0:160,height:canvas.hidden?0:120})};
  try{
    const globals={devicePixelRatio:1,ResizeObserver:class{constructor(fn){resize=fn;}observe(){}},performance:{now:()=>now},
      requestAnimationFrame:fn=>{next=fn;return 1;},cancelAnimationFrame:()=>{next=null;},
      addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)};
    for(const [key,value]of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true});
    const controller=createAsciiTransition(canvas,{canAnimate:()=>motion,onActive:value=>states.push(value)});
    const navigate=()=>{if(context&&motion)assert.equal(canvas.dataset.coverage,'1.000');navigations++;};
    check({canvas,controller,states,listeners,resize,navigate,get marks(){return marks;},get navigations(){return navigations;},get pending(){return !!next;},
      step(ms=16){now+=ms;const fn=next;next=null;fn?.(now);}});
  }finally{for(const [key,value]of Object.entries(saved))if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}
}

test('navigation waits for coverage, repeated clicks cannot replace it, and completion releases the screen',()=>withTransition(ui=>{
  ui.controller.play({x:54,y:72},ui.navigate);
  assert.equal(ui.canvas.hidden,false);assert.equal(ui.canvas.dataset.phase,'fill');
  assert.equal(ui.canvas.dataset.originX,'40.0');assert.equal(ui.canvas.dataset.originY,'60.0');
  assert(ui.marks.length>0&&ui.marks.length<100,'the immediate burst is anchored to the clicked cell');
  assert(ui.marks.every(mark=>Math.hypot(mark.x-40,mark.y-60)<35),'all first-frame glyphs physically start near the click');
  ui.controller.play({x:140,y:10},()=>assert.fail('a second click replaced the active destination'));
  for(let i=0;i<47;i++)ui.step();
  assert.equal(ui.navigations,0);assert.equal(ui.canvas.dataset.coverage,'1.000');
  ui.resize();assert.equal(ui.canvas.dataset.coverage,'1.000');
  for(let i=0;i<60;i++)ui.step();
  assert.equal(ui.navigations,1);assert.equal(ui.canvas.hidden,true);assert.equal(ui.controller.active,false);
  assert.equal(ui.pending,false);assert.equal(ui.listeners.size,0);assert.deepEqual(ui.states,[true,false]);
  ui.controller.play({x:100,y:80},ui.navigate);
  for(let i=0;i<107;i++)ui.step();
  assert.equal(ui.navigations,2,'the next visit can navigate again');
}));

test('reduced motion, paused animation and missing canvas navigate immediately without blocking input',()=>{
  for(const options of [{motion:false},{context:false}])withTransition(ui=>{
    ui.controller.play({x:54,y:72},ui.navigate);
    assert.equal(ui.navigations,1);assert.equal(ui.canvas.hidden,true);assert.equal(ui.controller.active,false);
    assert.equal(ui.pending,false);assert.equal(ui.listeners.size,0);assert.deepEqual(ui.states,[]);
  },options);
});
