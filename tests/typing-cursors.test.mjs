import test from 'node:test';
import assert from 'node:assert/strict';
import {rowTypingStart,typingCursor,createTypingCursors} from '../dist/typing-cursors.js';
import {transitionRows} from '../dist/character.js';

test('title cursors approach in straight lines from all four sides and follow the live typing edge',()=>{
  const target={x:340,y:210},starts=new Set(),durations=new Set();
  for(let row=0;row<74;row++){
    const delay=(row*17%11)*.006,end=rowTypingStart(row),first=typingCursor(row,delay,target,1280,720);
    starts.add(first.x<0?'left':first.x>1280?'right':first.y<0?'top':'bottom');durations.add(end);
    const near=typingCursor(row,end-.0001,target,1280,720);
    assert(Math.hypot(near.x-target.x,near.y-target.y)<.001);
    assert(end>=.82&&end<=1.08,'the origin remains visible during a roughly one-second flight');
    assert.deepEqual(typingCursor(row,end,target,1280,720),target);
    const next={x:target.x+40,y:target.y};
    assert.deepEqual(typingCursor(row,end+.2,next,1280,720),next,'the landed cursor follows the live typing edge');
    assert.notDeepEqual(typingCursor(row,delay,target,1280,720,1),first,'replay changes the incoming path');
    const halfway=typingCursor(row,(delay+end)/2,target,1280,720);
    assert(Math.abs((halfway.x-first.x)*(target.y-first.y)-(halfway.y-first.y)*(target.x-first.x))<1e-6,'each flight stays on the straight line to its row');
  }
  assert.equal(starts.size,4);assert(durations.size>10);
});

test('the flight renderer lands on the exact projected quadrilateral instead of a fixed upright block',()=>{
  const names=['devicePixelRatio','requestAnimationFrame'],saved=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  let callback,path=[],polygons=[];
  const ctx={setTransform(){},clearRect(){polygons=[];},beginPath(){path=[];},moveTo(x,y){path.push({x,y});},lineTo(x,y){path.push({x,y});},closePath(){},fill(){polygons.push(path);},fillRect(){assert.fail('projected cursors must retain their measured footprint');}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  try{
    Object.defineProperty(globalThis,'devicePixelRatio',{value:2,configurable:true});
    Object.defineProperty(globalThis,'requestAnimationFrame',{value:fn=>{callback=fn;return 1;},configurable:true});
    const control=createTypingCursors(canvas),corners=[{x:300,y:200},{x:302.1,y:199.8},{x:302.4,y:203.2},{x:300.3,y:203.4}];
    control.set('test',[{row:0,time:rowTypingStart(0),target:corners[0],corners}]);callback();
    assert.equal(polygons.length,1);assert.deepEqual(polygons[0],corners);assert.equal(canvas.dataset.following,'1');
    control.set('test',[{row:0,time:.4,target:corners[0],corners}]);callback();
    const head=polygons.at(-1);
    for(let i=1;i<4;i++)assert(Math.hypot(head[i].x-head[0].x-corners[i].x+corners[0].x,head[i].y-head[0].y-corners[i].y+corners[0].y)<1e-8);
    control.set('test',[]);callback();assert.equal(polygons.length,0);
  }finally{for(const [name,descriptor]of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
});

test('character rows start typing without waiting for a flying cursor',()=>{
 const before=Array(74).fill('        '),after=Array(74).fill('ABCDEFGH');
 assert(transitionRows(before,after,.25).some(row=>row.trim()));
 assert.deepEqual(transitionRows(before,after,.8),after);
});
