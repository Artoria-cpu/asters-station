import { scatterOffset } from './character.js';
import { rowTypingStart } from './typing-cursors.js?v=64';

const padding = 10, duration = 2.5;
const clamp = value => Math.max(0, Math.min(1, value));
const defaultCycleFonts = ['Syne,Arial,sans-serif', 'Barlow,Arial,sans-serif', 'Georgia,serif', 'Arial,sans-serif', '"Courier New",monospace'];

function titleCoordinates(corners, width, height) {
  const [a, b, c, d] = corners.map(corner => corner.getBoundingClientRect());
  const dx1 = b.left - c.left, dx2 = d.left - c.left, dx3 = a.left - b.left + c.left - d.left;
  const dy1 = b.top - c.top, dy2 = d.top - c.top, dy3 = a.top - b.top + c.top - d.top;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < 1e-6) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / determinant, h = (dx1 * dy3 - dx3 * dy1) / determinant;
  const ax = b.left - a.left + g * b.left, bx = d.left - a.left + h * d.left;
  const ay = b.top - a.top + g * b.top, by = d.top - a.top + h * d.top;
  return {project(x,y){
    const u=x/width,v=y/height,z=1+g*u+h*v;
    return {x:(a.left+ax*u+bx*v)/z,y:(a.top+ay*u+by*v)/z};
  },local(x, y) {
    const xx = ax - x * g, xy = bx - x * h, yx = ay - y * g, yy = by - y * h;
    const divisor = xx * yy - xy * yx;
    return {x: ((x - a.left) * yy - xy * (y - a.top)) / divisor * width,
      y: (xx * (y - a.top) - (x - a.left) * yx) / divisor * height};
  }};
}

export function createAsciiTitle(canvas, heading, {reduced = false, compact = false, speed = 1, onCursors = null, avoidCharacter = false, colourTyping = false, repeatEvery = 0, fontCycle = false} = {}) {
  const bleed=avoidCharacter?220:0;
  const cycleFonts=fontCycle?[...new Set((Array.isArray(fontCycle.fonts)?fontCycle.fonts:defaultCycleFonts).filter(font=>typeof font==='string'&&font.trim()))]:[];
  const cycleInterval=Math.max(100,Number(fontCycle?.interval)||1000);
  let cellWidth = compact ? 2 : 3, cellHeight = compact ? 3 : 5, fontSize=cellHeight;
  const ctx = canvas.getContext('2d'), mask = document.createElement('canvas'), ink = mask.getContext('2d');
  if (!ctx || !ink) return {complete:true,reveal() {}, retype() {}, refresh() {}, reset() {}, setPaused() {}, setActive() {}, setReduced() {}, setGrid() {}, setRipple() {}, setObstacle() {}};
  let rows = [], width = 0, height = 0, columns = 0, elapsed = 0, revealed = false, ready = false;
  let paused = false, active = true, request = 0, last = 0, flightSeed=0,repeatTimer=0,fontTimer=0,fontIndex=0;
  let glyphs = new Map();
  const avoiding=new Map();let avoidanceMoving=false,obstacleKey='';
  const displaced = new Map(), corners = Array.from({length: 4}, () => {
    const corner = document.createElement('i');
    corner.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;pointer-events:none;transform:none';
    corner.setAttribute('aria-hidden', 'true'); heading.append(corner); return corner;
  });
  const visibleCount = (row, count) => Math.floor(count * (reduced ? 1 : clamp((elapsed - rowTypingStart(row)) / (1.13 + (row * 19 % 17) * .018))));

  function paint() {
    ctx.clearRect(-bleed, -bleed, width+bleed*2, height+bleed*2);
    let count = 0,following=0;
    const cursorsActive=onCursors&&revealed&&ready&&active&&!paused&&!reduced&&!document.hidden&&elapsed<duration;
    if (revealed && ready) {
      ctx.font = `700 ${fontSize}px "Courier New",monospace`; ctx.textBaseline = 'middle';
      for (const {row, cells} of rows) {
        const visible = visibleCount(row, cells.length);
        for (let i = 0; i < visible; i++) {
          const cell = cells[i], detour=avoiding.get(cell); ctx.fillStyle = cell.colour; ctx.globalAlpha = cell.opacity*(detour?.alpha??1);
          const moving = displaced.get(cell), offset = moving ? scatterOffset(moving) : {x: 0, y: 0};
          const x=cell.x+offset.x+(detour?.x??0),y=cell.y+offset.y+(detour?.y??0);
          if(colourTyping&&!reduced&&visible<cells.length&&i>=visible-3){
            ctx.fillStyle=['#a8ff8c','#8de8e5','#e9a4c8'][row%3];ctx.fillRect(x,y,cellWidth,cellHeight);ctx.fillStyle='#102218';
          }
          ctx.fillText(cell.char,x,y+cellHeight/2); count++;
        }
        if(cursorsActive&&elapsed>=rowTypingStart(row)&&visible<cells.length){
          // Once landed, share the glyph canvas so lens and 3D projection cannot separate the caret.
          const cell=cells[Math.max(0,visible-1)];
          const detour=avoiding.get(cell),moving=displaced.get(cell),offset=moving?scatterOffset(moving):{x:0,y:0};
          ctx.globalAlpha=detour?.alpha??1;ctx.fillStyle=['#b9fc9d','#90e7e2','#e8aecf'][row%3];
          ctx.fillRect(cell.x+(visible?cellWidth:0)+offset.x+(detour?.x??0),cell.y+offset.y+(detour?.y??0),Math.min(4,cellWidth),cellHeight);following++;
        }
      }
      ctx.globalAlpha = 1;
    }
    canvas.dataset.glyphs = String(count);
    canvas.dataset.following=String(following);
    canvas.dataset.cellWidth=String(cellWidth);canvas.dataset.cellHeight=String(cellHeight);canvas.dataset.fontSize=String(fontSize);
    canvas.dataset.displaced = String(displaced.size);
    canvas.dataset.avoiding=String(avoiding.size);
    if(cycleFonts.length)canvas.dataset.font=cycleFonts[fontIndex];
    canvas.dataset.phase = !revealed ? 'waiting' : elapsed >= duration || reduced ? 'done' : 'typing';
    if(onCursors){
      const projection=cursorsActive&&rows.some(({row})=>elapsed<rowTypingStart(row))?titleCoordinates(corners,width,height):null;
      onCursors(projection?rows.flatMap(({row,cells})=>{
        if(elapsed>=rowTypingStart(row))return [];
        const cell=cells[0],caretWidth=Math.min(4,cellWidth);
        const corners=[[0,0],[caretWidth,0],[caretWidth,cellHeight],[0,cellHeight]].map(([x,y])=>projection.project(cell.x+x,cell.y+y));
        return [{row,time:elapsed,seed:flightSeed,
          target:corners[0],corners}];
      }):[]);
    }
  }

  function sync() {
    const running = ready && revealed && !reduced && !paused && active && !document.hidden && (elapsed < duration || displaced.size > 0 || avoidanceMoving);
    if (!running && request) { cancelAnimationFrame(request); request = 0; }
    if (running && !request) { last = performance.now(); request = requestAnimationFrame(tick); }
    const settled=ready&&revealed&&elapsed>=duration&&!reduced&&!paused&&active&&!document.hidden&&!avoiding.size&&!displaced.size;
    const canRepeat=repeatEvery>0&&!cycleFonts.length&&settled;
    if(!canRepeat&&repeatTimer){clearTimeout(repeatTimer);repeatTimer=0;}
    if(canRepeat&&!repeatTimer)repeatTimer=setTimeout(()=>{
      repeatTimer=0;elapsed=0;flightSeed++;paint();sync();
    },repeatEvery*1000);
    const canCycle=cycleFonts.length>1&&settled;
    if(!canCycle&&fontTimer){clearTimeout(fontTimer);fontTimer=0;}
    if(canCycle&&!fontTimer)fontTimer=setTimeout(()=>{
      fontTimer=0;fontIndex=(fontIndex+1)%cycleFonts.length;rebuild();
    },cycleInterval);
  }
  function tick(now) {
    request = 0;
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000));
    elapsed = Math.min(duration, elapsed + dt*speed);
    for (const [cell, movement] of displaced) { movement.age += dt; if (movement.age >= 1.94) displaced.delete(cell); }
    avoidanceMoving=false;
    for(const [cell,detour]of avoiding){
      detour.age+=dt;
      if(detour.phase==='flying'){
        const t=detour.age,fade=clamp((t/detour.life-.4)/.6);
        detour.x=detour.vx*t;detour.y=detour.vy*t+28*t*t;
        detour.alpha=1-fade*fade*(3-2*fade);
        if(t>=detour.life){detour.phase='hidden';detour.alpha=0;}
      }
      if(detour.phase==='hidden'&&!detour.blocked){
        detour.phase='returning';detour.age=-detour.delay;detour.x=detour.y=0;
      }
      if(detour.phase==='returning'){
        detour.alpha=clamp(detour.age/.3);
        if(detour.alpha===1){avoiding.delete(cell);continue;}
      }
      if(detour.phase!=='hidden')avoidanceMoving=true;
    }
    paint(); sync();
  }

  function rebuild() {
    if (!ready || !heading.offsetWidth || !heading.offsetHeight) return;
    width = heading.offsetWidth + padding * 2; height = heading.offsetHeight + padding * 2;
    displaced.clear();
    avoiding.clear();avoidanceMoving=false;obstacleKey='';
    [[0, 0], [width, 0], [width, height], [0, height]].forEach(([x, y], index) => {
      corners[index].style.left = `${x - padding}px`; corners[index].style.top = `${y - padding}px`;
    });
    const drawWidth=width+bleed*2,drawHeight=height+bleed*2;
    const ratio = Math.min(devicePixelRatio || 1, 2,Math.sqrt(2400000/(drawWidth*drawHeight)));
    canvas.style.width = `${drawWidth}px`; canvas.style.height = `${drawHeight}px`;
    canvas.style.left = canvas.style.top = `${-padding-bleed}px`;
    canvas.width = Math.ceil(drawWidth * ratio); canvas.height = Math.ceil(drawHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, bleed*ratio, bleed*ratio);
    mask.width = width; mask.height = height; columns=Math.floor(width/cellWidth);
    const cells = new Map();
    for (const run of heading.querySelectorAll('[data-ascii-run],[data-ascii-shape]')) {
      let x = padding, y = padding, element = run;
      // Layout offsets remain valid while the heading is projected into the scroll scene.
      while (element && element !== heading) { x += element.offsetLeft; y += element.offsetTop; element = element.offsetParent; }
      const style = getComputedStyle(run), size = parseFloat(style.fontSize);
      ink.clearRect(0, 0, width, height);
      const family=cycleFonts[fontIndex]??style.fontFamily;
      ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${family}`;
      ink.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      ink.textBaseline = 'alphabetic'; ink.fillStyle = '#fff';
      if(run.dataset?.asciiShape==='arrow'){
        const w=run.offsetWidth,h=run.offsetHeight;
        ink.beginPath();ink.moveTo(x,y+h*.32);ink.lineTo(x+w*.68,y+h*.32);ink.lineTo(x+w*.68,y);
        ink.lineTo(x+w,y+h*.5);ink.lineTo(x+w*.68,y+h);ink.lineTo(x+w*.68,y+h*.68);ink.lineTo(x,y+h*.68);ink.closePath();ink.fill();
      }else{
        let metrics = ink.measureText(run.textContent);
        if(cycleFonts.length){
          // Keep the DOM line boxes fixed; only the sampled letter shapes change.
          const boxWidth=Math.min(run.offsetWidth||heading.offsetWidth,heading.offsetWidth),boxHeight=run.offsetHeight;
          const boxX=Math.max(padding,Math.min(x,width-padding-boxWidth));
          const ascent=metrics.actualBoundingBoxAscent??metrics.fontBoundingBoxAscent??size*.8;
          const descent=metrics.actualBoundingBoxDescent??metrics.fontBoundingBoxDescent??size*.2;
          const measuredWidth=Math.max(metrics.width||0,(metrics.actualBoundingBoxLeft||0)+(metrics.actualBoundingBoxRight||0));
          const scale=Math.min(1,boxWidth/Math.max(1,measuredWidth),boxHeight/Math.max(1,ascent+descent));
          if(scale<1){
            ink.font=`${style.fontStyle} ${style.fontWeight} ${size*scale}px ${family}`;
            ink.letterSpacing=style.letterSpacing==='normal'?'0px':`${parseFloat(style.letterSpacing)*scale||0}px`;
            metrics=ink.measureText(run.textContent);
          }
          const left=metrics.actualBoundingBoxLeft||0,right=metrics.actualBoundingBoxRight??metrics.width??boxWidth;
          const top=metrics.actualBoundingBoxAscent??metrics.fontBoundingBoxAscent??size*scale*.8;
          const bottom=metrics.actualBoundingBoxDescent??metrics.fontBoundingBoxDescent??size*scale*.2;
          ink.fillText(run.textContent,boxX+(boxWidth-left-right)/2+left,y+(boxHeight-top-bottom)/2+top);
        }else{
          const ascent=metrics.fontBoundingBoxAscent??size*.8,descent=metrics.fontBoundingBoxDescent??size*.2;
          ink.fillText(run.textContent,x,y+(run.offsetHeight-ascent-descent)/2+ascent);
        }
      }
      const pixels = ink.getImageData(0, 0, width, height).data;
      const colour = run.closest('.hero-category') ? '#f2f7ff' : '#fffbea';
      for (let row = 0; (row+1)*cellHeight <= height; row++) for (let col = 0; col < columns; col++) {
        const top=row*cellHeight,left=col*cellWidth;
        const x0=Math.floor(left),x1=Math.ceil(left+cellWidth),y0=Math.floor(top),y1=Math.ceil(top+cellHeight);
        let alpha = 0;
        for (let py=y0;py<y1;py++) for (let px=x0;px<x1;px++) alpha += pixels[(py*width+px)*4+3];
        const coverage = alpha / ((x1-x0)*(y1-y0)*255);
        if (coverage < .16) continue;
        const key = row * columns + col;
        if ((cells.get(key)?.coverage ?? 0) >= coverage) continue;
        const char = coverage < .45 ? '.:+*'[Math.min(3, Math.floor(coverage * 8))] : 'MW#%@*'[(col * 13 + row * 7) % 6];
        cells.set(key, {x: left, y: top, row, char, colour, coverage, opacity: .72 + coverage * .28});
      }
    }
    const grouped = new Map();
    for (const cell of cells.values()) {
      if (!grouped.has(cell.row)) grouped.set(cell.row, []);
      grouped.get(cell.row).push(cell);
    }
    rows = [...grouped].map(([row, cells]) => {
      cells.sort((a, b) => a.x - b.x).forEach((cell, index) => { cell.index = index; cell.rowLength = cells.length; });
      return {row, cells};
    });
    glyphs = cells;
    paint(); sync();
  }

  function setRipple(cells, viewport) {
    if (!cells.length || !ready || !revealed || reduced || paused || !active || document.hidden) return;
    const {cw, ch, top, width: sourceWidth, height: sourceHeight, sourceRect: rect} = viewport ?? {};
    if (!(cw > 0 && ch > 0 && sourceWidth > 0 && sourceHeight > 0 && rect?.width > 0 && rect.height > 0)) return;
    // Zero-size corners capture the actual CSS 3D projection, including ancestor scroll transforms.
    const local = titleCoordinates(corners, width, height)?.local;
    if (!local) return;
    // Both layers are distorted together after projection; contact stays in their shared source space.
    const project = (x, y) => local(rect.left + x / sourceWidth * rect.width, rect.top + y / sourceHeight * rect.height);
    for (const wave of cells) {
      if (!wave.head || wave.opacity < .15) continue;
      const x = (wave.col + .5) * cw, y = top + (wave.row + .5) * ch, point = project(x, y);
      if (!Number.isFinite(point.x + point.y) || point.x < -20 || point.y < -20 || point.x > width + 20 || point.y > height + 20) continue;
      const right = project(x + cw * .8, y), bottom = project(x, y + ch * .8);
      const rx = Math.min(15, Math.max(cellWidth, Math.abs(right.x - point.x) + Math.abs(bottom.x - point.x)));
      const ry = Math.min(15, Math.max(cellHeight, Math.abs(right.y - point.y) + Math.abs(bottom.y - point.y)));
      const tip = project(x + wave.dx * cw * 2, y + wave.dy * ch * 2);
      const length = Math.hypot(tip.x - point.x, tip.y - point.y);
      if (!Number.isFinite(length) || length < .01) continue;
      for (let row = Math.max(0, Math.floor((point.y - ry) / cellHeight)); row <= Math.min(height / cellHeight, (point.y + ry) / cellHeight); row++) {
        for (let col = Math.max(0, Math.floor((point.x - rx) / cellWidth)); col <= Math.min(width / cellWidth, (point.x + rx) / cellWidth); col++) {
          const glyph = glyphs.get(row * columns + col);
          if (!glyph || (row * 37 + col * 17) % 5 >= 2 || displaced.has(glyph) || displaced.size >= glyphs.size * .3) continue;
          if (glyph.index >= visibleCount(row, glyph.rowLength) || ((glyph.x + cellWidth / 2 - point.x) / rx) ** 2 + ((glyph.y + cellHeight / 2 - point.y) / ry) ** 2 > 1.4) continue;
          const force = Math.min(9, length * .7) / length * (.7 + (row * 11 + col * 7) % 7 / 20);
          displaced.set(glyph, {age: 0, dx: (tip.x - point.x) * force, dy: (tip.y - point.y) * force});
        }
      }
    }
    sync();
  }

  function setObstacle(box,side=''){
    if(!avoidCharacter||!ready||!revealed||paused||reduced||document.hidden)return;
    const local=box?titleCoordinates(corners,width,height)?.local:null;
    const points=local?[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>local(x,y)):[];
    const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x));
    const top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
    const obstacle=points.length&&Number.isFinite(left+right+top+bottom)?{x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2+12,ry:(bottom-top)/2+12}:null;
    const key=JSON.stringify([obstacle,side]);if(key===obstacleKey)return;obstacleKey=key;
    for(const cell of glyphs.values()){
      const dx=obstacle?(cell.x+cellWidth/2-obstacle.x)/obstacle.rx:Infinity,dy=obstacle?(cell.y+cellHeight/2-obstacle.y)/obstacle.ry:Infinity;
      const blocked=Math.hypot(dx,dy)<1.08&&cell.index<visibleCount(cell.row,cell.rowLength);
      const prior=avoiding.get(cell);
      if(blocked&&(!prior||prior.phase==='returning')){
        const col=Math.round(cell.x/cellWidth),seed=(cell.row*197+col*83)%997;
        const angle=(side==='left'?Math.PI:Math.atan2(dy,dx))+(seed/997-.5)*2;
        const velocity=140+(seed*23%997)/997*180;
        avoiding.set(cell,{x:0,y:0,alpha:1,age:0,phase:'flying',blocked:true,
          vx:Math.cos(angle)*velocity,vy:Math.sin(angle)*velocity,life:.85+(seed*41%997)/997*.6,delay:(seed*13%997)/997*.32});
        avoidanceMoving=true;
      }else if(prior){
        prior.blocked=blocked;
        if(!blocked||prior.phase!=='hidden')avoidanceMoving=true;
      }
    }
    sync();
  }

  new ResizeObserver(rebuild).observe(heading);
  document.addEventListener('visibilitychange', ()=>{if(onCursors)paint();sync();});
  Promise.resolve(document.fonts?.ready).then(() => { ready = true; rebuild(); });
  paint();
  return {
    get complete(){return ready&&revealed&&(reduced||elapsed>=duration);},
    reveal(immediate=false) { if (revealed) return; revealed = true; flightSeed++; if (reduced||immediate) elapsed = duration; paint(); sync(); },
    refresh:rebuild,
    retype() { revealed=true;elapsed=reduced?duration:0;fontIndex=0;flightSeed++;rebuild();paint();sync(); },
    reset() { revealed = false; elapsed = 0; displaced.clear();avoiding.clear();avoidanceMoving=false;obstacleKey='';const changed=fontIndex!==0;fontIndex=0;if(changed)rebuild();else paint();sync(); },
    setPaused(value) { if(paused===value)return;paused = value; if(onCursors)paint(); sync(); },
    setActive(value) { active = value; if(onCursors)paint(); sync(); },
    setReduced(value) { reduced = value; if (value) { displaced.clear();avoiding.clear();avoidanceMoving=false;obstacleKey=''; if (revealed) elapsed = duration; paint(); } sync(); },
    setGrid({cw,ch}) {
      if(!Number.isFinite(cw+ch)||cw<=0||ch<=0||cellWidth===cw&&cellHeight===ch&&fontSize===cw/.6)return;
      cellWidth=cw;cellHeight=ch;fontSize=cw/.6;rebuild();
    },
    setRipple,setObstacle
  };
}
