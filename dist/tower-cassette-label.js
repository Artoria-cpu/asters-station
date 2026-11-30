import {cassetteEdition} from './cassette-editions.js?v=112';

// X and Z bounds on the cassette lid. Image row zero faces the back of the tape.
export const labelBounds = {left:-1.53, right:1.53, back:-.98, front:.57};
const width=640, height=324;
const labels=new WeakMap();
let grain;

function paperGrain(){
  if(grain)return grain;
  grain=document.createElement('canvas');
  grain.width=grain.height=64;
  const ctx=grain.getContext('2d'),pixels=ctx.createImageData(64,64);
  let seed=3191;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    const light=seed%2===0;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=light?255:35;
    pixels.data[i+3]=seed%19;
  }
  ctx.putImageData(pixels,0,0);
  return grain;
}

function titleLines(name){
  if(name.length<=38)return [name];
  const middle=name.length/2;
  let split=-1;
  for(let i=0;i<name.length;i++){
    if(name[i]===' '&&(split<0||Math.abs(i-middle)<Math.abs(split-middle)))split=i;
  }
  return split<0?[name]:[name.slice(0,split),name.slice(split+1)];
}

// These are the clearances around the *outer* lip of each mold, in world units.
// The reel wells, spindle bearings and acrylic are separate 3D parts underneath.
function cutPaper(g,style){
  const px=width/(labelBounds.right-labelBounds.left),py=height/(labelBounds.front-labelBounds.back);
  g.save();
  g.globalCompositeOperation='destination-out';
  g.scale(px,py);g.translate(-labelBounds.left,-labelBounds.back);
  g.fillStyle='#fff';g.beginPath();
  function windowAt(x,w,d,r){
    g.roundRect(x-w/2,-.08-d/2,w,d,r);
  }
  if(style==='ruled'||style==='arc'){
    const radius=style==='arc'?.35:.337;
    for(const x of [-.73,.73]){g.moveTo(x+radius,-.08);g.arc(x,-.08,radius,0,2*Math.PI);}
    if(style==='arc')windowAt(0,.632,.412,.032);
    else windowAt(0,.742,.442,.047);
  }else if(style==='hifi'){
    windowAt(0,2.812,1.072,.33);
  }else if(style==='data'){
    const x=.10,w=2.552,d=.742,c=.138,y=-.08;
    const pts=[[-w/2+c,-d/2],[w/2-c,-d/2],[w/2,-d/2+c],[w/2,d/2-c],
      [w/2-c,d/2],[-w/2+c,d/2],[-w/2,d/2-c],[-w/2,-d/2+c]];
    pts.forEach(([dx,dz],i)=>i?g.lineTo(x+dx,y+dz):g.moveTo(x+dx,y+dz));g.closePath();
  }else{
    windowAt(0,2.438,.858,.222);
  }
  g.fill();g.restore();
}

function printSideB(g,project,index,edition){
  const {style,stock,ink,accent}=edition;
  const clear=style==='smoke',data=style==='data';
  g.save();
  // This is printed on the other half. Keep its type upright when the head edge faces away.
  g.translate(0,height);g.scale(1,-1);
  g.fillStyle=stock;
  if(clear){
    g.beginPath();g.roundRect(13,274,614,48,6);g.fill();
  }else if(!data){
    g.beginPath();g.roundRect(10,3,width-20,height-6,8);g.fill();
    g.save();g.clip();g.fillStyle=g.createPattern(paperGrain(),'repeat');g.fillRect(0,0,width,height);g.restore();
  }
  const y=clear?276:245,h=clear?43:68;
  const band=style==='arc'?'#252c54':style==='hifi'?accent:ink;
  const print=data?ink:band;
  g.fillStyle=band;g.fillRect(19,y,56,h);
  g.fillStyle=data?stock:clear?'#eeeae0':'#f5f2df';g.textBaseline='middle';
  g.font='bold '+(clear?34:53)+'px Arial';g.fillText('B',28,y+h*.51,38);
  g.fillStyle=print;g.fillRect(89,y+1,442,2);g.fillRect(89,y+h-2,442,2);
  const lines=titleLines(project.name.trim());
  const size=lines.length===1?(clear?25:38):(clear?14:22);
  g.font='italic bold '+size+'px Arial';
  lines.forEach((line,i)=>g.fillText(line,93,y+h/2+(i-(lines.length-1)/2)*size,431));
  g.font='bold '+(clear?30:43)+'px monospace';g.fillText(String(index+1).padStart(2,'0'),548,y+h/2,69);
  if(!clear){
    g.fillStyle=print;g.fillRect(19,13,600,3);g.font='bold 15px monospace';
    g.fillText(project.isCover?'COVER  /  SIDE B':'SIDE B',21,32,185);
    for(let i=0;i<3;i++)g.fillRect(568+i*15,24,9,10);
  }
  g.restore();
  if(!clear)cutPaper(g,style);
}

export function cassetteLabelCanvas(project,index){
  const cached=labels.get(project);
  if(cached?.index===index)return cached.canvas;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const g=canvas.getContext('2d'),cover=!!project.isCover;
  const edition=cassetteEdition(index),{style,stock,ink,accent}=edition;
  if(edition.side==='B'){
    printSideB(g,project,index,edition);labels.set(project,{index,canvas});return canvas;
  }
  const number=String(index+1).padStart(2,'0');
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function text(str,x,y,font,c,max){
    g.fillStyle=c;g.font=font;g.fillText(str,x,y,max);
  }
  function title(x,y,max,face,color=ink,scale=1){
    const lines=titleLines(project.name.trim());
    const size=(lines.length===1?43:24)*scale;
    lines.forEach((line,i)=>text(line,x,y+(i-(lines.length-1)/2)*25*scale,face+' '+size+'px Arial, sans-serif',color,max));
  }
  g.textBaseline='middle';
  if(style==='smoke'){
    // The narrow slip runs along the rear edge of the clear case above its guide posts.
    g.beginPath();g.roundRect(13,3,614,48,6);g.fillStyle='#ebe9df';g.fill();
    rect(24,43,478,1,accent);title(24,24,469,'italic',ink,.76);
    rect(507,10,1,31,accent);
    text(cover?'COVER':'SIDE A',518,26,'bold 13px monospace',ink,46);
    text(number,572,27,'bold 30px monospace',ink,43);
  }else{
    g.save();
    const inset=style==='ruled'?19:1;
    g.beginPath();g.moveTo(inset+11,1);g.lineTo(width-inset-11,1);g.lineTo(width-inset,12);g.lineTo(width-inset,height-8);
    g.lineTo(width-inset-7,height-1);g.lineTo(inset+7,height-1);g.lineTo(inset,height-8);g.lineTo(inset,12);g.closePath();
    g.clip();
    if(style!=='data')rect(0,0,width,height,stock);
    if(style==='studio'){
      rect(11,9,618,3,ink);rect(11,90,618,2,ink);rect(537,17,2,62,ink);
      title(18,51,500,'italic bold');text(number,551,50,'bold 52px Arial',ink,67);
      rect(10,168,49,43,ink);text('A',19,191,'bold 40px Arial',stock,34);
      text('STEREO',578,202,'bold 12px Arial',ink,48);
      rect(11,289,618,9,ink);rect(11,306,618,2,ink);
    }else if(style==='ruled'){
      rect(23,17,61,57,ink);text('A',36,46,'bold 41px Arial',stock,44);
      title(92,43,449,'italic');rect(90,69,448,1,accent);rect(90,82,448,1,accent);
      text(number,545,46,'bold 42px monospace',ink,63);
      rect(29,102,581,3,ink);rect(29,273,581,1,accent);
      rect(28,293,584,3,ink);rect(509,301,103,7,ink);
    }else if(style==='hifi'){
      rect(0,271,640,60,accent);
      rect(120,15,493,2,accent);rect(120,65,493,2,accent);
      text('Hi-Fi',15,30,'italic bold 34px Arial',accent,93);
      text(number,31,61,'bold 21px monospace',accent,61);title(127,40,483,'italic',ink,.84);
      text('A',403,313,'bold 16px Arial','#fff4e8',28);
      text('LOW NOISE',453,313,'bold 16px Arial','#fff4e8',159);
    }else if(style==='arc'){
      const blue='#222956',cream='#f2eddd';
      rect(0,0,width,height,cream);rect(0,0,width,155,blue);
      g.save();g.beginPath();g.rect(0,0,275,155);g.clip();
      g.strokeStyle=cream;g.lineWidth=5;
      // Concentric printed arcs continue cleanly into the upper and left die-cut edges.
      for(let r=48;r<=260;r+=19){g.beginPath();g.arc(-19,-79,r,0,Math.PI, false);g.stroke();}
      g.restore();
      title(260,49,350,'bold',cream,.82);
      rect(262,86,343,1,'#a3a4b5');text('SIDE A',264,114,'bold 18px Arial',cream,88);
      text(number,552,114,'bold 27px monospace',cream,56);
      rect(21,290,596,3,blue);
      text('STEREO',522,308,'bold 13px Arial',blue,92);
    }else{
      // Screen-print the light ink directly on the shell of the data cartridge.
      rect(14,12,102,4,ink);
      title(13,50,474,'italic bold');text('DATA',507,37,'italic bold 24px Arial',ink,101);
      text(number,542,69,'bold 23px monospace',accent,66);
      for(let i=0;i<4;i++)rect(13+i*9,169,4,41,accent);
      text('A',591,199,'bold 31px Arial',ink,31);rect(14,287,609,1,accent);
      text('DATA CARTRIDGE',373,304,'14px monospace',accent,235);
    }
    if(cover){
      const x=style==='ruled'?29:12;
      rect(x,292,85,26,ink);text('COVER',x+7,306,'bold 18px Arial',stock,70);
    }
    if(style!=='data'){
      g.fillStyle=g.createPattern(paperGrain(),'repeat');g.fillRect(0,0,width,height);
    }
    g.restore();
    cutPaper(g,style);
  }
  labels.set(project,{index,canvas});
  return canvas;
}

// Keep host-only renderers and the no-font fallback synchronous. WebGL waits for the
// local face before uploading the CanvasTexture; 2D can repaint an early substitute.
let antonLoaded=false;
const fonts=typeof document==='undefined'?null:document.fonts;
export const cassetteTypeReady=fonts?.load
  ?fonts.load('400 76px Anton','0123456789GAME').then(faces=>{antonLoaded=faces.length>0;},()=>{})
  :Promise.resolve();
const spines=new WeakMap();
function spineType(g,text,width,height){
  const family=antonLoaded?'Anton, Impact, "Arial Narrow", sans-serif':'Impact, "Arial Narrow", sans-serif';
  g.font='100px '+family;
  const base=g.measureText(text);
  const capHeight=(base.actualBoundingBoxAscent||72)+(base.actualBoundingBoxDescent||0);
  const pixels=Math.min(100*height/capHeight,100*width/Math.max(1,base.width));
  return {pixels,family};
}
function spineText(g,str,x,center,type){
  g.font=type.pixels+'px '+type.family;
  const metrics=g.measureText(str);
  g.fillText(str,x,center+((metrics.actualBoundingBoxAscent||type.pixels*.72)-(metrics.actualBoundingBoxDescent||0))/2);
}
function spineTitle(g,name,x,usable){
  const tall=spineType(g,name,usable,75);
  // Moderately long one-line names can tighten naturally. Longer names get two lines
  // of equal point size at a word boundary, without stretching or clipping the type.
  const words=name.split(/\s+/);
  g.font=tall.pixels+'px '+tall.family;
  const actual=g.measureText(name);
  if(words.length<2||(actual.actualBoundingBoxAscent||tall.pixels*.72)+(actual.actualBoundingBoxDescent||0)>=50){
    spineText(g,name,x,48,tall);return;
  }
  let bestSize=0,lines;
  for(let cut=1;cut<words.length;cut++){
    const a=words.slice(0,cut).join(' '),b=words.slice(cut).join(' ');
    const size=Math.min(spineType(g,a,usable,34).pixels,spineType(g,b,usable,34).pixels);
    if(size>bestSize){bestSize=size;lines=[a,b];}
  }
  const type={family:tall.family,pixels:bestSize};
  g.font=type.pixels+'px '+type.family;
  const lineGap=Math.min(39,(g.measureText('H').actualBoundingBoxAscent||type.pixels*.72)+5);
  spineText(g,lines[0],x,48-lineGap/2,type);spineText(g,lines[1],x,48+lineGap/2,type);
}

export function cassetteSpineCanvas(project,index){
  const cached=spines.get(project);
  if(cached?.index===index&&cached.loaded===antonLoaded)return cached.canvas;
  const {style,stock,ink,accent}=cassetteEdition(index);
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=96;
  const g=canvas.getContext('2d'),number=String(index+1).padStart(2,'0');
  let numberInk=ink,titleInk=ink,right=591;
  if(style==='arc'){
    g.fillStyle='#f2eddd';g.fillRect(0,1,600,94);g.fillStyle='#222956';g.fillRect(0,1,94,94);
    g.save();g.beginPath();g.rect(0,1,15,94);g.clip();g.lineWidth=2;g.strokeStyle='#f2eddd';
    for(let r=24;r<146;r+=11){g.beginPath();g.arc(-19,-22,r,0,Math.PI);g.stroke();}
    g.restore();
    numberInk='#f2eddd';titleInk='#222956';
  }else if(style==='ruled'||style==='hifi'){
    g.fillStyle=stock;g.fillRect(0,1,600,94);
    g.fillStyle=style==='hifi'?accent:ink;g.fillRect(0,style==='hifi'?88:91,600,style==='hifi'?7:2);
    if(style==='ruled')g.fillRect(0,88,600,1);
  }else if(style==='smoke'){
    g.fillStyle='#e0e0d8';g.fillRect(1,3,598,90);g.fillStyle='#646966';g.fillRect(4,7,4,82);
  }else{
    g.fillStyle=style==='studio'?stock:'#a8aba7';g.fillRect(0,5,6,86);
    if(style==='data'){for(let i=0;i<4;i++)g.fillRect(573+i*7,22,3,52);right=568;}
    numberInk=titleInk='#f4f2e8';
  }
  g.textBaseline='alphabetic';g.fillStyle=numberInk;
  spineText(g,number,16,48,spineType(g,number,69,75));
  if(style!=='arc'){g.fillStyle=titleInk;g.fillRect(93,10,2,74);}
  g.fillStyle=titleInk;spineTitle(g,project.name.trim().toUpperCase(),106,right-106);
  spines.set(project,{index,loaded:antonLoaded,canvas});return canvas;
}
