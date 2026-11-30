// The stack supports the centre of the wrapper. Both skins slope towards
// the same pinched perimeter, with a flat heat weld below the cards.
const rim=[
  [.012,0],[.5,0],[.987,0],[.967,.16],[.977,.51],[.965,.80],
  [.996,.938],[.5,.94],[.006,.937],[.034,.80],[.026,.46],[.034,.15]
];
const crown=[
  [.137,.109],[.5,.076],[.861,.093],[.902,.201],[.919,.50],[.894,.758],
  [.85,.843],[.5,.881],[.145,.853],[.101,.751],[.088,.475],[.105,.204]
];
const flangeDepth=-8.5;
function wrapperFaces(){
  const outside=rim.map(([x,y])=>[x,y,flangeDepth]),inside=crown.map(([x,y])=>[x,y,0]);
  const faces=[inside];
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length;
    faces.push([outside[i],outside[j],inside[j]],[outside[i],inside[j],inside[i]]);
  }
  const hem=[outside[8],outside[7],outside[6]];
  for(let tooth=48;tooth>=0;tooth--)hem.push([.006+.99*tooth/48,tooth%2?.998:.991,flangeDepth]);
  faces.push(hem);return faces;
}

// Each facet maps the same print coordinates onto a plane z=ax+by+c.
// The transform is measured in local CSS pixels, so native perspective and
// the existing tear timeline move the actual folded edges with the lettering.
export function fitFoilPlane(points,w,h){
  const [p,q,r]=points;
  if(points.every(v=>v[2]===p[2]))return [0,0,p[2]];
  const ux=(q[0]-p[0])*w,uy=(q[1]-p[1])*h,uz=q[2]-p[2];
  const vx=(r[0]-p[0])*w,vy=(r[1]-p[1])*h,vz=r[2]-p[2],det=ux*vy-uy*vx;
  const a=(uz*vy-uy*vz)/det,b=(ux*vz-uz*vx)/det;
  return [a,b,p[2]-a*p[0]*w-b*p[1]*h];
}

export function mountPackFoil(button){
  const face=button.querySelector('.pack-body'),back=button.querySelector('.pack-back'),doc=button.ownerDocument;
  const facets=wrapperFaces(),surfaces=[];
  for(const owner of [face,back]){
    const skin=doc.createElement('i');skin.className='pack-foil-surface';owner.prepend(skin);
    const parts=facets.map(vertices=>{
      const points=owner===back?vertices.map(([x,y,z])=>[1-x,y,z]):vertices;
      const tile=doc.createElement('i');tile.className='pack-foil-facet';
      tile.style.clipPath='polygon('+points.map(([x,y])=>100*x+'% '+100*y+'%').join(',')+')';
      skin.append(tile);return {tile,points};
    });
    surfaces.push({owner,parts,width:0,height:0});
  }
  function fit(){
    for(const surface of surfaces){
      const w=surface.owner.offsetWidth,h=surface.owner.offsetHeight;
      if(!w||!h||w===surface.width&&h===surface.height)continue;
      surface.width=w;surface.height=h;
      for(const {tile,points} of surface.parts){
        const [a,b,c]=fitFoilPlane(points,w,h);
        tile.style.transform='matrix3d(1,0,'+a+',0,0,1,'+b+',0,0,0,1,0,0,0,'+c+',1)';
      }
    }
  }
  fit();button.dataset.foilMesh='';
  const observer=new ResizeObserver(fit);
  for(const {owner} of surfaces)observer.observe(owner);
}
