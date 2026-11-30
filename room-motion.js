const clamp=value=>Math.max(0,Math.min(1,value));
export const ROOM_DISTANCE=1.7;
export const ROOM_NEAR_DISTANCE=1.01;
export const ROOM_CAMERA_Y=-28;
// At this point in the pullback the front of the desk is 56% down the viewport.
export const ROOM_TERMINALS_ON_AT=.80;
export const FOREGROUND_DESK={y:-388,z:-150,widthExtra:180,height:20,depth:480};

export function roomVerticalOffset(view,height){
  // Distance 1 is the static reduced-motion layout, where the room canvas is hidden.
  return view.distance===1?0:ROOM_CAMERA_Y*height/(720*view.distance);
}

export function roomBackdropTransform(view){
  return `translate3d(0,${-view.travel}px,0) scale(${ROOM_DISTANCE/view.distance})`;
}

export function characterSurface(view,height){
  const scale=1/view.distance;
  const bottom=12+(height-38)*(1+scale)/2+7*(1-scale)+roomVerticalOffset(view,height)-view.travel;
  return bottom>0?'screen':null;
}

export function roomView(scroll,height,reduced=false){
  const progress=reduced?0:clamp(scroll/(height*.35));
  const reveal=progress*progress*(3-2*progress);
  // The room reveal shares native vertical travel instead of reserving an empty scroll segment.
  return {length:0,progress,distance:reduced?1:ROOM_NEAR_DISTANCE+reveal*(ROOM_DISTANCE-ROOM_NEAR_DISTANCE),travel:Math.max(0,scroll)};
}
