import test from 'node:test';
import assert from 'node:assert/strict';
import {createExitGesture} from '../dist/tower-departure.js';
import {initScrollScene,pagePoint} from '../dist/scroll-scene.js';

function setup(t,withName=false,withTower=false){
  const keys=['document','window','innerHeight','history','getComputedStyle','matchMedia','addEventListener','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  const events={},inputs={},steps=[],frames=[],scrolls=[],views=[];let now=0;
  t.mock.method(performance,'now',()=>now);
  const element=(id,top=0,height=720)=>({id,offsetTop:top,offsetHeight:height,offsetWidth:1280,dataset:{},style:{setProperty(){}},
    setAttribute(){},removeAttribute(){},append(){},before(){},addEventListener(){}});
  const plane=element('world-plane',0,4000),hero=element('top'),games=element('games',720,1000),cards=element('cards',120,600);
  const ink=element('games-title',210,180);
  hero.offsetParent=games.offsetParent=plane;cards.offsetParent=ink.offsetParent=games;
  const about=element('about',games.offsetTop+games.offsetHeight,528);
  about.offsetParent=plane;
  if(withName)plane.offsetTop=12;
  plane.querySelectorAll=selector=>selector==='.scene-panel'?[hero,ink,cards]:(withName?[hero,games,about]:[hero,games]);
  const nodes={'world-plane':plane,'scroll-journey':element('scroll-journey'),'scroll-camera':element('scroll-camera')};
  const tower=element('game-tower',300,600);
  if(withTower){
    tower.offsetParent=games;
    tower.hasAttribute=name=>name==='data-ready'&&Object.hasOwn(tower.dataset,'ready');
    const layout=element('tower-layout');layout.querySelectorAll=()=>[];
    const button=element('tower-continue'),drawing=element('tower-drawing');
    drawing.getBoundingClientRect=()=>({left:320,right:960,top:0,bottom:720});
    tower.querySelector=selector=>selector==='.tower-layout'?layout:selector==='.tower-drawing'?drawing:button;
    nodes['game-tower']=tower;
    globalThis.getComputedStyle=()=>({marginTop:'0px'});
  }
  const nameArt=new EventTarget();nameArt.dataset={introState:'ready'};
  nameArt.addEventListener('about-sheet-progress',()=>{if(Number(nameArt.dataset.sheetProgress)>0)nameArt.dataset.introState='playing';});
  if(withName)Object.assign(nodes,{games,about,'about-kv':nameArt});
  globalThis.document={readyState:'loading',body:{classList:{add(){}}},getElementById:id=>nodes[id],querySelectorAll:()=>[],createElementNS:()=>element('svg')};
  globalThis.innerHeight=720;globalThis.history={replaceState(){assert.fail('a transient scene jump must not change browser history');}};
  globalThis.window={addEventListener(type,fn){inputs[type]=fn;},scrollY:0,scrollTo(options){scrolls.push(options);this.scrollY=options.top;events.scroll?.();}};
  globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
  globalThis.addEventListener=(name,fn)=>{events[name]=fn;};globalThis.ResizeObserver=class{observe(){}};
  globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};
  const scene=initScrollScene(()=>{},undefined,view=>views.push(view),{wheel:delta=>steps.push(delta)});
  return {scene,events,inputs,steps,frames,scrolls,views,nameArt,games,hero,ink,tower,journey:nodes['scroll-journey'],step(){now+=16;frames.shift()?.(now);}};
}

test('jump immediately returns to the CRT and a later Games jump does not reuse the previous wheel bend',t=>{
  const ui=setup(t);ui.step();
  window.scrollY=420;ui.events.wheel();
  for(let i=0;i<12;i++)ui.step();
  assert(Number(ui.journey.dataset.bend)>.5,'the source scene is still actively bending');
  ui.scene.jump(0);assert.deepEqual(ui.scrolls.at(-1),{top:0,behavior:'instant'});
  ui.step();assert.equal(ui.journey.dataset.bend,'0.000');assert.equal(ui.views.at(-1).progress,0);assert(ui.views.at(-1).heroVisible);
  assert.equal(ui.frames.length,0,'a covered jump leaves no residual settling loop');
  ui.scene.jump(1040);ui.step();
  assert.equal(ui.views.at(-1).travel,1040);assert.equal(ui.journey.dataset.bend,'0.000','recent wheel input cannot bend the restored Games scene');
  assert.equal(ui.frames.length,0);
  ui.events.scroll();ui.step();assert.equal(ui.journey.dataset.bend,'0.000');assert.equal(ui.frames.length,0);
});

test('the printed Games title tracks the sheet depth while scrolling in both directions',t=>{
  const ui=setup(t);ui.step();
  const center=ui.games.offsetTop+ui.ink.offsetTop+ui.ink.offsetHeight/2;
  for(const travel of [500,780,600]){
    window.scrollY=travel;ui.events.wheel();ui.step();
    const view=ui.views.at(-1),p=pagePoint(center-travel,innerHeight-38,view.curvature);
    assert(view.curvature>0);assert(ui.ink.style.transform.includes(`translate3d(0,${p.y-center}px,${p.z}px) rotateX(${p.angle}deg)`));
  }
});

test('a saved Games offset restores against its freshly measured section position after resize',t=>{
  const ui=setup(t);ui.step();
  assert.equal(ui.scene.sectionTop('top'),0);assert.equal(ui.scene.sectionTop('games'),720);assert.equal(ui.scene.sectionTop('missing'),undefined);
  window.scrollY=860;const savedOffset=window.scrollY-ui.scene.sectionTop('games');
  ui.scene.jump(0);ui.step();
  innerHeight=900;ui.hero.offsetHeight=900;ui.games.offsetTop=900;ui.events.resize();ui.step();
  assert.equal(ui.scene.sectionTop('games'),900);assert.equal(ui.scene.sectionTop('top'),0);
  ui.scene.jump(ui.scene.sectionTop('games')+savedOffset);ui.step();
  assert.deepEqual(ui.scrolls.at(-1),{top:1040,behavior:'instant'});assert.equal(ui.views.at(-1).travel,1040);
  assert.equal(ui.journey.dataset.bend,'0.000');
});

test('the opened deck stays on the curved sheet until the actual end of Games, including after resize',t=>{
  const ui=setup(t);ui.step();
  ui.games.offsetHeight=1620;ui.events.resize();ui.step();
  const go=y=>{window.scrollY=y;ui.events.wheel();ui.step();};
  go(1490);assert.equal(ui.journey.dataset.flow,'scene');assert(ui.scene.pageScale()>0);assert(ui.views.at(-1).curvature>0);
  const end=ui.games.offsetTop+ui.games.offsetHeight;
  go(end-innerHeight*.3);assert.equal(ui.journey.dataset.turn,'lifting');assert(ui.scene.pageScale()>0);
  go(end);assert.equal(ui.journey.dataset.turn,'rest');assert.equal(ui.journey.dataset.flow,'document');assert.equal(ui.scene.pageScale(),null);
  go(end-1);assert.equal(ui.journey.dataset.flow,'scene');assert(ui.scene.pageScale()>0);
  ui.games.offsetHeight+=460;ui.events.resize();go(end+60);assert.equal(ui.journey.dataset.flow,'scene');
  go(end+460);assert.equal(ui.journey.dataset.flow,'document');
});

test('the paper consumes forward input at the seam until the actual name intro ends',t=>{
  const ui=setup(t,true),end=ui.scene.sectionTop('about');
  assert.equal(end,ui.games.offsetTop+ui.games.offsetHeight+528+12-innerHeight,'the handoff aligns the banner bottom with the viewport');
  assert.equal(Number(ui.nameArt.dataset.introStart),innerHeight*.49/528,'the animation starts with the paper edge near mid-screen');
  ui.scene.jump(end-264);ui.step();
  assert.equal(Number(ui.nameArt.dataset.sheetProgress),.31,'visibility follows the accelerating lip rather than raw scroll distance');
  ui.scene.jump(end-8);ui.step();
  assert.equal(ui.nameArt.dataset.introState,'playing');
  assert.equal(ui.scene.limitPageStep(200),8);
  ui.scene.jump(end);ui.step();
  assert.equal(ui.journey.dataset.flow,'scene');
  assert.equal(ui.scene.limitPageStep(240),0);
  assert.equal(ui.scene.limitPageStep(-35),-35);
  ui.nameArt.dataset.introState='complete';
  ui.nameArt.dispatchEvent(new Event('about-intro-state'));ui.step();
  assert.equal(ui.journey.dataset.flow,'document');
  assert.equal(window.scrollY,end);
  assert.equal(ui.journey.dataset.turn,'parked');
  assert.equal(ui.scene.pageScale(),null);
  assert.equal(ui.scene.limitPageStep(240),240);
});

test('the tower holds forward travel through construction and while waiting for a deliberate exit',t=>{
  const ui=setup(t,false,true),stop=960;
  ui.scene.jump(stop-42);ui.step();
  assert.equal(ui.scene.limitPageStep(18),18);
  assert.equal(ui.scene.limitPageStep(180),42);
  window.scrollTo({top:2900,behavior:'instant'});ui.step();
  assert.equal(window.scrollY,stop);
  assert.equal(ui.views.at(-1).travel,stop,'a native scrollbar jump never renders a later scene');
  ui.tower.dataset.built='23';
  assert.equal(ui.scene.limitPageStep(160),0,'engraving and cursor exit still have to finish');
  assert.equal(ui.scene.limitPageStep(-65),-65);
  ui.tower.dataset.ready='';
  ui.events.scroll();ui.step();
  assert.equal(ui.tower.dataset.towerDeparture,'browse');
  assert.equal(ui.scene.limitPageStep(12),0);
  assert.equal(window.scrollY,stop,'blocked input is discarded');
  for(const target of [stop+140,stop-80]){
    ui.scene.jump(target);ui.step();assert.equal(window.scrollY,stop);assert.equal(ui.views.at(-1).travel,stop);
  }
  // A moving gap has no layer button under the pointer, but is still part of the same column.
  const wheel={deltaY:220,deltaX:0,clientX:610,clientY:350,target:{closest:()=>null},
    preventDefault(){this.defaultPrevented=true;}};
  ui.inputs.wheel(wheel);assert(wheel.defaultPrevented);
  assert.deepEqual(ui.steps,[220]);assert.equal(ui.tower.dataset.towerDeparture,'browse');
});

test('tower exit requires one deliberate gesture with a consistent direction',()=>{
  const input=createExitGesture(),push=(delta,ms)=>input.push(delta,ms,180);
  assert.equal(push(35,0),0);assert.equal(push(45,600),0);
  assert.equal(push(120,950),0);assert.equal(push(60,1000),1);
  assert.equal(push(125,1200),0);assert.equal(push(-90,1270),0);assert.equal(push(-95,1330),-1);
  assert.equal(push(170,1500),0);input.reset();assert.equal(push(30,1520),0);
});
