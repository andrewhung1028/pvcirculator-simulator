import {lastSheet} from './infeed-position.js'
import {starts,progressAt,cycleState,nextAction} from './cycle.js'
import {$,all,icon,dialog,show} from '../ui.js'
import {mountVideo} from './player.js'
import {toScene,toSeconds,runTime} from './timing.js'
import {layoutHTML,bindLayout} from '../layout.js'
import {materialFor,materialList} from '../recovered.js'
import {materialLinks,renderMaterial} from '../material-card.js'
import {market,marketReady} from '../preferences.js'

const number=i=>String(i+1).padStart(2,'0')
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const chapters=[[0,'Arrival',3.06],[4,'40 ft lift',9.35],[16,'20 ft lift',23.14],[30.5,'Gull wings',33.15],[37.16,'Pusher',37.191],[37.2,'Platforms',41.5],[42.04,'Ducts',45.6],[47.92,'Coupling',49.9],[51.7,'Services',55.46],[61,'Footprint',61]]
const captions=[
 [0,'40 ft processing line arrives','A sidelifter delivers the processing container to the deployment site.'],
 [4,'Stabilize the trailer','The sidelifter sets its support legs and positions a lifting arm at each end.'],
 [6.87,'Side lift · 40 ft processing line','Both arms lift together and move the container sideways, keeping the load level.'],
 [9.74,'Lower the processing container','The container settles into position before the lifting chains release.'],
 [12,'Clear the first bay','The arms fold down and the support legs retract before the truck pulls away.'],
 [16,'20 ft dust collection arrives','A second sidelifter brings the collection system alongside the processing line.'],
 [19.08,'Side lift · 20 ft dust collection','The trailer stabilizes and lifts the collection container into the second bay.'],
 [23.55,'Position the collection system','Both rear walls align at glass outfeed. The compressor and air receiver sit in the front bay.'],
 [26.48,'Clear the work area','The empty trailer pulls away before the crew removes the transport braces.'],
 [30.5,'Open the gull-wing panels','Only the bag side opens on the 20 ft unit. Each end of the 40 ft unit lifts as one panel.'],
 [33.7,'Raise the canopy','The 40 ft wing opens over the aisle between the two units.'],
 [35.56,'Secure the canopy edge','Four removable catches bridge the gap to the fixed wall. The supports still require engineering review.'],
 [37.16,'Install the infeed pusher','With the end door supported, the crew brings both pusher arms to the measurement frame.'],
 [37.1788,'Secure the two arms','Each arm mounts above the inlet and projects about 763 mm from the frame.'],
 [37.1896,'Test the pusher without a panel','Both heads lower, push toward the line, lift and retract. Travel is illustrative.'],
 [37.2,'Position the lift platforms','The infeed lift rolls under the pusher arms. The outfeed lift moves to the opposite end.'],
 [40.7,'Secure the platform fittings','Technicians secure the platforms while the duct team moves into position.'],
 [42.04,'Position the hose carts','The crew brings both dust extraction hoses into the aisle.'],
 [42.88,'Connect the flexible hoses','The crew aligns each reinforced hose with its own inlet on the fixed wall.'],
 [47.92,'Align the quick coupling','The three pins line up with the collar slots. The blue wing screw stays on the hose.'],
 [48.20,'Slide the sleeve onto the socket','Push the hose adapter straight in until the face seal seats against the wall fitting.'],
 [49.31,'Turn the orange collar 30°','Only the locking collar rotates. The reinforced hose stays in place.'],
 [50.55,'Engage the retaining tab','The yellow tab blocks reverse rotation. Each extraction circuit has its own coupling.'],
 [51.70,'Compressed air · support to main','The green hose connects the air receiver to the main line with a separate quick coupling.'],
 [53.18,'Power + Ethernet · One plug','With power isolated, one lever locks the two modules. The green air hose stays separate.'],
 [55.55,'10 HP compressor + air receiver','The compressor and receiver share the front bay. The removable exhaust hood sits above them.'],
 [57.7,'20 ft · Bag access','Each side-outlet filter connects to its own cyclone. Four bags are accessible from the outer side.'],
 [59.34,'Check the deployed layout','Both units line up at the glass outfeed end, with a 2.74 m service aisle between them.'],
 [60.4,'Approx. 17.8 × 13.1 m open footprint','Infeed, outfeed and changeovers face the operator side. Vehicle clearance is additional.']
]
const process=[
 ['Infeed','Feed','The AGV sets down the pallet and backs out. I052 checks the top frame. I048 moves down with the pusher to check clearance. A draw-wire encoder tracks lift height and a reed switch indicates the lower limit. Remove junction boxes before loading.'],
 ['Measurement','Measure','The belt stops after a one-second hold. The fixture lifts and centers the panel, then releases the stops. Weighing precedes contact gauging.'],
 ['Frame removal','Frame','Eight clamps hold the rails. The panel returns to the rollers before the rails drop onto the belt and travel to the weighing cart.'],
 ['Milling I','Mill I','The first mill removes the backsheet and routes the material to the first dust collector.'],
 ['Milling II','Mill II','The second mill removes the EVA and cell layer. A separate duct carries material to the second collector.'],
 ['Adhesive removal','Brush','The brush spins up above the sheet and lowers over the backing roller. Alternating combs clean the brush. Mill II supplies cooling air.'],
 ['Glass outfeed','Glass','Q05 inspects the glass in motion. After landing, Q03 sets the stack height and Q04 weighs the glass. The final sheet triggers a pallet exchange.']
]
export const mobileStationCount=process.length
export function mobileTour({enter,leave,ask}){
  let materialOrigin
  let active=false,model,loading,mode,playing=false,view,index=-1,last=-1,buttons=[]
  const transport=document.querySelector('footer .transport'),rail=$('stations'),slider=$('time')
  const loop=$('loop')
  let side=null,rows=[],syncMeasure
  const saved=[],originalStops=[...rail.children]
  const deploy={time:0,duration:runTime,speed:1}
  // Animation time only. No changes to throughput, PLC recipes or pricing.
  const line={time:0,duration:starts[7],speed:1}
  let track=deploy
  function bind(el,fn,event='onclick'){
    saved.push([el,event,el[event]])
    el[event]=fn
  }
  function movie(){
    pause()
    show('2.0 Mobile · Deployment','<div id="mobile-cinema"></div>')
    const stop=mountVideo($('mobile-cinema'),{showOptions:true})
    dialog.addEventListener('close',stop,{once:true})
  }
  function updateMonitor(i){
    if(side!=='hmi')return
    $('hmi-clock').textContent=clock(track.time)
    const state=cycleState(progressAt(track.time))
    const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
    const speed=state.speed==null?'':state.speed.toFixed(2)+' mm/s'
    text($('g4-id'),state.id)
    text($('g4-speed'),speed)
    text($('g4-action'),state.title)
    text($('g4-check'),state.check)
    text($('g4-parallel'),state.parallel.join(' · '))
    rows.forEach((b,j)=>{
      const current=state.active.includes(j),done=track.time>=track.duration||j<i&&!current
      b.classList.toggle('now',current)
      b.classList.toggle('done',done)
      text(b.querySelector('em'),current?(playing?'Active':'Selected'):done?'Done':'Idle')
    })
  }
  function controls(){
    const isDeploy=mode==='deploy'
    const complete=track.time>=track.duration
    const label=playing?'Pause':complete?'Replay':track.time?'Resume':isDeploy?'Play':'Start line'
    $('play').innerHTML=icon(playing?'pause':'play')+label
    if(side==='hmi'){
      $('hmi-run').innerHTML=$('play').innerHTML
      $('hmi-status').textContent=playing?'Running':complete?'Complete':track.time?'Paused':'Ready'
      $('hmi-speed').value=track.speed
      $('hmi-loop').checked=loop.checked
      updateMonitor(last)
    }
    $('play').disabled=!model
    slider.disabled=!model
    $('speed').textContent=track.speed+'×'
    $('status').lastElementChild.textContent=playing?'Running':complete?'Complete':track.time?'Paused':'Ready'
    $('status').classList.toggle('paused',!playing&&track.time>0&&!complete)
  }
  function pause(){if(active){playing=false;controls()}}
  function draw(){
    if(!model||!active)return
    const {time,duration}=track
    const isDeploy=mode==='deploy'
    const t=isDeploy?toScene(time):progressAt(time)
    const i=isDeploy?chapters.findLastIndex(([at])=>t>=at):Math.min(process.length-1,Math.floor(t))
    slider.value=time
    slider.style.setProperty('--value',time/duration*100+'%')
    $('elapsed').textContent=clock(time)
    if(isDeploy){
      const [,title,note]=captions.findLast(([at])=>t>=at)
      if($('sub').textContent!==title){$('sub').textContent=title;$('sub').title=note}
      model.deploy(t)
    }else{
      const state=cycleState(t)
      const caption=state.id+' · '+state.title
      if($('sub').textContent!==caption)$('sub').textContent=caption
      model.processAt(t)
    }
    if(side==='hmi')updateMonitor(i)
    if(last!==i){
      last=i
      buttons.forEach((b,j)=>{
        b.classList.toggle('selected',j===i&&(isDeploy||time>0||index>=0))
        b.classList.toggle('done',j<i||time===duration)
      })
      const el=buttons[i]
      if(el.offsetLeft<rail.scrollLeft||el.offsetLeft+el.offsetWidth>rail.scrollLeft+rail.clientWidth)
        rail.scrollLeft=el.offsetLeft-(rail.clientWidth-el.offsetWidth)/2
    }
  }
  function overview(name=mode==='deploy'?'orbit':'operator',focus=-1){
    if(!active)return
    materialOrigin=null
    index=focus;view=name
    $('heading').hidden=$('tip').hidden=focus>=0
    $('card').hidden=focus<0
    if(focus<0)$('card').replaceChildren()
    all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(focus<0&&name===b.dataset.view)))
    model?.camera(view,focus)
    draw()
  }
  function openMaterial(outlet){
    if(!active||!model||mode==='deploy'||dialog.open)return
    const item=materialFor(outlet,'Mobile')
    if(!item)return
    const origin=materialOrigin??{index,view,scroll:$('card').scrollTop}
    const choices=materialList('Mobile')
    const pos=choices.findIndex(choice=>choice.key===item.key)
    const step=d=>openMaterial(choices[(pos+d+choices.length)%choices.length].index)
    // A bag belongs to a mill but is physically in the separate support unit.
    const focus=[3,4].includes(item.station)?7:item.station
    overview(view,focus)
    materialOrigin=origin
    const bar='<div class="row"><span class="cardnum">'+number(item.station)+' / 07</span>'+
      '<button class="bare" id="prev" aria-label="Previous material">'+icon('prev')+'</button>'+
      '<button class="bare" id="next" aria-label="Next material">'+icon('next')+'</button>'+
      '<button class="bare" id="back" aria-label="Close material">'+icon('close')+'</button></div>'
    renderMaterial($('card'),item,bar,()=>{pause();ask(item)})
    $('prev').onclick=()=>step(-1)
    $('next').onclick=()=>step(1)
    $('back').onclick=closeMaterial
  }
  function closeMaterial(){
    const origin=materialOrigin
    if(origin.index<0)overview(origin.view)
    else{
      select(origin.index,true)
      $('card').scrollTop=origin.scroll
    }
  }
  function select(i,restoreCard=false){
    if(!model)return
    if(!restoreCard)pause()
    if(mode==='deploy'){
      track.time=toSeconds(chapters[i][0])
      overview();controls();return
    }
    if(i<7&&!restoreCard)track.time=starts[i]
    last=-1
    overview(view,i)
    const [title,,note]=process[i]||(mode==='process'?
      ['Dust collection','','Play the line to follow chips and fines through each filter and cyclone during Milling I and II. Particle paths are illustrative.']:
      ['20 ft support unit','','Two dust collectors, a 10 HP compressor and a proposed air receiver share the support unit. All line controls are in the 40 ft container.'])
    const card=$('card')
    card.innerHTML='<div class="row"><span class="cardnum">'+(i<7?number(i)+' / 07':'20 ft')+'</span>'+
      ([3,4].includes(i)?'<button id="mobile-dust">Bags</button>':'')+
      '<button class="bare" id="prev" aria-label="Previous stop">'+icon('prev')+'</button>'+
      '<button class="bare" id="next" aria-label="Next stop">'+icon('next')+'</button>'+
      '<button class="bare" id="back" aria-label="Return to overview">'+icon('close')+'</button></div>'+
      '<h2>'+title+'</h2><p>'+note+'</p>'+materialLinks(i,'Mobile')
    card.scrollTop=0
    for(const b of card.querySelectorAll('[data-outlet]'))b.onclick=()=>openMaterial(Number(b.dataset.outlet))
    if(mode==='process'&&i===5){
      card.querySelector('p').textContent+=' The 25 sensor assemblies show a proposed installation.'
    }
    if($('mobile-dust'))$('mobile-dust').onclick=()=>select(7)
    $('next').onclick=()=>select((i+1)%7)
    $('prev').onclick=()=>select((i+6)%7)
    $('back').onclick=()=>overview()
    controls()
  }
  function display(next){
    const isDeploy=next==='deploy'
    if(isDeploy&&side==='hmi'||!isDeploy&&side==='measure')closeSide()
    if(mode===next&&model){overview();return}
    const resume=!isDeploy&&mode!=='deploy'&&playing
    mode=next;track=isDeploy?deploy:line;last=-1
    playing=resume||isDeploy&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!dialog.open&&track.time<track.duration
    document.body.classList.toggle('deploy',isDeploy)
    all('#mode button[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(b.id===mode)))
    document.querySelector('[data-view=operator]').hidden=false
    document.querySelector('[data-view=service]').hidden=mode==='process'
    $('sub').textContent=isDeploy?'Deployment':'Illustrative cycle · Animation time only'
    $('sub').removeAttribute('title')
    $('inspect-tip').hidden=mode!=='process'
    $('plc-open').innerHTML=isDeploy?icon('video')+'<strong>Deployment</strong>'+icon('next',15):icon('plc')+'<strong>PLC Monitor</strong>'+icon('next',15)
    $('plc-open').setAttribute('aria-label',isDeploy?'Watch deployment video':'Open PLC Monitor')
    $('plc-open').title=isDeploy?'Watch deployment video':'Open PLC Monitor'
    transport.setAttribute('aria-label',isDeploy?'Deployment playback':'PLC Monitor')
    $('reset').title=isDeploy?'Reset deployment':'Reset line'
    $('reset').setAttribute('aria-label',$('reset').title)
    slider.max=track.duration;slider.step='0.01'
    slider.setAttribute('aria-label',isDeploy?'Deployment timeline':'Simulation timeline')
    $('duration').textContent=clock(track.duration)
    rail.setAttribute('aria-label',isDeploy?'Deployment chapters':'Process stops')
    buttons=(isDeploy?chapters:process).map((entry,i)=>{
      const label=entry[isDeploy?1:0],b=document.createElement('button')
      b.innerHTML='<b>'+number(i)+'</b><span>'+label+'</span><span>'+(isDeploy?label:entry[1])+'</span>'
      b.setAttribute('aria-label',number(i)+' '+label)
      b.onclick=()=>select(i)
      return b
    })
    rail.replaceChildren(...buttons);rail.scrollLeft=0
    model?.display(mode,select)
    overview()
    controls()
  }
  function focusFinished(){
    const p=progressAt(track.time)
    if(index===0&&lastSheet&&p<=1.20)return false
    return index!==Math.floor(p)
  }
  function leaveFocus(){
    if(mode==='process'&&(index===7||!focusFinished()))return false
    return index>=0||mode==='deploy'&&(view!=='orbit'||model?.manualCamera())
  }
  function seek(time){
    pause();track.time=Math.max(0,Math.min(time,track.duration))
    if(leaveFocus())overview()
    else draw()
    controls()
  }
  function play(){
    if(!model)return
    if(playing)return pause()
    if(track.time>=track.duration)track.time=0
    if(leaveFocus())overview()
    playing=true;controls()
  }
  function tick(dt){
    if(!playing||!model||dialog.open||document.hidden)return
    track.time=Math.min(track.duration,track.time+Math.min(.12,dt)*track.speed)
    if(track.time>=track.duration){
      if(track===line&&loop.checked)track.time=0
      else pause()
    }
    if(!materialOrigin&&mode==='process'&&index>=0&&index<7&&focusFinished())overview()
    else draw()
  }
  function key(e){
    if(materialOrigin&&e.key==='Escape'){closeMaterial();return true}
    if(side&&e.key==='Escape'){closeSide();return true}
    if(e.target.closest('input,button,textarea,select'))return false
    if(e.code==='Space'){e.preventDefault();play();return true}
    if(e.key==='Escape'&&index>=0){overview();return true}
    if(['ArrowRight','ArrowLeft'].includes(e.code)){seek(track.time+(e.code==='ArrowRight'?1:-1));return true}
    return false
  }
  // Reuse the split panels. Preserve the fixed-line nodes and their listeners.
  let restore
  function closeSide(){
    if(!side)return
    restore();restore=null
    document.body.classList.remove(side==='hmi'?'with-plc':'with-measure')
    $(side).hidden=$(side+'-divider').hidden=true
    $('plc-toggle').setAttribute('aria-expanded','false')
    const measureButton=document.querySelector('#pages [data-page=measure]')
    measureButton.setAttribute('aria-expanded','false')
    measureButton.classList.remove('active')
    document.querySelector('#pages [data-page=overview]').classList.add('active')
    side=null
  }
  function monitor(){
    if(side==='hmi')return closeSide()
    closeSide()
    if(!$('booking').hidden)$('booking-close').click()
    if(!$('specs-panel').hidden)$('specs-close').click()
    if(mode==='deploy'){pause();display('process')}
    const pane=$('hmi'),nodes=[...pane.childNodes]
    const clone=id=>$(id).cloneNode(true)
    const title=clone('hmi-close'),controlsBox=clone('hmi-controls')
    controlsBox.querySelectorAll('.hmi-mode,#hmi-stop,#frame-alert,#hmi-lamps,#hmi-timing,.hmi-metrics div:last-child,.hmi-options label:nth-child(2)').forEach(n=>n.remove())
    controlsBox.querySelector('.hmi-metrics small').textContent='Animation time'
    controlsBox.querySelector('#feed-label').textContent='Continuous feed'
    pane.innerHTML='<div class="hmi-title">'+icon('plc')+'<div class="monitor-name"><h2>PLC Monitor</h2><span>2.0 Mobile · G4 simulation</span></div><span id="hmi-status"></span></div>'
    pane.firstChild.append(title)
    const feed=document.createElement('div')
    feed.id='mobile-g4'
    feed.innerHTML='<div><strong id="g4-id"></strong><span id="g4-speed"></span></div><b id="g4-action"></b><div id="g4-check"></div><div id="g4-parallel"></div>'
    pane.append(controlsBox,feed)
    const list=document.createElement('div')
    list.id='hmi-stations';pane.append(list)
    rows=process.map(([label],i)=>{
      const b=document.createElement('button')
      b.innerHTML='<span>'+number(i)+'</span><b>'+label+'</b><em></em>'+icon('next',15)
      b.onclick=()=>select(i);list.append(b);return b
    })
    $('hmi-run').onclick=play
    $('hmi-close').onclick=closeSide
    $('hmi-reset').onclick=()=>seek(0)
    $('hmi-step').title='Go to the next simulated action'
    $('hmi-step').onclick=()=>seek(nextAction(track.time))
    $('hmi-loop').onchange=e=>loop.checked=e.target.checked
    $('hmi-speed').onchange=e=>{track.speed=+e.target.value;controls()}
    $('plc-toggle').setAttribute('aria-expanded','true')
    document.body.classList.add('with-plc')
    pane.hidden=$('hmi-divider').hidden=false
    side='hmi'
    restore=()=>{pane.replaceChildren(...nodes);rows=[]}
    controls()
  }
  async function syncMeasureMarket(){
    await marketReady()
    syncMeasure?.({mobile:true},market)
  }
  function measure(){
    if(dialog.open)dialog.close()
    if(side==='measure')return closeSide()
    closeSide()
    if(!$('booking').hidden)$('booking-close').click()
    if(!$('specs-panel').hidden)$('specs-close').click()
    if(mode!=='deploy')display('deploy')
    seek(runTime)
    const config={mobile:true,market},body=$('measure-body'),nodes=[...body.childNodes]
    const trigger=document.querySelector('#pages [data-page=measure]')
    trigger.setAttribute('aria-expanded','true')
    trigger.classList.add('active')
    document.querySelector('#pages [data-page=overview]').classList.remove('active')
    $('measure').hidden=$('measure-divider').hidden=false
    document.body.classList.add('with-measure')
    body.innerHTML=layoutHTML(config)
    syncMeasure=bindLayout(body,config)
    if(market===undefined)syncMeasureMarket()
    side='measure'
    restore=()=>{syncMeasure=null;body.replaceChildren(...nodes)}
  }
  function estimate(){
    pause()
    show('Quick Estimate','<p>Estimates for 2.0 Mobile are under review. Choose a fixed line in Configure to calculate an estimate.</p>')
  }
  async function open(preset){
    if(active){closeSide();overview();return}
    enter()
    active=true
    document.body.classList.add('mobile-tour')
    $('version').textContent='2.0';$('title').textContent='Mobile'
    $('mobile-stage').hidden=$('deploy').hidden=false
    $('active').textContent=''
    $('time').parentElement.classList.remove('order')
    saved.push([$('loop'),'checked',$('loop').checked],[$('loop'),'disabled',$('loop').disabled],[$('plc-open'),'innerHTML',$('plc-open').innerHTML])
    loop.checked=false;loop.disabled=false
    bind(loop,()=>{if(side==='hmi')$('hmi-loop').checked=loop.checked},'onchange')
    bind($('measure-close'),closeSide)
    const book=$('book').onclick
    bind($('book'),()=>{pause();closeSide();book()})
    for(const b of all('#mode button[aria-pressed]'))bind(b,()=>display(b.id))
    for(const b of all('[data-view]'))bind(b,()=>{pause();overview(b.dataset.view)})
    bind($('play'),play);bind($('reset'),()=>seek(0))
    bind($('fit'),()=>overview())
    bind($('in'),()=>model?.zoom(1.2));bind($('out'),()=>model?.zoom(1/1.2))
    bind($('speed'),()=>{track.speed=track===line?(track.speed===32?1:track.speed*2):(track.speed===1?2:track.speed===2?.5:1);controls()})
    bind(slider,()=>seek(+slider.value),'oninput')
    bind(slider,pause,'onpointerdown')
    bind($('plc-open'),()=>mode==='deploy'?movie():monitor())
    bind($('plc-toggle'),monitor)
    bind($('help'),()=>{pause();show('2.0 Mobile','<p>Deploy shows the installation. Choose a chapter or drag the timeline. Process reveals the equipment and Rendered shows the exterior. Select a station for its details. Select the frame cart, a collection bag or the glass platform to see the recovered material.</p>')})
    view=null;mode=null
    display(['service','rendered'].includes(preset)?'rendered':preset==='process'?'process':'deploy')
    if(preset==='video')movie()
    try{
      loading??=import(__MOBILE_JS__).then(async m=>{await m.init(()=>{if(mode==='deploy')pause()},select,openMaterial);return m})
      const loaded=await loading
      if(!active)return
      model=loaded;$('mobile-busy').hidden=true
      model.display(mode,select);overview(preset==='service'?'service':view);controls()
      const review=new URLSearchParams(location.search).get('review')
      if(mode==='process'&&['infeed','return','last'].includes(review)){
        if(side!=='hmi')monitor()
        select(0);seek(review==='return'?17.43:review==='last'?12.80:13.33)
      }
    }catch(err){
      console.error(err);loading=null
      $('mobile-busy').innerHTML='<button>3D unavailable · Watch video</button>'
      $('mobile-busy').firstElementChild.onclick=movie
    }
  }
  function close(){
    if(!active)return
    materialOrigin=null
    closeSide();pause();active=false
    for(const [el,key,value] of saved.splice(0))el[key]=value
    document.body.classList.remove('mobile-tour','deploy')
    $('mobile-stage').hidden=$('deploy').hidden=true
    $('deploy').setAttribute('aria-pressed','false')
    $('plc-open').setAttribute('aria-label','Open PLC Monitor')
    $('plc-open').removeAttribute('title')
    transport.setAttribute('aria-label','PLC Monitor')
    $('reset').title='Reset line';$('reset').setAttribute('aria-label','Reset line')
    slider.step='1';slider.setAttribute('aria-label','Simulation timeline')
    rail.replaceChildren(...originalStops);rail.setAttribute('aria-label','Process stops');rail.scrollLeft=0
    const url=new URL(location.href)
    if(url.searchParams.get('model')==='mobile'){
      url.searchParams.delete('model');url.searchParams.delete('view')
      history.replaceState(history.state,'',url)
    }
    leave()
  }
  return {get active(){return active},open,close,closeSide,overview,key,pause,tick,measure,syncMeasureMarket,estimate}
}
