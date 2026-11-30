const em=160;
const samples=3;

// Cut perpendicular to the direction of flight, just inside the first ink.
// Keep one continuous bearing face. In particular, the three feet of the M
// are separate strokes; the central foot is the one that receives its ribbon.
export function glyphContact(pixels,width,height,x,y){
  const horizontal=x!==0,forward=x+y<0;
  const along=horizontal?width:height,across=horizontal?height:width;
  const ink=(a,b)=>pixels[4*(horizontal?b*width+a:a*width+b)+3]>=128;
  function runsAt(a){
    const runs=[];let start=-1;
    for(let b=0;b<=across;b++){
      if(b<across&&ink(a,b)){if(start<0)start=b;}
      else if(start>=0){runs.push([start,b]);start=-1;}
    }
    return runs;
  }
  for(let step=0;step<along;step++){
    const edge=forward?step:along-1-step,first=runsAt(edge);
    if(!first.length)continue;
    // On round G/S flanks a shallow chord gives a printable joint. One pixel inside
    // also avoids a partially hinted first row breaking the flat bar of E.
    const depth=samples;
    const at=Math.max(0,Math.min(along-1,edge+(forward?depth:-depth)));
    const runs=runsAt(at);
    if(!runs.length)return;
    const [lo,hi]=runs.reduce((best,run)=>run[1]-run[0]>best[1]-best[0]?run:best);
    const seam=at+(forward?1:-1)*samples;
    return horizontal?[[seam,lo],[seam,hi]]:[[lo,seam],[hi,seam]];
  }
}

export function printTrails(word,heading,slots){
  const doc=heading.ownerDocument,canvas=doc.createElement('canvas');
  canvas.width=em*2*samples;canvas.height=em*1.4*samples;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  const style=doc.defaultView.getComputedStyle(word),pen=4,baseline=em;
  ctx.font=style.fontWeight+' '+em*samples+'px '+style.fontFamily;
  for(const part of slots){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillText(part.letter,pen*samples,baseline*samples);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const face=glyphContact(pixels,canvas.width,canvas.height,part.x,part.y);
    if(!face)continue;
    const points=face.map(([px,py])=>[px/samples-pen,py/samples-baseline]);
    part.trail={points,rootX:(points[0][0]+points[1][0])/2,rootY:(points[0][1]+points[1][1])/2};
  }
}

const coord=p=>p.x.toFixed(2)+' '+p.y.toFixed(2);

// The root is the chord of the specific stroke that touches the ribbon. For vertical flights,
// each edge of the ribbon keeps its lateral position on the narrowing sheet.
export function trailPath(part,project,width,height,widthAtY){
  const {points,rootX,rootY}=part.trail;
  const contact=points.map(([x,y])=>project(x,y)),root=project(rootX,rootY);
  if(part.x)return 'M'+(part.x<0?0:width)+' '+root.y.toFixed(2)+' L'+contact.map(coord).join(' L')+' Z';
  const endY=part.y<0?0:height+Math.min(0,root.y);
  const mid=width/2,rootScale=widthAtY(root.y),fraction=(root.x-mid)/rootScale;
  function side(face,reverse){
    const edge=[],faceFraction=(face.x-mid)/widthAtY(face.y);
    for(let i=1;i<=16;i++){
      const t=i/16,y=face.y+(endY-face.y)*t,scale=widthAtY(y);
      const x=mid+scale*(fraction+(faceFraction-fraction)*(1-t));
      edge.push({x,y});
    }
    return reverse?edge.reverse():edge;
  }
  return 'M'+[...side(contact[0],true),...contact,...side(contact.at(-1),false)].map(coord).join(' L')+' Z';
}
