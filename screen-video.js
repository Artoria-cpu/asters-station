export const screenClips = [
  {name:'Poke Night',src:'./station-highlights.mp4',poster:'./station-highlights-poster.webp',cardArt:'./assets/cards/poke-night.webp',music:'./guihua-jiange.mp3'},
  {name:'Time Assassin',src:'./time-assassin.mp4',poster:'./time-assassin-poster.webp',cardArt:'./assets/cards/time-assassin.webp',music:'./just-run.mp3'},
  {name:'Cogitation Walker',src:'./cogitation-walker.mp4',poster:'./cogitation-walker-poster.webp',cardArt:'./assets/cards/cogitation-walker.webp',music:'./nanfang-chenai.mp3'},
  {name:'Dominos',src:'./dominuo-upgrade.mp4',poster:'./dominuo-upgrade-poster.webp',cardArt:'./assets/cards/dominos.webp',music:'./nostalgia-beneath-the-stars.mp3'},
  {name:'Nothing Wrong',src:'./nothing-wrong-school.mp4',poster:'./nothing-wrong-school-poster.webp',cardArt:'./assets/cards/nothing-wrong.webp',music:'./zixue.mp3'},
  {name:'Tower Defense',src:'./tower-defense.mp4',poster:'./tower-defense.webp',cardArt:'./assets/cards/tower-defense.webp',music:'./just-run.mp3'},
  {name:'Monster Alchemist',src:'./monster-alchemist.mp4',poster:'./monster-alchemist-poster.webp',cardArt:'./assets/cards/monster-alchemist.webp',music:'./nostalgia-beneath-the-stars.mp3'}
];

export function createScreenVideo(video, screen, music, label, onChange=()=>{}, {onBlocked=()=>{},onReady=()=>{},audioContext=()=>null}={}) {
  let index=-1, active=false, generation=0, pending=null, pendingMusic=null, priming=null, primed=false, shake;
  video.defaultMuted=video.muted=true;video.playsInline=true;video.loop=true;
  music.volume=.55;music.muted=false;music.loop=true;
  function prepare(){
    if(index>=0){play();return;}
    if(primed||priming)return;
    // Play a silent waveform at normal volume: muted autoplay does not unlock audible media.
    music.src='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';
    music.load();
    const request={generation};priming=request;
    music.play().then(()=>{
      if(priming!==request||request.generation!==generation)return;
      primed=true;music.pause();music.currentTime=0;onReady();
    // A rejected primer is retried when the actual soundtrack is selected.
    }).catch(()=>{}).finally(()=>{if(priming===request)priming=null;});
  }
  // Some WebViews grant the screen's Web Audio context and its HTML media element
  // different playback permissions. Use the already running context when available.
  let voice=null,track=null,offset=0;
  function pauseMusic(){
    music.pause();
    if(!voice)return;
    const {source,gain,started}=voice;
    offset=(source.context.currentTime-started)%source.buffer.duration;
    source.stop();source.disconnect();gain.disconnect();voice=null;
  }
  async function playDecoded(ctx,request){
    const src=screenClips[index].music;
    let cached=track;
    if(cached?.src!==src){
      cached={src,buffer:fetch(src).then(response=>{
        if(!response.ok)throw new Error('Soundtrack unavailable');
        return response.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes))};
      track=cached;
    }
    let buffer;
    try{buffer=await cached.buffer;}catch(error){if(track===cached)track=null;throw error;}
    if(request.generation!==generation||!active||video.error)return;
    if(ctx.state!=='running'){onBlocked();return;}
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    gain.gain.value=music.volume;gain.connect(ctx.destination);
    source.buffer=buffer;source.loop=true;source.connect(gain);
    source.start(0,offset);voice={source,gain,started:ctx.currentTime-offset};onReady();
  }
  function playMusic(){
    if(!active||!screenClips[index]?.music||voice||!music.paused||pendingMusic!==null)return;
    const request={generation};pendingMusic=request;
    const resumeContext=track&&audioContext();
    const playback=resumeContext?playDecoded(resumeContext,request):music.play().then(()=>{
      if(request.generation===generation&&active){primed=true;onReady();}
    });
    playback.catch(error=>{
      if(request.generation===generation&&active&&error.name!=='AbortError'){
        if(error.name==='NotAllowedError'){
          const ctx=audioContext();
          if(ctx)return playDecoded(ctx,request).catch(()=>{if(request.generation===generation&&active)onBlocked();});
          onBlocked();
        }else console.warn('Background music unavailable:',error);
      }
    }).finally(()=>{if(pendingMusic===request)pendingMusic=null;});
  }
  function play() {
    if(index<0||!active)return;
    playMusic();
    if(video.paused&&pending===null)playVideo();
  }
  function playVideo(){
    const request={generation};
    pending=request;
    video.play().catch(error=>{
      if(request.generation===generation&&active&&error.name!=='AbortError'){
        if(error.name!=='NotAllowedError')pauseMusic();
        if(error.name==='NotAllowedError'&&!voice)onBlocked();
        console.warn('Screen video playback unavailable:',error);
      }
    }).finally(()=>{if(pending===request)pending=null;});
  }
  video.addEventListener('error',()=>{
    // A failed request retains the selected poster; only an explicit selection changes the screen.
    if(index>=0&&video.error){pauseMusic();console.warn('Screen video unavailable:',video.error.message);}
  });
  video.addEventListener('ended',()=>{
    if(index<0||!active||!video.ended)return;
    video.pause();video.currentTime=0;pending=null;play();
  });
  return {
    prepare,
    get hasVideo(){return index>=0;},
    get index(){return index;},
    next(animate=true) {
      generation++;pending=pendingMusic=priming=null;
      shake?.cancel();
      video.pause();
      pauseMusic();music.currentTime=0;offset=0;track=null;
      index=(index+1)%screenClips.length;
      if(label){label.hidden=false;label.querySelector('[data-game-name]').textContent=screenClips[index].name;label.setAttribute('aria-label',screenClips[index].name);}
      video.poster=screenClips[index].poster;
      video.src=screenClips[index].src;
      video.load();
      if(screenClips[index].music){music.src=screenClips[index].music;music.load();}
      else if(music.hasAttribute('src')){music.removeAttribute('src');music.load();}
      if(!screenClips[index].music)onReady();
      screen.classList.add('video-background');
      onChange();
      if(animate)shake=screen.animate([
        {translate:'0px 0px',rotate:'0deg'}, {translate:'-18px 9px',rotate:'-.7deg'},
        {translate:'15px -8px',rotate:'.6deg'}, {translate:'-11px 5px',rotate:'-.4deg'},
        {translate:'8px -4px',rotate:'.25deg'}, {translate:'-4px 2px',rotate:'-.1deg'},
        {translate:'2px -1px',rotate:'0deg'}, {translate:'0px 0px',rotate:'0deg'}
      ],{duration:420,easing:'ease-out'});
      play();
    },
    setActive(value) {
      if(active===value)return;
      active=value;
      if(!active){generation++;pending=pendingMusic=priming=null;video.pause();pauseMusic();shake?.cancel();}
      else play();
    }
  };
}
