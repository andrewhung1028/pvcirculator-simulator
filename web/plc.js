import {track} from './marketing.js'
import {infeedStatus} from './infeed.js'
import {timingLength,timing,panelTiming,runTime} from './timing.js'
import {actionAt} from './sequence.js'
import {frameApproach} from './route30.js'
import {framePose} from './frame30.js'
import {bindModel} from './recipe.js'
import {modelName} from './models.js'
import {$,icon,show as openDialog,dialog} from './ui.js'
import {materials} from './materials.js'
import {outlets,lights,blocked,frameCart,yieldKg} from './recovery.js'
import {available,phase,stops,stopsFor,panelTimes,waitingFor,beginBatch,palletSize} from './process.js'

const number=i=>String(i+1).padStart(2,'0')

// This console is a second view of the public playback state. No device,
// engineering or network interface is needed for any of the controls.
export function consolePanel({state,refresh,play,reset,select,overview,changeFeed,beforeOpen}){
  const panel=$('hmi'),toggle=$('plc-toggle'),divider=$('hmi-divider')
  const log=$('hmi-events')
  const rows=stops.map((s,i)=>{
    const button=document.createElement('button')
    button.innerHTML='<span>'+number(i)+'</span><b>'+s.short+'</b><em></em>'+icon('next',15)+'<span class="process-step"></span><small></small>'
    const detail=button.querySelector('small')
    detail.className='station-detail'
    if(i===0)detail.innerHTML=`<span id="infeed-recipe"></span>
      <span id="infeed-stock"><span>Panels left on pallet</span><strong></strong>
        <span class="fill-meter"><progress value="0" max="${palletSize}" aria-label="Panels left on pallet"></progress><span></span></span>
      </span>`
    outlets.forEach(({station,name,limit},k)=>{
      if(station!==i)return
      const label=['Junction box bag','Frame cart','Cyclone','Filter','Cyclone · Cell powder','Filter · EVA & copper','Glass pallet'][k]
      detail.innerHTML+=`<span data-load="${k}"><span>${label}</span><strong></strong>
        <span class="fill-meter"><progress value="0" max="${limit}" aria-label="${name}"></progress><span></span></span></span>`
    })
    button.title='View '+s.title
    button.onclick=()=>state.focus===i?overview():select(i)
    $('hmi-stations').append(button)
    return button
  })
  function panelReport(label,index){
    const standard=timing(state.plan,state.lengthMm,state.version)
    const base=panelTiming(standard,0,index,index%palletSize).durations
    const work=panelTiming(standard,state.timingSeed,index,index%palletSize).durations
    const details=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent=label
    details.append(summary)
    const table=document.createElement('table')
    table.innerHTML='<caption>Simulated work, excluding waits</caption><thead><tr><th>Station</th><th>Work</th><th>vs. std.</th></tr></thead>'
    const body=table.createTBody()
    stopsFor(state.plan,state.version).forEach(({short},i)=>{
      if(!available(i,state.plan))return
      const diff=work[i]-base[i]
      const row=body.insertRow()
      row.insertCell().textContent=short
      row.insertCell().textContent=(work[i]/100).toFixed(2)+' s'
      row.insertCell().textContent=(diff>0?'+':'')+(diff/100).toFixed(2)+' s'
    })
    details.append(table)
    return details
  }
  function event(text){
    const li=document.createElement('li'),time=document.createElement('time')
    time.textContent=new Date().toLocaleTimeString('en-GB',{hour12:false})
    li.append(time,text)
    log.prepend(li)
    if(log.children.length>180)log.lastChild.remove()
  }
  function show(open,restore=false){
    if(open&&panel.hidden&&!restore)track('monitor',state)
    if(open)beforeOpen()
    else release()
    visiblePhase=-1
    panel.hidden=divider.hidden=!open
    document.body.classList.toggle('with-plc',open)
    toggle.setAttribute('aria-expanded',String(open))
    refresh()
  }
  toggle.onclick=()=>show(panel.hidden)
  $('plc-open').onclick=()=>show(true)
  $('hmi-close').onclick=()=>{show(false);toggle.focus()}
  const stock=$('infeed-stock'),meter=stock.querySelector('progress')
  const recipeLabel=$('infeed-recipe')
  function showStock({size,remaining}){
    recipeLabel.hidden=!!state.pallet
    if(!recipeLabel.hidden)recipeLabel.textContent=(selectedModel?selectedModel.model+' · ':'')+state.recipeSize+' panels per batch'
    const pct=Math.round(remaining*1000/size)/10+'%'
    stock.querySelector('strong').textContent=remaining+' / '+size
    meter.max=size
    meter.value=remaining
    meter.setAttribute('aria-valuetext',remaining+' of '+size+' panels left · '+pct)
    meter.nextElementSibling.textContent=pct
  }
  let selectedModel=null
  function recipe(start){
    const stations=stopsFor(state.plan,state.version).filter((_,i)=>available(i,state.plan))
    const ready=stations.length>0&&!state.run&&!state.draining&&!state.batch
    openDialog(start?'Automatic mode check':'Panel recipe',`
      <form class="stack" id="feed-settings">
        <p>${modelName(state)} · ${stations.length} stations · Simulated values only</p>
        <div class="panel-picker">
          <label for="panel-query">Panel model <span id="panel-results" role="status"></span></label>
          <input type="search" id="panel-query" autocomplete="off" maxlength="100" placeholder="Find a manufacturer or model">
          <select id="panel-model" aria-label="Panel model"></select>
          <p id="panel-info"></p>
        </div>
        <div class="row">
          <label>Panels per batch<input type="number" required min="1" id="feed-qty" value="${state.recipeSize}"></label>
          <label>kg per panel<input type="number" required min="0.1" max="1000" step="any" id="feed-mass" value="${state.mass}"></label>
        </div>
        <p id="timing-info"></p>
        <div id="feed-check" role="status"></div>
        <label>Feed mode<select id="feed-mode">
          <option value="manual">Manual · Start each panel</option>
          <option value="auto" ${state.loop?'selected':''}>Automatic · Run the full batch</option>
        </select></label>
        ${start?`<div class="checks">${stations.map(s=>`<span>${icon('check',14)} ${s.short}</span>`).join('')}</div>
          <p>Checks use the selected line and recipe. No live sensor data.</p>`:''}
        <button class="primary" id="feed-accept"></button>
      </form>`)
    const form=$('feed-settings'),accept=$('feed-accept')
    function validate(){
      const qty=$('feed-qty').valueAsNumber,kg=$('feed-mass').valueAsNumber
      const total=Math.min(qty,palletSize)*kg
      const valid=form.checkValidity()&&Number.isSafeInteger(qty)
      const oversized=yieldKg(1,state.plan,kg)>outlets[1].limit
      const pass=ready&&valid&&total<=1000&&!oversized
      const length=model()?.length,mm=timingLength(length)
      const note=length&&mm===Math.round(length)?'Length-based estimate':'Reference timing'
      $('timing-info').textContent=note+' · '+mm+' mm · First sheet estimate '+(timing(state.plan,mm,state.version).total/100).toFixed(2)+' s'
      const result=$('feed-check')
      result.textContent=(!valid?'Enter a positive whole number and a valid weight':
        oversized?'One frame set exceeds the cart limit':
        !pass?'Pallet exceeds 1,000 kg demo limit':
        (qty<=palletSize?'1 pallet × '+qty:Math.floor(qty/palletSize)+' pallets × '+palletSize+(qty%palletSize?' + '+qty%palletSize+' on final pallet':''))+
        ' · '+(qty*kg).toFixed(2)+' kg per batch')
      result.classList.toggle('failed',!pass)
      if(start){
        const infeed=form.querySelector('.checks span')
        infeed.classList.toggle('failed',!pass)
        infeed.innerHTML=icon(pass?'check':'close',14)+' Infeed'
      }
      accept.textContent=!start?'Save recipe':$('feed-mode').value==='auto'?'Start automatic feed':'Enable manual feed'
      accept.disabled=!pass
      return pass
    }
    const model=bindModel(selectedModel,validate)
    form.oninput=validate
    validate()
    form.onsubmit=e=>{
      e.preventDefault()
      if(!validate())return
      selectedModel=model()
      state.lengthMm=timingLength(selectedModel?.length)
      state.recipeSize=$('feed-qty').valueAsNumber
      state.mass=$('feed-mass').valueAsNumber
      state.loop=$('feed-mode').value==='auto'
      event('Recipe · '+(selectedModel?selectedModel.model+' · ':'')+state.recipeSize+' panels × '+state.mass+' kg')
      dialog.close()
      if(start){
        track('start',state)
        Object.assign(state,{time:0,stepping:false,run:false})
        beginBatch(state,state.recipeSize)
        event('Check passed · '+(state.loop?'Automatic':'Manual')+' feed')
        if(state.focus===0)refresh()
        else overview()
      }else refresh()
    }
  }
  $('hmi-recipe').onclick=()=>recipe(false)
  $('hmi-help').onclick=()=>openDialog('PLC Monitor guide',`<div class="stack">
    <p><b>Start</b> checks the simulated pallet. Confirm the recipe, then choose manual or automatic feed. In manual mode press <b>Feed</b> for each panel.</p>
    <p>Infeed shows how many panels remain on the current pallet. Its percentage uses the number loaded on that pallet, including a partial last pallet. At 25% remaining the light turns yellow, at 10% orange and at zero red. An AGV takes the empty pallet away and brings a new one if the batch needs more panels. By default, press <b>Resume</b> after pallet delivery. Subsequent panels follow the selected feed mode.</p>
    <p><b>Auto Resume</b> simulates an operator changing full bags. It resumes production after each service, including AGV deliveries. Use it with <b>Auto feed</b> for an unattended batch. Manual feed still waits for each feed command. Pause, Step and Stop take priority.</p>
    <p><b>Recovery</b> compares throughput with the same batch excluding changeover downtime. Only time that stops the line counts. Startup stays in both rates. The model allows 10 s to replace a bag, 8 s to exchange a cart and 75.37 s for the glass pallet and lift. These are simulation assumptions. Time waiting for a button press is excluded.</p>
    <p><b>Pause</b> holds the line. <b>Step</b> finishes one station. Select any station to focus its camera.</p>
    <p>Hold <b>Stop</b> for one second to finish all panels already in the line. <b>Reset</b> immediately clears the batch and counter.</p>
    <p><b>Recovery</b> shows estimated kg for each receiver. Practice adds a starting load. Yellow at 75% means prepare a replacement, orange at 90% requests a change and red at 100% holds playback. With Auto Resume off, choose Change for junction box and milling bags. The operator takes the bag away on a powered pallet truck. Press Resume when the new bag is in place.</p>
    <p><b>04 Frame</b> checks both the estimated pile height and cart weight. Frames are leveled during production, with no downtime or change in weight. Select Level frames to straighten them earlier. If leveling cannot make room, the system calls an AGV automatically. Glass pallets are also exchanged automatically. With Auto Resume off, press Resume after a hold.</p>
    <p>These demo thresholds and weight splits are illustrative. Change pauses the line. The AGV exchanges the frame cart and glass pallet. An operator uses an electric pallet truck to change bags. The total is preserved. Reset clears all weights.</p>
    <p>Run time follows simulated production seconds. First sheet includes pallet delivery. Last interval measures the time between successive outputs. Parallel stations can work on different panels. User pauses are excluded.</p>
    <p>The footer shows completed panels per simulated run hour, including startup, and cumulative recovered weight since reset. Select Annual EBITDA or Simple payback to open Business Case. After the first panel, you can apply the simulated rate using the selected region’s operating schedule. Financial estimates use the calculator’s Standard reference. Reset clears them.</p>
    <p>Batch timing varies by panel and station. Open a completed panel in <b>Event log</b> to compare simulated work times with the standard recipe. Transfer waits affect delivery intervals but are excluded from station work times.</p>
    <p>The bottom timeline is for quick previews outside a batch. All readings are simulated.</p></div>`)
  $('hmi-run').onclick=()=>{
    if(!state.resumeRequired&&!state.batch&&!state.run&&(state.time===0||state.time===7))recipe(true)
    else play()
  }
  const stop=$('hmi-stop')
  let holding
  function release(){
    clearTimeout(holding)
    holding=null
    stop.classList.remove('holding')
  }
  function hold(){
    if(holding||stop.disabled)return
    stop.classList.add('holding')
    holding=setTimeout(()=>{
      release()
      if(stop.disabled||panel.hidden||$('hmi-controls').inert)return
      const pending=state.run||state.time>0&&state.time<7
      Object.assign(state,{stepping:false,manualHold:true,loop:false,draining:pending,run:pending})
      if(pending){
        event('Feed stopped · Clearing the line')
        refresh()
      }else{
        state.pallet=state.batch=state.time=0
        event('Feed stopped · Returned to home')
        overview()
      }
    },1000)
  }
  stop.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return
    stop.setPointerCapture(e.pointerId)
    hold()
  }
  stop.onkeydown=e=>{
    if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)hold()}
  }
  stop.oncontextmenu=e=>e.preventDefault()
  stop.onkeyup=e=>{if([' ','Enter'].includes(e.key))release()}
  stop.onlostpointercapture=stop.onpointercancel=stop.onpointerup=stop.onblur=release
  window.addEventListener('blur',release)
  $('hmi-step').onclick=()=>play(true)
  $('hmi-reset').onclick=reset
  $('hmi-loop').onchange=e=>changeFeed(e.target.checked)
  $('hmi-auto-resume').onchange=e=>{
    state.autoResume=e.target.checked
    event('Auto Resume '+(state.autoResume?'on':'off'))
    refresh()
  }
  $('hmi-speed').onchange=e=>{state.speed=Number(e.target.value);refresh()}
  const material=materials(state,refresh,event)
  let visiblePhase=-1
  function tab(id){
    for(const button of document.querySelectorAll('.hmi-tabs button')){
      button.setAttribute('aria-pressed',String(button.id===id))
      $(button.getAttribute('aria-controls')).hidden=button.id!==id
    }
    visiblePhase=-1
    refresh()
  }
  for(const button of document.querySelectorAll('.hmi-tabs button'))button.onclick=()=>tab(button.id)
  function recovery(){show(true);tab('hmi-materials')}
  let previous='',previousPhase=-1,lastCount=0,lastMode='',lastSpeed=1,lastLoop=false
  let lastDisplay,previousFeed=-1,previousLevel=0,previousJob
  function update(count,step){
    const {plan,time,run,loop,speed,focus,batch,draining,mass}=state
    const inlet=infeedStatus(state),{feed,job}=inlet
    const colors=material.update(inlet.level)
    const task=job?.stage
    const inletMessage=task==='called'?'AGV called · Waiting for lift clearance':
      task==='pickup'?'AGV removing empty pallet':
      task==='returned'?'Empty pallet collected':
      task==='loading'?'AGV delivering '+job.size+' panels':
      task==='ready'?'Next pallet ready · Finishing previous pallet':''
    if(inlet.level!==previousLevel&&inlet.level){
      event('01 · Infeed · '+lights[inlet.level]+' · '+inlet.remaining+' / '+inlet.size+' left')
    }
    if(task!==previousJob&&task)event('01 · '+inletMessage)
    previousJob=task
    previousLevel=inlet.level
    const cart=frameCart(state)
    const changing=state.exchange>=0,danger=blocked(state)||changing||state.delivery
    const current=phase(time,plan)
    const times=panelTimes(state)
    const active=times.map(t=>phase(t,plan))
    const fed=state.pallet?state.pallet-feed.remaining:0
    if(fed!==previousFeed&&fed)event('Fed '+(state.baseCount+fed)+' / '+(batch||feed.size)+' · '+feed.remaining+' left on pallet')
    previousFeed=fed
    const waiting=batch&&!run&&time===0&&!loop&&!state.delivery&&!state.resumeRequired
    const status=state.delivery?'Loading':changing?'Changing':cart.held?'Held':danger?'Danger':draining?'Stopping':state.resumeRequired?'Paused':waiting?'Ready':run?(step?'Stepping':'Running'):time===7?'Complete':time>0?'Paused':'Ready'
    const mode=modelName(state)
    if(mode!==lastMode)event(mode+' selected')
    if(speed!==lastSpeed)event('Speed set to '+speed+'×')
    if(loop!==lastLoop)event('Continuous feed '+(loop?'on':'off'))
    if(count>lastCount){
      const label='Panel '+count+' completed · '+((state.interval||state.firstExit)/100).toFixed(2)+' s'+(state.interval?' since previous':' to first sheet')
      event(state.timingSeed?panelReport(label,count-1):label)
    }
    if(status!==previous||current!==previousPhase||count!==lastCount){
      if(status!=='Complete')event(status+' · '+number(current)+' '+stopsFor(plan,state.version)[current].short)
    }
    lastSpeed=speed;lastLoop=loop;lastMode=mode
    previousPhase=current;previous=status;lastCount=count
    if(panel.hidden){lastDisplay=null;return}
    const descriptions=times.map((t,k)=>{
      const receiver=waitingFor(state,times,k)
      return receiver<0?actionAt(active[k],t,plan,state.version,feed):'Waiting for '+stopsFor(plan,state.version)[receiver].short
    })
    // S04 presets while the upstream sheet is still in S02 or S03.
    const upstream=times.find(t=>Math.floor(t)===(plan==='Premium'?2:1))
    const preset=state.version==='3.0'&&!active.includes(3)?frameApproach(upstream??0,plan):-1
    const approach=preset>-1?framePose(preset,state.lengthMm).action:''
    const selected=focus>=0?active.indexOf(focus):-1
    const follow=selected<0?0:selected
    const seconds=Math.floor(state.elapsed/100)
    const display=[plan,state.version,seconds,state.firstExit,state.interval,status,mode,count,focus,current,speed,loop,state.autoResume,batch,mass,state.recipeSize,state.pallet,feed.remaining,...descriptions,approach,state.resumeRequired,fed,task,...active,...colors,...state.bins,cart.height,state.exchange,state.baseCount,selectedModel?.id,$('elapsed').textContent].join('|')
    if(display===lastDisplay&&visiblePhase!==-1)return
    lastDisplay=display
    const badge=$('hmi-status'),start=$('hmi-run')
    badge.dataset.level=Math.max(...colors)
    if(badge.textContent!==status)badge.textContent=status
    badge.classList.toggle('held',status==='Paused')
    const label=state.delivery?'Loading':changing?'Changing':state.resumeRequired?'Resume':waiting?'Feed':run?'Pause':time>0&&time<7?'Resume':'Start'
    start.disabled=draining||danger
    stop.disabled=danger||draining||state.resumeRequired||!batch&&!run&&(time===0||time===7)
    $('hmi-recipe').disabled=!!batch||run||danger
    $('hmi-loop').disabled=draining||changing||state.delivery
    $('feed-label').textContent=loop?'Auto feed':'Manual feed'
    $('hmi-auto').textContent=draining?'STOPPING':loop?(batch?'ON':'READY'):'OFF'
    $('hmi-auto').classList.toggle('enabled',loop&&!draining)
    if(start.textContent!==label)start.innerHTML=icon(run?'pause':'play',16)+label
    $('hmi-step').disabled=danger||run||time===7||state.resumeRequired
    $('hmi-loop').checked=loop
    $('hmi-auto-resume').checked=state.autoResume
    if(Number($('hmi-speed').value)!==speed)$('hmi-speed').value=String(speed)
    const runClock=runTime(seconds)
    const secondsLabel=cs=>(cs/100).toFixed(2)+' s'
    $('hmi-first-label').textContent=state.firstExit?'First sheet':'First est.'
    for(const [id,value] of [['clock',runClock],['first',secondsLabel(state.firstExit||timing(plan,state.lengthMm,state.version).total)],['gap',state.interval?secondsLabel(state.interval):'—'],['count',batch?count+' / '+batch:String(count)]]){
      const out=$('hmi-'+id)
      if(out.textContent!==value)out.textContent=value
    }
    rows.forEach((row,i)=>{
      row.hidden=!available(i,plan)
      if(row.hidden)return
      const slot=changing?-1:times.findIndex(t=>phase(t,plan)===i&&t<7)
      const done=times.at(-1)>=i+1,active=slot>=0
      row.dataset.level=colors[i]
      const station=stopsFor(plan,state.version)[i]
      row.title=lights[colors[i]]+' · View '+station.title
      if(row.children[1].textContent!==station.short)row.children[1].textContent=station.short
      // Only the affected receiver carries the alarm. Other stations are on hold.
      const localStatus=changing||status==='Danger'||status==='Held'?'Held':status
      const text=changing&&outlets[state.exchange].station===i?'Changing':colors[i]?lights[colors[i]]:done?'Done':active?(run?state.pallet?'P'+number(count+slot):'Running':localStatus):'Idle'
      row.classList.toggle('now',active)
      row.classList.toggle('done',done)
      if(row.getAttribute('aria-pressed')!==String(focus===i))row.setAttribute('aria-pressed',String(focus===i))
      const info=row.querySelector('small')
      if(i===0)showStock(inlet)
      if(i===1){
        const weighed=state.version==='3.0'&&active&&times[slot]>=1.32
        const detail=(weighed?'W0 estimate':'Recipe weight')+' · '+mass.toFixed(2)+' kg'
        if(info.textContent!==detail)info.textContent=detail
      }
      const field=row.querySelector('em')
      if(field.textContent!==text)field.textContent=text
      const cue=row.querySelector('.process-step')
      const servicing=changing&&outlets[state.exchange].station===i
      let instruction=i===0&&inletMessage?inletMessage:servicing?(i===3||i===6?'AGV exchanging load':'Operator replacing bag'):
        i===3&&cart.held?'Waiting for AGV':
        colors[i]===3?(i===6?'Waiting for AGV':'Change the full bag in Recovery'):
        active&&(!waiting&&(time>0||run||state.delivery))?descriptions[slot]:
        i===3&&!changing?approach:i===6&&state.glassSheets?'Sheets on pallet · '+state.glassSheets:''
      if(i===3&&state.version==='3.0'&&active&&instruction===descriptions[slot]){
        const before=mass-yieldKg(0,plan,mass),rail=yieldKg(1,plan,mass)
        const u=times[slot]-3
        if(u<.052)instruction+=' · Est. '+before.toFixed(2)+' kg'
        if(u>=.61&&u<.67)instruction='Est. W1 '+before.toFixed(2)+' − W2 '+(before-rail).toFixed(2)+' = '+rail.toFixed(2)+' kg of frame'
      }
      cue.hidden=!instruction
      if(cue.textContent!==instruction)cue.textContent=instruction
    })
    const target=changing?outlets[state.exchange].station:cart.held?3:active[follow]
    if($('hmi-stations').hidden)visiblePhase=target
    if(visiblePhase!==target){
      visiblePhase=target
      const list=$('hmi-stations')
      const top=rows[target].getBoundingClientRect().top-list.getBoundingClientRect().top
      if(top<0||top+rows[target].offsetHeight>list.clientHeight)list.scrollTop+=top
    }
  }
  return {update,event,show,recovery,init(){
    show(new URLSearchParams(location.search).get('plc')==='1')
  }}
}
