import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {characterOrigin,characterViewport,clipBounds,createCharacter} from '../dist/character.js';
const load=async name=>JSON.parse(gunzipSync(await readFile(new URL(`../dist/character-${name}.json.gz`,import.meta.url))));

test('idle positions and right-wall actions stay to the right of the reserved text area at desktop and full-screen sizes',async()=>{
  const actions=(await load('actions')).clips;
  actions.observe=await load('observe');actions.tilt=await load('tilt');
  const contact=clipBounds(actions.right).max;
  for(const [width,height,inset]of [[1024,768,300],[1440,900,360],[1920,1080,420],[2560,1440,480],[3440,1440,500]]){
    for(const [name,clip]of Object.entries(actions)){
      const bounds=clipBounds(clip);
      const {columns,cw}=characterViewport(width,height,false,{left:inset,span:bounds.max-bounds.min}),safeLeft=inset/cw;
      for(const time of [0,4.5,5.75,8])for(const position of [0,.04,.3,.7,.96,1]){
        const origin=characterOrigin(name,time,position,columns,contact,bounds,safeLeft);
        assert((origin+bounds.min)*cw>=inset,`${width}: ${name} crosses the text boundary`);
        assert(origin+bounds.max<=columns,`${width}: ${name} leaves the screen`);
      }
    }
  }
});

test('left-wall action cannot be starved by random selection and touches the real edge at full size',async()=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]])),random=Math.random;
  let next,now=performance.now(),ink=[];
  try{
    Math.random=()=>0;
    globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
    globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
    globalThis.requestAnimationFrame=fn=>{next=fn;};
    const ctx={clearRect(){ink=[];},fillRect(){},setTransform(){},fillText(text,x){if(text.trim())ink.push(x+text.search(/\S/)*parseFloat(this.font.split(' ')[1])*.6);}};
    const canvas={clientWidth:1920,clientHeight:1080,dataset:{},getContext:()=>ctx};
    const player=await createCharacter(canvas,{getSafeLeft:()=>900});
    let contact=false,exited=false;
    now=performance.now();
    for(let i=0;i<6500;i++){
      now+=1000/60;next(now);
      if(canvas.dataset.action==='left'){
        assert.deepEqual(player.getViewport(),characterViewport(1920,1080),'wall action must not be scaled to the text gap');
        if(+canvas.dataset.sampleTime>6.9&&+canvas.dataset.sampleTime<7.1){
          contact=true;assert.equal(+canvas.dataset.origin,0);assert.equal(Math.min(...ink),0);
          assert.equal(canvas.dataset.textSide,'right');
        }
      }else if(contact){
        if(+canvas.dataset.typingTime<.25)assert.equal(canvas.dataset.textSide,'right');
        if(+canvas.dataset.typingTime>.3){assert.equal(canvas.dataset.textSide,'left');exited=true;break;}
      }
    }
    assert(contact&&exited);
  }finally{Math.random=random;for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('the live character fits a narrow remaining area and keeps the same safe anchor during gaze',async()=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));let next,now=performance.now();
  try{
    globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
    globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
    globalThis.requestAnimationFrame=fn=>{next=fn;};
    let ink=[];
    const ctx={clearRect(){ink=[];},fillRect(){},setTransform(){},fillText(text,x){if(text.trim())ink.push({first:x+text.search(/\S/)*parseFloat(this.font.split(' ')[1])*.6,last:x+text.trimEnd().length*parseFloat(this.font.split(' ')[1])*.6});}};
    const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
    const player=await createCharacter(canvas,{paused:true,getSafeLeft:()=>900});
    assert(ink.length>0);assert(ink.every(row=>row.first>=899&&row.last<=1281));
    const grid=player.getViewport(),origin=canvas.dataset.origin;
    player.setPaused(false);now=performance.now();
    for(let i=0;i<400;i++){
      player.lookAt({x:1250,y:400});now+=1000/60;next(now);
      assert.equal(canvas.dataset.origin,origin);assert.deepEqual(player.getViewport(),grid);
      assert(ink.every(row=>row.first>=899&&row.last<=1281),'gaze cannot enter the protected area');
    }
  }finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
