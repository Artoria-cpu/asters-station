import { rowTypingStart } from './typing-cursors.js?v=64';

// The reference's coloured cursor blocks resolve into the original, readable text.
export function initTypeReveal({onCursors=null,canReveal=()=>true}={}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), entries = new Map();
  const flights=new Map(),seen=new WeakSet();let request=0,seed=0;
  function fly(now){
    request=0;
    for(const [element,flight]of flights){
      const time=(now-flight.started)/1000;
      const cursors=flight.lines.flatMap((line,row)=>{
        if(time>=line.end){line.caret.remove();return [];}
        const typed=line.glyphs.filter(glyph=>time>=glyph.start+.001);
        const span=typed.at(-1)?.span||line.glyphs.find(glyph=>glyph.span.textContent.trim())?.span;
        if(!span)return [];
        if(line.caret.parentNode!==span)span.append(line.caret);
        line.caret.style.left=typed.length?'100%':'0';
        const landed=time>=rowTypingStart(row);
        line.caret.style.visibility=landed?'visible':'hidden';
        if(landed)return [];
        const corners=line.corners.map(corner=>{const rect=corner.getBoundingClientRect();return {x:rect.left,y:rect.top};});
        return [{row,time,seed:flight.seed,target:corners[0],corners}];
      });
      onCursors(element,cursors);if(flight.lines.every(line=>time>=line.end))flights.delete(element);
    }
    if(flights.size)request=requestAnimationFrame(fly);
  }
  document.querySelectorAll('[data-type-reveal]').forEach(element => {
    const label = element.getAttribute('aria-label') || element.textContent.replace(/\s+/g, ' ').trim();
    element.setAttribute('aria-label', label);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const glyphs = [];
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const character of node.textContent) {
        const span = document.createElement('span'); span.textContent = character;
        span.className = 'type-glyph'; span.setAttribute('aria-hidden','true');
        fragment.append(span); glyphs.push(span);
      }
      node.replaceWith(fragment);
    }
    entries.set(element, glyphs);
  });
  function play(element) {
    const glyphs = entries.get(element);
    if (!glyphs || seen.has(element) || reduced.matches || !canReveal()) return;
    seen.add(element);
    const lines=[];
    glyphs.forEach(span=>{
      span.getAnimations().forEach(animation=>animation.cancel());
      const top=span.offsetTop;
      let line=lines.find(line=>Math.abs(line[0].offsetTop-top)<3);
      if(!line){line=[];lines.push(line);}line.push(span);
    });
    const timelines=lines.map((line,row)=>{
      let delay=rowTypingStart(row)*1000;
      const timeline=line.map((span,i)=>{
      const depth = getComputedStyle(span).textShadow;
      const colour = ['#b4f795','#a2e6df','#e6a8c7'][Math.floor(i / 4) % 3];
      span.animate([
        {opacity:0,color:'transparent',backgroundColor:'transparent',textShadow:'none',offset:0},
        {opacity:1,color:colour,backgroundColor:colour,textShadow:'none',offset:.002},
        {opacity:1,color:'#102018',backgroundColor:colour,textShadow:'none',offset:.24},
        {opacity:1,color:'#102018',backgroundColor:colour,textShadow:'none',offset:.65},
        {opacity:1,color:'inherit',backgroundColor:'transparent',textShadow:depth,offset:1}
      ], {duration:460,delay,fill:'backwards',easing:'linear'});
      const glyph={span,start:delay/1000};delay += 30 + i % 5 * 4;return glyph;
      });
      let caret,corners;
      if(onCursors){
        caret=document.createElement('i');caret.className='type-caret';caret.setAttribute('aria-hidden','true');
        caret.style.backgroundColor=['#b9fc9d','#90e7e2','#e8aecf'][row%3];caret.style.visibility='hidden';
        corners=[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{
          const corner=document.createElement('i');corner.style.left=`${x}%`;corner.style.top=`${y}%`;caret.append(corner);return corner;
        });
      }
      return {glyphs:timeline,end:timeline.at(-1).start+.46,caret,corners};
    });
    if(onCursors){
      flights.set(element,{lines:timelines,started:performance.now(),seed:++seed});
      if(!request)request=requestAnimationFrame(fly);
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) play(entry.target);
  }, {threshold:.55});
  for (const element of entries.keys()) observer.observe(element);
  reduced.addEventListener?.('change',()=>{
    if(!reduced.matches)return;
    cancelAnimationFrame(request);request=0;
    for(const [element,flight]of flights){onCursors?.(element,[]);for(const line of flight.lines)line.caret.remove();}flights.clear();
    for(const glyphs of entries.values())for(const span of glyphs)span.getAnimations().forEach(animation=>animation.cancel());
  });
  return {replayHero:() => play(document.querySelector('.screen-title h1')),replayVisible:() => {
    const element=[...entries.keys()].find(element=>{const r=element.getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight;});
    if(element)play(element);
  }};
}
