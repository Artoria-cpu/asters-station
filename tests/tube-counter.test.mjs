import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {formatTubeCounter,createTubeAssembly,createTubeCounter} from '../dist/tube-counter.js';

const bytes=await readFile(new URL('../dist/nixie-tube.glb',import.meta.url));
async function loadAssembly(options){
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  return createTubeAssembly(gltf.scene,options);
}

test('five tube slots show a dynamic two-digit video number and total',()=>{
  assert.equal(formatTubeCounter(0,6),'00/06');assert.equal(formatTubeCounter(1,6),'01/06');assert.equal(formatTubeCounter(6,6),'06/06');
  assert.equal(formatTubeCounter(12,42),'12/42');assert.equal(formatTubeCounter(99,99),'99/99');assert.equal(formatTubeCounter(120,120),'99/99');
  assert.equal(formatTubeCounter(-2,6),'00/06');assert.equal(formatTubeCounter(8,6),'06/06');assert.equal(formatTubeCounter(0,0),'00/00');
});

test('the original tube is packed once with all ten native digits and instanced into a shared foreground base',async()=>{
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert(bytes.length<3_000_000);assert.equal(json.meshes.length,21);
  assert.equal(json.images,undefined,'unused fingerprint image and other variants are omitted');
  assert.equal(json.asset.extras.source_sha256,'f56f857067af2938b541ca2671adf55e57db2bde8d90f931a823b0297e2574ae');
  for(let digit=0;digit<10;digit++)assert(json.nodes.some(node=>node.name==='digit_'+digit));
  const model=await loadAssembly(),{group}=model;
  assert.equal(group.userData.source,'Nixie Tube draft / Pan Max');
  group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(group);
  assert(Math.abs(box.min.y)<.001,'feet meet the common floor at y=0');
  assert(Math.abs(box.max.x-box.min.x-500)<.001);assert(Math.abs(box.max.x+box.min.x)<.001);
  assert(box.max.y>150&&box.max.y<180);
  let calls=0,triangles=0,glassCount=0;
  group.traverse(node=>{
    if(!node.isMesh)return;calls++;
    assert([...node.geometry.attributes.position.array].every(Number.isFinite));
    triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3*(node.isInstancedMesh?node.count:1);
    if(node.name.startsWith('glass_outer_')){glassCount++;assert(node.material.transparent&&!node.material.depthWrite);assert(node.material.roughness<.1);}
  });
  assert.equal(glassCount,5);assert(calls<40,'static tube parts share instanced draw calls');assert(triangles<300000);
  assert.equal(group.getObjectByName('unlit-native-digits').count,4,'middle slash tube has no cold number stack');
  assert(group.getObjectByName('unlit-slash').isMesh);model.dispose();
});

test('native digit geometry changes precisely, idle state is quiet, and pause removes emission and all warm lights',async()=>{
  let changes=0;const model=await loadAssembly({onChange:()=>changes++}),{group}=model;
  model.setState({index:2,total:6,lit:true});assert.equal(group.userData.value,'02/06');
  const core=group.getObjectByName('lit-native-digit-1');
  assert.equal(core.userData.symbol,'2');assert.equal(core.geometry.index.count/3,428,'native source digit 2 is used');
  assert.equal(group.getObjectByName('lit-native-digit-2').userData.symbol,'/');
  const halo=group.getObjectByName('native-digit-glow-1').material.map;
  assert(halo.isDataTexture);assert(halo.image.data.some((value,index)=>index%4===3&&value>0));
  const stable=changes;model.setState({index:2,total:6,lit:true});assert.equal(changes,stable,'unchanged state does not request another frame');
  model.setState({index:6});assert.equal(core.userData.symbol,'6');assert.equal(core.geometry.index.count/3,260);
  model.setState({index:2});assert.equal(group.getObjectByName('native-digit-glow-1').material.map,halo);
  model.setState({lit:false});assert.equal(group.userData.value,'02/06');assert.equal(group.userData.lit,false);
  group.traverse(node=>{
    if(node.name.startsWith('lit-native-digit-')||node.name.startsWith('native-digit-glow-'))assert.equal(node.visible,false);
    if(node.isPointLight)assert.equal(node.intensity,0);
    if(node.isMesh&&node.visible)assert(!node.material.emissive||node.material.emissive.getHex()===0);
  });
  const scene=new THREE.Scene();scene.add(group);model.dispose();assert.equal(group.parent,null);
  const count=changes;model.setState({lit:true});assert.equal(changes,count,'disposed models no longer schedule frames');
});

test('the DOM controller creates no renderer and keeps the accessible fallback until the shared model is ready',t=>{
  const previous=globalThis.document;t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const element=()=>({children:[],dataset:{},attributes:{},classes:new Set(),append(child){this.children.push(child);},setAttribute(name,value){this.attributes[name]=value;},classList:{toggle(){}}});
  globalThis.document={createElement:element};const host=element(),canvas={getContext(){throw new Error('The counter must not create a second renderer');}};
  const controller=createTubeCounter(canvas,host);assert.equal(canvas.hidden,true);
  controller.setState({index:2,total:6,lit:true});assert.equal(host.children[0].children.map(cell=>cell.textContent).join(''),'02/06');
  assert.equal(host.attributes['aria-label'],'Video 2 of 6');controller.setState({lit:false});assert.equal(host.attributes['aria-label'],'Video 2 of 6, display off');
  controller.setModelReady(true);assert.equal(host.dataset.source,'Nixie Tube draft / Pan Max');
  controller.setModelReady(false);assert.equal(host.dataset.source,'fallback');controller.setActive(false);assert.equal(host.dataset.active,'false');
});
