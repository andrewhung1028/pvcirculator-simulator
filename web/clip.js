import {icon,$,dialog,show} from './ui.js'

// Keep the source, ten-second boundary and playhead when enlarging the video.
export function expandClip(video,watch,station){
  const home=video.parentElement,playing=!video.paused,start=station.clip
  show(station.title,`<div id="clip-view"></div><div id="clip-bar">
    <button id="clip-play" aria-label="Play clip"></button>
    <input id="clip-time" aria-label="Clip position" type="range" min="0" max="10" step="0.01">
    <span id="clip-size"></span>
    <select id="clip-speed" aria-label="Clip speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option></select>
    <button id="clip-detail" aria-pressed="true">Detail</button>
  </div>`)
  const controls=new AbortController(),options={signal:controls.signal}
  const play=$('clip-play'),time=$('clip-time'),detail=$('clip-detail')
  function sync(){
    const paused=video.paused
    const title=paused?'Play clip':'Pause clip'
    if(play.title!==title){
      play.title=title
      play.setAttribute('aria-label',title)
      play.innerHTML=icon(paused?'play':'pause',16)
    }
    if(video.videoWidth)$('clip-size').textContent=video.videoWidth+' × '+video.videoHeight
    time.value=video.currentTime-start
  }
  $('clip-view').append(video)
  for(const name of ['loadedmetadata','timeupdate','play','pause','seeked'])video.addEventListener(name,sync,options)
  play.onclick=()=>video.paused?watch.click():video.pause()
  time.oninput=()=>{video.pause();video.currentTime=start+Math.min(9.95,+time.value)}
  $('clip-speed').onchange=e=>video.playbackRate=+e.target.value
  detail.onclick=()=>detail.setAttribute('aria-pressed',String(detail.getAttribute('aria-pressed')!=='true'))
  sync()
  if(playing||video.currentTime>=start+9.8)watch.click()
  dialog.addEventListener('close',()=>{
    controls.abort()
    video.pause()
    video.playbackRate=1
    home.prepend(video)
    watch.hidden=false
  },{once:true})
}
