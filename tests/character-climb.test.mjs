import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createCharacter,characterViewport,climbGrid,climbViewport} from '../dist/character.js';

const clip=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-climb.json.gz',import.meta.url))));
test('climb keeps its scale, reaches the real screen top, and clears the feet before hiding',()=>{
  assert.equal(clip.source.file,'gemini_generated_video_b63daac0.mp4');
  assert.equal(clip.frames.length,223);
  assert.equal(clip.source.end,10,'retain the final second of foot movement');
  assert.equal(clip.source.start,2.6,'keep the crouch and jump before she catches the top edge');
  assert.notDeepEqual(clip.frames[0],clip.frames[30],'the original takeoff motion is preserved');
  assert(clip.frames.at(-1).every(row=>!row.trim()));
  for(const [width,height]of [[1280,720],[1920,1080],[900,1000]]){
    const base=climbGrid(width,height);
    assert.deepEqual(base,characterViewport(width,height),'jump uses the regular character scale');
    assert(Math.abs(base.top+74*base.ch-height)<.001,'the initial half-body crop ends at the actual screen bottom');
    let prior=climbViewport(base,0,clip.motion).top;
    for(let time=0;time<=clip.duration;time+=.02){
      const grid=climbViewport(base,time,clip.motion);
      assert.equal(grid.cw,base.cw);assert.equal(grid.ch,base.ch);assert.equal(grid.columns,base.columns);
      assert(grid.top<=prior+.001&&prior-grid.top<height*.05);prior=grid.top;
    }
    assert.equal(climbViewport(base,clip.motion.reach[1],clip.motion).top+clip.motion.edgeRows*base.ch,0,'hands catch the screen edge');
    const last=clip.frames.at(-2),bottom=last.findLastIndex(row=>row.trim())+1;
    assert(climbViewport(base,clip.duration-1/30,clip.motion).top+bottom*base.ch<0,'feet finish above the screen before the blank frame');
    const feet=clip.frames[135].findLastIndex(row=>row.trim())+1;
    assert(climbViewport(base,4.5,clip.motion).top+feet*base.ch>0,'the boots remain visible before the final upward exit');
  }
});

test('climb hides and can return through either peek or bottom emergence by timeout or click',async()=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]])),random=Math.random;
  try{
    globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
    globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
    Math.random=()=>0;
    for(const trigger of ['timeout','click'])for(const returnAction of ['intro','emerge']){
      Math.random=()=>0;
      let next,now=performance.now(),presentations=0,ink=[];
      globalThis.requestAnimationFrame=fn=>{next=fn;};
      const ctx={clearRect(){ink=[];},fillRect(){},setTransform(){},fillText(line){ink.push(line);}};
      const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
      const player=await createCharacter(canvas,{onPresent(){presentations++;}});
      now=performance.now();const step=()=>{now+=100;next(now);};
      for(let i=0;i<500&&canvas.dataset.action!=='climb';i++)step();
      assert.equal(canvas.dataset.action,'climb');
      assert.equal(canvas.dataset.transition,'true');
      for(let i=0;i<30&&canvas.dataset.transition==='true';i++){
        assert.equal(+canvas.dataset.elapsed,0,'the climbing pose stays frozen while its rows type');
        assert.equal(+canvas.dataset.frame,0);step();
      }
      assert.equal(canvas.dataset.transition,'false');
      assert.equal(+canvas.dataset.elapsed,0,'the complete first frame is rendered before any motion');
      const sourceInk=clip.frames[0].join('').replace(/\s/g,'');
      assert.equal(ink.join('').replace(/\s/g,''),sourceInk,'all original glyphs are present once before the jump begins');
      for(let i=0;i<80&&canvas.dataset.climbPhase!=='hidden';i++)step();
      assert.equal(canvas.dataset.climbPhase,'hidden');assert.equal(presentations,1);
      assert(ink.every(line=>!line.trim()));
      const elapsed=canvas.dataset.elapsed;
      for(const freeze of ['paused','suspended','hidden']){
        if(freeze==='paused')player.setPaused(true);
        if(freeze==='suspended')player.suspend(true);
        if(freeze==='hidden')document.hidden=true;
        for(let i=0;i<20;i++)step();
        assert.equal(canvas.dataset.elapsed,elapsed);assert.equal(player.reappear(),false);
        player.setPaused(false);player.suspend(false);document.hidden=false;
      }
      Math.random=()=>returnAction==='intro'?0:.99;
      if(trigger==='click'){
        assert.equal(player.reappear(),true);assert.equal(player.reappear(),false,'repeated clicks cannot restart the peek');
      }else{
        for(let i=0;i<15;i++)step();assert.equal(canvas.dataset.climbPhase,'hidden');
        for(let i=0;i<10&&canvas.dataset.action==='climb';i++)step();
      }
      assert.equal(canvas.dataset.action,returnAction);
      assert.equal(canvas.dataset.transition,'true','both return animations type in');
      assert.equal(canvas.dataset.climbPhase,'none');
      for(let i=0;i<100&&canvas.dataset.action===returnAction;i++)step();
      assert.equal(canvas.dataset.action,'idle');
      assert.equal(presentations,1,'returning from a climb does not restart the homepage introduction');
    }
  }finally{Math.random=random;for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('leaving the CRT erases before climbing, holds offscreen, and returns without another closeup',async()=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]])),random=Math.random;
  try{
    globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
    globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};Math.random=()=>0;
    for(const start of ['idle','fall','climb']){
      let next,now,ink=[],relocations=0;globalThis.requestAnimationFrame=fn=>{next=fn;};
      const ctx={clearRect(){ink=[];},fillRect(){},setTransform(){},fillText(line){ink.push(line);}};
      const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
      const player=await createCharacter(canvas,{paused:true,onRelocate(){assert(ink.every(row=>!row.trim()));relocations++;}});
      player.setPaused(false);now=performance.now();const step=()=>{now+=100;next(now);};
      if(start==='fall')player.fallLeft();
      if(start==='climb')for(let i=0;i<250&&canvas.dataset.action!=='climb';i++)step();
      assert.equal(canvas.dataset.action,start);
      assert.equal(player.climbAway(),true);assert.equal(player.climbAway(),false);
      player.suspend(true);for(let i=0;i<10;i++)step();assert.equal(relocations,0);player.suspend(false);
      for(let i=0;i<5;i++)step();assert.equal(relocations,1);assert.equal(canvas.dataset.action,'climb');
      for(let i=0;i<80&&canvas.dataset.climbPhase!=='hidden';i++)step();
      assert.equal(canvas.dataset.climbPhase,'hidden');assert(ink.every(row=>!row.trim()));
      const elapsed=canvas.dataset.elapsed;
      for(let i=0;i<100;i++)step();
      assert.equal(canvas.dataset.elapsed,elapsed,'leaving the monitor cannot schedule a peek on the next page');
      assert.equal(player.reappear(),false);
      player.restoreHome();step();assert.equal(canvas.dataset.action,'idle');
      assert.equal(player.climbAway(),true,'a later departure can climb again');
      player.restoreHome();for(let i=0;i<20;i++)step();
      assert.equal(canvas.dataset.action,'idle','reversing during erasure cancels the pending climb');
    }
  }finally{Math.random=random;for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
