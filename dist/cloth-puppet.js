const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export class ClipPuppet{
  constructor(clips){this.clips=clips;this.speed=1;this.gravity=1500;this.reset(0,0,1);}
  reset(x,y,scale=this.scale){
    this.scale=scale;this.root={x,y,vx:0,vy:0};this.target={x,y};this.previous={x,y};
    this.mode='rest';this.time=0;this.releaseTime=0;this.releaseFrame=0;this.angle=0;this.angularVelocity=0;
  }
  frame(){return this.mode==='rest'?0:Math.floor((this.time*this.clips.fps+1e-7)%this.clips.held.frames);}
  grab(x=this.root.x,y=this.root.y){
    if(this.mode==='gone')return;
    this.mode='held';this.time=0;this.root={x,y,vx:0,vy:0};this.target={x,y};this.previous={x,y};
  }
  move(x,y){
    if(this.mode!=='held'||!Number.isFinite(x)||!Number.isFinite(y))return;
    // The cloth tip is the pointer hotspot; only the hanging body has inertia.
    this.root.x=x;this.root.y=y;this.target={x,y};
  }
  release(){
    if(this.mode!=='held')return;
    this.releaseFrame=this.frame();this.releaseTime=0;this.mode='falling';
    this.root.vx=clamp(this.root.vx,-500,500);this.root.vy=clamp(this.root.vy,-120,650);
  }
  advance(seconds){
    const dt=clamp(seconds,0,.05);if(!dt)return;
    if(this.mode==='held'){
      this.time=(this.time+dt*this.speed)%this.clips.held.duration;
      const vx=clamp((this.root.x-this.previous.x)/dt,-1800,1800),vy=clamp((this.root.y-this.previous.y)/dt,-1800,1800);
      const blend=1-Math.exp(-22*dt);
      this.root.vx+=(vx-this.root.vx)*blend;this.root.vy+=(vy-this.root.vy)*blend;
      this.previous={x:this.root.x,y:this.root.y};
      const target=clamp(this.root.vx*.0005,-.42,.42);
      this.angularVelocity+=((target-this.angle)*65-this.angularVelocity*7)*dt;
      this.angle=clamp(this.angle+this.angularVelocity*dt,-.48,.48);
    }else if(this.mode==='falling'){
      this.releaseTime+=dt;this.root.y+=this.root.vy*dt+this.gravity*dt*dt/2;this.root.vy+=this.gravity*dt;
      this.root.x+=this.root.vx*dt;this.root.vx*=Math.exp(-.4*dt);
      this.angle+=this.angularVelocity*dt;this.angularVelocity*=Math.exp(-3*dt);
    }
  }
  toWorld(x,y){
    const dx=(x-this.clips.anchor.x)*this.scale,dy=(y-this.clips.anchor.y)*this.scale,c=Math.cos(this.angle),s=Math.sin(this.angle);
    return {x:this.root.x+dx*c-dy*s,y:this.root.y+dx*s+dy*c};
  }
  toLocal(x,y){
    const dx=x-this.root.x,dy=y-this.root.y,c=Math.cos(this.angle),s=Math.sin(this.angle);
    return {x:(dx*c+dy*s)/this.scale+this.clips.anchor.x,y:(-dx*s+dy*c)/this.scale+this.clips.anchor.y};
  }
  bounds(){
    const b=this.clips[this.mode==='falling'?'release':'held'].bounds;
    const points=[[b.left,b.top],[b.right,b.top],[b.left,b.bottom],[b.right,b.bottom]].map(([x,y])=>this.toWorld(x,y));
    return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
  }
  draws(){
    if(this.mode==='gone')return [];
    if(this.mode!=='falling')return [{clip:'held',frame:this.frame(),opacity:1}];
    const blend=Math.min(1,this.releaseTime/.12),frame=Math.min(this.clips.release.frames-1,Math.floor(this.releaseTime*this.clips.fps));
    return [...(blend<1?[{clip:'held',frame:this.releaseFrame,opacity:1-blend}]:[]),{clip:'release',frame,opacity:blend}];
  }
}
