import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createCharacter,clipBounds,fallPlaybackTime} from '../dist/character.js';
const fall=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-fall.json.gz',import.meta.url))));
const recover=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-recover.json.gz',import.meta.url))));

test('fall accelerates progressively and completes the flailing and collapse in under a second',()=>{
 const samples=[0,.25,.5,.75,1,1.25].map(fallPlaybackTime),steps=samples.slice(1).map((sample,i)=>sample-samples[i]);
 assert(steps.every((step,i)=>i===0||step>steps[i-1]));assert(fallPlaybackTime(.8)<fall.duration);assert(fallPlaybackTime(.9)>fall.duration);
 assert.equal(fall.source.file,'gemini_generated_video_4d760797.mp4');assert.equal(fall.source.start,1.5);
 assert.equal(fall.edit.leanDegrees,-34);assert.equal(fall.edit.leanDuration,2);assert.equal(fall.frames.length,163);assert(fall.frames.at(-1).every(row=>!row.trim()));
});

test('recovery retains the head-rubbing sequence, removes the ledge, and matches the standing height',async()=>{
 assert.equal(recover.source.file,'gemini_generated_video_cba41e82.mp4');assert.deepEqual(recover.source,{file:recover.source.file,start:1.1,end:8});
 assert.equal(recover.frames.length,207);assert.equal(recover.settings.speed,1.2);
 assert(recover.frames.every(frame=>frame.length===74&&frame.every(row=>row.length===220)));
 assert(recover.frames.every(frame=>frame.every(row=>row.replace(/ /g,'').length<170)),'no full-width floor line');
 const idle=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-actions.json.gz',import.meta.url)))).clips.idle;
 assert(Math.abs(recover.frames.at(-1).findIndex(row=>row.trim())-idle.frames[0].findIndex(row=>row.trim()))<=1);
 assert(recover.frames[120].some(row=>row.trim()),'the rubbing-head pose is retained');
});

test('fall anchor follows the visible character beyond the source clip width',()=>{
 assert.deepEqual(clipBounds({frames:[[' '.repeat(280)+'@@@']]}),{min:280,max:283});
});

test('recovery erases completely before relocating and typing at a new visible position',async()=>{
 const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
 const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 try{
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now=performance.now(),ink=[];globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){ink=[];},fillText(line){ink.push(line);},fillRect(){},setTransform(){}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  let relocations=0;
  const player=await createCharacter(canvas,{paused:true,onRelocate(){assert(ink.every(row=>!row.trim()),'the canvas is blank before changing its host');relocations++;}});player.fallLeft();
  assert.equal(canvas.dataset.action,'fall');assert.equal(canvas.dataset.transition,'false');assert(ink.some(row=>row.trim()));
  player.setPaused(false);now=performance.now();const step=()=>{now+=100;next(now);};
  const fallingOrigin=+canvas.dataset.origin,columns=canvas.dataset.columns;
  for(let i=0;i<9;i++)step();const elapsed=canvas.dataset.elapsed;
  assert.equal(player.exitComplete,true);assert.equal(canvas.dataset.recoveryPhase,'resting');assert(ink.every(row=>!row.trim()));
  player.setPaused(true);for(let i=0;i<30;i++)step();assert.equal(canvas.dataset.elapsed,elapsed);assert.equal(canvas.dataset.recoveryPhase,'resting');
  player.restoreHome();assert.equal(canvas.dataset.action,'fall','returning home preserves the recovery sequence');
  player.setPaused(false);for(let i=0;i<11;i++)step();assert.equal(canvas.dataset.recoveryPhase,'resting');
  for(let i=0;i<2;i++)step();assert.equal(canvas.dataset.action,'recover');assert.equal(canvas.dataset.transition,'false');assert.equal(canvas.dataset.columns,columns);
  assert(Math.abs(+canvas.dataset.origin+recover.edit.anchorColumn-fallingOrigin-recover.edit.landingColumn)<=1);
  assert.equal(player.exitComplete,true,'scroll can continue during recovery');
  const risingTime=canvas.dataset.elapsed;player.suspend(true);for(let i=0;i<20;i++)step();assert.equal(canvas.dataset.elapsed,risingTime);player.suspend(false);
  const risingOrigin=canvas.dataset.origin;
  for(let i=0;i<80&&canvas.dataset.recoveryPhase!=='relocating';i++)step();
  assert.equal(canvas.dataset.recoveryPhase,'relocating');assert.equal(relocations,0);
  player.setPaused(true);for(let i=0;i<20;i++)step();assert.equal(relocations,0);player.setPaused(false);
  assert.equal(player.relocate(),false,'a second request cannot restart the erasure');
  for(let i=0;i<20;i++)step();
  assert.equal(relocations,1);assert.equal(canvas.dataset.action,'idle');assert.equal(canvas.dataset.recoveryPhase,'recovered');assert.equal(canvas.dataset.transition,'false');
  assert(Math.abs(+canvas.dataset.origin-Number(risingOrigin))>30,'the new position is visibly different');
  const box=clipBounds({frames:[ink]});assert(box.min>=0&&box.max<=Number(columns));
  assert.equal(canvas.dataset.columns,columns);assert(ink.some(row=>row.trim()));assert.equal(player.exitComplete,true);
  player.fallLeft();assert.equal(player.exitComplete,false);assert.equal(canvas.dataset.recoveryPhase,'falling');
  player.replay();assert.equal(canvas.dataset.action,'intro');assert.equal(player.exitComplete,false);
 }finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('a paused character can be moved to the current page without playing an entrance animation',async()=>{
 const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
 const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 try{
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>{};
  let ink=[],relocations=0;const ctx={clearRect(){ink=[];},fillText(row){ink.push(row);},fillRect(){},setTransform(){}};
  const canvas={clientWidth:390,clientHeight:806,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{paused:true,onRelocate(){assert(ink.every(row=>!row.trim()));relocations++;}});
  assert.equal(player.relocate({animate:false}),true);assert.equal(relocations,1);assert.equal(canvas.dataset.action,'idle');assert.equal(canvas.dataset.transition,'false');
  assert(ink.some(row=>row.trim()));const box=clipBounds({frames:[ink]});assert(box.min>=0&&box.max<=Number(canvas.dataset.columns));
 }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
