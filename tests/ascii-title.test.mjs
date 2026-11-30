import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsciiTitle } from '../dist/ascii-title.js';

async function withTitle(check, {reduced = false, compact = false, speed=1, fontsPending = false, noContext = false, onCursors=null,avoidCharacter=false,colourTyping=false,repeatEvery=0,fontCycle=false} = {}) {
  const names = ['document', 'devicePixelRatio', 'getComputedStyle', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance','setTimeout','clearTimeout'];
  const saved = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  let now = 1000, sequence = 0, marks = [], draws = 0, resize, resolveFonts, maskDraw;
  let projection = (x, y) => ({x: 450 + x, y: 250 + y});
  const frames = new Map(), listeners = new Map(), samples = [],timers=new Map(),blocks=[];
  const fonts = new Promise(resolve => { resolveFonts = resolve; });
  const heading = {offsetWidth: 150, offsetHeight: 65, append() {}};
  const suffix = {offsetLeft: 82, offsetTop: 3, offsetParent: heading};
  const run = (text, x, y, size, parent = heading, category = false) => ({
    textContent: text, offsetLeft: x, offsetTop: y, offsetWidth:text.length*size*.5,offsetHeight: size, offsetParent: parent,
    closest: () => category, style: {fontStyle: 'normal', fontWeight: category ? '650' : '800',
      fontSize: `${size}px`, fontFamily: 'Syne', letterSpacing: 'normal', color: 'transparent', visibility: 'hidden'}
  });
  const runs = [run('Aster', 0, 0, 30), run('’', 0, 0, 18, suffix), run('s', 12, 0, 18, suffix),
    run('Game', 0, 45, 12, heading, true), run('Portfolio', 31, 45, 12, heading, true)];
  heading.querySelectorAll = () => runs;
  const output = {setTransform() {}, clearRect() { marks = [];blocks.length=0; draws++; },
    fillRect(x,y,width,height){blocks.push({x,y,width,height,colour:this.fillStyle});},
    fillText(text, x, y) { marks.push({text, x, y, colour: this.fillStyle, alpha: this.globalAlpha, font: this.font}); }};
  const metrics=font=>{const size=parseFloat(font.match(/([\d.]+)px/)[1]);return {size,factor:font.includes('Syne')?.5:font.includes('Barlow')?.38:font.includes('Georgia')?.64:font.includes('Courier New')?.72:.56};};
  const ink = {clearRect() {}, measureText(text) { const {size,factor}=metrics(this.font);
    return {width:text.length*size*factor,fontBoundingBoxAscent: size * .8, fontBoundingBoxDescent: size * .2}; },
    fillText(text, x, baseline) {
      const {size,factor}=metrics(this.font);
      maskDraw = {text, x, y: baseline - size * .8, width: text.length * size * factor, height: size, fill: this.fillStyle, font: this.font};
      samples.push(maskDraw);
    },
    getImageData() {
      const data = new Uint8ClampedArray(mask.width * mask.height * 4), box = maskDraw;
      for (let y = 0; y < mask.height; y++) for (let x = 0; x < mask.width; x++)
        if (x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height) data[(y * mask.width + x) * 4 + 3] = 255;
      return {data};
    }
  };
  const mask = {getContext: () => ink}, canvas = {style: {}, dataset: {}, getContext: () => noContext ? null : output};
  const globals = {
    document: {hidden: false, fonts: {ready: fonts}, createElement: tag => tag === 'canvas' ? mask : {
      style: {}, setAttribute() {}, getBoundingClientRect() {
        const point = projection(parseFloat(this.style.left) + 10, parseFloat(this.style.top) + 10);
        return {left: point.x, top: point.y, width: 0, height: 0};
      }
    }, addEventListener: (name, callback) => listeners.set(name, callback)},
    devicePixelRatio: 2, getComputedStyle: element => element.style,
    ResizeObserver: class {constructor(callback) { resize = callback; } observe() {}},
    requestAnimationFrame: callback => { frames.set(++sequence, callback); return sequence; },
    cancelAnimationFrame: id => frames.delete(id), performance: {now: () => now},
    setTimeout(fn,ms){const id=++sequence;timers.set(id,{fn,due:now+ms});return id;},clearTimeout:id=>timers.delete(id)
  };
  try {
    for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, {value, configurable: true, writable: true});
    const control = createAsciiTitle(canvas, heading, {reduced,compact,speed,onCursors,avoidCharacter,colourTyping,repeatEvery,fontCycle});
    async function ready() { resolveFonts(); await fonts; await Promise.resolve(); }
    if (!fontsPending) await ready();
    await check({control, canvas, heading, samples, ready,blocks,runs,
      project: point => projection(point.x, point.y), setProjection(value) { projection = value; },
      get marks() { return marks; }, get draws() { return draws; }, get pending() { return frames.size; },
      get timers(){return timers.size;},
      step(ms = 100) { now += ms;for(const[id,timer]of [...timers])if(timer.due<=now){timers.delete(id);timer.fn();}const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(now)); },
      hidden(value) { globals.document.hidden = value; listeners.get('visibilitychange')?.(); },
      resize() { resize(); }
    });
  } finally {
    for (const [name, descriptor] of Object.entries(saved)) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
  }
}

test('a paused first reveal can show the complete statement without starting an animation',async()=>{
  await withTitle(title=>{
    title.control.setPaused(true);title.control.reveal(true);
    assert(title.control.complete);assert(title.marks.length>0);assert.equal(title.pending,0);
    const count=title.marks.length;
    title.control.setPaused(false);title.control.reveal();title.step();
    assert.equal(title.marks.length,count,'resuming does not replay the statement');
    assert.equal(title.pending,0);
  });
});

test('projected flights hand off to carets drawn beside the glyphs on the same canvas',async()=>{
  for(const compact of [false,true]){
    let flights=[];
    await withTitle(title=>{
      title.control.reveal();title.step();title.step();
      assert(flights.length>4);assert.equal(title.marks.length,0);
      assert(flights.every(flight=>flight.target.x>=450&&flight.target.y>=250));
      for(const flight of flights){
        assert.deepEqual(flight.corners[0],flight.target);
        assert.equal(flight.corners[1].x-flight.target.x,compact?2:3);
        assert.equal(flight.corners[3].y-flight.target.y,compact?3:5,'compact flight height must match its landed character cell');
      }
      const firstSeed=flights[0].seed;
      title.control.setActive(false);assert.deepEqual(flights,[]);
      title.control.setActive(true);assert(flights.length>0);
      for(let i=0;i<12;i++)title.step();
      assert.deepEqual(flights,[],'landed cursors leave the screen-space overlay');assert(title.marks.length>0);assert(title.blocks.length>4);
      for(const block of title.blocks){
        const rowInk=title.marks.filter(mark=>Math.abs(mark.y-block.y-block.height/2)<.1);
        assert.equal(block.x,rowInk.at(-1).x+(compact?2:3),'each caret meets the last visible glyph exactly');
        assert.equal(block.height,compact?3:5);
      }
      const local=title.blocks.map(({x,y})=>({x,y}));
      title.setProjection((x,y)=>({x:300+(x*.82+y*.2)/(1+x*.001),y:100+(y*.9-x*.13)/(1+x*.001)}));
      title.control.setActive(false);assert.equal(title.blocks.length,0);
      title.control.setActive(true);assert.deepEqual(title.blocks.map(({x,y})=>({x,y})),local,'perspective cannot offset a caret from its own glyph canvas');
      title.control.setPaused(true);assert.equal(title.blocks.length,0);title.control.setPaused(false);
      for(let i=0;i<12;i++)title.step();
      assert.equal(title.blocks.length,0,'local carets disappear once their rows are complete');
      assert.equal(title.canvas.dataset.following,'0');
      title.control.reset();title.control.reveal();title.step();
      assert.notEqual(flights[0].seed,firstSeed);
      title.control.setReduced(true);assert.deepEqual(flights,[]);
    },{compact,onCursors:value=>{flights=value;}});
  }
});

test('flight endpoints preserve all four caret corners through perspective and sparse row gaps',async()=>{
  let flights=[];
  await withTitle(title=>{
    title.runs[1].offsetLeft=34;
    title.setProjection((x,y)=>{const z=1+x*.003+y*.001;return {x:300+(x*.82+y*.2)/z,y:100+(y*.9-x*.13)/z};});
    title.resize();title.control.reveal();title.step();
    const initial=flights.map(flight=>({...flight}));
    title.control.setReduced(true);
    for(const flight of initial){
      const first=title.marks.find(mark=>Math.abs(mark.y-(flight.row+.5)*5)<.1);
      const expected=[[0,0],[3,0],[3,5],[0,5]].map(([x,y])=>title.project({x:first.x+x,y:flight.row*5+y}));
      flight.corners.forEach((point,i)=>assert(Math.hypot(point.x-expected[i].x,point.y-expected[i].y)<1e-8));
    }
    title.control.setReduced(false);title.control.retype();
    for(let i=0;i<14;i++)title.step();
    for(const block of title.blocks){
      const last=title.marks.filter(mark=>Math.abs(mark.y-block.y-block.height/2)<.1).at(-1);
      assert.equal(block.x,last.x+3,'gaps between letters cannot pull the caret away from the last visible glyph');
    }
  },{onCursors:value=>{flights=value;}});
});

test('changing a game name rebuilds its ASCII mask and replays the coloured entrance',async()=>{
  let flights=[];
  await withTitle(title=>{
    title.control.reveal();for(let i=0;i<26;i++)title.step();
    assert.equal(title.canvas.dataset.phase,'done');
    title.runs[0].textContent='Poke Night';title.control.retype();
    assert.equal(title.canvas.dataset.phase,'typing');assert.equal(title.marks.length,0);
    assert(title.samples.some(sample=>sample.text==='Poke Night'));const seed=flights[0].seed;
    for(let i=0;i<14;i++)title.step();assert(title.blocks.length>0);assert(title.marks.some(mark=>mark.colour==='#102218'));
    title.runs[0].textContent='Time Assassin';title.control.retype();
    assert(title.samples.some(sample=>sample.text==='Time Assassin'));assert.notEqual(flights[0].seed,seed);
    title.control.setReduced(true);title.control.retype();assert.equal(title.canvas.dataset.phase,'done');assert.deepEqual(flights,[]);
  },{compact:true,colourTyping:true,onCursors:value=>{flights=value;}});
});

test('title waits for the font and explicit reveal, then draws only small ASCII glyphs', async () => {
  await withTitle(async title => {
    assert.equal(title.samples.length, 0); assert.equal(title.marks.length, 0); assert.equal(title.pending, 0);
    await title.ready();
    assert.equal(title.samples.length, 5);
    assert(title.samples.every(sample => sample.fill === '#fff' && sample.font.includes('Syne')), 'hidden DOM colour must not create a black or transparent mask');
    assert.equal(title.samples[1].x - title.samples[0].x, 82, 'nested offsets must retain the raised suffix position');
    assert(Math.abs(title.samples[1].y - title.samples[0].y - 3) < 1e-9);
    assert.equal(title.marks.length, 0, 'font readiness alone must not reveal the title');
    title.control.reveal(); for (let i = 0; i < 26; i++) title.step();
    assert(title.marks.length > 150);
    assert(title.marks.every(mark => /^[\x21-\x7e]$/.test(mark.text) && mark.font.startsWith('700 5px ')), 'never draw original solid title text to the visible canvas');
    assert.deepEqual(new Set(title.marks.map(mark => mark.colour)), new Set(['#fffbea', '#f2f7ff']));
    assert.equal(title.canvas.dataset.phase, 'done'); assert.equal(title.pending, 0);
  }, {fontsPending: true});
});

test('every occupied row types left to right at a distinct pace and finishes within two and a half seconds', async () => {
  await withTitle(title => {
    title.control.reveal(); for (let i = 0; i < 13; i++) title.step();
    const partial = [...title.marks];
    assert(partial.length > 0); assert.equal(title.canvas.dataset.phase, 'typing');
    for (let i = 0; i < 12; i++) title.step();
    const completed = [...title.marks], rowYs = [...new Set(completed.map(mark => mark.y))], proportions = new Set();
    for (const y of rowYs) {
      const early = partial.filter(mark => mark.y === y), full = completed.filter(mark => mark.y === y);
      assert(early.length > 0 && early.length < full.length, 'each row must receive its own typing reveal');
      assert.deepEqual(early.map(mark => mark.x), full.slice(0, early.length).map(mark => mark.x), 'a row may not skip ahead to unrevealed glyphs');
      proportions.add(Math.round(early.length / full.length * 100));
    }
    assert(proportions.size > 2, 'rows must not share one straight wipe');
    assert.equal(title.canvas.dataset.phase, 'done'); assert.equal(title.pending, 0);
    const draws = title.draws; title.step(5000); title.control.reveal();
    assert.equal(title.draws, draws, 'completion and duplicate reveal must not start idle redraws');
  });
});

test('pause, offscreen and hidden states freeze progress without accumulating time', async () => {
  await withTitle(title => {
    title.control.reveal(); for (let i = 0; i < 5; i++) title.step();
    for (const toggle of [value => title.control.setPaused(value), value => title.control.setActive(!value), value => title.hidden(value)]) {
      const before = [...title.marks], draws = title.draws;
      toggle(true); assert.equal(title.pending, 0); title.step(5000);
      assert.deepEqual(title.marks, before); assert.equal(title.draws, draws);
      toggle(false); assert.equal(title.pending, 1); title.step(50);
      assert.equal(title.canvas.dataset.phase, 'typing', 'resuming must not catch up five seconds at once');
      assert(title.marks.length >= before.length);
    }
    for (let i = 0; i < 26; i++) title.step();
    assert.equal(title.canvas.dataset.phase, 'done'); assert.equal(title.pending, 0);
  });
});

test('resizing preserves progress, reset restarts it, and reduced motion completes without a loop', async () => {
  await withTitle(title => {
    title.control.reveal(); for (let i = 0; i < 13; i++) title.step();
    const before = title.marks.length;
    title.heading.offsetWidth += 30; title.resize();
    assert.equal(title.marks.length, before); assert.equal(title.canvas.style.width, '200px');
    title.control.reset(); assert.equal(title.marks.length, 0); assert.equal(title.pending, 0);
    title.control.reveal(); title.step(); assert(title.marks.length < before);
    title.control.setReduced(true);
    assert.equal(title.canvas.dataset.phase, 'done'); assert(title.marks.length > before); assert.equal(title.pending, 0);
    const completed = title.marks.length; title.resize(); assert.equal(title.marks.length, completed); assert.equal(title.pending, 0);
    title.control.reset(); assert.equal(title.marks.length, 0);
    title.control.reveal(); assert.equal(title.marks.length, completed); assert.equal(title.pending, 0);
  });
  await withTitle(title => {
    title.control.reveal(); assert(title.marks.length > 150); assert.equal(title.pending, 0);
  }, {reduced: true});
});

test('compact menu lettering stays inside its canvas and finishes without an idle loop', async () => {
  await withTitle(title => {
    finishTitle(title);
    assert(title.marks.length > 0);
    assert(title.marks.every(mark => mark.font === '700 3px "Courier New",monospace'));
    assert(title.marks.every(mark => mark.x >= 0 && mark.x < 170 && mark.y >= 0 && mark.y < 85));
    assert.equal(title.canvas.dataset.phase, 'done');
    assert.equal(title.pending, 0);
  }, {compact: true});
});

test('shared fractional character cells retain readable glyphs, fast typing, and resize caching',async()=>{
  await withTitle(title=>{
    const grid={cw:3.375,ch:5.625};
    title.control.setGrid(grid);assert.equal(title.marks.length,0,'grid readiness does not reveal the cue early');
    title.control.reveal();for(let i=0;i<4;i++)title.step();
    assert.equal(title.canvas.dataset.phase,'typing');assert(title.marks.length>0);
    const partial=title.marks.length;for(let i=0;i<4;i++)title.step();
    assert.equal(title.canvas.dataset.phase,'done');assert(title.marks.length>partial);
    assert(title.marks.every(mark=>mark.font==='700 5.625px "Courier New",monospace'));
    assert.equal(+title.canvas.dataset.cellWidth,grid.cw);assert.equal(+title.canvas.dataset.cellHeight,grid.ch);
    const draws=title.draws;title.control.setGrid(grid);assert.equal(title.draws,draws,'unchanged body cells do not rebuild every pose');
    title.control.setGrid({cw:2.25,ch:3.75});assert(title.marks.length>partial);assert.equal(title.canvas.dataset.phase,'done');
    assert(title.marks.every(mark=>mark.font==='700 3.75px "Courier New",monospace'));
    const regularCount=title.marks.length;
    title.control.setGrid({cw:.75,ch:1.25});
    assert(title.marks.length>regularCount*5,'subpixel cells retain the full lettering instead of overwriting adjacent rows');
    assert.equal(title.pending,0,'completed hints do not add a permanent animation loop');
  },{speed:3.5});
});

test('profile re-entry visibly types after activation while repeated sync and grid updates preserve progress',async()=>{
  await withTitle(title=>{
    const grid={cw:3.375,ch:5.625};
    title.control.setGrid(grid);title.control.reveal(true);
    assert(title.control.complete);
    title.control.setActive(false);title.control.retype();
    title.step(5000);assert.equal(title.marks.length,0);assert.equal(title.pending,0);
    title.control.setActive(true);
    for(let i=0;i<12;i++){
      title.control.setPaused(false);title.control.setActive(true);title.control.reveal();
      title.control.setGrid(grid);title.step();
    }
    const partial=title.marks.length;
    assert(partial>0);assert(!title.control.complete);assert.equal(title.canvas.dataset.phase,'typing');
    title.control.setGrid({cw:3.4,ch:5.65});
    assert(title.marks.length>0,'a new character grid preserves the in-progress reveal');
    for(let i=0;i<10;i++){title.control.reveal();title.control.setActive(true);title.step();}
    assert(title.control.complete);assert(title.marks.length>partial);assert.equal(title.pending,0);
  },{speed:1.3,colourTyping:true});
});

test('missing canvas support leaves a harmless control interface', async () => {
  await withTitle(title => {
    for (const method of ['reveal', 'reset', 'setPaused', 'setActive', 'setReduced', 'setRipple', 'setObstacle']) assert.doesNotThrow(() => title.control[method](true));
    assert.equal(title.pending, 0); assert.equal(title.draws, 0);
  }, {noContext: true});
});

test('contact launches individual glyphs that keep flying, fade away and return only after the character leaves',async()=>{
  await withTitle(title=>{
    finishTitle(title);const baseline=[...title.marks],point=title.project({x:28,y:14});
    const obstacle={x:point.x,y:point.y,width:20,height:20};
    title.control.setObstacle(obstacle);title.step();
    const first=[...title.marks];title.step();title.step();
    const moved=title.marks.filter((mark,i)=>mark.x!==baseline[i].x||mark.y!==baseline[i].y);
    assert(moved.length>0&&moved.length<baseline.length,'only touched characters fly away');
    assert.equal(title.marks.length,baseline.length);
    assert(title.marks.every((mark,i)=>mark.text===baseline[i].text&&mark.font===baseline[i].font));
    const directions=new Set();
    title.marks.forEach((mark,i)=>{
      if(first[i].x===baseline[i].x&&first[i].y===baseline[i].y)return;
      assert(Math.hypot(mark.x-first[i].x,mark.y-first[i].y)>15,'glyphs keep travelling while the obstacle stays still');
      directions.add(Math.round(Math.atan2(mark.y-baseline[i].y,mark.x-baseline[i].x)*10));
    });
    assert(directions.size>12,'nearby glyphs have separate flight directions instead of forming a rim');
    for(let i=0;i<16;i++)title.step();
    assert(title.marks.some(mark=>mark.alpha===0));
    assert(title.marks.every((mark,i)=>mark.alpha===0||mark.x===baseline[i].x&&mark.y===baseline[i].y),'no visible ring remains around the character');
    assert.equal(title.pending,0,'finished particles leave no idle animation loop');
    const draws=title.draws;title.control.setObstacle(obstacle);title.step();assert.equal(title.draws,draws);
    title.control.setObstacle(null);title.step();title.control.setPaused(true);
    const paused=[...title.marks];title.step(5000);assert.deepEqual(title.marks,paused);
    title.control.setPaused(false);for(let i=0;i<16;i++)title.step();
    assert.deepEqual(title.marks,baseline);assert.equal(title.canvas.dataset.avoiding,'0');assert.equal(title.pending,0);
  },{avoidCharacter:true});
});

test('left-wall contact sends nearby glyphs out through the side and reduced motion restores them',async()=>{
  await withTitle(title=>{
    finishTitle(title);const baseline=[...title.marks],point=title.project({x:28,y:14});
    title.control.setObstacle({x:point.x,y:point.y,width:20,height:20},'left');
    title.step(60);assert(title.marks.some((mark,i)=>mark.x<baseline[i].x));
    for(let i=0;i<16;i++)title.step();
    assert(title.marks.some(mark=>mark.x<0&&mark.alpha===0));
    assert(title.marks.some((mark,i)=>mark.x===baseline[i].x&&mark.alpha===baseline[i].alpha));
    title.control.setReduced(true);assert.deepEqual(title.marks,baseline);assert.equal(title.pending,0);
  },{avoidCharacter:true});
});

test('hint typing repeats on a quiet timer, shows coloured heads, and stops while hidden or paused',async()=>{
  await withTitle(title=>{
    finishTitle(title);const baseline=[...title.marks];
    assert.equal(title.pending,0);assert.equal(title.timers,1);
    const draws=title.draws;title.step(13000);assert.equal(title.draws,draws);
    title.step(1100);assert.equal(title.canvas.dataset.phase,'typing');assert(title.marks.length<baseline.length);
    for(let i=0;i<10;i++)title.step();assert(title.blocks.length>0,'the writing heads use coloured character blocks');
    for(let i=0;i<20;i++)title.step();assert.deepEqual(title.marks,baseline);assert.equal(title.blocks.length,0);assert.equal(title.pending,0);
    for(const toggle of [value=>title.control.setPaused(value),value=>title.control.setActive(!value),value=>title.hidden(value)]){
      toggle(true);assert.equal(title.timers,0);title.step(30000);assert.deepEqual(title.marks,baseline);
      toggle(false);assert.equal(title.timers,1);
    }
    title.control.setReduced(true);assert.equal(title.timers,0);title.step(30000);assert.deepEqual(title.marks,baseline);
  },{repeatEvery:14,colourTyping:true});
});

test('font cycling starts one second after the faster first reveal and never retypes the completed statement',async()=>{
  await withTitle(title=>{
    title.control.reveal();
    for(let i=0;i<9;i++)title.step();
    assert(!title.control.complete);assert.equal(title.timers,0);
    title.step();assert(title.control.complete);assert.equal(title.timers,1);assert.equal(title.pending,0);
    const first=[...title.marks],samples=title.samples.length,draws=title.draws;
    title.step(999);assert.equal(title.samples.length,samples);assert.equal(title.draws,draws);
    title.step(1);assert.equal(title.canvas.dataset.font,'Barlow,Arial,sans-serif');
    assert.equal(title.samples.length,samples+title.runs.length,'one font change rebuilds its mask once');
    assert.notDeepEqual(title.marks,first,'the alternate typeface must change the sampled glyph shapes');
    assert.equal(title.canvas.dataset.phase,'done');assert.equal(title.pending,0);
    for(const family of ['Georgia,serif','Arial,sans-serif','"Courier New",monospace','Syne,Arial,sans-serif']){
      title.step(1000);assert.equal(title.canvas.dataset.font,family);
      assert.equal(title.canvas.dataset.phase,'done');assert(title.control.complete);assert(title.marks.length>0);
      assert(title.marks.every(mark=>/^[\x21-\x7e]$/.test(mark.text)&&mark.font.includes('Courier New')),'visible output remains ASCII, not solid title text');
      assert.equal(title.pending,0);assert.equal(title.timers,1);
    }
    assert.deepEqual(title.marks,first,'returning to the first font restores the same complete mask');
  },{fontCycle:true,speed:2.6,repeatEvery:.05});
});

test('font timers wait for readiness and cancel on pause, inactivity, hidden documents, reduced motion and reset',async()=>{
  await withTitle(async title=>{
    title.control.reveal(true);assert.equal(title.timers,0);
    await title.ready();assert.equal(title.timers,1);
    for(const toggle of [value=>title.control.setPaused(value),value=>title.control.setActive(!value),value=>title.hidden(value)]){
      const font=title.canvas.dataset.font,marks=[...title.marks],samples=title.samples.length;
      toggle(true);assert.equal(title.timers,0);title.step(5000);
      assert.equal(title.canvas.dataset.font,font);assert.deepEqual(title.marks,marks);assert.equal(title.samples.length,samples);
      toggle(false);assert.equal(title.timers,1);title.step(999);assert.equal(title.canvas.dataset.font,font);
      title.step(1);assert.notEqual(title.canvas.dataset.font,font);assert(title.control.complete);
    }
    title.control.setReduced(true);const font=title.canvas.dataset.font;
    assert.equal(title.timers,0);title.step(5000);assert.equal(title.canvas.dataset.font,font);assert.equal(title.pending,0);
    title.control.setReduced(false);assert.equal(title.timers,1);
    title.control.reset();assert.equal(title.canvas.dataset.font,'Syne,Arial,sans-serif');
    assert.equal(title.canvas.dataset.phase,'waiting');assert.equal(title.marks.length,0);assert.equal(title.timers,0);
    title.step(5000);assert.equal(title.timers,0);
    title.control.reveal(true);title.step(1000);assert.equal(title.canvas.dataset.font,'Barlow,Arial,sans-serif');
    title.control.retype();assert.equal(title.canvas.dataset.font,'Syne,Arial,sans-serif');assert.equal(title.canvas.dataset.phase,'typing');assert.equal(title.timers,0);
  },{fontCycle:true,fontsPending:true});
});

test('cycled letter shapes fit fixed line boxes without changing layout or clipping on resize',async()=>{
  await withTitle(title=>{
    title.control.reveal(true);
    const layout=title.runs.map(run=>({...run.style})),size={width:title.canvas.style.width,height:title.canvas.style.height};
    const center=title.samples.at(-title.runs.length).x+title.samples.at(-title.runs.length).width/2;
    for(let i=0;i<5;i++){
      const samples=title.samples.slice(-title.runs.length);
      assert(Math.abs(samples[0].x+samples[0].width/2-center)<1e-8,'each font stays centered in its original line box');
      for(const sample of samples){
        assert(sample.x>=10-1e-8&&sample.x+sample.width<=title.heading.offsetWidth+10+1e-8);
        assert(sample.y>=10-1e-8&&sample.y+sample.height<=title.heading.offsetHeight+10+1e-8);
      }
      assert.deepEqual(title.runs.map(run=>run.style),layout,'font cycling never mutates the hidden DOM typography');
      assert.equal(title.canvas.style.width,size.width);assert.equal(title.canvas.style.height,size.height);
      title.step(1000);
    }
    title.heading.offsetWidth=95;title.resize();
    assert.equal(title.canvas.style.width,'115px');assert.equal(title.canvas.dataset.phase,'done');
    title.step(1000);
    assert(title.samples.slice(-title.runs.length).every(sample=>sample.x>=10-1e-8&&sample.x+sample.width<=105+1e-8));
    assert.equal(title.timers,1,'resize cannot add duplicate font timers');
  },{fontCycle:true});
});

test('moving contact cannot restart an in-flight glyph, and flights freeze while the screen is inactive',async()=>{
  await withTitle(title=>{
    finishTitle(title);const baseline=[...title.marks],point=title.project({x:-300,y:-300});
    const box={x:point.x,y:point.y,width:1000,height:1000};
    title.control.setObstacle(box);title.step();
    for(const toggle of [value=>title.control.setPaused(value),value=>title.control.setActive(!value),value=>title.hidden(value)]){
      const before=[...title.marks];toggle(true);title.step(5000);assert.deepEqual(title.marks,before);assert.equal(title.pending,0);
      toggle(false);title.step(30);assert.notDeepEqual(title.marks,before);
    }
    for(let i=0;i<20;i++){title.control.setObstacle({...box,x:box.x+Math.sin(i)*2});title.step();}
    assert(title.marks.every(mark=>mark.alpha===0),'moving source bounds cannot keep retriggering the same particles');
    assert.equal(title.pending,0);
    title.control.setObstacle(null);for(let i=0;i<20;i++)title.step();
    assert.deepEqual(title.marks,baseline);assert.equal(title.pending,0);
  },{avoidCharacter:true});
});

const rippleViewport = {cw: 6, ch: 10, top: 170, columns: 240, width: 1440, height: 900,
  sourceRect: {left: 35, top: 25, width: 1080, height: 675}};
function waveAt(title, point, overrides = {}) {
  const client = title.project(point), view = rippleViewport, rect = view.sourceRect;
  const source = {x: (client.x - rect.left) / rect.width * view.width,
    y: (client.y - rect.top) / rect.height * view.height};
  return {col: Math.floor(source.x / view.cw), row: Math.floor((source.y - view.top) / view.ch),
    dx: 1, dy: 0, head: true, opacity: .8, ...overrides};
}
function finishTitle(title) { title.control.reveal(); for (let i = 0; i < 26; i++) title.step(); }

test('only a visible wave crest touching title ink starts scattering', async () => {
  await withTitle(title => {
    const contact = waveAt(title, {x: 51, y: 22.5});
    title.control.setRipple([contact], rippleViewport);
    assert.equal(title.marks.length, 0); assert.equal(title.pending, 0, 'waves cannot reveal a waiting title');
    finishTitle(title);
    const baseline = [...title.marks], draws = title.draws;
    for (const cells of [[], [{...contact, head: false}], [{...contact, opacity: .1}],
      [waveAt(title, {x: 500, y: 300})], [waveAt(title, {x: 130, y: 55})]]) {
      title.control.setRipple(cells, rippleViewport); title.step();
      assert.equal(title.pending, 0); assert.equal(title.draws, draws); assert.deepEqual(title.marks, baseline);
    }
  });
});

test('shared source coordinates and CSS perspective map contact to glyphs without applying the global lens twice', async () => {
  await withTitle(title => {
    title.setProjection((x, y) => {
      const perspective = 1 + .003 * x + .001 * y;
      return {x: 480 + (1.2 * x + .4 * y) / perspective, y: 290 + (.2 * x + .9 * y) / perspective};
    });
    finishTitle(title);
    const baseline = [...title.marks], contactPoint = {x: 51, y: 22.5};
    const contact = waveAt(title, contactPoint);
    title.control.setRipple([contact], rippleViewport);
    assert.equal(title.pending, 1); title.step(); title.step(40);
    const moved = title.marks.map((mark, index) => ({mark, start: baseline[index]}))
      .filter(({mark, start}) => Math.hypot(mark.x - start.x, mark.y - start.y) > .01);
    assert(moved.length > 0 && moved.length < baseline.length * .3, 'most of the title stays anchored and readable');
    assert.equal(title.marks.length, baseline.length, 'scatter moves existing glyphs without duplicating or hiding them');
    for (const {mark, start} of moved) {
      assert(Math.hypot(start.x - contactPoint.x, start.y - contactPoint.y) < 20, 'projected contact must not drift to a distant part of the heading');
      assert(Math.hypot(mark.x - start.x, mark.y - start.y) <= 9.001, 'title scatter stays within its padding');
      assert(title.project(mark).x > title.project(start).x, 'the crest pushes outward in its visible direction');
      assert.equal(mark.text, start.text); assert.equal(mark.colour, start.colour); assert.equal(mark.alpha, start.alpha);
    }
    title.control.setRipple([], rippleViewport);
    assert.equal(title.pending, 1, 'the title keeps gathering after the wave has moved on');
    for (let i = 0; i < 26; i++) title.step();
    assert.deepEqual(title.marks, baseline); assert.equal(title.canvas.dataset.displaced, '0'); assert.equal(title.pending, 0);
    const draws = title.draws; title.step(5000); assert.equal(title.draws, draws, 'settled title has no idle render loop');
  });
});

test('scattering freezes with pause, offscreen and hidden states; reduced motion clears it', async () => {
  await withTitle(title => {
    finishTitle(title); const baseline = [...title.marks], contact = waveAt(title, {x: 51, y: 22.5});
    title.control.setRipple([contact], rippleViewport); title.step();
    assert.notDeepEqual(title.marks, baseline);
    for (const toggle of [value => title.control.setPaused(value), value => title.control.setActive(!value), value => title.hidden(value)]) {
      const before = [...title.marks], draws = title.draws;
      toggle(true); title.control.setRipple([waveAt(title, {x: 20, y: 22.5})], rippleViewport); title.step(5000);
      assert.equal(title.pending, 0); assert.equal(title.draws, draws); assert.deepEqual(title.marks, before);
      toggle(false); title.step(20);
      assert.notDeepEqual(title.marks, baseline, 'resuming preserves scatter age instead of skipping to settled');
    }
    title.control.setReduced(true);
    assert.deepEqual(title.marks, baseline); assert.equal(title.pending, 0); assert.equal(title.canvas.dataset.displaced, '0');
    title.control.setRipple([contact], rippleViewport); title.step();
    assert.deepEqual(title.marks, baseline); assert.equal(title.pending, 0);
    title.control.setReduced(false); title.control.setRipple([contact], rippleViewport); title.step();
    assert.notDeepEqual(title.marks, baseline);
    title.control.reset(); assert.equal(title.marks.length, 0); assert.equal(title.pending, 0); assert.equal(title.canvas.dataset.displaced, '0');
    finishTitle(title); assert.deepEqual(title.marks, baseline);
  });
});
