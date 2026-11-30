import {gsap} from './vendor/gsap/index.js';
import {isChinese,onLanguageChange,tr} from './site-language.js';
import {packPrint} from './games-language.js?v=121';
import {paperRow} from './scroll-scene.js?v=92';

// These coordinates stay inside the existing scene panels, so bending and scrolling
// move each cursor with the text or packaging it is working on.
function localPoint(node,root){
  let x=node.offsetWidth,y=node.offsetHeight*.72;
  for(let current=node;current&&current!==root;current=current.offsetParent){x+=current.offsetLeft;y+=current.offsetTop;}
  return {x,y};
}

export function createAssemblyTimeline({cursors,gripCursor,runs,frames,outline,corners,graphicPoint,rig,pedestal,front,back,mouth,shadow,graphics,onComplete}){
  const timeline=gsap.timeline({paused:true,defaults:{ease:'power2.out'},onComplete});
  timeline.addLabel('arrive',0).addLabel('write',.48).addLabel('print',1.35).addLabel('pull',2.95).addLabel('ready',4.12);
  cursors.forEach((cursor,index)=>timeline.to(cursor.node,{x:cursor.start.x,y:cursor.start.y,opacity:1,duration:.48,ease:'power3.out'},index*.025));
  timeline.to(frames,{opacity:1,scaleX:1,scaleY:1,duration:.25,stagger:.05},.32);
  timeline.to(outline,{strokeDashoffset:0,duration:.85,ease:'none'},.52);
  corners.forEach((point,index)=>timeline.to(cursors[3].node,{x:point.x,y:point.y,duration:.85/4,ease:'none'},.52+index*.85/4));
  timeline.set(front,{visibility:'visible'},1.3).fromTo(front,{opacity:0},{opacity:1,duration:.27},1.3);
  for(const run of runs){
    const step=run.duration/Math.max(1,run.glyphs.length);
    run.glyphs.forEach((glyph,index)=>{
      const time=run.at+index*step;
      timeline.set(glyph,{visibility:'visible'},time);
      timeline.to(run.cursor,{...run.points[index],duration:Math.min(.06,step),ease:'none'},time);
    });
  }
  timeline.to(cursors[5].node,{...graphicPoint,duration:.15},1.95);
  timeline.fromTo(graphics,{opacity:0,scale:.2,rotation:-22},{opacity:1,scale:1,rotation:0,duration:.28,ease:'back.out(1.8)'},2.05);
  const grip=corners.at(-1);
  timeline.to(cursors[5].node,{x:grip.x,y:grip.y,duration:.3},2.64);
  // Swap at the same corner, then inherit the rising pack's transforms rather
  // than trying to reproduce its perspective projection on the paper plane.
  timeline.set(cursors[5].node,{opacity:0},'pull').set(gripCursor,{opacity:1},'pull')
    .to(gripCursor,{z:.5,duration:.75,ease:'power2.inOut'},'pull');
  timeline.to(outline,{opacity:0,duration:.18},'pull');
  timeline.set([back,mouth],{visibility:'visible'},'pull');
  if(pedestal)timeline.to(pedestal,{'--pack-rise':1,duration:.92,ease:'power2.inOut'},'pull');
  timeline.to(rig,{rotationX:45,rotationY:-16,rotation:0,duration:.92,ease:'back.out(1.25)'},'pull')
    .to(front[0],{z:9,duration:.75,ease:'power2.inOut'},'pull')
    .to(front[1],{z:.5,duration:.75,ease:'power2.inOut'},'pull')
    .to(back,{z:-9,duration:.75},'pull')
    .to(mouth,{z:-.5,scaleY:1,duration:.75},'pull')
    .to(shadow,{opacity:1,duration:.7},'pull');
  timeline.to(frames,{opacity:0,duration:.22},2.9);
  timeline.to(cursors.map(cursor=>cursor.node),{opacity:0,y:'-=24',duration:.24,stagger:.025},3.75);
  timeline.to(gripCursor,{opacity:0,duration:.24},3.875);
  timeline.call(()=>{},[],4.12);
  return timeline;
}

export function createAssemblyMotion({section,trigger}){
  const doc=section.ownerDocument,stage=section.querySelector('.pack-stage'),rig=trigger.querySelector('.pack-shell');
  const headerOwners=[section.querySelector('.eyebrow'),section.querySelector('.pack-intro-note'),section.querySelector('.pack-open-note')];
  const printOwners=['.pack-series','.pack-title','.pack-count','.pack-instruction','.pack-footer','.pack-tear-print'].map(selector=>rig.querySelector(selector)).filter(Boolean);
  const owners=[...headerOwners,...printOwners],saved=[],decorations=[],frames=[],runs=[],cursors=[];
  const front=[rig.querySelector('.pack-body'),rig.querySelector('.pack-tear')],back=rig.querySelector('.pack-back');
  const mouth=rig.querySelector('.pack-mouth');
  const shadow=stage.querySelector('.pack-ground-shadow'),graphics=[rig.querySelector('.pack-emblem')].filter(Boolean);
  // Save dimensions in one batch before wrapping any text. Original text nodes are
  // restored, including the heading dot and explicit line breaks.
  const boxes=headerOwners.map(owner=>({owner,width:owner.offsetWidth,height:owner.offsetHeight}));
  function add(parent,className){const node=doc.createElement('span');node.className=className;node.setAttribute('aria-hidden','true');parent.append(node);decorations.push(node);return node;}
  function cursor(parent,index){
    const node=add(parent,'assembly-cursor');node.style.setProperty('--assembly-color',['#345fca','#ba4f69','#437a59','#7f55ab','#bc6b29','#32818b'][index]);
    const arrow=doc.createElementNS('http://www.w3.org/2000/svg','svg');arrow.setAttribute('viewBox','0 0 24 30');arrow.innerHTML='<path d="M2 1.5 21 18l-9 .8-4.5 8.7Z"/>';node.append(arrow);
    const label=doc.createElement('span');label.className='assembly-cursor-label';
    label.textContent=tr(['TYPE 01','TYPE 02','TYPE 03','SHAPE','PRINT','DETAIL'][index],['输入 01','输入 02','输入 03','绘形','印刷','细化'][index],doc);
    node.append(label);return node;
  }
  function split(owner){
    const walker=doc.createTreeWalker(owner,4),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    const glyphs=[];
    for(const original of nodes){
      if(!original.textContent.trim())continue;
      const wrapper=doc.createElement('span');wrapper.className='assembly-copy';
      for(const chunk of original.textContent.split(/(\s+|[\p{Script=Han}])/u)){
        if(!chunk)continue;if(/^\s+$/.test(chunk)){wrapper.append(doc.createTextNode(chunk));continue;}
        const word=doc.createElement('span');word.className='assembly-word';
        for(const letter of Array.from(chunk)){const glyph=doc.createElement('span');glyph.className='assembly-glyph';glyph.textContent=letter;word.append(glyph);glyphs.push(glyph);}wrapper.append(word);
      }
      original.replaceWith(wrapper);saved.push(()=>wrapper.replaceWith(original));
    }
    return glyphs;
  }
  const glyphLists=owners.map(split);
  boxes.forEach(({owner,width,height},index)=>{
    const style=owner.getAttribute('style'),hadClass=owner.classList.contains('assembly-text-owner');
    saved.push(()=>{if(style===null)owner.removeAttribute('style');else owner.setAttribute('style',style);if(!hadClass)owner.classList.remove('assembly-text-owner');});
    owner.classList.add('assembly-text-owner');owner.style.width=width+'px';owner.style.height=height+'px';
    const frame=add(owner,'assembly-selection');for(let i=0;i<4;i++)frame.append(doc.createElement('i'));frames.push(frame);
    cursors.push({node:cursor(owner,index),start:{x:0,y:height*.7},from:{x:index===1?width+80:-65,y:-75}});
  });
  const packX=trigger.offsetLeft,packY=trigger.offsetTop,w=trigger.offsetWidth,h=trigger.offsetHeight;
  const corners=[{x:packX+w,y:packY},{x:packX+w,y:packY+h},{x:packX,y:packY+h},{x:packX,y:packY},{x:packX+w,y:packY}];
  for(let index=3;index<6;index++)cursors.push({node:cursor(stage,index),start:index===3?corners[0]:{x:packX+30,y:packY+(index===4?115:235)},from:{x:index===4?packX-150:packX+w+100,y:packY+(index-3)*120-80}});
  const gripCursor=cursor(rig,5);gripCursor.classList.add('assembly-grip-cursor');
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('assembly-outline');svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('aria-hidden','true');
  const outline=doc.createElementNS('http://www.w3.org/2000/svg','path');outline.setAttribute('d',`M ${w-1} 1 V ${h-1} H 1 V 1 Z`);const perimeter=2*(w+h-4);outline.style.strokeDasharray=perimeter;outline.style.strokeDashoffset=perimeter;svg.append(outline);trigger.append(svg);decorations.push(svg);
  // All glyph positions are read once in their local containing block. No viewport
  // coordinates are reused while scroll-scene changes panel transforms.
  glyphLists.forEach((glyphs,index)=>{
    const header=index<headerOwners.length,owner=owners[index],root=header?owner:stage;
    const n=index-headerOwners.length;
    runs.push({glyphs,points:glyphs.map(glyph=>localPoint(glyph,root)),cursor:cursors[header?index:n>=4?5:4].node,at:header?.52+index*.07:[1.42,1.78,2.3,2.58,2.34,1.48][n],duration:header?[.72,.8,1.45][index]:[.32,.48,.25,.32,.28,.45][n]});
  });
  const graphicPoint=localPoint(graphics[0],stage);
  graphicPoint.x-=graphics[0].offsetWidth*.5;graphicPoint.y-=graphics[0].offsetHeight*.22;
  let timeline,context,done=false;
  function cleanup(){if(done)return;done=true;timeline?.kill();context?.revert();decorations.forEach(node=>node.remove());saved.reverse().forEach(restore=>restore());}
  context=gsap.context(()=>{
    gsap.set(trigger,{'--pack-rise':0});
    gsap.set(rig,{rotationX:0,rotationY:0,rotation:0});gsap.set(front,{z:0,visibility:'hidden'});
    gsap.set([back,mouth],{visibility:'hidden',z:0});gsap.set(mouth,{scaleY:0});
    gsap.set(graphics,{opacity:0});gsap.set(shadow,{opacity:0});
    gsap.set(frames,{opacity:0,scaleX:.2,scaleY:.4,transformOrigin:'0 0'});
    cursors.forEach(cursor=>gsap.set(cursor.node,{...cursor.from,opacity:0}));
    gsap.set(gripCursor,{x:w,y:0,z:0,opacity:0});
    timeline=createAssemblyTimeline({cursors,gripCursor,runs,frames,outline,corners:corners.slice(1),graphicPoint,rig,pedestal:trigger,front,back,mouth,shadow,graphics});
  });
  return {seek:progress=>timeline.totalProgress(progress,true),destroy:cleanup};
}

export const assemblyStatements=['Start with how it should feel,','then build the rules that make it happen.'];

export function airCopyLayout({travel=0,height,width,sectionTop}){
  const initial=height*(width<=760?.47:.56);
  return {top:Math.max(90,initial-travel)-Math.max(0,travel-sectionTop+height*.24)};
}

// Local tangent of the same projection that draws the paper. At the outside
// edges the shear changes sign, so the two columns curve toward one another.
export function airWordPose(x,y,width,height,bend,right){
  const h=Math.max(1,height-38),anchor=right?width:0,side=x-anchor;
  const perspective=h*1.2,origin=h*.34,depth=perspective*(right?.115:.035);
  function rowAt(position){
    const row=paperRow(position,h,bend);
    const gain=(perspective-row.z)/Math.max(h*.04,perspective-row.z-depth);
    return {width:row.width*gain,y:origin+(row.y-origin)*gain};
  }
  const row=rowAt(y-12),next=rowAt(y-11);
  return {sx:row.width,shear:side*(next.width-row.width),sy:next.y-row.y,
    dx:side*(row.width-1),dy:12+row.y-y};
}

export function createAirTimeline({runs,onComplete}){
  const timeline=gsap.timeline({paused:true,onComplete});
  const colors=['#ff937c','#ffca73','#84e5bc','#7cdff3','#bdadff','#ffa8cf'];
  runs.forEach(({glyphs,points,caret},runIndex)=>{
    timeline.set(caret,{opacity:1},.2);
    const step=2.15/Math.max(1,glyphs.length-1);
    glyphs.forEach((glyph,index)=>{
      const at=.28+index*step;
      const color=colors[(index+runIndex*3)%colors.length];
      timeline.set(glyph,{visibility:'visible',color:'#1a2932',backgroundColor:color},at)
        .set(glyph,{color},at+.14)
        .to(glyph,{backgroundColor:'rgba(0,0,0,0)',duration:.22,ease:'power1.out'},at+.14)
        .set(glyph,{color:'inherit'},at+.56)
        .set(caret,{backgroundColor:color},at)
        .to(caret,{...points[index],duration:Math.min(step,.065),ease:'none'},at);
    });
    timeline.to(caret,{opacity:0,duration:.16},2.97+runIndex*.025);
  });
  return timeline;
}

export function createAirIntro({section,reduced=false}){
  const doc=section.ownerDocument,view=doc.defaultView;
  const camera=section.closest?.('.scroll-camera')||section;
  const reduceMotion=()=>typeof reduced==='boolean'?reduced:reduced.matches;
  let host=reduceMotion()?section:camera;
  const runs=assemblyStatements.map((text,index)=>{
    const chinese=isChinese(doc);
    const words=chinese?(index?['再用','游戏规则','实现它。']:['先想想','玩家','该有怎样的','感受，']):text.split(' ');
    const layer=doc.createElement('div');
    layer.className='assembly-air-space '+(index?'assembly-air-near':'assembly-air-far');
    layer.hidden=!reduceMotion();
    const node=doc.createElement('p');node.className='assembly-air-copy '+(index?'assembly-air-right':'assembly-air-left');
    node.setAttribute('aria-label',words.join(chinese?'':' '));
    const glyphs=[];
    for(const [wordIndex,word]of words.entries()){
      if(wordIndex&&!chinese)node.append(doc.createTextNode(' '));
      const group=doc.createElement('span');group.className='assembly-word';group.setAttribute('aria-hidden','true');
      for(const letter of Array.from(word)){const glyph=doc.createElement('span');glyph.className='assembly-air-glyph';glyph.textContent=letter;group.append(glyph);glyphs.push(glyph);}node.append(group);
    }
    const caret=doc.createElement('span');caret.className='assembly-air-caret';caret.setAttribute('aria-hidden','true');node.append(caret);layer.append(node);
    return {node,glyphs,caret,layer,words:[...node.querySelectorAll('.assembly-word')]};
  });
  const layers=runs.map(run=>run.layer);host.prepend(...layers);
  let timeline,context,measuredWidth=0;
  let metrics;
  function reset(){context?.revert();context=timeline=null;metrics=null;}
  const resized=new view.ResizeObserver(()=>{metrics=null;});
  runs.forEach(run=>resized.observe(run.node));
  doc.fonts.ready.then(()=>{metrics=null;});
  return {
    update(room,progress){
      const reduce=reduceMotion(),nextHost=reduce?section:camera;
      if(host!==nextHost){host=nextHost;host.prepend(...layers);reset();}
      const hidden=!reduce&&(!room.gamesReached||progress===0);
      runs.forEach(run=>{run.layer.hidden=hidden;});
      if(measuredWidth!==view.innerWidth){reset();measuredWidth=view.innerWidth;}
      const value=reduce?1:progress;
      for(const run of runs)run.node.toggleAttribute('data-typed',value===1);
      if(!timeline&&value>0&&value<1&&!hidden){
        const measured=runs.map(run=>({...run,points:run.glyphs.map(glyph=>localPoint(glyph,run.node))}));
        context=gsap.context(()=>{gsap.set(runs.map(run=>run.caret),{opacity:0});timeline=createAirTimeline({runs:measured});});
      }
      timeline?.totalProgress(value,true);
      if(reduce||hidden)return;
      const width=camera.clientWidth,height=view.innerHeight,bend=room.curvature||0;
      const {top}=airCopyLayout({travel:room.travel,height,width,sectionTop:section.offsetTop});
      runs.forEach(run=>{run.layer.style.top=top+'px';});
      if(!metrics)metrics=runs.map(run=>({
        x:run.layer.offsetLeft+run.node.offsetLeft,y:run.node.offsetTop,
        words:run.words.map(word=>({word,x:word.offsetLeft+word.offsetWidth/2,y:word.offsetTop+word.offsetHeight/2,
          width:word.offsetWidth,height:word.offsetHeight}))
      }));
      for(const [i,run] of runs.entries()){
        const m=metrics[i],right=i===1,edges=new Map();
        const poses=m.words.map(box=>{
          const cx=m.x+box.x,p=airWordPose(cx,top+m.y+box.y,width,height,bend,right);
          const radius=(p.sx*box.width+Math.abs(p.shear)*box.height)/2;
          const outside=cx+p.dx+(right?radius:-radius),prior=edges.get(box.y)??outside;
          edges.set(box.y,right?Math.max(prior,outside):Math.min(prior,outside));
          return p;
        });
        const edgeShift=row=>(right?width:0)-edges.get(row);
        m.words.forEach(({word,y},j)=>{
          const p=poses[j];
          word.style.transform=`matrix(${p.sx},0,${p.shear},${p.sy},${p.dx+edgeShift(y)},${p.dy})`;
        });
        if(value>0&&value<1){
          const caret=run.caret,y=Number(gsap.getProperty(caret,'y'));
          const p=airWordPose(m.x+Number(gsap.getProperty(caret,'x')),top+m.y+y,width,height,bend,right);
          const row=m.words.reduce((nearest,box)=>Math.abs(box.y-y)<Math.abs(nearest-y)?box.y:nearest,m.words[0].y);
          caret.style.left=(p.dx+edgeShift(row))+'px';caret.style.top=p.dy+'px';
        }
      }
    },
    destroy(){resized.disconnect();reset();runs.forEach(run=>run.layer.remove());}
  };
}

export function createPackAssembly({section,trigger,reduced=false,motionFactory=createAssemblyMotion,introFactory=createAirIntro}){
  const doc=section.ownerDocument,view=doc.defaultView;
  packPrint(section);
  let intro=introFactory({section,reduced}),lastRoom,lastProgress;
  let motion=null,measuredWidth=0,measuredHeight=0,keyboardAt=null,lastTravel=0;
  function release(){motion?.destroy();motion=null;}
  function update(room,progress){
    lastRoom=room;lastProgress=progress;
    const reduce=typeof reduced==='boolean'?reduced:reduced.matches;
    if(keyboardAt!==null&&Math.abs(room.travel-keyboardAt)>2)keyboardAt=null;
    lastTravel=room.travel;
    const skip=reduce||keyboardAt!==null;
    intro.update(room,skip?1:progress.copy);
    const build=skip?1:progress.build;
    const state=build===1?'ready':build>0?'building':progress.copy===1?'typed':progress.copy>0?'intro':'waiting';
    if(measuredWidth!==view.innerWidth||measuredHeight!==view.innerHeight){release();measuredWidth=view.innerWidth;measuredHeight=view.innerHeight;}
    if(section.dataset.assembly!==state)section.dataset.assembly=state;
    if(state==='building'){
      motion??=motionFactory({section,trigger});
      motion.seek(build);
    }else release();
    const disabled=state!=='ready';
    if(trigger.disabled!==disabled&&trigger.getAttribute('aria-expanded')!=='true')trigger.disabled=disabled;
  }
  function onTab(event){
    if(event.key!=='Tab'||section.dataset.assembly==='ready')return;
    const box=trigger.getBoundingClientRect();
    if(box.top>=view.innerHeight||box.bottom<=0)return;
    keyboardAt=lastTravel;release();section.dataset.assembly='ready';trigger.disabled=false;
  }
  section.ownerDocument.addEventListener('keydown',onTab,true);
  const off=onLanguageChange(()=>{
    release();intro.destroy();packPrint(section);intro=introFactory({section,reduced});
    if(lastRoom)update(lastRoom,lastProgress);
  },doc);
  return {update,destroy(){off?.();doc.removeEventListener('keydown',onTab,true);release();intro.destroy();delete section.dataset.assembly;}};
}
