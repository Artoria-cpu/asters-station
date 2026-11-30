import * as THREE from './vendor/three.module.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {cassetteSize} from './cassette-dimensions.js?v=112';
import {cassetteEdition} from './cassette-editions.js?v=112';
import {createCassetteFace} from './tower-cassette-face.js?v=112';

const {width,depth}=cassetteSize;
const halfWidth=width/2,halfDepth=depth/2;
const windowZ=-.08,hubSpacing=.73,fullTurn=2*Math.PI;

// Shapes lie in X/-Z before extrusion; the tape-head edge faces +Z.
function rounded(x,z,w,d,r){
  r=Math.max(.001,Math.min(r,w/2,d/2));
  const shape=new THREE.Shape(),left=x-w/2,right=x+w/2,low=-z-d/2,high=-z+d/2;
  shape.moveTo(left+r,low);
  shape.lineTo(right-r,low);shape.quadraticCurveTo(right,low,right,low+r);
  shape.lineTo(right,high-r);shape.quadraticCurveTo(right,high,right-r,high);
  shape.lineTo(left+r,high);shape.quadraticCurveTo(left,high,left,high-r);
  shape.lineTo(left,low+r);shape.quadraticCurveTo(left,low,left+r,low);
  return shape;
}
function circle(x,z,r){
  const shape=new THREE.Shape();
  shape.absarc(x,-z,r,0,fullTurn,false);
  return shape;
}
function extrude(shape,bottom,thickness,bevel=0,curveSegments=10){
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:bevel>0,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:bevel>.008?2:1,curveSegments});
  return geometry.rotateX(-Math.PI/2).translate(0,bottom,0);
}
function annulus(x,z,outer,inner,y,height){
  const shape=circle(x,z,outer);
  shape.holes.push(circle(x,z,inner));
  return extrude(shape,y,height);
}
function block(x,y,z,w,h,d){
  return new THREE.BoxGeometry(w,h,d).translate(x,y,z);
}
function cylinder(x,y,z,r,h){
  return new THREE.CylinderGeometry(r,r,h,24).translate(x,y,z);
}
function add(batch,geometry,colour){
  const mesh=geometry.index?geometry.toNonIndexed():geometry;
  if(colour!==undefined){
    const tint=new THREE.Color(colour),rgb=new Float32Array(mesh.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3){rgb[i]=tint.r;rgb[i+1]=tint.g;rgb[i+2]=tint.b;}
    mesh.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  }
  batch.push(mesh);
}

function xzPolygon(points){
  return new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
}
function corners(x,z,front,back=front,cx=0,cz=0){
  return xzPolygon([[-x+front,z],[x-front,z],[x,z-front],[x,-z+back],[x-back,-z],
    [-x+back,-z],[-x,-z+back],[-x,z-front]].map(([u,v])=>[cx+u,cz+v]));
}
function lidOutline(style){
  const x=halfWidth-.013,z=halfDepth-.013;
  if(style==='studio'||style==='hifi')return rounded(0,0,2*x,2*z,style==='hifi'?.225:.075);
  if(style==='data')return corners(x,z,.31,.225);
  if(style==='smoke')return corners(x,z,.125,.095);
  if(style==='ruled')return xzPolygon([[-x+.16,z],[x-.16,z],[x-.16,z-.09],[x-.065,z-.09],
    [x,z-.16],[x,-z+.037],[x-.037,-z],[-x+.037,-z],[-x,-z+.037],[-x,z-.16],[-x+.065,z-.09],[-x+.16,z-.09]]);
  return xzPolygon([[-x+.30,z],[x-.30,z],[x-.16,z-.065],[x-.16,z-.195],[x,z-.195],
    [x,-z+.105],[x-.105,-z],[-x+.105,-z],[-x,-z+.105],[-x,z-.195],[-x+.16,z-.195],[-x+.16,z-.065]]);
}
function openings(style,margin=0){
  if(style==='arc'||style==='ruled'){
    const arc=style==='arc',r=(arc?.259:.293)+margin;
    return [circle(-hubSpacing,windowZ,r),circle(hubSpacing,windowZ,r),
      rounded(0,windowZ,(arc?.54:.67)+2*margin,(arc?.32:.37)+2*margin,(arc?.02:.035)+margin)];
  }
  if(style==='data')return [corners(1.24+margin,.335+margin,.12,.12,.10,windowZ)];
  const [w,d,r]=style==='hifi'?[2.74,1.00,.31]:style==='smoke'?[2.95,1.43,.18]:[2.40,.82,.205];
  return [rounded(0,windowZ,w+2*margin,d+2*margin,r+margin)];
}
const moulds={
  studio:{ports:[.31,.27,.90],inlet:.012,back:.75},
  ruled: {ports:[.23,.33,.75],inlet:.034,back:.72},
  hifi:  {ports:[.33,.28,1.01],inlet:.065,back:.79},
  smoke: {ports:[.32,.28,.88],inlet:.026,back:.74},
  data:  {ports:[.24,.24,.72],inlet:.045,back:.78},
  arc:   {ports:[.25,.30,.80],inlet:.046,back:.72}
};
function edgeOpenings(style){
  const {ports}=moulds[style];
  return [-1.10,-.70,0,.70,1.10].map((x,i)=>{
    const span=ports[Math.min(i,4-i)];
    return [x-span/2,x+span/2];
  });
}
function perimeter(style){
  const pts=lidOutline(style).getPoints(6),path=new THREE.Shape();
  const {back,inlet}=moulds[style],front=-(halfDepth-.013);
  path.moveTo(pts[0].x,pts[0].y);
  for(let i=1;i<pts.length;i++){
    const p=pts[i-1],q=pts[i];
    if(Math.abs(p.y-front)<.0001&&Math.abs(q.y-front)<.0001&&q.x-p.x>2.5){
      for(const [a,b] of edgeOpenings(style)){
        path.lineTo(a-inlet,front);path.lineTo(a,front+inlet);path.lineTo(a,-back);
        path.lineTo(b,-back);path.lineTo(b,front+inlet);path.lineTo(b+inlet,front);
      }
    }
    // Real record-protect pockets in the rear edge, exposed when a tape is turned over.
    if(Math.abs(p.y+front)<.0001&&Math.abs(q.y+front)<.0001&&Math.abs(q.x-p.x)>2.4){
      const dir=Math.sign(q.x-p.x);
      for(const x of [-dir*1.18,dir*1.18]){
        path.lineTo(x-dir*.115,-front);path.lineTo(x-dir*.11,-front-.079);
        path.lineTo(x+dir*.11,-front-.079);path.lineTo(x+dir*.115,-front);
      }
    }
    if(style==='arc'&&Math.abs(p.x-q.x)<.0001&&Math.abs(q.x)>1.72&&Math.abs(p.y-q.y)>1.45){
      const dir=Math.sign(q.y-p.y),inset=q.x-.094*Math.sign(q.x);
      for(const at of (dir>0?[-.39,.53]:[.53,-.39])){
        path.lineTo(p.x,at-dir*.03);path.lineTo(inset,at-dir*.03);path.lineTo(inset,at+dir*.03);path.lineTo(p.x,at+dir*.03);
      }
    }
    path.lineTo(q.x,q.y);
  }
  path.closePath();
  // A hollow perimeter leaves the real ribbon and hub bores continuous through the cassette.
  path.holes.push(rounded(0,-.18,style==='smoke'?3.34:3.13,1.63,.11));
  return path;
}
function headShield(style){
  let shape;
  switch(style){
    case 'arc':shape=xzPolygon([[-.55,.66],[.55,.66],[.82,.86],[.90,1.06],[-.90,1.06],[-.82,.86]]);break;
    case 'ruled':shape=xzPolygon([[-1.13,.61],[1.13,.61],[1.13,.80],[1.39,.80],[1.39,1.07],[-1.39,1.07],[-1.39,.80],[-1.13,.80]]);break;
    case 'hifi':
      shape=new THREE.Shape();shape.moveTo(-1.48,-1.05);shape.quadraticCurveTo(-1.37,-.64,-.92,-.64);
      shape.quadraticCurveTo(0,-.48,.92,-.64);shape.quadraticCurveTo(1.37,-.64,1.48,-1.05);
      shape.lineTo(-1.48,-1.05);break;
    case 'data':shape=xzPolygon([[-1.40,.78],[-1.18,.66],[.66,.66],[.87,.81],[1.13,.81],[1.13,1.055],[-1.40,1.055]]);break;
    case 'smoke':shape=xzPolygon([[-1.00,.71],[1.00,.71],[1.27,1.06],[-1.27,1.06]]);break;
    default:shape=xzPolygon([[-1.16,.66],[1.16,.66],[1.32,1.075],[-1.32,1.075]]);
  }
  for(const [x,z,r] of registerHoles)if(style!=='arc'||Math.abs(x)<.9)shape.holes.push(circle(x,z,r));
  const height={studio:.026,ruled:.049,hifi:.050,smoke:.035,data:.047,arc:.052}[style];
  const part=extrude(shape,.345,height,.005,8),points=part.attributes.position;
  for(let i=0;i<points.count;i++){
    const y=points.getY(i),slope=Math.max(0,Math.min(1,(points.getZ(i)-.59)/.48));
    if(y>.345)points.setY(i,.345+(y-.345)*(.25+.75*slope));
  }
  part.computeVertexNormals();
  return part;
}
function shellGeometry(style){
  const body=[];
  for(const [base,h] of [[-.002,.114],[.127,.156]])add(body,extrude(perimeter(style),base,h,.004,5));
  const lower=lidOutline(style),lid=lidOutline(style);
  for(const [x,z,r] of registerHoles){lower.holes.push(circle(x,z,r));lid.holes.push(circle(x,z,r));}
  openSpindles(lower);lid.holes.push(...openings(style));
  add(body,extrude(lower,-.046,.054,.009,7));add(body,extrude(lid,.29,.045,.012,8));
  add(body,headShield(style));
  if(style==='ruled'||style==='arc'){
    const arc=style==='arc',collars=openings(style,arc?.077:.038),holes=openings(style);
    collars.forEach((outer,i)=>{
      outer.holes.push(holes[i]);
      add(body,extrude(outer,.345,arc?(i<2?.040:.025):(i<2?.017:.01),.006,14));
    });
  }
  if(style==='ruled'){
    for(const side of [-1,1])for(const [x,z,w,d,h] of [[1.55,-.04,.082,1.25,.038],[1.67,-.11,.074,1.40,.047]]){
      add(body,extrude(rounded(side*x,z,w,d,.021),.345,h,.008,5));
    }
  }else if(style==='arc'){
    for(const side of [-1,1]){
      for(const [a,b] of [[-.84,-.56],[-.48,.35],[.43,.70]]){
        add(body,extrude(rounded(side*1.63,(a+b)/2,.217,b-a,.021),.345,.038,.006,5));
      }
    }
  }else if(style==='data'){
    add(body,extrude(xzPolygon([[-1.665,-.81],[-1.52,-.89],[-1.49,-.75],[-1.49,.58],[-1.66,.74]]),.345,.047,.008,4));
    add(body,extrude(xzPolygon([[-1.08,-1.025],[.86,-1.025],[1.19,-.95],[-.93,-.95]]),.345,.051,.005,4));
  }else if(style==='hifi'){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      add(body,extrude(rounded(side*1.51,.62+i*.059,.30-i*.017,.028,.009),.345,.028,.005,3));
    }
  }
  return crownNormals(mergeGeometries(body),style==='data'?.014:.035);
}
const registerHoles=[[-1.035,.96,.054],[-.69,.92,.042],[.69,.92,.042],[1.035,.96,.054]];
function openSpindles(shape){for(const x of [-hubSpacing,hubSpacing])shape.holes.push(circle(x,windowZ,.161));}
function crownNormals(geometry,amount){
  const normals=geometry.attributes.normal,positions=geometry.attributes.position,normal=new THREE.Vector3();
  for(let i=0;i<normals.count;i++){
    if(normals.getY(i)<.94)continue;
    normal.set(normals.getX(i)+amount*(positions.getX(i)/halfWidth)**3,normals.getY(i),
      normals.getZ(i)+amount*(positions.getZ(i)/halfDepth)**3).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return geometry;
}
function transportGeometry(style){
  const transport=[],ports=edgeOpenings(style);
  for(const side of [-1,1]){
    if(style!=='arc')add(transport,block(side*(halfWidth-.012),.119,-.08,.013,.013,style==='data'?1.53:1.78),style==='smoke'?'#898e91':'#16191c');
    if(style==='hifi'){
      for(let j=0;j<5;j++)add(transport,block(side*(halfWidth-.002),.014+j*.016,0,.015,.008,1.90),'#454544');
  
    }else if(style==='smoke'){
      for(const z of [-.92,.92]){
        add(transport,annulus(side*1.59,z,.11,.065,.00,.29),'#72777a');
        add(transport,cylinder(side*1.59,.148,z,.041,.28),'#a6a49e');
      }
      add(transport,block(side*1.55,.075,-.29,.032,.109,.89),'#969da0');
      add(transport,block(side*1.46,.071,-.68,.19,.093,.026),'#899095');
      add(transport,annulus(side*1.42,.57,.082,.051,.04,.166),'#9d9ea0');
    }else{
      const count=style==='ruled'?26:style==='data'?4:8;
      for(let i=0;i<count;i++){
        const z=-.91+i*(style==='ruled'?.068:style==='data'?.10:.035);
        add(transport,block(side*(halfWidth-.002),.047,z,.012,style==='ruled'?.091:.061,style==='data'?.037:.012),
          style==='ruled'?'#44443e':'#272a2c');
      }
    }
  }

  for(const x of [-1.18,1.18]){
    add(transport,block(x,.14,-halfDepth+.094,.20,.165,.012),'#1b2022');
  }
  // A breakaway tab remains in one pocket; the companion pocket is open.
  add(transport,block(1.18,.143,-halfDepth+.033,.167,.119,.021),'#5d605d');
  // Ribbon sits behind the front lip. The gaps between the five molded bridges are open to air.
  for(const [a,b] of ports){
    add(transport,block((a+b)/2,.146,moulds[style].back-.015,b-a,.258,.024),'#111315');
  }
  add(transport,block(0,.139,.986,2.72,.123,.014),'#693b24');
  add(transport,block(0,.194,.991,2.72,.009,.008),'#95653e');
  add(transport,block(0,.088,.991,2.72,.008,.008),'#41291f');
  add(transport,block(0,.126,.929,.52,.102,.072),'#322e2b'); // Felt pressure pad.
  add(transport,block(0,.151,.901,.81,.043,.025),'#bb945f');
  for(const x of [-1.29,1.29]){
    add(transport,cylinder(x,.144,.882,.112,.207),'#d1c8aa');
    add(transport,cylinder(x,.144,.882,.117,.133),'#593324');
    add(transport,cylinder(x,.249,.882,.035,.024),'#aaa18b');
  }

  for(const [x,z,r] of registerHoles)add(transport,cylinder(x,.018,z,r*.91,.014),'#100f0f');
  return mergeGeometries(transport);
}
function spoolGeometry(fill){
  const tape=[];
  // Areas of the two tape packs add to a constant as ribbon transfers between reels.
  for(const [x,fraction] of [[-hubSpacing,fill],[hubSpacing,1-fill]]){
    const outer=Math.sqrt(.239**2+fraction*(.64**2-.239**2));
    add(tape,annulus(x,windowZ,outer+.015,.156,.105,.035),'#29282a');
    add(tape,annulus(x,windowZ,outer,.162,.14,.117),'#493323');
    for(let r=.249;r<outer-.004;r+=.021){
      const winding=new THREE.RingGeometry(r,r+.002,40).rotateX(-Math.PI/2).translate(x,.260,windowZ);
      add(tape,winding,r>.29?'#60452e':'#65503d');
    }
    add(tape,annulus(x,windowZ,outer+.009,outer-.007,.258,.012),'#332d2b');
    const left=x+Math.sign(x)*outer,right=Math.sign(x)*1.30,dz=.962,dx=right-left;
    const band=block(0,0,0,.018,.112,Math.hypot(dx,dz)).rotateY(Math.atan2(dx,dz));
    add(tape,band.translate((right+left)/2,.148,windowZ+dz/2),'#523925');
  }
  return mergeGeometries(tape);
}
function commonFittings(){
  const hubs=[];
  for(const x of [-hubSpacing,hubSpacing]){
    const hub=circle(x,windowZ,.220),bore=new THREE.Path();
    // Alternating shallow/deep arcs make the six internal drive teeth part of the bore wall.
    for(let i=0;i<6;i++){
      const a=i*fullTurn/6;
      for(const [offset,r] of [[0,.150],[.28,.150],[.34,.122],[.55,.122],[.61,.150],[.84,.150]]){
        const p=a+offset,px=x+r*Math.cos(p),py=-windowZ+r*Math.sin(p);
        if(!i&&!offset)bore.moveTo(px,py);else bore.lineTo(px,py);
      }
    }
    bore.closePath();hub.holes.push(bore);
    for(let i=0;i<3;i++){
      const a=i*fullTurn/3+.36;
      hub.holes.push(circle(x+.183*Math.cos(a),windowZ+.183*Math.sin(a),.020));
    }
    add(hubs,extrude(hub,.219,.094,.0025),'#eeeee9');
    add(hubs,annulus(x,windowZ,.243,.222,.267,.019),'#aba9a1');
    add(hubs,annulus(x,windowZ,.222,.207,.311,.006),'#ffffff');
  }

  const well=rounded(0,windowZ,2.46,.88,.195);openSpindles(well);
  return {hubs:mergeGeometries(hubs),well:extrude(well,.039,.024)};
}
function fasteners(style){
  const mechanism=[],bright=[];
  const cutFront=style==='arc'||style==='data';
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=side*(cutFront&&end>0?1.49:1.59),z=end*(cutFront&&end>0?.87:.92);
    add(mechanism,cylinder(x,.346,z,.085,.007),'#15171a');
    add(bright,annulus(x,z,.071,.055,.349,.009),'#7f8079');
    add(bright,cylinder(x,.355,z,.054,.010),'#a8a69d');
    const slot=new THREE.BoxGeometry(.065,.0025,.014);
    for(const angle of [.38,Math.PI/2+.38]){
      add(mechanism,slot.clone().rotateY(angle+x*.12-z*.18).translate(x,.361,z),'#272a29');
    }
  }
  return {seats:mergeGeometries(mechanism),heads:mergeGeometries(bright)};
}

function glazing(style){
  const glass=[],trim=[],panes=openings(style,-.010);
  panes.forEach((pane,i)=>{
    if(panes.length===1){for(const x of [-hubSpacing,hubSpacing])pane.holes.push(circle(x,windowZ,.234));}
    else if(i<2)pane.holes.push(circle(i===0?-hubSpacing:hubSpacing,windowZ,.232));
    add(glass,new THREE.ShapeGeometry(pane,18).rotateX(-Math.PI/2).translate(0,.330,0));
  });
  const lips=openings(style,-.014),cuts=openings(style,-.026);
  lips.forEach((lip,i)=>{
    lip.holes.push(cuts[i]);
    add(trim,extrude(lip,.335,.005,.003,10),style==='smoke'?'#94999a':'#474a4b');
  });
  const length=style==='arc'?.38:.52,tickZ=style==='arc'||style==='ruled'?windowZ+.042:.095;
  add(trim,block(0,.324,tickZ,length,.0015,.009),'#747a75');
  for(let i=-3;i<=3;i++){
    const tick=i%3===0?.057:.029;
    add(trim,block(i*length/6.5,.324,tickZ+tick/2,.011,.0015,tick),'#92948b');
  }
  return {lens:crownNormals(mergeGeometries(glass),.055),rim:mergeGeometries(trim)};
}

const grainData=new Uint8Array(128*128*4);
let seed=24701;
for(let i=0;i<grainData.length;i+=4){
  seed=(seed*48271)%2147483647;
  const pore=seed/2147483647;
  grainData[i]=Math.floor(54+158*pore); // Bump and roughness sample different channels.
  grainData[i+1]=Math.floor(182+70*(1-pore));
  grainData[i+2]=grainData[i+3]=255;
}
const grain=new THREE.DataTexture(grainData,128,128,THREE.RGBAFormat);
grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(1.25,1.25);
grain.magFilter=THREE.LinearFilter;grain.minFilter=THREE.LinearMipmapLinearFilter;
grain.anisotropy=4;grain.generateMipmaps=true;grain.needsUpdate=true;
function caseMaterial(style,color){
  if(style==='smoke')return new THREE.MeshPhysicalMaterial({color,metalness:.035,roughness:.23,
    clearcoat:.88,clearcoatRoughness:.15,specularIntensity:1,ior:1.53,transparent:true,
    opacity:.36,depthWrite:false});
  const satin=style==='data'?.43:style==='hifi'?.50:.61;
  return new THREE.MeshPhysicalMaterial({color,metalness:.025,roughness:satin,roughnessMap:grain,
    bumpMap:grain,bumpScale:style==='data'?.0026:.006,clearcoat:style==='hifi'?.36:.18,clearcoatRoughness:.38});
}
const mechanics=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.50,metalness:.12});
const tapeMaterial=new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.12,roughness:.39,
  clearcoat:.30,clearcoatRoughness:.31});
const nickel=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.78});
const acrylic=new THREE.MeshPhysicalMaterial({color:0x93a2aa,metalness:.12,roughness:.15,clearcoat:.95,
  clearcoatRoughness:.09,ior:1.52,transparent:true,opacity:.18,depthWrite:false});
const liner=new THREE.MeshStandardMaterial({color:0x141719,roughness:.67});
// Each catalogue entry only owns transforms and paper. Tooling is reused across production families.
const shells=new Map(),stocks=new Map(),ribbons=new Map();
let fittings;

export function createCassetteShell(project,index){
  fittings??=commonFittings();
  const edition=cassetteEdition(index),{style}=edition,smoke=style==='smoke';
  if(!shells.has(style))shells.set(style,shellGeometry(style));
  if(!ribbons.has(edition.winding))ribbons.set(edition.winding,spoolGeometry(edition.winding));
  if(!stocks.has(style))stocks.set(style,{
    side:transportGeometry(style),window:glazing(style),screws:fasteners(style),case:caseMaterial(style,edition.body),
    active:caseMaterial(style,smoke?'#1643d8':'#103bc6'),
    hub:new THREE.MeshStandardMaterial({color:edition.hub,vertexColors:true,roughness:.32,metalness:.06})
  });
  const stock=stocks.get(style);
  const group=new THREE.Group(),face=new THREE.Group();
  // The tool shapes describe the currently upward half. Turning the cassette about its
  // long edge keeps both spindles on their axes and presents the opposite transport edge.
  if(edition.side==='B')group.scale.z=-1;
  function mount(parent,geometry,material){
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;
    parent.add(mesh);return mesh;
  }
  const body=mount(group,shells.get(style),stock.case);
  body.castShadow=!smoke; // The opaque tape/rollers provide shadows inside the clear shell.
  mount(group,stock.side,mechanics);group.add(face);
  const inside=smoke?group:face;
  mount(inside,ribbons.get(edition.winding),tapeMaterial);
  mount(inside,fittings.hubs,stock.hub);
  if(!smoke)mount(face,fittings.well,liner);
  // Only the service (A) shell has exposed screw heads. B shows the molded bosses.
  mount(face,stock.screws.seats,mechanics);
  if(edition.side==='A')mount(face,stock.screws.heads,nickel);
  mount(face,stock.window.rim,mechanics);
  const window=mount(face,stock.window.lens,acrylic);window.castShadow=false;
  face.add(createCassetteFace(project,index));
  return {group,setSelected(value){body.material=value?stock.active:stock.case;},setFaceVisible(value){face.visible=value;}};
}
