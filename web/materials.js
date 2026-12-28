import {$,notify} from './ui.js'
import {outlets,lights,present,level,signals,blocked,startExchange,byAGV} from './recovery.js'

const kg=n=>n.toFixed(2)+' kg'
const sum=weights=>weights.reduce((a,b)=>a+b,0)
export function materials(state,refresh,event){
  const root=$('hmi-recovery')
  const lamps=$('hmi-lamps')
  lamps.innerHTML=lights.map((name,i)=>`<span data-level="${i}">${name}</span>`).join('')
  root.innerHTML=`<div class="recovery-total">Recovered <b></b></div>
    <p>Simulated weights · Current load / limit</p>
    <div id="receivers"></div>
    <div class="practice">
      <label>Changeover practice<select id="practice-bin" aria-label="Practice container">
      ${outlets.map((o,i)=>`<option value="${i}">${o.name}</option>`).join('')}</select></label>
      <p>Choose a starting load, then press Change. Practice loads are excluded from the total.</p>
      <div class="practice-levels">${[80,90,100].map((pct,i)=>`<button data-level="${i+1}" data-fill="${pct}" title="${lights[i+1]}">${pct}%</button>`).join('')}</div>
    </div>`
  const picker=$('practice-bin')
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
    return {row,button,inline,bar:row.querySelector('progress'),value:row.querySelector('span')}
  })
  for(const btn of root.querySelectorAll('[data-fill]')){
    btn.onclick=()=>{
      const i=Number(picker.value),outlet=outlets[i]
      const amount=outlet.limit*Number(btn.dataset.fill)/100
      if(state.bins[i]>=amount){notify('Change this container before trying a lower level.');return}
      state.bins[i]=amount
      bins[i].row.scrollIntoView({block:"nearest"})
      if(blocked(state))state.run=state.stepping=state.draining=false
      event('Practice · '+outlet.name+' '+btn.dataset.fill+'%')
      refresh()
    }
  }
  let prev='',lastPlan
  function update(empty){
    if(state.plan!==lastPlan){
      lastPlan=state.plan
      picker.value=String(outlets.findIndex((_,i)=>present(i,state.plan)))
      bins.forEach(({row},i)=>row.hidden=picker.options[i].hidden=!present(i,state.plan))
    }
    const colors=signals(state)
    if(empty)colors[0]=1
    const highest=Math.max(...colors)
    const key=[...colors,...state.bins,...state.recovered,...state.pending,state.plan,state.exchange].join('/')
    if(key!==prev){
      prev=key
      for(const el of root.querySelectorAll('select,[data-fill]'))el.disabled=state.exchange>=0
      Array.from(lamps.children).forEach((el,i)=>el.classList.toggle('lit',highest===i))
      root.querySelector('.recovery-total b').textContent=kg(sum(state.recovered))
      bins.forEach(({row,value,bar,button,inline},i)=>{
        const current=state.bins[i],{limit,name}=outlets[i]
        const severity=level(current,limit)
        if(severity&&row.dataset.level!==String(severity))event(lights[severity]+' · '+name)
        row.dataset.level=severity
        row.title=lights[severity]+' · Total recovered '+kg(state.recovered[i])
        const pending=state.pending[i]
        value.textContent=current.toFixed(2)+' / '+limit+' kg'+(pending?' · '+kg(pending)+' waiting':'')
        bar.value=current
        inline.dataset.level=severity
        inline.querySelector('strong').textContent=current.toFixed(2)+' / '+limit+' kg'
        inline.querySelector('progress').value=current
        button.disabled=!current||state.exchange>=0
        button.textContent=state.exchange===i?'Changing…':'Change'
      })
    }
    return colors
  }
  return {update}
}
