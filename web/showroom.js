import {blocked,emptyBins,emptyCart,frameCart,advanceExchange,outlets,byAGV} from './recovery.js'
import {modelFor} from './models.js'
import {$,all,dialog,icon,notify,show} from './ui.js'
import {createScene} from './scene.js'
import {stops,phase,available,tickLine,beginBatch,palletView,panelTimes,displayPosition,seek} from './process.js'
import {layoutHTML,bindLayout} from './layout.js'
import {customer} from './customer.js'
import {consolePanel} from './plc.js'
import {guided} from './guided.js'

const state={time:0,run:false,loop:true,shell:true,version:'2.2',plan:'Premium',plus:false,focus:-1,speed:1,count:0,stepping:false,exchange:-1,progress:0,baseCount:0,batch:0,pallet:0,tail:[],...emptyCart(),bins:emptyBins(),recovered:emptyBins(),pending:emptyBins(),draining:false,mass:19}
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
  if($('filter')){
    $('filter').hidden=shell
    $('flow-key').hidden=shell||scene?.cam.view!=='filter'
    $('filter').setAttribute('aria-pressed',String(scene?.cam.view==='filter'))
  }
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
  $('loop').disabled=state.draining||state.exchange>=0
  exchangeLabel()
  $('time').disabled=blocked(state)||!!state.batch||state.draining||state.exchange>=0
  $('status').lastElementChild.textContent=(run?'Running':time===7?'Complete':time>0?'Paused':'Ready')+(loop&&state.count?' · '+state.count:'')
  $('play').disabled=state.draining||blocked(state)||state.exchange>=0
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
  if(state.pallet&&state.run){
    const {remaining,empty}=palletView(state)
    const label=empty?'Pallet empty':remaining+' left'
    if($('status').lastElementChild.textContent!==label)$('status').lastElementChild.textContent=label
  }
  if(blocked(state))$('status').lastElementChild.textContent=state.frameHeld?(frameCart(state).action==='level'?'Level frames':'Change cart'):'Danger'
  const activeStations=state.batch?panelTimes(state).map(t=>phase(t,state.plan)):[]
  const selected=state.frameHeld?3:focus>=0?focus:run||time>0&&time<7?phase(time,state.plan):-1
  const label=selected<0?'':stops[selected].short
  if($('active').textContent!==label){
    $('active').textContent=label
    if(selected>=0 && innerWidth<900)stations[selected].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'})
  }
  stations.forEach((el,i)=>{
    pins[i].classList.toggle('current',i===selected||activeStations.includes(i))
    el.classList.toggle('selected',i===selected||activeStations.includes(i))
    el.classList.toggle('done',time>0&&(i<phase(state.tail.at(-1)??time,state.plan)||time===7))
    const status=i===selected?(run?'Active':'Selected'):el.classList.contains('done')?'Complete':'Idle'
    el.title=stops[i].title+' · '+status
  })
}
function overview(mode=state.shell?'operator':'orbit'){
  state.focus=-1
  $('card').querySelector('video')?.pause()
  $('card').replaceChildren();$('card').hidden=true
  camera(mode)
  refresh()
}
function select(i,preserve=false){
  if(state.exchange>=0&&!preserve)return
  if(!available(i,state.plan))return
  if(!preserve){
    state.focus=i
    if(!state.batch&&!state.draining&&!state.frameHeld){
      state.stepping=false;state.run=false;state.time=stops[i].at;state.pallet=0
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
  card.querySelector('video')?.pause()
  card.hidden=false
  const url=official+'/videos/'+s.video+'.mp4'
  card.innerHTML=`<div class="row"><span class="cardnum">${num(i)} / 07</span>
    ${[2,4,5].includes(i)?`<button id="bags" aria-label="Collection bag close-up" aria-pressed="false" title="Collection bag close-up">${icon('inside',15)} Bags</button>`:''}
    <button class="bare" id="prev" aria-label="Previous stop">${icon('prev')}</button>
    <button class="bare" id="next" aria-label="Next stop">${icon('next')}</button>
    <button class="bare" id="back" aria-label="Return to overview">${icon('close')}</button></div>
    <h2>${s.title}</h2><p>${description}</p>
    ${hasClip?`<div class="footage"><video playsinline muted preload="metadata" aria-label="${s.caption} footage" src="${url}#t=${s.clip},${s.clip+10}"></video><figcaption>${s.caption} · 10 s</figcaption><button id="watch">${icon('play',14)} Watch clip</button></div>`:''}
    ${i===4?`<button id="filter" class="question" aria-pressed="false" ${state.shell?'hidden':''}>${icon('inside',15)} First filter · View separation</button><p id="flow-key" hidden><span>↓ Flakes</span> <span>↑ Fines</span> · Simulated flow</p>`:''}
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
      watch.hidden=true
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
    video.muted=true
    watch.hidden=true
    video.play().catch(()=>{if(watch.isConnected)watch.hidden=false})
    video.onerror=()=>{if(watch.isConnected){watch.hidden=false;watch.textContent='Clip unavailable';watch.disabled=true}}
  }
  const step=d=>{let j=i;do{j=(j+d+7)%7}while(!available(j,state.plan));select(j)}
  if($('filter'))$('filter').onclick=()=>{
    camera(scene?.cam.view==='filter'?'station':'filter')
    refresh()
  }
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
  if(state.draining||blocked(state)||state.exchange>=0)return
  state.stepping=step&&!state.run
  if(!state.run){
    if(state.time>=7){state.time=state.pallet=state.count=0}
    if(state.loop&&!state.batch&&!step)beginBatch(state,plc.quantity())
    if(state.batch&&state.count>state.baseCount&&state.time===0)state.time=.5
    if(state.focus>=0&&!state.stepping&&(!state.batch||state.focus!==0&&state.time===0))overview()
  }
  state.run=!state.run
  refresh()
}
function reset(){
  state.stepping=false
  $('message').hidden=true
  plc?.event('Line reset')
  Object.assign(state,{time:0,run:false,exchange:-1,progress:0,baseCount:0,batch:0,pallet:0,tail:[],...emptyCart(),bins:emptyBins(),recovered:emptyBins(),pending:emptyBins(),draining:false})
  state.count=0;overview()
}
$('reset').onclick=reset
$('home').onclick=()=>overview()
$('play').onclick=()=>play()
$('speed').onclick=()=>{state.speed=state.speed===32?1:state.speed*2;refresh()}
function changeFeed(enabled){
  state.loop=enabled
  if(enabled&&state.run&&!state.batch)beginBatch(state,plc.quantity())
  refresh()
}
$('loop').onchange=e=>changeFeed(e.target.checked)
$('time').oninput=e=>{
  const t=seek(Number(e.target.value)/1000,state.plan)
  state.stepping=false
  state.run=false;state.time=t;state.pallet=0
  if(state.focus>=0)overview()
  refresh()
}
function display(shell){
  if(state.shell===shell)return
  state.shell=shell
  if(shell&&scene?.cam.view==='filter')camera('station')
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
  <p><strong>Start line</strong> runs the batch with automatic feed. Each pallet holds up to 20 panels. Turn off continuous feed before starting to preview one panel on the timeline.</p>
  <p>Open <strong>Virtual PLC</strong> to the right of Guided tour. Start checks the line and opens feed settings. Use manual feed for one panel at a time or automatic feed for a batch. Hold Stop for one second to stop feeding and finish the panels already in the line. Reset clears the run immediately. Select a station to inspect it. Step runs the rest of that station and pauses at the next one. Double-click the divider to restore the default width.</p>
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
function exchangeLabel(){
  const box=$('exchange'),i=state.exchange
  box.hidden=i<0
  if(i<0)return
  const action=byAGV(i)?'AGV':'Operator · Electric pallet truck'
  const portion=state.progress
  const title=action+' · '+outlets[i].name
  const stage=portion<.18?'Approaching':portion<.30?(byAGV(i)?'Lifting load':'Releasing loops'):
    portion<.5?'Removing load':portion<.71?'Delivering replacement':portion<.82?(byAGV(i)?'Lowering load':'Securing loops'):'Finishing changeover'
  if(box.firstChild.textContent!==title)box.firstChild.textContent=title
  if(box.lastChild.textContent!==stage)box.lastChild.textContent=stage
}
let last=performance.now()
function frame(now){
  const delta=Math.min(.3,(now-last)*.001)
  last=now
  if(state.exchange>=0&&!document.body.classList.contains('following')){
    const done=advanceExchange(state,delta)
    dirty=true
    if(done){
      const msg=outlets[done.i].name+' changed · '+done.load.toFixed(2)+' kg removed'
      plc.event(msg)
      notify(msg)
      refresh()
    }else exchangeLabel()
  }
  if(state.run){
    const {stepping,draining,batch,baseCount}=state
    const completed=tickLine(state,delta*state.speed*7/60)
    if(state.baseCount!==baseCount)plc.event('Pallet '+(1+state.baseCount/20)+' · '+state.pallet+' panels')
    if(!state.run&&blocked(state)&&!document.body.classList.contains('following')){
      if(state.frameHeld)plc.show(true)
      else plc.recovery()
    }
    if(completed&&draining&&!state.run)plc.event('Stop complete · Line clear')
    else if(completed&&batch&&!state.batch)plc.event('Batch complete')
    if(completed&&draining&&!state.run||stepping&&!state.run&&state.focus>=0)overview()
    else if(completed||!state.run)refresh()
    else timeline()
  }
  if(scene&&(dirty||state.run||scene.dirty())){
    scene.draw(state,Math.max(.001,delta));dirty=false;tours.align()
  }
  requestAnimationFrame(frame)
}
plc=consolePanel({state,refresh,play,reset,select,overview,changeFeed,beforeOpen(){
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
