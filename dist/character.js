import { createGazeGraph, createGazeState, advanceGazeRoute, sampleGaze, needsGazeBlend } from './gaze-motion.js';
import { renderRatio } from './render-budget.js';
import { loadDragClip, createDragPuppet, drawDragPuppet } from './character-drag.js?v=65';
const rowTypingStart=row=>.04+(row*7%5)*.025+(row*17%11)*.004;

export const fallPlaybackTime=time=>3*time+4*time*time;

export function characterFrame(time, data) {
  return Math.min(data.frames.length - 1, Math.max(0, Math.floor(time * data.fps)));
}

export function gazeDirection(dx, dy, previous = 'neutral') {
  if (Math.hypot(dx, dy) < 40) return 'neutral';
  const names = ['right', 'lowerright', 'down', 'lowerleft', 'left', 'upperleft', 'up', 'upperright'];
  const angle = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2), sector = angle / (Math.PI / 4);
  const old = names.indexOf(previous), distance = Math.abs(sector - old);
  if (old >= 0 && Math.min(distance, 8 - distance) < .62) return previous;
  return names[Math.round(sector) % 8];
}

export function pickIdleAction(previous, random = Math.random()) {
  const choices = ['stretch', 'rest', 'sleep', 'curious', 'right', 'left', 'observe', 'tilt', 'climb', 'emerge'].filter(name => name !== previous);
  return choices[Math.min(choices.length - 1, Math.floor(random * choices.length))];
}

export function pickCharacterPosition(action, previous, random = Math.random()) {
  if (action === 'right') return 1;
  if (action === 'left') return 0;
  const choices=[.82,.9,1],distance=Math.max(...choices.map(position=>Math.abs(position-previous)));
  const positions=choices.filter(position=>Math.abs(position-previous)>=Math.min(.08,distance));
  return positions[Math.min(positions.length - 1, Math.floor(random * positions.length))];
}

export function clipBounds(clip) {
  let min = Infinity, max = 0;
  for (const frame of clip.frames) for (const row of frame) {
    const first = row.search(/\S/);
    if (first >= 0) min = Math.min(min, first);
    max = Math.max(max, row.trimEnd().length);
  }
  return {min:Number.isFinite(min)?min:220, max};
}

export function actionTime(action, elapsed, duration, hold = 0) {
  const end = duration - 1 / 30;
  if (action === 'idle') return end - Math.abs(elapsed % (end * 2) - end);
  const loop = action === 'sleep' ? [.25, 1.55] : action === 'rest' ? [1.1, 3.3] : null;
  if (!loop || elapsed <= loop[1]) return Math.min(elapsed, end);
  // Complete forward/backward cycles before continuing into the source's wake-up or exit.
  const span = loop[1] - loop[0], extension = Math.ceil(hold / (span * 2)) * span * 2;
  if (elapsed < loop[1] + extension) return loop[0] + Math.abs((elapsed - loop[1]) % (span * 2) - span);
  return Math.min(elapsed - extension, end);
}

export function actionDuration(action, duration, hold) {
  const span = action === 'sleep' ? 1.3 : action === 'rest' ? 2.2 : 0;
  return action === 'idle' ? hold : duration + (span ? Math.ceil(hold / (span * 2)) * span * 2 : 0);
}

export function placeCharacter(frame, offset, columns = frame[0].length) {
  return frame.map(row => (offset >= 0 ? ' '.repeat(offset) + row : row.slice(-offset)).padEnd(columns, ' ').slice(0, columns));
}

export function characterViewport(width, height, closeup = false, safeArea) {
  // Enlarge upward from the original lower anchor until the hair reaches the top.
  // Portrait screens limit the 106-column face by width so the close-up stays intact.
  let scale = closeup ? Math.min(height * .955 / (720 * 68 / 74),width*.78/(1280*106/220)) : Math.min(width * .78 / 1280, height * .62 / 720);
  if(!closeup&&safeArea?.left>0)scale=Math.min(scale,Math.max(32,width-safeArea.left-12)/(safeArea.span*1280/220));
  const columns = Math.ceil(width / (1280 * scale / 220));
  const cw = width / columns, ch = cw * (720 / 74) / (1280 / 220);
  return { columns, cw, ch, top: height - ch * 74 - (closeup ? height * .045 : 0) };
}

export function climbViewport(grid,time,motion) {
  const progress=([a,b])=>{const t=Math.max(0,Math.min(1,(time-a)/(b-a)));return t*t*(3-2*t);};
  const reach=progress(motion.reach);
  return {...grid,top:grid.top*(1-reach)-grid.ch*(motion.edgeRows*reach+74*motion.rise*progress(motion.exit))};
}

export function climbGrid(width,height){
  return characterViewport(width,height);
}

export function touchesCharacter(rows, from, to, {cw,ch,top}) {
  const steps=Math.ceil(Math.max(Math.abs(to.x-from.x)/cw,Math.abs(to.y-from.y)/ch)*2);
  for(let i=0;i<=steps;i++) {
    const t=steps?i/steps:0,col=Math.floor((from.x+(to.x-from.x)*t)/cw),row=Math.floor((from.y+(to.y-from.y)*t-top)/ch);
    if(rows[row]?.[col]?.trim())return true;
  }
  return false;
}

export function characterInkBounds(rows,{cw,ch,top}){
  let left=Infinity,right=0,first=-1,last=-1;
  rows.forEach((row,index)=>{
    const start=row.search(/\S/);if(start<0)return;
    left=Math.min(left,start);right=Math.max(right,row.trimEnd().length);
    if(first<0)first=index;last=index;
  });
  return first<0?null:{x:left*cw,y:top+first*ch,width:(right-left)*cw,height:(last-first+1)*ch};
}

export function scatterOffset(cell) {
  const settle=Math.max(0,Math.min(1,(cell.age-.14)/1.8));
  const strength=cell.age<.14?Math.sin(cell.age/.14*Math.PI*.5):Math.pow(1-settle,2)*Math.cos(settle*Math.PI*2);
  return {x:cell.dx*strength,y:cell.dy*strength};
}

export function characterOrigin(action, time, position, columns, rightContact, bounds = {min:0,max:220}, safeLeft = 0) {
  const home = columns - 220;
  let origin;
  if (action === 'peek') origin = home;
  else if (action === 'right') origin = columns - rightContact;
  else if (action === 'intro' || action === 'left') {
    // Extend the existing walk to the viewport edge, only while the feet are moving.
    const p = Math.max(0, Math.min(1, (time - 4.1) / 1.65));
    origin = Math.round(home * (1 - p * p * (3 - 2 * p)));
  } else origin = Math.round(safeLeft+Math.max(0,columns-safeLeft-(bounds.max-bounds.min))*position-bounds.min);
  return safeLeft > 0 && action !== 'left' && action !== 'peek' ? Math.max(Math.ceil(safeLeft - bounds.min), Math.min(columns - bounds.max, origin)) : origin;
}

export function signalRows(rows, state) {
  if (!state?.active) return rows;
  const ramp = '.,:;-=+xX#MW@';
  return rows.map((line, row) => [...line].map((char, col) => {
    if (char === ' ') return char;
    const quality = row / rows.length < state.scan ? state.high : state.low;
    const hash = (row * 197 + col * 83 + state.tick * 43) % 997;
    return hash / 997 < (1 - quality) * .36 ? ramp[(hash + row) % ramp.length] : char;
  }).join(''));
}

const rowEraseTime=(previous,row)=>previous[row]?.trim()?.length ? .15+(row*17%29)/240 : 0;
export function transitionDuration(previous,next) {
  return Math.max(...previous.map((line,row)=>rowEraseTime(previous,row)),...next.map((line,row)=>line.trim()?rowEraseTime(previous,row)+rowTypingStart(row)+.4+(row*37%41)/200:0));
}
export function transitionRows(previous, next, time) {
  return next.map((line, row) => {
    const erase = previous[row]?.trim() ? .12 + (row * 17 % 29) / 240 : 0;
    const duration = .4 + (row * 37 % 41) / 200;
    const deleting = time < erase;
    const source = deleting ? previous[row] : line;
    const progress = deleting ? 1 - Math.max(0, time) / erase : Math.min(1, Math.max(0, (time - rowEraseTime(previous,row) - rowTypingStart(row)) / duration));
    const count = Math.floor(source.replace(/ /g, '').length * progress + 1e-6);
    let written = 0;
    return [...source].map(char => char === ' ' || ++written <= count ? char : ' ').join('');
  });
}

async function loadAsset(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Character asset could not load');
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if (data.columns !== 220 || data.rows !== 74 || data.fps !== 30 || data.width !== 1280 || data.height !== 720) throw new Error('Invalid character dimensions');
  return data;
}

export async function createCharacter(canvas, { paused = false, onPresent = () => {}, onSettled = () => {}, onIntroStart = () => {}, onRelocate = () => {}, onSnap = () => {}, onBounds = () => {}, getSafeLeft = () => 0, canPlay = () => true } = {}) {
  const [data, actions, arc, continuous, left, observe, tilt, diagonal, opposite, climb, fall, recover] = await Promise.all([loadAsset('./character-peek.json.gz'), loadAsset('./character-actions.json.gz'), loadAsset('./character-gaze-arc.json.gz'), loadAsset('./character-gaze-continuous.json.gz'), loadAsset('./character-home.json.gz'), loadAsset('./character-observe.json.gz'), loadAsset('./character-tilt.json.gz'), loadAsset('./character-diagonal.json.gz'), loadAsset('./character-diagonal-opposite.json.gz'), loadAsset('./character-climb.json.gz'),loadAsset('./character-fall.json.gz'),loadAsset('./character-recover.json.gz')]);
  const [snap,dragClip]=await Promise.all([loadAsset('./character-snap.json.gz?v=61'),loadDragClip()]);
  for (const clip of [data, arc, continuous, left, observe, tilt, diagonal, opposite, climb, fall, recover, snap, ...['idle', 'stretch', 'rest', 'right', 'sleep', 'curious'].map(name => actions.clips?.[name])]) {
    if (!clip || clip.fps !== 30 || !Number.isFinite(clip.duration) || clip.duration <= 0 || !Array.isArray(clip.frames) || !clip.frames.length ||
      !clip.frames.every(frame => frame.length === 74 && frame.every(row => typeof row === 'string' && row.length === 220))) throw new Error('Invalid character frames');
  }
  actions.clips.left = {...left, duration:9.8, frames:left.frames.slice(0,294)};
  actions.clips.emerge = {...left, duration:4.1, frames:left.frames.slice(0,123)};
  actions.clips.observe = observe;
  actions.clips.tilt = tilt;
  actions.clips.climb = climb;
  actions.clips.fall = fall;
  actions.clips.recover = recover;
  actions.clips.snap=snap;
  if(!Number.isFinite(snap.hitTime)||snap.hitTime<0||snap.hitTime>=snap.duration)throw new Error('Invalid snap timing');
  if (!['upperright','neutral','lowerleft'].every(name => Number.isFinite(diagonal.poses?.[name]) && diagonal.poses[name] >= 0 && diagonal.poses[name] <= (diagonal.frames.length - 1) / diagonal.fps) || diagonal.poses.upperright >= diagonal.poses.neutral || diagonal.poses.neutral >= diagonal.poses.lowerleft) throw new Error('Invalid diagonal timing');
  const gazeClips = {arc, continuous, diagonal, opposite}, gazeGraph = createGazeGraph(arc, continuous, diagonal, opposite);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const bounds = Object.fromEntries(Object.entries(actions.clips).map(([name, clip]) => [name, clipBounds(clip)]));
  // Keep the same body anchor when a standing character starts or stops looking.
  const standingBounds = [bounds.idle, ...Object.values(gazeClips).map(clipBounds)];
  const gazeBounds = {min:Math.min(...standingBounds.map(box=>box.min)),max:Math.max(...standingBounds.map(box=>box.max))};
  bounds.idle = gazeBounds;
  bounds.intro = clipBounds(data);
  const rightContact = bounds.right.max;
  let action = paused ? 'idle' : 'intro', elapsed = 0, suspended = false, last = performance.now(), previous = '';
  let outgoing = paused?null:data.frames[0], visibleRows = data.frames[0], lastAction = '', hold = 8, signal, presented = false;
  let width = 0, height = 0, position = 0, ripple = [], revision = 0, scatterClock = 0, scrollShift = 0;
  let pointer = null, gazeUntil = 0, looking = false, direction = 'neutral', transitionElapsed = 0;
  let gazeMotion = createGazeState(gazeGraph), pendingDirection = 'neutral', gazeTarget = 'neutral', targetDwell = 0;
  let previousGaze = null;
  let fallAnchor=.75,fallClock=0,fallRest=0,fallFinished=false,introStarted=false,relocationTime=-1,relocationAction='idle',leavingScreen=false;
  let snapAnchor=.75,snapFired=false,interactionBounds=null,occupancyBounds=null,boundsKey='',actionsSinceLeft=2;
  let quickOutgoing=null,quickElapsed=0,quickDuration=.2,settled=false;
  let drag=null,dragReturn=0,dragTyping=0,entranceTime=-1;
  function typePose(duration){quickOutgoing=visibleRows;quickElapsed=0;quickDuration=duration;}
  const fallStartBounds=clipBounds({frames:[fall.frames[0]]});
  const displaced=new Map();
  const firstFrame={intro:65,left:95};
  let revealDuration=2.5;
  const currentClip = () => action === 'intro' ? data : actions.clips[action];
  const sourceElapsed=()=>elapsed+(firstFrame[action]||0)/30;
  const viewport = () => {
    if(action==='climb'){
      const grid=climbGrid(width,height),box=bounds.climb;
      return climbViewport(characterViewport(width,height,false,{left:getSafeLeft({...grid,top:0}),span:box.max-box.min}),elapsed,climb.motion);
    }
    if(action==='fall'||action==='recover')return characterViewport(width,height);
    const closeup=action==='intro'&&sourceElapsed()<5.1,grid=characterViewport(width,height,closeup),box=looking?gazeBounds:bounds[action];
    if(closeup||action==='left')return grid;
    return characterViewport(width,height,closeup,{left:getSafeLeft(grid),span:box.max-box.min});
  };
  const glyphViewport=()=>action==='intro'&&sourceElapsed()<5.1?characterViewport(width,height):viewport();
  const alignedScrollShift=()=>{const {cw}=glyphViewport();return Math.round(scrollShift/cw)*cw;};
  function shiftedBounds(box){
    if(!box)return null;
    const shift=alignedScrollShift(),x=Math.max(0,box.x+shift),right=Math.min(width,box.x+box.width+shift);
    return right>x?{...box,x,width:right-x}:null;
  }
  function originFor(grid, bodyBounds) {
    if(action==='snap')return Math.max(-bodyBounds.min,Math.min(grid.columns-bodyBounds.max,Math.round(snapAnchor*grid.columns-(bodyBounds.min+bodyBounds.max)/2)));
    if(action==='climb')return characterOrigin('climb',elapsed,position,grid.columns,rightContact,bodyBounds,getSafeLeft({...grid,top:0})/grid.cw);
    if(action==='fall')return Math.round(fallAnchor*grid.columns-(fallStartBounds.min+fallStartBounds.max)/2);
    if(action==='recover')return Math.round(fallAnchor*grid.columns-(fallStartBounds.min+fallStartBounds.max)/2+recover.edit.landingColumn-recover.edit.anchorColumn);
    const inset = getSafeLeft(grid);
    return characterOrigin(action === 'intro' ? 'peek' : action, sourceElapsed(), position, grid.columns, rightContact, bodyBounds, inset / grid.cw);
  }
  const sleeping = () => action==='sleep'&&!outgoing&&actionTime(action,elapsed,currentClip().duration,hold)<=1.6;
  const hiddenAbove = () => action==='climb'&&elapsed>=climb.duration;
  function returnFromClimb() {
    changeAction(Math.random()<.5?'intro':'emerge');
    paint();
  }
  function changeAction(name) {
    quickOutgoing=null;
    displaced.clear();
    previousGaze = null;
    outgoing = visibleRows;
    // Relocate through deletion and typing; never slide a stationary pose.
    position = name==='intro'?0:pickCharacterPosition(name, action==='intro'?1:position);
    action = name; elapsed = 0; transitionElapsed = 0; looking = false;
    revealDuration=transitionDuration(outgoing,currentClip().frames[firstFrame[action]||0]);
    hold = name === 'climb' ? 2 + Math.random() : name === 'sleep' ? 7 + Math.random() * 4 : name === 'rest' ? 5 + Math.random() * 3 : 7 + Math.random() * 3;
    if(name==='left')actionsSinceLeft=0;
    else if(!['idle','intro'].includes(name))actionsSinceLeft++;
    if (name !== 'idle') lastAction = name;
  }
  function finishRelocation(animate=true){
    // Reparent only while blank, so the outgoing pose never jumps between coordinate systems.
    relocationTime=.42;previous='';paint();
    relocationTime=-1;onRelocate();changeAction(relocationAction);relocationAction='idle';
    outgoing=animate?Array(74).fill(' '.repeat(viewport().columns)):null;
    resize();
  }
  function relocate({animate=true}={}){
    cancelDrag();
    if(relocationTime>=0||action==='fall'||action==='recover'&&elapsed<recover.duration)return false;
    const box=clipBounds({frames:[visibleRows]}),grid=viewport();
    position=Math.max(0,Math.min(1,(box.min+box.max)/2/grid.columns));
    if(action==='recover')lastAction='recover';
    outgoing=visibleRows;relocationTime=0;looking=false;pointer=null;previousGaze=null;displaced.clear();ripple=[];previous='';
    if(!animate)finishRelocation(false);else paint();
    return true;
  }
  function climbAway(){
    if(leavingScreen)return false;
    cancelDrag();
    leavingScreen=true;
    quickOutgoing=null;
    // Transfer hosts while erased, then climb within the same physical glass.
    relocationAction='climb';outgoing=visibleRows;relocationTime=0;
    looking=false;pointer=null;previousGaze=null;displaced.clear();ripple=[];previous='';
    if(paused)finishRelocation(false);else paint();
    return true;
  }
  function finishSnap(){
    typePose(.2);
    action='idle';elapsed=0;outgoing=null;looking=false;pointer=null;previousGaze=null;lastAction='snap';hold=10;
    const grid=viewport(),left=getSafeLeft(grid)/grid.cw,span=bounds.idle.max-bounds.idle.min;
    position=Math.max(0,Math.min(1,(snapAnchor*grid.columns-left-span/2)/Math.max(1,grid.columns-left-span)));
    previous='';paint();
  }
  function getInteractionBounds(){
    if(entranceTime>=0)return null;
    if(drag)return drag.mode==='held'&&interactionBounds?{...interactionBounds,busy:false}:null;
    return !interactionBounds||outgoing||hiddenAbove()||leavingScreen||relocationTime>=0?null:{...interactionBounds,busy:action==='snap'};
  }
  function finishDrag(name){
    if(!drag)return;
    if(name==='recover'){
      const box=drag.bounds();fallAnchor=Math.max(.25,Math.min(.88,(box.left+box.right)/2/width));
    }
    drag=null;dragReturn=0;entranceTime=-1;visibleRows=Array(74).fill(' '.repeat(viewport().columns));
    changeAction(name);previous='';paint();
  }
  function cancelDrag(){finishDrag('idle');}
  function entrancePoint(){
    const outside={x:width+(dragClip.anchor.x-dragClip.held.bounds.left)*drag.scale+24,y:height*.15};
    const inside={x:width*.7,y:height*.12};
    const mix=(from,to,time)=>{const p=Math.max(0,Math.min(1,time)),t=p*p*(3-2*p);return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};};
    if(entranceTime<.85)return {phase:'exit',body:outside,cursor:mix({x:width*.7,y:height*.28},outside,entranceTime/.85)};
    if(entranceTime<1.1)return {phase:'grab',body:outside,cursor:outside};
    if(entranceTime<2.45){const body=mix(outside,inside,(entranceTime-1.1)/1.35);return {phase:'pull',body,cursor:body};}
    return {phase:'drop',body:inside,cursor:entranceTime<3.05?mix(inside,{x:width+32,y:height*.08},(entranceTime-2.45)/.6):null};
  }
  function beginCursorEntrance(){
    entranceTime=0;dragReturn=0;dragTyping=Infinity;
    drag=createDragPuppet(dragClip,{x:width,y:0},characterViewport(width,height).cw*64/226,height);
    const {body}=entrancePoint();drag.reset(body.x,body.y,drag.scale);drag.grab();paint();
  }
  function paintDrag(){
    ctx.clearRect(0,0,width,height);
    const entrance=entranceTime>=0?entrancePoint():null;
    const {cw,ch}=drawDragPuppet(ctx,drag,{typingTime:dragTyping,grid:characterViewport(width,height),width,height,cursor:entrance?.cursor}),b=drag.bounds();
    const x=Math.max(0,b.left),y=Math.max(0,b.top),right=Math.min(width,b.right),bottom=Math.min(height,b.bottom);
    interactionBounds=drag.mode==='gone'||right<=x||bottom<=y?null:{x,y,width:right-x,height:bottom-y};
    occupancyBounds=interactionBounds;
    canvas.dataset.revision=++revision;canvas.dataset.action=entrance?'cursor-drag':drag.mode==='held'?'drag':'release';
    canvas.dataset.entrancePhase=entrance?.phase??'none';canvas.dataset.entranceCursorX=String(entrance?.cursor?.x??'');canvas.dataset.entranceCursorY=String(entrance?.cursor?.y??'');
    canvas.dataset.dragging=String(!entrance&&drag.mode==='held');canvas.dataset.grabX=String(drag.root.x);canvas.dataset.grabY=String(drag.root.y);
    canvas.dataset.swing=String(drag.angle);canvas.dataset.frame=drag.frame();canvas.dataset.gaze='none';
    canvas.dataset.transition='false';canvas.dataset.quickTyping=String(dragTyping<.3);canvas.dataset.typingTime=String(dragTyping);canvas.dataset.textSide='left';
    canvas.dataset.cellWidth=String(cw);canvas.dataset.cellHeight=String(ch);canvas.dataset.fontSize=String(cw/.6);
    onBounds(getInteractionBounds(),occupancyBounds);
  }
  function paint() {
    if (!width || !height) return;
    if(drag){paintDrag();return;}
    canvas.dataset.dragging='false';
    canvas.dataset.entrancePhase='none';canvas.dataset.entranceCursorX=canvas.dataset.entranceCursorY='';
    // Keep text on the right until the outgoing left-wall ink has been deleted.
    if(action==='left'&&sourceElapsed()>=5.1)canvas.dataset.textSide='right';
    else if(action!=='left'&&(!outgoing||transitionElapsed>=.27))canvas.dataset.textSide='left';
    const {columns, cw, ch, top} = viewport();
    const bodyBounds = looking ? gazeBounds : bounds[action];
    const gazeSample = sampleGaze(gazeMotion, gazeGraph);
    const clip = looking ? gazeClips[gazeSample.source] : currentClip();
    const origin = originFor({columns,cw,ch,top}, bodyBounds);
    const time = looking ? gazeSample.time : actionTime(action,sourceElapsed(),clip.duration,hold);
    // Gaze uses each source frame; other actions retain their stepped animation.
    const frame = characterFrame(time, clip), index = hiddenAbove() ? clip.frames.length-1 : looking||action==='fall'||action==='recover'||action==='snap' ? frame : outgoing ? firstFrame[action]||0 : Math.max(firstFrame[action]||0,Math.floor(frame / 5) * 5);
    const nextGaze = looking ? gazeSample : null;
    // Retype only material seams; continuous turns retain every native source frame.
    if (!outgoing && needsGazeBlend(previousGaze, nextGaze)) typePose(.12);
    previousGaze = nextGaze;
    const quickTime=quickElapsed/quickDuration*1.1;
    const shift=alignedScrollShift();
    const key = `${action}:${hiddenAbove()}:${action==='fall'&&elapsed>=fall.duration}:${columns}:${origin}:${shift}:${looking}:${gazeSample.source}:${gazeSample.route}:${gazeSample.pose}:${direction}:${gazeTarget}:${index}:${outgoing ? Math.floor(transitionElapsed * 60) : ''}:${quickOutgoing?Math.floor(quickElapsed*120):''}:${Math.floor(relocationTime*60)}:${signal?.tick ?? ''}:${displaced.size?Math.floor(scatterClock*30):''}`;
    if (key === previous) return;
    previous = key;
    const incoming = placeCharacter(clip.frames[index], origin, columns);
    visibleRows = relocationTime>=0 ? transitionRows(outgoing,Array(74).fill(' '.repeat(columns)),relocationTime) : outgoing ? transitionRows(outgoing, incoming, transitionElapsed) : quickOutgoing ? transitionRows(quickOutgoing,incoming,quickTime) : incoming;
    const masks=new Map();
    for(const [key,cell]of displaced) {
      if(!visibleRows[cell.row]?.[cell.col]?.trim()){displaced.delete(key);continue;}
      if(!masks.has(cell.row))masks.set(cell.row,new Set());
      masks.get(cell.row).add(cell.col);
    }
    ctx.clearRect(0, 0, width, height);
    // Enlarge the silhouette with more glyphs, keeping the regular character font.
    const glyphGrid=glyphViewport();
    const glyphScale=cw/glyphGrid.cw;
    function drawText(line,x,y,followScroll=true){
      // Move the sampled silhouette by whole screen cells; the canvas and glyph lattice stay fixed.
      if(followScroll)x+=shift;
      if(glyphScale===1){
        const first=Math.max(0,Math.ceil(-x/cw)),last=Math.min(line.length,Math.ceil((width-x)/cw));
        if(last>first)ctx.fillText(line.slice(first,last),x+first*cw,y);
        return;
      }
      const first=Math.max(0,Math.round(x/glyphGrid.cw)),last=Math.min(glyphGrid.columns,Math.round((x+line.length*cw)/glyphGrid.cw));
      let text='';
      for(let col=first;col<last;col++)text+=line[Math.max(0,Math.min(line.length-1,Math.floor(((col+.5)*glyphGrid.cw-x)/cw)))];
      const firstRow=Math.round((y-ch*.5-top)/glyphGrid.ch),lastRow=Math.round((y+ch*.5-top)/glyphGrid.ch);
      for(let row=firstRow;row<lastRow;row++)ctx.fillText(text,first*glyphGrid.cw,top+(row+.5)*glyphGrid.ch);
    }
    ctx.font = `700 ${glyphGrid.cw / .6}px "Courier New",monospace`; ctx.fillStyle = '#f4fbff'; ctx.textBaseline = 'middle';
    // The ring and the pushed glyphs remain in the same phosphor signal.
    for(const cell of ripple) {
      const x=cell.col*cw,y=top+cell.row*ch;
      ctx.globalAlpha=cell.opacity;ctx.fillStyle=['#b9fc9d','#90e7e2','#e8aecf'][cell.colour];
      if(cell.block){ctx.fillRect(x,y,cw,ch);ctx.fillStyle='#0b1435';}
      drawText(cell.char,x,y+ch*.5,false);
    }
    ctx.globalAlpha=1;ctx.fillStyle='#f4fbff';
    signalRows(visibleRows, signal).forEach((line, row) => {
      const mask=masks.get(row);
      drawText(mask?[...line].map((char,col)=>mask.has(col)?' ':char).join(''):line,0,top+(row+.5)*ch);
    });
    ctx.globalAlpha=1;
    if ((outgoing||quickOutgoing)&&relocationTime<0) visibleRows.forEach((line, row) => {
      const writing=outgoing||quickOutgoing,time=outgoing?transitionElapsed:quickTime;
      const end = line.trimEnd().length, rowEnd = rowEraseTime(writing,row) + rowTypingStart(row) + .4 + (row * 37 % 41) / 200;
      if (!end || time > rowEnd) return;
      const start = Math.max(0, end - 3), y = top + row * ch;
      ctx.fillStyle = ['#a8ff8c','#8de8e5','#e9a4c8'][row % 3]; ctx.fillRect(start * cw+shift, y, (end - start) * cw, ch);
      ctx.fillStyle = '#102218'; drawText([...line.slice(start,end)].map((char,i)=>masks.get(row)?.has(start+i)?' ':char).join(''), start * cw, y + ch * .5);
    });
    for(const cell of displaced.values()) {
      const offset=scatterOffset(cell);
      ctx.fillStyle=cell.age<.55?['#b9fc9d','#90e7e2','#e8aecf'][cell.colour]:'#f4fbff';
      drawText(visibleRows[cell.row][cell.col],cell.col*cw+offset.x,top+(cell.row+.5)*ch+offset.y);
    }
    ctx.globalAlpha=1;
    canvas.dataset.revision=++revision;
    canvas.dataset.cellWidth=String(cw);canvas.dataset.cellHeight=String(ch);canvas.dataset.fontSize=String(glyphGrid.cw/.6);
    canvas.dataset.fragments=ripple.length;
    canvas.dataset.displaced=displaced.size;
    canvas.dataset.frame = index;
    canvas.dataset.elapsed = elapsed.toFixed(2);
    canvas.dataset.action = action;
    canvas.dataset.climbPhase = action==='climb'?(hiddenAbove()?'hidden':'climbing'):'none';
    canvas.dataset.exitComplete=String(fallFinished);
    canvas.dataset.recoveryPhase=relocationTime>=0?'relocating':action==='fall'?(fallFinished?'resting':'falling'):action==='recover'?'rising':action==='idle'&&lastAction==='recover'?'recovered':'none';
    canvas.dataset.gaze = looking ? direction : 'none';
    canvas.dataset.gazeSource = looking ? gazeSample.source : 'none';
    canvas.dataset.gazeRoute = looking ? gazeSample.route : 'none';
    canvas.dataset.gazePose = looking ? gazeSample.pose : 'none';
    canvas.dataset.gazeTarget = looking ? gazeTarget : 'none';
    canvas.dataset.transition = String(!!outgoing);
    canvas.dataset.quickTyping=String(!!quickOutgoing);
    canvas.dataset.typingTime=transitionElapsed.toFixed(2);
    canvas.dataset.position = position;
    canvas.dataset.origin = origin;
    canvas.dataset.scrollShift = shift;
    canvas.dataset.columns = columns;
    canvas.dataset.sampleTime = time.toFixed(2);
    canvas.dataset.hold = hold.toFixed(1);
    canvas.dataset.edge = action === 'right' ? 'right' : action === 'left' && time >= 5.75 ? 'left' : 'none';
    canvas.dataset.side = action === 'intro' ? 'right' : action === 'left' ? (time >= 4.1 ? 'left' : 'right') : origin + (bodyBounds.min + bodyBounds.max) / 2 < columns * .5 ? 'left' : 'right';
    interactionBounds=shiftedBounds(characterInkBounds(quickOutgoing?incoming:visibleRows,{cw,ch,top}));
    occupancyBounds=leavingScreen||hiddenAbove()?null:shiftedBounds(characterInkBounds(incoming,{cw,ch,top}));
    const target=getInteractionBounds(),nextBounds=JSON.stringify([target,occupancyBounds,action]);
    if(nextBounds!==boundsKey){boundsKey=nextBounds;onBounds(target,occupancyBounds);}
    if (!presented && !suspended && !document.hidden && !outgoing && visibleRows.some(row => /\S/.test(row))) {
      presented = true;
      onPresent();
    }
    if(!settled&&action==='idle'&&!outgoing&&!quickOutgoing&&!suspended&&!document.hidden){settled=true;onSettled();}
  }
  function resize() {
    displaced.clear();
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio=renderRatio(width,height,devicePixelRatio||1);
    if (outgoing&&visibleRows[0]?.length !== viewport().columns) outgoing=Array(74).fill(' '.repeat(viewport().columns));
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); previous = ''; paint();
  }
  function replay() { drag=null;dragReturn=0;entranceTime=-1;actionsSinceLeft=2;quickOutgoing=null; displaced.clear(); previousGaze = null;leavingScreen=false;relocationAction='idle';fallFinished=false;relocationTime=-1;fallClock=fallRest=0;action = 'intro'; elapsed = 0; outgoing = data.frames[0]; revealDuration=2.5; looking = false; pointer = null; transitionElapsed = 0; lastAction = ''; position = 0; paused = false; presented = false; last = performance.now(); previous = ''; paint(); }
  function tick(now) {
    if (!paused && !suspended && !document.hidden) {
      const dt=Math.max(0,Math.min(.1,(now-last)/1000));scatterClock+=dt;
      if(drag){
        dragTyping+=dt;
        if(entranceTime>=0){
          entranceTime+=dt;
          const {body,phase}=entrancePoint();
          if(drag.mode==='held'){
            drag.move(body.x,body.y);
            if(phase==='drop'){drag.release();drag.root.vy=height*.6;}
          }
        }
        drag.advance(dt);
        if(drag.mode==='falling'&&(drag.bounds().top>height+12||drag.releaseTime>3))drag.mode='gone';
        if(drag.mode==='gone')dragReturn+=dt;
        if(dragReturn>=.65){
          const next=entranceTime>=0?'recover':['recover','emerge','intro','cursor-drag'][Math.floor(Math.random()*4)];
          if(next==='cursor-drag')beginCursorEntrance();else finishDrag(next);
        }else paint();
        last=now;requestAnimationFrame(tick);return;
      }
      if(quickOutgoing){quickElapsed+=dt;if(quickElapsed>=quickDuration){quickOutgoing=null;previous='';}}
      if(relocationTime>=0){
        relocationTime+=dt;if(relocationTime>=.42)finishRelocation();else paint();
        last=now;requestAnimationFrame(tick);return;
      }
      for(const [key,cell]of displaced){cell.age+=dt;if(cell.age>=1.94)displaced.delete(key);}
      const rate = action === 'intro' ? 1.15 : action==='climb'&&leavingScreen?1.75:action==='recover' ? recover.settings.speed : ['idle','rest','sleep','climb','fall','snap'].includes(action) ? 1 : 1.25;
      if(outgoing){
        transitionElapsed+=dt;
        if(transitionElapsed>=revealDuration){outgoing=null;previous='';}
      }else if(action==='snap'||canPlay()){
        if(action==='intro'&&!introStarted&&dt>0){introStarted=true;onIntroStart();}
        if(action==='fall'){fallClock+=dt;elapsed=fallPlaybackTime(fallClock);if(fallFinished)fallRest+=dt;}
        else elapsed+=dt*rate;
      }
      if(action==='snap'){
        paint();
        if(!snapFired&&elapsed>=snap.hitTime){snapFired=true;onSnap();}
        if(elapsed>=snap.duration)finishSnap();
        last=now;requestAnimationFrame(tick);return;
      }
      if(action==='fall'){
        elapsed=Math.min(elapsed,fall.duration);fallFinished=elapsed>=fall.duration;
        if(fallRest>=1.2){action='recover';elapsed=0;previous='';}
      }
      else if(action==='recover'&&elapsed>=recover.duration){
        relocate();
      }
      else if (action === 'climb') { if(leavingScreen)elapsed=Math.min(elapsed,climb.duration);else if(elapsed>=climb.duration+hold)returnFromClimb(); }
      else if (action === 'idle' && elapsed >= hold) changeAction(lastAction?(actionsSinceLeft>=3?'left':pickIdleAction(lastAction)):'climb');
      // Interrupt the entry before its settling pose; the typed transition supplies the exit.
      else if (action !== 'idle' && sourceElapsed() >= actionDuration(action, currentClip().duration, hold)) changeAction('idle');
      // Let the existing idle complete first; mouse movement never extends or interrupts an activity.
      const shouldLook = action === 'idle' && elapsed >= currentClip().duration && !!pointer && gazeUntil - scatterClock > (looking ? 0 : 1.5);
      if (shouldLook && !looking) {
        looking = true; gazeMotion = createGazeState(gazeGraph);
        direction = pendingDirection = gazeTarget = 'neutral'; targetDwell = 0;
      }
      if (looking && width && height) {
        const {columns, cw, ch, top} = viewport();
        const origin = originFor({columns,cw,ch,top}, gazeBounds);
        direction = shouldLook ? gazeDirection(pointer.x - alignedScrollShift() - (origin + 110) * cw, pointer.y - (top + 24 * ch), direction) : 'neutral';
        if (direction !== pendingDirection) { pendingDirection = direction; targetDwell = 0; }
        targetDwell += dt;
        // Crossing the face on the way to another sector is not a request to reset to front.
        if (!shouldLook || targetDwell >= (direction === 'neutral' ? .25 : .18)) gazeTarget = direction;
        gazeMotion = advanceGazeRoute(gazeMotion, gazeTarget, dt, gazeGraph);
        if (!shouldLook && sampleGaze(gazeMotion, gazeGraph).pose === 'neutral') looking = false;
      }
      paint();
    }
    last = now; requestAnimationFrame(tick);
  }
  new ResizeObserver(resize).observe(canvas); resize(); requestAnimationFrame(tick);
  return {
    replay,
    getInteractionBounds,
    get scriptedEntrance(){return entranceTime>=0;},
    getOccupancyBounds:()=>occupancyBounds,
    beginDrag(point){
      const box=getInteractionBounds();
      if(!box||box.busy||drag||paused||suspended||document.hidden||!Number.isFinite(point.x)||!Number.isFinite(point.y))return false;
      // Match the ordinary pose's head width, excluding the cloth stretched above it.
      drag=createDragPuppet(dragClip,point,characterViewport(width,height).cw*64/226,height);dragReturn=0;dragTyping=0;
      outgoing=null;quickOutgoing=null;looking=false;pointer=null;previousGaze=null;displaced.clear();ripple=[];
      last=performance.now();paint();return true;
    },
    moveDrag(point){if(entranceTime<0&&drag?.mode==='held')drag.move(point.x,point.y);},
    releaseDrag(){if(entranceTime<0&&drag?.mode==='held'){drag.release();last=performance.now();paint();}},
    cancelDrag,
    snap(){
      const box=getInteractionBounds();
      if(!box||box.busy||drag||paused||suspended||document.hidden)return false;
      snapAnchor=(box.x+box.width/2-alignedScrollShift())/width;snapFired=false;
      typePose(.2);
      action='snap';elapsed=0;outgoing=null;transitionElapsed=0;looking=false;pointer=null;previousGaze=null;
      displaced.clear();ripple=[];previous='';last=performance.now();paint();return true;
    },
    cancelSnap(){if(action==='snap')finishSnap();},
    relocate,
    climbAway,
    restoreHome(){
      if(leavingScreen){leavingScreen=false;relocationAction='idle';if(action==='climb'&&relocationTime<0)changeAction('idle');return;}
      if(!introStarted&&!presented&&action!=='fall'&&action!=='recover')replay();
    },
    get exitComplete(){return fallFinished;},
    fallLeft(){
      if(action==='fall'||action==='recover')return;
      cancelDrag();
      quickOutgoing=null;
      const box=clipBounds({frames:[visibleRows]}),grid=viewport();
      fallAnchor=box.max>box.min?Math.max(.25,Math.min(.88,(box.min+box.max)*.5*grid.cw/width)):.76;
      displaced.clear();ripple=[];previousGaze=null;outgoing=null;looking=false;pointer=null;
      action='fall';elapsed=fallClock=fallRest=0;fallFinished=false;relocationTime=-1;transitionElapsed=0;previous='';last=performance.now();paint();
    },
    reappear() {
      if(leavingScreen||!hiddenAbove()||paused||suspended||document.hidden)return false;
      returnFromClimb();return true;
    },
    getViewport: viewport,
    setScrollShift(value){
      if(!Number.isFinite(value)||scrollShift===value)return;
      scrollShift=value;if(!drag)paint();
    },
    lookAt(point) {
      if (!point) { pointer = null; return; }
      if (point && (!Number.isFinite(point.x) || !Number.isFinite(point.y))) return;
      if (paused || suspended || drag) return;
      pointer = point; gazeUntil = scatterClock + 4;
    },
    setRipple(cells) {
      if(drag)return;
      ripple=cells;
      const {cw,ch,columns}=viewport(),scrollColumns=Math.round(alignedScrollShift()/cw);
      for(const cell of cells) {
        if(!cell.head||cell.opacity<.15)continue;
        for(let row=cell.row-1;row<=cell.row+1;row++)for(let col=cell.col-scrollColumns-1;col<=cell.col-scrollColumns+1;col++) {
          // Keep at least 60% of the source glyphs anchored, even after repeated clicks.
          if(!visibleRows[row]?.[col]?.trim()||(row*37+col*17)%5>=2)continue;
          const key=row*columns+col,old=displaced.get(key);
          if(old||displaced.size>=300)continue;
          const spread=.65+((row*11+col*7)%13)/26;
          displaced.set(key,{row,col,age:0,colour:cell.colour,dx:cell.dx*cw*6*spread,dy:cell.dy*ch*4*spread});
        }
      }
      previous='';paint();
    },
    touch(from,to) {
      if(drag)return false;
      const shift=alignedScrollShift();
      if(!sleeping()||!touchesCharacter(visibleRows,{...from,x:from.x-shift},{...to,x:to.x-shift},viewport()))return false;
      return this.wake();
    },
    getSleepBounds() {
      if(drag||!sleeping())return null;
      const ink=visibleRows.map(row=>({left:row.search(/\S/),right:row.trimEnd().length})),first=ink.findIndex(row=>row.left>=0),bottom=ink.findLastIndex(row=>row.left>=0);
      if(first<0)return null;
      const {cw,ch,top}=viewport(),left=Math.min(...ink.filter(row=>row.left>=0).map(row=>row.left)),right=Math.max(...ink.map(row=>row.right));
      return shiftedBounds({x:left*cw,y:top+first*ch,width:(right-left)*cw,height:(bottom-first+1)*ch});
    },
    wake() {
      if(!this.getSleepBounds())return false;
      hold=0;elapsed=2.6;outgoing=null;previous='';paint();return true;
    },
    setSignal(value) { signal = value; previous = ''; paint(); },
    setPaused(value) { paused = value; last = performance.now(); },
    suspend(value) { suspended = value; last = performance.now(); }
  };
}
