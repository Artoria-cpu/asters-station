import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createScreenVideo,screenClips} from '../dist/screen-video.js';

function setup(audioCallbacks){
  const events={},classes=new Set(),animations=[],requests=[],musicRequests=[];
  const music={paused:true,loads:0,src:'',currentTime:0,
    hasAttribute(name){return name==='src'&&!!this.src;},removeAttribute(){this.src='';},
    pause(){this.paused=true;},load(){this.loads++;},
    play(){this.paused=false;return new Promise((resolve,reject)=>musicRequests.push({resolve,reject}));}
  };
  const video={paused:true,loads:0,pauses:0,src:'',poster:'',
    addEventListener:(name,fn)=>events[name]=fn,
    pause(){this.paused=true;this.pauses++;},load(){this.loads++;},
    play(){this.paused=false;return new Promise((resolve,reject)=>requests.push({resolve,reject}));}
  };
  const screen={classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)},
    animate(frames,options){const animation={frames,options,cancelled:false,cancel(){this.cancelled=true;}};animations.push(animation);return animation;}
  };
  const name={textContent:''},label={hidden:true,querySelector:()=>name,setAttribute(key,value){this[key]=value;}},changes=[];
  return {video,music,musicRequests,events,classes,animations,requests,label,name,changes,controller:createScreenVideo(video,screen,music,label,()=>changes.push(name.textContent),audioCallbacks)};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('first scroll selects and plays the muted clip even when audible autoplay is denied',async()=>{
  let blocked=0;
  const {controller,video,music,requests,musicRequests}=setup({onBlocked:()=>blocked++});
  controller.setActive(true);
  controller.next(false);
  assert.equal(controller.index,0);assert.equal(video.muted,true);assert.equal(requests.length,1);
  music.paused=true;
  musicRequests[0].reject(Object.assign(new Error('activation required'),{name:'NotAllowedError'}));
  requests[0].resolve();await settle();
  assert.equal(blocked,1);assert(!video.paused);assert(controller.hasVideo);
  controller.prepare();musicRequests[1].resolve();await settle();
  assert.equal(video.loads,1);assert.equal(controller.index,0);
});

test('a gesture retries blocked music in place without switching the video or resetting playback',async()=>{
  let blocked=0,ready=0;
  const {controller,music,musicRequests,requests,video}=setup({onBlocked:()=>blocked++,onReady:()=>ready++});
  controller.setActive(true);controller.next();requests[0].resolve();
  music.paused=true;musicRequests[0].reject(Object.assign(new Error('gesture needed'),{name:'NotAllowedError'}));await settle();
  assert.equal(blocked,1);assert.equal(ready,0);
  music.currentTime=7;controller.prepare();assert.equal(musicRequests.length,2);
  musicRequests[1].resolve();await settle();assert.equal(ready,1);
  assert.equal(video.loads,1);assert.equal(requests.length,1);assert.equal(music.src,screenClips[0].music);assert.equal(music.currentTime,7);
  controller.prepare();assert.equal(musicRequests.length,2,'already playing music is not restarted');
  controller.setActive(false);controller.prepare();assert.equal(musicRequests.length,2,'offscreen or paused audio must stay paused');
  controller.setActive(true);controller.setActive(false);musicRequests[2].resolve();await settle();
  assert.equal(ready,1,'cancelled playback cannot report a later unlock');
});

test('a gesture primes music before selection without relying on muted playback or starting the video',async()=>{
  let ready=0;
  const {controller,music,musicRequests,video,requests}=setup({onReady:()=>ready++});
  controller.prepare();
  assert.equal(musicRequests.length,1);assert.equal(music.muted,false);assert.equal(music.volume,.55);
  assert.match(music.src,/^data:audio\/wav;base64,/,'a silent waveform primes the same audible media element');
  assert.equal(controller.index,-1);assert.equal(video.loads,0);assert.equal(requests.length,0);
  controller.prepare();assert.equal(musicRequests.length,1,'a second event from the same gesture shares the primer');
  musicRequests[0].resolve();await settle();assert(music.paused);assert.equal(ready,1);
  controller.prepare();assert.equal(musicRequests.length,1,'an unlocked element does not repeatedly play the primer');
  controller.setActive(true);controller.next(false);
  assert.equal(music.src,screenClips[0].music);assert.equal(musicRequests.length,2);assert(!music.paused);
  musicRequests[1].resolve();requests[0].resolve();await settle();
});

test('a primer settling after selection cannot pause a soundtrack or clear its pending request',async()=>{
  const {controller,music,musicRequests,requests}=setup();
  controller.prepare();controller.setActive(true);controller.next(false);
  music.currentTime=4;musicRequests[0].resolve();await settle();
  assert(!music.paused);assert.equal(music.currentTime,4);assert.equal(music.src,screenClips[0].music);
  controller.prepare();assert.equal(musicRequests.length,2);
  musicRequests[1].resolve();requests[0].resolve();await settle();
});

test('a clip selected before the first scene render plays when its screen becomes active',()=>{
  const {controller,video,music,animations,requests}=setup();
  controller.next(false);
  assert.equal(video.src,screenClips[0].src);
  assert(video.paused&&music.paused);assert.equal(animations.length,0);
  controller.setActive(true);
  assert(!video.paused&&!music.paused);assert.equal(requests.length,1);
  assert.equal(video.loads,1);assert.equal(controller.index,0);
});

test('background stays unloaded until click, cycles in order, and cancels the previous shake',async()=>{
  const {video,controller,animations,requests,label,name,changes}=setup();
  const names=['Poke Night','Time Assassin','Cogitation Walker','Dominos','Nothing Wrong','Tower Defense','Monster Alchemist'];
  assert.deepEqual(screenClips.map(clip=>clip.name),names);assert(label.hidden);
  controller.setActive(true);
  assert.equal(video.src,'');assert.equal(video.loads,0);assert.equal(requests.length,0);assert.equal(controller.index,-1);
  for(let i=0;i<screenClips.length+1;i++){
    controller.next();
    assert.equal(controller.index,i%screenClips.length,'the tube counter follows the selected clip through wraparound');
    assert.equal(video.src,screenClips[i%screenClips.length].src);
    assert.equal(video.poster,screenClips[i%screenClips.length].poster);
    assert.equal(name.textContent,names[i%names.length]);assert.equal(label.hidden,false);
    assert.equal(label['aria-label'],names[i%names.length]);assert.equal(changes.at(-1),names[i%names.length]);assert.equal(changes.length,i+1,'each newly selected name triggers one typing entrance');
    assert.equal(video.loads,i+1);
    assert.equal(animations.at(-1).options.duration,420);
    assert.deepEqual(animations.at(-1).frames.at(-1),{translate:'0px 0px',rotate:'0deg'});
    if(i)assert(animations[i-1].cancelled);
    requests.at(-1).resolve();await settle();
  }
});

test('pause, offscreen and reduced motion retain the selected poster without loading or playing another clip',async()=>{
  const {video,controller,animations,requests}=setup();
  controller.next(false);
  assert.equal(animations.length,0);assert.equal(requests.length,0);assert.equal(video.paused,true);
  controller.setActive(true);requests[0].resolve();await settle();
  controller.setActive(true);assert.equal(requests.length,1);
  controller.setActive(false);assert.equal(video.paused,true);
  const pauses=video.pauses;
  for(let i=0;i<60;i++)controller.setActive(false);
  assert.equal(video.pauses,pauses,'offscreen scroll frames do not repeatedly pause or reset media');
  controller.setActive(true);assert.equal(requests.length,2);assert.equal(video.loads,1);
  requests[1].resolve();await settle();
});

test('interrupted or failed playback retains the selected screen, and the last clip still wraps to the first',async t=>{
  t.mock.method(console,'warn',()=>{});
  const {video,controller,classes,requests,events}=setup();
  controller.setActive(true);controller.next();controller.next();
  requests[0].reject(Object.assign(new Error('old decode failed'),{name:'NotSupportedError'}));await settle();
  assert(classes.has('video-background'));
  requests[1].reject(Object.assign(new Error('unsupported'),{name:'NotSupportedError'}));await settle();
  assert(classes.has('video-background'),'a failed play promise leaves the selected poster visible');
  controller.next();video.error={code:3};events.error();
  assert(classes.has('video-background'),'a media error cannot reset selection to the blue start screen');requests[2].resolve();await settle();
  for(let i=3;i<=screenClips.length;i++){controller.next(false);requests.at(-1).resolve();await settle();}
  assert.equal(controller.index,0);assert.equal(video.src,screenClips[0].src);assert(classes.has('video-background'));
});

test('single clips loop without changing selection, music position or the label, and pause cancels an ended retry',async()=>{
  const {controller,video,music,events,requests,musicRequests,changes}=setup();
  assert.equal(video.loop,true);assert.equal(music.loop,true);
  controller.setActive(true);controller.next(false);requests[0].resolve();musicRequests[0].resolve();await settle();
  music.currentTime=11;video.currentTime=20;video.ended=true;video.paused=true;
  events.ended();assert.equal(video.currentTime,0);assert.equal(requests.length,2);
  assert.equal(controller.index,0);assert.equal(changes.length,1);assert.equal(music.currentTime,11);assert.equal(musicRequests.length,1);
  requests[1].resolve();await settle();
  controller.setActive(false);events.ended();assert.equal(requests.length,2,'an offscreen or paused video never restarts');
});

test('all background clips and posters are packaged locally',async()=>{
  for(const clip of screenClips)for(const path of [clip.src,clip.poster,clip.music].filter(Boolean)){
    const bytes=await readFile(new URL('../dist/'+path,import.meta.url));assert(bytes.length>1000);
  }
  const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
  assert.match(html,/<video id="screen-video" muted loop playsinline preload="none"/);
  assert(html.indexOf('id="screen-video"')<html.indexOf('id="screen-glass"'),'video is composited outside the SVG lens');
  assert.match(html,/<audio id="background-music" loop preload="none"/,'music loops independently of the video');
  assert.match(html,/<div id="current-game"[^>]+role="status"/);
  assert(html.indexOf('id="current-game"')>html.indexOf('id="screen-glass"'),'the game indicator stays inside the physical screen');
  assert(!html.includes('id="explore-arrow"')&&!html.includes('id="explore-ascii"'),'the first-screen exploration cue is removed');
  const statement=html.slice(html.indexOf('id="screen-about"'),html.indexOf('<section class="games'));
  assert.match(statement,/id="screen-about-title" aria-label="Designed around how players feel\."/);
  assert(statement.includes('Scroll to explore more'),'the exploration prompt belongs to the second TV page');
  assert.equal((statement.match(/aria-hidden="true">↓/g)||[]).length,2);
  assert(html.includes('"Nostalgia Loop 2 (Beneath the Stars)" by Dylan Kelk/SilverIllusionist (Freesound).'));
  assert(html.indexOf('id="credits-title"')>html.indexOf('<footer'),'music attribution is at the end of the site');
});

test('each soundtrack follows its assigned clip, pause resumes its position, and switching resets it',async()=>{
  const {controller,video,music,musicRequests,requests}=setup();
  controller.setActive(true);
  assert.equal(music.loads,0);assert.equal(musicRequests.length,0);
  for(const clip of screenClips){
    controller.next();requests.at(-1).resolve();await settle();
    assert.equal(music.paused,!clip.music);
    if(clip.music){assert.equal(music.src,clip.music);musicRequests.at(-1).resolve();await settle();}
    else assert.equal(music.src,'','the silent clip removes the previous soundtrack source');
  }
  assert.deepEqual(screenClips.map(clip=>clip.music),['./guihua-jiange.mp3','./just-run.mp3','./nanfang-chenai.mp3','./nostalgia-beneath-the-stars.mp3','./zixue.mp3','./just-run.mp3','./nostalgia-beneath-the-stars.mp3']);
  assert.equal(video.src,'./monster-alchemist.mp4');assert.equal(video.poster,'./monster-alchemist-poster.webp');
  assert.equal(musicRequests.length,7);assert.equal(music.loads,7);assert(!music.paused);assert.equal(music.src,screenClips[6].music);
  controller.prepare();controller.setActive(false);controller.setActive(true);requests.at(-1).resolve();await settle();
  assert.equal(musicRequests.length,8);musicRequests.at(-1).resolve();await settle();
  assert(!music.paused);assert(!video.paused);
  controller.next();requests.at(-1).resolve();musicRequests.at(-1).resolve();await settle();
  assert.equal(video.src,screenClips[0].src);assert.equal(music.src,screenClips[0].music);assert(!music.paused,'wrapping to the first clip restores its music');
  music.currentTime=7;controller.setActive(false);assert(video.paused&&music.paused);
  controller.setActive(true);requests.at(-1).resolve();musicRequests.at(-1).resolve();await settle();
  assert.equal(music.currentTime,7);assert.equal(music.loads,8);
  controller.setActive(true);assert.equal(musicRequests.length,10,'stable active state cannot double-start the track');
  for(let i=0;i<3;i++){
    controller.next();requests.at(-1).resolve();if(!music.paused)musicRequests.at(-1).resolve();await settle();
    assert.equal(music.currentTime,0,'switching tracks resets their start');
  }
  assert.equal(music.src,'./nostalgia-beneath-the-stars.mp3');assert(!music.paused);
  assert.equal(musicRequests.length,13,'each new background starts exactly one track');
  controller.next();requests.at(-1).resolve();musicRequests.at(-1).resolve();await settle();
  assert(!music.paused);assert.equal(music.src,'./zixue.mp3');assert.equal(music.currentTime,0,'the school background starts its own soundtrack');
});

test('late music failures cannot affect the next clip, and audio failure leaves video usable',async t=>{
  const warning=t.mock.method(console,'warn',()=>{});
  const {controller,classes,music,musicRequests,requests}=setup();
  controller.setActive(true);
  controller.next();requests.at(-1).resolve();await settle();
  controller.next();requests.at(-1).resolve();await settle();
  musicRequests[0].reject(new Error('old media failed'));await settle();
  assert.equal(warning.mock.callCount(),0);assert(!music.paused);assert(classes.has('video-background'));
  musicRequests[1].resolve();await settle();
  controller.next();requests.at(-1).resolve();musicRequests.at(-1).resolve();await settle();assert.equal(music.src,'./nanfang-chenai.mp3');
  controller.next();requests.at(-1).resolve();await settle();
  musicRequests.at(-1).reject(new Error('audio unavailable'));await settle();
  assert(classes.has('video-background'));assert.equal(warning.mock.callCount(),1);
});

test('an already unlocked audio context carries scroll music if the media element is denied, including after pausing',async t=>{
  const sources=[],gains=[];let loads=0,ready=0;
  const ctx={state:'running',currentTime:3,destination:{},decodeAudioData:async()=>({duration:90}),
    createBufferSource(){const source={context:ctx,connect(){},disconnect(){},start(_,offset){this.offset=offset;},stop(){this.stopped=true;}};sources.push(source);return source;},
    createGain(){const gain={gain:{},connect(){},disconnect(){}};gains.push(gain);return gain;}};
  t.mock.method(globalThis,'fetch',async()=>{loads++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(2)};});
  const {controller,music,musicRequests,requests}=setup({audioContext:()=>ctx,onReady:()=>ready++});
  controller.setActive(true);controller.next(false);requests[0].resolve();
  music.paused=true;musicRequests[0].reject(Object.assign(new Error('media denied'),{name:'NotAllowedError'}));await settle();
  assert.equal(sources[0].offset,0);assert.equal(gains[0].gain.value,.55);assert(sources[0].loop);
  ctx.currentTime=8;controller.setActive(false);assert(sources[0].stopped);
  controller.setActive(true);await settle();
  assert.equal(sources[1].offset,5);assert.equal(loads,1);assert.equal(musicRequests.length,1);assert.equal(ready,2);
});
