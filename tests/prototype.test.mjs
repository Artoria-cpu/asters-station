import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { screenClips } from '../dist/screen-video.js';
import { characterFrame, pickIdleAction, pickCharacterPosition, placeCharacter, characterViewport, characterOrigin, transitionRows, createCharacter, clipBounds, actionTime, actionDuration, signalRows, touchesCharacter, scatterOffset } from '../dist/character.js';
import { pagePoint, surfacePath, scrollPose, isScrollActive } from '../dist/scroll-scene.js';
import { gunzipSync } from 'node:zlib';
import { refreshState, signalSlices } from '../dist/crt.js';
import { gazeDirection } from '../dist/character.js';
import { makeRippleParticles, rippleParticle, createSignalRipple } from '../dist/signal-ripple.js';

test('the game collection has seven distinct games with local artwork and video', async () => {
  assert.equal(screenClips.length,7);
  assert.equal(new Set(screenClips.map(clip=>clip.name)).size,7);
  for(const clip of screenClips){
    assert.ok(clip.name.trim());
    for(const asset of [clip.src,clip.poster]) await readFile(new URL('../dist/'+asset,import.meta.url));
  }
});
test('homepage resources and all statically addressed UI elements exist', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="(\.\/[^"#]+)"/g)) await readFile(new URL('../dist/' + match[1], import.meta.url));
  for (const file of ['app.js', 'game-pack.js', 'character.js', 'crt.js', 'scroll-scene.js', 'type-reveal.js', 'ascii-boot.js', 'signal-ripple.js']) {
    const code = await readFile(new URL('../dist/' + file, import.meta.url), 'utf8');
    for (const match of code.matchAll(/getElementById\('([^']+)'\)/g)) assert.ok(html.includes(`id="${match[1]}"`), `${file}: missing #${match[1]}`);
  }
});

test('eight gaze sectors map screen coordinates and retain a quiet boundary', async()=>{
  const names=['right','lowerright','down','lowerleft','left','upperleft','up','upperright'];
  names.forEach((name,index)=>assert.equal(gazeDirection(Math.cos(index*Math.PI/4)*100,Math.sin(index*Math.PI/4)*100),name));
  assert.equal(gazeDirection(0,0,'up'),'neutral');
  assert.equal(gazeDirection(100,43,'right'),'right','small sector-boundary jitter must not change poses');
  const gaze=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-gaze.json.gz',import.meta.url))));
  assert.equal(gaze.frames.length,300);assert.equal(gaze.duration,10);
  assert.deepEqual(Object.keys(gaze.directions).sort(),names.sort());
  assert.deepEqual(gaze.settings,{speed:1,strength:0,center:.5,radius:.82,lensSpace:'screen'});
  for(const frame of gaze.frames)assert(frame.length===74&&frame.every(row=>row.length===220));
  for(const range of [gaze.neutral,...Object.values(gaze.directions)]) {
    const frame=gaze.frames[characterFrame((range[0]+range[1])/2,gaze)];
    assert(frame.join('').replace(/\s/g,'').length>1000,'each calibrated direction must contain the character');
  }
});

test('signal slices stay in the image, change between ticks, and disappear after tuning',()=>{
  assert.notDeepEqual(signalSlices(.1,1400,900),signalSlices(.3,1400,900));
  for(let time=0;time<1.8;time+=.05) {
    const slices=signalSlices(time,1400,900);
    for(let i=0;i<slices.length;i++) {const s=slices[i];assert(s.y>=0 && s.y+s.height<=900 && s.height>0);assert(Math.abs(s.offset)<=51);if(i)assert(s.y>=slices[i-1].y+slices[i-1].height);}
  }
  assert.deepEqual(signalSlices(1.8,1400,900),[]);
  assert.deepEqual(signalSlices(.3,1400,900,true),[]);
});

test('only actual particle paths can reach the sleeping character',()=>{
  const rows=['  #  ',' # # ','  #  '],grid={cw:10,ch:15,top:100};
  assert.equal(touchesCharacter(rows,{x:0,y:107},{x:19,y:107},grid),false);
  assert.equal(touchesCharacter(rows,{x:0,y:107},{x:50,y:107},grid),true,'a slow frame cannot skip the hit');
  assert.equal(touchesCharacter(rows,{x:21,y:120},{x:29,y:120},grid),false,'blank spaces inside the silhouette do not count');
  assert.equal(touchesCharacter(rows,{x:20,y:20},{x:20,y:80},grid),false,'the grid starts below viewport.top');
  assert.equal(touchesCharacter(rows,{x:24,y:107},{x:24,y:107},grid),true);
});

test('clicks launch one broad outward crest with a softer edge',()=>{
  const particles=makeRippleParticles(42);
  assert.deepEqual(particles,makeRippleParticles(42));
  assert(particles.every(p=>p.delay===0),'all particles share a single wavefront');
  assert(Math.max(...particles.map(p=>p.offset))-Math.min(...particles.map(p=>p.offset))>68,'the crest has substantial thickness');
  assert(particles.filter(p=>Math.abs(p.offset)<10).every(p=>p.gain>.89),'keep a strong center within the ribbon');
  for(const p of particles.filter((_,i)=>i%29===0)){
    assert.equal(rippleParticle(p,0).opacity,0);assert.equal(rippleParticle(p,4.5).opacity,0);
    let previous=rippleParticle(p,p.delay+.3);
    for(let t=p.delay+.31;t<4.5;t+=.01){const point=rippleParticle(p,t);assert(point.opacity<=previous.opacity && point.opacity>=0);assert(Math.hypot(point.x-previous.x,point.y-previous.y)<12);assert(Math.hypot(point.x,point.y)>Math.hypot(previous.x,previous.y));previous=point;}
  }
});

test('pushed glyphs have one soft inward recoil and settle completely',()=>{
  const cell={dx:28,dy:-20,age:0};
  assert.deepEqual(scatterOffset(cell),{x:0,y:-0});
  cell.age=.14;assert.deepEqual(scatterOffset(cell),{x:28,y:-20});
  let previous=28,minimum=0;
  for(let age=.15;age<2.1;age+=.01){cell.age=age;const p=scatterOffset(cell);assert(Math.abs(p.x-previous)<1.2&&Math.abs(p.x)<=28&&Math.abs(p.y)<=20);minimum=Math.min(minimum,p.x);previous=p.x;}
  assert(minimum<0&&minimum>-10,'recoil reads as a trough without losing the character');
  assert.equal(previous,0);
});

test('drawn fragments wake only once on contact and stop hitting after fading',()=>{
  const keys=['document','matchMedia','devicePixelRatio','ResizeObserver','requestAnimationFrame'],saved=Object.fromEntries(keys.map(k=>[k,globalThis[k]])),random=Math.random;
  let click,next,now=performance.now(),hits=0,canHit=false,latest=[],active=true;
  try{
    globalThis.document={hidden:false,getElementById:()=>({addEventListener:(_,fn)=>{click=fn;}})};
    globalThis.matchMedia=()=>({matches:false});globalThis.devicePixelRatio=1;
    globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=fn=>{next=fn;return 1;};Math.random=()=>.25;
    const ctx={setTransform(){},clearRect(){},fillRect(){},fillText(){}},canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
    createSignalRipple(canvas,{onFrame:cells=>latest=cells,onReach:()=>{if(!canHit)return false;hits++;return true;},isActive:()=>active});
    const press=()=>{click({button:0,target:{closest:()=>null},clientX:640,clientY:360});now=performance.now();};
    const step=()=>{now+=50;next(now);};
    press();for(let i=0;i<8;i++)step();assert.equal(hits,0);
    assert(latest.length>1000,'crests have a visible ribbon of characters');
    assert(latest.every(cell=>Number.isInteger(cell.row)&&Number.isInteger(cell.col)));
    assert.equal(new Set(latest.map(cell=>`${cell.row}:${cell.col}`)).size,latest.length,'one fragment per character cell');
    const grid=characterViewport(1280,720),occupied=new Set(latest.map(cell=>`${cell.row}:${cell.col}`));
    let eligible=0,filled=0,trough=0,troughFilled=0;
    for(let row=-Math.ceil(grid.top/grid.ch);row<74;row++)for(let col=0;col<grid.columns;col++) {
      const radius=Math.hypot((col+.5)*grid.cw-640,grid.top+(row+.5)*grid.ch-360);
      if(radius>=195&&radius<=225){eligible++;if(occupied.has(`${row}:${col}`))filled++;}
      if(radius>=145&&radius<=160){trough++;if(occupied.has(`${row}:${col}`))troughFilled++;}
    }
    assert(filled/eligible>.6,'primary crest is continuous enough to read as a wave');
    assert(troughFilled/trough<.3,'no second crest is left behind the broad wave');
    assert(latest.every(cell=>Math.hypot((cell.col+.5)*grid.cw-640,grid.top+(cell.row+.5)*grid.ch-360)>40),'tails leave an empty center');
    canHit=true;for(let i=0;i<90;i++)step();assert.equal(hits,1);
    assert.equal(canvas.dataset.waves,'0');
    assert.deepEqual(latest,[]);
    canHit=false;press();for(let i=0;i<85;i++)step();
    canHit=true;for(let i=0;i<10;i++)step();assert.equal(hits,1,'faded fragments cannot wake her');
    press();step();active=false;step();assert.deepEqual(latest,[],'pausing removes fragments from a held pose');
    active=true;for(let i=0;i<4;i++)press();step();assert.equal(canvas.dataset.waves,'3','rapid clicks retain at most three waves');
  }finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;Math.random=random;}
});

test('the site identifies as a game portfolio and offers its game card collection', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert(html.includes("<title>Aster's Station</title>"));
  assert(html.includes('aria-label="Aster’s Station"') && html.includes('<span data-ascii-run>Station</span>') && html.includes('id="open-pack"'));
  assert(!html.includes('交互作品集') && !html.includes('Interactive portfolio'));
  assert(!html.includes('Visual placeholder'));
});
test('homepage character uses the agreed settings and travels from right toward the left edge', async () => {
  const data = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-home.json.gz', import.meta.url))));
  assert.deepEqual(data.settings, { speed: 1, strength: 0, center: .5, radius: .82, lensSpace: 'screen' });
  assert.equal(data.fps, 30); assert.equal(data.duration, 11.4);
  assert(data.frames.length >= 342);
  const ink = time => data.frames[characterFrame(time,data)].join('').replace(/ /g,'').length;
  assert(ink(.5) > 0 && ink(.5) < 250, 'entry should visibly type rather than pop in');
  assert(ink(2) > ink(.5) * 3, 'slower entry must still form the moving character');
  assert(ink(10) > 1500 && ink(10) > ink(2) * 2, 'the unmagnified final character must be complete and substantially denser than its early reveal');
  for (const frame of data.frames) { assert.equal(frame.length, 74); assert(frame.every(row => typeof row === 'string' && row.length === 220)); }
  assert.equal(characterFrame(-1, data), 0);
  assert.equal(characterFrame(100, data), data.frames.length - 1);
  function centroid(time) {
    let sum = 0, count = 0;
    for (const row of data.frames[characterFrame(time, data)]) for (let x = 0; x < row.length; x++) if (row[x] !== ' ') { sum += x; count++; }
    assert(count > 0); return sum / count;
  }
  assert(centroid(2) > 160);
  assert(centroid(2) > centroid(5)); assert(centroid(5) > centroid(7));
});

test('new actions defer the shared lens to the screen and contain only trimmed, full ASCII frames', async () => {
  const data = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-actions.json.gz', import.meta.url))));
  assert.deepEqual(data.settings, { speed: 1, strength: 0, center: .5, radius: .82, lensSpace: 'screen' });
  assert.deepEqual(Object.keys(data.clips), ['idle', 'stretch', 'rest', 'right', 'sleep', 'curious']);
  assert.equal(data.clips.sleep.duration, 9);
  assert.equal(data.clips.curious.duration, 10);
  for (const clip of Object.values(data.clips)) {
    assert(clip.source.start >= 0 && clip.duration <= 10);
    assert.equal(clip.duration, clip.frames.length / clip.fps);
    for (const frame of clip.frames) {
      assert.equal(frame.length, 74);
      assert(frame.every(row => typeof row === 'string' && row.length === 220));
    }
    assert(new Set(clip.frames.map(frame => frame.join(''))).size > 30, 'each action must move');
  }
});

test('idle selection includes every action and never repeats the previous one', () => {
  const seen = new Set();
  for (const previous of ['', 'stretch', 'rest', 'right', 'sleep', 'curious', 'left', 'observe', 'tilt', 'climb', 'emerge']) for (let i = 0; i < 100; i++) {
    const next = pickIdleAction(previous, i / 100);
    assert.notEqual(next, previous); seen.add(next);
  }
  assert.deepEqual([...seen].sort(), ['climb', 'curious', 'emerge', 'left', 'observe', 'rest', 'right', 'sleep', 'stretch', 'tilt']);
});

test('action positions change without clipping characters or changing row dimensions', async () => {
  const data = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-actions.json.gz', import.meta.url))));
  const columns = characterViewport(1440, 860).columns;
  const contact = Math.max(...data.clips.right.frames.flat().map(row => row.trimEnd().length));
  for (const [action, clip] of Object.entries(data.clips)) {
    for (const previous of [0, .04, .3, .7, .96, 1]) for (const random of [0, .4, .99]) {
      const position = pickCharacterPosition(action, previous, random);
      if (action === 'right') assert.equal(position, 1, 'wall contact must not get a random offset');
      else {assert(position>=.82,'ordinary actions stay close to the right edge');assert(Math.abs(position-previous)>=.079,'switching actions retains a small change of position');}
      const bounds = clipBounds(clip);
      for (const frame of clip.frames) {
        const moved = placeCharacter(frame, characterOrigin(action, 0, position, columns, contact, bounds), columns);
        assert(moved.every(row => row.length === columns));
        assert.equal(moved.join('').replace(/ /g, '').length, frame.join('').replace(/ /g, '').length);
      }
    }
  }
  const before = placeCharacter(['   ABC      '], 0), after = placeCharacter(['   ABC      '], 3);
  assert.deepEqual(transitionRows(before, after, 0), before);
  assert.deepEqual(transitionRows(before, after, 2), after);
});

test('both contact poses reach the actual viewport edges at desktop aspect ratios', async () => {
  const entry = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-home.json.gz', import.meta.url))));
  const actions = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-actions.json.gz', import.meta.url))));
  const right = actions.clips.right, contact = Math.max(...right.frames.flat().map(row => row.trimEnd().length));
  for (const [width, height] of [[1024, 728], [1440, 860], [1920, 1040], [2560, 1000]]) {
    const {columns, cw, ch, top} = characterViewport(width, height);
    assert(top >= 0 && ch * 74 <= height + .001);
    assert(Math.abs(columns * cw - width) < .001);
    const leftFrame = placeCharacter(entry.frames[210], characterOrigin('intro', 7, 0, columns, contact), columns);
    assert(leftFrame.some(row => row[0] !== ' '), 'left fingertips must meet x = 0');
    const rightFrame = placeCharacter(right.frames[54], characterOrigin('right', 1.8, 0, columns, contact), columns);
    assert(rightFrame.some(row => row.at(-1) !== ' '), 'right fingertips must meet x = viewport width');
    for (const t of [0, 1, 3, 4.1]) assert.equal(characterOrigin('intro', t, 0, columns, contact), columns - 220);
    assert(characterOrigin('intro', 5, 0, columns, contact) > 0);
    assert(characterOrigin('intro', 5, 0, columns, contact) < columns - 220);
    for (const t of [5.75, 7, 9]) assert.equal(characterOrigin('intro', t, 0, columns, contact), 0);
    for (const t of [0, .8, 1.8, 2.1]) assert.equal(characterOrigin('right', t, 40, columns, contact), columns - contact);
  }
});

test('transition erases old characters and types each moving row from left to right', () => {
  const old = Array(74).fill('ABCD        '), next = Array(74).fill('    WXYZ1234');
  assert.deepEqual(transitionRows(old, next, 0), old);
  assert.deepEqual(transitionRows(old, next, 2), next);
  const erasing = transitionRows(old, next, .08);
  assert(erasing.every(row => row.trim().length < 4 && row.trim().length > 0));
  const typing = transitionRows(old, next, .55);
  assert(new Set(typing).size > 1, 'rows must use different speeds');
  assert(typing.every(row => /^    W[X]?[Y]?[Z]?[1]?[2]?[3]?[4]? *$/.test(row)));
  const moved = next.map(row => '  ' + row.slice(0, -2));
  assert(transitionRows(old, moved, .55).every(row => row.startsWith('      W')), 'typing must follow the current moving frame');
});

test('character keeps playing after entry, cycles actions, and freezes while paused or away', async () => {
  const saved = Object.fromEntries(['fetch', 'document', 'devicePixelRatio', 'ResizeObserver', 'requestAnimationFrame'].map(key => [key, globalThis[key]]));
  const random = Math.random;
  let callback, now = performance.now();
  try {
    globalThis.fetch = async url => new Response(await readFile(new URL('../dist/' + url, import.meta.url)));
    globalThis.document = { hidden: false }; globalThis.devicePixelRatio = 1;
    globalThis.ResizeObserver = class { constructor(resize) { this.resize = resize; } observe() { this.resize(); } };
    globalThis.requestAnimationFrame = next => { callback = next; };
    Math.random = () => 0;
    let renderedRows = [],drawCalls=[];
    const context = { clearRect() { renderedRows = [];drawCalls=[]; }, fillText(row,x,y) { renderedRows.push(row);drawCalls.push({text:row,x,y}); }, fillRect() {}, setTransform() {} };
    const canvas = { dataset: {}, clientWidth: 1280, clientHeight: 720, getContext: () => context };
    const presentations = [];
    let titleComplete=false;
    const onPresent = () => presentations.push({ elapsed: Number(canvas.dataset.elapsed), ink: /\S/.test(renderedRows.join('')) });
    const player = await createCharacter(canvas, { onPresent,canPlay:()=>titleComplete });
    assert.equal(presentations.length, 0, 'initial rendering must not reveal the title before entry');
    const step = (delta = 100) => { now += delta; callback(now); };
    now = performance.now();
    for (let i = 0; i < 34; i++) step(1000 / 60);
    const heldFrames = [];
    for (let i = 0; i < 60; i++) { step(1000 / 60); heldFrames.push(canvas.dataset.frame); }
    assert.equal(new Set(heldFrames).size,1,'the first pose remains completely still throughout typing');
    assert.equal(+heldFrames.at(-1),65,'entry starts with a complete unanimated pose');
    assert.equal(+canvas.dataset.elapsed,0,'typing cannot consume the animation timeline');
    assert(heldFrames.every(frame => frame % 5 === 0));
    assert.equal(presentations.length, 0, 'entry waits for the entire first frame to finish typing');
    for (const freeze of ['pause', 'away', 'hidden']) {
      if (freeze === 'pause') player.setPaused(true);
      if (freeze === 'away') player.suspend(true);
      if (freeze === 'hidden') document.hidden = true;
      const before = canvas.dataset.elapsed;
      for (let i = 0; i < 20; i++) step();
      assert.equal(canvas.dataset.elapsed, before);
      assert.equal(presentations.length, 0, `${freeze} must not advance the presence event`);
      player.setPaused(false); player.suspend(false); document.hidden = false;
    }
    for (let i = 0; i < 10; i++) step();
    assert.equal(presentations.length, 1);
    assert(presentations[0].elapsed === 0 && presentations[0].ink, 'motion starts only after the first complete pose is drawn');
    for(let i=0;i<10;i++)step();
    assert.equal(+canvas.dataset.elapsed,0,'the complete pose also waits for the title to finish typing');
    titleComplete=true;
    player.replay(); now = performance.now();
    assert.equal(presentations.length, 1, 'replay waits for the next visible entry');
    const seen = new Set(), changes = [];
    for (let i = 0; i < 1200; i++) {
      step(); seen.add(canvas.dataset.action);
      if (changes.at(-1)?.action !== canvas.dataset.action) changes.push({ action: canvas.dataset.action, time: i / 10, position: canvas.dataset.position });
      else assert.equal(canvas.dataset.position, changes.at(-1).position, 'a pose must not slide while it plays');
    }
    assert(seen.has('intro') && seen.has('idle') && seen.has('stretch') && seen.has('rest'));
    assert.equal(presentations.length, 2, 'replay presents once; regular action changes must not repeat it');
    assert(changes[1].time < 9, 'entry should interrupt its original settling pose');
    for (let i = 1; i < changes.length; i++) if (changes[i].action !== 'right') assert.notEqual(changes[i].position, changes[i - 1].position);
    const stretch = changes.findIndex(change => change.action === 'stretch');
    assert(changes[stretch + 1].time - changes[stretch].time < 4.3, 'stretch types first, then exits at the main pose without waiting for recovery');
    const idleWait=changes[stretch].time-changes[stretch-1].time;
    assert(idleWait>=7&&idleWait<=11,'standing idle plays fully, then changes activity within the shorter wait');
    Math.random = () => .29;
    const newActions = new Set();
    let previousAction=canvas.dataset.action;
    for (let i = 0; i < 1200; i++) {
      step(); newActions.add(canvas.dataset.action);
      assert.equal(canvas.dataset.frame % 5, 0, 'new actions must use the same held-frame cadence');
      if (['sleep', 'curious'].includes(canvas.dataset.action) && canvas.dataset.action!==previousAction) {
        assert.equal(canvas.dataset.transition, 'true', 'new actions must enter through deletion and typing');
      }
      if(canvas.dataset.transition==='true')assert.equal(+canvas.dataset.elapsed,0,'every new pose must finish typing before its animation clock advances');
      previousAction=canvas.dataset.action;
    }
    assert(newActions.has('sleep') && newActions.has('curious'));
    for(let i=0;i<1200 && !(canvas.dataset.action==='sleep' && Number(canvas.dataset.elapsed)>2);i++)step();
    const sleepPosition=canvas.dataset.position,sleepBounds=player.getSleepBounds();
    assert(sleepBounds?.width>0 && sleepBounds?.height>0);
    player.lookAt({x:1000,y:10});step();
    assert.equal(canvas.dataset.action,'sleep');assert.equal(canvas.dataset.gaze,'none','mouse motion must not interrupt sleeping');
    const pristine=renderedRows.join(''),font=context.font,pose=canvas.dataset.frame,revision=Number(canvas.dataset.revision);
    const row=renderedRows.findIndex(line=>line.trim()),col=renderedRows[row].search(/\S/),grid=characterViewport(1280,720);
    assert.equal(font,`700 ${grid.cw/.6}px "Courier New",monospace`,'the character retains its original clear glyph size');
    player.setRipple([{row,col,char:'X',opacity:.8,block:true,shift:1,colour:1}]);
    assert.equal(context.font,font,'fragments use the character font');assert.equal(canvas.dataset.frame,pose);
    assert(Number(canvas.dataset.revision)>revision,'held source poses still redraw during interference');
    assert.notEqual(renderedRows.join(''),pristine);
    player.setRipple([]);assert.equal(renderedRows.join(''),pristine,'clearing the wave restores the original signal');
    const hits=renderedRows.flatMap((line,row)=>[...line].flatMap((char,col)=>char.trim()?[{row,col,char:'X',opacity:.8,block:false,head:true,dx:1,dy:.5,colour:1}]:[]));
    player.setRipple(hits);
    const displaced=Number(canvas.dataset.displaced);
    assert(displaced>0&&displaced<=300&&displaced<=hits.length*.45,'only a bounded subset can leave the figure');
    player.setRipple([]);
    assert.equal(renderedRows.join('').replace(/\s/g,'').length,pristine.replace(/\s/g,'').length,'each original glyph is drawn once, with no ghost duplicate');
    assert(Number(canvas.dataset.displaced)>0,'glyphs return after the wave passes, not instantly');
    step();step();player.setRipple([]);
    const moving=drawCalls.find(call=>call.text.length===1&&Math.abs(call.x/grid.cw-Math.round(call.x/grid.cw))>.05);
    assert(moving,'a pushed glyph leaves its original column');
    player.setRipple(hits);player.setRipple([]);
    assert(drawCalls.some(call=>call.text===moving.text&&call.x===moving.x&&call.y===moving.y),'repeated hits do not snap a returning glyph home');
    player.setPaused(true);const frozenScatter={...canvas.dataset};
    for(let i=0;i<10;i++)step();assert.deepEqual(canvas.dataset,frozenScatter,'pause freezes displacement too');
    player.setPaused(false);
    for(let i=0;i<21;i++)step();
    assert.equal(Number(canvas.dataset.displaced),0,'scatter settles even after the ripple has ended');
    assert.equal(player.touch({x:0,y:0},{x:0,y:0}),false);
    const contactRow=renderedRows.findIndex(line=>line.trim()),contactCol=renderedRows[contactRow].search(/\S/);
    const hit={x:(contactCol+.5)*grid.cw,y:grid.top+(contactRow+.5)*grid.ch};
    assert.equal(player.touch(hit,hit),true);
    assert.equal(canvas.dataset.action,'sleep');assert.equal(canvas.dataset.sampleTime,'2.60');
    assert.equal(canvas.dataset.position,sleepPosition,'waking must keep the sleeper in place');
    assert.equal(player.getSleepBounds(),null);assert.equal(player.wake(),false);
    Math.random = () => .5;
    player.replay(); now = performance.now();
    for (let i = 0; i < 100 && canvas.dataset.action === 'intro'; i++) step();
    assert.equal(canvas.dataset.action, 'idle');
    Math.random = () => 0;
    let lastFrame = canvas.dataset.frame, lastDrawing = renderedRows.join(''), typedDuringHold = false;
    for (let i = 0; i < 60; i++) {
      step(1000 / 60);
      const drawing = renderedRows.join('');
      if (canvas.dataset.frame === lastFrame && drawing !== lastDrawing) typedDuringHold = true;
      lastFrame = canvas.dataset.frame; lastDrawing = drawing;
    }
    assert(typedDuringHold, 'deletion and typing should continue while the pose is held');
    player.lookAt({x:1000,y:10});step();
    assert.equal(canvas.dataset.gaze,'none','the original standing idle plays first');
    for(let i=0;i<30;i++)step();
    assert.equal(canvas.dataset.gaze,'none','an old pointer event must not start a transition that immediately expires');
    for(let i=0;i<25;i++){player.lookAt({x:1000,y:10});step();}
    assert.notEqual(canvas.dataset.gaze,'none');
    const heldGaze=canvas.dataset.frame;
    for(let i=0;i<25;i++){step(1000/60);assert.equal(canvas.dataset.frame,heldGaze,'a reached gaze does not replay its blink');}
    const smoothFrames=[];
    player.lookAt({x:-10000,y:grid.top+24*grid.ch});
    for(let i=0;i<55;i++){step(1000/60);smoothFrames.push(Number(canvas.dataset.frame));}
    assert(new Set(smoothFrames).size>=8&&smoothFrames.some(frame=>frame%5!==0),'turns retain source frames between the five-frame animation steps');
    for(const [name,x] of [['left',-10000],['right',10000]]) {
      const before=Number(canvas.dataset.sampleTime);
      player.lookAt({x,y:grid.top+24*grid.ch});step(1000/60);
      assert.equal(canvas.dataset.gaze,name);
      assert(Math.abs(Number(canvas.dataset.sampleTime)-before)<1,'retargeting stays near the current pose instead of seeking the target');
      assert.equal(canvas.dataset.transition,'false','retargeting must not erase and retype the character');
    }
    assert(player.snap());now=performance.now();
    for(let i=0;i<50&&!(canvas.dataset.action==='idle'&&+canvas.dataset.elapsed>=3.6);i++)step();
    player.lookAt({x:1000,y:10});step();
    const gazePosition=canvas.dataset.position;
    for(let i=0;i<49;i++)step();
    assert.equal(canvas.dataset.gaze,'none','stationary mouse gives priority back to the idle clip');
    assert.equal(canvas.dataset.position,gazePosition,'looking does not relocate a standing character');
    player.lookAt({x:1000,y:10});step();assert.notEqual(canvas.dataset.gaze,'none');
    player.setPaused(true);player.lookAt(null);step();player.setPaused(false);for(let i=0;i<9;i++)step();
    assert.equal(canvas.dataset.gaze,'none','leaving while paused clears the old target');
    for(let i=0;i<100&&canvas.dataset.action==='idle';i++){player.lookAt({x:50,y:50});step();}
    assert.notEqual(canvas.dataset.action,'idle','pointer movement cannot postpone the next idle activity');
    assert.equal(canvas.dataset.gaze,'none');
    for (const freeze of ['pause', 'away', 'hidden']) {
      if (freeze === 'pause') player.setPaused(true);
      if (freeze === 'away') player.suspend(true);
      if (freeze === 'hidden') document.hidden = true;
      const before = { ...canvas.dataset };
      for (let i = 0; i < 20; i++) step();
      assert.deepEqual(canvas.dataset, before);
      player.setPaused(false); player.suspend(false); document.hidden = false;
    }
    player.replay(); assert.equal(canvas.dataset.action, 'intro'); assert.equal(canvas.dataset.elapsed, '0.00'); assert.equal(canvas.dataset.position, 0);
    assert.equal(presentations.length, 3);
    await createCharacter(canvas, { paused: true, onPresent });
    assert.equal(presentations.length, 4, 'reduced-motion idle can present immediately when already drawn');
    assert(presentations.at(-1).ink);
    const still = { ...canvas.dataset }; step();
    assert.equal(still.action, 'idle'); assert.deepEqual(canvas.dataset, still);
  } finally {
    for (const [key, value] of Object.entries(saved)) if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    Math.random = random;
  }
});

test('CRT refresh increases real sampling resolution in two continuous scanning passes', () => {
  assert.deepEqual(refreshState(-1), {low:.22, high:.5, scan:0, active:true});
  assert.equal(refreshState(.374).low, .22);
  assert(refreshState(.374).scan > .49 && refreshState(.374).scan < .51);
  const before = refreshState(.75 - .00001), after = refreshState(.75);
  assert.equal(before.high, after.low); assert(before.scan > .999); assert.equal(after.scan, 0);
  assert.deepEqual(refreshState(1.8), {low:1, high:1, scan:1, active:false});
  assert.deepEqual(refreshState(0, true), refreshState(50));
  for (let time=0;time<3;time+=.01) { const s=refreshState(time); assert(s.low<=s.high && s.scan>=0 && s.scan<=1); }
});

test('monitor controls and navigation replace the old browsing and draw controls', async () => {
  const html=await readFile(new URL('../dist/index.html', import.meta.url),'utf8');
  for(const id of ['power','motion','refresh-screen','screen','games','about','contact','scroll-journey','world-plane']) assert(html.includes('id="'+id+'"'));
  assert(!html.includes('id="process"')&&!html.includes('href="#process"'));
  assert(!html.includes('id="draw"') && !html.includes('id="explore-scroll"'));
  assert(!html.includes('抽一张作品卡') && !html.includes('浏览游戏'));
  assert(!html.includes('data-work='));
});

test('sleep and resting loops stay within their calm poses before resuming the source clip', () => {
  for(const [action,duration,hold,start,end] of [['sleep',9,18,.25,1.55],['rest',4.666,12,1.1,3.3]]) {
    const total=actionDuration(action,duration,hold), extension=total-duration;
    assert(extension>=hold);
    let previous=actionTime(action,0,duration,hold);
    for(let elapsed=.01;elapsed<total;elapsed+=.01) {
      const time=actionTime(action,elapsed,duration,hold);
      assert(Math.abs(time-previous)<.011,'loop must not jump at either boundary'); previous=time;
      if(elapsed>end && elapsed<end+extension) assert(time>=start-.001 && time<=end+.001);
    }
    assert.equal(actionTime(action,total,duration,hold),duration-1/30);
  }
  assert(actionTime('idle',16,3.566,20)<3.566);
});

test('refresh changes glyphs within the silhouette and restores every original character', () => {
  const rows=Array(74).fill('    MMMW@@##++==..    '), state={...refreshState(.3),tick:4};
  const changed=signalRows(rows,state);
  assert.notDeepEqual(changed,rows);
  assert.notDeepEqual(changed,signalRows(rows,{...state,tick:5}));
  changed.forEach((line,y)=>[...line].forEach((char,x)=>assert.equal(char===' ',rows[y][x]===' ')));
  assert.deepEqual(signalRows(rows,{...refreshState(2),tick:20}),rows);
});

test('restored scrolling uses a continuous curve and returns flat after two seconds',()=>{
  assert.deepEqual(scrollPose(-100,800,4000),{travel:0,progress:0});
  assert.deepEqual(scrollPose(5000,800,4000),{travel:3200,progress:1});
  assert.equal(isScrollActive(1999,0),true); assert.equal(isScrollActive(2000,0),false);
  assert.equal(isScrollActive(100,0,true),false);
  assert.deepEqual(pagePoint(400,800,0),{y:400,z:0,angle:0,stretch:1,widen:1});
  let previous=pagePoint(-800,800,1);
  for(let y=-799;y<=1600;y++) {const point=pagePoint(y,800,1);assert(Math.abs(point.angle-previous.angle)<.3);assert(Math.abs(point.y-previous.y)<2);assert(point.stretch>0);previous=point;}
  const path=surfacePath(1000,800,1400,4000,1); assert(path.startsWith('M')&&path.endsWith('Z')&&!/NaN|Infinity/.test(path));
  assert(pagePoint(800,800,1).angle>55);
});
