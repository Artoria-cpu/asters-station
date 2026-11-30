import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAchievement} from '../dist/achievement.js';
import {createCharacter} from '../dist/character.js';

async function withToast(check,{webAudio=false}={}){
 const keys=['document','addEventListener','removeEventListener','setTimeout','AudioContext','fetch'];
 const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]])),listeners=new Map(),timers=[],classes=new Set();
 const toast={hidden:true,dataset:{},classList:{add:value=>classes.add(value),remove:value=>classes.delete(value),replace(a,b){classes.delete(a);classes.add(b);}}};
 let calls=0,blocked=false,starts=0,resumes=0,audioAllowed=false;
 const audio={volume:1,async play(){calls++;if(blocked)throw Object.assign(new Error('Sound unavailable'),{name:blocked===true?'NotAllowedError':blocked});},pause(){},addEventListener(){}};
 try{
  globalThis.document={hidden:false};globalThis.addEventListener=(key,fn)=>listeners.set(key,fn);globalThis.removeEventListener=key=>listeners.delete(key);
  globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length;};
  globalThis.AudioContext=webAudio?class{state='suspended';destination={};async resume(){resumes++;if(!audioAllowed)return new Promise(()=>{});this.state='running';}async decodeAudioData(){return {};}
   createBufferSource(){return {connect(){},start(){starts++;}};}createGain(){return {gain:{value:0},connect(){}};}close(){this.state='closed';}}:undefined;
  globalThis.fetch=async()=>new Response(new Uint8Array([0]));
  const control=createAchievement(toast,audio);
  await check({control,toast,timers,listeners,allowAudio(){audioAllowed=true;},get calls(){return calls;},get starts(){return starts;},get resumes(){return resumes;},block(value){blocked=value;}});
 }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
}

test('discovery toast and sound appear once per page and dismiss without leaving gesture listeners',()=>withToast(async ui=>{
 assert.equal(ui.control.unlock(),true);await Promise.resolve();
 assert.equal(ui.toast.hidden,false);assert.equal(ui.toast.dataset.state,'visible');assert.equal(ui.calls,1);assert.equal(ui.toast.dataset.sound,'playing');
 assert.equal(ui.control.unlock(),false);assert.equal(ui.calls,1);
 ui.timers.shift().fn();assert.equal(ui.toast.dataset.state,'leaving');assert.equal(ui.listeners.size,0);
 ui.timers.shift().fn();assert.equal(ui.toast.hidden,true);assert.equal(ui.control.unlock(),false);
}));

test('blocked media holds the popup too, then starts the popup and sound together on a real gesture',()=>withToast(async ui=>{
 ui.block(true);ui.control.unlock();await Promise.resolve();
 assert.equal(ui.toast.dataset.sound,'pending');assert.equal(ui.calls,1);
 const gesture=ui.listeners.get('pointerdown');gesture({isTrusted:false});assert.equal(ui.calls,1);
 assert.equal(ui.timers.length,0,'the popup cannot expire before its sound starts');assert.equal(ui.toast.dataset.state,'waiting-for-audio');
 assert.equal(ui.toast.hidden,true);assert.equal(ui.toast.dataset.sound,'pending');assert(ui.listeners.has('pointerdown'));
 ui.block(false);gesture({isTrusted:true});await Promise.resolve();assert.equal(ui.calls,2);
 assert.equal(ui.toast.dataset.sound,'playing');assert.equal(ui.listeners.size,0);
 assert.equal(ui.toast.hidden,false);assert.equal(ui.toast.dataset.state,'visible');
 const dismissal=ui.timers.shift();assert.equal(dismissal.ms,5500);dismissal.fn();ui.timers.shift().fn();
 gesture({isTrusted:true});await Promise.resolve();assert.equal(ui.calls,2);assert.equal(ui.control.unlock(),false);
}));

test('an early gesture prepares Web Audio silently, then explicit activation plays the decoded sound once',()=>withToast(async ui=>{
 ui.allowAudio();
 ui.listeners.get('pointerdown')({isTrusted:true});
 for(let i=0;i<15;i++)await Promise.resolve();
 assert.equal(ui.resumes,1);assert.equal(ui.starts,0);
 ui.control.unlock();for(let i=0;i<15;i++)await Promise.resolve();
 assert.equal(ui.starts,1);assert.equal(ui.calls,0);assert.equal(ui.toast.dataset.sound,'playing');assert.equal(ui.listeners.size,0);
 assert.equal(ui.control.unlock(),false);assert.equal(ui.starts,1);
},{webAudio:true}));

test('a missing or unsupported sound still reveals the achievement without queuing late playback',()=>withToast(async ui=>{
 ui.block('NotSupportedError');ui.control.unlock();await Promise.resolve();
 assert.equal(ui.toast.hidden,false);assert.equal(ui.toast.dataset.state,'visible');assert.equal(ui.toast.dataset.sound,'unavailable');
 assert.equal(ui.listeners.size,0);assert.equal(ui.calls,1);assert.equal(ui.control.unlock(),false);
}));

test('Edge-style suspended Web Audio holds both outputs until a gesture, then shows and plays once',()=>withToast(async ui=>{
 for(let i=0;i<15;i++)await Promise.resolve();
 ui.control.unlock();assert.equal(ui.starts,0);assert.equal(ui.toast.dataset.sound,'pending');
 assert.equal(ui.toast.hidden,true);assert.equal(ui.timers.length,0);assert.equal(ui.toast.dataset.state,'waiting-for-audio');
 ui.allowAudio();
 const gesture=ui.listeners.get('keydown');gesture({isTrusted:true});
 for(let i=0;i<15;i++)await Promise.resolve();
 assert.equal(ui.resumes,2);assert.equal(ui.starts,1);assert.equal(ui.toast.dataset.sound,'playing');
 assert.equal(ui.toast.hidden,false);assert.equal(ui.toast.dataset.state,'visible');assert.equal(ui.timers.length,1);
 gesture({isTrusted:true});assert.equal(ui.starts,1);assert.equal(ui.listeners.size,0);
},{webAudio:true}));

test('the intro lifecycle starts after typing and the title gate, and never repeats on replay',async()=>{
 const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
 const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 try{
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now=performance.now(),canPlay=false,starts=0,presentations=0;globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){},fillText(){},fillRect(){},setTransform(){}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas,{canPlay:()=>canPlay,onPresent:()=>presentations++,onIntroStart:()=>starts++});
  now=performance.now();const step=()=>{now+=100;next(now);};
  for(let i=0;i<40;i++)step();assert.equal(presentations,1);assert.equal(starts,0);assert.equal(canvas.dataset.elapsed,'0.00');
  canPlay=true;step();assert.equal(starts,1);step();assert(+canvas.dataset.elapsed>0);
  player.fallLeft();player.restoreHome();assert.equal(canvas.dataset.action,'fall','returning home keeps the fall and recovery instead of forcing the large face');
  for(let i=0;i<90;i++)step();assert.equal(canvas.dataset.action,'idle');assert.equal(starts,1);
  player.replay();for(let i=0;i<40;i++)step();assert.equal(starts,1);
 }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
