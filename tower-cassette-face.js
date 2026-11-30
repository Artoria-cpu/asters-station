import * as THREE from './vendor/three.module.js';
import {cassetteLabelCanvas,labelBounds} from './tower-cassette-label.js?v=112';
import {cassetteEdition} from './cassette-editions.js?v=112';

const {left,right,back,front}=labelBounds;
const paper=new THREE.PlaneGeometry(right-left,front-back);
paper.rotateX(-Math.PI/2);

export function createCassetteFace(project,index){
  const map=new THREE.CanvasTexture(cassetteLabelCanvas(project,index));
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const {style}=cassetteEdition(index);
  // The screen-printed data tape and laminated hi-fi slip take a softer highlight
  // than the matte write-on paper used by the other shells.
  const roughness=style==='data'?.54:style==='hifi'?.66:.88;
  const print=new THREE.MeshStandardMaterial({map,roughness,metalness:0,alphaTest:.5});
  const face=new THREE.Mesh(paper,print);
  face.name='Die-cut cassette label';
  face.position.set((left+right)/2,.354,(back+front)/2);
  face.receiveShadow=true;
  return face;
}
