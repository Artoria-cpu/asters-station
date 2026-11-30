// About page 2 backdrop: a crosswalk seen from above, like a grainy surveillance frame. Figures walk across the
// stripes; a few are tracked by red PERSON boxes. Drawn on a canvas at reduced resolution, ~24 fps, paused when
// the page is off screen. Everything is generated; no photograph is used. The theme sets the palette (default:
// page 2's cream and cobalt, the thermal look turned inside out).
import {isChinese} from './site-language.js';

export const LIGHT={ground:'#f3ead6',stripe:'rgba(167,174,240,A)',stripeAlpha:[.26,.36],lane:'rgba(30,32,205,.22)',
  glow:'rgba(127,140,242,.55)',core:'#8f9af4',grain:'rgba(19,20,122,.16)',grainOp:'multiply',vignette:'rgba(243,234,214,0)',
  box:'#ff3b30',boxGlow:'rgba(255,40,30,.55)',band:[.14,.86]};

export function seededRand(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

// One walker, drawn upright on its own small canvas: head, shoulders, coat, legs (two strides), soft glow.
function walkerSprite(h,stride,rand,theme){
  const w=Math.ceil(h*.62),pad=Math.ceil(h*.16),c=document.createElement('canvas');
  c.width=w+pad*2;c.height=h+pad*2;const g=c.getContext('2d');
  const body=new Path2D(),cx=c.width/2,top=pad,head=h*.075,coat=.18+rand()*.08;
  body.arc(cx,top+head*1.15,head,0,Math.PI*2);
  const sh=h*(coat+.07),hip=h*(.15+rand()*.05),y1=top+head*2.3,y2=top+h*.6;
  body.moveTo(cx-sh,y1+h*.05);body.quadraticCurveTo(cx-sh,y1,cx,y1);body.quadraticCurveTo(cx+sh,y1,cx+sh,y1+h*.05);
  body.lineTo(cx+hip*1.15,y2);body.lineTo(cx-hip*1.15,y2);body.closePath();
  const leg=(dx,lift)=>{body.rect(cx+dx-h*.045,y2-2,h*.09,h*.38-lift);};
  leg(-h*.07+stride*h*.05,stride>0?h*.04:0);leg(h*.07-stride*h*.05,stride<0?h*.04:0);
  if(rand()<.5)body.rect(cx+sh*.8,y1+h*.06,h*.07,h*.3); // a bag or an arm swinging out
  g.filter=`blur(${(h*.05).toFixed(1)}px)`;g.fillStyle=theme.glow;g.fill(body);
  g.filter=`blur(${(h*.012).toFixed(1)}px)`;g.fillStyle=theme.core;g.fill(body);g.fill(body);
  // Burn the edges with grain so it reads as a noisy capture.
  g.filter='none';g.globalCompositeOperation='destination-out';
  for(let i=0;i<h*h*.035;i++){g.globalAlpha=.25+Math.random()*.5;g.fillRect(Math.random()*c.width,Math.random()*c.height,1.2,1.2);}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  return {c,w,h,pad};
}

export function initCrowd(canvas,theme=LIGHT){
  const ctx=canvas.getContext('2d');
  const rand=seededRand(23);
  let W=0,H=0,ground=null,grains=[],walkers=[],sprites=[],raf=0,running=false,last=0,acc=0,frame=0;
  const ANG=-32*Math.PI/180;                  // the stripes run up to the right
  const dir={x:Math.cos(ANG+Math.PI/2),y:Math.sin(ANG+Math.PI/2)}; // people cross them

  function resize(){
    const scale=.8;
    const width=Math.max(320,Math.round(canvas.offsetWidth*scale)),height=Math.max(200,Math.round(canvas.offsetHeight*scale));
    if(width===W&&height===H)return;
    W=width;H=height;
    canvas.width=W;canvas.height=H;
    // Ground: black, a wide crosswalk of pale stripes, a couple of lane lines, vignette.
    ground=document.createElement('canvas');ground.width=W;ground.height=H;const g=ground.getContext('2d');
    g.fillStyle=theme.ground;g.fillRect(0,0,W,H);
    g.save();g.translate(W*.52,H*.5);g.rotate(ANG);
    const band=Math.max(14,H*.052),span=Math.hypot(W,H);
    for(let i=-14;i<=14;i++){
      const y=i*band*2,[a0,a1]=theme.stripeAlpha;g.fillStyle=theme.stripe.replace('A',(a0+rand()*(a1-a0)).toFixed(2));g.fillRect(-span*.32,y,span*.64,band);
    }
    g.fillStyle=theme.lane;g.fillRect(-span,-span*.36,span*2,2);g.fillRect(-span,-span*.36+band*.8,span*2,1.2);
    g.restore();
    const v=g.createRadialGradient(W*.5,H*.5,H*.2,W*.5,H*.5,W*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,theme.vignette);g.fillStyle=v;g.fillRect(0,0,W,H);
    // Grain frames, cycled so the noise crawls.
    grains=[0,1,2].map(()=>{const n=document.createElement('canvas');n.width=W;n.height=H;const x=n.getContext('2d');
      x.fillStyle=theme.grain;for(let i=0;i<W*H*.05;i++)x.fillRect(Math.random()*W,Math.random()*H,1,1);return n;});
    // Walkers: two strides per size, a crowd spread across the crossing, some tracked.
    const sizes=[H*.105,H*.125,H*.145];
    sprites=sizes.map(h=>[walkerSprite(h,1,rand,theme),walkerSprite(h,-1,rand,theme)]);
    walkers=Array.from({length:26},(_,i)=>{
      const s=i%3,back=rand()<.4;
      return {x:rand()*W,y:H*(theme.band[0]+.04+rand()*(theme.band[1]-theme.band[0]-.08)),s,phase:rand()*2,speed:(9+rand()*10)*(back?-1:1),tracked:i<6?i:-1,label:`${String(i+1).padStart(2,'0')}XX`,jit:{x:0,y:0,w:0,h:0}};
    });
    draw();
  }

  function step(dt){
    for(const p of walkers){
      p.x+=dir.x*p.speed*dt;p.y+=dir.y*p.speed*dt;p.phase+=dt*Math.abs(p.speed)*.09;
      const m=60,top=H*theme.band[0],bot=H*theme.band[1];if(p.x<-m)p.x+=W+m*2;if(p.x>W+m)p.x-=W+m*2;if(p.y<top)p.y+=bot-top;if(p.y>bot)p.y-=bot-top;
    }
  }
  function draw(){
    ctx.globalCompositeOperation='source-over';ctx.drawImage(ground,0,0);
    const order=[...walkers].sort((a,b)=>a.y-b.y);
    for(const p of order){
      const sp=sprites[p.s][Math.floor(p.phase)%2];
      ctx.drawImage(sp.c,p.x-sp.c.width/2,p.y-sp.c.height/2);
    }
    ctx.globalCompositeOperation=theme.grainOp;ctx.drawImage(grains[frame%3],0,0);ctx.globalCompositeOperation='source-over';
    // Red PERSON boxes: they track loosely and now and then re-acquire.
    ctx.lineWidth=1.6;ctx.font=`700 ${Math.max(9,Math.round(H*.014))}px "Courier New",monospace`;
    for(const p of walkers){
      if(p.tracked<0)continue;
      const sp=sprites[p.s][0];
      if(frame%30===p.tracked*6)p.jit={x:(Math.random()-.5)*6,y:(Math.random()-.5)*6,w:(Math.random()-.3)*10,h:(Math.random()-.3)*10};
      const w=sp.w*1.15+p.jit.w,h=sp.h*1.08+p.jit.h,x=p.x-w/2+p.jit.x,y=p.y-sp.h/2-h*.04+p.jit.y;
      ctx.shadowColor=theme.boxGlow;ctx.shadowBlur=8;ctx.strokeStyle=theme.box;ctx.strokeRect(x,y,w,h);
      ctx.shadowBlur=3;ctx.fillStyle=theme.box;ctx.fillText((isChinese(canvas.ownerDocument)?'人物 ':'PERSON ')+p.label,x,y-4);ctx.shadowBlur=0;
    }
  }
  function tick(now){
    if(!running)return;raf=requestAnimationFrame(tick);
    const dt=Math.min(.1,(now-(last||now))/1000);last=now;acc+=dt;
    if(acc<1/24)return;step(acc);acc=0;frame++;draw();
  }
  resize();
  canvas.closest('#about')?.addEventListener('about-copychange',()=>{if(!running)draw();});
  return {
    resume(){if(running)return;running=true;last=0;raf=requestAnimationFrame(tick);},
    pause(){running=false;cancelAnimationFrame(raf);},
    resize
  };
}
