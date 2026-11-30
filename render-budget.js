// Bound backing buffers on high-DPI and ultrawide screens; CSS dimensions stay intact.
export function renderRatio(width,height,dpr=1,maxPixels=2400000){
  return Math.min(dpr,1.5,Math.sqrt(maxPixels/Math.max(1,width*height)));
}
