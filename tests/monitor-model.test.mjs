import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {createHousingGeometry,screenLightPositions} from '../dist/monitor-model.js';

test('CRT housing has physical depth and an unobstructed DOM screen aperture',()=>{
  for(const [width,height] of [[1024,768],[1440,900],[1920,1080]]) {
    const geometry=createHousingGeometry(width,height),box=geometry.boundingBox;
    assert.equal(box.min.x,-width/2);assert.equal(box.max.x,width/2);
    assert.equal(box.min.y,-height/2);assert.equal(box.max.y,height/2);
    assert.equal(box.min.z,-140);assert.equal(box.max.z,5);
    assert(geometry.groups.some(group=>group.materialIndex===1)&&geometry.groups.some(group=>group.materialIndex===2));
    const housing=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    housing.updateMatrixWorld();
    const cast=(x,y)=>new THREE.Raycaster(new THREE.Vector3(x-width/2,height/2-y,100),new THREE.Vector3(0,0,-1)).intersectObject(housing);
    for(const x of [21,width/2,width-21])for(const y of [19,height/2,height-33])assert.equal(cast(x,y).length,0,'screen area stays transparent');
    for(const [x,y] of [[13,height/2],[width-13,height/2],[width/2,11],[width/2,height-25]])assert(cast(x,y).length>0,'housing reaches each aperture edge');
    for(const [x,y] of [[15,height/2],[width-15,height/2],[width/2,13],[width/2,height-27]])assert.equal(cast(x,y).length,0,'thin aperture does not cover the display');
    const normals=geometry.attributes.normal.array;assert([...normals].every(Number.isFinite));
    assert([...normals].some(value=>Math.abs(value)>.1&&Math.abs(value)<.9),'curved bevel normals catch the light');
    geometry.dispose();housing.material.dispose();
  }
});

test('screen lights sit inside the glass and illuminate the four inner bevels',()=>{
  for(const [width,height]of [[1024,768],[1440,900],[1920,1080]]) {
    const geometry=createHousingGeometry(width,height),housing=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    housing.updateMatrixWorld();
    const targets=[[12,height/2-7],[width-12,height/2-7],[width/2,10],[width/2,height-24]];
    screenLightPositions(width,height).forEach((position,index)=>{
      const light=new THREE.Vector3(...position),[x,y]=targets[index];
      assert(position.every(Number.isFinite));
      assert(light.x>-width/2+14&&light.x<width/2-14);
      assert(light.y>-height/2+26&&light.y<height/2-12);
      const hit=new THREE.Raycaster(new THREE.Vector3(x-width/2,height/2-y,100),new THREE.Vector3(0,0,-1)).intersectObject(housing)[0];
      assert(hit,'light has an inner bevel to illuminate');
      assert(light.sub(hit.point).normalize().dot(hit.face.normal)>.2,'screen light faces the bevel instead of its back');
    });
    geometry.dispose();housing.material.dispose();
  }
});
