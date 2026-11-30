import {screenLensPoint} from './screen-lens.js';

export function characterTargetBounds(box,width,height,reduced=false){
  if(!box)return null;
  let left=width,top=height,right=0,bottom=0;
  // The native hit target lives outside the SVG filter, at the visible ink's location.
  for(let i=0;i<=16;i++)for(const [x,y]of [
    [box.x+box.width*i/16,box.y],[box.x+box.width*i/16,box.y+box.height],
    [box.x,box.y+box.height*i/16],[box.x+box.width,box.y+box.height*i/16]
  ]){
    const point=reduced?{x,y}:screenLensPoint(x,y,width,height);
    left=Math.min(left,point.x);right=Math.max(right,point.x);top=Math.min(top,point.y);bottom=Math.max(bottom,point.y);
  }
  left=Math.max(0,left-6);top=Math.max(0,top-6);right=Math.min(width,right+6);bottom=Math.min(height,bottom+6);
  return right<=left||bottom<=top?null:{x:left,y:top,width:right-left,height:bottom-top,busy:box.busy};
}
