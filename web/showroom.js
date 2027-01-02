import {showSpecs} from './specifications.js'
import {mobileTour} from './mobile/mobile.js'
import {bindPreferences,marketReady,market} from './preferences.js'
import {accounts} from './account.js'
import {calculator,updateProduction,setScenario} from './business.js'
import {track,enabled,privacySignal,resetCampaign} from './marketing.js'
import {infeedStatus} from './infeed.js'
import {runTime,timing,elapsedAt,positionAt,clockState,referenceLength} from './timing.js'
import {dispatch,deliver,canPlay,automaticService,resumeService} from './transfers.js'
import {expandClip} from './clip.js'
import {blocked,emptyBins,emptyCart,advanceExchange,outlets,byAGV} from './recovery.js'
import {modelFor} from './models.js'
import {$,all,bindDivider,dialog,icon,notify,show} from './ui.js'
import {inspectLink} from './inspection30.js'
import {createScene} from './scene.js'
import {materialFor,materialList} from './recovered.js'
import {materialLinks,renderMaterial} from './material-card.js'
import {stops,stopsFor,phase,available,tickLine,beginBatch,palletSize,panelTimes} from './process.js'
import {layoutHTML,bindLayout} from './layout.js'
import {customer} from './customer.js'
import {consolePanel} from './plc.js'
import {quickEstimate} from './quick.js'
import {guided} from './guided.js'

const {version,plan}=modelFor()
const state={...clockState(),recipeSize:palletSize,lengthMm:referenceLength,time:0,run:false,loop:true,autoResume:false,shell:true,version,plan,plus:false,focus:-1,speed:16,count:0,stepping:false,exchange:-1,progress:0,delivery:false,resumeRequired:false,glassSheets:0,glassReady:false,baseCount:0,batch:0,pallet:0,tail:[],...emptyCart(),bins:emptyBins(),recovered:emptyBins(),pending:emptyBins(),draining:false,mass:19}
let scene,plc,desk,inspection,dirty=true,viewMode='operator'
const num=i=>String(i+1).padStart(2,'0')
const clock=t=>t>=3600?runTime(t):Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const profile=()=>timing(state.plan,state.lengthMm,state.version)
const official='https://www.pvcirconomy.com'
function defaultView(){
  if(!$('measure').hidden)return 'layout'
  return state.shell?'operator':'orbit'
}
function camera(mode){
  if(mobile.active)return
  viewMode=mode
  scene?.view(mode,state.shell,state.focus,!$('measure').hidden)
  const button=mode==='layout'?'top':mode
  all('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===button))
}
function refresh(){
  syncSpecs()
  if(mobile.active)return
  dirty=true
  const {plan,plus,focus,shell,run,loop,speed,time}=state
  document.body.classList.toggle('focused',focus>=0)
  $('heading').hidden=focus>=0
  $('views').hidden=focus>=0 && (innerWidth>=1024||innerWidth>=720&&!document.querySelector('#exhibit aside:not([hidden])'))
  if(!$('measure').hidden && market!==undefined)syncMeasure?.(state,market)
  $('bags')?.setAttribute('aria-pressed',String(scene?.cam.view==='bags'))
  if($('filter')){
    const active=!shell&&scene?.cam.view==='filter'
    $('filter').hidden=shell
    $('flow-key').hidden=!active
    $('filter').setAttribute('aria-pressed',String(active))
    $('filter').innerHTML=icon(active?'left':'inside',15)+(active?'Back to milling':'First filter · View separation')
    const footage=$('card').querySelector('.footage')
    if(footage){
      footage.hidden=active
      if(active)footage.querySelector('video').pause()
    }
    const preview=!run&&!state.batch&&!state.draining
    $('flow-toggle').hidden=!preview
    $('flow-linked').hidden=preview
    const paused=scene?.cam.flowPaused
    $('flow-toggle').innerHTML=icon(paused?'play':'pause',14)+(paused?'Play flow':'Pause flow')
  }
  $('inspect-tip').hidden=shell
  $('detail-back').hidden=shell||!scene?.cam.detail
  $('tip').hidden=focus>=0
  const {version,label}=modelFor(state)
  $('version').textContent=version
  $('title').textContent=label+(plus?' + PLUS':'')
  $('sub').textContent=!$('measure').hidden?'AGV route · Infeed, frame cart and glass outfeed':
    version==='2.2'&&!plus?'Solar panel recycling line':'Illustrative configuration'
  $('process').setAttribute('aria-pressed',String(!shell))
  all('[data-view=operator],[data-view=service]').forEach(b=>b.hidden=!shell)
  $('rendered').setAttribute('aria-pressed',String(shell))
  $('play').innerHTML=icon(run?'pause':'play')+(state.delivery?'Loading':state.exchange>=0?'Changing':state.resumeRequired?'Resume':run?'Pause':time===7?'Replay':time>0?'Resume':'Start line')
  $('speed').textContent=speed+'×'
  $('loop').checked=loop
  $('loop').disabled=state.delivery||state.draining||state.exchange>=0
  exchangeLabel()
  $('time').disabled=state.delivery||state.resumeRequired||blocked(state)||!!state.batch||state.draining||state.exchange>=0
  $('status').lastElementChild.textContent=(state.delivery?'AGV':state.exchange>=0?'Changing':state.resumeRequired?'Paused':run?'Running':time===7?'Complete':time>0?'Paused':'Ready')+(loop&&state.count?' · '+state.count:'')
  $('play').disabled=!canPlay(state)
  $('status').classList.toggle('paused',!run&&time>0&&time<7)
  stopsFor(plan,state.version).forEach(({short,compact,title},i)=>{
    const button=stations[i],pin=pins[i]
    button.hidden=!available(i,plan)
    if(pin.getAttribute('aria-label')===title)return
    pin.setAttribute('aria-label',title)
    pin.querySelector('span').textContent=title
    button.setAttribute('aria-label',num(i)+' '+short)
    button.children[1].textContent=short
    button.children[2].textContent=compact
  })
  timeline()
}
function timeline(){
  const {time,focus,run}=state
  const schedule=profile()
  const position=elapsedAt(schedule,time)
  const order=state.batch||(state.time===7&&state.pallet?state.count:0)
  const max=schedule.total*(order||1)
  const value=order?Math.min(max,state.count*schedule.total+position):position
  $('time').max=max
  $('time').value=value
  $('time').style.setProperty('--value',value/max*100+'%')
  $('time').parentElement.classList.toggle('order',!!order)
  $('elapsed').textContent=clock(Math.floor((order?state.elapsed:position)/100))
  $('duration').textContent=order?state.count+' / '+order+' panels':clock(Math.floor(schedule.total/100))+'.'+String(schedule.total%100).padStart(2,'0')
  plc?.update(state.count,state.stepping)
  updateProduction(state)
  if(state.pallet&&state.run){
    const {remaining,job}=infeedStatus(state)
    const label=remaining?remaining+' left':job&&job.stage!=='returned'?'Infeed AGV':'Pallet empty'
    if($('status').lastElementChild.textContent!==label)$('status').lastElementChild.textContent=label
  }
  if(blocked(state))$('status').lastElementChild.textContent=state.frameHeld?'Change cart':'Danger'
  const activeStations=state.batch?panelTimes(state).map(t=>phase(t,state.plan)):[]
  // Pickup and line scanning start while S01 is still feeding the sheet.
  // Keep the S02 inspection highlighted without seeking the PLC clock.
  const intakeView=scene?.cam.detail&&['lift','screw','scan'].includes(scene.cam.view)&&time>=.5&&time<1
  const selected=state.frameHeld?3:focus>=0?focus:intakeView?1:run||time>0&&time<7?phase(time,state.plan):-1
  const label=selected<0?'':stopsFor(state.plan,state.version)[selected].short
  if($('active').textContent!==label){
    $('active').textContent=label
    if(selected>=0 && innerWidth<900)stations[selected].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'})
  }
  stations.forEach((el,i)=>{
    pins[i].classList.toggle('current',i===selected||activeStations.includes(i))
    el.classList.toggle('selected',i===selected||activeStations.includes(i))
    el.classList.toggle('done',time>0&&(i<phase(state.tail.at(-1)??time,state.plan)||time===7))
    const status=i===selected?(run?'Active':'Selected'):el.classList.contains('done')?'Complete':'Idle'
    el.title=stopsFor(state.plan,state.version)[i].title+' · '+status
  })
}
function cardBar(i,material=false){
  const label=material?'material':'stop'
  return `<div class="row"><span class="cardnum">${num(i)} / 07</span>
    ${[2,4,5].includes(i)?`<button id="bags" aria-label="Collection bag close-up" aria-pressed="false" title="Collection bag close-up">${icon('inside',15)} Bags</button>`:''}
    <button class="bare" id="prev" aria-label="Previous ${label}">${icon('prev')}</button>
    <button class="bare" id="next" aria-label="Next ${label}">${icon('next')}</button>
    <button class="bare" id="back" aria-label="${material?'Close material':'Return to overview'}">${icon('close')}</button></div>`
}
function bindCard(step,close){
  if($('bags'))$('bags').onclick=()=>{
    camera(scene?.cam.view==='bags'?'station':'bags')
    refresh()
  }
  $('prev').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  $('back').onclick=close
  refresh()
}
// Opening a material must not seek the timeline or reset a running batch.
let returnView
function openMaterial(index){
  const item=materialFor(index,state.plan)
  if(!item||state.delivery||state.exchange>=0||dialog.open||document.body.classList.contains('following'))return
  const keyboard=document.activeElement?.matches('button:focus-visible')
  if(!returnView){
    const side=innerWidth<1024&&!desk?.active?(!$('quick-estimate').hidden?'quick':suspendSide()):null
    if(side==='quick')setQuick(false)
    returnView={focus:state.focus,mode:viewMode,shell:state.shell,cam:{...scene?.cam},side,scroll:$('card').scrollTop}
  }
  state.focus=item.station
  camera([2,4,5].includes(item.station)?'bags':'receiver')
  renderMaterial($('card'),item,cardBar(item.station,true),()=>client.question(item.station,item.title))
  const choices=materialList(state.plan)
  const position=choices.findIndex(m=>m.key===item.key)
  bindCard(d=>openMaterial(choices[(position+d+choices.length)%choices.length].index),closeMaterial)
  if(keyboard)$('back').focus({preventScroll:true})
}
function closeMaterial(){
  const previous=returnView
  returnView=null
  state.focus=previous.focus
  if(previous.focus<0)overview(previous.mode)
  else select(previous.focus,true)
  if(state.shell===previous.shell){
    camera(previous.mode)
    scene?.restore(previous.cam)
  }else camera(previous.focus<0?state.shell?'operator':'orbit':'station')
  if(!document.querySelector('#exhibit aside:not([hidden])')){
    if(previous.side==='quick')setQuick(true)
    else restoreSide(previous.side)
  }
  refresh()
  $('card').scrollTop=previous.scroll
}
function overview(mode=defaultView()){
  if(mobile.active)return mobile.overview()
  returnView=null
  state.focus=-1
  $('card').querySelector('video')?.pause()
  $('card').replaceChildren();$('card').hidden=true
  camera(mode)
  refresh()
}
function select(i,preserve=false){
  if((state.exchange>=0||state.delivery)&&!preserve)return
  if(!available(i,state.plan))return
  returnView=null
  if(!preserve){
    track('station',state,i+1)
    state.focus=i
    if(!state.batch&&!state.draining&&!blocked(state)&&!state.resumeRequired){
      state.stepping=false;state.run=false;state.time=stops[i].at;state.pallet=0
      Object.assign(state,clockState(),{elapsed:elapsedAt(profile(),state.time)})
    }
    camera('station')
  }
  refresh()
  const s=stopsFor(state.plan,state.version)[i]
  const {title,description,output}=s
  const hasClip=Boolean(s.video)
  const card=$('card')
  card.querySelector('video')?.pause()
  card.hidden=false
  const url=official+'/videos/'+s.video+'.mp4'
  card.innerHTML=cardBar(i)+`
    <h2>${title}</h2><p>${description}</p>
    ${hasClip?`<div class="footage"><video playsinline muted preload="metadata" aria-label="${s.caption} footage" src="${url}#t=${s.clip},${s.clip+10}"></video><figcaption>${s.caption} · 10 s</figcaption><button id="expand-clip" aria-label="Enlarge clip" title="Enlarge clip">${icon('full',16)}</button><button id="watch">${icon('play',14)} Watch clip</button></div>`:''}
    ${[4,5].includes(i)?`<button id="filter" class="question" aria-pressed="false" hidden></button>
      <div id="flow-key" hidden>
        <b>First filter · Particle separation</b>
        <p>The 45° baffle directs the inlet stream down. Air turns upward through the mesh.</p>
        <span>Coarse flakes fall into the bag</span>
        <span>Larger chips catch on the mesh</span>
        <span>Fine particles pass through</span>
        <small>Illustrative sizes and flow</small>
        <button id="flow-toggle"></button><small id="flow-linked">Flow follows the milling cycle</small>
      </div>`:''}
    <div class="out"><b>Output</b> · ${output}</div>
    ${materialLinks(i,state.plan)}
    <button id="ask" class="question">${icon('message')} Ask about this stop</button>
    ${i===6?'<button id="compare" class="question">Compare lines &amp; PLUS</button>':''}`
  card.scrollTop=0
  if(hasClip){
    const video=card.querySelector('video'),watch=$('watch')
    $('expand-clip').onclick=()=>expandClip(video,watch,s)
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
  if($('filter')){
    $('flow-toggle').onclick=()=>{
      if(!scene)return
      scene.cam.flowPaused=!scene.cam.flowPaused
      refresh()
    }
    refresh()
  }
  if($('filter'))$('filter').onclick=()=>{
    camera(scene?.cam.view==='filter'?'station':'filter')
    refresh()
  }
  bindCard(step,()=>overview())
  for(const button of card.querySelectorAll('[data-outlet]'))button.onclick=()=>openMaterial(Number(button.dataset.outlet))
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
  if(!canPlay(state,step))return
  if(state.resumeRequired)$('message').hidden=true
  state.resumeRequired=false
  state.stepping=step&&!state.run
  if(!state.run){
    if(!step&&!state.batch&&(state.time===0||state.time>=7))track('start',state)
    if(state.time>=7){state.time=state.pallet=state.count=state.baseCount=0;Object.assign(state,clockState())}
    if(state.loop&&!state.batch&&!step)beginBatch(state,state.recipeSize)
    if(state.batch&&state.count>state.baseCount&&state.time===0)state.time=.5
    if(state.focus>=0&&!state.stepping&&(!state.batch||state.focus!==0&&state.time===0))overview()
  }
  state.manualHold=step||state.run
  state.run=!state.run
  refresh()
}
function reset(){
  state.stepping=false
  $('message').hidden=true
  plc?.event('Line reset')
  setScenario(null)
  Object.assign(state,{...clockState(),time:0,run:false,exchange:-1,progress:0,delivery:false,resumeRequired:false,glassSheets:0,glassReady:false,baseCount:0,batch:0,pallet:0,tail:[],...emptyCart(),bins:emptyBins(),recovered:emptyBins(),pending:emptyBins(),draining:false})
  state.count=0;overview()
}
$('reset').onclick=reset
$('home').onclick=()=>overview()
$('play').onclick=()=>play()
$('speed').onclick=()=>{state.speed=state.speed===32?1:state.speed*2;refresh()}
function changeFeed(enabled){
  state.loop=enabled
  if(enabled&&state.run&&!state.batch)beginBatch(state,state.recipeSize)
  refresh()
}
$('loop').onchange=e=>changeFeed(e.target.checked)
$('time').oninput=e=>{
  const t=positionAt(profile(),Number(e.target.value))
  Object.assign(state,clockState(),{elapsed:Number(e.target.value)})
  state.stepping=false
  state.run=false;state.time=t;state.pallet=0
  if(state.focus>=0)overview()
  refresh()
}
function display(shell){
  if(state.shell===shell)return
  state.shell=shell
  if(shell&&(scene?.cam.view==='filter'||scene?.cam.detail))camera(scene.cam.view==='receiver'?'receiver':'station')
  if(state.focus<0)camera(defaultView())
  refresh()
}
$('process').onclick=()=>display(false)
$('rendered').onclick=()=>display(true)
$('detail-back').onclick=()=>{camera(state.focus<0?'orbit':['filter','bags','receiver'].includes(scene.cam.view)?scene.cam.view:'station');refresh()}
$('fit').onclick=()=>overview()
$('in').onclick=()=>scene?.zoom(1.2)
$('out').onclick=()=>scene?.zoom(1/1.2)
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Use your browser’s full screen control.')}}
all('[data-view]').forEach(b=>{
  b.setAttribute('aria-label',b.textContent)
  b.onclick=()=>overview(b.dataset.view)
})
function help(target){
  target.innerHTML=`<div class="stack"><p>Choose a yellow marker or a station name to move closer. Drag to orbit, scroll or pinch to zoom. Use Shift and drag to pan.</p>
  <p>Choose <strong>Process</strong> to see inside or <strong>Rendered</strong> to see the enclosed line. Double-click or double-tap a part in Process to inspect it. Drag to orbit the part. Enlarge a station clip to slow it down or inspect a single frame.</p>
  <p><strong>Start line</strong> runs the batch with automatic feed. The simulation uses up to ${palletSize} panels per pallet for all models. Turn off continuous feed before starting to preview one panel on the timeline.</p>
  <p>Select a collection bag, frame cart or outfeed platform to see the recovered material. You can also choose a material below the station’s output. Select the station number to return to its introduction.</p>
  <p>AGVs deliver each infeed pallet and exchange full frame carts and glass pallets automatically. Enable <strong>Auto Resume</strong> in PLC Monitor to simulate changeovers and continue the batch automatically. Otherwise press <strong>Resume</strong> after service. For a full bag, choose <strong>Recovery → Change</strong>.</p>
  <p>Open <strong>PLC Monitor</strong> to the right of Quick Estimate. Start checks the line and opens feed settings. Use manual feed for one panel at a time or automatic feed for a batch. Hold Stop for one second to stop feeding and finish the panels already in the line. Reset clears the run immediately. Select a station to inspect it. Step runs the rest of that station and pauses at the next one.</p>
  <p>The PLC Monitor runs in this browser. Timing and movement illustrate the process and do not control a machine.</p>
  <p>For a floor plan, choose <strong>Measure</strong>. To see real equipment in California in late February, choose <strong>Book a tour</strong>.</p>
  <p class="note">We count showroom activity and campaign sources for this tab and associate them with requests you submit. No third-party analytics.</p>
  <label class="row"><input type="checkbox" id="metrics" ${enabled()?'checked':''} ${privacySignal||sessionStorage.getItem('desk')?'disabled':''}>Share showroom activity</label>
  <button id="join-guided">${icon("users",16)} Guided tour</button>
  <button id="again">Reset demonstration</button></div>`
  $('metrics').onchange=e=>{
    if(e.target.checked){sessionStorage.removeItem('no-metrics');track('showroom',state)}
    else {sessionStorage.setItem('no-metrics','1');resetCampaign()}
  }
  $('join-guided').onclick=()=>tours.guide()
  $('again').onclick=()=>{dialog.close();reset()}
}
// Measure and the PLC share the side column. Booking and Quick Estimate can
// temporarily take it over without discarding measurements or form fields.

bindDivider('measure',320)
const measureToggle=document.querySelector('#pages [data-page=measure]')
// Room dimensions stay local to Measure, outside shared tour and PLC state.
let syncMeasure,factoryPlan,beforeMeasure
async function prepareMeasure(){
  await marketReady()
  if($('measure').hidden)return
  if(syncMeasure)return syncMeasure(state,market)
  const config={...state,market}
  $('measure-body').innerHTML=layoutHTML(config)
  syncMeasure=bindLayout($('measure-body'),config,plan=>{factoryPlan=plan;dirty=true})
  $('measure-body').addEventListener('input',()=>{
    if(state.focus>=0||scene?.cam.detail)overview()
  })
}
function setMeasure(open){
  $('measure').hidden=$('measure-divider').hidden=!open
  measureToggle.setAttribute('aria-expanded',String(open))
  measureToggle.classList.toggle('active',open)
  document.querySelector('#pages [data-page=overview]').classList.toggle('active',!open)
  document.body.classList.toggle('with-measure',open)
  if(open){
    beforeMeasure=state.focus<0&&!scene?.cam.detail?{mode:viewMode,shell:state.shell,cam:{...scene?.cam}}:null
    prepareMeasure()
    return overview()
  }
  if(state.focus<0&&!scene?.cam.detail){
    if(beforeMeasure?.shell===state.shell){
      camera(beforeMeasure.mode)
      scene?.restore(beforeMeasure.cam)
    }else camera(state.shell?'operator':'orbit')
  }
  refresh()
}
function closeMeasure(){
  if(!desk?.side('measure','close'))setMeasure(false)
  const trigger=measureToggle.offsetWidth?measureToggle:$('menu')
  trigger.focus({preventScroll:true})
}
function openMeasure(){
  if(dialog.open)dialog.close()
  if(desk?.side('measure','toggle'))return
  if(!$('measure').hidden)return closeMeasure()
  closeQuick(false)
  if(!$('specs-panel').hidden)setSpecs(false)
  if(!$('booking').hidden)setBooking(false)
  if(!$('hmi').hidden)plc.show(false)
  setMeasure(true)
  $('measure-title').focus({preventScroll:true})
}
$('measure-close').onclick=closeMeasure
let specsKey
function syncSpecs(){
  if($('specs-panel').hidden)return
  const config=mobile.active?{mobile:true}:state
  const key=[config.mobile,config.version,config.plan,config.plus,market].join('|')
  if(specsKey===key)return
  showSpecs(config,market)
  specsKey=key
}
function setSpecs(open){
  $('specs-panel').hidden=!open
  $('specs-open').setAttribute('aria-expanded',String(open))
  document.body.classList.toggle('with-specs',open)
  refresh()
}
function closeSpecs(){
  if(!desk?.side('specs-panel','close'))setSpecs(false)
  $('specs-open').focus({preventScroll:true})
}
function suspendSide(){
  if(!$('specs-panel').hidden){setSpecs(false);return 'specs'}
  if(!$('measure').hidden){setMeasure(false);return 'measure'}
  if(!$('hmi').hidden){plc.show(false);return 'plc'}
  if(!$('booking').hidden){setBooking(false);return 'booking'}
}
function restoreSide(side){
  if(side==='specs')setSpecs(true)
  if(side==='measure')setMeasure(true)
  if(side==='plc')plc.show(true,true)
  if(side==='booking')setBooking(true)
}
const quick=quickEstimate(state)
let previousSide
function setQuick(open){
  $('quick-estimate').hidden=!open
  $('quick-toggle').setAttribute('aria-expanded',String(open))
  document.body.classList.toggle('with-estimate',open)
  refresh()
}
function closeQuick(restore=true){
  if(restore&&desk?.side('quick-estimate','close'))return
  if($('quick-estimate').hidden)return
  quick.close()
  setQuick(false)
  if(restore){
    restoreSide(previousSide)
    $('quick-toggle').focus({preventScroll:true})
  }
  previousSide=null
}
function openQuick(){
  if(mobile.active)return mobile.estimate()
  if(dialog.open)dialog.close()
  if(desk?.side('quick-estimate','toggle'))return
  if(!$('quick-estimate').hidden)return closeQuick()
  previousSide=suspendSide()
  setQuick(true)
  quick.open()
}
$('quick-toggle').onclick=openQuick
$('qe-close').onclick=()=>closeQuick()
let beforeBooking
function setBooking(open){
  $('booking').hidden=!open
  $('book').setAttribute('aria-expanded',String(open))
  document.body.classList.toggle('with-booking',open)
  refresh()
}
function openBooking(){
  if(dialog.open)dialog.close()
  if(desk?.side('booking','open'))return
  closeQuick()
  if(dialog.open)dialog.close()
  if($('booking').hidden){
    beforeBooking=suspendSide()
    setBooking(true)
  }
  $('booking-title').focus({preventScroll:true})
}
function closeBooking(){
  if(desk?.side('booking','close'))return
  setBooking(false)
  $('booking-body').replaceChildren()
  restoreSide(beforeBooking)
  $('book').focus({preventScroll:true})
}
$('booking-close').onclick=closeBooking
const mobile=mobileTour({
  ask:item=>client.question(item.station,'2.0 Mobile · '+item.title),
  enter(){
    for(const id of ['measure','quick-estimate','booking','specs-panel'])if(desk?.attached(id))desk.side(id,'close')
    closeQuick(false)
    if($('specs-panel').hidden)suspendSide()
    queueMicrotask(syncSpecs)
    state.run=false
    overview()
  },
  leave(){if(!lineStarted)loadLine();overview()}
})
$('specs-open').onclick=()=>{
  if(desk?.side('specs-panel','toggle'))return
  if(!$('specs-panel').hidden)return closeSpecs()
  if(mobile.active)mobile.closeSide()
  closeQuick(false)
  suspendSide()
  specsKey=null
  setSpecs(true)
  $('specs-title').focus({preventScroll:true})
}
$('specs-close').onclick=closeSpecs
const client=customer({state,reset,select,openBooking,closeBooking,mobile})
const tours=guided({state,getScene:()=>scene,select,overview,refresh,openUpdates:client.updates})
function page(name){
  if(document.body.classList.contains('following')&&!['guide','help'].includes(name)){notify('Leave the guided tour to explore independently.');return}
  if(name==='overview'&&mobile.active){dialog.close();mobile.closeSide();return mobile.overview()}
  if(name==='overview'){dialog.close();if(!$('measure').hidden)closeMeasure();overview()}
  if(name==='measure')mobile.active?mobile.measure():openMeasure()
  if(name==='quick')openQuick()
  if(name==='configure'){mobile.pause();client.configure()}
  if(name==='guide')tours.guide()
  if(name==='help'||name==='support'){dialog.close();$(name==='help'?'help':'support-toggle').click()}
}
all('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page))
$('menu').onclick=()=>{
  show('Showroom tools','<div class="stack">'+all('#pages button').map(b=>b.outerHTML).join('')+'<button data-page="quick">Quick Estimate</button><button data-page="help">Help &amp; manuals</button><button data-page="support">Support</button></div>')
  all('#body [data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page))
}
$('book').onclick=()=>client.visit()
$('share').onclick=()=>client.share()
addEventListener('keydown',e=>{
  if(e.defaultPrevented||dialog.open||$('languages').matches(':popover-open')||$('account-menu').matches(':popover-open'))return
  if(e.key==='Escape'&&!$('specs-panel').hidden)return closeSpecs()
  if(mobile.active&&mobile.key(e))return
  if(e.key==='Escape'&&returnView&&!e.target.closest('aside'))return closeMaterial()
  if(e.key==='Escape'&&!$('measure').hidden){closeMeasure();return}
  if(e.key==='Escape'&&!$('quick-estimate').hidden){closeQuick();return}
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
  const stage=i===6&&portion>=.9?'Raising empty pallet':portion<.18?'Approaching':portion<.30?(byAGV(i)?'Lifting load':'Releasing loops'):
    portion<.5?'Removing load':portion<.71?'Delivering replacement':portion<.82?(byAGV(i)?'Lowering load':'Securing loops'):'Finishing changeover'
  if(box.firstChild.textContent!==title)box.firstChild.textContent=title
  if(box.lastChild.textContent!==stage)box.lastChild.textContent=stage
}
let last=performance.now()
function frame(now){
  const delta=Math.min(.3,(now-last)*.001)
  last=now
  if(mobile.active){requestAnimationFrame(frame);mobile.tick(delta);return}
  const local=!document.body.classList.contains('following')
  if(local){
    const job=dispatch(state)
    if(job){
      const agent=state.delivery||byAGV(state.exchange)?'AGV':'Operator'
      plc.event(agent+' dispatched · '+job)
      refresh()
    }else if(resumeService(state)){
      $('message').hidden=true
      plc.event('Auto Resume · Service complete')
      refresh()
    }
    if(state.delivery){
      dirty=true
      if(deliver(state,delta*state.speed)){
        plc.event('AGV clear · Infeed pallet ready')
        if(!automaticService(state)||!state.loop)notify('Pallet ready · Press Resume')
        refresh()
      }else timeline()
    }
  }
  if(local&&state.exchange>=0){
    const done=advanceExchange(state,state.exchange===6||automaticService(state)?delta*state.speed:delta)
    dirty=true
    if(done){
      const msg=outlets[done.i].name+' changed · '+done.load.toFixed(2)+' kg removed'
      plc.event(msg)
      if(!automaticService(state)){
        notify(msg+(state.resumeRequired&&!blocked(state)?' · Press Resume':''))
        if(blocked(state)&&!byAGV(state.bins.findIndex((kg,i)=>kg>=outlets[i].limit)))plc.recovery()
      }
      refresh()
    }else {exchangeLabel();timeline()}
  }
  if(local&&state.run){
    const {stepping,draining,batch,baseCount}=state
    const leveled=state.frameLeveled
    const completed=tickLine(state,delta*state.speed)
    if(state.frameLeveled>leveled)plc.event('04 · Frames leveled during production · No downtime')
    if(state.baseCount!==baseCount){
      plc.event('Pallet '+(1+state.baseCount/palletSize)+' · '+state.pallet+' panels')
      if(state.resumeRequired&&!blocked(state)&&(!automaticService(state)||!state.loop))notify('Pallet ready · Press Resume')
    }
    if(!state.run&&blocked(state)&&!automaticService(state)){
      if(state.frameHeld)plc.show(true)
      else plc.recovery()
    }
    if(completed&&draining&&!state.run)plc.event('Stop complete · Line clear')
    else if(completed&&batch&&!state.batch){plc.event('Batch complete');track('complete',state)}
    if(completed&&draining&&!state.run||stepping&&!state.run&&state.focus>=0)overview()
    else if(completed||!state.run)refresh()
    else timeline()
  }
  if(scene&&(dirty||state.run||scene.dirty())){
    scene.draw(state,Math.max(.001,delta),$('measure').hidden?null:factoryPlan);dirty=false;tours.align()
    $('detail-back').hidden=state.shell||!scene.cam.detail
    if(inspection&&!inspection())inspection=null
  }
  requestAnimationFrame(frame)
}
plc=consolePanel({state,refresh,play,reset,select,overview,changeFeed,beforeOpen(){
  if(desk?.active&&['measure','quick-estimate','booking','specs-panel'].some(id=>desk.attached(id)))return
  closeQuick(false)
  if(!$('specs-panel').hidden)setSpecs(false)
  if(!$('booking').hidden)setBooking(false)
  if(!$('measure').hidden)setMeasure(false)
}})
track('showroom',state)
plc.init()
requestAnimationFrame(frame)
let lineStarted=false
function loadLine(){
  lineStarted=true
  createScene($('stage'),pins,openMaterial,state.version).then(s=>{
    scene=s;camera(viewMode);dirty=true;$('loading').hidden=true
    inspection=inspectLink(state,scene,(plan,{time,cam})=>{
      Object.assign(state,{plan,time,run:false,loop:false,shell:false,speed:1,...clockState()})
      state.elapsed=elapsedAt(profile(),time)
      camera('orbit')
      Object.assign(scene.cam,cam)
      refresh()
    })
  }).catch(e=>{
    console.warn('3D unavailable',e.message)
    $('loading').textContent='3D unavailable. Enable WebGL or choose a station below to view machine footage.'
  })
}
const query=new URLSearchParams(location.search)
if(query.get('model')==='mobile'){
  mobile.open(query.get('view'))
}else loadLine()
// A booth operator can opt into a shared-device reset without affecting visitors' own phones.
if(new URLSearchParams(location.search).has('kiosk')&&!sessionStorage.getItem('desk')){
  let lastInput=Date.now()
  for(const name of ['pointerdown','pointermove','keydown','wheel','input'])
    addEventListener(name,()=>lastInput=Date.now(),{passive:true})
  setInterval(()=>{
    if(document.body.classList.contains('inroom'))lastInput=Date.now()
    if(Date.now()-lastInput>120000){
      sessionStorage.removeItem('pass')
      resetCampaign()
      location.replace('/?kiosk=1')
    }
  },5000)
}
bindPreferences(()=>{
  setScenario(null)
  quick.marketChanged()
  syncSpecs()
  if(!$('measure').hidden){
    if(mobile.active)mobile.syncMeasureMarket()
    else prepareMeasure()
  }
})
client.init()
desk=accounts(state,client,{
  mobile,refresh,help,
  closeSide(){
    if(mobile.active)mobile.closeSide()
    else{closeQuick(false);if($('hmi').hidden)suspendSide()}
  },
  showSide(id,selected){
    if(id==='specs-panel')setSpecs(selected)
    if(id==='measure')setMeasure(selected)
    if(id==='quick-estimate'){
      setQuick(selected)
      if(selected)quick.open()
    }
    if(id==='booking')setBooking(selected)
  },
  releaseSide(id){
    if(id==='quick-estimate')quick.close()
    if(id==='booking')$('booking-body').replaceChildren()
  }
})
tours.init()
if(new URLSearchParams(location.search).get('tour')==='1')client.visit()
for(const id of ['case-open','earnings','payback'])$(id).onclick=()=>calculator(state)
