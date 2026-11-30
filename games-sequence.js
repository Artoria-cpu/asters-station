import {gsap} from './vendor/gsap/index.js';

// One unit is one viewport of travel. The short rests give the finished
// highlight and sealed foil a distinct frame before the next action.
const beats={copy:[.20,.47],title:[.47,.85],build:[.90,1.46],open:[1.52,1.84]};
export const titleSettledAt=beats.title[1],packAssembledAt=beats.build[1];
export function pageScrollScale(scroll,sectionTop,height,sectionBottom,insert=0){
  if(scroll>=sectionBottom)return null;
  const position=1+(scroll-sectionTop)/height;
  // Ease into the lower speed before the first letter and out after the sheen.
  const mix=gsap.utils.clamp(0,1,Math.min((position-.30)/.15,(1.04-position)/.17));
  const packPosition=position-insert;
  const opening=gsap.utils.clamp(0,1,Math.min((packPosition-beats.open[0]+.04)/.06,(beats.open[1]+.16-packPosition)/.16));
  // Leave enough wheel travel to see the burst crest and fall, even on a fast trackpad.
  const flight=gsap.utils.clamp(0,1,Math.min((packPosition-1.63)/.055,(beats.open[1]+.02-packPosition)/.04));
  return .70-Math.max(.48*mix*mix*(3-2*mix),.44*opening+.13*flight*flight*(3-2*flight));
}
export function gamesProgress(position,insert=0){
  const range=([from,to],shift=0)=>{
    if(position<=from+shift)return 0;
    if(position>=to+shift)return 1;
    return (position-(from+shift))/(to-from);
  };
  return {copy:range(beats.copy),title:range(beats.title),build:range(beats.build,insert),open:range(beats.open,insert)};
}

export function createGamesSequence(section,reduced,render){
  const view=section.ownerDocument.defaultView;
  let room,paused=false,target;
  const tower=section.querySelector('#game-tower');
  const inserted=()=>(room?.towerSpan??tower?.offsetHeight??0)/view.innerHeight;
  const hasTowerExit=Boolean(tower?.querySelector?.('[data-tower-continue]'));
  let packReveal=hasTowerExit?0:null;
  const playhead={position:0};
  function draw(){
    if(!room)return;
    const progress=gamesProgress(playhead.position,inserted());
    if(packReveal!==null&&!reduced.matches){progress.build=packReveal;progress.open=0;}
    render(room,progress);
  }
  const scrub=gsap.quickTo(playhead,'position',{duration:.13,ease:'power1.out',onUpdate:draw});
  function update(next=room){
    room=next;if(!room)return;
    const end=beats.open[1]+inserted();
    const position=gsap.utils.clamp(beats.copy[0],end,1+(room.travel-section.offsetTop)/view.innerHeight);
    if(reduced.matches||position===end){scrub.tween.pause();target=playhead.position=position;draw();return;}
    if(paused)return;
    if(target===undefined){target=playhead.position=position;}
    else if(position!==target){target=position;scrub(position);}
    draw();
  }
  return {update,setPackReveal(value){packReveal=value;draw();},setPaused(value){
    if(paused===value)return;paused=value;
    if(value)scrub.tween.pause();
    else{target=undefined;update();}
  },destroy(){scrub.tween.kill();}};
}
