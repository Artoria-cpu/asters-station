import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {characterFrame,characterViewport,characterOrigin,clipBounds,placeCharacter,createCharacter} from '../dist/character.js';

test('peek types into a large side close-up, switches crop offscreen, and returns at half-body height',async()=>{
  const data=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-peek.json.gz',import.meta.url))));
  assert.deepEqual(data.settings,{speed:1,strength:0,center:.5,radius:.82,lensSpace:'screen'});
  assert.equal(data.duration,8);assert.equal(data.frames.length,240);
  assert(data.frames.every(frame=>frame.length===74&&frame.every(row=>row.length===220)));
  const at=t=>data.frames[characterFrame(t,data)];
  const ink=frame=>frame.join('').replace(/\s/g,'').length;
  assert.equal(ink(at(0)),0);assert(ink(at(.5))>0&&ink(at(.5))<200);
  assert(ink(at(1.6))>1800,'the moving face must finish typing into a readable image');
  assert.equal(ink(data.frames[152]),0);assert.equal(ink(data.frames[153]),0,'crop changes while the character is offscreen');
  const face=clipBounds({frames:[at(2)]}),entry=clipBounds({frames:[at(7)]});
  const grid=characterViewport(1280,720,true),normal=characterViewport(1280,720);
  for(const [width,height]of [[1024,768],[1920,1080],[2560,1440],[3440,1440]]){
    const grid=characterViewport(width,height,true,{left:width*.6,span:220});
    assert.deepEqual(grid,characterViewport(width,height,true),'text protection must not shrink the peek');
    assert(Math.abs(grid.top+74*grid.ch-height*.955)<1e-9,'keep the original lower anchor instead of lifting the face');
    assert(grid.top+6*grid.ch>=0&&grid.top+6*grid.ch<height*.008,'enlargement brings the hair to the top within one grid rounding step');
    assert(grid.top+71*grid.ch>height*.91,'the lower hair remains near the bottom of the display');
    assert.equal((characterOrigin('peek',2,0,grid.columns,220,face,width/grid.cw)+face.max)*grid.cw,width);
  }
  assert(grid.top+71*grid.ch<720*.94,'lower hair stays clear of the curved glass border');
  assert((face.max-face.min)*grid.cw>(entry.max-entry.min)*normal.cw*1.5,'the walking half-body is smaller than the peek');
  for(const time of [1.6,2,3,4]) {
    const frame=at(time);
    assert(frame.slice(0,4).every(row=>!row.trim()),'keep clear space above the complete hair silhouette');
    assert(frame.slice(71).every(row=>!row.trim()),'no torso or hanging cable can continue below the head');
  }
  assert(at(7)[73].trim(),'the half-body continues below the bottom edge instead of showing feet');
  for(const time of [0,2,5,7])assert.equal(characterOrigin('peek',time,0,grid.columns,220),grid.columns-220,'a fixed side crop must not slide at rest');
  assert.equal(ink(placeCharacter(at(2),grid.columns-220,grid.columns)),ink(at(2)));
  const portrait=characterViewport(362,806,true);
  assert((face.max-face.min)*portrait.cw<362*.8,'a fullscreen portrait display must keep the entire face visible');
  assert.equal(ink(placeCharacter(at(2),portrait.columns-220,portrait.columns)),ink(at(2)),'narrow displays cannot crop the close-up at the left edge');
});

test('close-up uses normal-size glyphs and bottom emergence can occur as an idle activity',async t=>{
  const keys=['fetch','document','devicePixelRatio','ResizeObserver','requestAnimationFrame'];
  const saved=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
  t.after(()=>{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  t.mock.method(Math,'random',()=>.99);
  globalThis.fetch=async url=>new Response(await readFile(new URL('../dist/'+url,import.meta.url)));
  globalThis.document={hidden:false};globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
  let next,now,draws=[];globalThis.requestAnimationFrame=fn=>{next=fn;};
  const ctx={clearRect(){draws=[];},fillRect(){},setTransform(){},fillText(text,x,y){draws.push({text,x,y,font:this.font});}};
  const canvas={clientWidth:1280,clientHeight:720,dataset:{},getContext:()=>ctx};
  const player=await createCharacter(canvas);now=performance.now();
  const step=()=>{now+=100;next(now);};
  for(let i=0;i<30&&canvas.dataset.transition==='true';i++)step();
  const normal=characterViewport(1280,720),font=`700 ${normal.cw/.6}px "Courier New",monospace`;
  assert.equal(ctx.font,font);assert.equal(+canvas.dataset.fontSize,normal.cw/.6);
  assert(player.getViewport().ch>normal.ch*1.5,'the face keeps its enlarged silhouette');
  assert(draws.length>100,'more small glyph rows fill the enlarged face');
  assert(draws.every(draw=>draw.font===font&&draw.text.length===normal.columns));
  for(let i=0;i<120&&canvas.dataset.action!=='idle';i++)step();
  assert.equal(ctx.font,font,'returning to normal size does not change the font');
  for(let i=0;i<25&&canvas.dataset.transition==='true';i++)step();
  assert(player.snap());for(let i=0;i<20&&canvas.dataset.action==='snap';i++)step();
  for(let i=0;i<140&&canvas.dataset.action==='idle';i++)step();
  assert.equal(canvas.dataset.action,'emerge','bottom entry can be selected without a climb');
  assert.equal(canvas.dataset.transition,'true');
  for(let i=0;i<25&&canvas.dataset.transition==='true';i++)step();
  for(let i=0;i<5;i++)step();
  const firstTop=draws.findIndex(draw=>draw.text.trim());
  assert(firstTop>40,'the emerging head begins at the bottom');
  for(let i=0;i<20;i++)step();
  assert.equal(canvas.dataset.action,'emerge');
  assert(draws.findIndex(draw=>draw.text.trim())<firstTop,'the original character rises from the bottom');
  assert.equal(ctx.font,font);
  for(let i=0;i<30&&canvas.dataset.action==='emerge';i++)step();
  assert.equal(canvas.dataset.action,'idle');
});
