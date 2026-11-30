import {gsap} from './vendor/gsap/index.js';
import {tr} from './site-language.js';
import {localizedProject} from './project-language.js?v=121';
import {gameLabels} from './games-language.js?v=121';

export function bindCardInspector({dialog,deck,cards,clips,reduce,onDetailChange,canInspect,restoreFocus}){
  const root=dialog.querySelector('.card-inspect');
  if(!root)return null;
  const doc=dialog.ownerDocument,view=doc.defaultView;
  const t=(en,zh)=>tr(en,zh,doc);
  const lift=root.querySelector('.inspect-lift'),turn=root.querySelector('.inspect-turn');
  const front=root.querySelector('.inspect-front'),back=root.querySelector('.inspect-back');
  const shade=root.querySelector('.inspect-shade'),closeButton=back.querySelector('.inspect-close');
  const reading=back.querySelector('.inspect-reading'),fine=view.matchMedia('(any-hover:hover) and (any-pointer:fine)');
  let active=null,intent=0,leave=0,suppressed=-1;
  const clearTimers=()=>{view.clearTimeout(intent);view.clearTimeout(leave);intent=leave=0;};
  const inRect=(x,y,r,pad=0)=>x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;
  function node(tag,text){const el=doc.createElement(tag);el.textContent=text;return el;}
  function populate(index,source){
    const face=doc.createElement('div');
    face.className='game-card';
    if(source.hasAttribute('data-long-title'))face.setAttribute('data-long-title','');
    face.style.width=source.offsetWidth+'px';face.style.height=source.offsetHeight+'px';
    face.append(...Array.from(source.children,child=>child.cloneNode(true)));front.replaceChildren(face);
    root.style.setProperty('--inspect-accent',source.style.getPropertyValue('--card-accent'));
    writeBack(index);reading.scrollTop=0;return face;
  }
  function writeBack(index){
    const project=localizedProject(clips[index],doc.documentElement.lang);
    back.querySelector('#inspect-title').textContent=project.name;
    back.querySelector('.inspect-issue').textContent=t('NO. ','编号 ')+String(index+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
    back.querySelector('.inspect-image img').src=project.cover||project.cardArt||project.poster;
    back.querySelector('.inspect-image').dataset.no=reading.dataset.no=String(index+1).padStart(2,'0');
    back.querySelector('.inspect-description').replaceChildren(...project.description.map(text=>node('p',text)));
    const facts=back.querySelector('.inspect-facts');
    facts.replaceChildren();
    for(const [label,text] of [[t('Course','课程'),project.course],[t('Game jam','创作活动'),project.jam],[t('My role','我的分工'),project.role],[t('Controls','操作方式'),project.controls]]){
      if(text)facts.append(node('dt',label),node('dd',text));
    }
    const notes=back.querySelector('.inspect-notes');
    notes.hidden=!project.notes?.length;
    notes.querySelector('div').replaceChildren(...(project.notes??[]).map(text=>node('p',text)));
    const link=back.querySelector('.inspect-link');link.hidden=!project.url;
    if(project.url)link.href=project.url;else link.removeAttribute('href');
  }
  function language(){
    gameLabels(back,[
      ['.inspect-close','Back to cards','返回卡牌','aria-label'],
      ['.inspect-notes h3','Development notes','开发手记'],['.inspect-footer > span','group projects','团队项目'],
      ['.inspect-link','View on itch.io ','前往 itch.io ','first']
    ]);
    if(!active)return;
    for(const selector of ['.game-card-title','.game-card-bottom']){
      const clone=front.querySelector(selector);
      if(clone)clone.textContent=active.source.querySelector(selector).textContent;
    }
    writeBack(active.index);
  }
  function finish(state){
    if(state!==active)return;
    active=null;state.timeline?.kill();clearTimers();
    state.source.removeAttribute('data-card-raised');state.source.setAttribute('aria-expanded','false');
    if(dialog.open)dialog.close();
    dialog.removeAttribute('data-card-inspect');dialog.setAttribute('aria-labelledby','card-detail-title');
    front.replaceChildren();onDetailChange(false);
    if(state.restore&&canInspect())restoreFocus(state.index);
  }
  function close({immediate=false,restore=false,suppress=false}={}){
    clearTimers();const state=active;if(!state)return;
    if(suppress)suppressed=state.index;
    state.restore||=restore;
    if(immediate||reduce()||!state.timeline||state.timeline.progress()<.02||!dialog.open){finish(state);return;}
    state.closing=true;state.timeline.timeScale(1.6).reverse();
  }
  function pin(state){
    if(state.pinned)return;
    state.pinned=true;dialog.open=false;dialog.showModal();dialog.dataset.cardInspect='pinned';
    closeButton.focus({preventScroll:true});
  }
  function open(index,pinned=false){
    clearTimers();
    if(!canInspect()||!clips[index]||clips[index].src||(!pinned&&suppressed===index))return;
    if(active?.index===index){
      if(active.closing){active.closing=false;active.timeline?.timeScale(1).play();}
      if(pinned)pin(active);return;
    }
    if(active?.pinned||(!active&&dialog.open))return;
    if(active)close({immediate:true});
    const source=cards[index],r=source.getBoundingClientRect();
    const face=populate(index,source);
    const state=active={index,source,pinned:false,restore:false,closing:false,timeline:null};
    dialog.setAttribute('aria-labelledby','inspect-title');dialog.dataset.cardInspect=pinned?'pinned':'hover';
    if(pinned)pin(state);else dialog.open=true;
    source.setAttribute('data-card-raised','');source.setAttribute('aria-expanded','true');
    onDetailChange(true);
    gsap.set(lift,{clearProps:'transform'});gsap.set(turn,{clearProps:'transform'});
    const end=lift.getBoundingClientRect(),angle=parseFloat(source.style.getPropertyValue('--rest-angle'))||0;
    const rad=Math.abs(angle)*Math.PI/180,ratio=source.offsetWidth/source.offsetHeight;
    const width=r.width/(Math.cos(rad)+Math.sin(rad)/ratio),height=width/ratio;
    // Preserve the original print and type size at pickup, even though the reading side is wider.
    gsap.set(face,{scaleX:end.width/source.offsetWidth,scaleY:end.height/source.offsetHeight,transformOrigin:'0 0'});
    if(reduce()){
      gsap.set(turn,{rotationY:-180});gsap.set(shade,{opacity:1});return;
    }
    const tl=state.timeline=gsap.timeline({onReverseComplete:()=>finish(state)});
    tl.fromTo(lift,{x:r.left+r.width/2-end.left-end.width/2,y:r.top+r.height/2-end.top-end.height/2,
      scaleX:width/end.width,scaleY:height/end.height,rotation:angle},
      {x:0,y:0,scaleX:1,scaleY:1,rotation:0,duration:.66,ease:'power3.inOut'},0)
      .fromTo(turn,{rotationY:0,rotationX:0},{rotationY:-180,rotationX:0,duration:.66,ease:'power2.inOut'},0)
      .fromTo(shade,{opacity:0},{opacity:1,duration:.40,ease:'sine.out'},.03);
  }
  function scheduleReturn(){
    if(!leave)leave=view.setTimeout(()=>{leave=0;if(active&&!active.pinned)close();},240);
  }
  cards.forEach((card,index)=>{
    if(!clips[index]||clips[index].src)return;
    card.setAttribute('aria-haspopup','dialog');card.setAttribute('aria-expanded','false');
    card.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='mouse'||!fine.matches||active?.pinned||suppressed===index)return;
      clearTimers();intent=view.setTimeout(()=>open(index),120);
    });
    card.addEventListener('pointerleave',()=>{view.clearTimeout(intent);intent=0;});
  });
  view.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    if(suppressed>=0&&!inRect(e.clientX,e.clientY,cards[suppressed].getBoundingClientRect()))suppressed=-1;
    if(!active||active.pinned||active.closing)return;
    if(inRect(e.clientX,e.clientY,active.source.getBoundingClientRect(),4)||inRect(e.clientX,e.clientY,lift.getBoundingClientRect(),8)){
      view.clearTimeout(leave);leave=0;
    }else scheduleReturn();
  },{passive:true});
  doc.addEventListener('pointerout',e=>{if(!e.relatedTarget&&active&&!active.pinned)scheduleReturn();});
  closeButton.addEventListener('click',()=>close({restore:active?.pinned,suppress:true}));
  dialog.addEventListener('click',e=>{
    if(!active)return;
    if(!active.pinned&&back.contains(e.target)&&!e.target.closest('a,button'))pin(active);
    else if(active.pinned&&(e.target===dialog||e.target===shade))close({restore:true,suppress:true});
  });
  // Events over the back scroll its copy. Scrolling the page releases a hover preview.
  for(const type of ['wheel','touchmove']){
    view.addEventListener(type,e=>{
      if(!active||e.ctrlKey||e.metaKey)return;
      if(reading.contains(e.target)&&reading.scrollHeight>reading.clientHeight+1){e.stopPropagation();return;}
      if(active.pinned){e.preventDefault();e.stopPropagation();}
      else close({immediate:true,suppress:true});
    },{capture:true,passive:false});
  }
  view.addEventListener('scroll',()=>{if(active&&!active.pinned)close({immediate:true,suppress:true});},{passive:true});
  view.addEventListener('resize',()=>{if(active)close({immediate:true,restore:active.pinned});});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)close({immediate:true});});
  doc.addEventListener('keydown',e=>{
    if(active&&!active.pinned&&e.key==='Tab'&&!back.contains(doc.activeElement))close({immediate:true,suppress:true});
  },true);
  return {open,close,language,get active(){return active!==null;}};
}
