import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gsap} from '../dist/vendor/gsap/index.js';
import {airCopyLayout,airWordPose,assemblyStatements,createAirIntro,createAirTimeline,createAssemblyTimeline,createPackAssembly} from '../dist/game-pack-assembly.js';
import {gamesImpactTimeline} from '../dist/games-impact.js';
import {glyphContact,trailPath} from '../dist/games-ink.js';
import {fitFoilPlane} from '../dist/pack-foil.js';
import {gamesProgress,pageScrollScale} from '../dist/games-sequence.js';

test('one ribbon meets a single bearing face even when a glyph has separate feet',()=>{
  const w=36,h=16,pixels=new Uint8Array(w*h*4);
  for(let y=2;y<14;y++)for(let x=1;x<35;x++){
    if(y<7||x<7||x>=12&&x<23||x>=28)pixels[4*(y*w+x)+3]=255;
  }
  const foot=glyphContact(pixels,w,h,0,1);
  assert.deepEqual(foot.map(p=>p[0]),[12,23]);
  const cap=glyphContact(pixels,w,h,0,-1);
  assert.deepEqual(cap.map(p=>p[0]),[1,35]);
});

test('folded foil facets meet their three defining vertices at phone and desktop sizes',()=>{
  const vertices=[[.02,.15,-8.5],[.15,.22,0],[.03,.5,-8.5]];
  for(const [w,h] of [[156,202],[280,370]]){
    const [a,b,c]=fitFoilPlane(vertices,w,h);
    for(const [x,y,z] of vertices)assert(Math.abs(a*x*w+b*y*h+c-z)<1e-8);
    assert.deepEqual(fitFoilPlane(vertices.map(([x,y])=>[x,y,-8.5]),w,h),[0,0,-8.5]);
  }
});

test('ink reaches the viewport and follows the paper width at the top',()=>{
  const project=(x,y)=>({x,y});
  const part={x:0,y:-1,trail:{rootX:250,rootY:150,points:[[230,150],[250,152],[270,150]]}};
  const flat=trailPath(part,project,1000,600,()=>1);
  assert(flat.startsWith('M250.00 0.00'));assert(flat.includes('230.00 150.00 L250.00 152.00 L270.00 150.00'));
  const bent=trailPath(part,project,1000,600,y=>.8+.2*(y/150)**2);
  assert(bent.startsWith('M300.00 0.00'));assert.notEqual(bent,flat);
  const bottom=2460,scaleAt=y=>pageScrollScale(y,720,720,bottom);
  assert(scaleAt(720*.67)<.23);
  assert(scaleAt(720*1.72)>0&&scaleAt(720*1.72)<scaleAt(720*1.56));assert(scaleAt(720*1.84)>0);assert.equal(scaleAt(1800),.70);
  assert(scaleAt(bottom-1)>0);assert.equal(scaleAt(bottom),null);
});

test('five strikes extend their ink in order, settle, and only then sweep the highlight',()=>{
  const slots=Array.from({length:5},()=>({slot:{'--flight':0,visibility:'hidden'},glyph:{xPercent:0,yPercent:0,scaleX:1,scaleY:1}}));
  const word={xPercent:0,yPercent:0},shine={opacity:0,position:0};let completed=0;
  const timeline=gamesImpactTimeline(slots,word,shine,()=>completed++);
  try{
    timeline.time(.30);assert(slots[0].slot['--flight']>slots[1].slot['--flight']);assert.equal(slots[2].slot.visibility,'hidden');
    timeline.time(.415);assert.equal(slots[0].slot['--flight'],1);assert(slots[0].glyph.scaleX<.75);assert.equal(shine.opacity,0);
    timeline.time(1.51);assert(slots.every(({slot,glyph})=>slot['--flight']===1&&glyph.scaleX===1&&glyph.scaleY===1));assert.equal(shine.opacity,0);
    timeline.time(1.79);assert.equal(shine.opacity,1);assert(shine.position>0&&shine.position<1);
    timeline.totalProgress(1,false);assert.equal(completed,1);assert.equal(shine.opacity,0);
    assert(slots.every(({slot})=>slot['--flight']===1&&slot.visibility==='visible'));
  }finally{timeline.kill();gsap.ticker.sleep();}
});

test('a short scroll separates the settled title from the first drawing cursor, in either direction',()=>{
  assert.deepEqual(gamesProgress(0),{copy:0,title:0,build:0,open:0});
  for(const position of [.85,.88,.90]){
    assert.deepEqual(gamesProgress(position),{copy:1,title:1,build:0,open:0});
  }
  assert(gamesProgress(.95).build>0);
  assert(gamesProgress(1.7).open>0&&gamesProgress(1.7).open<1);
  assert.deepEqual(gamesProgress(2),{copy:1,title:1,build:1,open:1});
});

test('the inserted tower preserves the exact pack endpoints on fractional viewport lengths',()=>{
  for(const extra of [1126/1024,928/844,990/900]){
    assert.equal(gamesProgress(1.52+extra,extra).open,0);
    assert.equal(gamesProgress(1.84+extra,extra).open,1);
    assert.equal(gamesProgress(1.46+extra,extra).build,1);
    assert.equal(gamesProgress(.90+extra,extra).build,0);
    assert.equal(gamesProgress(.85,extra).title,1);
  }
});

test('switching languages during printing keeps the same build progress and tears down the old glyphs',()=>{
  const doc=new EventTarget();
  doc.documentElement={lang:'en'};doc.defaultView={innerWidth:390,innerHeight:844};
  const section={ownerDocument:doc,dataset:{}},trigger={getAttribute:()=>null};
  const frames=[],disposed=[],intro=[];
  const binding=createPackAssembly({section,trigger,
    motionFactory(){const lang=doc.documentElement.lang;return {seek:p=>frames.push([lang,p]),destroy:()=>disposed.push(lang)};},
    introFactory(){return {update:(_room,p)=>intro.push([doc.documentElement.lang,p]),destroy(){}};}
  });
  binding.update({travel:550,gamesReached:true},{build:.43,copy:1});
  doc.documentElement.lang='zh-CN';doc.dispatchEvent(new Event('site-languagechange'));
  assert.deepEqual(frames,[['en',.43],['zh-CN',.43]]);assert.deepEqual(disposed,['en']);
  assert.deepEqual(intro,[['en',1],['zh-CN',1]]);assert.equal(section.dataset.assembly,'building');
  binding.destroy();doc.dispatchEvent(new Event('site-languagechange'));assert.equal(frames.length,2);
});

test('scrubbing back rebuilds the drawing at the same frame and restores keyboard access',()=>{
  const doc=new EventTarget(),view={innerWidth:390,innerHeight:844};
  doc.defaultView=view;
  const section={ownerDocument:doc,dataset:{}},trigger={getAttribute:()=>null,getBoundingClientRect:()=>({top:100,bottom:400})};
  const reduced={matches:false},samples=[],copies=[];let created=0,destroyed=0;
  const assembly=createPackAssembly({section,trigger,reduced,
    motionFactory(){created++;return {seek:p=>samples.push(p),destroy:()=>destroyed++};},
    introFactory:()=>({update:(v,p)=>copies.push(p),destroy(){}})});
  const seek=p=>assembly.update({travel:Math.round(p*844),gamesReached:p>.20},gamesProgress(p));
  seek(.3);assert.equal(section.dataset.assembly,'intro');assert(trigger.disabled);
  seek(.87);assert.equal(section.dataset.assembly,'typed');assert.equal(created,0);
  seek(1.13);const frame=samples.at(-1);assert.equal(section.dataset.assembly,'building');
  seek(1.5);assert.equal(section.dataset.assembly,'ready');assert(!trigger.disabled);assert.equal(destroyed,1);
  seek(1.13);assert.equal(samples.at(-1),frame);assert.equal(created,2);
  seek(.87);assert.equal(destroyed,2);assert.equal(section.dataset.assembly,'typed');
  seek(.1);assert.equal(copies.at(-1),0);
  const tab=new Event('keydown');tab.key='Tab';doc.dispatchEvent(tab);assert(!trigger.disabled);
  seek(.1);assert.equal(section.dataset.assembly,'ready');
  seek(.3);assert.equal(section.dataset.assembly,'intro');assert(trigger.disabled);
  reduced.matches=true;seek(.1);assert.equal(section.dataset.assembly,'ready');assert.equal(copies.at(-1),1);
  assembly.destroy();
});

test('the real timeline shows six concurrent cursors, types in place, and extrudes only after printing',()=>{
  const part=()=>({x:0,y:0,z:0,scale:1,scaleX:1,scaleY:1,rotation:0,rotationX:0,rotationY:0,opacity:0,visibility:'hidden'});
  const cursors=Array.from({length:6},(_,i)=>({node:part(),start:{x:i*30,y:10}})),gripCursor={...part(),x:240},glyphs=Array.from({length:10},part);
  const frames=[part(),part(),part()],outline={strokeDashoffset:1000,opacity:1};
  const rig={...part(),opacity:1},pedestal={'--pack-rise':0},front=[part(),part()],back=part(),sides=[part(),part()],bottom=part(),mouth=part(),shadow=part(),graphics=[part()];
  const corners=[{x:240,y:350},{x:0,y:350},{x:0,y:0},{x:240,y:0}];let completed=0;
  const timeline=createAssemblyTimeline({cursors,gripCursor,runs:[{glyphs,points:glyphs.map((_,i)=>({x:i*12,y:18})),cursor:cursors[0].node,at:.52,duration:1.2}],frames,outline,corners,graphicPoint:{x:120,y:140},rig,pedestal,front,back,sides,bottom,mouth,shadow,graphics,onComplete:()=>completed++});
  try{
    assert(timeline.duration()>=4&&timeline.duration()<4.5);
    timeline.time(.65,false);assert(cursors.every(cursor=>cursor.node.opacity===1),'all six workers are visible together');assert(glyphs.some(glyph=>glyph.visibility==='visible'));assert(glyphs.some(glyph=>glyph.visibility==='hidden'));
    timeline.time(1.38,false);assert.equal(outline.strokeDashoffset,0);assert.equal(cursors[3].node.x,240);assert.equal(cursors[3].node.y,0,'the drawing cursor closes the same rectangle');
    timeline.time(2.7,false);assert(glyphs.every(glyph=>glyph.visibility==='visible'));assert.equal(rig.rotationY,0);assert.equal(front[0].z,0);assert.equal(graphics[0].opacity,1);assert.equal(pedestal['--pack-rise'],0);
    timeline.time(2.95,false);assert.equal(cursors[5].node.x,240);assert.equal(cursors[5].node.y,0,'the detail cursor grabs the upper-right corner');assert.equal(cursors[5].node.opacity,0);assert.equal(gripCursor.opacity,1);
    timeline.time(3.45,false);assert(rig.rotationY<0);assert(front[0].z>0&&front[0].z<9);assert.equal(gripCursor.z,front[1].z,'the local grab tracks the thin tear seal');assert.equal(gripCursor.x,240);assert.equal(gripCursor.y,0);assert.equal(rig.opacity,1,'the 3D ancestor is never faded or flattened');
    timeline.totalProgress(1,false);assert.equal(completed,1);assert.equal(rig.rotationY,-16);assert.equal(rig.rotationX,45);assert.equal(rig.rotation,0);assert.equal(pedestal['--pack-rise'],1);assert.equal(front[0].z,9);assert.equal(front[1].z,.5);assert.equal(back.z,-9);assert(cursors.every(cursor=>cursor.node.opacity===0));assert.equal(gripCursor.opacity,0);assert.equal(timeline.duration(),4.12);
  }finally{timeline.kill();gsap.ticker.sleep();}
});

test('both floating statements type together with colored blocks before handing over to drawing',()=>{
  const runs=assemblyStatements.map(text=>({glyphs:Array.from(text.replace(/\s/g,'')).map(()=>({visibility:'hidden',color:'#243d34',backgroundColor:'rgba(0,0,0,0)'})),caret:{opacity:0,x:0,y:0,backgroundColor:'transparent'}}));
  runs.forEach(run=>{run.points=run.glyphs.map((_,index)=>({x:index*12,y:24}));});let completed=0;
  const timeline=createAirTimeline({runs,onComplete:()=>completed++});
  try{
    timeline.time(1.2,false);assert(runs.every(run=>run.glyphs.some(glyph=>glyph.visibility==='visible')&&run.glyphs.some(glyph=>glyph.visibility==='hidden')));assert(runs.every(run=>run.glyphs.some(glyph=>glyph.visibility==='visible'&&glyph.backgroundColor!=='rgba(0,0,0,0)')));assert.equal(completed,0);
    timeline.time(2.44,false);assert(runs.every(run=>run.glyphs.every(glyph=>glyph.visibility==='visible')));assert.equal(completed,0,'the final letter settles before the next phase starts');
    timeline.totalProgress(1,false);assert.equal(completed,1);assert(runs.every(run=>run.caret.opacity===0));assert(runs.every(run=>run.glyphs.every(glyph=>glyph.color==='inherit'&&glyph.backgroundColor==='rgba(0,0,0,0)')));assert(timeline.duration()>=3&&timeline.duration()<3.3);
  }finally{timeline.kill();gsap.ticker.sleep();}
});

test('air text follows the same changing 3D surface pose instead of only moving in viewport Y',()=>{
  const width=1400,height=720;
  const left=airWordPose(0,280,width,height,.9,false),right=airWordPose(width,280,width,height,.9,true);
  assert.equal(Math.abs(left.dx)+Math.abs(right.dx),0,'both outside edges pin to the viewport');
  assert(right.sx>left.sx,'the right sentence floats on a nearer plane');
  const innerLeft=airWordPose(270,280,width,height,.9,false),innerRight=airWordPose(width-270,280,width,height,.9,true);
  assert(innerLeft.shear*innerRight.shear<0);
  assert.notEqual(left.sx,airWordPose(0,80,width,height,.9,false).sx);
});

test('the two statements keep an open central column on large and narrow screens',()=>{
  const css=readFileSync(new URL('../dist/game-pack-assembly.css',import.meta.url),'utf8');
  const copies=[...css.matchAll(/\.assembly-air-copy\s*\{([^}]+)\}/g)].map(match=>match[1]);
  const widths=copies.flatMap(rule=>[...rule.matchAll(/(?:^|;)width:([^;]+)/g)].map(match=>match[1]));
  assert(widths.length>0&&widths.every(width=>/^\d+%$/.test(width)&&100-2*parseFloat(width)>=12));
  assert.match(css,/\.assembly-air-left\{left:0/);assert.match(css,/\.assembly-air-right\{right:0/);
});

test('air copy is elevated early, readable over the room, and retained above Games on direct navigation',()=>{
  for(const [width,height]of [[1280,720],[390,844]]){
    const sectionTop=height,early=airCopyLayout({width,height,sectionTop,travel:height*.35*.06});
    assert(early.top>height*.35&&early.top<height*.6);
    const docked=airCopyLayout({width,height,sectionTop,travel:sectionTop});
    assert(docked.top<=90);
    const departed=airCopyLayout({width,height,sectionTop,travel:sectionTop+400});
    assert(departed.top<0,'the statements leave with Games instead of covering later sections');
  }
});
