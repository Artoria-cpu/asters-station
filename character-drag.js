import {ClipPuppet} from './cloth-puppet.js';
import {typeCursorGlyphs} from './screen-cursor.js';

export async function loadDragClip(){
  const response=await fetch('./character-drag.json.gz');
  if(!response.ok)throw new Error('Drag animation unavailable');
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if(data.width!==540||data.height!==540||data.columns!==144||data.rows!==86||data.fps!==24||data.anchor?.x!==270||data.anchor?.y!==52)throw new Error('Invalid drag animation geometry');
  for(const name of ['held','release']){
    const clip=data[name];
    if(!clip||!Number.isInteger(clip.frames)||clip.frames<1||clip.duration!==clip.frames/data.fps||clip.samples?.length!==clip.frames||
      !clip.samples.every(frame=>frame.length===data.rows&&frame.every(row=>typeof row==='string'&&row.length===data.columns)))throw new Error('Invalid drag animation frames');
  }
  return data;
}

export function createDragPuppet(data,point,scale,height){
  const puppet=new ClipPuppet(data);puppet.reset(point.x,point.y,scale);puppet.gravity=height*2.1;puppet.grab();return puppet;
}

export function drawDragPuppet(ctx,puppet,{typingTime=Infinity,grid,width=Infinity,height=Infinity,cursor=null}={}){
  const data=puppet.clips,sourceWidth=data.width/data.columns,sourceHeight=data.height/data.rows;
  const {cw=sourceWidth*puppet.scale,ch=sourceHeight*puppet.scale,top=0}=grid??{};
  const cosine=Math.cos(puppet.angle)/puppet.scale,sine=Math.sin(puppet.angle)/puppet.scale;
  ctx.save();
  ctx.font=`700 ${cw/.6}px "Courier New",monospace`;ctx.textBaseline='middle';ctx.fillStyle='#f4fbff';
  for(const [index,part]of puppet.draws().entries()){
    if(!part.opacity)continue;
    if(index)ctx.globalCompositeOperation='lighter';
    const clip=data[part.clip],sample=clip.samples[part.frame],b=clip.bounds;
    const corners=[[b.left,b.top],[b.right,b.top],[b.left,b.bottom],[b.right,b.bottom]].map(([x,y])=>puppet.toWorld(x,y));
    const firstCol=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.x))/cw));
    const lastCol=Math.min(Math.floor(width/cw)-1,Math.ceil(Math.max(...corners.map(p=>p.x))/cw)-1);
    const firstRow=Math.max(Math.ceil(-top/ch),Math.floor((Math.min(...corners.map(p=>p.y))-top)/ch));
    const lastRow=Math.min(Math.floor((height-top)/ch)-1,Math.ceil((Math.max(...corners.map(p=>p.y))-top)/ch)-1);
    for(let row=firstRow;row<=lastRow;row++){
      const y=top+row*ch,dy=y+ch/2-puppet.root.y,cells=[];
      // Resample the original glyphs on the screen grid so their sharp ink stays upright.
      for(let col=firstCol;col<=lastCol;col++){
        const dx=(col+.5)*cw-puppet.root.x;
        const sourceCol=Math.floor((dx*cosine+dy*sine+data.anchor.x)/sourceWidth);
        const sourceRow=Math.floor((-dx*sine+dy*cosine+data.anchor.y)/sourceHeight);
        const char=sample[sourceRow]?.[sourceCol];
        if(char&&char!==' ')cells.push({col,char});
      }
      const progress=Math.max(0,Math.min(1,(typingTime-((row*17%11+11)%11)*.006)/.24));
      const count=Math.floor(cells.length*progress);
      for(let i=0;i<count;i++){
        const {col,char}=cells[i],x=col*cw;
        ctx.globalAlpha=part.opacity;ctx.fillStyle='#f4fbff';
        if(progress<1&&i>=count-3){
          ctx.globalAlpha=part.opacity;ctx.fillStyle=['#a8ff8c','#8de8e5','#e9a4c8'][(row%3+3)%3];
          ctx.fillRect(x,y,cw,ch);ctx.fillStyle='#102218';
        }
        ctx.fillText(char,x,y+ch*.5);
      }
    }
  }
  if(cursor){
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle='#b9fc9d';
    ctx.font='700 7px "Courier New",monospace';ctx.textBaseline='alphabetic';
    const tip=ctx.measureText('@');
    for(const cell of typeCursorGlyphs(new Map(),cursor,0,false).values())
      ctx.fillText(cell.char,cell.x+tip.actualBoundingBoxLeft,cell.y+tip.actualBoundingBoxAscent);
  }
  ctx.restore();return {cw,ch};
}

export function bindCharacterDrag(target,{point,canStart,begin,move,end,cancel,onActive=()=>{}}){
  let pointer=null,start=null,active=false,suppressClick=false;
  const clickSurface=target.ownerDocument??target;
  clickSurface.addEventListener('pointerdown',()=>{suppressClick=false;},true);
  function clear(){
    const id=pointer;pointer=null;start=null;const wasActive=active;active=false;
    if(id!==null&&target.hasPointerCapture(id))target.releasePointerCapture(id);
    if(wasActive)onActive(false);return wasActive;
  }
  target.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointer!==null||!canStart())return;
    suppressClick=false;pointer=event.pointerId;start={x:event.clientX,y:event.clientY};target.setPointerCapture(pointer);
  });
  target.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return;
    if(!active){
      if(Math.hypot(event.clientX-start.x,event.clientY-start.y)<5)return;
      if(!canStart()||!begin(point(event))){clear();return;}
      active=true;suppressClick=true;onActive(true);
    }
    event.preventDefault();move(point(event));
  });
  function release(event){if(event.pointerId!==pointer)return;if(clear())end();}
  for(const name of ['pointerup','lostpointercapture'])target.addEventListener(name,release);
  target.addEventListener('pointercancel',event=>{if(event.pointerId===pointer&&clear())cancel();});
  clickSurface.addEventListener('click',event=>{
    if(suppressClick&&event.detail!==0){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}
  },true);
  target.addEventListener('dragstart',event=>event.preventDefault());
  return {get active(){return active;},cancel(){if(clear())cancel();}};
}
