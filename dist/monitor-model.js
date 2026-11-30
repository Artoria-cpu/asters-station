import * as THREE from './vendor/three.module.js';

// Pixel units keep the physical aperture aligned with the existing DOM screen.
export function createHousingGeometry(width,height) {
  const outer={left:0,top:0,right:width,bottom:height},inner={left:14,top:12,right:width-14,bottom:height-26};
  const inset=(box,amount)=>({left:box.left+amount,top:box.top+amount,right:box.right-amount,bottom:box.bottom-amount});
  const profiles=[
    [outer,14,-140],[outer,14,0],[inset(outer,.8),13.2,2],[inset(outer,2.6),11.4,4.8],
    [inset(inner,-3),9,5],[inset(inner,-.65),6.65,1.5],[inner,6,-2],[inner,6,-140]
  ];
  const positions=[],uv=[],indices=[],segments=12,stride=4*(segments+1),geometry=new THREE.BufferGeometry();
  for(const [box,radius,z] of profiles) {
    const r=Math.min(radius,(box.right-box.left)/2,(box.bottom-box.top)/2);
    const corners=[[box.right-r,box.top+r,-Math.PI/2],[box.right-r,box.bottom-r,0],[box.left+r,box.bottom-r,Math.PI/2],[box.left+r,box.top+r,Math.PI]];
    for(const [cx,cy,start] of corners)for(let step=0;step<=segments;step++) {
      const angle=start+step/segments*Math.PI/2,x=cx+Math.cos(angle)*r,y=cy+Math.sin(angle)*r;
      positions.push(x-width/2,height/2-y,z);uv.push(x/width,y/height);
    }
  }
  for(let band=0;band<profiles.length;band++) {
    const start=indices.length,next=(band+1)%profiles.length;
    for(let point=0;point<stride;point++) {
      const after=(point+1)%stride,a=band*stride+point,b=band*stride+after,c=next*stride+point,d=next*stride+after;
      indices.push(a,c,b,b,c,d);
    }
    geometry.addGroup(start,indices.length-start,band===4?1:band===5||band===6?2:0);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();
  return geometry;
}

export function screenLightPositions(width,height) {
  // The luminous glass sits inside the aperture and forward of the inner bevel.
  return [[-width/2+46,7,30],[width/2-46,7,30],[0,height/2-44,30],[0,-height/2+58,30]];
}

function plasticGrain() {
  const size=128,data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const value=185+((Math.imul(i+17,1597334677)^(i>>>3))>>>24)%71;
    data.set([value,value,value,255],i*4);
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function createMonitorModel(canvas,frame) {
  const fallback={setPower(){},setActive(){}};
  let renderer;
  try {renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});}
  catch {return fallback;}
  renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,1,4000),assembly=new THREE.Group();
  camera.position.z=1200;scene.add(assembly);
  scene.add(new THREE.HemisphereLight(0x8898ad,0x050608,.28));
  const key=new THREE.DirectionalLight(0xb1c4dd,1.3),fill=new THREE.DirectionalLight(0x68809f,.25);
  const screenLights=Array.from({length:4},()=>new THREE.PointLight(0x86adff,800,0,1.25));
  scene.add(key,fill,...screenLights);
  const grain=plasticGrain();
  const shell=new THREE.MeshStandardMaterial({color:0x35424f,roughness:.34,metalness:.42,bumpMap:grain,bumpScale:.035});
  const lip=new THREE.MeshStandardMaterial({color:0x243647,roughness:.24,metalness:.35,emissive:0x244985,emissiveIntensity:.035});
  const gasket=new THREE.MeshStandardMaterial({color:0x03060b,roughness:.85,emissive:0x2d65c9,emissiveIntensity:.012});
  const depth=document.createElement('span');depth.className='monitor-depth';depth.setAttribute('aria-hidden','true');
  for(const side of ['top','bottom','left','right','back']){const face=document.createElement('i');face.className=`monitor-depth-${side}`;depth.append(face);}
  frame.append(depth);canvas.classList.add('monitor-model-canvas');
  let width=0,height=0,active=true,powered=true,dirty=true,request=0,lost=false;
  function rebuild(w,h) {
    for(const child of [...assembly.children]){child.geometry.dispose();child.dispose?.();assembly.remove(child);}
    assembly.add(new THREE.Mesh(createHousingGeometry(w,h),[shell,lip,gasket]));
    grain.repeat.set(w/160,h/160);
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();
    key.position.set(-w*.35,h*.65,600);fill.position.set(w*.5,-h*.2,500);
    screenLightPositions(w,h).forEach((position,index)=>{
      screenLights[index].position.fromArray(position);screenLights[index].distance=Math.max(w,h)*.7;
    });
    renderer.setSize(w,h,false);
  }
  function draw() {
    request=0;if(!active||lost||document.hidden||!dirty)return;
    const w=frame.offsetWidth,h=frame.offsetHeight;if(w<100||h<100)return;
    if(w!==width||h!==height){width=w;height=h;rebuild(w,h);}
    renderer.render(scene,camera);dirty=false;frame.classList.add('monitor-model-ready');
  }
  function schedule(){dirty=true;if(active&&!lost&&!request)request=requestAnimationFrame(draw);}
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;frame.classList.remove('monitor-model-ready');});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;schedule();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
  new ResizeObserver(schedule).observe(frame);schedule();
  return {
    setPower(on){if(powered===on)return;powered=on;for(const light of screenLights)light.intensity=on?800:0;lip.emissiveIntensity=on ? .035 : 0;gasket.emissiveIntensity=on ? .012 : 0;schedule();},
    setActive(visible){active=visible;if(active)schedule();else if(request){cancelAnimationFrame(request);request=0;}}
  };
}
