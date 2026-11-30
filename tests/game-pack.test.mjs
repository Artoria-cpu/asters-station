import test from 'node:test';
import assert from 'node:assert/strict';
import {createGamePack} from '../dist/game-pack.js';
import {screenClips} from '../dist/screen-video.js';
import {packCards} from '../dist/pack-projects.js';

const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
function setup({reduced=false,clips=screenClips,wheelOpen=false}={}){
  const motions=[],focuses=[],plays=[],detailChanges=[];
  const doc=new EventTarget();doc.activeElement=null;doc.defaultView=new EventTarget();
  let now=0;
  if(wheelOpen)Object.assign(doc.defaultView,{innerWidth:1080,innerHeight:720,performance:{now:()=>now},
    requestAnimationFrame(fn){queueMicrotask(fn);return 1;}});
  class Element extends EventTarget{
    constructor(tag){super();this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes=new Map();this.styles=new Map();this.style={setProperty:(key,value)=>this.styles.set(key,String(value))};this.hidden=false;this.className='';this.textContent='';this.scrolls=[];this.offsetLeft=0;this.offsetWidth=160;this.scrollLeft=0;}
    append(...children){children.forEach(child=>{child.parentNode=this;this.children.push(child);});}
    replaceChildren(...children){this.children.forEach(child=>{child.parentNode=null;});this.children=[];this.append(...children);}
    contains(node){return node===this||this.children.some(child=>child.contains(node));}
    querySelector(selector){const match=node=>selector[0]==='#'?node.id===selector.slice(1):node.className.split(' ').includes(selector.slice(1));for(const child of this.children){if(match(child))return child;const found=child.querySelector(selector);if(found)return found;}return null;}
    setAttribute(key,value){this.attributes.set(key,String(value));}
    getAttribute(key){return this.attributes.get(key)??null;}
    get href(){return this.getAttribute('href')??'';}
    set href(value){this.setAttribute('href',value);}
    hasAttribute(key){return key==='src'||key==='poster'?!!this[key]:this.attributes.has(key);}
    removeAttribute(key){this.attributes.delete(key);if(key==='src'||key==='poster')this[key]='';}
    focus(){doc.activeElement=this;focuses.push(this);this.dispatchEvent(new Event('focus'));}
    scrollIntoView(options){this.scrolls.push(options);}
    getBoundingClientRect(){return {left:20,top:30,right:900,bottom:700,width:880,height:670};}
  }
  doc.createElement=tag=>new Element(tag);
  const make=(tag,{id='',className=''}={})=>{const node=doc.createElement(tag);node.id=id;node.className=className;return node;};
  const trigger=make('button',{id:'open-pack'}),shell=make('span',{className:'pack-shell'});
  shell.append(make('span',{className:'pack-tear'}),make('span',{className:'pack-body'}));trigger.append(shell);
  const stage=make('div',{className:'pack-stage'}),deck=make('div',{className:'pack-deck'}),closePack=make('button',{id:'close-pack'}),hint=make('p',{className:'pack-focus-hint'});
  stage.append(trigger,deck,closePack,hint);deck.clientWidth=400;deck.scrollWidth=clips.length*180;
  const dialog=make('dialog',{id:'work-dialog'});dialog.open=false;dialog.showCount=0;
  dialog.showModal=()=>{dialog.open=true;dialog.showCount++;};dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'));};
  const nodes={};for(const [name,tag,id]of [['closeDetail','button','close-work'],['video','video','card-detail-video'],['detailTitle','h3','card-detail-title'],['status','p','card-detail-status'],['projectLink','a','project-link']]){nodes[name]=make(tag,{id});dialog.append(nodes[name]);}
  const video=nodes.video;video.paused=true;video.loads=0;video.pauses=0;
  video.pause=()=>{video.pauses++;video.paused=true;video.dispatchEvent(new Event('pause'));};video.load=()=>video.loads++;
  video.play=()=>{const done=deferred();plays.push(done);video.paused=false;return done.promise;};
  const reducedMotion=new EventTarget();reducedMotion.matches=reduced;reducedMotion.set=value=>{reducedMotion.matches=value;reducedMotion.dispatchEvent(new Event('change'));};
  const motionFactory=args=>{
    const done=deferred(),animation={args,finished:done.promise,active:true,cancelled:false,resetCount:0,
      finish(){if(this.active){this.active=false;trigger.dataset.packOpened='';done.resolve();}},
      cancel(){this.cancelled=true;this.active=false;delete trigger.dataset.packOpened;done.resolve();},
      reset(){this.resetCount++;delete trigger.dataset.packOpened;}};
    motions.push(animation);return animation;
  };
  const controller=createGamePack({trigger,stage,dialog,clips,reduced:reducedMotion,motionFactory,canScrollOpen:()=>wheelOpen,onDetailChange:value=>detailChanges.push(value)});
  deck.children.forEach((card,index)=>{card.offsetLeft=index*180;});
  const emit=(node,name,properties={})=>{const event=new Event(name,{cancelable:true,bubbles:true});const {target,...rest}=properties;if(target)Object.defineProperty(event,'target',{value:target});Object.assign(event,rest);node.dispatchEvent(event);return event;};
  const wheel=(target,properties={})=>emit(doc,'wheel',{target,...properties});
  return {controller,trigger,stage,deck,closePack,hint,dialog,doc,...nodes,reducedMotion,motions,focuses,plays,detailChanges,emit,wheel,set time(value){now=value;},get cards(){return deck.children;}};
}

test('one downward wheel starts the full collection flight and arrival needs no further scrolling',async()=>{
  const ui=setup({clips:packCards,wheelOpen:true});
  await flush();ui.time=400;
  assert(ui.wheel(ui.trigger,{deltaY:60,deltaX:0,deltaMode:0}).defaultPrevented);
  assert(ui.controller.opening);assert.equal(ui.motions.length,1);
  const flight=ui.motions[0];assert(!flight.args.scrub);assert.equal(flight.args.cards.length,packCards.length);
  assert(ui.closePack.hidden);ui.emit(ui.closePack,'click');ui.emit(ui.doc,'keydown',{key:'Escape',target:ui.trigger});
  assert(ui.controller.opening);assert(!flight.cancelled);
  ui.controller.open();assert.equal(ui.motions.length,1,'a running release cannot start twice');
  flight.finish();await flush();
  assert(!ui.controller.opening);assert.equal(ui.stage.dataset.packState,'cards');assert(!ui.deck.hidden);
  assert(!ui.wheel(ui.deck,{deltaY:60,deltaX:0,deltaMode:0}).defaultPrevented);
  assert.equal(ui.doc.activeElement,null,'wheel playback leaves focus in its original place');
  ui.controller.close({restoreFocus:false});assert.equal(ui.doc.activeElement,null);
});

test('a pack containing seven video projects deals its cards without entering a dialog or replacing the stage',async()=>{
  const ui=setup();ui.emit(ui.trigger,'click');ui.emit(ui.trigger,'click');
  assert(ui.controller.active);assert(ui.trigger.disabled);assert.equal(ui.stage.dataset.packState,'opening');
  assert.equal(ui.dialog.showCount,0);assert(!ui.dialog.open);assert.deepEqual(ui.detailChanges,[]);
  assert.equal(ui.motions.length,1);assert.equal(ui.motions[0].args.pack,ui.trigger);assert.equal(ui.motions[0].args.stage,ui.stage);
  assert.equal(ui.motions[0].args.deck,ui.deck);assert.equal(ui.trigger.parentNode,ui.stage);
  assert.equal(ui.trigger.getAttribute('aria-expanded'),'true');assert.equal(ui.stage.getAttribute('aria-busy'),'true');
  ui.motions[0].finish();await flush();
  assert.equal(ui.stage.dataset.packState,'cards');assert(!ui.deck.hidden);assert(!ui.closePack.hidden);assert(!ui.hint.hidden);
  assert.equal(ui.stage.getAttribute('aria-busy'),'false');assert.equal(ui.dialog.showCount,0);assert.equal(ui.doc.activeElement,ui.cards[0]);
  assert.equal(ui.trigger.dataset.packOpened,'','the opened packaging stays on the same stage');
  ui.cards.forEach((card,index)=>{
    assert.equal(card.querySelector('.game-card-title').textContent,screenClips[index].name);
    assert.equal(card.querySelector('.game-card-art').children[0].src,screenClips[index].cardArt);
    assert.equal(card.styles.get('--card-index'),String(index));assert.equal(card.styles.get('--card-offset'),String(index-3));
    assert.equal(card.getAttribute('aria-pressed'),'false');assert.equal(card.querySelector('.game-card-bottom').textContent,'WATCH GAMEPLAY');
  });
  ui.emit(ui.closePack,'click');assert(!ui.controller.active);assert(!ui.trigger.disabled);assert(ui.deck.hidden);assert(ui.closePack.hidden);
  assert.equal(ui.stage.dataset.packState,'closed');assert.equal(ui.trigger.getAttribute('aria-expanded'),'false');
  assert.equal(ui.trigger.dataset.packOpened,undefined);assert.equal(ui.motions[0].resetCount,1);assert.equal(ui.doc.activeElement,ui.trigger);
  assert.deepEqual(ui.detailChanges,[]);
});

test('only a selected card opens video details and closing returns to the same expanded collection',async()=>{
  const ui=setup({reduced:true});ui.emit(ui.trigger,'click');await flush();ui.deck.scrollLeft=150;
  ui.emit(ui.cards[2],'click');assert(ui.dialog.open);assert.equal(ui.dialog.showCount,1);
  assert.equal(ui.stage.dataset.packState,'cards');assert(!ui.deck.hidden);assert.equal(ui.detailTitle.textContent,'Cogitation Walker');
  assert.equal(ui.dialog.getAttribute('aria-labelledby'),'card-detail-title');assert.deepEqual(ui.detailChanges,[true]);
  assert.equal(ui.video.src,screenClips[2].src);assert.equal(ui.video.poster,screenClips[2].poster);
  assert(ui.video.muted&&ui.video.controls&&ui.video.loop&&ui.video.playsInline);assert.equal(ui.video.preload,'metadata');
  assert.equal(ui.doc.activeElement,ui.closeDetail);ui.emit(ui.cards[2],'click');assert.equal(ui.plays.length,1);
  ui.plays[0].reject(new Error('autoplay blocked'));await flush();assert.match(ui.status.textContent,/Press play/);
  ui.emit(ui.video,'playing');assert.equal(ui.status.textContent,'Gameplay video');
  ui.emit(ui.closeDetail,'click');assert(!ui.dialog.open);assert.equal(ui.stage.dataset.packState,'cards');assert(ui.controller.active);
  assert.equal(ui.doc.activeElement,ui.cards[2]);assert.equal(ui.deck.scrollLeft,150,'return preserves the card rail when selected card remains visible');
  assert(ui.video.paused);assert(!ui.video.hasAttribute('src'));assert(!ui.video.hasAttribute('poster'));assert(ui.status.hidden);
  assert.deepEqual(ui.detailChanges,[true,false]);assert.equal(ui.trigger.dataset.packOpened,'');
  assert(ui.cards.every(card=>card.scrolls.length===0),'card focus never scrolls the outer Games scene');
});

test('leaving the section can reset a tear without a stale completion reopening it',async()=>{
  const ui=setup();ui.emit(ui.trigger,'click');const first=ui.motions[0];
  ui.controller.close({restoreFocus:false});assert(first.cancelled);assert.equal(ui.stage.dataset.packState,'closed');
  assert.equal(ui.doc.activeElement,null);
  ui.emit(ui.trigger,'click');assert.equal(ui.motions.length,2);const focusCount=ui.focuses.length;
  first.finish();await flush();assert.equal(ui.stage.dataset.packState,'opening');assert.equal(ui.focuses.length,focusCount);
  ui.motions[1].finish();await flush();assert.equal(ui.stage.dataset.packState,'cards');assert.equal(ui.doc.activeElement,ui.cards[0]);
  ui.controller.close();ui.controller.close();assert.equal(ui.motions[1].resetCount,1);assert(!ui.dialog.open);
});

test('keyboard navigation reaches all seven inline cards and Escape closes detail before collapsing the pack',async()=>{
  const ui=setup({reduced:true});ui.emit(ui.trigger,'click');await flush();
  assert.equal(ui.motions.length,1);assert(!ui.motions[0].active,'reduced motion settles directly in the opened pose');
  const right=ui.emit(ui.deck,'keydown',{key:'ArrowRight'});assert(right.defaultPrevented);assert(right.cancelBubble);assert.equal(ui.doc.activeElement,ui.cards[1]);
  ui.emit(ui.deck,'keydown',{key:'End'});assert.equal(ui.doc.activeElement,ui.cards[6]);assert.equal(ui.deck.scrollLeft,840);
  ui.emit(ui.deck,'keydown',{key:'ArrowRight'});assert.equal(ui.doc.activeElement,ui.cards[0]);assert.equal(ui.deck.scrollLeft,0);
  ui.emit(ui.deck,'keydown',{key:'ArrowLeft'});assert.equal(ui.doc.activeElement,ui.cards[6]);
  ui.emit(ui.deck,'keydown',{key:'Home'});assert.equal(ui.doc.activeElement,ui.cards[0]);assert.equal(ui.cards.filter(card=>card.tabIndex===0).length,1);
  ui.emit(ui.cards[4],'click');const cancel=ui.emit(ui.dialog,'cancel');assert(cancel.defaultPrevented);
  assert(!ui.dialog.open);assert.equal(ui.stage.dataset.packState,'cards');assert.equal(ui.doc.activeElement,ui.cards[4]);
  ui.plays[0].reject(new Error('late rejection'));await flush();assert.equal(ui.status.textContent,'');
  const escape=ui.emit(ui.doc,'keydown',{key:'Escape',target:ui.cards[4]});assert(escape.defaultPrevented);
  assert.equal(ui.stage.dataset.packState,'closed');assert.equal(ui.doc.activeElement,ui.trigger);
});

test('reduced motion, resize, hidden page and pause settle an opening without moving to another scene',async()=>{
  const ui=setup();ui.emit(ui.trigger,'click');ui.reducedMotion.set(true);await flush();
  assert.equal(ui.stage.dataset.packState,'cards');assert(!ui.dialog.open);assert(!ui.motions[0].active);
  ui.controller.close();ui.reducedMotion.set(false);ui.emit(ui.trigger,'click');
  ui.doc.defaultView.dispatchEvent(new Event('resize'));await flush();assert.equal(ui.stage.dataset.packState,'cards');assert(!ui.motions[1].active);
  ui.controller.close();ui.emit(ui.trigger,'click');const focusCount=ui.focuses.length;ui.doc.hidden=true;ui.emit(ui.doc,'visibilitychange');await flush();
  assert.equal(ui.stage.dataset.packState,'cards');assert.equal(ui.focuses.length,focusCount,'hidden page does not steal focus');
  ui.doc.hidden=false;ui.controller.close();ui.emit(ui.trigger,'click');ui.controller.setPaused(true);await flush();
  assert.equal(ui.stage.dataset.packState,'cards');ui.controller.setPaused(false);assert.equal(ui.dialog.showCount,0);
});

test('only the active tear and outside video dialog block scrolling; the inline cards retain native scrolling',async()=>{
  const ui=setup();assert(!ui.wheel(ui.trigger).defaultPrevented);ui.emit(ui.trigger,'click');
  for(const name of ['wheel','touchmove'])assert(ui.emit(ui.doc,name,{target:ui.trigger}).defaultPrevented);
  assert(ui.emit(ui.doc,'keydown',{key:'PageDown',target:ui.trigger}).defaultPrevented);
  const closeSpace=ui.emit(ui.doc,'keydown',{key:' ',target:ui.closePack});assert(closeSpace.defaultPrevented);assert(closeSpace.cancelBubble);
  assert(!ui.wheel(ui.trigger,{ctrlKey:true}).defaultPrevented,'browser zoom remains available');
  ui.motions[0].finish();await flush();
  assert(!ui.wheel(ui.deck).defaultPrevented);assert(!ui.wheel(ui.trigger).defaultPrevented);
  assert(!ui.emit(ui.doc,'touchmove',{target:ui.deck}).defaultPrevented);
  ui.emit(ui.cards[0],'click');assert(ui.wheel(ui.trigger).defaultPrevented);assert(!ui.wheel(ui.video).defaultPrevented);
  assert(ui.wheel(ui.dialog,{clientX:5,clientY:5}).defaultPrevented);assert(!ui.wheel(ui.dialog,{clientX:300,clientY:100}).defaultPrevented);
  const internal=ui.emit(ui.dialog,'touchmove');assert(!internal.defaultPrevented);assert(internal.cancelBubble);
  const space=ui.emit(ui.dialog,'keydown',{key:' '});assert(!space.defaultPrevented);assert(space.cancelBubble);
  ui.dialog.close();assert.deepEqual(ui.detailChanges,[true,false]);assert(!ui.wheel(ui.trigger).defaultPrevented);
  ui.controller.close();ui.plays[0].resolve();
});

test('stage focus is local during collection use, with standard page navigation retained while sealed',async()=>{
  const ui=setup();assert(!ui.emit(ui.stage,'focusin',{target:ui.trigger}).cancelBubble);
  ui.emit(ui.trigger,'click');assert(ui.emit(ui.stage,'focusin',{target:ui.closePack}).cancelBubble);
  ui.motions[0].finish();await flush();assert(ui.emit(ui.stage,'focusin',{target:ui.cards[0]}).cancelBubble);
  ui.controller.close();assert(!ui.emit(ui.stage,'focusin',{target:ui.trigger}).cancelBubble);
});

test('literal card names, external detail close and full collapse clear the sole video decoder safely',async()=>{
  const clip={name:'<img src=x onerror=alert(1)>',src:'./local.mp4',poster:'./local.webp'},ui=setup({reduced:true,clips:[clip]});
  assert.equal(ui.cards[0].querySelector('.game-card-title').textContent,clip.name);
  ui.emit(ui.trigger,'click');await flush();ui.emit(ui.cards[0],'click');assert.equal(ui.detailTitle.textContent,clip.name);
  ui.controller.close();assert(ui.video.paused);assert(!ui.video.hasAttribute('src'));assert(!ui.dialog.open);assert.equal(ui.stage.dataset.packState,'closed');
  assert.deepEqual(ui.detailChanges,[true,false]);ui.plays[0].reject(new Error('late failure'));await flush();assert.equal(ui.status.textContent,'');
});

test('the eight group projects deal face up, support keyboard selection, and show only their own project links',async()=>{
  const ui=setup({reduced:true,clips:packCards});
  ui.emit(ui.trigger,'click');await flush();
  assert.equal(ui.motions[0].args.cards.length,8);
  assert.equal(ui.trigger.getAttribute('aria-label'),'Open group projects pack of eight cards');
  const faces=ui.cards.filter(card=>card.tagName==='BUTTON');
  assert.equal(faces.length,ui.cards.length);
  assert.deepEqual(faces.map(card=>card.querySelector('.game-card-title').textContent),[
    'A Day on an Island','Just Another Mushroom Poisoning Case','Serial Deminer','Everything is Alive','Praziquantel',
    'Voices','Data Deforestation','Warehouse Skateboard'
  ]);
  ui.emit(ui.deck,'keydown',{key:'End'});assert.equal(ui.doc.activeElement,faces.at(-1));
  ui.emit(ui.deck,'keydown',{key:'ArrowRight'});assert.equal(ui.doc.activeElement,faces[0]);
  ui.emit(ui.deck,'keydown',{key:'ArrowLeft'});assert.equal(ui.doc.activeElement,faces.at(-1));
  // Open an itch card again after the three offline projects to check that its link is restored.
  for(const i of [...faces.keys(),0]){
    const face=faces[i],project=packCards[i];
    ui.emit(face,'click');
    assert.equal(ui.detailTitle.textContent,project.name);
    assert.equal(ui.dialog.dataset.detailKind,'project');
    assert.equal(ui.projectLink.hidden,!project.url);
    assert.equal(ui.projectLink.getAttribute('href'),project.url??null);
    assert.equal(ui.plays.length,0);
    ui.emit(ui.closeDetail,'click');assert.equal(ui.doc.activeElement,face);
  }
});
