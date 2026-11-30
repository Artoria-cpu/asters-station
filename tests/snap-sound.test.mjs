import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnapSound} from '../dist/snap-sound.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('sound is decoded before the gesture, unlock is silent, and each impact starts one fresh sound',async t=>{
  const oldEngine=globalThis.AudioContext,oldFetch=globalThis.fetch;
  t.after(()=>{if(oldEngine===undefined)delete globalThis.AudioContext;else globalThis.AudioContext=oldEngine;globalThis.fetch=oldFetch;});
  const sources=[];let context;
  globalThis.AudioContext=class{
    constructor(){this.state='suspended';this.destination={};context=this;}
    async decodeAudioData(){return {decoded:true};}
    async resume(){this.state='running';}
    createBufferSource(){const source={connect(){},start(){this.started=true;},stop(){this.stopped=true;this.onended?.();}};sources.push(source);return source;}
  };
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(10)});
  const audio={src:'finger-snap.mp3',dataset:{},pause(){},currentTime:0,play(){throw new Error('decoded audio must use Web Audio');}};
  const sound=createSnapSound(audio);await settle();assert.equal(audio.dataset.state,'ready');
  sound.prepare();await settle();assert.equal(context.state,'running');assert.equal(sources.length,0);
  sound.play();assert.equal(sources.length,1);assert(sources[0].started&&sources[0].buffer.decoded);
  sound.play();assert(sources[0].stopped);assert.equal(sources.length,2);assert.equal(audio.dataset.plays,'2');
  sound.stop();assert(sources[1].stopped);
});

test('impact waits briefly for decode and resume, but cancellation and late unlock never replay it',async t=>{
  const names=['AudioContext','fetch','performance','setTimeout','clearTimeout'],saved=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  t.after(()=>{for(const [name,descriptor]of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];});
  let context,decode,now=0,blocked=0,ready=0,sequence=0;
  const sources=[],resumes=[],timers=new Map();
  const globals={
    performance:{now:()=>now},setTimeout(fn){timers.set(++sequence,fn);return sequence;},clearTimeout:id=>timers.delete(id),
    fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(10)}),
    AudioContext:class{
      constructor(){this.state='suspended';this.destination={};context=this;}
      decodeAudioData(){return new Promise(resolve=>{decode=resolve;});}
      resume(){return new Promise((resolve,reject)=>resumes.push({resolve:()=>{this.state='running';resolve();},reject}));}
      createBufferSource(){const source={connect(){},start(){this.started=true;},stop(){this.stopped=true;}};sources.push(source);return source;}
    }
  };
  for(const [name,value]of Object.entries(globals))Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
  const audio={src:'finger-snap.mp3',dataset:{},pause(){},currentTime:0,play(){assert.fail('a temporarily suspended context must not fall through to blocked media');}};
  const sound=createSnapSound(audio,{onBlocked:()=>blocked++,onReady:()=>ready++});await settle();
  sound.play();assert.equal(sources.length,0);decode({decoded:true});now=40;resumes.shift().resolve();await settle();
  assert.equal(sources.length,1);assert(sources[0].started);assert.equal(timers.size,0);assert(ready>0);
  context.state='suspended';sound.play();sound.stop();resumes.shift().resolve();await settle();
  assert.equal(sources.length,1,'stopping a pending impact cancels its asynchronous start');
  context.state='suspended';sound.play();now+=300;
  for(const [id,fn]of timers){timers.delete(id);fn();}
  assert.equal(blocked,1);assert.equal(audio.dataset.state,'blocked');
  now+=5000;resumes.shift().resolve();await settle();
  assert.equal(sources.length,1,'unlocking seconds later cannot play an old snap');
  sound.play();assert.equal(sources.length,2,'the next impact plays normally after unlock');
  context.state='suspended';sound.play();sound.stop();resumes.shift().reject(Object.assign(new Error('gesture needed'),{name:'NotAllowedError'}));await settle();
  assert.equal(blocked,1,'a cancelled resume cannot show a new blocked prompt');assert.equal(timers.size,0);
});

test('media fallback reports autoplay blocking and clears it after a successful fresh impact',async t=>{
  const engine=Object.getOwnPropertyDescriptor(globalThis,'AudioContext'),webkit=Object.getOwnPropertyDescriptor(globalThis,'webkitAudioContext');
  t.after(()=>{for(const [name,value]of [['AudioContext',engine],['webkitAudioContext',webkit]])if(value)Object.defineProperty(globalThis,name,value);else delete globalThis[name];});
  Object.defineProperty(globalThis,'AudioContext',{value:undefined,configurable:true});Object.defineProperty(globalThis,'webkitAudioContext',{value:undefined,configurable:true});
  let allowed=false,blocked=0,ready=0;const volumes=[],sources=[];
  const audio={src:'finger-snap.mp3',dataset:{},volume:.8,pause(){},load(){},currentTime:0,play(){volumes.push(this.volume);sources.push(this.src);return allowed?Promise.resolve():Promise.reject(Object.assign(new Error('gesture needed'),{name:'NotAllowedError'}));}};
  const sound=createSnapSound(audio,{onBlocked:()=>blocked++,onReady:()=>ready++});sound.play();await settle();
  assert.equal(blocked,1);assert.equal(ready,0);assert.equal(audio.dataset.state,'blocked');
  allowed=true;await sound.prepare();assert.equal(ready,1);assert.equal(volumes.at(-1),.8,'unlocking does not rely on muted-autoplay permission');assert.equal(audio.muted,false);assert.match(sources.at(-1),/^data:audio\/wav;base64,/);assert.equal(audio.src,'finger-snap.mp3');assert.equal(audio.dataset.state,'ready');
  sound.play();await settle();assert.equal(ready,2);assert.equal(volumes.at(-1),.8);assert.equal(sources.at(-1),'finger-snap.mp3');assert.equal(audio.dataset.state,'playing');
});

test('old fallback promises cannot pause or mute a newer impact',async t=>{
  const names=['AudioContext','webkitAudioContext'],saved=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  t.after(()=>{for(const [name,descriptor]of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];});
  for(const name of names)Object.defineProperty(globalThis,name,{value:undefined,configurable:true});
  const requests=[];let pauses=0,blocked=0;
  const audio={src:'finger-snap.mp3',dataset:{},volume:1,currentTime:0,pause(){pauses++;},load(){},play(){return new Promise((resolve,reject)=>requests.push({resolve,reject}));}};
  const sound=createSnapSound(audio,{onBlocked:()=>blocked++});
  sound.prepare();assert.match(audio.src,/^data:audio\/wav;base64,/);assert.equal(audio.volume,1);
  sound.play();assert.equal(audio.src,'finger-snap.mp3','a fresh impact restores the sound before the old primer finishes');
  requests[1].resolve();await settle();const afterFirst=pauses;
  requests[0].resolve();await settle();assert.equal(pauses,afterFirst);assert.equal(audio.volume,1);assert.equal(audio.dataset.state,'playing');
  sound.play();sound.play();requests[3].resolve();await settle();const afterLatest=pauses;
  requests[2].resolve();await settle();assert.equal(pauses,afterLatest,'stale play success cannot pause the newest sound');
  sound.play();sound.stop();requests[4].reject(Object.assign(new Error('gesture needed'),{name:'NotAllowedError'}));await settle();
  assert.equal(blocked,0,'a stopped fallback cannot reveal a stale blocked prompt');
});
