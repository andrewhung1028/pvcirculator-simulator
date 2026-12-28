import {$,icon} from './ui.js'
import {available,phase,stops} from './process.js'

const number=i=>String(i+1).padStart(2,'0')
const activity=['Feeding panel','Measuring panel','Removing junction box','Removing frame','Removing backsheet','Separating cell layer','Unloading glass']

// This console is a second view of the public playback state. No device,
// engineering or network interface is needed for any of the controls.
export function consolePanel({state,refresh,play,reset,select,overview}){
  const panel=$('hmi'),toggle=$('plc-toggle'),divider=$('hmi-divider')
  const wide=matchMedia('(min-width:1024px)')
  const log=$('hmi-events')
  const rows=stops.map((s,i)=>{
    const button=document.createElement('button')
    button.innerHTML='<span>'+number(i)+'</span><b>'+s.short+'</b><em></em>'+icon('next',15)+'<i></i>'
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
  $('hmi-run').onclick=()=>play()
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
    const {plan,time,run,loop,speed,focus}=state
    const current=phase(time,plan)
    const status=run?(step?'Stepping':'Running'):time===7?'Complete':time>0?'Paused':'Ready'
    const mode=plan+(state.plus?' + PLUS':'')
    if(mode!==lastMode)event('2.2 '+mode+' selected')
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
    const display=[status,mode,count,focus,current,speed,loop,operation,$('elapsed').textContent].join('|')
    if(display===lastDisplay&&visiblePhase!==-1)return
    lastDisplay=display
    const badge=$('hmi-status'),start=$('hmi-run')
    if(badge.textContent!==status)badge.textContent=status
    badge.classList.toggle('held',status==='Paused')
    const label=run?'Pause':time===7?'Replay':time>0?'Resume':'Start'
    if(start.textContent!==label)start.innerHTML=icon(run?'pause':'play',16)+label
    $('hmi-step').disabled=run||time===7
    $('hmi-loop').checked=loop
    if(Number($('hmi-speed').value)!==speed)$('hmi-speed').value=String(speed)
    for(const [id,value] of [['clock',$('elapsed').textContent],['end','/ '+$('duration').textContent],['count',String(count)]]){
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
    const hint=run?operation+(step?' · Step':''):time===7?'Cycle complete · Replay or reset':time>0?'Resume or step one station':'Press Step to run one station'
    if($('hmi-hint').textContent!==hint)$('hmi-hint').textContent=hint
  }
  return {update,event,show,init(){
    width(25)
    show(wide.matches||new URLSearchParams(location.search).has('plc'))
  }}
}
