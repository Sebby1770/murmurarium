// Only the marine canvas and its synthesizer feed the clip.
function recordAquarium(canvas,audio,$,download){
  const button=$("record"),status=$("clip-state");
  let recorder;
  if(window.MediaRecorder&&canvas.captureStream)button.hidden=false;
  function stop(){
    if(recorder?.state==="recording")recorder.stop();
  }
  button.onclick=()=>{
    if(recorder)return stop();
    let mix,stream,timer;
    const chunks=[];
    function cleanup(){
      clearInterval(timer);
      stream?.getTracks().forEach(track=>track.stop());
      mix?.close();
      recorder=null;
      button.textContent="Record 20s";status.textContent="";
      $("return").disabled=$("mute-choir").disabled=false;
    }
    try{
      stream=canvas.captureStream(30);
      mix=audio.output();
      if(mix?.track)stream.addTrack(mix.track);
      const types=["video/webm;codecs=vp9,opus","video/webm","video/mp4"];
      const mimeType=types.find(type=>MediaRecorder.isTypeSupported(type));
      recorder=new MediaRecorder(stream,{...(mimeType&&{mimeType}),videoBitsPerSecond:6500000});
      const started=performance.now();
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=()=>{
        const type=chunks[0]?.type||mimeType||"video/webm";
        cleanup();
        if(!chunks.length){status.textContent="No frames captured. Try recording again.";return;}
        const url=URL.createObjectURL(new Blob(chunks,{type}));
        download(url,"aquarium."+(type.includes("mp4")?"mp4":"webm"));
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      };
      recorder.start(1000);
      $("return").disabled=$("mute-choir").disabled=true;
      status.textContent=mix?"Recording with music":"Recording without sound";
      button.textContent="Stop · 20s";
      timer=setInterval(()=>{
        const left=Math.ceil(20-(performance.now()-started)/1000);
        if(left>0)button.textContent="Stop · "+left+"s";
        else stop();
      },200);
    }catch{
      cleanup();status.textContent="Video export unavailable here. You can still save the aquarium.";
    }
  };
  return {active:()=>!!recorder,stop};
}
