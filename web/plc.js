import {modelName} from './models.js'
import {$,icon,show as openDialog,dialog} from './ui.js'
import {available,phase,stops} from './process.js'

const number=i=>String(i+1).padStart(2,'0')
const activity=['Feeding panel','Measuring panel','Removing junction box','Removing frame','Removing backsheet','Separating cell layer','Unloading glass']

// This console is a second view of the public playback state. No device,
// engineering or network interface is needed for any of the controls.
export function consolePanel({state,refresh,play,reset,select,overview,beforeOpen}){
  const panel=$('hmi'),toggle=$('plc-toggle'),divider=$('hmi-divider')
  const wide=matchMedia('(min-width:1024px)')
  const log=$('hmi-events')
  const rows=stops.map((s,i)=>{
    const button=document.createElement('button')
    button.innerHTML='<span>'+number(i)+'</span><b>'+s.short+'</b><em></em>'+icon('next',15)+'<small></small><i></i>'
    button.title='View '+s.title
    button.onclick=()=>state.focus===i?overview():select(i)
    $('hmi-stations').append(button)
    return button
  })
  function event(text){
    const li=document.createElement('li'),time=document.createElement('time')
    time.textContent=new Date().toLocaleTimeString('en-GB',{hour12:false})
    li.append(time,text)
    log.prepend(li)
    if(log.children.length>60)log.lastChild.remove()
  }
  function show(open){
    if(open)beforeOpen()
    else release()
    visiblePhase=-1
    panel.hidden=divider.hidden=!open
    document.body.classList.toggle('with-plc',open)
    toggle.setAttribute('aria-expanded',String(open))
    refresh()
  }
  function width(percent){
    const min=wide.matches?Math.max(20,25600/innerWidth):20
    const size=Math.max(min,Math.min(45,percent))
    $('exhibit').style.setProperty('--console-width',size+'vw')
    divider.setAttribute('aria-valuenow',Math.round(size))
    divider.setAttribute('aria-valuemin',Math.round(min))
  }
  divider.onpointerdown=e=>divider.setPointerCapture(e.pointerId)
  divider.onpointermove=e=>{
    if(divider.hasPointerCapture(e.pointerId))width(100*(1-e.clientX/innerWidth))
  }
  divider.ondblclick=()=>width(25)
  divider.onkeydown=e=>{
    const size=Number(divider.getAttribute('aria-valuenow'))
    const next={ArrowLeft:size+1,ArrowRight:size-1,Home:25}[e.key]
    if(next!==undefined){e.preventDefault();width(next)}
  }
  wide.onchange=()=>width(25)
  toggle.onclick=()=>show(panel.hidden)
  $('plc-open').onclick=()=>show(true)
  $('hmi-close').onclick=()=>{show(false);toggle.focus()}
  let quantity=20
  function recipe(start){
    const stations=stops.filter((_,i)=>available(i,state.plan))
    const ready=stations.length>0&&!state.run&&!state.draining&&!state.batch
    openDialog(start?'Automatic mode check':'Panel recipe',`
      <form class="stack" id="feed-settings">
        <p>${modelName(state)} · ${stations.length} stations · Simulated values only</p>
        <div class="row">
          <label>Panels per batch<input type="number" required min="1" max="20" id="feed-qty" value="${quantity}"></label>
          <label>kg per panel<input type="number" required min="0.1" max="1000" step="0.1" id="feed-mass" value="${state.mass}"></label>
        </div>
        <div id="feed-check" role="status"></div>
        <label>Feed mode<select id="feed-mode">
          <option value="manual">Manual · Start each panel</option>
          <option value="auto" ${state.loop?'selected':''}>Automatic · Run the full pallet</option>
        </select></label>
        ${start?`<div class="checks">${stations.map(s=>`<span>${icon('check',14)} ${s.short}</span>`).join('')}</div>
          <p>Checks use the selected line and recipe. No live sensor data.</p>`:''}
        <button class="primary" id="feed-accept"></button>
      </form>`)
    const form=$('feed-settings'),accept=$('feed-accept')
    function validate(){
      const total=$('feed-qty').valueAsNumber*$('feed-mass').valueAsNumber
      const valid=form.checkValidity()
      const pass=ready&&valid&&total<=1000
      const result=$('feed-check')
      result.textContent=(!valid?'Enter 1–20 panels and a valid weight':
        total.toFixed(1)+' / 1,000 kg · '+(pass?(start?'Check passed':'Within demo limit'):'Load exceeds demo limit'))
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
    form.oninput=validate
    validate()
    form.onsubmit=e=>{
      e.preventDefault()
      if(!validate())return
      quantity=$('feed-qty').valueAsNumber
      state.mass=$('feed-mass').valueAsNumber
      state.loop=$('feed-mode').value==='auto'
      event('Recipe · '+quantity+' panels × '+state.mass+' kg')
      dialog.close()
      if(start){
        Object.assign(state,{batch:quantity,count:0,time:0,stepping:false,run:state.loop})
        event('Check passed · '+(state.loop?'Automatic':'Manual')+' feed')
        overview()
      }else refresh()
    }
  }
  $('hmi-recipe').onclick=()=>recipe(false)
  $('hmi-help').onclick=()=>openDialog('Virtual PLC guide',`<div class="stack">
    <p><b>Start</b> checks the simulated pallet. Confirm the recipe, then choose manual or automatic feed. In manual mode press <b>Feed</b> for each panel.</p>
    <p><b>Pause</b> holds the line. <b>Step</b> finishes one station. Select any station to focus its camera.</p>
    <p>Hold <b>Stop</b> for one second to finish the panel and return home. <b>Reset</b> immediately clears the batch and counter.</p>
    <p>The bottom timeline is for quick previews outside a batch. All readings are simulated.</p></div>`)
  $('hmi-run').onclick=()=>{
    if(!state.batch&&!state.run&&(state.time===0||state.time===7))recipe(true)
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
      Object.assign(state,{stepping:false,loop:false,draining:pending,run:pending})
      if(pending){
        event('Feed stopped · Finishing panel')
        refresh()
      }else{
        state.batch=state.time=0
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
  $('hmi-loop').onchange=e=>{state.loop=e.target.checked;refresh()}
  $('hmi-speed').onchange=e=>{state.speed=Number(e.target.value);refresh()}
  function history(open){
    $('hmi-monitor').setAttribute('aria-pressed',String(!open))
    $('hmi-history').setAttribute('aria-pressed',String(open))
    $('hmi-stations').hidden=open
    log.hidden=!open
    if(!open){visiblePhase=-1;refresh()}
  }
  $('hmi-monitor').onclick=()=>history(false)
  $('hmi-history').onclick=()=>history(true)
  let visiblePhase=-1
  let previous='',previousPhase=-1,lastCount=0,lastMode='',lastSpeed=1,lastLoop=false
  let lastDisplay
  function update(count,step){
    const {plan,time,run,loop,speed,focus,batch,draining,mass}=state
    const current=phase(time,plan)
    const waiting=batch&&!run&&time===0
    const status=draining?'Stopping':waiting?'Ready':run?(step?'Stepping':'Running'):time===7?'Complete':time>0?'Paused':'Ready'
    const mode=modelName(state)
    if(mode!==lastMode)event(mode+' selected')
    if(speed!==lastSpeed)event('Speed set to '+speed+'×')
    if(loop!==lastLoop)event('Continuous feed '+(loop?'on':'off'))
    if(count>lastCount)event('Panel '+count+' completed')
    if(status!==previous||current!==previousPhase||count!==lastCount){
      if(status!=='Complete')event(status+' · '+number(current)+' '+stops[current].short)
    }
    lastSpeed=speed;lastLoop=loop;lastMode=mode
    previousPhase=current;previous=status;lastCount=count
    if(panel.hidden){lastDisplay=null;return}
    const operation=current===0&&time<23/48?(time<16/48?'AGV delivering pallet':'AGV withdrawing'):activity[current]
    const progress=Math.max(0,Math.min(1,time-current))*100+'%'
    rows[current].style.setProperty('--progress',progress)
    const display=[status,mode,count,focus,current,speed,loop,batch,mass,quantity,operation,$('elapsed').textContent].join('|')
    if(display===lastDisplay&&visiblePhase!==-1)return
    lastDisplay=display
    const badge=$('hmi-status'),start=$('hmi-run')
    if(badge.textContent!==status)badge.textContent=status
    badge.classList.toggle('held',status==='Paused')
    const label=waiting?'Feed':run?'Pause':time>0&&time<7?'Resume':'Start'
    start.disabled=draining
    stop.disabled=draining||!batch&&!run&&(time===0||time===7)
    $('hmi-recipe').disabled=!!batch||run
    $('hmi-loop').disabled=draining
    $('feed-label').textContent=loop?'Auto feed':'Manual feed'
    $('hmi-auto').textContent=draining?'STOPPING':batch?'ON':'OFF'
    $('hmi-auto').classList.toggle('enabled',!!batch&&!draining)
    if(start.textContent!==label)start.innerHTML=icon(run?'pause':'play',16)+label
    $('hmi-step').disabled=run||time===7
    $('hmi-loop').checked=loop
    if(Number($('hmi-speed').value)!==speed)$('hmi-speed').value=String(speed)
    for(const [id,value] of [['clock',$('elapsed').textContent],['end','/ '+$('duration').textContent],['count',batch?count+' / '+batch:String(count)]]){
      const out=$('hmi-'+id)
      if(out.textContent!==value)out.textContent=value
    }
    rows.forEach((row,i)=>{
      row.hidden=!available(i,plan)
      if(row.hidden)return
      const done=time>=i+1,active=current===i&&!done
      const text=done?'Done':active?(run?'Running':status):'Idle'
      row.classList.toggle('now',active)
      row.classList.toggle('done',done)
      if(row.getAttribute('aria-pressed')!==String(focus===i))row.setAttribute('aria-pressed',String(focus===i))
      const info=row.querySelector('small')
      const detail=active&&run?operation:i===0?(batch?batch-count:quantity)+' panels · '+mass+' kg each':
        i===1?'Panel size & thickness':i===2?'0.8 m cube · Machine hooks':
        i===4||i===5?'2 × 1 m³ bags':i===3?'Aluminum frame':plan==='Economic'?'Glass with cell layer':'Recovered glass'
      if(info.textContent!==detail)info.textContent=detail
      const field=row.querySelector('em')
      if(field.textContent!==text)field.textContent=text
      row.style.setProperty('--progress',Math.max(0,Math.min(1,time-i))*100+'%')
    })
    if(visiblePhase!==current&&!$('hmi-stations').hidden){
      visiblePhase=current
      const list=$('hmi-stations')
      const top=rows[current].getBoundingClientRect().top-list.getBoundingClientRect().top
      if(top<0||top+rows[current].offsetHeight>list.clientHeight)list.scrollTop+=top
    }
    const hint=draining?'Finishing panel · Returning home':waiting?'Press Feed for the next panel':run?operation+(step?' · Step':''):time===7?'Complete · Start a new batch':time>0?'Resume or step one station':'Press Start to check the line'
    if($('hmi-hint').textContent!==hint)$('hmi-hint').textContent=hint
  }
  return {update,event,show,init(){
    width(25)
    show(new URLSearchParams(location.search).get('plc')==='1')
  }}
}
