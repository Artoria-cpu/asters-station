import {tr} from './site-language.js';
import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

export function formatTubeCounter(index,total){
  const count=Math.max(0,Math.min(99,Math.floor(total)||0)),current=Math.max(0,Math.min(count,Math.floor(index)||0));
  return String(current).padStart(2,'0')+'/'+String(count).padStart(2,'0');
}

function makeGlow(geometry){
  geometry.computeBoundingBox();
  const box=geometry.boundingBox,size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const width=Math.max(size.x,size.y*.28)*1.55,height=size.y*1.2,w=96,h=160,mask=new Float32Array(w*h),positions=geometry.attributes.position,indices=geometry.index;
  const point=index=>[(positions.getX(index)-center.x)/width*w+w/2,(positions.getY(index)-center.y)/height*h+h/2];
  for(let i=0;i<(indices?.count??positions.count);i+=3){
    const [a,b,c]=[0,1,2].map(j=>point(indices?indices.getX(i+j):i+j)),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(Math.abs(area)<.00001)continue;
    for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)
      for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
        const u=((b[0]-x-.5)*(c[1]-y-.5)-(b[1]-y-.5)*(c[0]-x-.5))/area;
        const v=((c[0]-x-.5)*(a[1]-y-.5)-(c[1]-y-.5)*(a[0]-x-.5))/area;
        if(u>=0&&v>=0&&u+v<=1)mask[y*w+x]=1;
      }
  }
  function blur(input,radius){
    const temp=new Float32Array(w*h),out=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0;for(let d=-radius;d<=radius;d++)sum+=input[y*w+Math.max(0,Math.min(w-1,x+d))];temp[y*w+x]=sum/(radius*2+1);}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0;for(let d=-radius;d<=radius;d++)sum+=temp[Math.max(0,Math.min(h-1,y+d))*w+x];out[y*w+x]=sum/(radius*2+1);}
    return out;
  }
  const near=blur(mask,2),far=blur(blur(near,3),3),pixels=new Uint8Array(w*h*4);
  for(let i=0;i<mask.length;i++)pixels.set([255,65,4,Math.min(245,near[i]*650+far[i]*1100)],i*4);
  const map=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  const plane=new THREE.PlaneGeometry(width,height);plane.translate(center.x,center.y,box.max.z+.00012);
  return {map,plane};
}

function addBase(group){
  const metal=new THREE.MeshStandardMaterial({color:0x171d23,metalness:.65,roughness:.32});
  const brass=new THREE.MeshStandardMaterial({color:0x9a7747,metalness:.78,roughness:.3});
  const shape=new THREE.Shape(),w=248,d=48,r=8;
  shape.moveTo(-w+r,-d);shape.lineTo(w-r,-d);shape.quadraticCurveTo(w,-d,w,-d+r);shape.lineTo(w,d-r);
  shape.quadraticCurveTo(w,d,w-r,d);shape.lineTo(-w+r,d);shape.quadraticCurveTo(-w,d,-w,d-r);shape.lineTo(-w,-d+r);shape.quadraticCurveTo(-w,-d,-w+r,-d);
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:6,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:2,bevelThickness:1,curveSegments:5});
  geometry.rotateX(-Math.PI/2);geometry.translate(0,11,0);
  const plate=new THREE.Mesh(geometry,metal);plate.name='shared-metal-base';plate.castShadow=plate.receiveShadow=true;group.add(plate);
  const feet=new THREE.InstancedMesh(new THREE.CylinderGeometry(5.5,6,10,12),brass,4),screws=new THREE.InstancedMesh(new THREE.CylinderGeometry(2.4,2.4,1,16),brass,4);
  let i=0;for(const x of [-230,230])for(const z of [-35,35]){feet.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,5,z));screws.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,18,z));i++;}
  feet.name='brass-standoffs';screws.name='base-screws';feet.castShadow=screws.castShadow=true;group.add(feet,screws);
}

export function createTubeAssembly(hardware,{onChange=()=>{}}={}){
  if(!hardware?.isObject3D)throw new Error('The supplied Nixie Tube draft hardware is required');
  const group=new THREE.Group();group.name='nixie-video-counter';group.userData.source='Nixie Tube draft / Pan Max';
  group.userData.asset='nixie-tube.glb';group.userData.license='CC-BY-4.0';
  hardware.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(hardware),scale=150/(bounds.max.y-bounds.min.y),centers=[-184,-92,0,92,184];
  const matrix=index=>new THREE.Matrix4().makeScale(scale,scale,scale).setPosition(centers[index],18,0);
  const originals=new Map();hardware.traverse(node=>{if(node.isMesh)originals.set(node.name,node);});
  const digits=Object.fromEntries(Array.from({length:10},(_,i)=>{const digit=originals.get('digit_'+i);if(!digit)throw new Error('A native digit is missing');return [String(i),digit.geometry];}));
  const nativeMaterial=originals.get('digit_0').material,cold=nativeMaterial.clone();
  cold.color.setHex(0x201810);cold.metalness=.8;cold.roughness=.34;cold.envMapIntensity=.3;cold.emissive.setHex(0);cold.emissiveIntensity=0;
  for(const [name,node]of originals){
    if(name.startsWith('digit_'))continue;
    let material=node.material.clone();material.emissive?.setHex(0);material.emissiveIntensity=0;
    if(name.startsWith('glass_')){
      // Reflection-only physical glass composites over the live HTML screen.
      // A dark diffuse lobe avoids the milky grey tint of alpha-blended plastic.
      material.dispose();
      material=new THREE.MeshPhysicalMaterial({color:0x000000,metalness:0,roughness:.025,ior:1.5,specularIntensity:1.3,clearcoat:1,clearcoatRoughness:.018,envMapIntensity:1.8,transparent:true,opacity:1,premultipliedAlpha:true,depthWrite:false,side:THREE.FrontSide,fog:false});
      material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <premultiplied_alpha_fragment>',
          'gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);');
      };
      material.customProgramCacheKey=()=> 'clear-reflection-glass';
      for(let i=0;i<5;i++){const mesh=new THREE.Mesh(node.geometry,material);mesh.name=name+'_'+i;mesh.applyMatrix4(matrix(i));mesh.renderOrder=8;group.add(mesh);}
    }else{
      if(name==='hardware_newlatmet'||name==='hardware_oldmetd'){material.color.setHex(0x291c12);material.metalness=.88;material.roughness=.32;material.envMapIntensity=.45;}
      if(name==='hardware_newcifrmet'||name==='hardware_Newothermet'){material.color.setHex(0x6f5c43);material.metalness=.9;material.roughness=.24;}
      if(name==='hardware_newgold'){material.color.setHex(0x9b622b);material.metalness=.85;material.roughness=.25;}
      if(name==='hardware_newplastwhite'){material.color.setHex(0x323a3c);material.roughness=.36;}
      if(name==='hardware_newplastblue'){material.color.setHex(0x222a2e);material.roughness=.3;}
      if(name==='hardware_Materialnew'){material.color.setHex(0x20282b);material.metalness=.7;material.roughness=.3;}
      const mesh=new THREE.InstancedMesh(node.geometry,material,5);mesh.name=name;
      centers.forEach((_,i)=>mesh.setMatrixAt(i,matrix(i)));mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
  }
  const coldGeometry=mergeGeometries(Object.values(digits));
  const coldDigits=new THREE.InstancedMesh(coldGeometry,cold,4);coldDigits.name='unlit-native-digits';
  [0,1,3,4].forEach((slot,i)=>coldDigits.setMatrixAt(i,matrix(slot)));group.add(coldDigits);
  const digitBox=new THREE.Box3();Object.values(digits).forEach(geometry=>{geometry.computeBoundingBox();digitBox.union(geometry.boundingBox);});
  const mid=digitBox.getCenter(new THREE.Vector3()),height=digitBox.max.y-digitBox.min.y;
  const slashCurve=new THREE.LineCurve3(new THREE.Vector3(mid.x-height*.24,mid.y-height*.48,digitBox.max.z),new THREE.Vector3(mid.x+height*.24,mid.y+height*.48,digitBox.max.z));
  digits['/']=new THREE.TubeGeometry(slashCurve,1,height*.014,8,false);
  const slash=new THREE.Mesh(digits['/'],cold);slash.name='unlit-slash';slash.applyMatrix4(matrix(2));group.add(slash);
  const hot=new THREE.MeshStandardMaterial({color:0xffa33b,emissive:0xff4805,emissiveIntensity:5,metalness:.15,roughness:.5,toneMapped:false});
  const glowCache=new Map(),getGlow=symbol=>{if(!glowCache.has(symbol))glowCache.set(symbol,makeGlow(digits[symbol]));return glowCache.get(symbol);};
  const emptyPlane=new THREE.PlaneGeometry(0,0);
  const tubes=centers.map((x,index)=>{
    const core=new THREE.Mesh(digits['0'],hot);core.name='lit-native-digit-'+index;core.applyMatrix4(matrix(index));core.position.z+=.15;core.visible=false;core.renderOrder=2;group.add(core);
    const material=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.2,.8),transparent:true,opacity:.95,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const glow=new THREE.Mesh(emptyPlane,material);glow.name='native-digit-glow-'+index;glow.applyMatrix4(matrix(index));glow.visible=false;glow.renderOrder=9;group.add(glow);
    const light=new THREE.PointLight(0xff6615,0,115,2);light.name='tube-warm-light-'+index;light.position.set(x,18+mid.y*scale,27);group.add(light);
    return {core,glow,light};
  });
  addBase(group);
  let label='',powered=false,disposed=false,state={index:0,total:0,lit:false};
  function setState(value={}){
    if(disposed)return;
    state={...state,...value};const {index,total,lit}=state;
    const next=formatTubeCounter(index,total),on=!!lit&&index>0&&total>0;if(label===next&&powered===on)return;
    label=next;powered=on;
    tubes.forEach(({core,glow,light},slot)=>{
      const symbol=label[slot];core.geometry=digits[symbol];core.visible=glow.visible=on;light.intensity=on?6500:0;
      if(on){const halo=getGlow(symbol);glow.geometry=halo.plane;glow.material.map=halo.map;glow.material.needsUpdate=true;}
      core.userData.symbol=symbol;
    });
    group.userData.value=label;group.userData.lit=powered;onChange();
  }
  function dispose(){
    if(disposed)return;disposed=true;
    const geometries=new Set(),materials=new Set();
    geometries.add(emptyPlane);
    group.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.material)materials.add(node.material);});
    Object.values(digits).forEach(geometry=>geometries.add(geometry));
    for(const {plane,map}of glowCache.values()){geometries.add(plane);map.dispose();}
    geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());group.removeFromParent();
  }
  setState();return {group,setState,dispose};
}

export async function createTubeCounterModel(options={}){
  const gltf=await new GLTFLoader().loadAsync(new URL('./nixie-tube.glb',import.meta.url).href);
  return createTubeAssembly(gltf.scene,options);
}

export function createTubeCounter(canvas,host){
  canvas.hidden=true;
  const fallback=document.createElement('div');fallback.className='tube-counter-fallback';fallback.setAttribute('aria-hidden','true');
  const cells=Array.from({length:5},()=>{const cell=document.createElement('span');fallback.append(cell);return cell;});host.append(fallback);
  host.setAttribute('role','img');
  let state={index:0,total:0,lit:false};
  function update(){
    const label=formatTubeCounter(state.index,state.total),lit=!!state.lit&&state.index>0&&state.total>0;
    cells.forEach((cell,i)=>{cell.textContent=label[i];});host.dataset.value=label;host.dataset.lit=String(lit);
    host.setAttribute('aria-label',state.index>0?tr('Video '+Math.min(state.index,state.total)+' of '+state.total+(lit?'':', display off'),'第 '+Math.min(state.index,state.total)+' 段视频，共 '+state.total+' 段'+(lit?'':'，屏幕已关闭'),host.ownerDocument):tr('No video playing, '+state.total+' videos','尚未播放，共 '+state.total+' 段视频',host.ownerDocument));
  }
  update();
  return {setState(value){state={...state,...value};update();},setActive(value){host.dataset.active=String(value);},setModelReady(value){host.classList.toggle('tube-counter-ready',!!value);host.dataset.source=value?'Nixie Tube draft / Pan Max':'fallback';}};
}
