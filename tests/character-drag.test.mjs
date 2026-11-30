import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {ClipPuppet} from '../dist/cloth-puppet.js';
import {bindCharacterDrag} from '../dist/character-drag.js';
import {createCharacter} from '../dist/character.js';
import {screenContentPoint,screenLensPoint,setScreenLens} from '../dist/screen-lens.js';
const clip=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-drag.json.gz',import.meta.url))));

test('cloth tip follows the pointer exactly while the body swings both ways and settles',()=>{
  const puppet=new ClipPuppet(clip);puppet.reset(400,80,.8);puppet.grab();
  let max=0,min=0;
  for(let i=0;i<360;i++){
    const point={x:400+150*Math.sin(i/30),y:80+20*Math.sin(i/17)};
    puppet.move(point.x,point.y);
    assert.deepEqual(puppet.toWorld(clip.anchor.x,clip.anchor.y),point);
    puppet.advance(1/60);max=Math.max(max,puppet.angle);min=Math.min(min,puppet.angle);
    for(const local of [[90,130],[280,260],[350,470]]){
      const world=puppet.toWorld(...local),back=puppet.toLocal(world.x,world.y),box=puppet.bounds();
      assert(Math.abs(back.x-local[0])<1e-9&&Math.abs(back.y-local[1])<1e-9);
      assert(world.x>=box.left&&world.x<=box.right&&world.y>=box.top&&world.y<=box.bottom);
    }
  }
  assert(max>.12&&min<-.12,'movement produces a visible swing in both directions');
  for(let i=0;i<360;i++)puppet.advance(1/60);
  assert(Math.abs(puppet.angle)<.001&&Math.abs(puppet.angularVelocity)<.001);
  assert.equal(puppet.mode,'held');assert.equal(clip.held.frames,18);
});

test('pointer capture preserves clicks, captures drags, releases once, and suppresses the drag click',()=>{
  class Surface extends EventTarget{}
  const document=new Surface(),target=new Surface();target.ownerDocument=document;
  let captured=null;target.setPointerCapture=id=>{captured=id;};target.hasPointerCapture=id=>captured===id;target.releasePointerCapture=()=>{captured=null;};
  let begins=0,moves=[],ends=0,cancels=0,allowed=true;
  const drag=bindCharacterDrag(target,{point:e=>({x:e.clientX,y:e.clientY}),canStart:()=>allowed,begin(){begins++;return true;},move:p=>moves.push(p),end:()=>ends++,cancel:()=>cancels++});
  function emit(surface,type,properties={}){
    const event=new Event(type,{cancelable:true});Object.assign(event,{button:0,pointerId:7,clientX:100,clientY:150,detail:1,...properties});
    surface.dispatchEvent(event);return event;
  }
  emit(target,'pointerdown');emit(target,'pointermove',{clientX:103});emit(target,'pointerup');
  assert.equal(begins,0);assert.equal(emit(document,'click').defaultPrevented,false);
  emit(target,'pointerdown');emit(target,'pointermove',{clientX:130});emit(target,'pointermove',{clientX:400,clientY:75});
  assert(drag.active);assert.equal(captured,7);assert.deepEqual(moves.at(-1),{x:400,y:75});
  emit(target,'pointerup');emit(target,'lostpointercapture');assert.equal(ends,1);assert(!drag.active);assert.equal(captured,null);
  assert(emit(document,'click').defaultPrevented,'also consumes clicks retargeted after the character falls away');
  emit(target,'pointerdown');emit(target,'pointermove',{clientX:120});drag.cancel();emit(target,'pointerup');
  assert.equal(cancels,1);assert.equal(ends,1);
  emit(document,'pointerdown');assert(!emit(document,'click').defaultPrevented,'a new gesture is never swallowed');
  allowed=false;emit(target,'pointerdown');emit(target,'pointermove',{clientX:140});assert.equal(begins,2);
});

test('main CRT character enters drag, tracks the optical hotspot, falls out and returns without a snap',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{setScreenLens();for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  t.mock.method(Math,'random',()=>.4);
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now=performance.now(),snaps=0,draws=0,canPlay=false;
  globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){},fillText(){draws++;},fillRect(){},setTransform(){},save(){},restore(){},translate(){},rotate(){}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{paused:true,canPlay:()=>canPlay,onSnap:()=>snaps++});
  player.setPaused(false);
  const step=()=>{now+=1000/60;next(now);};
  assert(player.beginDrag({x:900,y:180}));now=performance.now();assert.equal(canvas.dataset.action,'drag');assert(!player.snap());
  for(const strength of [0,.3,1]){
    setScreenLens({strength});
    const rect={left:50,top:30,width:1280,height:720};
    const cursor={x:800,y:210},point=screenContentPoint(cursor.x,cursor.y,rect,1280,720,rect);
    player.moveDrag(point);step();
    const visible=screenLensPoint(+canvas.dataset.grabX,+canvas.dataset.grabY,1280,720);
    assert(Math.abs(visible.x+rect.left-cursor.x)<.01&&Math.abs(visible.y+rect.top-cursor.y)<.01);
  }
  for(let i=0;i<200;i++)step();assert.equal(canvas.dataset.action,'drag');assert(draws>100);
  player.moveDrag({x:1280,y:0});step();
  const b=player.getOccupancyBounds();assert(b.x>=0&&b.y>=0&&b.x+b.width<=1280&&b.y+b.height<=720);
  player.releaseDrag();assert.equal(canvas.dataset.action,'release');assert.equal(player.getInteractionBounds(),null);
  canPlay=true;
  for(let i=0;i<900&&(canvas.dataset.action!=='idle'||canvas.dataset.transition==='true');i++)step();
  assert.equal(canvas.dataset.action,'idle');assert(player.getInteractionBounds());assert.equal(snaps,0);
  assert(player.beginDrag({x:700,y:100}));canPlay=true;player.climbAway();assert.notEqual(canvas.dataset.action,'drag');
  for(let i=0;i<360;i++)step();assert.equal(canvas.dataset.climbPhase,'hidden');
});

test('completed drag falls randomly recover, emerge or peek after the blank pause; cancellation returns to idle',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  let random=.05; t.mock.method(Math,'random',()=>random);
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now,snaps=0;globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){},fillText(){},fillRect(){},setTransform(){},save(){},restore(){}};
  const step=()=>{now+=50;next(now);};
  for(const [value,expected]of [[.05,'recover'],[.35,'emerge'],[.65,'intro']]){
    random=value;
    const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
    const player=await createCharacter(canvas,{paused:true,onSnap:()=>snaps++});
    player.setPaused(false);assert(player.beginDrag({x:900,y:100}));
    player.releaseDrag();now=performance.now();let blank=0;
    for(let i=0;i<120&&canvas.dataset.action==='release';i++){
      step();if(canvas.dataset.action==='release'&&!player.getOccupancyBounds())blank+=.05;
    }
    assert.equal(canvas.dataset.action,expected);
    assert(blank>=.6&&blank<=.8,'hold the existing 0.65-second blank before returning');
    assert.equal(canvas.dataset.transition,'true','type the existing return pose into the empty screen');
    for(let i=0;i<250&&(canvas.dataset.action!=='idle'||canvas.dataset.transition==='true');i++)step();
    assert.equal(canvas.dataset.action,'idle');assert(player.getInteractionBounds());assert.equal(snaps,0);
    for(const stage of ['held','falling','gone']){
      assert(player.beginDrag({x:850,y:100}));now=performance.now();
      if(stage!=='held')player.releaseDrag();
      if(stage==='gone')for(let i=0;i<120&&player.getOccupancyBounds();i++)step();
      player.cancelDrag();assert.equal(canvas.dataset.action,'idle','interrupted '+stage+' drag must not select a return');
      for(let i=0;i<30;i++)step();
      assert.equal(canvas.dataset.action,'idle');assert(player.getInteractionBounds());
    }
  }
});

test('fourth return sends an ASCII cursor outside, pulls the puppet in, drops it and recovers once',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  t.mock.method(Math,'random',()=>.99);
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now,snaps=0,text=[];globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){text=[];},fillText(char,x,y){text.push({char,x,y,colour:this.fillStyle});},fillRect(){},setTransform(){},save(){},restore(){},
    measureText(){return {actualBoundingBoxLeft:1,actualBoundingBoxAscent:6};}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{paused:true,onSnap:()=>snaps++});player.setPaused(false);
  const step=()=>{now+=50;next(now);};
  function until(check,limit=250){for(let i=0;i<limit&&!check();i++)step();assert(check(),'animation reaches expected stage');}
  function start(){
    assert(player.beginDrag({x:900,y:100}));player.releaseDrag();now=performance.now();
    until(()=>player.scriptedEntrance,120);assert.equal(canvas.dataset.action,'cursor-drag');
  }
  start();assert.equal(canvas.dataset.entrancePhase,'exit');assert.equal(player.getOccupancyBounds(),null);
  assert(+canvas.dataset.entranceCursorX<canvas.clientWidth);
  until(()=>canvas.dataset.entrancePhase==='grab');
  assert(+canvas.dataset.entranceCursorX>canvas.clientWidth,'cursor exits the right edge to pick up the offscreen character');
  assert.equal(player.getOccupancyBounds(),null);
  until(()=>canvas.dataset.entrancePhase==='pull'&&player.getOccupancyBounds());
  assert.equal(canvas.dataset.entranceCursorX,canvas.dataset.grabX);assert.equal(canvas.dataset.entranceCursorY,canvas.dataset.grabY);
  const tip=text.find(cell=>cell.colour==='#b9fc9d');
  assert.equal(tip.x-1,+canvas.dataset.grabX);assert.equal(tip.y-6,+canvas.dataset.grabY,'visible arrow tip meets the cloth anchor');
  assert.equal(player.getInteractionBounds(),null);assert(!player.snap());assert(!player.beginDrag({x:500,y:200}));
  const anchor=canvas.dataset.grabX;player.moveDrag({x:0,y:0});player.releaseDrag();assert.equal(canvas.dataset.grabX,anchor);
  for(const toggle of [value=>player.setPaused(value),value=>player.suspend(value),value=>{document.hidden=value;}]){
    toggle(true);const before={...canvas.dataset};for(let i=0;i<10;i++)step();assert.deepEqual(canvas.dataset,before,'pause, suspension and hidden state freeze the whole entrance');toggle(false);
    step();
  }
  until(()=>canvas.dataset.entrancePhase==='drop');const releaseY=+canvas.dataset.grabY;step();assert(+canvas.dataset.grabY>releaseY);
  until(()=>!player.scriptedEntrance);
  assert.equal(canvas.dataset.action,'recover','scripted drop recovers without rerolling even when random always chooses the fourth entrance');
  until(()=>canvas.dataset.action==='idle'&&canvas.dataset.transition==='false');assert(player.getInteractionBounds());assert.equal(snaps,0);
  for(const phase of ['exit','pull','drop']){
    start();until(()=>canvas.dataset.entrancePhase===phase);
    if(phase==='drop')player.climbAway();else player.cancelDrag();
    assert(!player.scriptedEntrance);assert.equal(canvas.dataset.entrancePhase,'none');
    if(phase==='drop'){until(()=>canvas.dataset.climbPhase==='hidden');assert.equal(player.getInteractionBounds(),null);}
    else {until(()=>canvas.dataset.action==='idle'&&canvas.dataset.transition==='false');assert(player.getInteractionBounds());}
  }
});
