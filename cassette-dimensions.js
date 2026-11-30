// Both renderers use the shell outline and the flat portion of the +X spine for artwork and picking.
export const cassetteSize={width:3.55,depth:2.22,top:.35,bottom:-.055,corner:.075};
const x=cassetteSize.width/2,z=cassetteSize.depth/2;
function corners(back,front){
  return [[-x,-z+back],[-x+back,-z],[x-back,-z],[x,-z+back],[x,z-front],[x-front,z],[-x+front,z],[-x,z-front]];
}
function shoulders(back,leftFront){
  const front=leftFront.map(([u,v])=>[-x+u,z-v]);
  return [...corners(back,0).slice(0,4),...front.map(([u,v])=>[-u,v]),...front.reverse()];
}
function radiused(r){
  const points=[];
  for(const [cx,cz,start] of [[-x+r,-z+r,Math.PI],[x-r,-z+r,1.5*Math.PI],[x-r,z-r,0],[-x+r,z-r,.5*Math.PI]]){
    for(let i=0;i<=4;i++){
      const a=start+Math.PI*i/8;points.push([cx+r*Math.cos(a),cz+r*Math.sin(a)]);
    }
  }
  return points;
}
function mold(outline,rear,front,cheek,isStepped=false){
  const backZ=-z+rear,frontZ=z-front;
  return {outline,isStepped,cheek,spineWidth:frontZ-backZ,spineZ:(frontZ+backZ)/2};
}
export const cassetteMolds={
  studio:mold(radiused(.075),.1,.1,[-1.49,.39]),
  ruled:mold(shoulders(.037,[[0,.16],[.065,.09],[.16,.09],[.16,0]]),.10,.20,[-1.415,.32],true),
  hifi:mold(radiused(.225),.25,.25,[-1.407,.25]),
  smoke:mold(corners(.095,.125),.135,.135,[-1.455,.34]),
  data:mold(corners(.225,.31),.25,.34,[-1.352,.19]),
  arc:mold(shoulders(.105,[[0,.195],[.16,.195],[.16,.065],[.30,0]]),.14,.27,[-1.36,.205],true)
};
const turnedMolds=Object.fromEntries(Object.entries(cassetteMolds).map(([style,mold])=>[style,{
  ...mold,spineZ:-mold.spineZ,cheek:[.72,.47],
  outline:mold.outline.map(([x,z])=>[x,-z]).reverse()
}]));
export function placedCassetteMold(edition){
  return (edition.side==='B'?turnedMolds:cassetteMolds)[edition.style];
}
// The lower rim and visible sidewalls extend the pick area below the projected lid.
export function shellHitAreas(top,bottom,isStepped){
  let winding=0;
  for(let i=0;i<top.length;i++){
    const [x,y]=top[i],[u,v]=top[(i+1)%top.length];winding+=x*v-u*y;
  }
  const front=top.map((a,i)=>{
    const b=top[(i+1)%top.length],c=bottom[i];
    return ((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*winding<0;
  });
  if(!isStepped){
    // A convex cassette has one silhouette. Avoid sending its concealed edges to CSS hit testing.
    const outline=[];
    top.forEach((point,i)=>{
      const previous=front[(i+top.length-1)%top.length];
      outline.push(previous?bottom[i]:point);
      if(previous!==front[i])outline.push(front[i]?bottom[i]:point);
    });
    return [outline];
  }
  const faces=[top,bottom];
  front.forEach((visible,i)=>{
    const j=(i+1)%top.length;
    if(visible)faces.push([top[j],top[i],bottom[i],bottom[j]]);
  });
  return faces;
}
