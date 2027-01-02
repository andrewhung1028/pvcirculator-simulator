export const mobilePoster='/line-20-mobile.png'

// Reuse one player in Configure and the full-screen tour. Load only on play.
export function mountVideo(host,{showOptions=false}={}){
  const sources=[
    ['1080p','/mobile-dc04-1080p.mp4'],
    ['4K','/mobile-dc04-4k.mp4'],
    ['Pusher · 0:08','/mobile-dc04-pusher.mp4']
  ]
  host.classList.add('mobile-video')
  host.innerHTML=`
    <div class="movie-frame"><video playsinline muted preload="none" aria-label="Deployment animation" poster="${mobilePoster}" src="${sources[0][1]}"></video>
    <button class="movie-start" aria-label="Play deployment video"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3 21 12 6 21Z" fill="currentColor"/></svg></button></div>
    ${showOptions?`<div class="movie-options">
      <span>Deployment · 1:17</span>
      ${sources.map(([title],i)=>`<button aria-pressed="${i===0}">${title}</button>`).join('')}
    </div>`:''}
    <p role="status" hidden>Video unavailable. ${showOptions?'Try a different resolution or open the 3D tour.':'Open the 3D tour to explore deployment.'}</p>`
  const video=host.querySelector('video'),buttons=host.querySelectorAll('.movie-options button'),error=host.querySelector('p')
  const start=host.querySelector('.movie-start')
  const play=()=>video.play().catch(()=>{video.controls=true;start.hidden=true})
  start.onclick=play
  video.onplay=()=>{video.controls=true;start.hidden=true}
  let current=0
  video.onerror=()=>{error.hidden=false}
  buttons.forEach((button,i)=>button.onclick=()=>{
    if(i!==current){
      const time=i<2&&current<2&&!video.ended?video.currentTime:0
      current=i
      error.hidden=true
      video.src=sources[i][1]
      if(time)video.currentTime=time
      video.setAttribute('aria-label',i===2?'Infeed pusher installation':'Deployment animation')
      buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',n===i))
    }
    play()
  })
  function resetPreview(){
    if(!video.controls)return
    video.controls=false
    start.hidden=false
    video.load()
  }
  if(!showOptions)video.onended=resetPreview
  return ()=>{
    video.pause()
    if(!showOptions)resetPreview()
  }
}
