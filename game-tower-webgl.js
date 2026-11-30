import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {cartridgeLabel,frame,getCoverStamp,getReverseStamp,layerPose} from './game-tower-model.js?v=123';
import {cassetteSpineCanvas} from './tower-cassette-label.js?v=112';
import {createCassetteShell} from './tower-cassette.js?v=112';
import {cassetteEdition} from './cassette-editions.js?v=112';
import {cassetteSize,placedCassetteMold,shellHitAreas} from './cassette-dimensions.js?v=112';

const clamp=THREE.MathUtils.clamp;
const ease=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
// The footprint a designer drags out before the stack is pulled up from it.
const halfW=cassetteSize.width/2,halfD=cassetteSize.depth/2;
const RECT=[-halfW,-halfD,halfW,halfD],GROUND=-2.32,AXIS=1.05;
const box=new THREE.BoxGeometry(1,1,1);
const round=new THREE.CylinderGeometry(.5,.5,1,24);
const crystal=new THREE.OctahedronGeometry(.6);
const ring=new THREE.TorusGeometry(.44,.065,8,36);
const material=(color,metalness=.2,roughness=.52)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const graphite=material('#24302f'),enamel=material('#50625c'),silver=material('#c9d0c6',.78,.32),
  dark=material('#16191f'),ceramic=material('#ebe5d4',0,.42),accent=material('#92bbff'),etch=material('#5f646d');
function part(group,geometry,mat,x,y,z,w,h,d){
  const m=new THREE.Mesh(geometry,mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function groupAt(parent){const g=new THREE.Group();parent.add(g);return g;}
function spineLabel(project,index){
  const map=new THREE.CanvasTexture(cassetteSpineCanvas(project,index));
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,alphaTest:.45,roughness:.83,metalness:0});
}
function cartridge(parent,clip){
  const model=groupAt(parent);
  part(model,box,graphite,0,.07,0,1.86,.14,.48);
  part(model,box,silver,0,.51,-.08,1.82,.80,.32);
  const map=new THREE.CanvasTexture(cartridgeLabel(clip));
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(1.73,.72),new THREE.MeshBasicMaterial({map}));
  face.position.set(0,.51,.108);model.add(face);
  return model;
}
function miniature(parent,i){
  const model=groupAt(parent);
  const block=(x,y,z,w,h,d,m=enamel)=>part(model,box,m,x,y,z,w,h,d);
  const drum=(x,y,z,w,h,m)=>part(model,round,m,x,y,z,w,h,w);
  if(i===0){
    drum(0,.1,0,1.55,.2,dark);drum(0,.23,0,1.28,.13,accent);
    for(const x of [-.84,.84])for(const z of [-.55,.55]){drum(x,.24,z,.16,.48,ceramic);drum(x,.52,z,.2,.08,accent);}
  }else if(i===1){
    for(const y of [.06,.82])block(0,y,0,1.22,.12,.87,graphite);
    for(const x of [-.48,.48])for(const z of [-.30,.30])drum(x,.42,z,.055,.72,silver);
    const cone=new THREE.ConeGeometry(.38,.34,8);
    part(model,cone,accent,0,.25,0,1,1,1);part(model,cone,ceramic,0,.59,0,1,1,1).rotation.z=Math.PI;
  }else if(i===2){
    for(let j=0;j<5;j++){const h=.12*(j+1);block(-.85+j*.34,h/2,.17-j*.12,.38,h,.6,j===4?accent:silver);}
    const portal=part(model,ring,accent,.56,.94,-.36,.87,.9,.8);portal.rotation.y=.14;
  }else if(i===3){
    for(let j=0;j<5;j++){
      const tile=groupAt(model);tile.position.set(-.92+j*.44,.02,Math.sin(j*.85)*.24);tile.rotation.z=-(4-j)*.12;
      part(tile,box,j===4?accent:ceramic,0,.32,0,.34,.64,.13);
      for(let k=0;k<j+1;k++)part(tile,round,graphite,(k%2-.5)*.14,.17+Math.floor(k/2)*.14,.071,.058,.012,.058).rotation.x=Math.PI/2;
    }
  }else if(i===4){
    block(0,.44,-.56,1.65,.64,.10,accent);
    for(const x of [-.48,.48]){
      block(x,.65,-.50,.18,.018,.014,ceramic);block(x+.12,.56,-.50,.31,.016,.014,ceramic);
      block(x,.14,.57,.29,.07,.26,graphite);block(x,.23,.68,.29,.20,.045,enamel);
      block(x,.27,.2,.65,.09,.45,ceramic);for(const dx of [-.23,.23])block(x+dx,.12,.2,.06,.24,.33,dark);}
  }else if(i===5){
    block(0,.03,0,1.97,.06,.31,silver);block(.53,.04,.24,.27,.07,.65,silver);
    for(const x of [-.57,.6]){const z=x<0?.48:-.48;drum(x,.17,z,.51,.32,graphite);drum(x,.41,z,.37,.18,accent);block(x+.16,.46,z,.55,.1,.13,dark);}
  }else{
    drum(0,.1,0,1.1,.2,graphite);drum(0,.28,0,.9,.18,accent);
    part(model,crystal,accent,0,.64,0,.73,.87,.73);
    for(const x of [-.88,.88]){drum(x,.22,.24,.24,.44,silver);drum(x,.51,.24,.11,.18,accent);}
  }
  return model;
}
function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=pts=>{const h=[];for(const p of pts){while(h.length>1&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p);}h.pop();return h;};
  return half(points).concat(half(points.reverse()));
}
export function createTowerMesh(canvas,clips,onChange=()=>{}){
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,80);
  // A small photo studio baked into an environment map: a top softbox, a warm key, a cool fill and a dark floor.
  // Narrow reflections separate acrylic, nickel and molded plastic at the fixed viewing angle.
  const pmrem=new THREE.PMREMGenerator(renderer),studio=new THREE.Scene();
  studio.background=new THREE.Color('#8d8b84');
  const softbox=(w,h,pos,rot,rgb)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(...rgb),side:THREE.DoubleSide}));m.position.set(...pos);m.rotation.set(...rot);studio.add(m);};
  softbox(10,6,[0,8,0],[Math.PI/2,0,0],[4.2,4.1,3.9]);
  softbox(3,9,[-9,3,3],[0,Math.PI/2,0],[3.6,3.2,2.7]);
  softbox(3,9,[9,2,-3],[0,-Math.PI/2,0],[1.6,2.1,3.2]);
  const edgeCard=new THREE.Mesh(new THREE.PlaneGeometry(5.2,1.1),new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,1.65,1.72),side:THREE.DoubleSide}));
  edgeCard.position.set(-7,5,-9);edgeCard.lookAt(0,0,0);studio.add(edgeCard);
  softbox(40,40,[0,-6,0],[-Math.PI/2,0,0],[.12,.12,.11]);
  const envMap=pmrem.fromScene(studio,.035).texture;scene.environment=envMap;scene.environmentIntensity=.55;pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfff8e5,0x83978c,1.05));
  const sun=new THREE.DirectionalLight(0xffefd8,2.3);sun.position.set(-3,10,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=3;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sun.shadow.normalBias=.025;sun.shadow.bias=-.0004;scene.add(sun,sun.target);
  const rim=new THREE.DirectionalLight(0xc8dfff,1.7);rim.position.set(4,4,-4);scene.add(rim);
  // A diffuse contact shadow stays under the stack as its height and the camera angle change.
  // The directional shadow map handles the harder occlusion between individual mechanical parts.
  const shadowPaint=document.createElement('canvas');shadowPaint.width=shadowPaint.height=128;
  const sg=shadowPaint.getContext('2d'),blur=sg.createRadialGradient(64,64,8,64,64,64);
  blur.addColorStop(0,'rgba(30,42,35,.46)');blur.addColorStop(.49,'rgba(40,47,39,.26)');blur.addColorStop(1,'rgba(40,47,39,0)');
  sg.fillStyle=blur;sg.fillRect(0,0,128,128);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(5.1,4.7),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(shadowPaint),transparent:true,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const stampMap=new THREE.CanvasTexture(getCoverStamp());
  stampMap.colorSpace=THREE.SRGBColorSpace;
  stampMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const stampMaterial=new THREE.MeshBasicMaterial({map:stampMap,transparent:true,depthWrite:false,toneMapped:false});
  const reverseMap=new THREE.CanvasTexture(getReverseStamp());
  reverseMap.colorSpace=THREE.SRGBColorSpace;reverseMap.anisotropy=4;
  const reverseMaterial=new THREE.MeshStandardMaterial({map:reverseMap,alphaTest:.4,roughness:.82});
  const stampGeometry=new THREE.PlaneGeometry(1,.154);
  const spineGeometry=new THREE.PlaneGeometry(1,.304);
  const layers=clips.map((clip,i)=>{
    const group=groupAt(scene),cassette=createCassetteShell(clip,i);
    group.add(cassette.group);
    const edition=cassetteEdition(i),mold=placedCassetteMold(edition);
    if(edition.side==='B'){
      const side=new THREE.Mesh(stampGeometry,reverseMaterial);
      side.scale.x=.62;side.position.set(-.52,.15,halfD+.006);group.add(side);
    }
    const badge=new THREE.Mesh(spineGeometry,spineLabel(clip,i));
    badge.scale.x=mold.spineWidth;
    badge.rotation.y=Math.PI/2;
    badge.position.set(halfW+.006,.147,mold.spineZ);
    group.add(badge);
    if(clip.isCover){
      const stamp=new THREE.Mesh(stampGeometry,stampMaterial);
      stamp.scale.x=mold.cheek[1];
      stamp.position.set(mold.cheek[0],.155,halfD+.006);
      group.add(stamp);
    }
    // Keep the original miniature origin and authored scale on every cassette.
    const carving=groupAt(group);carving.position.y=.41;
    const relief=clip.src&&i<7?miniature(carving,i):clip.url?cartridge(carving,clip):null;
    const details=[];
    if(relief){
      relief.position.y=.04;
      relief.traverse(m=>{if(m.isMesh)details.push([m,m.material]);});
    }
    return {group,cassette,mold,badge,carving,relief,details,pose:layerPose(i)};
  });
  // Every layer gets a small diorama: the playable games from their own Unity projects (characters, enemies, props),
  // the itch.io projects modelled from their covers. Exported to assets/tower-models. The procedural miniature or cartridge stays until the file arrives.
  let disposed=false;const loader=new GLTFLoader();
  layers.forEach((l,i)=>{
    if(i>=23)return;
    loader.load(`./assets/tower-models/layer-${String(i+1).padStart(2,'0')}.glb?v=${i===2?4:3}`,gltf=>{
      if(disposed)return;
      const model=new THREE.Group(),was=l.relief,details=[];
      // The draw loop drives the relief's own y scale for the pop-up, so the size lives on an inner group.
      gltf.scene.scale.setScalar(1.22);model.add(gltf.scene);model.position.y=.04;
      model.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;details.push([m,m.material]);}});
      if(was){model.visible=was.visible;model.scale.copy(was.scale);l.carving.remove(was);}
      l.carving.add(model);l.relief=model;l.details=details;onChange();
    },undefined,()=>{});
  });
  const point=new THREE.Vector3();
  // Projected points come back in frame units of the visible drawing, not of the taller overscanned canvas.
  let span=1,lead=0;
  const toFrame=()=>[(point.x+1)*frame.width/2,((1-point.y)/2*span-lead)*frame.height];
  const screen=(mesh,x,y,z)=>{point.set(x,y,z).applyMatrix4(mesh.matrixWorld).project(camera);return toFrame();};
  const at=(x,y,z)=>{point.set(x,y,z).project(camera);return toFrame();};
  function draw(state,index,hover,keyboard,width,height,over=0){
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    span=1+2*over;lead=over;
    // A single projection across drawing, extrusion and browsing; only the centre follows selection.
    const pixelsPerUnit=Math.min(width/4.64,height/span/5.62);
    camera.right=width/(2*pixelsPerUnit);camera.left=-camera.right;
    camera.top=height/(2*pixelsPerUnit);camera.bottom=-camera.top;camera.updateProjectionMatrix();
    const {rise,plane,cut,focus,solo,exit,returned,opening,turn=1,pick=1}=state;
    const areas=Array(clips.length).fill(null);
    const count=layers.length,pitchY=.52,built=rise*count;
    let top=GROUND;
    for(const [i,l] of layers.entries()){
      const delta=i-focus,chosen=clamp(1-Math.abs(delta),0,1);
      const h=clamp(built-i,0,1);
      l.group.visible=h>.001;
      if(!l.group.visible)continue;
      const lift=(2.38+1.06*solo)*clamp(delta,0,1)*opening;
      const height=h*(.99+.14*chosen*opening);
      l.group.position.set(l.pose.x+.19*chosen*opening,GROUND+i*pitchY+lift+.10*chosen*opening,l.pose.z+.42*chosen*opening);
      l.group.rotation.set(-.025*chosen*opening,l.pose.yaw,-.064*chosen*opening);
      l.group.scale.set(1,height,1);
      top=Math.max(top,l.group.position.y+.42*l.group.scale.y);
      l.cassette.setSelected(i===index);
      l.badge.material.color.setHex(i===hover||i===index?0xffffff:0xe8e9e5);
      // Only uncovered tapes need to draw their reels, screws and paper labels.
      const exposed=i>=Math.ceil(built-.001)-1||chosen>.001;
      l.cassette.setFaceVisible(exposed);
      l.carving.visible=chosen>.001;
      if(l.relief){
        l.relief.visible=chosen*cut>.001;
        l.relief.scale.y=Math.max(.001,chosen*cut);
        for(const [m,original] of l.details)m.material=i===index?original:etch;
      }
    }
    // Track the building surface vertically. The lens, yaw and pitch are fixed for the whole sequence.
    const angle=.65+(state.spin||0)*Math.PI*.88,pitch=.38,distance=14;
    const surveyY=GROUND+Math.max(0,built-1)*pitchY+.46;
    const focusY=GROUND+focus*pitchY+.46+camera.top/span*.30*opening;
    const aim=mix(surveyY,focusY,returned);
    camera.position.set(Math.sin(angle)*Math.cos(pitch)*distance,aim+Math.sin(pitch)*distance,Math.cos(angle)*Math.cos(pitch)*distance);
    camera.lookAt(0,aim,0);camera.updateMatrixWorld();
    sun.target.position.y=aim;sun.position.y=aim+10;
    shadow.position.set(.15,-2.44,.18);
    shadow.material.opacity=rise;
    // Screen marks for the DOM cursors: SHAPE drags the footprint, ALIGN checks the drafted edge, MODEL picks it and pulls Y.
    const fade=1-exit,[x0,z0,x1,z1]=RECT;
    const cx=mix(x0,x1,ease(0,.82,plane)),cz=mix(z0,z1,ease(.1,1,plane)),ry=rise>0?top:GROUND;
    const rect={pts:[[x0,z0],[cx,z0],[cx,cz],[x0,cz]].map(([x,z])=>at(x,ry,z)),
      alpha:ease(0,.04,plane)*(1-ease(.8,1,rise))*fade,picked:ease(.56,.66,pick)};
    const centre=at((x0+cx)/2,GROUND,(z0+cz)/2);
    const o=at(0,ry,0),gizmo={o,x:at(AXIS,ry,0),y:at(0,ry+AXIS,0),z:at(0,ry,AXIS),
      alpha:ease(.6,.78,pick)*(1-ease(.86,1,rise))*fade,active:pick>.82&&rise<.995};
    const cursors=[];
    if(cut>0){
      const phase=cut,l=layers[index];
      l.group.updateWorldMatrix(true,false);
      cursors.push({p:screen(l.group,-1.22+2.45*phase,.47+.06*Math.sin(phase*Math.PI),halfD-.15-.38*phase),
        alpha:ease(0,.04,cut)*(1-ease(.95,1,cut))*fade,press:phase>.08&&phase<.92,label:'DETAIL'});
    }else cursors.push({p:at(cx,GROUND,cz),alpha:ease(0,.05,plane)*(1-ease(0,.3,turn))*fade,press:plane>.03&&plane<.98,label:'SHAPE'});
    const traceEdge=t=>at(mix(x0,x1,t),GROUND,z1);
    cursors.push({p:traceEdge(turn),alpha:ease(0,.12,turn)*(1-ease(0,.3,pick))*fade,press:turn>.06&&turn<.97,label:'ALIGN'});
    const start=[598,676];
    let model;
    if(rise>0)model=gizmo.y;
    else if(pick<.56){const t=ease(0,.56,pick);model=[mix(start[0],centre[0],t),mix(start[1],centre[1],t)];}
    else if(pick<.8)model=centre;
    else{const t=ease(.8,1,pick);model=[mix(centre[0],gizmo.y[0],t),mix(centre[1],gizmo.y[1],t)];}
    cursors.push({p:model,alpha:ease(0,.1,pick)*(1-ease(.9,1,rise))*fade,press:pick>.56&&pick<.68||pick>.98&&rise<.995,label:'MODEL'});
    const trail=Array.from({length:17},(_,k)=>traceEdge(turn*k/16));
    areas.marks={rect,gizmo,cursors,trail:{pts:trail,alpha:cursors[1].alpha},
      click:{p:centre,t:ease(.56,.82,pick),alpha:pick>.56&&pick<.82?fade:0}};
    renderer.render(scene,camera);
    if(cut<.99)return areas;
    layers.forEach((l,i)=>{
      if(!l.group.visible)return;
      const upper=l.mold.outline.map(([x,z])=>screen(l.group,x,cassetteSize.top,z));
      const lower=l.mold.outline.map(([x,z])=>screen(l.group,x,cassetteSize.bottom,z));
      const polygons=shellHitAreas(upper,lower,l.mold.isStepped);
      if(l.relief&&Math.abs(focus-i)<.99){
        l.relief.traverse(m=>{if(!m.isMesh)return;const geom=m.geometry;if(!geom.boundingBox)geom.computeBoundingBox();const {min,max}=geom.boundingBox;
          const pts=[];for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])pts.push(screen(m,x,y,z));
          polygons.push(hull(pts));});
      }
      areas[i]=polygons;
    });
    return areas;
  }
  return {draw,dispose(){
    disposed=true;
    envMap.dispose();
    scene.traverse(o=>{if(o.material?.map&&o.material!==stampMaterial&&o.material!==reverseMaterial)o.material.map.dispose();});
    spineGeometry.dispose();stampGeometry.dispose();stampMaterial.dispose();stampMap.dispose();
    reverseMaterial.dispose();reverseMap.dispose();
    renderer.dispose();
  }};
}

