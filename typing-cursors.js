const clamp=value=>Math.max(0,Math.min(1,value));
export const cursorArrival=1.08;
export const rowTypingStart=row=>.82+(row*7%5)*.05+(row*17%11)*.006;

export function typingCursor(row,time,target,width,height,seed=0) {
  const delay=(row*17%11)*.006,end=rowTypingStart(row);
  if(time<delay)return null;
  if(time>=end)return target;
  const key=row+seed*13,fraction=((key*47+31)%101)/100;
  const starts=[[-18,height*fraction],[width+18,height*fraction],[width*fraction,-18],[width*fraction,height+18]];
  const [sx,sy]=starts[(key*7)%4],p=clamp((time-delay)/(end-delay)),t=p*p*(3-2*p);
  return {x:sx+(target.x-sx)*t,y:sy+(target.y-sy)*t};
}

export function createTypingCursors(canvas) {
  const ctx=canvas.getContext('2d'),groups=new Map();let request=0;
  if(!ctx)return {set(){}};
  function draw(){
    request=0;
    const width=canvas.clientWidth,height=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    ctx.clearRect(0,0,width,height);let flying=0,following=0;
    for(const flights of groups.values())for(const flight of flights){
      const landed=flight.time>=rowTypingStart(flight.row);
      for(let tail=landed?0:3;tail>=0;tail--){
        const point=typingCursor(flight.row,flight.time-tail*.013,flight.target,width,height,flight.seed);
        if(!point)continue;
        ctx.globalAlpha=tail?.16:1;ctx.fillStyle=['#b9fc9d','#90e7e2','#e8aecf'][flight.row%3];
        if(flight.corners){
          ctx.beginPath();
          const dx=point.x-flight.target.x,dy=point.y-flight.target.y;
          flight.corners.forEach((corner,index)=>{
            const x=corner.x+dx,y=corner.y+dy;
            if(index)ctx.lineTo(x,y);else ctx.moveTo(x,y);
          });
          ctx.closePath();ctx.fill();
        }else ctx.fillRect(point.x,point.y,tail?2:4,flight.height||9);
        if(!tail){if(landed)following++;else flying++;}
      }
    }
    ctx.globalAlpha=1;canvas.dataset.flying=String(flying);canvas.dataset.following=String(following);
  }
  return {set(key,flights){if(!flights.length&&!groups.has(key))return;if(flights.length)groups.set(key,flights);else groups.delete(key);if(!request)request=requestAnimationFrame(draw);}};
}
