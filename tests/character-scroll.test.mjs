import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCharacter,characterViewport} from '../dist/character.js';

async function withCharacter(t,options,check){
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now,ink=[];
  globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){ink=[];},fillRect(){},setTransform(){},save(){},restore(){},
    fillText(text,x,y){const cw=parseFloat(this.font.split(' ')[1])*.6;[...text].forEach((char,index)=>{if(char!==' ')ink.push({char,x:x+index*cw,y});});}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,options);now=performance.now();
  await check({player,canvas,get ink(){return ink;},step(){now+=50;next(now);}});
}

test('scroll moves the silhouette by half the supplied page travel on a fixed glyph grid, with matching hit bounds',async t=>{
  await withCharacter(t,{paused:true,getSafeLeft:()=>900},state=>{
    const {player,canvas}=state,original=[...state.ink],box=player.getInteractionBounds(),grid=player.getViewport();
    const travel=640,shift=Math.round(-travel*.5/grid.cw)*grid.cw;
    player.setScrollShift(-travel*.5);
    assert(Math.abs(+canvas.dataset.scrollShift+travel*.5)<=grid.cw/2);
    assert.equal(state.ink.length,original.length);
    state.ink.forEach((cell,i)=>{
      assert.equal(cell.char,original[i].char);assert.equal(cell.y,original[i].y);
      assert(Math.abs(cell.x-original[i].x-shift)<1e-8);
      assert(Math.abs(cell.x/grid.cw-Math.round(cell.x/grid.cw))<1e-8,'letters remain on screen cells');
    });
    assert(Math.abs(player.getInteractionBounds().x-box.x-shift)<1e-8);
    assert.deepEqual(player.getInteractionBounds(),{...box,x:box.x+shift});
    assert.deepEqual({...player.getOccupancyBounds(),busy:false},player.getInteractionBounds());
    assert.deepEqual(player.getViewport(),grid,'scroll never rebuilds or moves the grid');
    const revision=canvas.dataset.revision;
    player.setScrollShift(shift+grid.cw*.1);assert.equal(canvas.dataset.revision,revision,'subcell travel does not slide glyphs');
    player.setScrollShift(NaN);assert.equal(canvas.dataset.revision,revision);
    player.setScrollShift(-2000);assert.equal(state.ink.length,0);assert.equal(player.getInteractionBounds(),null);assert.equal(player.getOccupancyBounds(),null);
    player.setScrollShift(0);assert.deepEqual(state.ink,original);assert.deepEqual(player.getInteractionBounds(),box);

    player.setScrollShift(-320);player.setPaused(false);
    assert(player.beginDrag({x:650,y:120}));player.moveDrag({x:675,y:140});
    for(let i=0;i<10;i++)state.step();
    assert.equal(+canvas.dataset.grabX,675);assert.equal(+canvas.dataset.grabY,140);
    const {cw}=characterViewport(1280,720);
    assert(state.ink.length>0);assert(state.ink.every(cell=>Math.abs(cell.x/cw-Math.round(cell.x/cw))<1e-8),'drag still samples the fixed screen grid');
  });
});

test('present means the typed pose is visible; settled waits for the complete entry and idle transition',async t=>{
  let presented=0,settled=0,canPlay=false;
  await withCharacter(t,{canPlay:()=>canPlay,onPresent:()=>presented++,onSettled:()=>settled++},state=>{
    const {player,canvas}=state;
    for(let i=0;i<60;i++)state.step();
    assert.equal(presented,1);assert.equal(settled,0);assert.equal(canvas.dataset.action,'intro');
    const original=[...state.ink],grid=characterViewport(1280,720);
    player.setScrollShift(-grid.cw*20);
    assert(state.ink.length>0);assert.equal(state.ink.length,original.length);
    state.ink.forEach((cell,i)=>assert(Math.abs(cell.x-original[i].x+grid.cw*20)<1e-8,'close-up also uses normal-size screen cells'));
    canPlay=true;
    for(let i=0;i<180&&!settled;i++)state.step();
    assert.equal(settled,1);assert.equal(presented,1);assert.equal(canvas.dataset.action,'idle');assert.equal(canvas.dataset.transition,'false');
  });
});
