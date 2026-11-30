import * as THREE from './vendor/three.module.js';
import { createComputerRoom,cableGeometry,disposeRoom,setRoomScreens as updateRoomScreens,visibleRoomScreens } from './computer-room.js?v=105';
import { renderRatio } from './render-budget.js';
import { roomBackdropTransform, ROOM_DISTANCE, ROOM_NEAR_DISTANCE, ROOM_CAMERA_Y, ROOM_TERMINALS_ON_AT } from './room-motion.js?v=93';
import { createTubeCounterModel } from './tube-counter.js?v=71';
export { cableGeometry } from './computer-room.js?v=105';

export function foregroundRenderRatio(width,height,dpr=1){
  // Compensate for the cached wide shot being enlarged at the nearest framing.
  const zoom=ROOM_DISTANCE/ROOM_NEAR_DISTANCE;
  return Math.min(Math.max(1,Math.min(dpr,1.5))*zoom,Math.sqrt(6400000/Math.max(1,width*height)));
}

function roomReflection(){
  // The broad blue reflection comes from the CRT behind the tubes (-Z).
  const width=256,height=128,data=new Uint16Array(width*height*4);
  const panel=(u,v,x,y,w,h)=>Math.exp(-Math.pow((u-x)/w,8)-Math.pow((v-y)/h,8));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width,v=y/height,screen=panel(u,v,.25,.67,.18,.24)*5;
    const rgb=[.015+screen*.25,.022+screen*.46,.035+screen];
    data.set([...rgb,1].map(THREE.DataUtils.toHalfFloat),(y*width+x)*4);
  }
  const texture=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.HalfFloatType);
  texture.mapping=THREE.EquirectangularReflectionMapping;texture.needsUpdate=true;return texture;
}

export function createHardwareEnvironment(hero,{onCounterReady=()=>{}}={}){
  const host=hero.closest('.scroll-camera'),canvas=document.createElement('canvas'),foreground=document.createElement('canvas'),cables=document.createElement('canvas');
  canvas.className='hardware-environment';foreground.className='foreground-cables';cables.className='foreground-wire-focus';
  const layers=[canvas,foreground,cables],wireContext=cables.getContext('2d');
  for(const layer of layers){layer.setAttribute('aria-hidden','true');host.prepend(layer);}
  let renderer,foregroundRenderer;
  try{
    renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    foregroundRenderer=new THREE.WebGLRenderer({canvas:foreground,alpha:true,antialias:true,powerPreference:'high-performance'});
  }catch{renderer?.dispose();return {setPower(){},setActive(){},setView(){}};}
  for(const target of [renderer,foregroundRenderer]){target.outputColorSpace=THREE.SRGBColorSpace;target.toneMapping=THREE.ACESFilmicToneMapping;target.toneMappingExposure=1.05;}
  renderer.setClearColor(0x040607,1);foregroundRenderer.setClearColor(0x000000,0);foregroundRenderer.autoClear=false;
  for(const target of [renderer,foregroundRenderer]){target.shadowMap.enabled=true;target.shadowMap.type=THREE.PCFSoftShadowMap;target.shadowMap.autoUpdate=false;}
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(720/(2*864))),1,1,6000);
  scene.fog=new THREE.FogExp2(0x05080b,.00038);
  scene.environment=roomReflection();scene.environmentIntensity=.28;
  const near=new THREE.Group(),devices=new THREE.Group();devices.name='connected-devices';scene.add(near,devices);
  const depthOnly=new THREE.MeshBasicMaterial({colorWrite:false});
  const screenDepth=new THREE.Mesh(new THREE.PlaneGeometry(1,1),depthOnly);screenDepth.position.set(0,-7,1);screenDepth.visible=false;scene.add(screenDepth);
  scene.add(new THREE.HemisphereLight(0x8c9dac,0x17140e,.18));
  const key=new THREE.DirectionalLight(0xbcc9df,.42);key.position.set(-950,1250,-650);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-2300,right:2300,top:1800,bottom:-1800,near:1,far:4500});
  key.shadow.bias=-.0006;key.shadow.normalBias=2;scene.add(key);
  const bounce=new THREE.DirectionalLight(0x355e8b,.12);bounce.position.set(900,100,-500);scene.add(bounce);
  const light=new THREE.PointLight(0x719bff,2400,900,1);light.position.set(0,-70,2);scene.add(light);
  const screenLights=[0x6bdde8,0x98e4b0,0xf6bb65].map((color,index)=>{
    const spill=new THREE.PointLight(color,0,650,2);spill.name='terminal-spill-'+index;scene.add(spill);return spill;
  });
  const rubber=new THREE.MeshStandardMaterial({color:0x070a0d,roughness:.57,metalness:.02});
  const rustRubber=new THREE.MeshStandardMaterial({color:0x63382e,roughness:.64,metalness:.02});
  let room,desk,counter,counterState={index:1,total:0,lit:false},active=true,powered=true,contextLost=false,dirty=true,request=0,width=0,height=0,renders=0,view={distance:ROOM_NEAR_DISTANCE,progress:0,travel:0};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const lostContexts=new Set(),revealedScreens=new Set();
  const bootDeadlines=new Map(),bootBlue=new THREE.Color(0x4272ff);
  const phosphorColors=screenLights.map(light=>light.color.clone());
  let bootTimer=0;
  function applyRoomScreens(){
    if(!room)return false;
    const atOpening=view.progress>=ROOM_TERMINALS_ON_AT;
    const now=performance.now();
    if(!atOpening||!powered){revealedScreens.clear();bootDeadlines.clear();}
    else if(powered){
      camera.position.set(0,ROOM_CAMERA_Y,864*ROOM_DISTANCE);
      const visible=visibleRoomScreens(room,camera,{width,height,zoom:ROOM_DISTANCE/view.distance,travel:view.travel});
      for(const id of visible)if(!revealedScreens.has(id)){
        revealedScreens.add(id);bootDeadlines.set(id,now+540);
      }
    }
    for(const [id,deadline] of bootDeadlines)if(deadline<=now)bootDeadlines.delete(id);
    clearTimeout(bootTimer);
    if(bootDeadlines.size)bootTimer=setTimeout(()=>{if(applyRoomScreens())schedule();},Math.ceil(Math.min(...bootDeadlines.values())-now));
    const changed=updateRoomScreens(room,atOpening?1:0,powered,revealedScreens,new Set(bootDeadlines.keys()));
    screenLights.forEach((spill,index)=>{
      const region=room.userData.screenLighting[index];
      spill.color.copy(phosphorColors[index]).lerp(bootBlue,(region.blueCount||0)/(region.count||1));
      spill.position.fromArray(region.position);spill.intensity=90000*Math.min(region.count,3);
    });
    return changed;
  }
  function positionCounter(){
    if(!counter||!width||!height)return;
    const span=width/height*720,deviceWidth=Math.min(330,span*.62),scale=deviceWidth/500;
    counter.group.scale.setScalar(scale);
    counter.group.position.set(0,-378,42);
    counter.group.rotation.y=0;
    renderer.shadowMap.needsUpdate=true;
  }
  createTubeCounterModel({onChange:schedule}).then(model=>{
    counter=model;devices.add(model.group);positionCounter();model.setState(counterState);
    foreground.dataset.counterReady='true';onCounterReady(!reduced.matches&&!contextLost);schedule();
  }).catch(error=>console.warn('Using video counter fallback:',error));
  reduced.addEventListener('change',()=>onCounterReady(!!counter&&!reduced.matches&&!contextLost));
  for(const layer of layers)layer.style.transform=roomBackdropTransform(view);
  function resize(w,h){
    if(room){if(desk){room.add(desk);desk=null;}scene.remove(room);disposeRoom(room);}
    near.traverse(node=>node.geometry?.dispose());near.clear();
    const span=w/h*720;
    room=createComputerRoom(span);scene.add(room);
    desk=room.getObjectByName('foreground-desktop');if(desk)scene.add(desk);
    screenDepth.scale.set(span,720,1);positionCounter();
    const cable=(points,radius,material=rubber)=>near.add(new THREE.Mesh(cableGeometry(points.map(([x,y,z=864*.38])=>[x*.62,y*.62,z]),radius),material));
    // The loose cables and counter share the room's perspective and lighting.
    cable([[-span*.92,-160,-140],[-span*.78,-180,100],[-span*.56,-185],[-span*.44,-220],[-span*.40,-265],[-span*.42,-305],[-span*.35,-340],[-span*.28,-410],[-span*.42,-510,220],[-span*.72,-570,40],[-span*.92,-550,-140]],7,rustRubber);
    cable([[span*.92,-120,-140],[span*.78,-140,100],[span*.57,-190],[span*.445,-250],[span*.405,-307],[span*.36,-430],[span*.44,-490,220],[span*.64,-550,40],[span*.91,-570,-140]],6);
    if(span<600){near.children[0].position.x=-span*.08;near.children[1].position.x=span*.06;}
    camera.aspect=w/h;camera.updateProjectionMatrix();applyRoomScreens();
    renderer.setPixelRatio(renderRatio(w,h,devicePixelRatio||1,1500000));renderer.setSize(w,h,false);
    foregroundRenderer.setPixelRatio(foregroundRenderRatio(w,h,devicePixelRatio||1));foregroundRenderer.setSize(w,h,false);
    const wireRatio=renderRatio(w,h,1,1500000);
    cables.width=Math.floor(w*wireRatio);cables.height=Math.floor(h*wireRatio);
    renderer.shadowMap.needsUpdate=true;
    canvas.dataset.terminals=room.userData.terminals;canvas.dataset.towers=room.userData.towers;
  }
  function draw(){
    request=0;if(contextLost||document.hidden||view.travel>=innerHeight||!dirty)return;
    const w=host.clientWidth,h=innerHeight;
    if(!w||!h)return;
    if(w!==width||h!==height){width=w;height=h;resize(w,h);}
    // The room is static: render the widest framing once and zoom the cached GPU surfaces.
    camera.position.set(0,ROOM_CAMERA_Y,864*ROOM_DISTANCE);near.position.z=70;
    // Devices cast shadows and light the table in the background, while their
    // colour is composited above the interactive HTML display in the next pass.
    near.visible=false;room.visible=devices.visible=true;screenDepth.visible=false;
    const materials=new Map();
    devices.traverse(node=>{if(node.isMesh)for(const material of Array.isArray(node.material)?node.material:[node.material]){
      if(materials.has(material))continue;
      materials.set(material,[material.colorWrite,material.depthWrite]);material.colorWrite=false;material.depthWrite=false;
    }});
    renderer.render(scene,camera);
    for(const [material,[colorWrite,depthWrite]] of materials){material.colorWrite=colorWrite;material.depthWrite=depthWrite;}
    // Depth from the monitor and table prevents a device behind them leaking
    // through the screen; both passes use exactly the same camera.
    foregroundRenderer.clear();foregroundRenderer.shadowMap.enabled=false;screenDepth.visible=true;scene.overrideMaterial=depthOnly;
    if(wireContext){
      foregroundRenderer.render(scene,camera);
      scene.overrideMaterial=null;room.visible=screenDepth.visible=devices.visible=false;if(desk)desk.visible=false;near.visible=true;
      foregroundRenderer.render(scene,camera);
      // Copy only the near wires before repainting the shared renderer with sharp glass and digits.
      wireContext.clearRect(0,0,cables.width,cables.height);wireContext.drawImage(foreground,0,0,cables.width,cables.height);
      foregroundRenderer.clear();near.visible=false;room.visible=screenDepth.visible=true;if(desk)desk.visible=true;scene.overrideMaterial=depthOnly;
    }
    devices.visible=false;
    foregroundRenderer.render(scene,camera);
    scene.overrideMaterial=null;room.visible=screenDepth.visible=false;devices.visible=true;near.visible=!wireContext;
    // Each WebGL context keeps its own shadow texture. Rebuild the foreground
    // shadow when drawing the device and its real table above the page surface.
    foregroundRenderer.shadowMap.enabled=true;foregroundRenderer.shadowMap.needsUpdate=true;
    foregroundRenderer.render(scene,camera);
    room.visible=true;
    dirty=false;canvas.dataset.renders=++renders;
    canvas.dataset.drawCalls=renderer.info.render.calls;canvas.dataset.triangles=renderer.info.render.triangles;
    canvas.dataset.screensBlue=String(room.userData.blueScreens||0);canvas.dataset.screensLit=String(room.userData.litScreens);canvas.dataset.screensTotal=String(room.userData.terminals);
    foreground.dataset.renders=renders;foreground.dataset.drawCalls=foregroundRenderer.info.render.calls;
  }
  function schedule(){dirty=true;if(active&&!request)request=requestAnimationFrame(draw);}
  new ResizeObserver(schedule).observe(host);document.addEventListener('visibilitychange',schedule);
  for(const layer of [canvas,foreground]){
      layer.addEventListener('webglcontextlost',event=>{event.preventDefault();lostContexts.add(layer);contextLost=true;for(const surface of layers)surface.hidden=true;onCounterReady(false);});
      layer.addEventListener('webglcontextrestored',()=>{lostContexts.delete(layer);contextLost=lostContexts.size>0;for(const surface of layers)surface.hidden=contextLost||view.travel>=innerHeight;renderer.shadowMap.needsUpdate=true;onCounterReady(!!counter&&!reduced.matches&&!contextLost);schedule();});
  }
  schedule();
  return {
    setView(next){
      const changed=next.distance!==view.distance||next.travel!==view.travel||next.progress!==view.progress;view=next;
      if(changed){
        for(const layer of layers){layer.style.transform=roomBackdropTransform(view);layer.hidden=contextLost||view.travel>=innerHeight;}
        if(applyRoomScreens())schedule();
      }
      canvas.dataset.distance=view.distance.toFixed(3);
      if(dirty&&view.travel<innerHeight)schedule();
    },
    get counterReady(){return !!counter&&!reduced.matches&&!contextLost;},
    setCounterState(state){
      const changed=state.index!==counterState.index||state.total!==counterState.total||state.lit!==counterState.lit;
      counterState=state;counter?.setState(state);
      // Finish the last off-frame even when a dialog has just suspended the room.
      if(changed&&counter&&!active&&!request)request=requestAnimationFrame(draw);
    },
    setPower(on){if(on===powered)return;powered=on;applyRoomScreens();light.intensity=on?2400:0;scene.environmentIntensity=on?.28:.04;schedule();},
    setActive(on){if(active===on)return;active=on;if(on&&dirty)schedule();},
    addDevice(model,position){model.position.fromArray(position);devices.add(model);renderer.shadowMap.needsUpdate=true;schedule();}
  };
}
