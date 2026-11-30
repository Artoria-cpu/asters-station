import test from 'node:test';
import assert from 'node:assert/strict';
import {renderRatio} from '../dist/render-budget.js';
import {createCrt} from '../dist/crt.js';
import {initScrollScene} from '../dist/scroll-scene.js';
import {foregroundRenderRatio} from '../dist/hardware-environment.js';
import {ROOM_DISTANCE,ROOM_NEAR_DISTANCE} from '../dist/room-motion.js';

test('render buffers stay bounded on high-DPI and ultrawide screens',()=>{
  for(const [width,height,dpr]of [[390,844,3],[1920,1080,2],[3840,2160,2],[7680,2160,1]]){
    for(const budget of [2400000,1500000,350000]){
      const ratio=renderRatio(width,height,dpr,budget);
      assert(ratio>0&&ratio<=dpr&&ratio<=1.5);
      assert(width*height*ratio*ratio<=budget+.001);
    }
  }
  assert.equal(renderRatio(1280,720,1),1,'ordinary displays retain native glyph resolution');
});

test('cached foreground retains native edge resolution when zoomed in, with a separate bounded buffer',()=>{
  const zoom=ROOM_DISTANCE/ROOM_NEAR_DISTANCE;
  for(const [width,height]of [[1280,720],[1920,1080],[390,844]]){
    const ratio=foregroundRenderRatio(width,height,1);
    assert(Math.abs(ratio/zoom-1)<1e-9,'near-view cables retain one backing pixel per displayed CSS pixel');
  }
  assert(Math.abs(foregroundRenderRatio(390,844,3)/zoom-1.5)<1e-9,'small high-DPI screens retain bounded supersampling after the zoom');
  for(const [width,height,dpr]of [[390,844,3],[1920,1080,2],[3840,2160,2],[7680,2160,1]]){
    const ratio=foregroundRenderRatio(width,height,dpr);
    assert(ratio>0&&ratio<=1.5*zoom);
    assert(width*height*ratio*ratio<=6400000+.001,'large displays cannot allocate an unbounded foreground buffer');
  }
});

test('CRT bloom uses small buffers, keeps a sharp core, and stops painting when hidden',()=>{
  const keys=['document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  try{
    let next;const draws=[];
    function canvas(){
      const result={width:0,height:0,clientWidth:3840,clientHeight:2160,dataset:{}};
      const context={save(){},restore(){this.filter='none';},beginPath(){},rect(){},clip(){},clearRect(){},fillRect(){},arc(){},fill(){},createPattern(){return {};},
        drawImage(source){draws.push({target:result,source,filter:this.filter});}};
      result.getContext=()=>context;return result;
    }
    globalThis.document={hidden:false,createElement:canvas};globalThis.devicePixelRatio=2;
    globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=fn=>{next=fn;};
    const source=canvas(),output=canvas();source.dataset.revision=1;
    const crt=createCrt(source,output,{classList:{toggle(){}},style:{setProperty(){}}},{reduced:true});
    next(performance.now()+16);
    assert(output.width*output.height<2404000,'rounding stays within one row of the pixel budget');
    assert(draws.some(draw=>draw.source===source&&draw.target===output),'the glyph core is drawn directly');
    const blurs=draws.filter(draw=>draw.filter?.startsWith('blur'));
    assert.equal(blurs.length,3);
    assert(blurs.every(draw=>draw.target.width<=Math.ceil(output.width/4)&&draw.target.height<=Math.ceil(output.height/4)));
    let count=draws.length;next(performance.now()+32);assert.equal(draws.length,count,'unchanged poses do not redraw');
    crt.setHighlighted(true);next(performance.now()+40);
    assert.equal(output.dataset.highlighted,'true');
    assert.equal(draws.slice(count).filter(draw=>draw.source===source&&draw.target===output).length,2,'hover fills glyph opacity with a second sharp core');
    assert(draws.slice(count).filter(draw=>draw.filter?.startsWith('blur')).every(draw=>draw.target.width<=Math.ceil(output.width/4)),'hover bloom keeps the small-buffer budget');
    count=draws.length;crt.setHighlighted(true);next(performance.now()+42);assert.equal(draws.length,count,'stable hover is cached');
    crt.setHighlighted(false);next(performance.now()+44);
    assert.equal(output.dataset.highlighted,'false');
    assert.equal(draws.slice(count).filter(draw=>draw.source===source&&draw.target===output).length,1,'leaving restores the original core');
    count=draws.length;
    crt.setActive(false);source.dataset.revision++;next(performance.now()+48);assert.equal(draws.length,count);
    crt.setActive(true);next(performance.now()+64);assert(draws.length>count);
  }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('scroll animation reuses measured layout and avoids rewriting a settled scene',()=>{
  const keys=['document','window','innerHeight','history','matchMedia','addEventListener','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  try{
    let reads=0,writes=0;const events={},queue=[];
    function element(id,top=0,size=720){return {id,dataset:{},style:new Proxy({setProperty(){writes++;}},{set(object,key,value){writes++;object[key]=value;return true;}}),
      get offsetWidth(){reads++;return 1280;},get offsetHeight(){reads++;return size;},get offsetTop(){reads++;return top;},
      setAttribute(){writes++;},removeAttribute(){},append(){},before(){},addEventListener(){}};}
    const plane=element('world-plane',0,4000),panels=[element('top'),element('games',720,1000)];
    for(const panel of panels)panel.offsetParent=plane;
    plane.querySelectorAll=()=>panels;
    const nodes={'world-plane':plane,'scroll-journey':element('scroll-journey'),'scroll-camera':element('scroll-camera')};
    globalThis.document={readyState:'loading',body:{classList:{add(){}}},getElementById:id=>nodes[id],querySelectorAll:()=>[],createElementNS:()=>element('svg')};
    globalThis.innerHeight=720;globalThis.window={scrollY:0};globalThis.history={};
    globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
    globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.ResizeObserver=class{observe(){}};
    globalThis.requestAnimationFrame=fn=>{queue.push(fn);return queue.length;};
    let room;initScrollScene(()=>{},undefined,view=>{room=view;});const initialReads=reads;queue.shift()(performance.now());
    assert.equal(room.gamesReached,false);
    const initialWrites=writes;events.scroll();queue.shift()(performance.now()+16);
    assert.equal(writes,initialWrites,'an unchanged settled frame does not invalidate styles');
    window.scrollY=room.length+272;events.wheel();
    for(let i=0;i<20;i++)queue.shift()(performance.now()+32+i*16);
    assert.equal(reads,initialReads,'wheel frames must not read geometry after writing transforms');
    assert(writes>initialWrites,'scrolling still updates the scene');
    assert.equal(room.gamesReached,true,'Games is detected with its opening in view, before reaching the bottom');
    assert.equal(room.heroVisible,true,'the monitor remains visible during the first part of vertical travel');
    window.scrollY=2000;events.scroll();queue.shift()(performance.now()+1000);
    assert.equal(room.gamesReached,true,'a large scroll cannot skip section entry detection');
    assert.equal(room.heroVisible,false);
    assert.equal(reads,initialReads,'entry detection uses the cached section size');
    window.scrollY=0;events.scroll();queue.shift()(performance.now()+1200);assert.equal(room.gamesReached,false);
    events.resize();assert(reads>initialReads,'resizing refreshes the cached geometry');
  }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
