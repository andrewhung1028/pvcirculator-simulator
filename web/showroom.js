import {modelFor} from './models.js'
import {$,all,dialog,icon,notify,show} from './ui.js'
import {createScene} from './scene.js'
import {stops,phase,available,tickLine,displayPosition,seek} from './process.js'
import {layoutHTML,bindLayout} from './layout.js'
import {customer} from './customer.js'
import {consolePanel} from './plc.js'
import {guided} from './guided.js'

const state={time:0,run:false,loop:false,shell:true,version:'2.2',plan:'Premium',plus:false,focus:-1,speed:1,count:0,stepping:false,batch:0,draining:false,mass:19}
let scene,plc,dirty=true,viewMode='operator'
const num=i=>String(i+1).padStart(2,'0')
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const secs=t=>Math.round(displayPosition(t,state.plan)*60/7)
const official='https://www.pvcirconomy.com'
function camera(mode){
  viewMode=mode
  scene?.view(mode,state.shell,state.focus)
  all('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===mode))
}
function refresh(){
  dirty=true
  const {plan,plus,focus,shell,run,loop,speed,time}=state
  document.body.classList.toggle('focused',focus>=0)
  $('heading').hidden=focus>=0
  $('views').hidden=focus>=0 && (innerWidth>=1024||$('hmi').hidden&&$('booking').hidden&&innerWidth>=720)
  $('bags')?.setAttribute('aria-pressed',String(scene?.cam.view==='bags'))
  $('tip').hidden=focus>=0
  const {version,label}=modelFor(state)
  $('version').textContent=version
  $('title').textContent=label+(plus?' + PLUS':'')
  $('sub').textContent=version==='2.2'&&!plus?'Solar panel recycling line':'Illustrative configuration'
  $('process').setAttribute('aria-pressed',String(!shell))
  all('[data-view=operator],[data-view=service]').forEach(b=>b.hidden=!shell)
  $('rendered').setAttribute('aria-pressed',String(shell))
  $('play').innerHTML=icon(run?'pause':'play')+(run?'Pause':time===7?'Replay':time>0?'Resume':'Start line')
  $('speed').textContent=speed+'×'
  $('loop').checked=loop
  $('loop').disabled=state.draining
  $('play').disabled=state.draining
  $('time').disabled=!!state.batch||state.draining
  $('status').lastElementChild.textContent=(run?'Running':time===7?'Complete':time>0?'Paused':'Ready')+(loop&&state.count?' · '+state.count:'')
  $('status').classList.toggle('paused',!run&&time>0&&time<7)
  $('duration').textContent=clock(secs(7))
  all('#stations button').forEach((b,i)=>{b.hidden=!available(i,plan)})
  timeline()
}
function timeline(){
  const {time,focus,run}=state
  const position=displayPosition(time,state.plan)
  $('time').max=displayPosition(7,state.plan)*1000
  $('time').value=position*1000
  $('time').style.setProperty('--value',position/displayPosition(7,state.plan)*100+'%')
  $('elapsed').textContent=clock(secs(time))
  plc?.update(state.count,state.stepping)
  const selected=focus>=0?focus:run||time>0&&time<7?phase(time,state.plan):-1
  const label=selected<0?'':stops[selected].short
  if($('active').textContent!==label){
    $('active').textContent=label
    if(selected>=0 && innerWidth<900)stations[selected].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'})
  }
  stations.forEach((el,i)=>{
    pins[i].classList.toggle('current',i===selected)
    el.classList.toggle('selected',i===selected)
    el.classList.toggle('done',time>0&&(i<phase(time,state.plan)||time===7))
    const status=i===selected?(run?'Active':'Selected'):el.classList.contains('done')?'Complete':'Idle'
    el.title=stops[i].title+' · '+status
  })
}
function overview(mode=state.shell?'operator':'orbit'){
  state.focus=-1
  $('card').replaceChildren();$('card').hidden=true
  camera(mode)
  refresh()
}
function select(i,preserve=false){
  if(!available(i,state.plan))return
  if(!preserve){
    state.focus=i
    if(!state.batch&&!state.draining){
      state.stepping=false;state.run=false;state.time=stops[i].at
    }
    camera('station')
  }
  refresh()
  const s=stops[i]
  let description=s.description
  if(state.plan!=='Premium'&&i===0)description='The AGV delivers panels with the junction boxes already removed. The model illustrates the transfer to the frame removal bay.'
  const bonded=state.plan==='Economic'&&i===6
  if(bonded)description='Glass leaves with the cell layer attached. Standard and Premium include cell separation and glass cleaning.'
  const hasClip=!bonded
  const card=$('card')
  card.hidden=false
  const url=official+'/videos/'+s.video+'.mp4'
  card.innerHTML=`<div class="row"><span class="cardnum">${num(i)} / 07</span>
    ${[2,4,5].includes(i)?`<button id="bags" aria-label="Collection bag close-up" aria-pressed="false" title="Collection bag close-up">${icon('inside',15)} Bags</button>`:''}
    <button class="bare" id="prev" aria-label="Previous stop">${icon('prev')}</button>
    <button class="bare" id="next" aria-label="Next stop">${icon('next')}</button>
    <button class="bare" id="back" aria-label="Return to overview">${icon('close')}</button></div>
    <h2>${s.title}</h2><p>${description}</p>
    ${hasClip?`<div class="footage"><video playsinline muted preload="metadata" aria-label="${s.caption} footage" src="${url}#t=${s.clip},${s.clip+10}"></video><figcaption>${s.caption} · 10 s</figcaption><button id="watch">${icon('play',14)} Watch clip</button></div>`:''}
    <div class="out"><b>Output</b> · ${bonded?'Glass with cell layer':s.output}</div>
    <button id="ask" class="question">${icon('message')} Ask about this stop</button>
    ${i===6?'<button id="compare" class="question">Compare lines &amp; PLUS</button>':''}`
  card.scrollTop=0
  if(hasClip){
    const video=card.querySelector('video'),watch=$('watch')
    const stop=()=>{video.pause();watch.hidden=false}
    // A frame callback bounds the preview even if timeupdate events are infrequent.
    let previewFrame
    const checkFrame=(_,frame)=>{
      if(!watch.isConnected||video.paused)return
      if(frame.mediaTime>=s.clip+9.96)stop()
      else previewFrame=video.requestVideoFrameCallback(checkFrame)
    }
    video.onplaying=()=>{
      if(video.requestVideoFrameCallback){
        if(previewFrame!==undefined)video.cancelVideoFrameCallback(previewFrame)
        previewFrame=video.requestVideoFrameCallback(checkFrame)
      }
    }
    video.ontimeupdate=()=>{if(video.currentTime>=s.clip+10)stop()}
    video.onloadedmetadata=()=>{if(video.currentTime<s.clip)video.currentTime=s.clip}
    video.onended=stop
    video.onpause=()=>watch.hidden=false
    video.onclick=stop
    watch.onclick=async()=>{
      if(video.currentTime>=s.clip+9.8||video.currentTime<s.clip)video.currentTime=s.clip
      try{await video.play();watch.hidden=true}catch{notify('Clip unavailable. Check your connection.')}
    }
    video.onerror=()=>{if(watch.isConnected){watch.textContent='Clip unavailable';watch.disabled=true}}
  }
  const step=d=>{let j=i;do{j=(j+d+7)%7}while(!available(j,state.plan));select(j)}
  if($('bags'))$('bags').onclick=()=>{
    camera(scene?.cam.view==='bags'?'station':'bags')
    refresh()
  }
  $('prev').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  $('back').onclick=()=>overview()
  $('ask').onclick=()=>client.question(i)
  if(i===6)$('compare').onclick=()=>client.configure()
}
$('pins').innerHTML=stops.map((s,i)=>`<button class="pin" hidden aria-label="${s.title}">${num(i)}<span>${s.title}</span></button>`).join('')
$('stations').innerHTML=stops.map((s,i)=>`<button aria-label="${num(i)} ${s.short}"><b>${num(i)}</b><span>${s.short}</span><span>${s.compact}</span></button>`).join('')
const pins=all('.pin'),stations=all('#stations button')
stations.forEach((b,i)=>{
  b.onmouseenter=()=>pins[i].classList.add('highlight')
  b.onmouseleave=()=>pins[i].classList.remove('highlight')
  b.onclick=pins[i].onclick=()=>select(i)
})
function play(step=false){
  if(state.draining)return
  state.stepping=step&&!state.run
  if(!state.run){
    if(state.time>=7)state.time=0
    if(state.focus>=0&&!state.stepping)overview()
  }
  state.run=!state.run
  refresh()
}
function reset(){
  state.stepping=false
  plc?.event('Line reset')
  Object.assign(state,{time:0,run:false,batch:0,draining:false})
  state.count=0;overview()
}
$('reset').onclick=reset
$('home').onclick=()=>overview()
$('play').onclick=()=>play()
$('speed').onclick=()=>{state.speed=state.speed===4?.5:state.speed*2;refresh()}
$('loop').onchange=e=>{state.loop=e.target.checked;refresh()}
$('time').oninput=e=>{
  const t=seek(Number(e.target.value)/1000,state.plan)
  state.stepping=false
  state.run=false;state.time=t
  if(state.focus>=0)overview()
  refresh()
}
function display(shell){
  if(state.shell===shell)return
  state.shell=shell
  if(state.focus<0)camera(shell?'operator':'orbit')
  refresh()
}
$('process').onclick=()=>display(false)
$('rendered').onclick=()=>display(true)
$('fit').onclick=()=>overview()
$('in').onclick=()=>scene?.zoom(1.2)
$('out').onclick=()=>scene?.zoom(1/1.2)
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Use your browser’s full screen control.')}}
all('[data-view]').forEach(b=>{
  b.setAttribute('aria-label',b.textContent)
  b.onclick=()=>overview(b.dataset.view)
})
function help(){
  show('Explore PV Circulator',`<div class="stack"><p>Choose a yellow marker or a station name to move closer. Drag to orbit, scroll or pinch to zoom. Use Shift and drag to pan.</p>
  <p>Choose <strong>Process</strong> to see inside or <strong>Rendered</strong> to see the enclosed line. You can switch while it runs.</p>
  <p><strong>Start line</strong> runs one panel through a 60-second Premium demonstration. Pause, move the timeline, or turn on continuous feed to repeat the cycle.</p>
  <p>Open <strong>Virtual PLC</strong> to the right of Guided tour. Start checks the line and opens feed settings. Use manual feed for one panel at a time or automatic feed for a batch. Hold Stop for one second to finish the current panel and return home. Reset clears the run immediately. Select a station to inspect it. Step runs the rest of that station and pauses at the next one. Double-click the divider to restore the default width.</p>
  <p>The virtual PLC runs in this browser. Timing and movement illustrate the process and do not control a machine.</p>
  <p>For a floor plan, choose <strong>Measure</strong>. To see real equipment in California in late February, choose <strong>Book a tour</strong>.</p>
  <button id="again">Reset demonstration</button></div>`)
  $('again').onclick=()=>{dialog.close();reset()}
}
// Booking and the PLC share a single side column. Swapping panels leaves
// the current camera, playback and unsent form fields intact.
let restorePLC=false
function setBooking(open){
  $('booking').hidden=!open
  $('book').setAttribute('aria-expanded',String(open))
  document.body.classList.toggle('with-booking',open)
  refresh()
}
function openBooking(){
  if(dialog.open)dialog.close()
  if($('booking').hidden){
    restorePLC=!$('hmi').hidden
    if(restorePLC)plc.show(false)
    setBooking(true)
  }
  $('booking-title').focus({preventScroll:true})
}
function closeBooking(){
  setBooking(false)
  $('booking-body').replaceChildren()
  if(restorePLC)plc.show(true)
  $('book').focus({preventScroll:true})
}
$('booking-close').onclick=closeBooking
const client=customer({state,reset,select,openBooking,closeBooking})
const tours=guided({state,getScene:()=>scene,select,overview,refresh})
function page(name){
  if(document.body.classList.contains('following')&&!['guide','help'].includes(name)){notify('Leave the guided tour to explore independently.');return}
  if(name==='overview'){dialog.close();overview()}
  if(name==='measure'){show('Measure your space',layoutHTML(state));bindLayout($('body'),state)}
  if(name==='configure')client.configure()
  if(name==='updates')client.updates()
  if(name==='guide')tours.guide()
  if(name==='help')help()
}
all('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page))
$('help').onclick=help
$('menu').onclick=()=>{
  show('Showroom tools','<div class="stack">'+all('#pages button').map(b=>b.outerHTML).join('')+'<button data-page="help">How to explore</button></div>')
  all('#body [data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page))
}
$('book').onclick=()=>client.visit()
$('share').onclick=()=>client.share()
addEventListener('keydown',e=>{
  if(dialog.open)return
  if(e.key==='Escape'&&!$('booking').hidden){
    closeBooking()
    return
  }
  if(document.body.classList.contains('following'))return
  if(e.key==='Escape'&&e.target.closest('#hmi,#hmi-divider,#plc-toggle')){
    $('hmi-close').click()
    return
  }
  if(e.target.closest('input,button,textarea,select'))return
  if(e.key==='Escape'){
    if(state.focus<0&&!$('hmi').hidden)plc.show(false)
    else overview()
  }
  if(e.code==='Space'){e.preventDefault();play()}
})
addEventListener('resize',()=>{if(state.focus===-1&&scene?.cam.view==='orbit')camera('orbit');refresh()})
let last=performance.now()
function frame(now){
  const delta=Math.min(.3,(now-last)*.001)
  last=now
  if(state.run){
    const {stepping,draining,batch}=state
    const completed=tickLine(state,delta*state.speed*7/60)
    if(completed&&draining)plc.event('Stop complete · Returned to home')
    else if(completed&&batch&&!state.batch)plc.event('Batch complete')
    if(completed&&draining||stepping&&!state.run&&state.focus>=0)overview()
    else if(completed||!state.run)refresh()
    else timeline()
  }
  if(scene&&(dirty||state.run||scene.dirty())){
    scene.draw(state,Math.max(.001,delta));dirty=false;tours.align()
  }
  requestAnimationFrame(frame)
}
plc=consolePanel({state,refresh,play,reset,select,overview,beforeOpen(){
  if(!$('booking').hidden)setBooking(false)
}})
plc.init()
requestAnimationFrame(frame)
createScene($('stage'),pins).then(s=>{
  scene=s;camera(viewMode);dirty=true;$('loading').hidden=true
}).catch(e=>{
  console.warn('3D unavailable',e.message)
  $('loading').textContent='3D unavailable. Enable WebGL or choose a station below to view machine footage.'
})
// A booth operator can opt into a shared-device reset without affecting visitors' own phones.
if(new URLSearchParams(location.search).has('kiosk')&&!sessionStorage.getItem('desk')){
  let lastInput=Date.now()
  for(const name of ['pointerdown','pointermove','keydown','wheel','input'])
    addEventListener(name,()=>lastInput=Date.now(),{passive:true})
  setInterval(()=>{
    if(document.body.classList.contains('inroom'))lastInput=Date.now()
    if(Date.now()-lastInput>120000){
      sessionStorage.removeItem('pass')
      location.replace('/?kiosk=1')
    }
  },5000)
}
client.init()
tours.init()
