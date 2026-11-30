export function createAchievement(toast,audio){
  let unlocked=false,pending=false,played=false,attempting=false,context=null,buffer=null;
  const gestures=['pointerdown','keydown','touchend'];
  function detach(){for(const name of gestures)removeEventListener(name,activate,true);}
  function show(){
    toast.hidden=false;toast.dataset.state='visible';toast.classList.add('is-visible');
    setTimeout(()=>{
      toast.dataset.state='leaving';toast.classList.replace('is-visible','is-leaving');
      setTimeout(()=>{toast.hidden=true;toast.classList.remove('is-leaving');toast.dataset.state='hidden';},250);
    },5500);
  }
  function started(){played=true;pending=false;toast.dataset.sound='playing';detach();show();}
  async function playSound(){
    if(!pending||played||attempting||document.hidden)return;
    if(context){
      if(context.state!=='running'){toast.dataset.sound='pending';return;}
      if(!buffer){toast.dataset.sound='loading';return;}
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;gain.gain.value=.8;source.connect(gain);gain.connect(context.destination);
      source.onended=()=>{toast.dataset.sound='ended';context.close();};
      source.start();started();return;
    }
    attempting=true;
    try{await audio.play();if(pending)started();else audio.pause();}
    catch(error){
      if(pending){
        toast.dataset.sound=error.name==='NotAllowedError'?'pending':'unavailable';
        if(error.name!=='NotAllowedError'){pending=false;detach();show();}
      }
    }
    finally{attempting=false;}
  }
  function activate(event){
    if(!event.isTrusted||played)return;
    if(context&&context.state!=='running')context.resume().then(playSound).catch(()=>{if(pending)toast.dataset.sound='pending';});
    else playSound();
  }
  // Prepare before the intro; an early gesture unlocks audio for the later popup.
  const AudioEngine=globalThis.AudioContext||globalThis.webkitAudioContext;
  try{if(AudioEngine)context=new AudioEngine({latencyHint:'interactive'});}catch{}
  if(context){
    toast.dataset.soundEngine='web-audio';
    fetch(audio.src).then(response=>{if(!response.ok)throw new Error('Sound unavailable');return response.arrayBuffer();})
      .then(bytes=>context.decodeAudioData(bytes)).then(decoded=>{buffer=decoded;playSound();})
      .catch(()=>{if(context&&context.state!=='closed')context.close();context=null;toast.dataset.soundEngine='media';playSound();});
  }else toast.dataset.soundEngine='media';
  for(const name of gestures)addEventListener(name,activate,true);
  audio.volume=.8;
  audio.addEventListener('ended',()=>{toast.dataset.sound='ended';});
  return {
    unlock(){
      if(unlocked)return false;
      unlocked=pending=true;toast.dataset.state='waiting-for-audio';
      playSound();
      // Keep the popup and sound together when Edge requires a user gesture.
      if(context&&context.state==='suspended')context.resume().then(playSound).catch(()=>{});
      return true;
    }
  };
}
