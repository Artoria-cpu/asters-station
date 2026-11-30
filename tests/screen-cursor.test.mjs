import test from 'node:test';
import assert from 'node:assert/strict';
import {cursorParticles,advanceCursorParticles,createScreenCursor,typeCursorGlyphs} from '../dist/screen-cursor.js';

test('new cursor characters type in while old characters stay fixed and backspace without extending their lifetime',()=>{
  const at=(cells,time)=>[...cells.values()].filter(cell=>cell.born<=time&&cell.erase>time);
  const first=typeCursorGlyphs(new Map(),{x:100,y:100},1);
  assert.equal(at(first,1).length,1);
  assert(at(first,1.05).length>1&&at(first,1.05).length<first.size);
  assert.equal(at(first,1.2).length,first.size);
  const moved=typeCursorGlyphs(first,{x:200,y:200},1.2);
  const old=at(moved,1.2).filter(cell=>cell.x<200);
  assert.equal(old.length,first.size);
  assert(old.every(cell=>first.has(`${cell.x}:${cell.y}`)));
  assert(old[0].erase>old.at(-1).erase,'backspace starts at the last typed character');
  const again=typeCursorGlyphs(moved,{x:300,y:300},1.21);
  assert.equal(again.get('100:100').erase,moved.get('100:100').erase);
  assert(!again.has('212:228'),'unwritten characters at an abandoned position never appear');
  assert(at(again,1.5).every(cell=>cell.x>=300));
  let fast=first;
  for(let i=0;i<100;i++)fast=typeCursorGlyphs(fast,{x:i*40,y:100},1.2+i*.002);
  assert(fast.size<=160);
  const reduced=typeCursorGlyphs(fast,{x:400,y:400},2,false);
  assert.equal(at(reduced,2).length,first.size);
  assert([...reduced.values()].every(cell=>cell.x>=400&&cell.erase===Infinity));
});

test('the immediate arrow tip keeps the exact pointer hotspot instead of snapping to a glyph grid',()=>{
  for(const point of [{x:101.25,y:99.75},{x:523.1,y:218.6}]){
    const cells=typeCursorGlyphs(new Map(),point,1);
    const tip=[...cells.values()].find(cell=>cell.order===0);
    assert.equal(tip.x,point.x);assert.equal(tip.y,point.y);assert.equal(tip.born,1);
  }
});

test('only fast movement emits a bounded trail; particles drift and expire completely',()=>{
  const a={x:100,y:100},b={x:500,y:150};
  assert.deepEqual(cursorParticles(null,b,.016),[]);
  assert.deepEqual(cursorParticles(a,b,.2),[],'no burst when re-entering after a gap');
  assert.deepEqual(cursorParticles(a,{x:104,y:100},.016),[],'slow aiming stays clear');
  let particles=cursorParticles(a,b,.016,17);
  assert(particles.length>0&&particles.length<=60);
  assert(particles.every(p=>p.x>=a.x&&p.x<=b.x&&p.age===0));
  const next=advanceCursorParticles(particles,.05);
  assert(next.some((p,i)=>p.x!==particles[i].x||p.y!==particles[i].y));
  for(let i=0;i<20;i++)particles=advanceCursorParticles(particles,.05);
  assert.deepEqual(particles,[]);
});

test('cursor follows viewport coordinates across scaled glass, restores native input on exit, and stops after the trail settles',()=>{
  const keys=['document','window','devicePixelRatio','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','performance'];
  const saved=Object.fromEntries(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const events=new Map(),frames=new Map(),classes=new Set(),calls=[];
  let now=1000,id=0,motion=true;
  const ctx={clearRect(){calls.length=0;},setTransform(){},save(){},restore(){},beginPath(){},rect(){},clip(){},measureText:()=>({actualBoundingBoxLeft:-.5,actualBoundingBoxAscent:5.5}),fillText(text,x,y){calls.push({text,x:x+.5,y:y-5.5});}};
  const canvas={clientWidth:1000,clientHeight:700,dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:20,top:30,right:1020,bottom:730,width:1000,height:700})};
  try{
    for(const [key,value]of Object.entries({
      document:{hidden:false,body:{classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}},addEventListener:(n,fn)=>events.set(n,fn)},
      window:{addEventListener:(n,fn)=>events.set(n,fn)},devicePixelRatio:1,
      ResizeObserver:class{observe(){}},performance:{now:()=>now},
      requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)
    }))Object.defineProperty(globalThis,key,{value,configurable:true});
    let screen=canvas.getBoundingClientRect();
    const pointer=createScreenCursor(canvas,{getScreenViewport:()=>screen,canAnimate:()=>motion});
    const move=(x,y,ms=16)=>{now+=ms;events.get('pointermove')({clientX:x,clientY:y,pointerType:'mouse',target:{closest:()=>null}});};
    const step=()=>{now+=16;const next=[...frames.values()];frames.clear();next.forEach(fn=>fn(now));};
    pointer.setActive(true);move(120,130);
    assert(calls.some(call=>call.text==='@'&&call.x===100&&call.y===100));
    assert(classes.has('screen-pointer-active'));assert.equal(frames.size,1);
    assert.equal(canvas.dataset.typing,'true');
    for(let i=0;i<10;i++)step();
    assert.equal(canvas.dataset.typing,'false');assert.equal(frames.size,0);
    for(let i=0;i<50;i++)move(120+(i%2)*600,130+i);
    assert(+canvas.dataset.particles<=160);assert(frames.size<=1);
    for(let i=0;i<60;i++)step();
    assert.equal(canvas.dataset.particles,'0');assert.equal(frames.size,0);
    motion=false;move(500,400);assert.equal(canvas.dataset.particles,'0');assert.equal(frames.size,0);
    screen={left:200,top:160,right:900,bottom:650,width:700,height:490};
    move(523.25,418.75);
    assert(calls.some(call=>call.text==='@'&&call.x===503.25&&call.y===388.75),'scaled glass must not rescale or distort the visible pointer');
    events.get('scroll')();assert.equal(canvas.dataset.visible,'false');assert(!classes.has('screen-pointer-active'));
    move(120,130);assert.equal(canvas.dataset.visible,'false','inside the viewport but outside the glass uses the native pointer');
    move(1040,400);assert.equal(canvas.dataset.visible,'false');assert(!classes.has('screen-pointer-active'));
    move(500,400);pointer.setActive(false);assert.equal(frames.size,0);assert(!classes.has('screen-pointer-active'));
  }finally{
    for(const [key,descriptor]of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
});
