// Games tower HUD: the readouts, depth scale, monitor frame and background marks around the 3D stack.
// It only adds DOM around the tower's own controls and follows what game-tower.js writes into them,
// so the tower keeps working unchanged if this file is not loaded.
import {screenClips} from './screen-video.js?v=105';
import {itchProjects} from './itch-projects.js?v=3';
import {createTowerCatalog} from './tower-catalog.js';
import {tr,onLanguageChange} from './site-language.js';
import {localizedProject} from './project-language.js';
import {gameLabels} from './games-language.js';
const root=document.getElementById('game-tower');
if(root){
  initHud(root);initDetail(root,createTowerCatalog(screenClips,itchProjects));initEnd(root);
  const language=()=>gameLabels(root,[
    ['.hud-word span:first-child','INDIE','独立'],['.hud-word span:last-child','PROJECTS','项目'],
    ['.hud-tag','INDIE PROJECTS','独立项目'],['.tower-preview .hud-chip','PREVIEW','预览'],
    ['.hud-brief-more span','Hover for details','悬停查看详情'],['.hud-sheet-full','Full details','完整详情'],
    ['.hud-sheet-media','Open full project details','打开完整项目详情','aria-label'],
    ['.hud-sheet-itch','Open on itch.io','在 itch.io 打开','aria-label'],
    ['.hud-sheet-text','Project notes','项目笔记','aria-label'],['.hud-sheet-text > .hud-sheet-label','About','项目简介'],
    ['.hud-sheet-controls .hud-sheet-label','Controls','操作方式'],['.hud-sheet-scroll span','Scroll for more ','滚动查看更多 ','first'],
    ['.hud-end-tag','END OF STACK','已到顶层'],['.hud-end-text','Click for the next section','点击进入下一节']
  ]);
  language();onLanguageChange(language);
}

function initHud(root){
  const q=s=>root.querySelector(s);
  const layout=q('.tower-layout'),readout=q('.tower-readout'),number=q('[data-tower-number]'),name=q('[data-tower-name]');
  const total=q('[data-tower-total]'),nav=q('.tower-nav'),range=q('[data-tower-range]'),side=q('.tower-side'),preview=q('[data-tower-watch]');
  if(!layout||!readout||!number||!name||!nav||!range||!side||!preview)return;
  const make=(tag,cls,html='')=>{const n=document.createElement(tag);if(cls)n.className=cls;n.innerHTML=html;return n;};
  const barcode=(w,seed)=>{let x=0,s='',r=seed;while(x<w){r=(r*9301+49297)%233280;const b=1+r%3;s+=`<rect x="${x}" width="${b}" height="14"/>`;x+=b+1+(r>>3)%3;}return `<svg class="hud-bars" viewBox="0 0 ${w} 14" aria-hidden="true">${s}</svg>`;};
  root.classList.add('has-hud');
  // How far the chapter sits in from the screen edges, so the gauge and the panels can reach the edges.
  const gutter=()=>root.style.setProperty('--hud-gutter',`${Math.max(0,layout.getBoundingClientRect().left).toFixed(1)}px`);
  gutter();addEventListener('resize',gutter);new ResizeObserver(gutter).observe(layout);

  // Background: only a floor under the stack, a square grid laid back in perspective with the stack's shadow on it.
  // The curled sheet and the dark around it stay as they are.
  const deco=make('div','hud-deco','<div class="hud-word"><span>INDIE</span><span>PROJECTS</span></div>'+
    '<div class="hud-floor"><span class="hud-floor-grid"></span><span class="hud-disc"></span></div>');
  deco.setAttribute('aria-hidden','true');
  layout.prepend(deco);

  // Left: a tag row, the counter set inside one cobalt block, and the name.
  const head=make('p','hud-head',`<span class="hud-tag">INDIE PROJECTS</span>${barcode(40,3)}<span class="hud-code">L<b data-hud-code>01</b></span><i class="hud-dot"></i>`);
  head.setAttribute('aria-hidden','true');
  readout.prepend(head);
  // The slider becomes a depth gauge: one tick per layer, every fifth one longer.
  const scale=make('span','hud-scale');scale.setAttribute('aria-hidden','true');
  range.before(scale);
  const rail=make('span','hud-rail');rail.append(range,scale);
  nav.insertBefore(rail,nav.querySelector('[data-tower-prev]'));

  // Right: a display strip and the project preview.
  const strip=make('p','hud-strip','<span class="hud-rec"><i></i><b data-hud-mode>REC</b></span><span><b data-hud-kind>CLIP</b> <b data-hud-clip>01</b></span><span class="hud-time" data-hud-time>00:00:00</span>');
  strip.setAttribute('aria-hidden','true');
  side.prepend(strip);
  for(const cls of ['hud-frame','hud-scan'])preview.append(make('i',cls));
  preview.append(make('i','hud-chip','PREVIEW'),make('i','hud-play'),make('i','hud-ribbon','PLAYABLE'));
  // The preview's own label is kept for screen readers only; the brief below it says what the project is.
  preview.querySelector(':scope > span')?.classList.add('hud-sr');


  const set=(sel,text)=>{for(const n of root.querySelectorAll(sel))if(n.textContent!==text)n.textContent=text;};
  let ticks=-1;
  function drawTicks(){
    const max=Number(range.max)||1;if(max===ticks)return;ticks=max;
    scale.innerHTML=Array.from({length:max},(_,i)=>`<i style="--at:${(max>1?1-i/(max-1):0).toFixed(4)}"${i%5===0||i===max-1?' class="major"':''}></i>`).join('');
  }
  function sync(){
    drawTicks();
    const n=number.textContent.trim()||'01';
    const project=preview.dataset.kind==='project';
    number.dataset.ghost=n;
    set('[data-hud-code]',n);set('[data-hud-clip]',n);
    set('[data-hud-mode]',project?tr('INDEX','索引'):tr('REC','录制'));
    set('[data-hud-kind]',project?tr('PROJECT','项目'):tr('CLIP','片段'));
    set('.hud-ribbon',project?'ITCH.IO':tr('PLAYABLE','可游玩'));
  }
  const watch=new MutationObserver(sync);
  for(const node of [number,name])watch.observe(node,{childList:true,characterData:true,subtree:true});
  watch.observe(preview,{attributes:true,attributeFilter:['data-kind']});
  watch.observe(range,{attributes:true,attributeFilter:['max']});
  sync();onLanguageChange(sync);

  // Entrances and exits. The readout comes in with the build; the gauge, the detail column and the exit
  // button come in once the stack is ready. Leaving the chapter sends everything back out the way it came.
  const word=q('.hud-word'),reducedMotion=matchMedia('(prefers-reduced-motion:reduce)');
  let shown=false,flashTimer=0;
  function stage(){
    const phase=root.dataset.towerDeparture||'approach',ready=root.hasAttribute('data-ready');
    const live=phase==='building'||phase==='browse'||phase==='restoring'||(phase==='approach'&&ready);
    const readout=live&&(ready||root.hasAttribute('data-building'));
    root.classList.toggle('hud-in',readout);
    root.classList.toggle('hud-ui',live&&ready);
    root.classList.toggle('hud-gone',['leaving','pack','passed'].includes(phase));
    if(readout&&!shown&&!reducedMotion.matches){
      // Once the word has slid in from the right, it flashes in negative.
      clearTimeout(flashTimer);word.classList.remove('is-flash');
      flashTimer=setTimeout(()=>{word.classList.add('is-flash');flashTimer=setTimeout(()=>word.classList.remove('is-flash'),700);},1050);
    }
    if(!readout&&shown){clearTimeout(flashTimer);word.classList.remove('is-flash');}
    shown=readout;
  }
  new MutationObserver(stage).observe(root,{attributes:true,attributeFilter:['data-ready','data-building','data-tower-departure']});
  stage();
  // Switching layers re-sets the counter and the name like a new plate.
  let shownNumber=number.textContent.trim();
  const swap=new MutationObserver(()=>{
    const n=number.textContent.trim();if(n===shownNumber)return;shownNumber=n;
    if(!root.classList.contains('hud-ui')||reducedMotion.matches)return;
    const curve='cubic-bezier(.2,.85,.25,1)';
    number.animate([{clipPath:'inset(100% 0 0 0)',transform:'translateY(22%)'},{clipPath:'inset(0 0 0 0)',transform:'none'}],{duration:340,easing:curve});
    name.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:420,easing:curve,delay:40,fill:'backwards'});
    preview.querySelector('img')?.animate([{opacity:.2,transform:'scale(1.06)'},{opacity:1,transform:'none'}],{duration:380,easing:curve});
  });
  swap.observe(number,{childList:true,characterData:true,subtree:true});

  // A running timecode, only while the stack is on screen.
  const time=q('[data-hud-time]');let started=0,timer=0;
  const pad=v=>String(v).padStart(2,'0');
  function tick(){
    const s=Math.floor((performance.now()-started)/1000);
    time.textContent=`${pad(Math.floor(s/3600))}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;
  }
  new IntersectionObserver(([e])=>{
    clearInterval(timer);
    if(e.isIntersecting&&!matchMedia('(prefers-reduced-motion:reduce)').matches){started||=performance.now();timer=setInterval(tick,1000);tick();}
  }).observe(root);
}

// Project detail. The column on the right carries a short brief under the preview. Hovering the column opens it
// into a wide sheet: the preview grows, the readout on the left steps aside and the stack moves left to make room.
// Leaving the column puts everything back.
function initDetail(root,catalog){
  const q=s=>root.querySelector(s);
  const side=q('.tower-side'),preview=q('[data-tower-watch]'),number=q('[data-tower-number]'),select=q('[data-tower-select]');
  const drawing=q('.tower-drawing'),layout=q('.tower-layout');
  if(!side||!preview||!number||!drawing)return;
  const make=(tag,cls,html='')=>{const n=document.createElement(tag);if(cls)n.className=cls;n.innerHTML=html;return n;};
  const pad=i=>String(i).padStart(2,'0');
  const HEAD=/^(game ?play|how to play|game description|description|controls?|pixel|about)\s*[?？:：!！]*$/i;
  const CONTROL=/^(press|use|click|left[- ]click|right[- ]click|hold|keep pressing|wasd|mouse|move|qe|esc|space)\b/i;
  function notes(source,project){
    const clean=line=>line.replace(/\(?https?:\/\/\S+\)?/g,'').replace(/\s+/g,' ').trim().replace(/^(game ?play|how to play|controls?)\s*[:：]\s*/i,'');
    const about=[],controls=[];
    for(const [i,original] of (source.description||[]).entries()){
      const key=clean(original);
      if(key.length<3||HEAD.test(key)||/^[\w.-]+\/[\w.-]+$/.test(key))continue;
      const line=clean(project.description?.[i]??original);
      if(line)(CONTROL.test(key)?controls:about).push(line);
    }
    return {about,controls};
  }
  const slug=url=>{try{const u=new URL(url);return u.hostname.split('.')[0]+u.pathname.replace(/\/$/,'');}catch{return '';}};

  // The brief under the preview.
  const brief=make('div','hud-brief','<p class="hud-brief-text"></p><p class="hud-brief-more"><i></i><span>Hover for details</span></p>');
  preview.after(brief);
  const briefText=brief.firstChild;

  // The sheet. It sits inside the column, so moving onto it keeps the column hovered.
  const sheet=make('div','hud-sheet',
    '<p class="hud-sheet-strip"><span class="hud-sheet-tag" data-s-kind>INDEX</span><b data-s-no>PROJECT 01 / 23</b><span class="hud-sheet-url" data-s-url></span></p>'+
    '<div class="hud-sheet-body">'+
      '<button type="button" class="hud-sheet-media" aria-label="Open full project details"><img alt="" decoding="async"><video muted loop playsinline preload="none"></video>'+
        '<i class="hud-frame"></i><i class="hud-scan"></i><i class="hud-chip" data-s-chip>PREVIEW</i></button>'+
      '<div class="hud-sheet-info">'+
        '<div class="hud-sheet-id">'+
          '<p class="hud-sheet-num"><b data-s-num>01</b><span>/ 23</span></p>'+
          '<h4 data-s-name></h4>'+
          '<div class="hud-sheet-acts"><a class="hud-sheet-itch" target="_blank" rel="noopener noreferrer" aria-label="Open on itch.io">itch.io <b aria-hidden="true">↗</b></a>'+
            '<button type="button" class="hud-sheet-full">Full details</button></div>'+
        '</div>'+
        '<div class="hud-sheet-text" tabindex="0" aria-label="Project notes">'+
          '<p class="hud-sheet-label">About</p><div class="hud-sheet-about" data-s-about></div>'+
          '<div class="hud-sheet-controls"><p class="hud-sheet-label">Controls</p><ul data-s-controls></ul></div>'+
        '<p class="hud-sheet-scroll" aria-hidden="true"><span>Scroll for more <i>↓</i></span></p>'+
        '</div>'+
      '</div>'+
    '</div>');
  side.append(sheet);
  const S=sel=>sheet.querySelector(sel);
  const media=S('.hud-sheet-media'),img=media.querySelector('img'),video=media.querySelector('video');
  const aboutNode=S('[data-s-about]'),controlsNode=S('[data-s-controls]'),controlsBox=S('.hud-sheet-controls'),itch=S('.hud-sheet-itch');
  for(const b of [media,S('.hud-sheet-full')])b.addEventListener('click',()=>preview.click());
  // Notes that do not fit scroll inside their column; a fade and a hint show there is more below.
  const textBox=S('.hud-sheet-text');
  function more(){
    const rest=textBox.scrollHeight-textBox.clientHeight-textBox.scrollTop;
    textBox.classList.toggle('has-more',rest>2);
    textBox.classList.toggle('is-scrollable',textBox.scrollHeight-textBox.clientHeight>2);
  }
  textBox.addEventListener('scroll',more,{passive:true});
  new ResizeObserver(more).observe(textBox);

  let current=-1,open=false;
  function fill(force=false){
    const i=Math.max(0,(parseInt(number.textContent,10)||1)-1),source=catalog[i];
    if(!source||(i===current&&force!==true))return;
    const changed=i!==current;current=i;
    const project=localizedProject(source,document.documentElement.lang);
    const {about,controls}=notes(source,project);
    const fallback=tr('No notes yet. The itch.io page has the build.','暂无项目介绍，可前往 itch.io 查看游戏。');
    const total=pad(catalog.length);
    briefText.textContent=about.length?about.join(' '):controls.length?controls.slice(0,2).join(' · '):fallback;
    S('[data-s-kind]').textContent=project.src?tr('REC','录制'):tr('INDEX','索引');
    S('[data-s-no]').textContent=tr('PROJECT ','项目 ')+pad(i+1)+' / '+total;
    S('[data-s-url]').textContent=project.url?slug(project.url):'';
    S('[data-s-num]').textContent=pad(i+1);S('.hud-sheet-num span').textContent='/ '+total;
    S('[data-s-name]').textContent=project.name;
    S('[data-s-name]').toggleAttribute('data-long',project.name.length>26);
    S('[data-s-chip]').textContent=project.src?tr('GAMEPLAY','实机演示'):'ITCH.IO';
    aboutNode.replaceChildren(...(about.length?about:[fallback]).map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
    controlsNode.replaceChildren(...controls.map(t=>{const li=document.createElement('li'),span=document.createElement('span');span.textContent=t;li.append(span);return li;}));
    controlsBox.hidden=!controls.length;
    if(changed)textBox.scrollTop=0;
    requestAnimationFrame(more);
    if(!changed)return;
    itch.hidden=!project.url;if(project.url)itch.href=project.url;
    const art=project.cardArt||project.cover||project.poster||'';
    if(art)img.src=art;else img.removeAttribute('src');img.hidden=!art;
    sheet.toggleAttribute('data-empty',!art&&!project.src);
    video.hidden=!project.src;
    if(project.src){video.poster=project.poster||art;if(video.getAttribute('src')!==project.src){video.src=project.src;}if(open)video.play().catch(()=>{});}
    else{video.pause();video.removeAttribute('src');video.load();}
  }
  new MutationObserver(fill).observe(number,{childList:true,characterData:true,subtree:true});
  fill();onLanguageChange(()=>fill(true));

  const desk=matchMedia('(min-width:761px) and (orientation:landscape),(min-width:961px)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const allowed=()=>desk.matches&&root.classList.contains('hud-ui')&&(root.dataset.towerDeparture==='browse'||root.dataset.towerDeparture==='approach');
  // Where the stack should stand while the sheet is open: centred in the space left of the sheet.
  function place(){
    root.style.removeProperty('--hud-shift');
    const d=drawing.getBoundingClientRect(),s=side.getBoundingClientRect();
    const w=Math.min(innerWidth*.56,840),sheetLeft=s.right-w;
    root.style.setProperty('--hud-shift',`${Math.min(0,sheetLeft*.53-(d.left+d.width/2)).toFixed(1)}px`);
  }
  let closeTimer=0;
  function setOpen(value){
    clearTimeout(closeTimer);
    if(value&&!allowed())value=false;
    if(value===open)return;
    if(value)place();
    open=value;root.classList.toggle('hud-open',open);
    if(open&&!video.hidden)video.play().catch(()=>{});
    if(!open)video.pause();
  }
  side.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'||fine.matches)setOpen(true);});
  side.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse'&&!fine.matches)return;clearTimeout(closeTimer);closeTimer=setTimeout(()=>setOpen(false),180);});
  side.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))setOpen(true);});
  side.addEventListener('focusout',e=>{if(!side.contains(e.relatedTarget))setOpen(false);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){setOpen(false);}});
  // Anything that takes the HUD away closes the sheet first.
  new MutationObserver(()=>{if(open&&!allowed())setOpen(false);}).observe(root,{attributes:true,attributeFilter:['class','data-tower-departure']});
  addEventListener('resize',()=>{if(open)place();});
  // The wheel over the open sheet steps through the layers, so the details follow it. This runs before the
  // page's own wheel handling and keeps the gesture from turning into a section exit.
  const up=q('[data-tower-next]'),down=q('[data-tower-prev]');let wheel=0,last=0;
  addEventListener('wheel',e=>{
    if(!open||e.ctrlKey||e.metaKey||!e.target?.closest?.('.hud-sheet'))return;
    // Over the notes the wheel reads on: the column scrolls natively and nothing else sees the gesture.
    if(e.target.closest('.hud-sheet-text')&&textBox.classList.contains('is-scrollable')){
      e.stopImmediatePropagation();
      const atTop=textBox.scrollTop<=0,atEnd=textBox.scrollTop+textBox.clientHeight>=textBox.scrollHeight-1;
      if((e.deltaY<0&&atTop)||(e.deltaY>0&&atEnd))e.preventDefault();
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();
    const now=performance.now(),d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    if(now-last>190||d*wheel<0)wheel=0;last=now;
    wheel+=Math.max(-216,Math.min(216,d));
    let n=Math.trunc(wheel/72);wheel-=n*72;
    // Same direction as the wheel over the stack itself: down the page climbs to the next layer.
    for(;n>0;n--)up?.disabled||up?.click();
    for(;n<0;n++)down?.disabled||down?.click();
  },{capture:true,passive:false});
}

// The end of the stack. Once the last layer is reached, a line above the top layer says so and leads on to the
// next section, the same way the Next section button does.
function initEnd(root){
  const drawing=root.querySelector('.tower-drawing'),number=root.querySelector('[data-tower-number]'),range=root.querySelector('[data-tower-range]');
  const next=root.querySelector('[data-tower-continue]');
  if(!drawing||!number||!range||!next)return;
  const end=document.createElement('button');end.type='button';end.className='hud-end';
  end.innerHTML='<span class="hud-end-tag">END OF STACK</span><span class="hud-end-text">Click for the next section</span><i aria-hidden="true">↓</i>';
  end.addEventListener('click',()=>next.click());
  drawing.append(end);
  function sync(){
    const last=(parseInt(number.textContent,10)||1)>=(Number(range.max)||23);
    const live=root.classList.contains('hud-ui')&&root.dataset.towerDeparture==='browse'&&!root.classList.contains('hud-open');
    const on=last&&live;
    end.classList.toggle('is-on',on);end.tabIndex=on?0:-1;end.setAttribute('aria-hidden',String(!on));
  }
  new MutationObserver(sync).observe(number,{childList:true,characterData:true,subtree:true});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class','data-tower-departure']});
  sync();
}
