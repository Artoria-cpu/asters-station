import {gsap} from './vendor/gsap/index.js';
import {tr,onLanguageChange} from './site-language.js';
import {localizedProject} from './project-language.js';
import {gameLabels} from './games-language.js';
import {cassetteTypeReady} from './tower-cassette-label.js?v=112';
import {drawTower,frame,loadTowerMiniatures} from './game-tower-model.js?v=123';

export function createGameTower(root,clips,reduced,openProject,titleInk){
  const doc=root.ownerDocument,t=(en,zh)=>tr(en,zh,doc);
  const localized=clip=>localizedProject(clip,doc.documentElement.lang);
  const toolLabels={SHAPE:'绘形',ALIGN:'对齐',MODEL:'建模',DETAIL:'细化'};
  const drawing=root.querySelector('.tower-drawing');
  let canvas=drawing.querySelector('canvas'),mesh,g,loading=false,inView=false,width=1,height=1;
  // The WebGL view renders past the drawing's top and bottom by about one layer, so the stack never ends
  // at a hard edge while the chapter slides in or out.
  // Phones stack the readout above the drawing, so the overscan is desktop-only.
  const OVER=.14,stacked=matchMedia('(max-width:760px),(max-width:960px) and (orientation:portrait)');let over=0;
  function fallback(){
    mesh?.dispose();mesh=null;
    const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;
    canvas.style.top=canvas.style.height=canvas.style.bottom='';
    g=canvas.getContext('2d');root.dataset.renderer='canvas';resize();driveBuild();
    // The procedural stand-ins already draw while the original miniatures decode.
    loadTowerMiniatures().then(request,()=>{});
  }
  async function loadScene(){
    loading=true;
    try{
      const [{createTowerMesh}]=await Promise.all([import('./game-tower-webgl.js?v=128'),cassetteTypeReady]);
      mesh=createTowerMesh(canvas,clips,()=>request());
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
      root.dataset.renderer='webgl';resize();driveBuild();request();
    }catch{fallback();}
  }
  const hits=root.querySelector('.tower-hits'),number=root.querySelector('[data-tower-number]'),title=root.querySelector('[data-tower-name]');
  const prev=root.querySelector('[data-tower-prev]'),next=root.querySelector('[data-tower-next]'),toggle=root.querySelector('[data-tower-select]');
  const slider=root.querySelector('[data-tower-range]');
  slider.max=String(clips.length);
  root.querySelector('[data-tower-total]').textContent=String(clips.length).padStart(2,'0');
  const preview=root.querySelector('[data-tower-watch]'),image=preview.querySelector('img'),cue=root.querySelector('[data-tower-cue]');
  const coverType=preview.querySelector('[data-tower-cover-type]'),previewLabel=preview.querySelector('[data-tower-preview-label]');
  const state={plane:0,turn:0,pick:0,rise:0,cut:0,exit:0,focus:0,solo:0,returned:0,opening:0};
  let index=state.focus,isolated=false,ready=false,hovered=-1,keyboard=false,entered=false,still=reduced.matches;
  let cssX=1,cssY=1,pending=0,wheelAmount=0,drag=null,suppressTapUntil=0;
  const digits=i=>String(i+1).padStart(2,'0');
  const buttons=clips.map((clip,i)=>{
    const b=document.createElement('button');b.type='button';b.className='tower-hit';b.dataset.layer=String(i+1);
    b.setAttribute('aria-label','Isolate '+clip.name);b.disabled=true;b.tabIndex=-1;b.style.zIndex=i+1;
    b.addEventListener('click',()=>{if(performance.now()>=suppressTapUntil)select(i,!(isolated&&i===index));});
    b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=i;request();}});
    b.addEventListener('pointerleave',()=>{if(hovered===i){hovered=-1;request();}});
    b.addEventListener('focus',()=>{keyboard=b.matches(':focus-visible');request();});
    b.addEventListener('blur',()=>{keyboard=false;request();});
    hits.append(b);return b;
  });
  // Modelling cursors share the look of the card assembly cursors further down the page.
  const NS='http://www.w3.org/2000/svg',overlay=document.createElement('div');
  overlay.className='tower-overlay';overlay.setAttribute('aria-hidden','true');
  overlay.innerHTML='<svg class="tower-guides" viewBox="0 0 584 640" preserveAspectRatio="none">'+
    '<polyline class="tower-trail"/><circle class="tower-trail-start" r="4"/><polygon class="tower-rect"/><circle class="tower-click" r="1"/>'+
    '<g class="tower-gizmo"><line class="gz-axis gz-z"/><line class="gz-axis gz-x"/><line class="gz-axis gz-y"/>'+
    '<polygon class="gz-head gz-z"/><polygon class="gz-head gz-x"/><polygon class="gz-head gz-y"/>'+
    '<text class="gz-label gz-x">X</text><text class="gz-label gz-y">Y</text><text class="gz-label gz-z">Z</text><circle class="gz-origin" r="4.5"/></g></svg>';
  const cursorNodes=[['SHAPE','#345fca'],['ALIGN','#bc6b29'],['MODEL','#7f55ab']].map(([label,color])=>{
    const node=document.createElement('span');node.className='tower-cursor';node.style.setProperty('--cursor-color',color);
    node.innerHTML='<svg viewBox="0 0 24 30"><path d="M2 1.5 21 18l-9 .8-4.5 8.7Z"/></svg><span class="tower-cursor-label">'+label+'</span>';
    overlay.append(node);return {node,text:node.lastChild,label};
  });
  drawing.append(overlay);
  const guide=sel=>overlay.querySelector(sel),rectNode=guide('.tower-rect'),trailNode=guide('.tower-trail'),trailStart=guide('.tower-trail-start');
  const clickNode=guide('.tower-click'),gizmoNode=guide('.tower-gizmo');
  const pt=p=>p[0].toFixed(1)+','+p[1].toFixed(1);
  function arrow(o,tip,size){
    const dx=tip[0]-o[0],dy=tip[1]-o[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
    const end=[tip[0]+ux*size*1.5,tip[1]+uy*size*1.5];
    return [end,[tip[0]-uy*size*.62,tip[1]+ux*size*.62],[tip[0]+uy*size*.62,tip[1]-ux*size*.62]].map(pt).join(' ');
  }
  function paintMarks(marks){
    overlay.hidden=!marks;
    if(!marks)return;
    const {rect,gizmo,cursors,trail,click}=marks;
    rectNode.setAttribute('points',rect.pts.map(pt).join(' '));rectNode.style.opacity=rect.alpha;
    rectNode.classList.toggle('is-picked',rect.picked>.5);
    trailNode.setAttribute('points',trail.pts.map(pt).join(' '));trailNode.style.opacity=trail.alpha;
    trailStart.setAttribute('cx',trail.pts[0][0]);trailStart.setAttribute('cy',trail.pts[0][1]);trailStart.style.opacity=trail.alpha;
    clickNode.setAttribute('cx',click.p[0]);clickNode.setAttribute('cy',click.p[1]);clickNode.setAttribute('r',(4+click.t*30).toFixed(1));
    clickNode.style.opacity=click.alpha*(1-click.t);
    gizmoNode.style.opacity=gizmo.alpha;gizmoNode.classList.toggle('is-dragging',gizmo.active);
    if(gizmo.alpha>.001)for(const axis of ['x','y','z']){
      const tip=gizmo[axis];
      for(const line of gizmoNode.querySelectorAll('line.gz-'+axis)){line.setAttribute('x1',gizmo.o[0]);line.setAttribute('y1',gizmo.o[1]);line.setAttribute('x2',tip[0]);line.setAttribute('y2',tip[1]);}
      gizmoNode.querySelector('polygon.gz-'+axis).setAttribute('points',arrow(gizmo.o,tip,axis==='y'?9:7));
      const dx=tip[0]-gizmo.o[0],dy=tip[1]-gizmo.o[1],len=Math.hypot(dx,dy)||1,label=gizmoNode.querySelector('text.gz-'+axis);
      label.setAttribute('x',(tip[0]+dx/len*24).toFixed(1));label.setAttribute('y',(tip[1]+dy/len*24+4).toFixed(1));
    }
    if(gizmo.alpha>.001){const o=gizmoNode.querySelector('.gz-origin');o.setAttribute('cx',gizmo.o[0]);o.setAttribute('cy',gizmo.o[1]);}
    cursors.forEach((c,i)=>{
      const n=cursorNodes[i];if(!n)return;
      n.node.style.opacity=c.alpha;n.node.style.visibility=c.alpha>.01?'visible':'hidden';
      n.node.style.transform='translate('+(c.p[0]*cssX).toFixed(1)+'px,'+(c.p[1]*cssY).toFixed(1)+'px) scale('+(c.press?.86:1)+')';
      const label=t(c.label,toolLabels[c.label]||c.label);
      if(n.text.textContent!==label)n.text.textContent=label;
    });
  }
  function draw(){
    pending=0;
    if(!inView||(!mesh&&!g))return;
    let areas;
    if(mesh)areas=mesh.draw(state,index,hovered,keyboard,width,height,over);
    else{
      // Match the fixed-scale 3D view and its picking geometry on non-WebGL devices.
      const scale=Math.min(width/478,height/566),view={width:width/scale,height:height/scale};
      g.setTransform(scale,0,0,scale,0,0);
      g.clearRect(0,0,view.width,view.height);
      areas=drawTower(g,clips,state,index,hovered,keyboard,view);
      cssX=drawing.clientWidth/view.width;cssY=drawing.clientHeight/view.height;
    }
    paintMarks(areas.marks);
    buttons.forEach((b,i)=>{
      const area=areas[i],enabled=ready&&!!area;
      b.disabled=!enabled;b.tabIndex=enabled&&i===index?0:-1;
      if(!area){b.style.clipPath='inset(50%)';return;}
      const outline=area.map(poly=>'M'+poly.map(([x,y])=>(x*cssX).toFixed(2)+' '+(y*cssY).toFixed(2)).join('L')+'Z').join('');
      b.style.clipPath='path("'+outline+'")';
    });
  }
  function request(){if(!pending)pending=requestAnimationFrame(draw);}
  function resize(){
    cssX=drawing.clientWidth/frame.width;cssY=drawing.clientHeight/frame.height;
    const dpr=Math.min(2,devicePixelRatio||1);
    over=g||stacked.matches?0:OVER;
    if(!g){canvas.style.top=`${-over*100}%`;canvas.style.bottom='auto';canvas.style.height=`${(1+2*over)*100}%`;}
    width=Math.max(1,Math.round(drawing.clientWidth*dpr));height=Math.max(1,Math.round(drawing.clientHeight*(1+2*over)*dpr));
    if(g){canvas.width=width;canvas.height=height;}
    request();
  }
  new ResizeObserver(resize).observe(drawing);
  stacked.addEventListener('change',resize);
  let displayed=-1;
  // Scroll supplies the entrance cue. From then on, the clock runs each action to completion.
  const build=gsap.timeline({paused:true,defaults:{ease:'power2.inOut'},onUpdate:syncBuild});
  // Clear the printed heading and its long trail before the first cursor draws under them.
  if(titleInk)build.to(titleInk,{yPercent:-101,duration:.32});
  build.to(state,{plane:1,duration:.38})
    .to(state,{turn:1,duration:.23})
    .to(state,{pick:1,duration:.26})
    .to(state,{rise:1,duration:1.55,ease:'sine.inOut'})
    .to(state,{returned:1,duration:.55})
    .to(state,{opening:1,duration:.34})
    .to(state,{cut:1,duration:.42})
    .to(state,{exit:1,duration:.12});
  function syncBuild(){
    const wasReady=ready;
    ready=entered&&build.progress()===1;
    root.toggleAttribute('data-ready',ready);
    root.toggleAttribute('data-building',!ready&&state.rise>0);
    const built=Math.ceil(state.rise*clips.length-.001);
    root.dataset.built=String(built);
    const shown=ready?index:state.returned>.5?0:Math.max(0,built-1);
    if(displayed!==shown){displayed=shown;showLayer(shown);}
    request();
    if(ready&&!wasReady)root.dispatchEvent(new Event('tower-ready'));
  }
  function driveBuild(){
    if(still||!inView)build.pause().progress(entered?1:0);
    else if(!entered)build.timeScale(2).reverse();
    else if(mesh||g)build.timeScale(1).play();
    syncBuild();
  }
  function showLayer(i){
    const layer=localized(clips[i]);number.textContent=digits(i);title.textContent=layer.name;
    const artwork=layer.cardArt||layer.cover||layer.poster;
    title.toggleAttribute('data-long-name',layer.name.length>26);
    preview.dataset.kind=layer.src?'video':'project';
    if(artwork){
      if(image.getAttribute('src')!==artwork)image.src=artwork;
    }else image.removeAttribute('src');
    image.hidden=!artwork;
    coverType.hidden=Boolean(artwork);
    coverType.textContent=artwork?'':digits(i);
    previewLabel.textContent=layer.src?t('Watch gameplay','观看演示'):t('Project details','项目详情');
    preview.setAttribute('aria-label',layer.src?t('Watch '+layer.name+' gameplay','观看《'+layer.name+'》的实机演示'):t('View '+layer.name+' project details','查看《'+layer.name+'》的项目详情'));
  }
  function syncUI(){
    const name=localized(clips[index]).name;root.dataset.layer=String(index+1);root.dataset.isolated=String(isolated);
    slider.value=String(index+1);
    slider.setAttribute('aria-valuetext',digits(index)+' / '+String(clips.length).padStart(2,'0')+' · '+name);
    displayed=index;showLayer(index);
    toggle.innerHTML=(isolated?t('Back to stack','返回磁带塔'):t('Isolate layer','单独查看这层'))+' <span aria-hidden="true">'+(isolated?'↙':'↗')+'</span>';
    toggle.setAttribute('aria-pressed',String(isolated));prev.disabled=index===0;next.disabled=index===clips.length-1;
    const touch=matchMedia('(pointer:coarse)').matches;
    cue.textContent=isolated?(touch?t('Swipe the layer to browse','上下滑动以切换磁带'):t('Scroll over the layer to browse','在磁带上滚动以切换层数')):
      (touch?t('Swipe the tower to browse · Tap a layer to isolate','上下滑动浏览 · 轻点一层单独查看'):t('Scroll over the tower to browse · Click a layer to isolate','在塔上滚动浏览 · 点击一层单独查看'));
    buttons.forEach((b,i)=>{
      const solo=isolated&&i===index,name=localized(clips[i]).name;
      b.setAttribute('aria-pressed',String(solo));b.setAttribute('aria-label',
        t((solo?'Return to stack from layer ':'Focus layer ')+digits(i)+', '+name,(solo?'返回磁带塔，第':'查看第')+digits(i)+'层，'+name));
    });
  }
  function language(){
    root.setAttribute('aria-label',t('Explore the '+clips.length+' game layers','浏览 '+clips.length+' 层游戏磁带'));
    gameLabels(root,[
      ['.tower-kicker','GAME LAYERS','游戏磁带'],['.tower-nav','Browse game layers','浏览游戏层','aria-label'],
      ['[data-tower-next]','Next game layer','下一层游戏','aria-label'],['[data-tower-prev]','Previous game layer','上一层游戏','aria-label'],
      ['[data-tower-range]','Game layer','游戏层数','aria-label'],['.tower-drawing','Game tower','游戏磁带塔','aria-label'],
      ['[data-tower-continue]','Next section','进入下一节']
    ]);
    const current=displayed;syncUI();if(current>=0&&current!==index){displayed=current;showLayer(current);}request();
  }
  function select(i,solo,fromKeys=false){
    if(!ready)return;
    i=Math.max(0,Math.min(clips.length-1,i));
    if(index===i&&isolated===solo)return;
    index=i;isolated=solo;hovered=-1;syncUI();
    gsap.to(state,{focus:i,solo:Number(solo),duration:still?0:.46,ease:'power3.out',overwrite:'auto',onUpdate:request});
    if(fromKeys){buttons[i].disabled=false;buttons[i].tabIndex=0;buttons[i].focus({preventScroll:true});}
    request();
  }
  function step(by,keys=false){select(index+by,isolated,keys);}
  prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
  slider.addEventListener('input',()=>select(slider.valueAsNumber-1,isolated));
  slider.addEventListener('keydown',event=>{
    if(!ready||event.altKey||event.metaKey||event.ctrlKey)return;
    const target={ArrowUp:index+1,ArrowDown:index-1,Home:0,End:clips.length-1}[event.key];
    if(target===undefined)return;
    event.preventDefault();event.stopPropagation();select(target,isolated);
  });
  toggle.addEventListener('click',()=>select(index,!isolated));
  preview.addEventListener('click',()=>{if(ready)openProject(clips[index],preview);});
  function browseWheel(delta,newGesture){
    if(!ready)return;
    if(newGesture||delta*wheelAmount<0)wheelAmount=0;
    wheelAmount+=Math.max(-216,Math.min(216,delta));
    const layers=Math.trunc(wheelAmount/72);
    if(layers){wheelAmount-=layers*72;step(layers);}
  }
  drawing.addEventListener('pointerdown',e=>{
    if(!ready||e.pointerType==='mouse'||!e.isPrimary)return;
    drag={id:e.pointerId,start:e.clientY,index};
    e.target.setPointerCapture(e.pointerId);
  });
  drawing.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const d=drag.start-e.clientY;if(Math.abs(d)<12)return;
    drag.moved=true;
    select(drag.index+Math.round(d/42),isolated);
  });
  for(const name of ['pointercancel','pointerup'])drawing.addEventListener(name,()=>{if(drag?.moved)suppressTapUntil=performance.now()+500;drag=null;});
  hits.addEventListener('touchmove',e=>{if(drag&&e.touches.length===1){e.preventDefault();e.stopPropagation();}},{passive:false});
  root.addEventListener('keydown',e=>{
    if(!ready||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='Escape'&&isolated){e.preventDefault();select(index,false,true);return;}
    if(e.target!==root&&!e.target.closest('.tower-hit'))return;
    if(e.target===root&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();select(index,!isolated,true);return;}
    const to={ArrowUp:index+1,ArrowDown:index-1,Home:0,End:clips.length-1}[e.key];
    if(to!==undefined){e.preventDefault();e.stopPropagation();select(to,isolated,true);}
  });
  // Focusing another layer should keep the stack at its current place on the sheet.
  const pageCentre=()=>root.closest('#games').offsetTop+root.offsetTop+root.offsetHeight/2;
  root.addEventListener('focusin',e=>{
    // The shared video dialog restores focus here. The Games paper must stay at this layer.
    e.stopPropagation();
    if(e.target===root&&root.matches(':focus-visible')&&!ready)
      scrollTo({top:pageCentre()-innerHeight*.48,behavior:'instant'});
  });
  title.setAttribute('aria-live','polite');language();onLanguageChange(language,doc);resize();
  return {browseWheel,spin(value){state.spin=value;request();},update(room,paused=false){
    const wasStill=still,wasVisible=inView,wasEntered=entered;
    still=reduced.matches||paused;
    const distance=(pageCentre()-room.travel)/innerHeight;
    inView=distance>-1.1&&distance<1.9;
    // Separate entry and exit thresholds avoid restarting when the user slows or reverses near the cue.
    if(still||distance<=.88)entered=true;
    else if(distance>=1.06)entered=false;
    if(entered&&!wasEntered&&!still&&inView)root.dispatchEvent(new Event('tower-enter'));
    if(inView&&!loading)loadScene();
    root.toggleAttribute('data-inspecting',distance>-.1&&distance<1.4);
    if(!entered&&wasEntered&&(isolated||index!==0)){
      gsap.killTweensOf(state,'focus,solo');isolated=false;index=0;state.focus=0;state.solo=0;syncUI();
    }
    if(entered!==wasEntered||inView!==wasVisible||still!==wasStill)driveBuild();
  }};
}
