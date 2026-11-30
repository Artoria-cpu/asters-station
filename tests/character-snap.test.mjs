import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createCharacter,characterInkBounds} from '../dist/character.js';
import {characterTargetBounds} from '../dist/character-target.js';
import {screenLensPoint,setScreenLens} from '../dist/screen-lens.js';

test('the snap begins at the standing head height and retains its lower silhouette',async()=>{
  const load=async name=>JSON.parse(gunzipSync(await readFile(new URL(`../dist/character-${name}.json.gz`,import.meta.url))));
  const snap=await load('snap'),idle=(await load('actions')).clips.idle;
  const head=frame=>frame.findIndex(row=>row.trim());
  assert(Math.abs(head(snap.frames[0])-head(idle.frames[0]))<=1);
  assert.equal(snap.frames.length,28);assert.equal(snap.hitTime,5/30);
  for(const frame of snap.frames){
    assert.equal(frame.length,74);assert(frame.every(row=>row.length===220));
    assert(frame.slice(-3).some(row=>row.trim()),'calibration keeps the body down to the shared baseline');
  }
});

test('character target follows the visible silhouette through the lens and stays inside the glass',()=>{
  assert.equal(characterInkBounds(['    ','    '],{cw:4,ch:6,top:8}),null);
  assert.deepEqual(characterInkBounds(['    ',' @@ ','  @ '],{cw:4,ch:6,top:8}),{x:4,y:14,width:8,height:12});
  for(const strength of [0,.3,1])for(const [width,height]of [[1280,720],[390,844]]){
    setScreenLens({strength});
    const box={x:width*.55,y:height*.52,width:width*.35,height:height*.48};
    const target=characterTargetBounds(box,width,height);
    for(let x=box.x;x<=box.x+box.width;x+=3)for(let y=box.y;y<=box.y+box.height;y+=3){
      const point=screenLensPoint(x,y,width,height);
      assert(point.x>=target.x&&point.x<=target.x+target.width&&point.y>=target.y&&point.y<=target.y+target.height);
    }
    assert(target.x>=0&&target.y>=0&&target.x+target.width<=width&&target.y+target.height<=height);
    const plain=characterTargetBounds(box,width,height,true);
    assert.equal(plain.x,box.x-6);assert.equal(plain.y,box.y-6);
  }
  setScreenLens();
});

test('snap types rapidly without delaying the impact frame, fires once, and returns in place',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now=performance.now(),ink=[],events=[];
  globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){ink=[];},fillText(line){ink.push(line);},fillRect(){},setTransform(){}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{paused:true,canPlay:()=>false,onSnap(){events.push({frame:+canvas.dataset.frame,time:+canvas.dataset.elapsed});}});
  const step=(dt=1000/60)=>{now+=dt;next(now);};
  player.setPaused(false);
  const before=player.getInteractionBounds();assert(before);
  assert.equal(player.snap(),true);now=performance.now();
  assert.equal(canvas.dataset.action,'snap');assert.equal(canvas.dataset.frame,0);
  assert.equal(canvas.dataset.transition,'false');assert(ink.some(row=>row.trim()));
  assert.equal(canvas.dataset.quickTyping,'true');
  assert.equal(player.snap(),false,'busy clicks cannot queue another switch or restart the windup');
  for(let i=0;i<8;i++)step();assert.equal(events.length,0);
  assert.equal(canvas.dataset.quickTyping,'true','the slower typing remains visible beyond the old 0.1-second window');
  for(let i=0;i<3;i++)step();assert.equal(events.length,1);
  assert(events[0].frame>=5&&events[0].time>=.16&&events[0].time<=.19);
  for(let i=0;i<3;i++)step();
  assert.equal(canvas.dataset.quickTyping,'false','the transition completes within 0.23 seconds without delaying the snap');
  for(let i=0;i<47;i++)step();assert.equal(events.length,1);
  assert.equal(canvas.dataset.action,'idle');assert.equal(canvas.dataset.transition,'false');
  assert.equal(canvas.dataset.quickTyping,'true','returning from the snap uses the same visible typing');
  for(let i=0;i<13;i++)step();assert.equal(canvas.dataset.quickTyping,'false');
  const after=player.getInteractionBounds();
  assert(Math.abs(after.x+after.width/2-before.x-before.width/2)<20,'return retains the clicked body anchor');
  assert(player.snap());now=performance.now();step();player.setPaused(true);
  for(let i=0;i<20;i++)step();assert.equal(events.length,1);
  player.setPaused(false);now=performance.now();for(let i=0;i<12;i++)step();assert.equal(events.length,2);
  player.cancelSnap();assert.equal(canvas.dataset.action,'idle');
  assert(player.snap());now=performance.now();player.cancelSnap();for(let i=0;i<30;i++)step();
  assert.equal(events.length,2,'leaving before the snap cannot produce a delayed sound or video change');
});

test('exploration cues are released only after the entrance and standing pose have finished typing',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now=performance.now(),presented=0,settled=0;
  globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){},fillText(){},fillRect(){},setTransform(){}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{onPresent(){presented++;},onSettled(){
    settled++;assert.equal(canvas.dataset.action,'idle');assert.equal(canvas.dataset.transition,'false');assert.equal(canvas.dataset.quickTyping,'false');
  }});
  now=performance.now();const step=()=>{now+=1000/60;next(now);};
  for(let i=0;i<180;i++)step();assert.equal(presented,1);assert.equal(settled,0,'the first visible close-up is not the completed entrance');
  for(let i=0;i<900&&!settled;i++)step();assert.equal(settled,1);
  for(let i=0;i<120;i++)step();assert.equal(settled,1,'ordinary idle frames cannot restart cue typing');
  player.snap();now=performance.now();for(let i=0;i<80;i++)step();assert.equal(settled,1,'video switches do not retype the exploration cue');
});
