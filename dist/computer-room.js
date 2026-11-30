import * as THREE from './vendor/three.module.js';
import {FOREGROUND_DESK} from './room-motion.js?v=83';

const screenStates=new WeakMap();
const terminalGlyphs={
  A:[2,5,7,5,5],B:[6,5,6,5,6],C:[3,4,4,4,3],D:[6,5,5,5,6],E:[7,4,6,4,7],F:[7,4,6,4,4],G:[3,4,5,5,3],H:[5,5,7,5,5],I:[7,2,2,2,7],J:[1,1,1,5,2],K:[5,5,6,5,5],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[5,7,7,7,5],O:[2,5,5,5,2],P:[6,5,6,4,4],Q:[2,5,5,3,1],R:[6,5,6,5,5],S:[3,4,2,1,6],T:[7,2,2,2,2],U:[5,5,5,5,7],V:[5,5,5,5,2],W:[5,5,7,7,5],X:[5,5,2,5,5],Y:[5,5,2,2,2],Z:[7,1,2,4,7],
  0:[7,5,5,5,7],1:[2,6,2,2,7],2:[6,1,2,4,7],3:[6,1,2,1,6],4:[5,5,7,1,1],5:[7,4,6,1,6],6:[3,4,6,5,2],7:[7,1,2,2,2],8:[2,5,2,5,2],9:[2,5,3,1,6],'/':[1,1,2,4,4],'>':[4,2,1,2,4],':':[0,2,0,2,0],'-':[0,0,7,0,0],'_':[0,0,0,0,7]
};

function terminalTexture(kind){
  const width=256,height=192,data=new Uint8Array(width*height*4);
  const ink=[[107,225,235],[246,187,101],[142,231,175]][kind],dim=ink.map(value=>Math.round(value*.24));
  const background=[[5,20,28],[24,16,8],[6,23,19]][kind];
  function pixel(x,y,color){if(x<0||x>=width||y<0||y>=height)return;data.set([...color,255],((height-1-y)*width+x)*4);}
  function rect(x,y,w,h,color){for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)pixel(col,row,color);}
  function line(x0,y0,x1,y1,color){
    x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let error=dx+dy;
    for(;;){pixel(x0,y0,color);if(x0===x1&&y0===y1)break;const twice=2*error;if(twice>=dy){error+=dy;x0+=sx;}if(twice<=dx){error+=dx;y0+=sy;}}
  }
  function text(label,x,y,scale=2,color=ink){
    for(const letter of label){const glyph=terminalGlyphs[letter];if(glyph)for(let row=0;row<5;row++)for(let col=0;col<3;col++)if(glyph[row]&(1<<(2-col)))rect(x+col*scale,y+row*scale,scale,scale,color);x+=4*scale;}
  }
  rect(0,0,width,height,background);rect(9,9,238,2,dim);rect(9,180,238,2,dim);
  text(['PLAYER INPUT','SIGNAL / 02','SYSTEM READY'][kind],15,19,3);rect(15,43,226,1,dim);
  if(kind===0){
    text('FRAME 016 / INPUT',15,55);
    for(let row=0;row<5;row++){
      const y=75+row*17;text(String(row+1).padStart(2,'0'),15,y,2,dim);
      rect(44,y+1,146,7,dim);rect(44,y+1,40+(row*31)%102,7,ink);
      text(String(24+row*13),207,y,2);
    }
    text('SYNC / OK',15,165,2);
  }else if(kind===1){
    for(let x=16;x<=240;x+=28)line(x,57,x,151,dim);
    for(let y=57;y<=151;y+=23)line(16,y,240,y,dim);
    for(let x=17;x<241;x++){
      const wave=t=>104+Math.sin(t*.079)*22+Math.sin(t*.163)*10;
      line(x-1,wave(x-1),x,wave(x),ink);
    }
    text('60 HZ / STABLE',16,165,2);
  }else{
    ['> LOAD INPUT','> FRAME SYNC','> MEMORY OK','> AUDIO READY'].forEach((label,i)=>text(label,15,58+i*22,2));
    rect(15,151,226,1,dim);text('READY_',15,165,2);
    for(let i=0;i<8;i++)rect(184+i*7,59,4,62-i*6,dim);
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const offset=(y*width+x)*4,edge=Math.max(Math.abs(x-width/2)/(width/2),Math.abs(y-height/2)/(height/2));
    const shade=(y%3===0?.82:1)*(1-.18*edge*edge);
    for(let channel=0;channel<3;channel++)data[offset+channel]=Math.round(data[offset+channel]*shade);
  }
  const texture=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);texture.name=['terminal-data','terminal-waveform','terminal-boot'][kind];
  texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;return texture;
}

export function visibleRoomScreens(root,camera,{width,height,zoom=1,travel=0}){
  const state=screenStates.get(root),visible=new Set();if(!state)return visible;
  camera.updateMatrixWorld(true);
  for(const screen of state.screens){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const corner of screen.corners){
      const point=corner.clone().project(camera),x=width*(.5+point.x*zoom/2),y=height*(.5-point.y*zoom/2)-travel;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    const visibleWidth=Math.max(0,Math.min(width,right)-Math.max(0,left)),visibleHeight=Math.max(0,Math.min(height,bottom)-Math.max(0,top));
    if(visibleWidth>12&&visibleHeight>10&&visibleWidth*visibleHeight>(right-left)*(bottom-top)*.08)visible.add(screen.id);
  }
  return visible;
}

export function setRoomScreens(root,progress,powered=true,revealedIds,blueIds=new Set()){
  const state=screenStates.get(root);if(!state)return false;
  const count=powered?Math.floor(Math.max(0,Math.min(1,Number(progress)||0))*root.userData.terminals):0;
  const active=new Set(state.screens.filter(screen=>powered&&(revealedIds?revealedIds.has(screen.id):screen.rank<count)).map(screen=>screen.id));
  const blue=new Set([...blueIds].filter(id=>active.has(id)));
  if(blue.size===state.blue.size&&[...blue].every(id=>state.blue.has(id))&&active.size===state.active.size&&[...active].every(id=>state.active.has(id))&&!!powered===state.powered)return false;
  const color=new THREE.Color();
  for(const bank of state.banks){
    let changed=false;
    bank.userData.screenIds.forEach((id,index)=>{
      const lit=active.has(id);if(state.active.has(id)===lit&&state.blue.has(id)===blue.has(id))return;
      color.setRGB(lit&&!blue.has(id)?1:0,lit&&!blue.has(id)?1:0,lit?1:0);bank.setColorAt(index,color);changed=true;
    });
    if(changed)bank.instanceColor.needsUpdate=true;
  }
  const lighting=Array.from({length:3},()=>({count:0,position:[0,0,0]}));
  for(const screen of state.screens)if(active.has(screen.id)){
    const region=lighting[screen.region];region.count++;if(blue.has(screen.id))region.blueCount=(region.blueCount||0)+1;
    screen.center.toArray().forEach((value,index)=>{region.position[index]+=value;});
  }
  for(const region of lighting)if(region.count){region.position=region.position.map(value=>value/region.count);region.position[2]+=130;}
  state.blue=blue;root.userData.blueScreens=blue.size;
  state.active=active;state.powered=!!powered;state.led.emissiveIntensity=powered&&active.size ? .6 : 0;
  root.userData.litScreens=active.size;root.userData.screenLighting=lighting;root.userData.screenRevision++;return true;
}

export function cableGeometry(points,radius){
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point))),48,radius,8,false);
}

function roundedBlock(){
  const shape=new THREE.Shape(),r=.055;
  shape.moveTo(-.5+r,-.5);shape.lineTo(.5-r,-.5);shape.quadraticCurveTo(.5,-.5,.5,-.5+r);
  shape.lineTo(.5,.5-r);shape.quadraticCurveTo(.5,.5,.5-r,.5);shape.lineTo(-.5+r,.5);shape.quadraticCurveTo(-.5,.5,-.5,.5-r);
  shape.lineTo(-.5,-.5+r);shape.quadraticCurveTo(-.5,-.5,-.5+r,-.5);
  return new THREE.ExtrudeGeometry(shape,{depth:.94,bevelEnabled:true,bevelSize:.015,bevelThickness:.03,bevelSegments:2,steps:1,curveSegments:4}).translate(0,0,-.47);
}

function curvedGlass(){
  const geometry=new THREE.PlaneGeometry(1,1,20,16),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*2,y=p.getY(i)*2;
    p.setXYZ(i,x*.5*Math.sqrt(1-y*y*.08),y*.5*Math.sqrt(1-x*x*.08),(1-x*x)*(1-y*y));
  }
  geometry.computeVertexNormals();return geometry;
}

function crtBack(){
  const vertices=[-.48,-.48,-.08,.48,-.48,-.08,.48,.48,-.08,-.48,.48,-.08,-.32,-.32,-1,.32,-.32,-1,.32,.32,-1,-.32,.32,-1];
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex([0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,6,4,6,7]);
  geometry.computeVertexNormals();return geometry;
}

function grain(){
  const size=128,data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const noise=((Math.imul(i+37,1597334677)^(i>>>4))>>>24)/255;
    const v=Math.floor(125+noise*90);
    data.set([v,v,v,255],i*4);
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.needsUpdate=true;return texture;
}

// Repeated vents, drive slots and shells share draw calls, including their shadows.
function instanceParts(root){
  root.updateMatrixWorld(true);const batches=new Map(),screenBanks=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const key=mesh.geometry.uuid+mesh.material.uuid;
    if(!batches.has(key))batches.set(key,[]);batches.get(key).push(mesh);
  });
  for(const meshes of batches.values()){
    if(meshes.length<2)continue;
    const first=meshes[0],batch=new THREE.InstancedMesh(first.geometry,first.material,meshes.length);
    meshes.forEach((mesh,i)=>{batch.setMatrixAt(i,mesh.matrixWorld);mesh.removeFromParent();});
    if(first.userData.screenRank!==undefined){
      batch.name='room-screens-'+screenBanks.length;batch.userData.screenRanks=meshes.map(mesh=>mesh.userData.screenRank);batch.userData.screenIds=meshes.map(mesh=>mesh.userData.screenId);
      meshes.forEach((_,i)=>batch.setColorAt(i,new THREE.Color(0,0,0)));batch.instanceColor.needsUpdate=true;screenBanks.push(batch);
    }
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;root.add(batch);
  }
  return screenBanks;
}

export function createComputerRoom(width){
  const root=new THREE.Group();root.name='computer-room';
  const block=roundedBlock(),cube=new THREE.BoxGeometry(1,1,1),glass=curvedGlass(),back=crtBack(),cylinder=new THREE.CylinderGeometry(1,1,1,10);
  const texture=grain();
  const plastic=[0x817b68,0x666958,0x6d695d,0x565d61].map(color=>new THREE.MeshStandardMaterial({color,roughness:.76,metalness:.03,bumpMap:texture,bumpScale:.45}));
  const dark=new THREE.MeshStandardMaterial({color:0x080d10,roughness:.7});
  const steel=new THREE.MeshStandardMaterial({color:0x202b30,roughness:.48,metalness:.65});
  const main=new THREE.MeshStandardMaterial({color:0x161e25,roughness:.47,metalness:.18,bumpMap:texture,bumpScale:.25});
  const rubber=new THREE.MeshStandardMaterial({color:0x0b0e11,roughness:.58,metalness:.02});
  const dusty=new THREE.MeshStandardMaterial({color:0x313331,roughness:.94,bumpMap:texture,bumpScale:2});
  const led=new THREE.MeshStandardMaterial({color:0x93b894,emissive:0x5c9567,emissiveIntensity:0,roughness:.5});
  const screens=[0,1,2].map(kind=>{
    const image=terminalTexture(kind),material=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:1.9,emissiveMap:image,map:image,roughness:.22,metalness:.08});
    // A powered-off screen must also suppress emission and glossy room reflections.
    material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#ifdef USE_COLOR\n outgoingLight *= vColor;\n if(vColor.b-vColor.r > 0.5) outgoingLight=vec3(0.027,0.105,0.78);\n#endif\n#include <opaque_fragment>');};
    material.customProgramCacheKey=()=> 'powered-terminal-screen';return material;
  });
  const portPositions=[],screenFaces=[];
  function part(parent,geometry,material,x,y,z,w,h,d){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  const box=(parent,material,x,y,z,w,h,d)=>part(parent,cube,material,x,y,z,w,h,d);
  function knob(parent,material,x,y,z,r,depth){const mesh=part(parent,cylinder,material,x,y,z,r,depth,r);mesh.rotation.x=Math.PI/2;return mesh;}
  function drive(parent,x,y,z,w){box(parent,dark,x,y,z,w,18,3);box(parent,plastic[2],x,y+2,z+2,w-4,11,2);box(parent,dark,x,y+2,z+4,w-12,1.5,1);}
  function desktop(parent,w,y,material){
    part(parent,block,material,0,y,-100,w,58,270);
    drive(parent,-w*.18,y+7,38,w*.43);drive(parent,-w*.18,y-15,38,w*.43);
    for(let i=0;i<5;i++)box(parent,dark,w*.22,y-13+i*6,37,w*.21,2.3,2);
    knob(parent,dark,w*.42,y+10,39,6,3);knob(parent,led,w*.42,y-8,40,2,2);
  }
  function terminal(x,y,z,w,seed,angle=0){
    const group=new THREE.Group(),h=w*.77,d=w*.91,material=plastic[seed%4];root.add(group);
    group.position.set(x,y,z);group.rotation.y=angle;group.rotation.z=(seed%3-1)*.012;
    part(group,back,material,0,0,0,w,h,d);
    part(group,block,material,0,0,-26,w,h,52);
    part(group,block,dark,0,h*.045,2,w*.90,h*.77,7);
    const face=part(group,glass,screens[seed%3],0,h*.05,8,w*.84,h*.69,9);face.castShadow=false;face.userData.screenId=screenFaces.length;face.userData.screenRegion=x< -width*.25?0:x>width*.25?1:2;screenFaces.push(face);
    box(group,plastic[(seed+1)%4],-w*.26,-h*.405,2,w*.22,3,1);
    knob(group,dark,w*.37,-h*.4,3,6,3);knob(group,led,w*.30,-h*.4,4,1.8,2);
    for(let i=0;i<4;i++)knob(group,material,w*(.12+i*.035),-h*.4,3,2,2);
    for(let i=0;i<9;i++)box(group,dark,w*.465,-h*.23+i*8,-24,2,3,27);
    box(group,material,0,-h*.5-12,-70,w*.4,25,120);part(group,block,material,0,-h*.5-25,-65,w*.63,12,160);
    desktop(group,w*1.06,-h*.5-62,material);
    group.updateMatrixWorld(true);
    portPositions.push(group.localToWorld(new THREE.Vector3(w*.46,-h*.5-57,-10)).toArray());
  }
  function tower(x,y,z,seed,angle=0){
    const group=new THREE.Group(),w=126,h=340,material=plastic[seed%4];root.add(group);group.position.set(x,y,z);group.rotation.y=angle;
    part(group,block,material,0,0,-145,w,h,290);box(group,plastic[(seed+1)%4],0,0,3,w-10,h-12,6);
    for(let i=0;i<3;i++)drive(group,0,h*.35-i*27,8,w*.82);
    box(group,dark,-w*.27,9,8,4,25,3);knob(group,material,w*.24,10,12,11,7);knob(group,led,w*.24,-13,13,2,2);
    for(let i=0;i<11;i++)box(group,dark,0,-50-i*7,8,w*.75,2.2,2);
    for(const side of [-1,1])box(group,dark,side*w*.34,-h*.5-5,-30,18,10,65);
  }
  // The central housing sits behind the live, accessible HTML screen.
  part(root,block,main,0,-7,-124,width+4,730,245);
  for(const side of [-1,1])for(let i=0;i<14;i++)box(root,dark,side*(width/2+3),-110-i*10,-25,3,4,70);
  // Keep the desk's material unique so batching preserves this foreground mesh.
  const d=FOREGROUND_DESK;
  const desk=box(root,steel.clone(),0,d.y,d.z,width+d.widthExtra,d.height,d.depth);desk.name='foreground-desktop';
  for(const x of [-width*.43,width*.43])box(root,steel,x,-611,-190,23,405,330);
  for(let row=0;row<4;row++){
    const y=-530+row*350;
    terminal(-width/2-184+(row%2)*22,y,-70-row%2*70,305+row%2*20,row+1,.15);
    terminal(width/2+182-(row%2)*15,y+20,-80-row%2*55,310-row%2*20,row+5,-.18);
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*330;
    terminal(x,550+(i%2)*22,-135,300+i%2*15,i+9,(i-1)*-.05);
    terminal(x,-590-(i%2)*12,-120,285+i%2*20,i+13,(i-1)*-.045);
  }
  for(const side of [-1,1]){
    for(let row=0;row<3;row++){
      tower(side*(width/2+450),-540+row*470,-50-row*35,row+(side+1)*2,-side*.19);
      terminal(side*(width/2+720),-510+row*420,-340,325,row+18+(side+1),-side*.24);
    }
    for(const y of [-758,-408,-58,292,642])box(root,steel,side*(width/2+400),y,-530,865,13,300);
    for(const x of [width/2+34,width/2+820])box(root,steel,side*x,22,-490,16,1670,24);
  }
  // Equipment racks and layered drive bays interrupt the repeated CRT silhouettes.
  const rackX=-width/2-490;
  box(root,steel,rackX,-470,55,250,520,230);
  for(let row=0;row<8;row++){
    box(root,main,rackX,-255-row*61,175,222,51,12);
    for(let i=0;i<9;i++){box(root,dark,rackX-88+i*20,-250-row*61,183,14,10,2);box(root,led,rackX-88+i*20,-265-row*61,184,3,2,1);}
    for(const x of [-104,104])knob(root,steel,rackX+x,-255-row*61,185,2,2);
  }
  const wall=box(root,dusty,0,20,-1080,width+2250,1900,30);wall.castShadow=false;
  const floor=box(root,dusty,0,-830,-20,width+2600,24,2400);floor.castShadow=false;
  for(let i=-5;i<=5;i++)box(root,dark,i*330,-816,-20,2,1,2300);
  for(let i=0;i<6;i++)box(root,dark,0,-816,650-i*330,width+2500,1,2);
  const cable=(points,radius)=>{const mesh=new THREE.Mesh(cableGeometry(points,radius),rubber);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);};
  for(let i=0;i<portPositions.length;i++){
    const [x,y,z]=portPositions[i],side=x<0?-1:1,drop=-700-(i%4)*29;
    cable([[x,y,z],[x+side*42,y-35,z-35],[x+side*(70+i%3*16),drop+90,40],[x*.68,drop,100],[side*(width*.3+i%5*42),-808,120+i%3*60]],3+i%3);
  }
  for(const side of [-1,1])for(let i=0;i<3;i++){
    cable([[side*(width/2-4),-195-i*18,-80],[side*(width/2+30+i*9),-265,-50],[side*(width/2+55+i*14),-650,30],[side*width*.36,-797,180],[side*width*.13,-810,380+i*40]],5+i*.7);
  }
  cable([[-width*.65,-805,200],[-width*.39,-803,420],[width*.12,-802,500],[width*.4,-805,350],[width*.6,-800,130]],6);
  screenFaces.sort((a,b)=>new THREE.Vector3().setFromMatrixPosition(a.matrixWorld).lengthSq()-new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).lengthSq());
  screenFaces.forEach((face,index)=>{face.userData.screenRank=index;});
  const screenInfo=screenFaces.map(face=>{
    face.geometry.computeBoundingBox();const bounds=face.geometry.boundingBox,corners=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(new THREE.Vector3(x,y,z).applyMatrix4(face.matrixWorld));
    return {id:face.userData.screenId,rank:face.userData.screenRank,region:face.userData.screenRegion,center:new THREE.Vector3().setFromMatrixPosition(face.matrixWorld),corners};
  });
  const screenBanks=instanceParts(root);
  root.userData={terminals:portPositions.length,towers:6,foregroundCables:2,litScreens:0,screenRevision:0,screenLighting:Array.from({length:3},()=>({count:0,position:[0,0,0]}))};
  screenStates.set(root,{banks:screenBanks,screens:screenInfo,active:new Set(),blue:new Set(),powered:true,led});
  return root;
}

export function disposeRoom(root){
  screenStates.delete(root);
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material)materials.add(node.material);});
  for(const material of materials){for(const value of Object.values(material))if(value?.isTexture)textures.add(value);material.dispose();}
  for(const geometry of geometries)geometry.dispose();for(const texture of textures)texture.dispose();
}
