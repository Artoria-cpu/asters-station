import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {roomView,characterSurface,roomBackdropTransform,roomVerticalOffset,ROOM_TERMINALS_ON_AT,ROOM_DISTANCE,ROOM_NEAR_DISTANCE,ROOM_CAMERA_Y} from '../dist/room-motion.js';
import {deskSurfaceAnchor,surfacePath} from '../dist/scroll-scene.js';
import {createComputerRoom,disposeRoom,setRoomScreens,visibleRoomScreens} from '../dist/computer-room.js';
import {createTubeAssembly} from '../dist/tube-counter.js';

test('the opening leaves room for the desk and the next scroll moves the page while revealing the room',()=>{
  for(const height of [720,844,1080]){
    const first=roomView(0,height);assert.equal(first.distance,ROOM_NEAR_DISTANCE);assert.equal(first.travel,0);
    assert(first.distance>1&&1/first.distance>.98,'the closer monitor preserves the reduced-motion sentinel and viewport padding');
    assert.equal(first.length,0,'no empty scroll segment is added after the introduction');
    const revealEnd=height*.35;
    let prior=first;
    for(let scroll=1;scroll<=revealEnd;scroll++){
      const view=roomView(scroll,height);
      assert.equal(view.travel,scroll,'every scroll pixel moves the page immediately');
      assert(view.distance>=prior.distance&&view.distance-prior.distance<.005,'the wider camera move remains continuous');
      prior=view;
    }
    const far=roomView(revealEnd,height),after=roomView(revealEnd+1,height);
    assert.equal(far.distance,ROOM_DISTANCE);assert(1/far.distance>.55&&1/far.distance<.6,'the wider exit framing reveals more of the computer room');assert.equal(after.distance,far.distance);assert.equal(after.travel,revealEnd+1);
    assert.deepEqual(roomView(0,height),first,'scrolling back returns to the exact near framing');
    assert.equal(roomView(height,height).travel,height,'section anchors need no extra reveal offset');
    assert.deepEqual(roomView(height,height,true),{length:0,progress:0,distance:1,travel:height});
    assert.equal(roomVerticalOffset(roomView(height,height,true),height),0,'reduced motion preserves the static DOM position');
  }
});

test('the paper starts under the foreground desk throughout the pullback',()=>{
 for(const scroll of [0,200,828,1000,1300]){
  const view=roomView(scroll,720),width=1246,height=682,anchor=deskSurfaceAnchor(view,width,height);
  assert(Number.isFinite(anchor.y)&&Number.isFinite(anchor.x));
  for(const bend of [0,.5,1]){
   const path=surfacePath(view.travel,height,width,4000,bend,anchor);
   assert(path.startsWith(`M${anchor.x},${anchor.y} L`));assert(path.endsWith(`L${width-anchor.x},${anchor.y} Z`));assert(!path.includes('NaN'));
  }
 }
});

test('cached perspective projection, DOM housing and page anchor share the same lowered camera',()=>{
  for(const [width,height] of [[1280,720],[390,844],[1920,1080]]){
    const camera=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(720/(2*864))),width/height,1,6000);
    camera.position.set(0,ROOM_CAMERA_Y,864*ROOM_DISTANCE);camera.updateMatrixWorld(true);
    for(const scroll of [0,height*.175,height*.35,height]){
      const view=roomView(scroll,height),scale=1/view.distance,zoom=ROOM_DISTANCE/view.distance,offset=roomVerticalOffset(view,height);
      const projectedY=worldY=>{
        const point=new THREE.Vector3(0,worldY,0).project(camera);
        return height/2+(-point.y*height/2)*zoom-view.travel;
      };
      const frameTop=height/2-height*scale/2+offset-view.travel;
      const frameBottom=height/2+height*scale/2+offset-view.travel;
      assert(Math.abs(projectedY(360)-frameTop)<1e-8,'cached room and DOM monitor top stay aligned');
      assert(Math.abs(projectedY(-360)-frameBottom)<1e-8,'cached room and DOM monitor bottom stay aligned');
      const anchor=deskSurfaceAnchor(view,width-28,height-38);
      const corner=new THREE.Vector3(-((width/height)*720+180)/2,-398,90).project(camera);
      assert(Math.abs(anchor.y+13-(height/2-corner.y*height/2*zoom-view.travel))<1e-8,'one pixel of paper tucks behind the front of the actual desk');
      assert(Math.abs(anchor.x+14-(width/2+corner.x*width/2*zoom))<1e-8,'the paper joins the corners of the desk at this camera distance');
      assert.equal(characterSurface(view,height),frameBottom-26*scale>0?'screen':null);
    }
    const desk=new THREE.Vector3(0,-378,90).project(camera),near=roomView(0,height);
    const deskY=height/2-desk.y*height/2*ROOM_DISTANCE/near.distance;
    assert(deskY>height*.95&&deskY<height*1.03,'the desk front may crop slightly below the near viewport');
    const counterBase=new THREE.Vector3(0,-378,42).project(camera);
    const counterBaseY=height/2-counterBase.y*height/2*ROOM_DISTANCE/near.distance;
    assert(counterBaseY>height*.95&&counterBaseY<height,'the counter contact point stays visible above the cropped desk edge');
  }
});

test('cached room zoom covers the viewport and tracks the monitor without scaling scroll travel',()=>{
  for(const height of [720,844,1080]){
    let previous=ROOM_DISTANCE;
    for(let scroll=0;scroll<=height*3;scroll+=10){
      const view=roomView(scroll,height),scale=ROOM_DISTANCE/view.distance;
      assert(scale>=1&&scale<=previous,'the cached wide shot zooms out continuously without exposing its edges');
      assert.equal(roomBackdropTransform(view),`translate3d(0,${-view.travel}px,0) scale(${scale})`);
      const screenOffset=120;
      assert(Math.abs(screenOffset/ROOM_DISTANCE*scale-screenOffset/view.distance)<1e-9,'screen-plane anchors match the monitor scale');
      previous=scale;
    }
    const far=roomView(height,height);
    assert.equal(roomBackdropTransform(far),`translate3d(0,${-height}px,0) scale(1)`);
  }
});

test('the tighter framing keeps the counter visible with only a narrow front-foot edge crop',async()=>{
  const bytes=await readFile(new URL('../dist/nixie-tube.glb',import.meta.url));
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const model=createTubeAssembly(gltf.scene);
  try{
    for(const [width,height]of [[1280,720],[390,844],[1920,1080]]){
      const camera=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(720/(2*864))),width/height,1,6000);
      camera.position.set(0,ROOM_CAMERA_Y,864*ROOM_DISTANCE);camera.updateMatrixWorld(true);
      model.group.scale.setScalar(Math.min(330,width/height*720*.62)/500);
      model.group.position.set(0,-378,42);model.group.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(model.group),zoom=ROOM_DISTANCE/ROOM_NEAR_DISTANCE;
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        const point=new THREE.Vector3(x,y,z).project(camera);
        assert(Math.abs(point.x*zoom)<1,'the complete base remains inside both side edges');
        assert(Math.abs(point.y*zoom)<1.02,'the closest foot edge can crop by less than one percent of viewport height');
      }
    }
  }finally{model.dispose();}
});

test('the companion stays in the CRT and never transfers to Games or later sections',()=>{
 for(const height of [720,844,1080]){
  for(const scroll of [0,height*.2,height*.5,height*.7]){
   const view=roomView(scroll,height);
   assert.equal(characterSurface({...view,section:scroll>height*1.5?'games':'top'},height),'screen');
  }
  assert.equal(characterSurface({...roomView(height*1.4,height),section:'games'},height),null);
  assert.equal(characterSurface({...roomView(height*.5,height),section:'top'},height),'screen','returning home restores physical screen containment');
  for(const section of ['games','process','about','contact'])assert.equal(characterSurface({...roomView(height*3,height),section},height),null);
 }
});

test('the room has finite three-dimensional models and batches its repeated equipment details',()=>{
  for(const width of [1280,333]){
    const room=createComputerRoom(width);let draws=0,instances=0;
    assert(room.userData.terminals>=20);assert.equal(room.userData.foregroundCables,2);
    room.traverse(node=>{
      if(!node.isMesh)return;draws++;
      const values=node.geometry.attributes.position.array;
      assert(values.every(Number.isFinite),'no broken geometry can enter the WebGL scene');
      if(node.isInstancedMesh){instances+=node.count;assert(node.instanceMatrix.array.every(Number.isFinite));}
    });
    assert(instances>1000,'repeated vents, bays and buttons are instanced');
    assert(draws<90,'dense equipment should not require thousands of draw calls');
    disposeRoom(room);
  }
});

test('background terminals share three small screen maps and support discrete power updates',()=>{
  const room=createComputerRoom(1280),banks=[];
  room.traverse(node=>{if(node.name.startsWith('room-screens-'))banks.push(node);});
  try{
    assert.equal(banks.length,3);assert.equal(banks.reduce((sum,bank)=>sum+bank.count,0),20);
    assert.deepEqual(banks.flatMap(bank=>bank.userData.screenRanks).sort((a,b)=>a-b),Array.from({length:20},(_,index)=>index));
    const textures=new Set(banks.map(bank=>bank.material.map));assert.equal(textures.size,3);
    assert([...textures].every(texture=>texture.isDataTexture&&texture.generateMipmaps));
    assert([...textures].reduce((bytes,texture)=>bytes+texture.image.data.byteLength,0)<1_000_000);
    assert.equal(new Set([...textures].map(texture=>texture.name)).size,3,'data, waveform and boot displays have separate content');
    for(const bank of banks){
      assert.equal(bank.material.map,bank.material.emissiveMap,'screen text follows the curved glass on both lighting paths');
      const shader={fragmentShader:THREE.ShaderLib.standard.fragmentShader};bank.material.onBeforeCompile(shader);
      assert(shader.fragmentShader.includes('outgoingLight *= vColor'),'off instances suppress emission and reflections to remain black');
    }
    const lit=()=>banks.reduce((sum,bank)=>sum+Array.from({length:bank.count},(_,index)=>bank.instanceColor.getX(index)>0?1:0).reduce((a,b)=>a+b,0),0);
    assert.equal(lit(),0);assert.equal(setRoomScreens(room,0),false);
    assert.equal(setRoomScreens(room,.5),true);assert.equal(lit(),10);assert.equal(room.userData.litScreens,10);
    const revision=room.userData.screenRevision;assert.equal(setRoomScreens(room,.501),false);assert.equal(room.userData.screenRevision,revision);
    assert.equal(setRoomScreens(room,1),true);assert.equal(lit(),20);
    assert.equal(setRoomScreens(room,1,false),true);assert.equal(lit(),0,'main power turns off every background display');
    assert.equal(setRoomScreens(room,.5,false),false,'progress cannot turn a screen on while the main power is off');
    assert.equal(setRoomScreens(room,.5,true),true);assert.equal(lit(),10,'power restoration uses the requested profile state');
    assert.equal(setRoomScreens(room,100),true);assert.equal(lit(),20);
    assert.equal(setRoomScreens(room,-1),true);assert.equal(lit(),0);
  }finally{disposeRoom(room);}
  assert.equal(setRoomScreens(room,1),false,'a disposed room cannot trigger another screen update');
});

test('continuous power input requests at most one cached room refresh per powered terminal',()=>{
  const room=createComputerRoom(333);let changes=0;
  try{
    for(let step=0;step<=1000;step++)if(setRoomScreens(room,step/1000))changes++;
    assert.equal(changes,20);assert.equal(room.userData.litScreens,20);
    const versions=[];room.traverse(node=>{if(node.name.startsWith('room-screens-'))versions.push([node,node.instanceColor.version]);});
    for(let repeat=0;repeat<100;repeat++)assert.equal(setRoomScreens(room,1),false);
    assert(versions.every(([bank,version])=>bank.instanceColor.version===version),'settled screens neither upload colors nor ask for a new frame');
  }finally{disposeRoom(room);}
});

test('vertical reveal powers only screens that have entered the viewport and resets their local light pools',()=>{
  for(const [width,height]of [[1280,720],[390,844]]){
    const room=createComputerRoom(width/height*720),seen=new Set();
    const camera=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(720/(2*864))),width/height,1,6000);
    camera.position.set(0,ROOM_CAMERA_Y,864*ROOM_DISTANCE);camera.updateMatrixWorld(true);
    try{
      assert.equal(setRoomScreens(room,0,true,seen),false);assert.equal(room.userData.litScreens,0);
      assert(room.userData.screenLighting.every(region=>region.count===0));
      let changes=0;
      for(let step=0;step<=100;step++){
        const view=roomView(height*.35*step/100,height);
        const deskY=(deskSurfaceAnchor(view,width-28,height-38).y+13)/height;
        const progress=Number(view.progress>=ROOM_TERMINALS_ON_AT);
        if(progress>0)visibleRoomScreens(room,camera,{width,height,zoom:ROOM_DISTANCE/view.distance,travel:view.travel}).forEach(id=>seen.add(id));
        if(setRoomScreens(room,progress,true,seen))changes++;
        if(deskY>.56)assert.equal(room.userData.litScreens,0,'the terminals and their light pools stay dark before the desk reaches the cue');
        if(deskY<.55)assert(room.userData.litScreens>0,'visible terminals are powered at the reference framing');
        assert.equal(room.userData.litScreens,seen.size,'hidden terminals cannot be activated by progress alone');
        assert.equal(room.userData.screenLighting.reduce((sum,region)=>sum+region.count,0),seen.size);
      }
      assert(seen.size>0);assert(seen.size<20,'offscreen rows are not pre-lit');assert(changes>0&&changes<=20);
      assert(room.userData.screenLighting.every(region=>region.position.every(Number.isFinite)));
      const settled=room.userData.screenRevision;assert.equal(setRoomScreens(room,1,true,seen),false);assert.equal(room.userData.screenRevision,settled);
      setRoomScreens(room,1,false,seen);assert.equal(room.userData.litScreens,0);assert(room.userData.screenLighting.every(region=>region.count===0));
      setRoomScreens(room,1,true,seen);assert.equal(room.userData.litScreens,seen.size,'main power restoration keeps only the already revealed screens');
      seen.clear();setRoomScreens(room,0,true,seen);assert.equal(room.userData.litScreens,0);assert(room.userData.screenLighting.every(region=>region.count===0));
    }finally{disposeRoom(room);}
  }
});

test('the desktop stays independently renderable with its own material and the same world contact plane',()=>{
  for(const width of [1280,333]){
    const room=createComputerRoom(width),desk=room.getObjectByName('foreground-desktop');
    assert(desk?.isMesh&&!desk.isInstancedMesh,'the foreground pass can move the original desk mesh out of the room');
    assert(desk.castShadow&&desk.receiveShadow,'the desk remains part of the shared light and shadow scene');
    const bounds=new THREE.Box3().setFromObject(desk);
    assert.deepEqual(bounds.min.toArray(),[-(width+180)/2,-398,-390]);
    assert.deepEqual(bounds.max.toArray(),[(width+180)/2,-378,90]);
    let owners=0;room.traverse(node=>{if(node.material===desk.material)owners++;});
    assert.equal(owners,1,'switching desk color/depth writes cannot alter the room racks');
    const foreground=new THREE.Group();foreground.attach(desk);
    assert.deepEqual(new THREE.Box3().setFromObject(desk),bounds,'moving to the foreground preserves the physical table position');
    foreground.remove(desk);room.add(desk);disposeRoom(room);
  }
});

test('a newly visible terminal lights blue before switching to its phosphor and normal spill',()=>{
  const room=createComputerRoom(1280),id=0,seen=new Set([id]);
  try{
    setRoomScreens(room,1,true,seen,seen);
    assert.equal(room.userData.blueScreens,1);
    assert.equal(room.userData.screenLighting.reduce((n,r)=>n+(r.blueCount||0),0),1);
    assert.equal(setRoomScreens(room,1,true,seen),true);
    assert.equal(room.userData.blueScreens,0);
    assert.equal(room.userData.litScreens,1);
    assert.equal(setRoomScreens(room,1,true,seen),false);
  }finally{disposeRoom(room);}
});
