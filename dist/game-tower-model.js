import {cassetteMiniatures} from './cassette-miniatures.js';
import {cassetteSize,placedCassetteMold,shellHitAreas} from './cassette-dimensions.js?v=112';
import {cassetteEdition} from './cassette-editions.js?v=112';
import {cassetteLabelCanvas,cassetteSpineCanvas,labelBounds} from './tower-cassette-label.js?v=112';

// Orthographic coordinates shared by the artwork and its interactive silhouettes.
export const frame={width:584,height:640};
const clamp=n=>Math.min(1,Math.max(0,n));
const mix=(a,b,t)=>a+(b-a)*t;
// Repeatable registration errors keep the same slab pose when scrolling back or changing renderer.
export function layerPose(i){
  return {x:.102*Math.sin(i*2.17),z:.075*Math.sin(i*1.31),yaw:.089*Math.sin(i*1.83)};
}
const project=([x,z,h=0])=>[.99*x-.84*z,.27*x+.34*z-h];
const unit=82, tapeW=cassetteSize.width*unit, tapeD=cassetteSize.depth*unit;
const tapeH=(cassetteSize.top-cassetteSize.bottom)*unit;
const tops=new Map();
function projectedLid(edition){
  const mold=placedCassetteMold(edition);
  if(!tops.has(mold))tops.set(mold,mold.outline.map(([x,z])=>project([x*unit,z*unit])));
  return tops.get(mold);
}
const modelPixels=100, carvingAboveLid=-(.41-cassetteSize.top)*modelPixels;
let miniatureAtlas;
export async function loadTowerMiniatures(){
  const image=new Image();
  image.src='./assets/tower-models/cassette-miniatures.webp';
  await image.decode();miniatureAtlas=image;
}

function path(g,pts,fill,line){
  g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  if(fill){g.fillStyle=fill;g.fill();}if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke();}
}
function stroke(g,a,b,color,width=1){
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function palette(top,left,right){return {top,left,right};}
const steel=palette('#c1cabc','#53645a','#34493e'),gold=palette('#e0ef67','#9baf47','#738844'),
  ink=palette('#68766c','#344039','#202c26'),chalk=palette('#e5e3d4','#a0ab97','#7c8b7b'),
  lilac=palette('#c7b2ff','#8b79be','#655990'),coral=palette('#ffc29d','#bd7f62','#966448');
// Use a separate contour for each raised object so open space beside a miniature still scrolls the page.
const reliefContours=new WeakMap();
function recordSilhouette(g,points){
  const contours=reliefContours.get(g);if(!contours)return;
  const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const half=list=>{
    const edge=[];
    for(const p of list){
      while(edge.length>=2){
        const b=edge.at(-1),a=edge.at(-2);
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
        edge.pop();
      }
      edge.push(p);
    }
    return edge.slice(0,-1);
  };
  contours.push(half(sorted).concat(half(sorted.reverse())));
}
function block(g,x,z,w,d,y,h,mat,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  const pts=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>project([x+a*c-b*s,z+a*s+b*c,y+h]));
  recordSilhouette(g,pts.concat(pts.map(([x,y])=>[x,y+h])));
  for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4];if(b[0]>a[0])continue;
    path(g,[a,b,[b[0],b[1]+h],[a[0],a[1]+h]],i%2===0?mat.left:mat.right);}
  path(g,pts,mat.top);
}
function cylinder(g,x,z,r,y,h,mat,topR=r){
  const a=project([x,z,y+h]),b=project([x,z,y]);
  const ry=r*.42,ty=topR*.42;
  if(reliefContours.has(g)){
    const ellipse=(p,rx,ry)=>Array.from({length:12},(_,i)=>[p[0]+Math.cos(i*Math.PI/6)*rx,p[1]+Math.sin(i*Math.PI/6)*ry]);
    recordSilhouette(g,ellipse(a,topR,ty).concat(ellipse(b,r,ry)));
  }
  const grd=g.createLinearGradient(b[0]-r,b[1],b[0]+r,b[1]);grd.addColorStop(0,mat.right);grd.addColorStop(.43,mat.left);grd.addColorStop(1,mat.right);
  g.beginPath();g.moveTo(a[0]-topR,a[1]);g.lineTo(b[0]-r,b[1]);g.ellipse(...b,r,ry,0,Math.PI,0,true);g.lineTo(a[0]+topR,a[1]);g.fillStyle=grd;g.fill();
  g.beginPath();g.ellipse(...a,topR,ty,0,0,2*Math.PI);g.fillStyle=mat.top;g.fill();
}
function beam(g,a,b,color,width){stroke(g,project(a),project(b),color,width);}
function ring(g,x,z,r,h,color,width){g.beginPath();g.ellipse(...project([x,z,h]),r,r*.42,0,0,2*Math.PI);g.strokeStyle=color;g.lineWidth=width;g.stroke();}
function crystal(g,x,z,h,r,mat){
  const c=project([x,z,0]),f=project([x,z,h]);const mid=c[1]-h*.53;
  recordSilhouette(g,[f,[c[0]+r,mid],c,[c[0]-r,mid]]);
  path(g,[[c[0]-r,mid],f,[c[0]+r*.28,mid+4],c],mat.left);path(g,[f,[c[0]+r,mid],[c[0]+r*.28,mid+4]],mat.top);path(g,[[c[0]+r,mid],c,[c[0]+r*.28,mid+4]],mat.right);
}
const worlds=[
  g=>{ // A stepped arena and its illuminated perimeter.
    cylinder(g,0,0,87,0,8,ink);cylinder(g,0,0,74,8,7,steel);ring(g,0,0,60,16,'#d8ea7b',3);
    for(const [x,z] of [[-65,-50],[50,-64],[-58,45],[52,53]]){
      block(g,x,z,15,15,15,7,ink);cylinder(g,x,z,4,22,22,steel);cylinder(g,x,z,7,44,5,gold);}
    crystal(g,6,-4,52,15,gold);},
  g=>{ // An hourglass in a four-post frame.
    cylinder(g,0,0,60,0,8,ink);cylinder(g,0,0,40,8,7,coral);
    cylinder(g,0,0,26,15,25,steel,5);cylinder(g,0,0,5,40,25,chalk,26);
    for(const [x,z] of [[-22,-22],[22,-22],[-22,22],[22,22]])cylinder(g,x,z,2,15,52,ink);
    cylinder(g,0,0,40,67,6,coral);ring(g,0,0,47,8,'#ffc49c',2);},
  g=>{ // A broken path cantilevers toward a floating portal.
    for(let i=0;i<7;i++)block(g,-62+i*16,36-i*12,22,32,0,8+i*7,i%2?lilac:chalk);
    block(g,54,-47,48,15,0,7,ink);block(g,35,-47,7,8,7,59,lilac);block(g,70,-47,7,8,7,59,lilac);block(g,52.5,-47,42,8,65,7,lilac);},
  g=>{ // Seven freestanding dominoes, with inset pips on each face.
    for(let i=0;i<7;i++){
      const x=-61+(i%4)*33,z=i<4?-34:35,h=43+i%3*4;
      block(g,x,z,20,9,0,h,i%3===1?gold:ink);
      for(const [dx,dy] of [[-5,9],[5,15],[-5,28],[5,34]]){const p=project([x+dx,z+4.6,dy]);g.fillStyle='#e9eada';g.beginPath();g.ellipse(...p,1.7,2.2,-.15,0,7);g.fill();}
      beam(g,[x-8,z+4.6,h/2],[x+8,z+4.6,h/2],'#94a08d',1);}},
  g=>{ // A chalkboard, desks and benches.
    block(g,-10,-52,90,6,0,57,ink);beam(g,[-44,-48,34],[16,-48,35],'#b3c79f',2);beam(g,[-43,-48,29],[5,-48,29],'#b3c79f',1);
    for(const z of [-5,39])for(const x of [-39,28]){block(g,x,z,24,12,0,13,steel);block(g,x,z,36,21,13,4,chalk);block(g,x,z+15,17,8,0,7,ink);}},
  g=>{ // An angular route winds between two turrets.
    for(const [a,b] of [[[ -83,50,1],[-20,50,1]],[[-20,50,1],[-20,-24,1]],[[-20,-24,1],[77,-24,1]]])beam(g,a,b,'#8a9775',12);
    for(const [x,z] of [[-52,-43],[46,36]]){block(g,x,z,36,36,0,8,steel);cylinder(g,x,z,12,8,23,ink);block(g,x,z,24,20,30,10,gold);block(g,x+13,z,26,7,33,5,ink);}},
  g=>{ // An alchemical vat and a bank of sample vessels.
    cylinder(g,-18,-24,44,0,14,ink);cylinder(g,-18,-24,37,14,28,steel);ring(g,-18,-24,32,43,'#293c31',6);
    crystal(g,-18,-24,66,13,lilac);block(g,39,27,51,29,0,9,ink);
    for(const x of [22,39,56]){cylinder(g,x,27,7,9,21,lilac,5);cylinder(g,x,27,4,30,11,chalk);cylinder(g,x,27,5,41,3,coral);}}
];
// Both renderers print the same label. Rasterize the type once per cartridge so
// browsing the stack never measures or wraps titles in the draw loop.
const cartridgeLabels=new WeakMap();
export function cartridgeLabel(clip){
  if(cartridgeLabels.has(clip))return cartridgeLabels.get(clip);
  const label=document.createElement('canvas');label.width=512;label.height=212;
  const ctx=label.getContext('2d'),margin=25,available=label.width-margin*2;
  ctx.fillStyle='#ece9db';ctx.fillRect(0,0,label.width,label.height);
  ctx.fillStyle='#203365';ctx.fillRect(0,0,label.width,14);
  ctx.fillStyle='#ff7038';ctx.fillRect(label.width-68,0,68,14);
  const words=clip.name.toUpperCase().split(/\s+/);
  let size=60,lines;
  for(;size>=16;size-=2){
    ctx.font='bold '+size+'px Arial';
    lines=[''];
    for(const word of words){
      const i=lines.length-1,next=lines[i]?lines[i]+' '+word:word;
      if(lines[i]&&ctx.measureText(next).width>available)lines.push(word);
      else lines[i]=next;
    }
    if(lines.length*size<=150)break;
  }
  ctx.textBaseline='middle';ctx.fillStyle='#151c29';
  lines.forEach((line,i)=>ctx.fillText(line,margin,110+(i-(lines.length-1)/2)*size,available));
  cartridgeLabels.set(clip,label);
  return label;
}
function cartridge(g,clip){
  block(g,0,0,138,39,0,11,ink);
  block(g,0,-2,142,17,10,58,steel);
  const p=project([-64,7,64]);
  g.save();g.transform(.99,.27,0,1,...p);
  g.drawImage(cartridgeLabel(clip),0,0,128,49);g.restore();
}
// A single two-colour transfer for the glazed right face in either renderer.
let coverStamp;
export function getCoverStamp(){
  if(coverStamp)return coverStamp;
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=96;
  const ink=canvas.getContext('2d');
  ink.fillStyle='#fcf1d8';
  ink.textAlign='center';ink.textBaseline='middle';
  ink.font='80px Anton, Impact, Arial, sans-serif';ink.fillText('COVER',128,45,242);
  ink.fillStyle='#f3ae73';ink.fillRect(6,85,244,5);
  coverStamp=canvas;
  return canvas;
}
let reverseStamp;
export function getReverseStamp(){
  if(reverseStamp)return reverseStamp;
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=80;
  const g=canvas.getContext('2d');
  g.strokeStyle=g.fillStyle='#dfdfd2';g.lineWidth=4;g.strokeRect(5,5,309,69);
  g.textAlign='center';g.textBaseline='middle';g.font='bold 53px Arial';g.fillText('SIDE B',159,40);
  reverseStamp=canvas;return canvas;
}
// Cache the transport face in its own flat coordinates and project it onto each exposed lid.
const transportPrints=new Map();
function transportCanvas(edition){
  const key=edition.style+edition.winding+edition.side;
  if(transportPrints.has(key))return transportPrints.get(key);
  const transport=document.createElement('canvas');transport.width=710;transport.height=444;
  const g=transport.getContext('2d');
  const disk=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();};
  if(edition.style==='smoke'){
    // Interior guides visible through the tinted housing.
    for(const [x,y,r] of [[78,367,23],[632,367,23],[209,206,85],[501,206,80]]){
      disk(x,y,r,'#3b4142');disk(x,y,r*.72,'#676d6c');disk(x,y,r*.24,'#262c2c');
    }
    g.lineWidth=3;g.strokeStyle='#51423c';g.beginPath();g.moveTo(150,144);g.lineTo(59,369);g.lineTo(651,369);g.lineTo(548,153);g.stroke();
  }else if(edition.style==='hifi'||edition.style==='ruled'){
    g.fillStyle='#94999136';
    for(let i=0;i<18;i++){
      const n=9+i*4;
      if(edition.style==='hifi'){g.fillRect(13,345+n,684,1);g.fillRect(11,n,689,1);}
      else{g.fillRect(29+i*2,112,1,210);g.fillRect(645+i*2,112,1,210);}
    }
  }
  // These are the actual openings of the six shell molds, drawn in lid coordinates.
  const split=edition.style==='arc'||edition.style==='ruled';
  g.beginPath();
  if(split){
    const r=edition.style==='arc'?52:59,middle=edition.style==='arc'?108:134;
    for(const x of [209,501]){g.moveTo(x+r,206);g.arc(x,206,r,0,2*Math.PI);}
    g.roundRect(355-middle/2,206-(edition.style==='arc'?32:37),middle,edition.style==='arc'?64:74,7);
  }else if(edition.style==='hifi'){
    g.roundRect(81,106,548,200,62);
  }else if(edition.style==='data'){
    const x=127,y=139,w=496,h=134,c=24;
    g.moveTo(x+c,y);g.lineTo(x+w-c,y);g.lineTo(x+w,y+c);g.lineTo(x+w,y+h-c);
    g.lineTo(x+w-c,y+h);g.lineTo(x+c,y+h);g.lineTo(x,y+h-c);g.lineTo(x,y+c);g.closePath();
  }else if(edition.style==='smoke'){
    g.roundRect(26,22,658,389,13);
  }else g.roundRect(115,124,480,164,40);
  g.fillStyle=edition.style==='smoke'?'#69757944':'#14171a';g.fill();
  g.strokeStyle=split?'#888780':'#585e61';g.lineWidth=4;g.stroke();g.save();g.clip();
  for(const [x,r] of [[209,56+edition.winding*29],[501,85-edition.winding*29]]){
    disk(x,206,r,'#553627');
    for(let a=r-3;a>43;a-=3){g.beginPath();g.arc(x,206,a,0,Math.PI*2);g.strokeStyle=a%2?'#714e3b':'#422c25';g.lineWidth=1.2;g.stroke();}
    disk(x,206,44,'#a19b8f');disk(x,206,37,edition.hub);disk(x,206,28,'#242625');
    g.save();g.translate(x,206);
    for(let j=0;j<6;j++){g.rotate(Math.PI/3);g.fillStyle=edition.hub;g.fillRect(-5,-32,10,12);}
    g.restore();
  }
  g.fillStyle='#c9d4d319';g.beginPath();g.moveTo(112,149);g.lineTo(598,131);g.lineTo(598,145);g.lineTo(112,168);g.fill();
  g.restore();
  for(const [x,y] of [[23,21],[687,21],[23,419],[687,419]]){
    disk(x,y,10,'#272a2a');
    if(edition.side==='A'){
      disk(x,y,6.5,'#b1ada1');g.fillStyle='#3e4242';g.fillRect(x-4.5,y-1.2,9,2.4);g.fillRect(x-1.2,y-4.5,2.4,9);
    }
  }
  const shieldWidth={studio:267,ruled:240,hifi:292,smoke:260,data:284,arc:213}[edition.style];
  const inset=edition.style==='arc'?45:22, shoulderY=edition.style==='arc'?326:356;
  g.fillStyle=edition.style==='smoke'?'#424a4c7a':'#202428';g.beginPath();
  g.moveTo(355-shieldWidth,439);g.lineTo(355-shieldWidth+inset,shoulderY);
  if(edition.style==='hifi')g.quadraticCurveTo(355,shoulderY-34,355+shieldWidth-inset,shoulderY);
  else g.lineTo(355+shieldWidth-inset,shoulderY);
  g.lineTo(355+shieldWidth,439);g.closePath();g.fill();g.strokeStyle='#696b68';g.lineWidth=2;g.stroke();
  if(edition.style==='arc'){
    for(const side of [-1,1]){const x=355+side*246;g.fillStyle='#111417';g.fillRect(x,327,3,108);}
  }
  for(const x of [146,564]){disk(x,414,10,'#0a0d0e');disk(x,414,6,'#3c3e3e');}
  transportPrints.set(key,transport);return transport;
}
function surfacePrint(g,index,clip,rise,showFace){
  const dx=tapeW/2,dz=tapeD/2,edition=cassetteEdition(index),mold=placedCassetteMold(edition);
  if(showFace){
    g.save();g.transform(.99,.27,-.84,.34,0,0);
    if(edition.side==='B')g.scale(1,-1);
    g.drawImage(transportCanvas(edition),-dx,-dz,tapeW,tapeD);
    const {left,right,back,front}=labelBounds;
    g.drawImage(cassetteLabelCanvas(clip,index),left*unit,back*unit,(right-left)*unit,(front-back)*unit);
    g.restore();
  }
  // The exposed magnetic ribbon runs across five molded holes on the long edge.
  g.save();g.transform(.99,.27,0,rise,...project([-dx,dz]));
  if(edition.side==='B'){
    for(const x of [-1.18,1.18]){
      g.fillStyle='#1b2022';g.fillRect(dx+(x-.115)*unit,6,.23*unit,tapeH-13);
    }
    g.fillStyle='#5d605d';g.fillRect(dx+(1.18-.084)*unit,10,.168*unit,.12*unit);
    g.drawImage(getReverseStamp(),dx-.83*unit,9,.62*unit,.154*unit);
  }else for(const [at,width] of [[.14,.11],[.285,.075],[.395,.21],[.64,.075],[.75,.11]]){
    const x=tapeW*at,w=tapeW*width;
    g.fillStyle='#0b0e10';g.fillRect(x,7,w,tapeH-13);
    g.fillStyle='#6a4734';g.fillRect(x,14,w,7);
    g.fillStyle='#a37754';g.fillRect(x,14,w,1);
  }
  if(clip.isCover){
    const [centre,w]=mold.cheek;
    g.drawImage(getCoverStamp(),dx+(centre-w/2)*unit,8,w*unit,14);
  }
  g.restore();
  g.save();g.transform(.84,-.34,0,rise,...project([dx,dz]));
  const margin=dz-(mold.spineZ+mold.spineWidth/2)*unit;
  g.drawImage(cassetteSpineCanvas(clip,index),margin,4,mold.spineWidth*unit,.304*unit);
  g.restore();
}
function slab(g,index,clip,selected,rise,exposed,relief,top){
  const h=tapeH*rise,bevel=2*rise;
  const edition=cassetteEdition(index);
  for(let i=0;i<top.length;i++){
    const a=top[i],b=top[(i+1)%top.length];if(b[0]>a[0])continue;
    const left=b[1]<a[1],mid=[a[0],a[1]+h],end=[b[0],b[1]+h];
    path(g,[a,b,end,mid],selected?(left?'#244bd2':'#172f88'):(left?edition.body:edition.style==='smoke'?'#596268':'#292b2c'));
    stroke(g,[a[0],a[1]+bevel],[b[0],b[1]+bevel],selected?'#6b87e7':'#636663',1.3);
    stroke(g,[a[0],a[1]+h*.51],[b[0],b[1]+h*.51],selected?'#12245f':'#171a1b',1.4);
  }
  path(g,top,selected?'#2e57df':edition.style==='smoke'?'#858d8e':edition.body,selected?'#6f90e5':'#64665f');
  surfacePrint(g,index,clip,rise,exposed);
  if(relief>.005){
    const sprite=miniatureAtlas&&cassetteMiniatures[index];
    g.save();g.scale(1,relief);g.globalAlpha*=Math.min(1,relief*2);
    if(sprite){
      const [x,y,w,h]=sprite.rect;
      g.drawImage(miniatureAtlas,...sprite.src,x*modelPixels,carvingAboveLid+y*modelPixels,w*modelPixels,h*modelPixels);
      const contours=reliefContours.get(g);
      if(contours)for(const line of sprite.outlines)contours.push(line.map(([u,v])=>[u*modelPixels,carvingAboveLid+v*modelPixels]));
    }else if(clip.src&&worlds[index])worlds[index](g);else cartridge(g,clip);
    g.restore();
  }
}
function cursor(g,p,color,alpha){
  if(alpha<=0)return;g.save();g.globalAlpha*=alpha;g.translate(...p);g.shadowColor='#2225';g.shadowBlur=3;g.shadowOffsetY=2;
  path(g,[[0,0],[4,25],[9,17],[16,22],[19,19],[13,13],[23,11]],color,'#fcfff3');g.restore();
}
export function drawTower(g,clips,state,active,hovered,focusVisible,view=frame){
  const {plane,rise,cut,exit,focus,solo,returned,opening}=state;
  const count=clips.length,pitch=50,cx=view.width/2;
  const built=rise*count,head=Math.max(0,built-1);
  const track=mix(head,focus,returned);
  const base=view.height*(.55+.09*opening)+track*pitch;
  const layerY=i=>base-i*pitch-clamp(i-focus)*(191+72*solo)*opening;
  const areas=Array(clips.length).fill(null);
  if(plane<=0)return areas;
  g.save();g.translate(cx,base+56);g.scale(1,.25);
  const shade=g.createRadialGradient(0,0,6,0,0,200);shade.addColorStop(0,'#2b36275c');shade.addColorStop(1,'#2b362700');
  g.fillStyle=shade;g.globalAlpha=plane*(1-solo*.48);g.fillRect(-200,-200,400,400);g.restore();
  const dx=tapeW/2,dz=tapeD/2;
  const corners=[[dx,-dz],[dx,dz],[-dx,dz],[-dx,-dz],[dx,-dz]].map(p=>project(p));
  const step=Math.min(3,Math.floor(plane*4)),f=plane*4-step;
  const end=corners[step].map((n,j)=>mix(n,corners[step+1][j],f));
  if(rise<1){
    g.save();g.translate(cx,base);g.globalAlpha=1-rise;
    if(plane>.97)path(g,projectedLid(cassetteEdition(0)),'#bcc6ae');
    g.beginPath();g.moveTo(...corners[0]);for(let i=1;i<=step;i++)g.lineTo(...corners[i]);g.lineTo(...end);g.strokeStyle='#5847a7';g.lineWidth=2.5;g.stroke();g.restore();
  }
  let toolPoint=[cx+end[0],base+end[1]];
  if(rise>0){
    for(let i=0;i<count;i++){
      const h=clamp(built-i);if(!h)break;
      const sel=i===active,dist=i-focus,y=layerY(i);
      const pose=layerPose(i),ox=cx+(pose.x-pose.z)*72;
      const scale=sel?1+solo*.04:1;
      const tilt=pose.yaw*.38-.065*clamp(1-Math.abs(dist))*opening,cos=Math.cos(tilt),sin=Math.sin(tilt);
      g.save();g.translate(ox,y);g.rotate(tilt);g.scale(scale,scale);
      const exposed=sel||i===Math.ceil(built)-1;
      const clip=clips[i],relief=sel&&(clip.src||clip.url)?cut:0;
      const contours=[];
      if(relief>0&&exit>.99)reliefContours.set(g,contours);
      const top=projectedLid(cassetteEdition(i));
      slab(g,i,clip,sel,h,exposed,relief,top);
      reliefContours.delete(g);
      if(i===hovered||sel&&focusVisible){g.beginPath();top.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.strokeStyle='#6752c6';g.lineWidth=2.5;g.stroke();}
      // The hit mask follows the visible lid and side faces in their actual projected coordinates.
      const shell=shellHitAreas(top,top.map(([x,y])=>[x,y+tapeH*h]),placedCassetteMold(cassetteEdition(i)).isStepped);
      areas[i]=[...shell,...contours.map(poly=>poly.map(([x,v])=>[x,v*relief]))].map(poly=>poly.map(([x,v])=>[ox+(x*cos-v*sin)*scale,y+(x*sin+v*cos)*scale]));
      if(cut===0)toolPoint=[ox+corners[0][0],y+corners[0][1]];
      g.restore();
    }
    if(cut>0&&exit<1){
      toolPoint=[cx+mix(-115,115,cut),layerY(active)+10*Math.sin(Math.PI*cut)];
      stroke(g,[toolPoint[0]-20,toolPoint[1]-4],toolPoint,'#698fff',3);
    }
  }
  cursor(g,toolPoint,cut>0?'#674beb':'#373e36',(1-exit)*Math.min(1,plane*7));
  return areas;
}

