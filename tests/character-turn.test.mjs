import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { characterFrame, createCharacter } from '../dist/character.js';

const asset = async name => JSON.parse(gunzipSync(await readFile(new URL(`../dist/character-${name}.json.gz`, import.meta.url))));

test('the full-body orbit retains native frames, covers eight directions, and matches the existing head scale', async () => {
  const clip=await asset('gaze-arc'),old=await asset('gaze-continuous');
  assert.equal(clip.source.file,'gemini_generated_video_5d2eca83.mp4');
  assert.equal(clip.frames.length,237);assert.equal(clip.duration,237/30);
  assert.deepEqual([...new Set(clip.sourceFrames)],Array.from({length:189},(_,i)=>i));
  assert.equal(clip.routes.length,8);
  assert.deepEqual(new Set(clip.routes.map(route=>route.from)),new Set(['left','upperleft','up','upperright','right','lowerright','down','lowerleft']));
  const torso=name=>clip.frames[characterFrame(clip.poses[name],clip)].slice(37).join('\n');
  assert.notEqual(torso('left'),torso('right'),'shoulders and clothing follow the turn');
  assert.notEqual(torso('up'),torso('down'),'upper-body pitch follows the gaze');
  assert.deepEqual(clip.settings,{speed:1,strength:0,center:.5,radius:.82,lensSpace:'screen'});
  for(const frame of clip.frames) {
    assert.equal(frame.length,74);assert(frame.every(row=>row.length===220));
    assert(!frame[0].trim() && frame.at(-1).trim(),'head is complete and the torso stays grounded');
  }
  for(const route of clip.routes) {
    const frames=route.frames.map(frame=>clip.sourceFrames[frame]);
    assert(frames.every((frame,i)=>!i||frame===frames[i-1]+1),'no native motion frames or blink cuts interrupt a turn');
  }
  const head=frame=>{
    const rows=frame.slice(0,37).filter(row=>row.trim());
    return {top:frame.findIndex(row=>row.trim()),width:Math.max(...rows.map(row=>row.trimEnd().length))-Math.min(...rows.map(row=>row.search(/\S/)))};
  };
  const a=head(clip.frames[0]),b=head(old.frames[characterFrame(old.poses.neutral,old)]);
  assert(Math.abs(a.width/b.width-1)<.05);assert(Math.abs(a.top-b.top)<=2);
});

test('straight turns use the matching outfit, with only the missing right turn supplied by the original take', async () => {
  const clip=await asset('gaze-continuous'),orbit=await asset('gaze-arc');
  assert.equal(clip.source.file,'gemini_generated_video_42c7efda.mp4');
  assert.equal(clip.source.supplement.file,'gemini_generated_video_6a8a67b2.mp4');
  assert.equal(clip.duration,45/30);assert.equal(clip.frames.length,45);
  assert.equal(clip.frameSources.length,clip.frames.length);
  assert.equal(clip.sourceFrames.length,clip.frames.length);
  assert.deepEqual(clip.routes.map(({from,to})=>[from,to]),[['left','neutral'],['neutral','right'],['down','neutral'],['neutral','up']]);
  for(const frame of clip.frames){
    assert.equal(frame.length,74);assert(frame.every(row=>row.length===220));
    assert(!frame[0].trim()&&frame.at(-1).trim(),'full head and grounded half-body stay in the viewport');
  }
  for(const [index,sweep] of clip.source.sweeps.entries()) {
    const [first,second]=clip.routes.slice(index*2,index*2+2);
    assert.equal(first.frames.at(-1),second.frames[0],'one shared center frame');
    assert.equal(first.take,second.take);
    const kept=[...first.frames,...second.frames.slice(1)];
    assert.deepEqual(kept.map(i=>({file:clip.frameSources[i],frame:clip.sourceFrames[i]})),sweep.samples);
    assert.deepEqual(sweep.samples[sweep.center],{file:clip.source.file,frame:index===0?173:70});
    assert(sweep.samples.every(sample=>sample.file!=='gemini_generated_video_d8e70567.mp4'));
  }
  const rightStart=clip.routes[1].frames[1],front=clip.frames[characterFrame(clip.poses.neutral,clip)];
  const top=frame=>frame.findIndex(row=>row.trim());
  assert(Math.abs(top(clip.frames[rightStart])-top(front))<=1,'the old right take cannot jump upward at the join');
  const headWidth=frame=>{
    const rows=frame.slice(0,37).filter(row=>row.trim());
    return Math.max(...rows.map(row=>row.trimEnd().length))-Math.min(...rows.map(row=>row.search(/\S/)));
  };
  const width=headWidth(clip.frames[characterFrame(clip.poses.neutral,clip)]);
  const left=clip.frames[characterFrame(clip.poses.left,clip)],right=clip.frames[characterFrame(clip.poses.right,clip)];
  assert(Math.abs(headWidth(left)/headWidth(right)-1)<.03,'the right supplement keeps the same profile scale');
  assert(Math.abs(top(left)-top(right))<=1,'scale compensation anchors the crown');
  assert.deepEqual(clip.source.sweeps[1].samples.map(s=>s.frame),[77,76,75,74,73,72,71,70,26,27,28,29,30],'vertical motion omits the near-static end poses and uses its own front frame');
  assert(Math.abs(width/headWidth(orbit.frames[0])-1)<.05,'material changes cannot suddenly enlarge the head');
  const torso=name=>clip.frames[characterFrame(clip.poses[name],clip)].slice(37).join('\n');
  assert.notEqual(torso('left'),torso('right'));
  assert.notEqual(torso('up'),torso('down'),'keep the original body-following motion');
});

test('the calibrated legacy horizontal take preserves reviewed open-eye frames', async () => {
  const legacy=await asset('gaze');
  const headWidth=frame=>{
    const rows=frame.slice(0,37).filter(row=>row.trim());
    return Math.max(...rows.map(row=>row.trimEnd().length))-Math.min(...rows.map(row=>row.search(/\S/)));
  };
  const reference=headWidth(legacy.frames[285]);
  for(const [name,file,first,last,count] of [['turn','05cdbb8e',36,62,34]]) {
    const clip=await asset(name);
    assert.equal(clip.source.file,`gemini_generated_video_${file}.mp4`);
    assert.equal(clip.frames.length,count);assert.equal(clip.duration,count/30);
    assert.deepEqual(clip.settings,{speed:1,strength:0,center:.5,radius:.82,lensSpace:'screen'});
    assert.deepEqual([...new Set(clip.sourceFrames)],Array.from({length:last-first+1},(_,i)=>first+i));
    for(const frame of clip.frames) {
      assert.equal(frame.length,74);assert(frame.every(row=>row.length===220));
      assert(frame.join('').replace(/\s/g,'').length>1000);
      assert(!frame[0].trim(),'complete head fits within the shared viewport');
      assert(frame.at(-1).trim(),'cut torso stays at the screen bottom');
    }
    const width=headWidth(clip.frames[characterFrame(clip.poses.neutral,clip)]);
    assert(Math.abs(width/reference-1)<.08,'neutral heads match within 8%');
  }
});

test('both diagonal takes match the shared standing scale without per-frame resizing',async()=>{
  const clip=await asset('diagonal'),opposite=await asset('diagonal-opposite'),orbit=await asset('gaze-arc');
  assert.equal(clip.source.file,'gemini_generated_video_0e0d703b.mp4');assert.equal(clip.source.reversed,true);
  assert.deepEqual([...new Set(clip.sourceFrames)],Array.from({length:27},(_,i)=>94-i));
  assert.equal(clip.frames.length,34);assert.equal(clip.duration,34/30);
  const head=frame=>{const rows=frame.slice(0,37).filter(row=>row.trim());return{width:Math.max(...rows.map(row=>row.trimEnd().length))-Math.min(...rows.map(row=>row.search(/\S/))),top:frame.findIndex(row=>row.trim())};};
  for(const [take,poses] of [[clip,['lowerleft','upperright']],[opposite,['lowerright','upperleft']]]){
    assert.equal(take.normalization.scale,1);assert.deepEqual(take.normalization.offset,[0,14]);
    assert(take.frames.every(frame=>frame.length===74&&frame.every(row=>row.length===220)&&!frame[0].trim()&&frame.at(-1).trim()));
    for(const name of poses){
      const actual=head(take.frames[characterFrame(take.poses[name],take)]),reference=head(orbit.frames[characterFrame(orbit.poses[name],orbit)]);
      assert(Math.abs(actual.width/reference.width-1)<.05,`${name} stays within 5% of its existing pose`);
      assert(Math.abs(actual.top-reference.top)<=1,`${name} crown differs by at most one character row`);
    }
  }
  assert.notEqual(clip.frames[0].slice(37).join(''),clip.frames.at(-1).slice(37).join(''),'shoulders keep following the head');
});

test('idle surveys retain useful motion and omit long static tails', async () => {
  for(const [name,file,first,last] of [['observe','gemini_generated_video_785392ed.mp4',16,93],['tilt','gemini_generated_video_ca555156.mp4',6,80]]) {
    const clip=await asset(name);
    assert.equal(clip.source.file,file);assert(clip.duration>3 && clip.duration<3.4);
    assert.equal(clip.duration,clip.frames.length/clip.fps);
    assert.deepEqual([...new Set(clip.sourceFrames)],Array.from({length:last-first+1},(_,i)=>first+i));
    assert(clip.frames.every(frame=>frame.length===74 && frame.every(row=>row.length===220) && /\S/.test(frame.at(-1))));
  }
});

test('the new opposite diagonal keeps the matching outfit, native movement and standing scale',async()=>{
  const clip=await asset('diagonal-opposite'),orbit=await asset('gaze-arc');
  assert.equal(clip.source.file,'gemini_generated_video_4dd424bf.mp4');assert.equal(clip.source.reversed,true);
  assert.deepEqual([...new Set(clip.sourceFrames)],Array.from({length:25},(_,i)=>68-i));
  assert.equal(clip.frames.length,32);assert.equal(clip.duration,32/30);
  assert.deepEqual(clip.normalization.offset,[0,14]);assert.equal(clip.normalization.scale,1);
  assert(clip.frames.every(frame=>frame.length===74&&frame.every(row=>row.length===220)&&!frame[0].trim()&&frame.at(-1).trim()));
  const head=frame=>{const rows=frame.slice(0,37).filter(row=>row.trim());return{width:Math.max(...rows.map(row=>row.trimEnd().length))-Math.min(...rows.map(row=>row.search(/\S/))),top:frame.findIndex(row=>row.trim())};};
  for(const name of ['lowerright','upperleft']){
    const actual=head(clip.frames[characterFrame(clip.poses[name],clip)]),expected=head(orbit.frames[characterFrame(orbit.poses[name],orbit)]);
    assert(Math.abs(actual.width/expected.width-1)<.08);assert(Math.abs(actual.top-expected.top)<=2);
  }
  assert.notEqual(clip.frames[0].slice(37).join(''),clip.frames.at(-1).slice(37).join(''),'retain shoulder and clothing follow-through');
});

test('gaze material seams type briefly without relocating, resizing or restarting continuous turns', async () => {
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]])), random=Math.random;
  let next,now=performance.now(),blocks=0;
  let typedFrames=0,typingRun=0,longestTyping=0,colouredFrames=0;
  try {
    globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
    globalThis.document={hidden:false};globalThis.devicePixelRatio=1;
    globalThis.ResizeObserver=class{observe(){}};
    globalThis.requestAnimationFrame=fn=>{next=fn;};Math.random=()=>.9;
    const ctx={clearRect(){blocks=0;},fillText(){},fillRect(){blocks++;},setTransform(){}};
    const canvas={dataset:{},clientWidth:1280,clientHeight:720,getContext:()=>ctx};
    const player=await createCharacter(canvas);
    now=performance.now();
    const step=()=>{now+=1000/60;next(now);};
    const wait=seconds=>{for(let i=0;i<seconds*60;i++)step();};
    for(let i=0;i<800&&!(canvas.dataset.action==='idle'&&+canvas.dataset.elapsed>=4);i++)step();
    assert.equal(canvas.dataset.action,'idle');
    let grid=player.getViewport(),position=canvas.dataset.position,origin=canvas.dataset.origin;
    const restartIdle=()=>{
      assert(player.snap());now=performance.now();
      for(let i=0;i<360&&!(canvas.dataset.action==='idle'&&+canvas.dataset.elapsed>=4);i++)step();
      assert.equal(canvas.dataset.action,'idle');
      grid=player.getViewport();position=canvas.dataset.position;origin=canvas.dataset.origin;
    };
    const directions=['right','lowerright','down','lowerleft','left','upperleft','up','upperright'];
    const look=name=>{
      const angle=directions.indexOf(name)*Math.PI/4;
      player.lookAt({x:(+origin+110)*grid.cw+Math.cos(angle)*400,y:grid.top+24*grid.ch+Math.sin(angle)*400});
    };
    const check=()=>{
      assert.equal(canvas.dataset.transition,'false','gaze never enters the long action transition');
      if(canvas.dataset.quickTyping==='true'){
        typedFrames++;typingRun++;longestTyping=Math.max(longestTyping,typingRun);
        if(blocks)colouredFrames++;
      }else{typingRun=0;assert.equal(blocks,0,'continuous turns retain their original glyphs');}
      assert.equal(canvas.dataset.position,position);assert.equal(canvas.dataset.origin,origin);
      assert.deepEqual(player.getViewport(),grid,'looking down cannot change projection scale');
    };
    look('left');wait(1);check();
    assert.equal(canvas.dataset.gazeSource,'continuous');assert.equal(canvas.dataset.gazePose,'left');
    look('right');wait(.35);
    const before=+canvas.dataset.sampleTime;
    look('left');wait(.05);
    assert.equal(canvas.dataset.gazeTarget,'right','passing a sector does not reset the playing pose');
    assert(Math.abs(+canvas.dataset.sampleTime-before)<.2);
    wait(.9);check();assert.equal(canvas.dataset.gazePose,'left');
    for(const [index,name] of ['upperright','up','upperleft','up','down','upperright','lowerleft'].entries()) {
      if([0,2,5].includes(index))restartIdle();
      look(name);
      for(let i=0;i<105;i++){step();check();}
      assert.equal(canvas.dataset.gazePose,name,`${name} is reached without orbiting`);
    }
    assert.equal(canvas.dataset.gazeSource,'diagonal','opposite diagonals use the new 180-degree take');
    assert(typedFrames>=5&&colouredFrames>=3,'material seams visibly erase and type with coloured heads');
    assert(longestTyping<=8,'a material transition finishes in about 0.12 seconds instead of retyping each frame');
    player.setPaused(true);const still={...canvas.dataset};wait(.5);assert.deepEqual(canvas.dataset,still);
    player.setPaused(false);player.lookAt(null);wait(1.2);
    assert.equal(canvas.dataset.gaze,'none','return to standing idle when looking finishes');
    Math.random=()=>.75;
    const seen=new Set();
    for(let i=0;i<9000 && seen.size<2;i++) {
      step();
      if(['observe','tilt'].includes(canvas.dataset.action)) {
        seen.add(canvas.dataset.action);look('left');step();
        assert.equal(canvas.dataset.gaze,'none','idle activities take precedence');
        assert.equal(+canvas.dataset.frame%5,0,'idle actions retain the stepped cadence');
      }
    }
    assert.deepEqual([...seen].sort(),['observe','tilt']);
  } finally {
    for(const [key,value] of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;
    Math.random=random;
  }
});
