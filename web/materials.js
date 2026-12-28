import {estimate} from './business.js'
import {glassCapacity,glassPitch} from './sequence.js'
import {$,notify} from './ui.js'
import {outlets,lights,thresholds,yieldKg,present,level,frameCart,frameLimit,levelFrames,signals,blocked,startExchange,byAGV} from './recovery.js'

const kg=n=>n.toFixed(2)+' kg'
const sum=weights=>weights.reduce((a,b)=>a+b,0)
export function materials(state,refresh,event){
  const root=$('hmi-recovery')
  const lamps=$('hmi-lamps')
  lamps.innerHTML=lights.map((name,i)=>`<span data-level="${i}">${name}</span>`).join('')
  root.innerHTML=`<div class="recovery-total">Recovered <b></b><button id="estimate-roi">Estimate ROI</button></div>
    <div class="service-impact">
      <span>Changeover downtime <b id="service-time">00:00:00</b></span>
      <span title="Same batch excluding changeover downtime, including startup">Without changeover stops <b id="no-stop-rate">—</b></span>
    </div>
    <p>Simulated weights · Current load / limit</p>
    <div id="receivers"></div>
    <div class="practice">
      <label>Changeover practice<select id="practice-bin" aria-label="Practice container">
      ${outlets.map((o,i)=>`<option value="${i}">${o.name}</option>`).join('')}</select></label>
      <button id="high-stack" hidden>Simulate uneven frames</button>
      <p>Full carts and glass pallets call an AGV. Select Change for bags or enable Auto Resume during a batch. Practice loads are excluded from the total.</p>
      <div class="practice-levels">${thresholds.map((pct,i)=>`<button data-level="${i+1}" data-fill="${pct}" title="${lights[i+1]}">${pct}%</button>`).join('')}</div>
    </div>`
  $('estimate-roi').onclick=()=>estimate(state)
  const picker=$('practice-bin')
  const alert=$('frame-alert'),levelButton=$('level-frames'),swap=$('swap-cart')
  const practice=$('high-stack')
  picker.onchange=()=>practice.hidden=picker.value!=='1'
  practice.onclick=()=>{
    if(state.delivery||state.exchange>=0||state.bins[1])return
    // A separate starting load for practice. It does not credit production.
    $('message').hidden=true
    state.frameSets=14
    state.frameLeveled=0
    state.bins[1]=45
    event('04 · Uneven stack practice')
    refresh()
  }
  levelButton.onclick=()=>{
    const before=frameCart(state)
    if(!levelFrames(state))return
    const after=frameCart(state)
    const text='04 · Frames leveled · '+before.height+' → '+after.height+' mm · '+kg(after.kg)+' retained'
    event(text)
    notify(text)
    refresh()
  }
  let lastWarning=''
  function announce(cart){
    const {height,kg:load,next,nextKg,action,severity,held,overWeight}=cart
    const leveling=action==='level'
    alert.hidden=!action||state.exchange===1
    if(alert.hidden){lastWarning='';return}
    const title=leveling?(held?'Level frames to continue':'Level the frame stack'):
      held?'Change the frame cart':severity===2?'Change the frame cart soon':'Prepare an empty frame cart'
    const reason=leveling?height+' mm high · '+(held?'Next set: '+next+' / '+frameLimit+' mm':'Leveling retains '+kg(load)+'.'):
      held&&load>=cart.limit?'Cart full · '+kg(load):
      held&&overWeight?'Next set would reach '+kg(nextKg)+' / '+cart.limit+' kg':
      held?'Next set would reach '+next+' / '+frameLimit+' mm':
      kg(load)+' on cart · '+height+' mm high'
    const label='04 · '+lights[severity]+' · '+title
    alert.dataset.level=severity
    if(label!==lastWarning){
      alert.querySelector('b').textContent=label
      event(label)
      lastWarning=label
    }
    alert.querySelector('p').textContent=reason
    levelButton.hidden=!cart.canLevel
    levelButton.disabled=swap.disabled=state.delivery||state.exchange>=0
  }
  const bins=outlets.map(({station,name,limit},i)=>{
    const row=document.createElement('div')
    row.className='receiver'
    row.innerHTML=`<div><b>0${station+1} · ${name}</b><span></span><progress max="${limit}" aria-label="${name}"></progress></div>
      <button aria-label="Change ${name}" title="${byAGV(i)?"AGV":"Operator"} changeover">Change</button>`
    $('receivers').append(row)
    const button=row.querySelector('button')
    button.onclick=()=>{
      if(!startExchange(state,i))return
      $('message').hidden=true
      event((byAGV(i)?'AGV':'Operator')+' changing '+name)
      refresh()
    }
    const inline=document.querySelector('[data-load="'+i+'"]')
    return {row,button,inline,meter:inline.querySelector('progress'),bar:row.querySelector('progress'),value:row.querySelector('span')}
  })
  swap.onclick=()=>bins[1].button.click()
  for(const btn of root.querySelectorAll('[data-fill]')){
    btn.onclick=()=>{
      const i=Number(picker.value),outlet=outlets[i]
      const amount=outlet.limit*Number(btn.dataset.fill)/100
      if(state.bins[i]>=amount){notify('Change this container before trying a lower level.');return}
      state.bins[i]=amount
      if(i===6)state.glassSheets=Math.min(glassCapacity,Math.round(amount/yieldKg(6,state.plan,state.mass)))
      bins[i].row.scrollIntoView({block:"nearest"})
      if(blocked(state))state.run=state.stepping=state.draining=false
      event('Practice · '+outlet.name+' '+btn.dataset.fill+'%')
      refresh()
    }
  }
  let prev='',lastPlan
  function update(infeed){
    if(state.plan!==lastPlan){
      lastPlan=state.plan
      picker.value=String(outlets.findIndex((_,i)=>present(i,state.plan)))
      picker.onchange()
      bins.forEach(({row},i)=>row.hidden=picker.options[i].hidden=!present(i,state.plan))
    }
    const colors=signals(state,infeed)
    const highest=Math.max(...colors)
    const cart=frameCart(state)
    const key=[cart.height,cart.held,state.glassSheets,state.mass,...colors,...state.bins,...state.recovered,...state.pending,state.plan,state.exchange,state.delivery].join('/')
    if(key!==prev){
      prev=key
      announce(cart)
      practice.disabled=state.delivery||state.exchange>=0||!!state.bins[1]
      practice.textContent=state.bins[1]?'Empty the cart to practice leveling':'Simulate uneven frames'
      for(const el of root.querySelectorAll('select,[data-fill]'))el.disabled=state.delivery||state.exchange>=0
      Array.from(lamps.children).forEach((el,i)=>el.classList.toggle('lit',highest===i))
      root.querySelector('.recovery-total b').textContent=kg(sum(state.recovered))
      bins.forEach(({row,value,bar,button,inline,meter},i)=>{
        const current=state.bins[i],{limit,name}=outlets[i]
        const severity=i===1?cart.severity:level(current,limit)
        if(i!==1&&severity&&row.dataset.level!==String(severity))event(lights[severity]+' · '+name)
        row.dataset.level=severity
        row.title=lights[severity]+' · Total recovered '+kg(state.recovered[i])
        const pending=state.pending[i]
        const readout=(i===1?cart.height+' mm · ':i===6?(state.glassSheets*glassPitch*1000).toFixed(1)+' mm · ':'')+current.toFixed(2)+' / '+limit+' kg'
        value.textContent=readout+(pending?' · '+kg(pending)+' waiting':'')
        // Show the more constrained of weight and usable stack height.
        const fraction=i===1?Math.max(current/limit,cart.height/frameLimit):current/limit
        // Round down so a nearly full receiver never reads 100% before the stop.
        const pct=Math.min(100,Math.floor(fraction*1000+1e-8)/10)
        const percent=(fraction>0&&!pct?'<0.1':pct)+'%'
        const heightLimited=i===1&&cart.height/frameLimit>current/limit
        const fill=(heightLimited?'Height · ':'')+percent
        const description=lights[severity]+' · '+fill+' · '+readout
        for(const el of [bar,meter]){
          el.value=fraction*limit
          el.setAttribute('aria-valuetext',description)
        }
        meter.nextElementSibling.textContent=fill
        inline.title=name+' · '+description
        inline.dataset.level=severity
        inline.querySelector('strong').textContent=readout
        button.disabled=!current||state.delivery||state.exchange>=0
        button.textContent=state.exchange===i?state.leveling?'Leveling…':'Changing…':byAGV(i)?'Call AGV':'Change'
      })
    }
    return colors
  }
  return {update}
}
