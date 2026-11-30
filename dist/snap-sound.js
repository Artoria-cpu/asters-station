export function createSnapSound(audio,{onBlocked=()=>{},onReady=()=>{}}={}){
  let context=null,buffer=null,current=null,sequence=0,pendingTimer=0,priming=null;
  audio.muted=false;
  const AudioEngine=globalThis.AudioContext||globalThis.webkitAudioContext;
  try{if(AudioEngine)context=new AudioEngine({latencyHint:'interactive'});}catch{}
  audio.dataset.state=context?'loading':'media';
  const decoded=context?fetch(audio.src).then(response=>{
    if(!response.ok)throw new Error('Snap sound unavailable');return response.arrayBuffer();
  }).then(bytes=>context.decodeAudioData(bytes)).then(decoded=>{buffer=decoded;audio.dataset.state='ready';})
    .catch(()=>{context?.close();context=null;audio.dataset.state='media';}):Promise.resolve();
  function blocked(){audio.dataset.state='blocked';onBlocked();}
  function prepare(){
    const request=sequence;
    if(!context){
      if(audio.dataset.state==='playing'){onReady();return Promise.resolve();}
      if(priming)return priming.promise;
      const operation={src:audio.src};priming=operation;
      // A silent waveform unlocks the element without relying on muted-autoplay permission.
      audio.src='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';audio.load();
      operation.promise=audio.play().then(()=>{
        if(priming!==operation||request!==sequence)return;
        audio.pause();audio.currentTime=0;audio.dataset.state='ready';onReady();
      }).catch(error=>{if(request===sequence&&error.name==='NotAllowedError')blocked();})
        .finally(()=>{if(priming===operation){audio.src=operation.src;audio.load();priming=null;}});
      return operation.promise;
    }
    if(context.state==='running'){onReady();return Promise.resolve();}
    return context.resume().then(()=>{if(context?.state==='running')onReady();})
      .catch(error=>{if(request===sequence&&error.name==='NotAllowedError')blocked();});
  }
  function stop(){
    sequence++;clearTimeout(pendingTimer);pendingTimer=0;
    if(priming){audio.src=priming.src;audio.load();priming=null;}
    current?.stop();current=null;audio.pause();audio.currentTime=0;
  }
  return {
    prepare,
    get runningContext(){return context?.state==='running'?context:null;},
    stop,
    play(){
      stop();const request=sequence,started=performance.now();
      function media(){
        audio.play().then(()=>{if(sequence===request){audio.dataset.state='playing';onReady();}})
          .catch(error=>{if(sequence===request){if(error.name==='NotAllowedError')blocked();else audio.dataset.state='unavailable';}});
      }
      function start(){
        // A late unlock must not replay an impact after the character has finished snapping.
        if(request!==sequence||performance.now()-started>250)return;
        if(context?.state==='running'&&buffer){
          current=context.createBufferSource();current.buffer=buffer;current.connect(context.destination);
          current.onended=()=>{if(sequence===request){current=null;audio.dataset.state='ended';}};
          current.start();audio.dataset.state='playing';onReady();
        }else if(!context)media();else blocked();
      }
      if(context?.state==='suspended'&&globalThis.navigator?.userActivation?.hasBeenActive===false){
        // Media playback may already be permitted even if Web Audio has never been resumed.
        media();
      }else if(context&&!(context.state==='running'&&buffer)){
        pendingTimer=setTimeout(()=>{pendingTimer=0;if(request===sequence&&context?.state!=='running')blocked();},250);
        Promise.all([decoded,prepare()]).then(()=>{
          if(request!==sequence)return;
          clearTimeout(pendingTimer);pendingTimer=0;start();
        });
      }else start();
      audio.dataset.plays=String(Number(audio.dataset.plays||0)+1);
    }
  };
}
