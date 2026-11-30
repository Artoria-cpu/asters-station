import test from 'node:test';
import assert from 'node:assert/strict';
import { bootCell, createAsciiBoot } from '../dist/ascii-boot.js';

function withBoot(check,{reduced=false}={}) {
  const names=['document','matchMedia','devicePixelRatio','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','addEventListener','removeEventListener','performance'];
  const saved=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  let now=1000,next,request=0,reveals=0,draws=0,marks=[];
  const listeners=new Map(),ctx={globalAlpha:1,setTransform(){},clearRect(){marks=[];draws++;},
    fillRect(x,y,width,height){marks.push({kind:'rect',x,y,width,height,fill:this.fillStyle,alpha:this.globalAlpha});},
    fillText(text,x,y){marks.push({kind:'text',text,x,y,fill:this.fillStyle,alpha:this.globalAlpha,font:this.font});}
  };
  const canvas={clientWidth:160,clientHeight:120,dataset:{},getContext:()=>ctx};
  const globals={document:{hidden:false},matchMedia:()=>({matches:reduced}),devicePixelRatio:1,ResizeObserver:class{observe(){}},
    requestAnimationFrame:callback=>{next=callback;return ++request;},cancelAnimationFrame:()=>{next=null;},
    addEventListener:(type,callback)=>listeners.set(type,callback),removeEventListener:type=>listeners.delete(type),performance:{now:()=>now}
  };
  try {
    for(const [name,value] of Object.entries(globals))Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
    const control=createAsciiBoot(canvas,{onReveal:()=>reveals++});
    check({control,canvas,listeners,get marks(){return marks;},get draws(){return draws;},get reveals(){return reveals;},
      step(ms=100){now+=ms;const callback=next;next=null;callback?.(now);},hidden(value){globals.document.hidden=value;}
    });
  } finally {
    for(const [name,descriptor] of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];
  }
}

test('opening field uses small diverse monochrome glyphs with independent change cadences',()=>withBoot(boot=>{
  assert.equal(boot.canvas.dataset.phase,'blue');
  assert.equal(boot.marks.filter(mark=>mark.kind==='text').length,0);
  for(let i=0;i<5;i++)boot.step();
  const initial=boot.marks.filter(mark=>mark.kind==='text');
  assert.equal(initial.length,800);
  assert(initial.every(mark=>mark.font.startsWith('6px ')&&mark.fill==='#dce8fa'));
  assert(new Set(initial.map(mark=>mark.text)).size>70,'include lower-case letters and punctuation, without repeated row patterns');
  assert(initial.some(mark=>/[a-z]/.test(mark.text)));
  assert(boot.marks.filter(mark=>mark.kind==='rect').every(mark=>mark.fill==='#233565'));
  boot.step();
  const next=boot.marks.filter(mark=>mark.kind==='text'),changed=next.filter((mark,index)=>mark.text!==initial[index].text).length;
  assert(changed>initial.length*.2&&changed<initial.length*.95,'some cells change while others hold their glyph');
  assert(next.every(mark=>mark.fill==='#dce8fa'),'unreached cells remain monochrome even when their glyph changes');
}));

test('inverse blocks stay on the eroding edge while the entire opening remains monochrome',()=>withBoot(boot=>{
  for(let i=0;i<5;i++)boot.step();
  assert(boot.marks.every(mark=>['#233565','#dce8fa'].includes(mark.fill)));
  for(let i=0;i<8;i++)boot.step();
  assert(boot.marks.some(mark=>mark.kind==='rect'&&mark.fill==='#dce8fa'),'active dissolve retains its bright blocks');
  assert(boot.marks.some(mark=>mark.kind==='text'&&mark.fill==='#233565'),'bright blocks retain readable reversed glyphs');
  assert(boot.marks.some(mark=>mark.kind==='text'&&mark.x===156&&mark.y===3&&mark.fill==='#dce8fa'),'unreached corner remains monochrome');
  assert(boot.marks.filter(mark=>mark.kind==='rect'&&mark.fill==='#dce8fa').every(mark=>mark.alpha<1),'solid untouched cells never become inverse blocks');
  const glyphs=boot.marks.filter(mark=>mark.kind==='text');
  assert(glyphs.every(mark=>mark.x%4===0&&(mark.y-3)%6===0),'the texture erodes in place instead of becoming a particle cloud');
  assert.equal(new Set(glyphs.map(mark=>`${mark.x}:${mark.y}`)).size,glyphs.length,'no detached duplicate trails remain');
}));

test('every opening frame uses only cold white ink and the blue grey background',()=>withBoot(boot=>{
  const palette=new Set(['#dce8fa','#233565','#214cb8']);
  for(let frame=0;frame<34;frame++) {
    assert(boot.marks.every(mark=>palette.has(mark.fill)),'no coloured palette enters during glyph changes or erosion');
    boot.step();
  }
  assert.equal(boot.canvas.dataset.phase,'done');
}));

test('erosion joins into coherent patches and clears monotonically without a final global fade',()=>{
  for(const x of [0,.25,.5,.75,1])for(const y of [0,.3,.7,1])for(const seed of [0,.5,1]) {
    let previous=1;
    assert.equal(bootCell(x,y,0,seed).opacity,1);
    for(let time=0;time<=3.25;time+=.05) {
      const cell=bootCell(x,y,time,seed);
      assert(cell.opacity>=0&&cell.opacity<=previous);previous=cell.opacity;
      assert.equal(cell.dx,0);assert.equal(cell.dy,0);
    }
    assert.equal(bootCell(x,y,3.2,seed).opacity,0);
  }
  const cols=96,rows=60,field=Array.from({length:rows},(_,row)=>Array.from({length:cols},(_,col)=>bootCell(col/cols,row/rows,1.5,.5).opacity));
  const flat=field.flat(),clear=flat.filter(value=>value===0).length,opaque=flat.filter(value=>value===1).length;
  assert(clear>flat.length*.15&&opaque>flat.length*.4,'revealed areas and intact dense texture coexist');
  assert(clear+opaque>flat.length*.7,'only a limited advancing boundary is partially transparent');
  let adjacent=0,matching=0;
  for(let row=0;row<rows;row++)for(let col=1;col<cols;col++) {
    adjacent++;if((field[row][col]>.5)===(field[row][col-1]>.5))matching++;
  }
  assert(matching/adjacent>.97,'neighboring cells form connected fronts instead of random pinholes');
  const edge=field.map(row=>row.findIndex(value=>value>.5));
  assert(Math.max(...edge)-Math.min(...edge)>12,'the advancing edge is organically uneven rather than a straight wipe');
});

test('pause and hidden tabs hold the field; resume preserves reveal and completion timing',()=>withBoot(boot=>{
  for(let i=0;i<3;i++)boot.step();
  boot.control.setPaused(true);const paused=boot.draws;
  for(let i=0;i<20;i++)boot.step();
  assert.equal(boot.draws,paused);assert.equal(boot.reveals,0);
  boot.control.setPaused(false);boot.hidden(true);
  for(let i=0;i<10;i++)boot.step();
  assert.equal(boot.draws,paused);
  boot.hidden(false);for(let i=0;i<7;i++)boot.step();
  assert(boot.draws>paused);assert.equal(boot.reveals,0);assert.equal(boot.canvas.hidden,false);
  for(let i=0;i<21;i++)boot.step();
  assert.equal(boot.reveals,0,'the character must wait until the opening has cleared completely');
  assert.equal(boot.canvas.hidden,false);
  for(let i=0;i<5;i++)boot.step();
  assert.equal(boot.canvas.hidden,true);assert.equal(boot.canvas.dataset.phase,'done');assert.equal(boot.reveals,1);
}));

test('skip and reduced motion reveal content without leaving the opening overlay',()=>{
  withBoot(boot=>{
    boot.listeners.get('keydown')({key:'Escape'});
    assert.equal(boot.canvas.hidden,true);assert.equal(boot.reveals,1);assert.equal(boot.listeners.size,0);
  });
  withBoot(boot=>{
    assert.equal(boot.canvas.hidden,true);assert.equal(boot.reveals,1);assert.equal(boot.draws,0);
  },{reduced:true});
});

test('clicks and scrolling leave the power-on sequence to finish naturally',()=>withBoot(boot=>{
  assert(!boot.listeners.has('wheel'));
  assert(!boot.listeners.has('pointerdown'));
  for(let i=0;i<6;i++)boot.step();
  assert.equal(boot.reveals,0);
  for(let i=0;i<28;i++)boot.step();
  assert.equal(boot.reveals,1);
}));
