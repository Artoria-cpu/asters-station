import {bindCardInspector} from './game-card-inspect.js?v=120';
import {tr,onLanguageChange} from './site-language.js';
import {localizedProject} from './project-language.js?v=121';
import {createPackMotion,bindPackHover} from './game-pack-motion.js?v=122';
import {mountPackTable} from './pack-table.js?v=1';

export function bindPackScrollOpen({trigger,open,isOpen,canScrollOpen}){
  const doc=trigger.ownerDocument,view=doc.defaultView,now=()=>view.performance.now();
  let visibleSince=Infinity,lastWheel=-Infinity,cooldown=0,wheelDistance=0,wheelArmed=false,touch=null,paused=false,frame=0;
  function measure(){
    const rig=trigger.querySelector('.pack-shell')||trigger,box=rig.getBoundingClientRect();
    const width=Math.max(0,Math.min(view.innerWidth,box.right)-Math.max(0,box.left));
    const height=Math.max(0,Math.min(view.innerHeight,box.bottom)-Math.max(0,box.top));
    const visible=!paused&&!doc.hidden&&!trigger.hidden&&view.getComputedStyle?.(trigger).visibility!=='hidden'&&box.width>0&&box.height>0&&width*height>=box.width*box.height*.7;
    if(!visible)visibleSince=Infinity;else if(!Number.isFinite(visibleSince))visibleSince=now();
  }
  function update(){
    if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;measure();});
  }
  function eligible(time){
    measure();return !paused&&!doc.hidden&&!trigger.disabled&&!isOpen()&&canScrollOpen()&&time>=cooldown&&time-visibleSince>=320;
  }
  function reset(){
    cooldown=now()+700;lastWheel=now();visibleSince=Infinity;wheelArmed=false;wheelDistance=0;touch=null;update();
  }
  function begin(event){event.preventDefault();event.stopPropagation();wheelArmed=false;touch=null;open({focus:false});}
  doc.addEventListener('wheel',event=>{
    const time=now(),fresh=time-lastWheel>=250;lastWheel=time;
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.deltaY<=0||Math.abs(event.deltaX)>Math.abs(event.deltaY)){
      wheelArmed=false;wheelDistance=0;return;
    }
    // A scroll that merely brings the pack into view must finish before it can open it.
    if(fresh){wheelDistance=0;wheelArmed=eligible(time);}
    if(!wheelArmed||!eligible(time)){wheelArmed=false;return;}
    wheelDistance+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?view.innerHeight:1);
    if(wheelDistance>=48)begin(event);
  },{capture:true,passive:false});
  doc.addEventListener('touchstart',event=>{
    const point=event.touches[0];touch=event.touches.length===1&&eligible(now())?{id:point.identifier,x:point.clientX,y:point.clientY}:null;
  },{capture:true,passive:true});
  doc.addEventListener('touchmove',event=>{
    if(!touch||event.touches.length!==1||event.defaultPrevented)return;
    const point=Array.from(event.touches).find(point=>point.identifier===touch.id);if(!point)return;
    const down=touch.y-point.clientY,across=Math.abs(point.clientX-touch.x);
    if(down< -10||across>Math.max(24,down)){touch=null;return;}
    if(down>=44&&down>across*1.2&&eligible(now()))begin(event);
  },{capture:true,passive:false});
  for(const name of ['touchend','touchcancel'])doc.addEventListener(name,()=>{touch=null;},{capture:true,passive:true});
  view.addEventListener('resize',update);doc.addEventListener('visibilitychange',()=>{visibleSince=Infinity;wheelArmed=false;touch=null;update();});
  update();
  return {update,reset,setPaused(value){if(paused===!!value)return;paused=!!value;visibleSince=Infinity;wheelArmed=false;touch=null;update();}};
}

export function createGamePack({trigger,stage,dialog,clips,onDetailChange=()=>{},reduced=false,motionFactory=createPackMotion,canScrollOpen=()=>false}){
  const doc=stage.ownerDocument,deck=stage.querySelector('.pack-deck'),closePack=stage.querySelector('#close-pack');
  mountPackTable(stage);
  const t=(en,zh)=>tr(en,zh,doc),localized=project=>localizedProject(project,doc.documentElement?.lang||'en');
  const video=dialog.querySelector('#card-detail-video'),detailTitle=dialog.querySelector('#card-detail-title');
  const status=dialog.querySelector('#card-detail-status'),hint=stage.querySelector('.pack-focus-hint'),closeDetailButton=dialog.querySelector('#close-work');
  const media=dialog.querySelector('.pack-detail-media'),cover=dialog.querySelector('#project-cover');
  const projectInfo=dialog.querySelector('#project-info'),description=dialog.querySelector('#project-description'),projectLink=dialog.querySelector('#project-link');
  // Reopening the pack lands each card at the same position and angle.
  const prints=[
    {color:'#b1d8d0',angle:-7,x:-.45,y:.55},
    {color:'#f0b49c',angle:4,x:-.28,y:-.68},
    {color:'#e6cf87',angle:-4,x:.22,y:.42},
    {color:'#bfd5a0',angle:7,x:.35,y:-.38},
    {color:'#dfadb5',angle:4,x:.35,y:.16},
    {color:'#314b42',angle:-6,x:-.24,y:.62},
    {color:'#314b42',angle:2,x:.14,y:-.42},
    {color:'#314b42',angle:5,x:-.18,y:.44},
    {color:'#314b42',angle:-5,x:-.36,y:-.24}
  ];
  const revealed=clips.flatMap((clip,index)=>clip?[index]:[]);
  let session=null,phase='closed',selected=-1,focused=revealed[0]??-1,videoRevision=0,motion=null,detailOpen=false,paused=false,managingFocus=false;
  const reduce=()=>typeof reduced==='boolean'?reduced:reduced.matches;
  const liveDetail=()=>detailOpen&&dialog.open;
  const resetHover=bindPackHover(trigger,()=>phase==='closed'&&!trigger.disabled&&!reduce());
  function element(tag,className,text){
    const node=doc.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;
  }
  function focus(node){managingFocus=true;node.focus({preventScroll:true});managingFocus=false;}
  const cards=clips.map((clip,index)=>{
    const card=clip?element('button','game-card'):element('div','game-card game-card--back');
    card.style.setProperty('--card-index',index);card.style.setProperty('--card-offset',index-(clips.length-1)/2);
    const print=prints[index%prints.length];
    card.style.setProperty('--card-accent',print.color);
    card.style.setProperty('--rest-angle',print.angle+'deg');
    card.style.setProperty('--land-x',print.x);
    card.style.setProperty('--land-y',print.y);
    if(!clip){card.setAttribute('aria-hidden','true');return card;}
    card.type='button';card.tabIndex=index===focused?0:-1;
    if(clip.name.length>23)card.setAttribute('data-long-title','');
    card.setAttribute('aria-label',(clip.src?'Watch ':'Explore ')+clip.name);card.setAttribute('aria-pressed','false');
    const top=element('span','game-card-top',String(index+1).padStart(2,'0'));
    const art=element('span','game-card-art'),image=element('img','');image.src=clip.cardArt||clip.cover||clip.poster;image.alt='';image.loading='eager';image.fetchPriority='low';image.decoding='async';art.append(image);
    card.append(top,art,element('span','game-card-title',clip.name),element('span','game-card-bottom',clip.src?'WATCH GAMEPLAY':'VIEW PROJECT'));
    card.addEventListener('click',()=>showDetail(index));
    card.addEventListener('focus',()=>setFocusedIndex(index));
    return card;
  });
  deck.replaceChildren(...cards);if(!deck.id)deck.id='game-pack-deck';
  const inspector=bindCardInspector({dialog,deck,cards,clips,reduce,onDetailChange,
    canInspect:()=>phase==='cards'&&!detailOpen&&!doc.hidden,restoreFocus:focusCard});
  trigger.setAttribute('aria-controls',deck.id);dialog.setAttribute('aria-labelledby','card-detail-title');status.setAttribute('aria-live','polite');
  video.muted=true;video.loop=true;video.controls=true;video.playsInline=true;video.preload='metadata';
  function setPhase(value){
    if(value!=='cards')inspector?.close({immediate:true});
    phase=value;stage.dataset.packState=value;stage.setAttribute('aria-busy',String(value==='opening'));
    deck.hidden=value!=='cards';closePack.hidden=value!=='cards';if(hint)hint.hidden=value!=='cards';
    trigger.disabled=value!=='closed';trigger.setAttribute('aria-expanded',String(value!=='closed'));
  }
  const messages={
    'Gameplay video':'实机演示','Loading gameplay…':'正在加载实机演示…',
    'Paused. Use the video controls to continue.':'已暂停，可点击播放器继续。',
    'This video could not load. Use the video controls to retry.':'视频加载失败，可点击播放器重试。',
    'Press play in the video controls to watch.':'点击播放器的播放键观看。'
  };
  let currentStatus='';
  function setStatus(text){currentStatus=text;status.textContent=t(text,messages[text]||text);status.hidden=!text;}
  function clearVideo(){
    videoRevision++;
    if(video.hasAttribute('src')){video.pause();video.removeAttribute('src');video.load();}
    video.removeAttribute('poster');setStatus('');
  }
  function setFocusedIndex(index){
    focused=index;
    revealed.forEach(i=>{cards[i].tabIndex=i===index?0:-1;});
  }
  function focusCard(index,reveal=false){
    if(!clips[index])return;
    const card=cards[index];focus(card);
    if(reveal&&stage.closest?.('[data-flow="scene"]')){
      const box=card.getBoundingClientRect(),view=doc.defaultView;
      const delta=box.top<16?box.top-16:Math.max(0,box.bottom+16-view.innerHeight);
      if(delta)view.scrollBy({top:delta,behavior:'instant'});
    }else if(reveal&&stage.closest?.('[data-flow="document"]')){
      card.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    if(deck.scrollWidth>deck.clientWidth){
      const left=card.offsetLeft,right=left+card.offsetWidth;
      if(left<deck.scrollLeft)deck.scrollLeft=left;
      else if(right>deck.scrollLeft+deck.clientWidth)deck.scrollLeft=right-deck.clientWidth;
    }
  }
  let detailOrigin=null,currentDetail=null;
  function closeDetail(restoreFocus=true){
    if(inspector?.active){inspector.close({restore:restoreFocus,suppress:true});return;}
    if(!detailOpen)return;
    detailOpen=false;clearVideo();if(dialog.open)dialog.close();onDetailChange(false);
    cover?.removeAttribute('src');
    if(restoreFocus&&detailOrigin)focus(detailOrigin);
    else if(restoreFocus&&phase==='cards')focusCard(selected>=0?selected:focused);
    detailOrigin=null;currentDetail=null;
  }
  function showDetail(index,origin=null){
    if(!origin&&phase!=='cards')return;
    if(!origin&&inspector&&clips[index]&&!clips[index].src){inspector.open(index,true);return;}
    openDetail(clips[index],origin,index);
  }
  function showTowerProject(project,origin){
    if(origin)openDetail(project,origin);
  }
  function descriptionParagraph(text){
    const paragraph=element('p','');
    // Itch descriptions include source repositories, manuals and credits.
    for(const part of text.split(/(https?:\/\/[^\s<>()]+)/g)){
      if(!/^https?:\/\//.test(part)){paragraph.append(part);continue;}
      const link=element('a','',part);
      link.href=part;link.target='_blank';link.rel='noopener noreferrer';
      paragraph.append(link);
    }
    return paragraph;
  }
  function writeDetail(){
    const project=localized(currentDetail);
    closeDetailButton.textContent=detailOrigin?t('Back to layer','返回磁带层'):t('Back to cards','返回卡牌');
    const paragraphs=project.description||[];
    description?.replaceChildren(...paragraphs.map(descriptionParagraph));
    if(projectLink){
      projectLink.hidden=!project.url;
      projectLink.textContent=project.itchName&&project.itchName!==project.name?t(project.itchName+' on itch.io','在 itch.io 查看《'+project.itchName+'》'):t('View on itch.io','前往 itch.io');
      if(project.url)projectLink.href=project.url;else projectLink.removeAttribute('href');
    }
    if(projectInfo)projectInfo.hidden=!paragraphs.length&&!project.url;
    detailTitle.textContent=project.name;
    if(project.src)video.setAttribute('aria-label',t(project.name+' gameplay','《'+project.name+'》实机演示'));
  }
  function openDetail(project,origin,cardIndex=-1){
    if(!project||detailOpen||dialog.open)return;
    detailOrigin=origin;currentDetail=project;
    if(cardIndex>=0){
      selected=cardIndex;
      revealed.forEach(i=>cards[i].setAttribute('aria-pressed',String(i===cardIndex)));
    }
    clearVideo();video.hidden=!project.src;
    const art=project.src?null:project.cover||project.cardArt||project.poster;
    if(cover){
      cover.hidden=!art;
      if(art)cover.src=art;else cover.removeAttribute('src');
    }
    if(media)media.hidden=!project.src&&!art;
    writeDetail();
    dialog.dataset.state='detail';dialog.dataset.detailKind=cardIndex>=0&&project.src?'clip':'project';
    dialog.showModal();detailOpen=true;dialog.scrollTop=0;onDetailChange(true);focus(closeDetailButton);
    if(!project.src)return;
    const poster=project.poster||project.cardArt||project.cover;
    if(poster)video.poster=poster;
    video.src=project.src;video.load();
    setStatus('Loading gameplay…');
    const revision=videoRevision;
    const blocked=()=>{if(liveDetail()&&revision===videoRevision)setStatus('Press play in the video controls to watch.');};
    try{Promise.resolve(video.play()).catch(blocked);}catch{blocked();}
  }
  cover?.addEventListener('error',()=>{
    if(cover.naturalWidth)return;
    cover.hidden=true;cover.removeAttribute('src');
    if(media&&video.hidden)media.hidden=true;
  });
  for(const [event,text]of [['playing','Gameplay video'],['waiting','Loading gameplay…'],['pause','Paused. Use the video controls to continue.'],['error','This video could not load. Use the video controls to retry.']])
    video.addEventListener(event,()=>{if(liveDetail()&&video.hasAttribute('src'))setStatus(text);});
  function guardScroll(event){
    if(event.ctrlKey||event.metaKey)return;
    if(phase==='opening'&&session){event.preventDefault();event.stopPropagation();return;}
    if(!liveDetail())return;
    let inside=dialog.contains(event.target);
    if(inside&&event.target===dialog){
      const point=event.touches?.[0]??event,box=dialog.getBoundingClientRect();
      inside=point.clientX>=box.left&&point.clientX<=box.right&&point.clientY>=box.top&&point.clientY<=box.bottom;
    }
    if(!inside){event.preventDefault();event.stopPropagation();}
  }
  function close({restoreFocus=true}={}){
    inspector?.close({immediate:true});
    if(!session)return;
    const previous=session;session=null;previous.abort();closeDetail(false);
    motion?.cancel();motion?.reset?.();motion=null;setPhase('closed');scrollOpening?.reset();
    if(restoreFocus)focus(trigger);
  }
  async function open({focus:focusOnLanding=true}={}){
    if(session||dialog.open||trigger.disabled)return;
    resetHover();const current=new AbortController();session=current;setPhase('opening');
    try{
      const animation=motionFactory({pack:trigger,stage,deck,cards});motion=animation;
      if(reduce()||paused)animation.finish();
      await animation.finished;
      if(session!==current||current.signal.aborted)return;
      setPhase('cards');if(focusOnLanding&&!doc.hidden&&!paused)focusCard(selected>=0?selected:focused);
    }catch(error){
      if(session===current){console.warn('Game pack could not open:',error);close();}
    }
  }
  trigger.addEventListener('click',()=>open());
  closePack.addEventListener('click',()=>{if(phase==='cards')close();});
  closeDetailButton.addEventListener('click',()=>closeDetail());
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeDetail();});
  dialog.addEventListener('close',()=>{if(!dialog.open)closeDetail();});
  for(const name of ['wheel','touchmove']){
    doc.addEventListener(name,guardScroll,{capture:true,passive:false});
    dialog.addEventListener(name,event=>{if(liveDetail())event.stopPropagation();},{passive:true});
  }
  dialog.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(event.key))event.stopPropagation();});
  doc.addEventListener('keydown',event=>{
    if(inspector?.active&&event.key==='Escape'){
      event.preventDefault();event.stopPropagation();inspector.close({restore:true,suppress:true});return;
    }
    if(event.key==='Escape'&&phase!=='closed'&&!detailOpen&&(phase==='opening'||stage.contains(event.target))){
      event.preventDefault();event.stopPropagation();if(phase==='cards')close();return;
    }
    if(session&&phase==='opening'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(event.key)){
      event.preventDefault();event.stopPropagation();
    }
  },true);
  stage.addEventListener('focusin',event=>{if(phase!=='closed'||managingFocus)event.stopPropagation();});
  deck.addEventListener('keydown',event=>{
    if(phase!=='cards'||detailOpen||!revealed.length||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    const last=revealed.length-1;
    let position=revealed.indexOf(focused);
    if(event.key==='Home')position=0;
    else if(event.key==='End')position=last;
    else position=(position+(event.key==='ArrowRight'?1:last))%revealed.length;
    focusCard(revealed[position],true);
  });
  if(typeof reduced!=='boolean')reduced.addEventListener('change',()=>{if(reduce()){resetHover();if(phase==='opening')motion?.finish();}});
  doc.defaultView?.addEventListener('resize',()=>{if(phase==='opening')motion?.finish();});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&phase==='opening')motion?.finish();});
  const scrollOpening=doc.defaultView?.requestAnimationFrame?bindPackScrollOpen({trigger,open,isOpen:()=>phase!=='closed'||dialog.open,canScrollOpen}):null;
  function language(){
    trigger.setAttribute('aria-label',t('Open group projects pack of eight cards','打开装有八张卡牌的团队项目卡包'));
    deck.setAttribute('aria-label',t('Game cards','游戏卡牌'));closePack.textContent=t('Close pack','收起卡包');
    if(hint)hint.textContent=t('Choose a face-up card to explore.','选择一张正面朝上的卡牌查看项目。');
    for(const i of revealed){
      const project=localized(clips[i]),card=cards[i];
      card.setAttribute('aria-label',project.src?t('Watch '+project.name,'观看《'+project.name+'》'):t('Explore '+project.name,'查看《'+project.name+'》'));
      card.querySelector('.game-card-title').textContent=project.name;
      card.querySelector('.game-card-bottom').textContent=project.src?t('WATCH GAMEPLAY','观看演示'):t('VIEW PROJECT','查看项目');
    }
    if(currentDetail)writeDetail();
    inspector?.language();setStatus(currentStatus);
  }
  language();onLanguageChange(language,doc);
  setPhase('closed');setStatus('');
  return {watchLayer:showDetail,showTowerProject,get active(){return phase!=='closed';},get opening(){return phase==='opening';},open,close,update:()=>scrollOpening?.update(),setPaused(value){paused=!!value;scrollOpening?.setPaused(paused);if(paused&&phase==='opening')motion?.finish();}};
}
