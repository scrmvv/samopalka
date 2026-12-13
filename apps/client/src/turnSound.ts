let audio:AudioContext|undefined;

// Unlock during a lobby gesture. Never queue a late chime for a missed turn.
function unlock(){
  if(!window.AudioContext)return;
  try {
    audio??=new AudioContext();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
  } catch { /* Sound is optional. */ }
}
window.addEventListener('pointerdown',unlock);
window.addEventListener('keydown',unlock);

export function notifyTurn(){
  if(audio?.state!=='running')return;
  const now=audio.currentTime;
  const tone=audio.createOscillator(),gain=audio.createGain();
  tone.frequency.value=880;
  gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(.09,now+.01);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.36);
  tone.connect(gain).connect(audio.destination);
  tone.start(now);tone.stop(now+.38);
}
