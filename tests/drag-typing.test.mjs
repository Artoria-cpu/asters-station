import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createDragPuppet,drawDragPuppet} from '../dist/character-drag.js';

const clip=JSON.parse(gunzipSync(await readFile(new URL('../dist/character-drag.json.gz',import.meta.url))));
function renderer(puppet,options={}){
  let text=[],blocks=[];
  const ctx={save(){},restore(){},translate(){assert.fail('characters must stay on the screen grid');},rotate(){assert.fail('characters must remain upright');},
    fillText(char,x,y){text.push({char,x,y,colour:this.fillStyle,alpha:this.globalAlpha});},
    fillRect(x,y,width,height){blocks.push({x,y,width,height,colour:this.fillStyle});}};
  return {get blocks(){return blocks;},paint(typingTime=Infinity){text=[];blocks=[];drawDragPuppet(ctx,puppet,{...options,typingTime});return text;}};
}

test('lifting types occupied screen cells left to right with coloured heads and does not repeat on each loop',()=>{
  const puppet=createDragPuppet(clip,{x:800,y:100},.8,720),draw=renderer(puppet);
  const full=draw.paint(1);assert.equal(draw.blocks.length,0);
  const first=draw.paint(.11);assert(draw.blocks.length>20);assert.equal(new Set(draw.blocks.map(b=>b.colour)).size,3);
  for(const y of new Set(full.map(cell=>cell.y))){
    const early=first.filter(cell=>cell.y===y),complete=full.filter(cell=>cell.y===y);
    assert(early.length<complete.length);
    assert.deepEqual(early.map(({x,char})=>({x,char})),complete.slice(0,early.length).map(({x,char})=>({x,char})));
  }
  assert(draw.paint(.22).length>first.length);
  assert.deepEqual(draw.paint(.31),full);assert.equal(draw.blocks.length,0);
  for(let i=0;i<120;i++)puppet.advance(1/60);
  draw.paint(2);assert.equal(draw.blocks.length,0,'struggling repeats without retyping on each loop');
  assert.deepEqual(puppet.toWorld(clip.anchor.x,clip.anchor.y),{x:800,y:100});
});

test('subcell dragging and swinging sample the original crisp glyphs onto upright screen cells',()=>{
  const puppet=createDragPuppet(clip,{x:800,y:100},.8,720),grid={cw:3,ch:5,top:2};
  const draw=renderer(puppet,{grid,width:1280,height:720}),first=draw.paint();
  assert(first.every(cell=>cell.alpha===1),'held glyphs retain a fully opaque sharp core');
  for(const char of ['.',',',':',';','@','W'])assert(first.some(cell=>cell.char===char),'source detail survives: '+char);
  for(const [x,y,angle]of [[800.2,100.3,0],[815.7,114.6,.35],[760.8,130.2,-.4]]){
    puppet.move(x,y);puppet.angle=angle;puppet.advance(1/60);
    const cells=draw.paint();assert(cells.length>100);
    for(const cell of cells){
      assert(Math.abs(cell.x/grid.cw-Math.round(cell.x/grid.cw))<1e-8);
      const row=(cell.y-grid.top-grid.ch/2)/grid.ch;
      assert(Math.abs(row-Math.round(row))<1e-8);
      assert.equal(cell.char.length,1);
      const source=puppet.toLocal(cell.x+grid.cw/2,cell.y);
      const sourceRow=Math.floor(source.y/(clip.height/clip.rows)),sourceCol=Math.floor(source.x/(clip.width/clip.columns));
      assert.equal(cell.char,clip.held.samples[puppet.frame()][sourceRow][sourceCol],'retain source glyph detail at each fixed screen cell');
      assert.equal(cell.alpha,1,'source punctuation must not be replaced with translucent dense glyphs');
    }
    assert.notDeepEqual(cells,first,'the visible silhouette still follows the pose');
    assert.deepEqual(puppet.toWorld(clip.anchor.x,clip.anchor.y),{x,y});
  }
});

test('fixed-grid sampling clips to the viewport through release and stops once the puppet is gone',()=>{
  const puppet=createDragPuppet(clip,{x:370,y:230},.8,300);
  const draw=renderer(puppet,{grid:{cw:3,ch:5,top:2},width:400,height:300});
  puppet.angle=.35;puppet.release();puppet.advance(.05);
  const cells=draw.paint();assert(cells.length>0);assert(cells.every(cell=>cell.alpha>0&&cell.alpha<1));
  assert(cells.every(cell=>cell.x>=0&&cell.x+3<=400&&cell.y-2.5>=0&&cell.y+2.5<=300));
  puppet.root.y=800;assert.deepEqual(draw.paint(),[]);
  puppet.mode='gone';assert.deepEqual(draw.paint(),[]);
});
