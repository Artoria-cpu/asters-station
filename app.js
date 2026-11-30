import {initLanguageControls,onLanguageChange,tr} from './site-language.js';
import {initAboutLanguage} from './about-language.js';
import { createAsciiTitle } from './ascii-title.js?v=80';
import { initScreenLens, setScreenLens, screenContentPoint, screenSourcePoint, screenLensPoint } from './screen-lens.js';
import { createCharacter, characterViewport } from './character.js?v=72';
import { bindCharacterDrag } from './character-drag.js?v=65';
import { createCrt } from './crt.js?v=45';
import { createGamePack } from './game-pack.js?v=126';
import { packCards } from './pack-projects.js?v=116';
import { mountPackFoil } from './pack-foil.js?v=94';
import { createPackAssembly } from './game-pack-assembly.js?v=95';
import { createGamesImpact } from './games-impact.js?v=115';
import { createGamesSequence } from './games-sequence.js?v=119';
import { createGameTower } from './game-tower.js?v=129';
import { createTowerCatalog } from './tower-catalog.js';
import { itchProjects } from './itch-projects.js?v=3';
import { initScrollScene } from './scroll-scene.js?v=120';
import { initTypeReveal } from './type-reveal.js?v=64';
import { createAsciiBoot } from './ascii-boot.js?v=119';
import { createSignalRipple } from './signal-ripple.js';
import { createScreenCursor } from './screen-cursor.js?v=40';
import { createScreenVideo, screenClips } from './screen-video.js?v=105';
import { createSnapSound } from './snap-sound.js?v=105';
import { characterTargetBounds } from './character-target.js';
import { createAsciiTransition } from './ascii-transition.js';
import { createTypingCursors } from './typing-cursors.js?v=64';
import { initScreenExit, SCREEN_PAGE_TRAVEL } from './screen-exit.js?v=123';
import { createAchievement } from './achievement.js';
import { characterSurface, ROOM_NEAR_DISTANCE } from './room-motion.js?v=74';

initLanguageControls(document);
initAboutLanguage(document);

const monitor = document.getElementById('monitor'), source = document.getElementById('character');
const motion = document.getElementById('motion'), power = document.getElementById('power');
const refresh = document.getElementById('refresh-screen'), dialog = document.getElementById('work-dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const discoveryAchievement=createAchievement(document.getElementById('discovery-achievement'),document.getElementById('achievement-sound'));
const glass = document.getElementById('screen-glass');
const snapSound=createSnapSound(document.getElementById('finger-snap'));
const soundNote=document.getElementById('screen-sound-note');
let soundOnlyClick=false;
const screenVideo=createScreenVideo(document.getElementById('screen-video'),document.getElementById('top'),document.getElementById('background-music'),document.getElementById('current-game'),()=>{
  soundNote.hidden=true;gameTitle.retype();sync();
},{audioContext:()=>snapSound.runningContext,onBlocked:()=>{soundNote.hidden=false;},onReady:()=>{soundNote.hidden=true;}});
const characterTrigger=document.getElementById('character-trigger');
const startPrompt=document.getElementById('screen-start');
const screenAbout=document.getElementById('screen-about');
const screenExplorePrompt=screenAbout.querySelector('.screen-explore-prompt');
for(const event of ['pointerdown','pointerup','keydown','touchend','click'])addEventListener(event,event=>{
  if(!event.isTrusted)return;
  const soundOnly=!soundNote.hidden&&event.target?.closest?.('#top');
  if(event.type==='pointerdown')soundOnlyClick=!!soundOnly;
  if(event.type==='click'&&(soundOnly||soundOnlyClick)){
    soundOnlyClick=false;
    if(event.target?.closest?.('#top')){event.stopPropagation();snapSound.play();}
  }
  snapSound.prepare();screenVideo.prepare();
},true);
let glassWidth=glass.clientWidth,glassHeight=glass.clientHeight,screenPageShift=0;
new ResizeObserver(()=>{glassWidth=glass.clientWidth;glassHeight=glass.clientHeight;character?.setScrollShift(-screenPageShift*glassWidth*.5);}).observe(glass);
initScreenLens();
const lensStrength = document.getElementById('lens-strength'), lensRadius = document.getElementById('lens-radius');
let lensUpdatePending = false;
function updateLens() {
  document.getElementById('lens-strength-value').value = `${lensStrength.value}%`;
  document.getElementById('lens-radius-value').value = `${lensRadius.value}%`;
  if (lensUpdatePending) return;
  lensUpdatePending = true;
  requestAnimationFrame(() => {
    lensUpdatePending = false;
    setScreenLens({strength: Number(lensStrength.value) / 100, radius: Number(lensRadius.value) / 100});
    initScreenLens();
    updateCharacterTarget(character?.getInteractionBounds());
  });
}
lensStrength.addEventListener('input', updateLens);
lensRadius.addEventListener('input', updateLens);
document.getElementById('lens-reset').addEventListener('click', () => {
  lensStrength.value = '30'; lensRadius.value = '100'; updateLens();
});
const flightCanvas=document.createElement('canvas');
flightCanvas.id='typing-cursors';flightCanvas.setAttribute('aria-hidden','true');document.body.append(flightCanvas);
const typingCursors=createTypingCursors(flightCanvas);
function heroCursors(key,flights){
  const rect=glass.getBoundingClientRect();
  const project=point=>{
    const p=reduced.matches?{x:point.x-rect.left,y:point.y-rect.top}:screenLensPoint(point.x-rect.left,point.y-rect.top,rect.width,rect.height);
    return {x:p.x+rect.left,y:p.y+rect.top};
  };
  typingCursors.set(key,flights.map(flight=>{
    return {...flight,target:project(flight.target),corners:flight.corners?.map(project)};
  }));
}
const typing = initTypeReveal({onCursors:(key,flights)=>typingCursors.set(key,flights),canReveal:()=>!transitioning});
const title = createAsciiTitle(document.getElementById('ascii-title'), document.querySelector('.screen-title h1'), {reduced:reduced.matches,avoidCharacter:true,onCursors:flights=>heroCursors('title',flights)});
const gameTitle=createAsciiTitle(document.getElementById('current-game-ascii'),document.querySelector('.current-game-copy'),{reduced:reduced.matches,compact:true,colourTyping:true,onCursors:flights=>heroCursors('game',flights)});
const profileTexts=[
  createAsciiTitle(document.getElementById('screen-about-ascii'),document.getElementById('screen-about-title'),{reduced:reduced.matches,speed:2.6,colourTyping:true,fontCycle:true,onCursors:flights=>heroCursors('profile',flights)}),
  createAsciiTitle(document.getElementById('screen-explore-ascii'),screenExplorePrompt,{reduced:reduced.matches,speed:2.4,colourTyping:true})
];
const titles = [title];
const startText=createAsciiTitle(document.getElementById('screen-start-ascii'),document.querySelector('.screen-start-copy'),{reduced:reduced.matches,colourTyping:true});
let character, crt, housing, environment, tubeCounter, gamesSequence, gamePack, gameTower, videoPlaying=false, boot, booting = true, characterPresented = false, paused = reduced.matches, on = true, away = false;
let transitioning=false,departing=false,profileActive=false,profileTyping=false,promptReady=false;
let dragInput,manualSnapPending=false;
const characterLayer=document.createElement('div');characterLayer.id='character-layer';characterLayer.hidden=true;characterLayer.dataset.surface='screen';glass.append(characterLayer);
let companionAttached=false,characterInRange=true;
function attachCompanion(){
  if(companionAttached)return;
  companionAttached=true;characterLayer.hidden=false;
  characterLayer.append(source,document.getElementById('crt-output'));
  document.body.classList.add('has-companion');sync();
}
let hardwareView={distance:reduced.matches?1:ROOM_NEAR_DISTANCE,progress:0,travel:0};
const pointerCanvas=document.createElement('canvas');
pointerCanvas.id='screen-cursor';pointerCanvas.setAttribute('aria-hidden','true');document.body.append(pointerCanvas);
const screenCursor=createScreenCursor(pointerCanvas,{
  getScreenViewport:()=>glass.getBoundingClientRect(),canAnimate:()=>!paused&&!reduced.matches
});
const transitionCanvas=document.createElement('canvas');
transitionCanvas.id='ascii-transition';transitionCanvas.hidden=true;transitionCanvas.setAttribute('aria-hidden','true');document.body.append(transitionCanvas);
const navigationTransition=createAsciiTransition(transitionCanvas,{
  canAnimate:()=>!paused&&!reduced.matches,onActive(value){transitioning=value;sync();if(!value)typing.replayVisible();}
});
function entryReady(){return !on||(!booting&&promptReady);}
function sync() {
  document.documentElement.toggleAttribute('data-screen-entering',!entryReady());
  if(paused||!on||away||dialog.open||booting||transitioning||departing||!characterInRange||document.hidden){
    dragInput?.cancel();
    if(!character?.scriptedEntrance||away||transitioning||departing||!characterInRange)character?.cancelDrag();
  }
  monitor.classList.toggle('is-paused', paused || away || !on || dialog.open);
  monitor.classList.toggle('is-off', !on);
  document.body.classList.toggle('is-off', !on);
  document.getElementById('display-content').inert = !on;
  document.body.classList.toggle('motion-paused', paused || away&&!companionAttached || !on || dialog.open);
  character?.setPaused(paused); character?.suspend(!characterInRange || !on || dialog.open || booting || transitioning);
  characterLayer.hidden=!characterInRange||!companionAttached||!on||dialog.open||booting||transitioning;
  boot?.setPaused(paused || !on || away || dialog.open);
  titles.forEach(text => { text.setPaused(paused); text.setActive(on && !away && !dialog.open && !booting && !transitioning && !departing && !profileActive); });
  profileTexts.forEach(text=>{text.setPaused(paused);text.setActive(profileTyping&&on&&!away&&!dialog.open&&!booting&&!transitioning);if(profileTyping)text.reveal(paused);});
  startPrompt.hidden=!promptReady||screenVideo.hasVideo||!on||away||dialog.open||booting||transitioning||departing||profileActive;
  startText.setPaused(paused);startText.setActive(!startPrompt.hidden);if(!startPrompt.hidden)startText.reveal(paused);
  gameTitle.setPaused(paused);gameTitle.setActive(screenVideo.hasVideo&&on&&!away&&!dialog.open&&!booting&&!transitioning&&!document.hidden);
  crt?.setPaused(paused); crt?.setActive(characterInRange && on && !dialog.open);
  housing?.setPower(on); housing?.setActive(!away && !dialog.open);
  environment?.setPower(on);environment?.setActive(!away&&!dialog.open);
  gameTower?.update(hardwareView,paused);
  gamesSequence?.setPaused(paused||transitioning||dialog.open||document.hidden);
  gamePack?.setPaused((paused&&!reduced.matches)||transitioning||document.hidden||booting);
  screenCursor.setActive(on&&!away&&!dialog.open&&!booting&&!transitioning&&!departing);
  screenVideo.setActive(on&&!paused&&(hardwareView.heroVisible??!away)&&!dialog.open&&!booting&&!transitioning&&!document.hidden);
  syncTubeCounter();
  if(!on||away||dialog.open||transitioning||document.hidden){character?.cancelSnap();snapSound.stop();}
  updateCharacterTarget(character?.getInteractionBounds());
  motion.setAttribute('aria-pressed', String(paused)); motion.setAttribute('aria-label', paused ? tr('Play animation','播放动画') : tr('Pause animation','暂停动画'));
  document.getElementById('motion-symbol').textContent = paused ? '▷' : 'Ⅱ';
  document.getElementById('motion-label').textContent = paused ? tr('Play','播放') : tr('Pause','暂停');
  power.setAttribute('aria-pressed', String(on)); power.setAttribute('aria-label', on ? tr('Turn off display','关闭屏幕') : tr('Turn on display','打开屏幕'));
  document.getElementById('power-label').textContent = on ? tr('Turn off display','关闭屏幕') : tr('Turn on display','打开屏幕');
  motion.disabled = refresh.disabled = !on || !character;
}
onLanguageChange(()=>{
  for(const copy of [startText,...profileTexts])copy.refresh();
  sync();
});
document.addEventListener('visibilitychange',sync);
motion.addEventListener('click', () => { paused = !paused; sync(); });
refresh.addEventListener('click', () => { paused = false; crt?.refresh(); sync(); });
power.addEventListener('click', () => {
  on = !on;
  if (on) { paused = reduced.matches; booting = true; boot?.play(); crt?.refresh(); }
  sync();
});
reduced.addEventListener('change', event => { paused = event.matches; crt?.setReduced(event.matches); boot?.setReduced(event.matches); [...titles,...profileTexts,startText,gameTitle].forEach(text=>text.setReduced(event.matches)); if(event.matches&&character){characterPresented=promptReady=true;titles.forEach(text=>text.reveal());} sync(); });
const screenExit=initScreenExit({
  secondPage:true,
  entryReady,
  instantPages:()=>paused||reduced.matches,
  onPin:value=>document.documentElement.toggleAttribute('data-screen-pinned',value),
  beforeLeave:prepareScreenExit,
  burstSeconds:.045,
  pageScale:()=>scrollScene.pageScale(),
  limitPageStep:delta=>gamePack?.opening?0:scrollScene.limitPageStep(delta),
  enabled:()=>on&&!dialog.open&&!transitioning,
  isPaused:()=>paused||!on||dialog.open||booting||transitioning,
  isLocked:()=>transitioning||!!dragInput?.active||gamePack?.opening,
  onStart(){if(!paused&&!reduced.matches){attachCompanion();character?.fallLeft();}},
  canFinish:()=>!!character?.exitComplete,
  onUpdate(shift,phase){
    screenPageShift=shift;
    const progress=shift/SCREEN_PAGE_TRAVEL,profile=shift>0&&phase!=='clear';
    if(shift>0)attachCompanion();
    character?.setScrollShift(-shift*glassWidth*.5);
    const content=document.getElementById('display-content');
    content.style.transform=`translate3d(${-shift*100}%,0,0)`;
    document.querySelector('.screen-title').style.opacity=String(Math.max(0,1-progress*3));
    screenAbout.style.transform=`translate3d(${(SCREEN_PAGE_TRAVEL-shift)*100}%,0,0)`;
    screenAbout.style.opacity=String(Math.min(1,progress*3));
    screenAbout.hidden=!profile;
    screenAbout.inert=!profile;
    screenAbout.setAttribute('aria-hidden',String(!profile));
    document.documentElement.style.setProperty('--departure-x',`${-shift*glassWidth}px`);
    document.body.dataset.departure=phase;
    const next=['falling','sliding','clear'].includes(phase),typingNow=profile&&progress>=.2;
    if(profileActive!==profile)profileTexts.forEach(text=>text.reset());
    if(departing!==next||profileActive!==profile||profileTyping!==typingNow){departing=next;profileActive=profile;profileTyping=typingNow;sync();}
  },
  onReset(){character?.restoreHome();}
});
const scrollScene=initScrollScene(visible => { away = !visible; sync(); },(event,link,navigate)=>{
  if(navigationTransition.active)return true;
  if(link.hash==='#top'){
    if(gamePack?.active)gamePack.close({restoreFocus:false});
    navigate(true);screenExit.reset();return true;
  }
  if(away||!on){screenExit.skip();return false;}
  const rect=link.getBoundingClientRect();
  const point=(event.detail?{x:event.clientX,y:event.clientY}:{x:rect.left+rect.width/2,y:rect.top+rect.height/2});
  screenExit.prepare(()=>navigationTransition.play(point,()=>{screenExit.skip();navigate(true);}));return true;
},view=>{
  const leaving=view.progress>0||view.travel>0;
  if(leaving&&hardwareView.progress===0&&hardwareView.travel===0)character?.climbAway();
  if(!leaving&&(hardwareView.progress>0||hardwareView.travel>0))character?.restoreHome();
  hardwareView=view;environment?.setView(view);document.body.classList.toggle('room-revealed',view.progress>.3||view.travel>0);
  screenExplorePrompt.style.opacity=String(Math.max(0,1-view.progress/.08));
  document.body.classList.toggle('page-on-light',view.headerOnLight);
  gameTower?.update(view,paused);gamesSequence?.update(view);
  gamePack?.update(view);
  syncTubeCounter();
  const surface=characterSurface(view,innerHeight),inRange=surface!==null;
  if(characterInRange!==inRange){characterInRange=inRange;sync();}
  screenVideo.setActive(on&&!paused&&view.heroVisible&&!dialog.open&&!booting&&!transitioning&&!document.hidden);
},{
  wheel:(delta,fresh)=>gameTower?.browseWheel(delta,fresh),
  spin:value=>gameTower?.spin(value),
  packOpening:()=>gamePack?.opening,
  reveal(value){
    if(value!=null&&value<1&&gamePack?.active&&!gamePack.opening)gamePack.close({restoreFocus:false});
    gamesSequence?.setPackReveal(value);
  }
});
boot = createAsciiBoot(document.getElementById('ascii-boot'), {
  start:!(location.hash && location.hash !== '#top'),
  onReveal() { booting=false; titles.forEach(text=>text.reveal()); if(!reduced.matches)character?.restoreHome(); else if(character)characterPresented=true; sync(); }
});
createSignalRipple(source, {
  getViewport:()=>character?.getViewport(),
  onFrame(cells) {
    character?.setRipple(cells);
    const width=source.clientWidth,height=source.clientHeight;
    titles.forEach(text=>text.setRipple(cells,{...(character?.getViewport()??characterViewport(width,height)),width,height,sourceRect:source.getBoundingClientRect()}));
  },
  onReach:(from,to)=>character?.touch(from,to),isActive:()=>!!character&&promptReady&&on&&!paused&&!away&&!dialog.open&&!booting&&!transitioning&&!departing,
  getLensViewport:()=>reduced.matches?null:glass.getBoundingClientRect()
});
function canClickCharacter(){return promptReady&&on&&!away&&!dialog.open&&!booting&&!transitioning&&!departing&&!document.hidden;}
function syncCharacterHighlight(){crt?.setHighlighted(!characterTrigger.hidden&&characterTrigger.matches(':hover,:focus-visible'));}
for(const event of ['pointerenter','pointerleave','focus','blur'])characterTrigger.addEventListener(event,syncCharacterHighlight);
function updateCharacterTarget(bounds,occupancy=character?.getOccupancyBounds()??bounds){
  const grid=characterViewport(glassWidth,glassHeight);
  [...titles,...profileTexts,startText].forEach(text=>text.setGrid({cw:grid.cw/2,ch:grid.ch/2}));
  if(occupancy&&canClickCharacter()){
    const rect=source.getBoundingClientRect(),sx=rect.width/source.clientWidth,sy=rect.height/source.clientHeight;
    const clientBox=box=>({x:rect.left+box.x*sx,y:rect.top+box.y*sy,width:box.width*sx,height:box.height*sy});
    const side=source.dataset.action==='left'?'left':'';
    title.setObstacle(clientBox(occupancy),side);
  }else{title.setObstacle(null);}
  bounds=characterTargetBounds(bounds,glassWidth,glassHeight,reduced.matches);
  const available=(!!bounds||!!dragInput?.active)&&canClickCharacter();
  characterTrigger.hidden=!available;
  characterTrigger.disabled=!available||!!bounds?.busy;
  document.getElementById('next-background').disabled=!canClickCharacter()||!!dragInput?.active||source.dataset.action==='snap';
  syncCharacterHighlight();
  if(!available||!bounds)return;
  characterTrigger.style.left=`${bounds.x}px`;characterTrigger.style.top=`${Math.max(0,bounds.y)}px`;
  characterTrigger.style.width=`${bounds.width}px`;characterTrigger.style.height=`${bounds.height}px`;
  characterTrigger.setAttribute('aria-busy',String(bounds.busy));
}
function showClip(animate){
  screenVideo.next(animate);
  snapSound.play();
  discoveryAchievement.unlock();
}
function snapImpact(){
  if(!manualSnapPending)return;
  manualSnapPending=false;
  if(canClickCharacter())showClip(!paused&&!reduced.matches);
}
function prepareScreenExit(){
  if(on&&!away&&!dialog.open&&!transitioning&&!document.hidden&&!screenVideo.hasVideo){
    manualSnapPending=false;
    showClip(false);
    if(promptReady&&!paused&&!reduced.matches&&source.dataset.action!=='snap')character?.snap();
  }
  return true;
}
function activateScreen(){
  if(!canClickCharacter()||dragInput?.active||source.dataset.action==='snap')return false;
  snapSound.prepare();screenVideo.prepare();
  manualSnapPending=true;
  if(paused||reduced.matches||!character?.snap())snapImpact();
  return true;
}
dragInput=bindCharacterDrag(characterTrigger,{
  point:event=>screenContentPoint(event.clientX,event.clientY,source.getBoundingClientRect(),source.clientWidth,source.clientHeight,reduced.matches?null:glass.getBoundingClientRect()),
  canStart:()=>canClickCharacter()&&!paused&&!!character?.getInteractionBounds()&&!character.getInteractionBounds().busy,
  begin:point=>character.beginDrag(point),move:point=>character.moveDrag(point),
  end:()=>character.releaseDrag(),cancel:()=>character?.cancelDrag(),
  onActive:value=>{characterTrigger.classList.toggle('is-dragging',value);}
});
addEventListener('blur',()=>dragInput.cancel());
document.getElementById('next-background').addEventListener('click',activateScreen);
characterTrigger.addEventListener('click',event=>{if(!event.defaultPrevented)activateScreen();});
document.getElementById('top').addEventListener('click',event=>{
  if(event.defaultPrevented||event.button>0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  if(!glass.contains(event.target)||event.target.closest('a,button,summary,input'))return;
  activateScreen();
});
document.getElementById('top').addEventListener('pointermove',event=>{
  if(companionAttached||event.pointerType==='touch'||!on||paused||away||dialog.open||booting||departing)return;
  const rect=source.getBoundingClientRect();
  if(rect.width&&rect.height)character?.lookAt(screenContentPoint(event.clientX,event.clientY,rect,source.clientWidth,source.clientHeight,reduced.matches?null:glass.getBoundingClientRect()));
});
document.getElementById('top').addEventListener('pointerleave',()=>{if(!companionAttached||characterLayer.dataset.surface==='screen')character?.lookAt(null);});
addEventListener('pointermove',event=>{
  if(characterLayer.hidden||event.pointerType==='touch'||paused)return;
  const rect=source.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom){character?.lookAt(null);return;}
  character?.lookAt(screenContentPoint(event.clientX,event.clientY,rect,source.clientWidth,source.clientHeight,reduced.matches?null:glass.getBoundingClientRect()));
});
const displayMenu = document.getElementById('display-menu');
const menuPanel = document.getElementById('display-menu-panel');
displayMenu.addEventListener('toggle', () => {
  // Native top-layer controls keep their visible and clickable positions aligned outside the optical filter.
  if (displayMenu.open) {
    const rect = displayMenu.getBoundingClientRect();
    menuPanel.style.top = `${rect.bottom + 10}px`;
    menuPanel.style.right = `${innerWidth - rect.right}px`;
    menuPanel.showPopover();
  } else menuPanel.hidePopover();
});
menuPanel.addEventListener('toggle', event => { if (event.newState === 'closed') displayMenu.open = false; });
document.addEventListener('pointerdown', event => { if (!displayMenu.contains(event.target)) displayMenu.open = false; });
displayMenu.addEventListener('keydown', event => { if (event.key === 'Escape') { displayMenu.open = false; displayMenu.querySelector('summary').focus(); } });
displayMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { displayMenu.open = false; }));
const frame = document.querySelector('.monitor-frame'), housingCanvas = document.createElement('canvas');
housingCanvas.className = 'monitor-model-canvas'; frame.append(housingCanvas);
import('./monitor-model.js').then(({createMonitorModel}) => {
  housing = createMonitorModel(housingCanvas, frame); sync();
}).catch(error => console.warn('Using display housing fallback:', error));
import('./hardware-environment.js?v=105').then(({createHardwareEnvironment})=>{
  environment=createHardwareEnvironment(document.getElementById('top'),{onCounterReady:ready=>tubeCounter?.setModelReady(ready)});environment.setView(hardwareView);sync();
}).catch(error=>console.warn('Hardware environment unavailable:',error));
function syncTubeCounter(){
  const inView=hardwareView.heroVisible??!away;
  document.getElementById('tube-counter').hidden=!inView;
  const video=document.getElementById('screen-video');
  const visible=on&&!booting&&!transitioning&&!dialog.open&&inView&&!document.hidden;
  const state={index:screenVideo.index+1,total:screenClips.length,lit:videoPlaying&&visible&&!video.paused&&document.getElementById('top').classList.contains('video-background')};
  tubeCounter?.setState(state);environment?.setCounterState?.(state);
  tubeCounter?.setActive(!document.hidden&&inView);
}
for(const event of ['playing','pause','emptied','error','waiting','ended'])document.getElementById('screen-video').addEventListener(event,()=>{videoPlaying=event==='playing';syncTubeCounter();});
import('./tube-counter.js?v=72').then(({createTubeCounter})=>{
  tubeCounter=createTubeCounter(document.getElementById('tube-counter-canvas'),document.getElementById('tube-counter'));tubeCounter.setModelReady(!!environment?.counterReady);syncTubeCounter();
}).catch(error=>console.warn('Video counter unavailable:',error));

const gamesSection=document.getElementById('games'),packTrigger=document.getElementById('open-pack');
mountPackFoil(packTrigger);
gamePack=createGamePack({
  trigger:packTrigger,
  stage:document.getElementById('game-pack-stage'),
  dialog, clips:packCards, reduced,
  canScrollOpen:()=>document.getElementById('games').dataset.assembly==='ready'&&on&&!booting&&!transitioning,
  onDetailChange(){sync();}
});
const gamesImpact=createGamesImpact(document.getElementById('games-title'),reduced);
const towerProjects=createTowerCatalog(screenClips,itchProjects);
gameTower=createGameTower(document.getElementById('game-tower'),towerProjects,reduced,
  (project,button)=>gamePack.showTowerProject(project,button),gamesImpact.art);
const packAssembly=createPackAssembly({section:gamesSection,trigger:packTrigger,reduced});
let previousTearProgress;
gamesSequence=createGamesSequence(gamesSection,reduced,(room,progress)=>{
  gamesImpact.update(progress.title,room.curvature,room.towerDeparture);
  packAssembly.update(room,progress);
  // Crossing the tear mark starts a timed deal, even with a tiny wheel step.
  const crossed=previousTearProgress===0&&progress.open>0;
  previousTearProgress=progress.open;
  if(crossed&&!reduced.matches&&room.section==='games'&&!packTrigger.disabled&&!dialog.open&&on&&!booting&&!transitioning){
    gamePack.open({focus:false});
  }
});
gamesSequence.update(hardwareView);
gamePack.update(hardwareView);
sync();
try {
  character = await createCharacter(source, {paused,canPlay:()=>companionAttached||title.complete,onRelocate:attachCompanion,onBounds:updateCharacterTarget,onSnap:snapImpact,onSettled(){promptReady=true;sync();},onPresent(){characterPresented=true;titles.forEach(text=>text.reveal());if(reduced.matches)promptReady=true;}});
  character.setScrollShift(-screenPageShift*glassWidth*.5);
  if(hardwareView.progress>0||hardwareView.travel>0)character.climbAway();
  crt = createCrt(source, document.getElementById('crt-output'), document.getElementById('top'), {reduced:reduced.matches,onSignal:state => character.setSignal(state)});
  document.getElementById('boot-status').hidden = true; sync();
  if(!booting)titles.forEach(text=>text.reveal());
} catch (error) {
  console.error('Character unavailable:', error);
  const status=document.getElementById('boot-status');
  const setStatus=()=>{status.textContent=tr('Character signal unavailable. Projects and descriptions are still available.','角色信号暂时中断，仍可以浏览作品和介绍。');};
  setStatus();onLanguageChange(setStatus);
  characterPresented=promptReady=true; titles.forEach(text=>text.reveal());sync();
}
