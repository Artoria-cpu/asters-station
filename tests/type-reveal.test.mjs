import test from 'node:test';
import assert from 'node:assert/strict';
import { initTypeReveal } from '../dist/type-reveal.js';

test('title types once, restores its depth, and stays visible on subsequent reveal requests',()=>{
  const names=['document','matchMedia','NodeFilter','IntersectionObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','performance'];
  const saved=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  const depth='rgb(101, 118, 202) 8px 8px 0px',glyphs=[],created=[];
  const heading={textContent:'As',getAttribute:()=>null,setAttribute(){}};
  const text={textContent:'As',replaceWith(fragment){glyphs.push(...fragment.children);}};
  let callback,now=0,cursors=[],projection=(x,y)=>({x,y:y-x*2});
  function box(node){
    if(glyphs.includes(node))return {x:100+glyphs.indexOf(node)*10,y:200,width:10,height:30};
    const parent=box(node.parentNode);
    if(node.className==='type-caret')return {...parent,x:parent.x+(node.style.left==='100%'?parent.width:0),width:3};
    return {x:parent.x+parseFloat(node.style.left)/100*parent.width,y:parent.y+parseFloat(node.style.top)/100*parent.height,width:0,height:0};
  }
  const globals={
    performance:{now:()=>now},requestAnimationFrame:fn=>{callback=fn;return 1;},cancelAnimationFrame(){},
    matchMedia:()=>({matches:false}),NodeFilter:{SHOW_TEXT:4},
    IntersectionObserver:class{observe(){}},
    getComputedStyle:span=>({textShadow:span.getAnimations().length?'none':depth}),
    document:{
      querySelectorAll:()=>[heading],querySelector:()=>heading,
      createTreeWalker(){let pending=true;return {currentNode:text,nextNode(){const result=pending;pending=false;return result;}};},
      createDocumentFragment:()=>({children:[],append(child){this.children.push(child);}}),
      createElement:()=>{const node={
        animations:[],style:{},children:[],parentNode:null,offsetTop:200,setAttribute(){},
        append(child){child.remove();this.children.push(child);child.parentNode=this;},
        remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;},
        getBoundingClientRect(){const local=box(this),a=projection(local.x,local.y),b=projection(local.x+local.width,local.y+local.height);return {left:a.x,right:b.x,top:a.y,height:b.y-a.y};},
        getAnimations(){return this.animations.filter(animation=>!animation.cancelled);},
        animate(frames,options){const animation={frames,options,cancelled:false,cancel(){this.cancelled=true;}};this.animations.push(animation);return animation;}
      };created.push(node);return node;}
    }
  };
  try {
    for(const [name,value]of Object.entries(globals))Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
    const control=initTypeReveal({onCursors:(_,value)=>{cursors=value;}});control.replayHero();
    assert.equal(glyphs.map(span=>span.textContent).join(''),'As');
    const first= glyphs.map(span=>span.animations[0]);
    for(const animation of first) {
      assert.equal(animation.options.fill,'backwards','delayed glyphs must use their hidden first frame');
      assert(animation.options.delay>=820,'each line waits for its cursor to arrive');
      assert.equal(animation.frames[0].opacity,0);
      assert(animation.frames.slice(0,-1).every(frame=>frame.textShadow==='none'),'extrusion must not reveal letters behind colour blocks');
      assert.equal(animation.frames.at(-1).textShadow,depth);
      assert.equal(animation.frames.at(-1).backgroundColor,'transparent');
    }
    assert(first[1].options.delay>first[0].options.delay,'letters enter separately');
    assert.equal(first[1].options.delay-first[0].options.delay,30,'perspective must not split one text line into separate typing rows');
    projection=(x,y)=>({x,y});
    now=400;callback(now);
    assert.deepEqual(cursors[0].corners,[{x:100,y:200},{x:103,y:200},{x:103,y:230},{x:100,y:230}],'flight uses the full character height');
    const caret=created.find(node=>node.className==='type-caret');
    assert.equal(caret.style.visibility,'hidden');
    projection=(x,y)=>{const z=1+x*.001;return {x:(x+y*.2)/z,y:(y-x*.1)/z};};
    now=500;callback(now);
    assert.deepEqual(cursors[0].corners,[[100,200],[103,200],[103,230],[100,230]].map(([x,y])=>projection(x,y)),'flight corners follow the same perspective as the letters');
    for(const [time,index]of [[830,0],[860,1]]){
      now=time;callback(now);assert.deepEqual(cursors,[],'landed caret leaves the viewport overlay');
      assert.equal(caret.parentNode,glyphs[index],'caret attaches to the last displayed letter');
      assert.equal(caret.style.left,'100%');assert.equal(caret.style.visibility,'visible');
    }
    now=1400;callback(now);assert.deepEqual(cursors,[],'the cursor disappears after the final glyph finishes');
    assert.equal(caret.parentNode,null);
    control.replayHero();
    assert(first.every(animation=>!animation.cancelled),'returning to a title must not restart or hide it');
    for(const span of glyphs) {
      assert.equal(span.getAnimations().length,1);
      assert.equal(span.animations.length,1,'a title receives only one typing animation');
    }
  } finally {
    for(const [name,descriptor]of Object.entries(saved))if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];
  }
});
