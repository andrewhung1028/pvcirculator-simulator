import {$,all,dialog,icon,notify,show} from './ui.js'
import {createScene} from './scene.js'
import {stops,phase,available,advance,displayPosition,seek} from './process.js'
import {layoutHTML,bindLayout} from './layout.js'
import {customer} from './customer.js'
import {guided} from './guided.js'

const state={time:0,run:false,loop:false,shell:false,plan:'Premium',plus:false,focus:-1,speed:1}
let scene,dirty=true,count=0,viewMode='orbit'
const num=i=>String(i+1).padStart(2,'0')
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const secs=t=>Math.round(displayPosition(t,state.plan)*60/7)
const official='https://www.pvcirconomy.com'
function camera(mode){
  viewMode=mode
  scene?.view(mode)
  all('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===mode))
}
function refresh(){
  dirty=true
  const {plan,plus,focus,shell,run,loop,speed,time}=state
  document.body.classList.toggle('focused',focus>=0)
  $('heading').hidden=focus>=0
  $('views').hidden=focus>=0 && innerWidth>=720
  $('tip').hidden=focus>=0
  $('title').textContent=plan+(plus?' + PLUS':'')
  $('sub').textContent=plan==='Premium'&&!plus?'Solar panel recycling line':'Illustrative configuration'
  $('inside').setAttribute('aria-pressed',String(!shell))
  $('inside').innerHTML=icon(shell?'inside':'outside')+'<span>'+(shell?'See inside':'Exterior')+'</span>'
  $('play').innerHTML=icon(run?'pause':'play')+(run?'Pause':time===7?'Replay':time>0?'Resume':'Start line')
  $('speed').textContent=speed+'×'
  $('loop').checked=loop
  $('status').lastElementChild.textContent=(run?'Running':time===7?'Complete':time>0?'Paused':'Ready')+(loop&&count?' · '+count:'')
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
  const selected=focus>=0?focus:run||time>0&&time<7?phase(time):-1
  const label=selected<0?'':stops[selected].short
  if($('active').textContent!==label){
    $('active').textContent=label
    if(selected>=0 && innerWidth<900)stations[selected].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'})
  }
  stations.forEach((el,i)=>{
    el.classList.toggle('selected',i===selected)
    el.classList.toggle('done',i<6&&time>0&&(i<phase(time)||time===7))
    const status=i===selected?(run?'Active':'Selected'):el.classList.contains('done')?'Complete':'Idle'
    el.title=stops[i].title+' · '+status
  })
}
function overview(mode='orbit'){
  state.focus=-1
  $('card').replaceChildren();$('card').hidden=true
  camera(mode)
  refresh()
}
function select(i,preserve=false){
  if(!available(i,state.plan))return
  if(!preserve){
    state.focus=i;state.run=false;state.shell=false;state.time=stops[i].at
    camera('station')
  }
  refresh()
  const s=stops[i]
  let description=s.description
  if(state.plan!=='Premium'&&i===0)description='Feed panels with the junction boxes already removed. The model illustrates the transfer to the frame removal bay.'
  if(state.plan==='Economic'&&i===5)description='Separate outlets collect the aluminum frame and backsheet. Glass and cell material leave together.'
  if(state.plan==='Economic'&&i===3)description='The Economic configuration removes the backsheet. Cell separation and glass cleaning require an upgraded line.'
  if(state.plan==='Economic'&&i===4)description='Glass remains bonded to the cell layer on this line. Select Basic or Premium for separate cell recovery and glass cleaning.'
  const hasClip=s.clip!==null&&!(state.plan==='Economic'&&[3,4].includes(i))
  const card=$('card')
  card.hidden=false
  const url=official+'/videos/'+(i===5?'pvc-process-06.mp4':'pvc-operation.mp4')
  card.innerHTML=`<div class="row"><span class="cardnum">${num(i)} / 07</span>
    <button class="bare" id="prev" aria-label="Previous stop">${icon('prev')}</button>
    <button class="bare" id="next" aria-label="Next stop">${icon('next')}</button>
    <button class="bare" id="back" aria-label="Return to overview">${icon('close')}</button></div>
    <h2>${s.title}</h2><p>${description}</p>
    ${hasClip?`<div class="footage"><video playsinline muted preload="metadata" aria-label="${s.title} machine footage" src="${url}#t=${s.clip},${s.clip+10}"></video><figcaption>PV Circonomy · 10 s</figcaption><button id="watch">${icon('play',14)} Watch clip</button></div>`:i===6?`<div class="footage"><img src="${official}/images/pvc-feedstock-broken.jpg" alt="Damaged solar panel"></div>`:''}
    <div class="out"><b>Output</b> · ${state.plan==='Economic'&&i===4?'Glass with cell layer':state.plan==='Economic'&&i===3?'Backsheet':s.output}</div>
    <button id="ask" class="question">${i===6?icon('config')+' Compare lines':icon('message')+' Ask about this stop'}</button>
    ${i===6?'<button id="askPlus" class="question">Ask about PLUS</button>':''}`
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
  $('prev').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  $('back').onclick=()=>overview()
  $('ask').onclick=()=>i===6?client.configure():client.question(i)
  if(i===6)$('askPlus').onclick=()=>client.question(i)
}
$('pins').innerHTML=stops.map((s,i)=>`<button class="pin" hidden aria-label="${s.title}">${num(i)}<span>${s.title}</span></button>`).join('')
const compact=['Feed','J-box','Frame','Layers','Glass','Sort','PLUS']
$('stations').innerHTML=stops.map((s,i)=>`<button aria-label="${num(i)} ${s.short}"><b>${num(i)}</b><span>${s.short}</span><span>${compact[i]}</span></button>`).join('')
const pins=all('.pin'),stations=all('#stations button')
stations.forEach((b,i)=>{
  b.onmouseenter=()=>pins[i].classList.add('highlight')
  b.onmouseleave=()=>pins[i].classList.remove('highlight')
  b.onclick=pins[i].onclick=()=>select(i)
})
function play(){
  if(!state.run){
    if(state.time>=7||state.focus===6)state.time=0
    state.shell=false
    if(state.focus>=0)overview()
  }
  state.run=!state.run
  refresh()
}
function reset(){
  Object.assign(state,{time:0,run:false,shell:false})
  count=0;overview()
}
$('reset').onclick=reset
$('home').onclick=()=>overview()
$('play').onclick=play
$('speed').onclick=()=>{state.speed=state.speed===4?.5:state.speed*2;refresh()}
$('loop').onchange=e=>{state.loop=e.target.checked;refresh()}
$('time').oninput=e=>{
  const t=seek(Number(e.target.value)/1000,state.plan)
  state.run=false;state.time=t;state.shell=false
  if(state.focus>=0)overview()
  refresh()
}
$('inside').onclick=()=>{state.shell=!state.shell;refresh()}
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
  <p><strong>Start line</strong> reveals the mechanisms and runs one panel through a 60-second Premium demonstration. Pause, move the timeline, or turn on continuous feed to repeat the cycle.</p>
  <p>The virtual PLC runs in this browser. Timing and movement illustrate the process and do not control a machine.</p>
  <p>For a floor plan, choose <strong>Measure</strong>. To see real equipment in California in late February, choose <strong>Book a tour</strong>.</p>
  <button id="again">Reset demonstration</button></div>`)
  $('again').onclick=()=>{dialog.close();reset()}
}
const client=customer({state,reset,select,overview,refresh})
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
  if(document.body.classList.contains('following')||dialog.open||e.target.closest('input,button,textarea,select'))return
  if(e.key==='Escape')overview()
  if(e.code==='Space'){e.preventDefault();play()}
})
addEventListener('resize',()=>{if(state.focus===-1&&scene?.cam.view==='orbit')camera('orbit');refresh()})
let last=performance.now()
function frame(now){
  const delta=Math.min(.3,(now-last)*.001)
  last=now
  if(state.run){
    const a=advance(state.time,delta*state.speed*7/60,state.plan,state.loop)
    state.time=a.time;state.run=a.run
    if(a.completed){count++;refresh()}
    timeline()
  }
  if(scene&&(dirty||state.run||scene.dirty())){
    scene.draw(state,Math.max(.001,delta));dirty=false;tours.align()
  }
  requestAnimationFrame(frame)
}
refresh()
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
