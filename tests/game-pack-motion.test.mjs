import test from 'node:test';
import assert from 'node:assert/strict';
import {gsap} from '../dist/vendor/gsap/index.js';
import {createPackTimeline,createPackMotion,packLocalPoint,PACK_RELEASE} from '../dist/game-pack-motion.js';
import {packCards} from '../dist/pack-projects.js';

const part=()=>({x:0,y:0,z:14,scaleX:1,scaleY:1,rotation:0,rotationX:0,rotationY:0,xPercent:0,yPercent:0,transformPerspective:0,clipPath:"none",opacity:1,visibility:'visible'});

test('the real timeline tears in place, opens the light from right to left and leaves the bag pitched back',()=>{
  const pack=part(),rig={...part(),rotationX:45,rotationY:-16},tear=part(),body=part(),stack=part(),camera=part(),screen=part();
  const dim={...part(),opacity:0},spot={...part(),opacity:0};
  Object.assign(rig,{'--pouch-empty':0,'--tear-span':0,'--tear-gap':0,'--interior-light':0,'--burst':0,'--burst-scale':1,'--burst-turn':0,'--glint':-.35});stack['--card-rise']='0px';
  const cardReflections=packCards.map(()=>({...part(),opacity:0}));
  const inserts=packCards.map(part),flights=packCards.map(()=>({...part(),opacity:0}));
  let releases=0,completed=0;
  const timeline=createPackTimeline({rig,tear,body,stack,inserts,flights,extract:220,screen,camera,dim,spot,cardReflections,
    handoff(){releases++;flights.forEach((flight,index)=>Object.assign(flight,{x:600-index*80,y:160,scaleX:.65,scaleY:.65,rotationY:78}));},onComplete:()=>completed++});
  try{
    const dealDuration=timeline.duration()-PACK_RELEASE;
    assert(dealDuration>2&&dealDuration<2.4,'the card flight and final bounce settle in just over two seconds');
    timeline.time(.55,false);assert.equal(rig['--interior-light'],0);
    timeline.time(.8,false);assert(rig['--tear-gap']>0&&rig['--tear-gap']<.05);
    assert(rig['--tear-span']>.15&&rig['--tear-span']<.30);
    timeline.time(.98,false);const held={x:tear.x,y:tear.y},tensionX=rig.x;timeline.time(1.1,false);
    assert.deepEqual({x:tear.x,y:tear.y},held);assert.notEqual(rig.x,tensionX,'the foil shakes while the seal resists');
    assert.notEqual(screen.x,0,'the screen trembles while the seal is still under tension');assert.equal(camera.x,0);
    const slit=rig['--tear-gap'],closeUp=camera.scaleX;assert(slit<.08);assert(closeUp>1.15);
    assert(dim.opacity>.8&&spot.opacity===1);
    timeline.time(1.2,false);assert.notEqual(screen.x,0);assert(camera.scaleX>closeUp);
    assert(rig['--tear-gap']>slit&&rig['--tear-gap']<.25);
    timeline.time(1.30,false);assert.equal(camera.scaleX,1.24);assert.equal(camera.scaleY,1.24);
    timeline.time(1.65,false);assert(stack.y<0&&stack.y>-220);assert.equal(releases,0);
    timeline.time(PACK_RELEASE,false);assert.equal(releases,1);assert.equal(stack.y,-220);assert(flights.every(flight=>flight.rotationY===78));
    timeline.time(1.95,false);assert.equal(rig['--tear-span'],1);assert.equal(rig['--tear-gap'],1);assert.equal(rig['--interior-light'],1);
    assert(Math.abs(parseFloat(stack['--card-rise'])+stack.y)<.001,'the reflected band follows the intersection with the slit');
    assert(tear.opacity<.01);assert.equal(body.rotationX,2);
    for(const y of [0,100,200,360])assert(14+y*Math.sin(body.rotationX*Math.PI/180)>=14,'the top-hinged front stays ahead of the inserts and back face along its full height');

    timeline.time(2.27,false);assert(flights.every(flight=>flight.z>80));
    assert.equal(camera.scaleX,1);assert.equal(camera.scaleY,1);assert.equal(camera.x,0);assert.equal(camera.y,0);
    timeline.time(2.61,false);assert(flights[0].yPercent<0);assert(flights[0].x>0&&flights[0].x<600);
    timeline.totalProgress(1,false);assert.equal(completed,1);assert.equal(rig.rotationX,42);assert.equal(rig.rotationY,-16);
    assert.deepEqual(pack,part(),'the original package is never moved, dropped or hidden');
    assert(cardReflections.every(effect=>effect.opacity===0));assert.equal(rig['--interior-light'],.4);assert.equal(rig['--pouch-empty'],1);
    assert.equal(dim.opacity,0);assert.equal(spot.opacity,0);assert.equal(rig['--burst'],0);
    flights.forEach(flight=>{assert.equal(flight.x,0);assert.equal(flight.y,0);assert.equal(flight.scaleX,1);assert.equal(flight.scaleY,1);assert.equal(flight.rotationY,0);assert.equal(flight.opacity,1);});
  }finally{timeline.kill();gsap.ticker.sleep();}
});

test('the local projection recovers scene coordinates under perspective, scrolling and changed viewport sizes',()=>{
  for(const [width,height,scroll]of [[1280,700,0],[390,844,360],[1920,900,720]]){
    const project=({x,y})=>{const z=1+x*.0003+y*.0006;return {x:70+(x*.86+y*.13)/z,y:240-scroll+(y*.78-x*.05)/z};};
    const corners=[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>project({x,y}));
    for(const [x,y]of [[30,70],[width*.6,height*.8],[width,height]]){
      const result=packLocalPoint(corners,width,height,project({x,y}));
      assert(Math.abs(result.x-x)<1e-7);assert(Math.abs(result.y-y)<1e-7);
    }
  }
  assert.equal(packLocalPoint(Array.from({length:4},()=>({x:0,y:0})),100,100,{x:0,y:0}),null);
});

function motionScene(){
  const listeners=new Map(),observers=[];let doc,reads=0,projection=({x,y})=>({x:80+x*.9,y:40+y*.8});
  const node=(className='',left=0,top=0,width=100,height=100)=>{
    const value={className,children:[],parentNode:null,offsetParent:null,ownerDocument:doc,hidden:false,inert:false,attributes:new Map(),
      offsetLeft:left,offsetTop:top,offsetWidth:width,offsetHeight:height,scrollLeft:0,scrollTop:0,
      x:0,y:0,z:0,scaleX:1,scaleY:1,rotation:0,rotationX:0,rotationY:0,xPercent:0,yPercent:0,transformPerspective:0,clipPath:"none",opacity:1,visibility:'visible',transformOrigin:'',willChange:'',
      '--pouch-empty':0,'--tear-span':0,'--tear-gap':0,'--interior-light':0,'--card-rise':'0px','--burst':0,'--burst-scale':1,'--burst-turn':0,'--glint':-.35,
      style:{visibility:'',overflow:'auto',transform:'',setProperty(name,property){this[name]=property;}},
      getBoundingClientRect(){
        reads++;let x=this.offsetLeft+(this.x||0),y=this.offsetTop+(this.y||0);
        const marker=this.className==='pack-coordinate-marker';
        if(marker){x=parseFloat(this.style.left)/100*this.parentNode.offsetWidth;y=parseFloat(this.style.top)/100*this.parentNode.offsetHeight;}
        for(let parent=this.offsetParent;parent;parent=parent.offsetParent){x+=parent.offsetLeft+(parent.x||0);y+=parent.offsetTop+(parent.y||0);}
        const a=projection({x,y}),b=projection({x:x+(marker?0:this.offsetWidth),y:y+(marker?0:this.offsetHeight)});
        return {left:a.x,top:a.y,width:b.x-a.x,height:b.y-a.y,right:b.x,bottom:b.y};
      },
      setAttribute(name,property){this.attributes.set(name,property);},removeAttribute(name){this.attributes.delete(name);},
      append(...items){for(const item of items){item.remove();item.parentNode=item.offsetParent=this;this.children.push(item);}},
      prepend(...items){for(const item of items.reverse()){item.remove();item.parentNode=item.offsetParent=this;this.children.unshift(item);}},
      before(...items){
        const parent=this.parentNode;
        if(!parent)return;
        for(const item of items){
          item.remove();item.parentNode=item.offsetParent=parent;parent.children.splice(parent.children.indexOf(this),0,item);
        }
      },
      after(...items){
        const parent=this.parentNode;
        if(!parent)return;
        for(const item of items.reverse()){
          item.remove();item.parentNode=item.offsetParent=parent;parent.children.splice(parent.children.indexOf(this)+1,0,item);
        }
      },
      remove(){if(this.parentNode){const siblings=this.parentNode.children;siblings.splice(siblings.indexOf(this),1);this.parentNode=this.offsetParent=null;}},
      replaceChildren(...items){for(const child of [...this.children])child.remove();this.append(...items);},
      querySelector(selector){const name=selector.slice(1);for(const child of this.children){if(child.className.split(' ').includes(name))return child;const nested=child.querySelector(selector);if(nested)return nested;}return null;},
      cloneNode(){assert.fail('in-scene motion must animate real cards and the real shell');}};
    return value;
  };
  const view={addEventListener:(name,fn)=>listeners.set('window:'+name,fn),removeEventListener:name=>listeners.delete('window:'+name),
    ResizeObserver:class{constructor(callback){this.callback=callback;this.connected=true;observers.push(this);}observe(){}disconnect(){this.connected=false;}}};
  doc={hidden:false,defaultView:view,createElement:()=>node(),addEventListener:(name,fn)=>listeners.set('document:'+name,fn),removeEventListener:name=>listeners.delete('document:'+name)};
  const screen=node('scroll-camera'),stage=node('pack-stage',0,0,1280,700),camera=node('pack-scene-content',0,0,1280,700),pack=node('card-pack',900,180,250,360);
  screen.append(stage);stage.closest=()=>screen;
  stage.style.transform='world-projection';const rig=node('pack-shell',0,0,250,360),stack=node('pack-card-stack',20,58,210,274);
  rig.rotationX=45;rig.rotationY=-16;
  for(const name of ['pack-tear','pack-body','pack-mouth','pack-lip','pack-tear-fold'])rig.append(node(name));
  rig.append(stack);pack.append(rig);camera.append(pack);
  const deck=node('pack-deck',40,70,760,500);deck.hidden=true;
  const cards=packCards.map((_,index)=>node('game-card',index%5*185,Math.floor(index/5)*235,160,210));deck.append(...cards);camera.append(deck);stage.append(camera);
  return {screen,stage,camera,pack,rig,stack,deck,cards,listeners,observers,get reads(){return reads;},
    project(value){projection=value;},hidden(){doc.hidden=true;listeners.get('document:visibilitychange')?.();}};
}

test('scrubbing the pack back across the handoff restores the same light and card positions',()=>{
  const scene=motionScene(),animation=createPackMotion({...scene,scrub:true});
  const sample=()=>[scene.rig['--tear-gap'],scene.rig['--interior-light'],scene.stack.y,scene.cards[0].x,scene.cards[0].opacity];
  try{
    animation.seek(.81);const dealt=sample();assert.equal(scene.reads,11);
    animation.seek(.40);const slit=sample();assert.notEqual(slit[0],dealt[0]);assert.equal(slit[4],0);
    animation.seek(.81);assert.deepEqual(sample(),dealt);
    animation.seek(.40);assert.deepEqual(sample(),slit);assert.equal(scene.reads,11);
    animation.seek(0);assert.equal(scene.rig['--tear-gap'],0);
  }finally{animation.cancel();gsap.ticker.sleep();}
});

test('real cards hand off in the current scene plane, keep their parents and end in the opened CSS state',async()=>{
  const scene=motionScene(),motion=createPackMotion(scene);
  try{
    assert.equal(scene.reads,2,'only the foil and room are measured for the opening spotlight');
    assert.equal(scene.pack.parentNode,scene.camera);assert(scene.cards.every(card=>card.parentNode===scene.deck));
    assert(scene.rig.querySelector('.pack-card-spill'));assert.equal(scene.deck.inert,true);
    assert.equal(scene.camera.children[0].className,'pack-dim');
    const floor=scene.camera.children[scene.camera.children.indexOf(scene.pack)-1],spot=scene.camera.children[scene.camera.children.indexOf(scene.pack)+1];
    const pool=scene.rig.querySelector('.pack-body').querySelector('.pack-spot-pool');
    assert.equal(floor.className,'pack-spot-floor');assert.equal(spot.className,'pack-spot');
    assert(pool&&spot.querySelector('.ps-beam'));
    assert.equal(spot.style['--px'],'950px');assert.equal(spot.style['--py'],'224px');
    const lift=parseFloat(spot.style['--lift']),beamHeight=parseFloat(spot.style['--sh2']);
    assert(lift>50,'the lamp begins above the viewport after perspective scaling');
    assert.equal(beamHeight-lift,235,'the extended beam still ends on the foil');
    assert.equal(floor.style['--fx'],'950px');assert.equal(floor.style['--fy'],'280px');
    assert(scene.rig.querySelector('.pack-burst'));assert(scene.rig.querySelector('.pack-glint'));
    scene.project(({x,y})=>{const z=1+x*.0003+y*.0006;return {x:45+(x*.86+y*.13)/z,y:-240+(y*.78-x*.05)/z};});
    const timeline=gsap.getTweensOf(scene.cards[0]).map(tween=>tween.parent).find(parent=>parent?.labels?.deal===PACK_RELEASE);
    assert(timeline);timeline.time(1.2,false);
    assert([spot,pool,floor].every(effect=>effect.opacity===1));
    assert.notEqual(scene.screen.x,0);assert.equal(scene.stage.x,0);assert.equal(scene.rig.querySelector('.pack-body').transformOrigin,'50% 0%','the top edge remains in the same frame as the illuminated mouth');
    timeline.time(PACK_RELEASE,false);
    assert.equal(scene.reads,11,'handoff takes nine fresh reads after the two spotlight measurements');
    scene.cards.forEach(card=>{
      assert(Math.abs(card.x+scene.deck.offsetLeft+card.offsetLeft+card.offsetWidth/2-1025)<1e-6);
      assert(Math.abs(card.y+scene.deck.offsetTop+card.offsetTop+card.offsetHeight/2-(180+58+scene.stack.y+137))<1e-6);
    });
    timeline.time(2.7,false);assert.equal(scene.reads,11,'card travel has no per-frame DOM measurements');
    motion.finish();await motion.finished;
    assert(scene.pack.attributes.has('data-pack-opened'));assert.equal(scene.pack.visibility,'visible');assert.equal(scene.stage.style.transform,'world-projection');
    for(const name of ['pack-burst','pack-glint','pack-dim','pack-spot','pack-spot-pool','pack-spot-floor','pack-deal-reflection'])assert.equal(scene.stage.querySelector('.'+name),null,name);
    assert.equal(scene.stack.children.length,0);
    assert(scene.cards.every(card=>card.parentNode===scene.deck&&card.opacity===1&&card.x===0&&card.y===0));
    assert(scene.deck.hidden);assert.equal(scene.deck.style.visibility,'');assert.equal(scene.deck.style.overflow,'auto');assert.equal(scene.deck.inert,false);assert.equal(scene.screen.x,0);assert.equal(scene.screen.y,0);
    assert.equal(scene.listeners.size,0);assert(scene.observers.every(observer=>!observer.connected));
    motion.reset();assert(!scene.pack.attributes.has('data-pack-opened'));motion.reset();
  }finally{motion.cancel();gsap.ticker.sleep();}
});

test('all project cards leave the pouch, fan into distinct lanes and land at their individual angles',async()=>{
  const scene=motionScene();scene.deck.clientWidth=scene.deck.offsetWidth=360;
  scene.cards.forEach((card,index)=>{
    card.offsetLeft=index%2*180;card.offsetTop=Math.floor(index/2)*235;
    card.style.getPropertyValue=name=>name==='--rest-angle'?(index-4)*2+'deg':'';
  });
  const motion=createPackMotion(scene);
  try{
    const timeline=gsap.getTweensOf(scene.cards[0]).map(tween=>tween.parent).find(parent=>parent?.labels?.deal===PACK_RELEASE);
    timeline.time(PACK_RELEASE,false);
    const card=scene.cards[0],center=()=>card.y+card.yPercent*card.offsetHeight/100;
    const origin=center(),flight=[];
    for(const elapsed of [.2,.4,.6,.8,1,1.2,1.4]){
      timeline.time(PACK_RELEASE+.012+elapsed,false);flight.push(center());
      if(elapsed===.4){
        assert(scene.cards.every(c=>c.opacity>.99&&c.z>0&&c.yPercent<0));
        assert.equal(new Set(scene.cards.map(c=>Math.round(c.xPercent))).size,scene.cards.length);
      }
    }
    const steps=flight.slice(1).map((y,i)=>y-flight[i]);
    assert(origin-Math.min(...flight)>card.offsetHeight);assert(steps[0]<0&&steps.at(-1)>0);
    const accelerations=steps.slice(1).map((dy,i)=>dy-steps[i]);
    assert(accelerations.every(dy=>dy>0&&Math.abs(dy-accelerations[0])<.02));
    timeline.time(timeline.duration()-.001,true);
    assert(scene.cards.every((c,i)=>Math.abs(c.rotation-(i-4)*2)<.01));
    motion.finish();await motion.finished;
    assert(scene.cards.every(c=>c.opacity===1&&c.x===0&&c.y===0&&c.z===0&&c.yPercent===0));
    assert.equal(scene.deck.style.overflow,'auto');
  }finally{motion.cancel();gsap.ticker.sleep();}
});

test('cancel restores the sealed scene and removes effects without leaving timers or an opened package',async()=>{
  const scene=motionScene(),motion=createPackMotion(scene);
  try{
    motion.cancel();await motion.finished;
    assert(!scene.pack.attributes.has('data-pack-opened'));assert.equal(scene.rig.rotationX,45);
    assert.equal(scene.camera.x,0);assert.equal(scene.camera.y,0);assert.equal(scene.camera.scaleX,1);assert.equal(scene.stage.style.transform,'world-projection');
    for(const name of ['pack-burst','pack-glint','pack-dim','pack-spot','pack-spot-pool','pack-spot-floor','pack-deal-reflection'])assert.equal(scene.stage.querySelector('.'+name),null,name);
    assert.equal(scene.listeners.size,0);
    assert.equal(gsap.getTweensOf([scene.rig,scene.camera,...scene.cards]).length,0);motion.finish();motion.reset();
    assert(!scene.pack.attributes.has('data-pack-opened'));
  }finally{motion.cancel();gsap.ticker.sleep();}
});

test('hidden tabs and actual layout changes finish locally while the initial resize observation does not skip the tear',async()=>{
  for(const reason of ['hidden','resize','layout']){
    const scene=motionScene(),motion=createPackMotion(scene);
    try{
      scene.observers[0].callback();assert(!scene.pack.attributes.has('data-pack-opened'));
      if(reason==='hidden')scene.hidden();
      else if(reason==='resize')scene.listeners.get('window:resize')();
      else{scene.deck.offsetWidth+=30;scene.observers[0].callback();}
      await motion.finished;
      assert(scene.pack.attributes.has('data-pack-opened'));assert.equal(scene.camera.scaleX,1);assert.equal(scene.camera.x,0);
      assert(!scene.stage.attributes.has('data-pack-measuring'));assert.equal(scene.listeners.size,0);
      assert.equal(gsap.getTweensOf([scene.rig,scene.camera,...scene.cards]).length,0);
    }finally{motion.cancel();gsap.ticker.sleep();}
  }
});
