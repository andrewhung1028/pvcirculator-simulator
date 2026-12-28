import {$,show,icon} from './ui.js'
import {track} from './marketing.js'
import {modelName} from './models.js'
import {yieldKg,outlets} from './recovery.js'

export function estimate(state){
  track('roi',state)
  // Snapshot the recipe and cumulative real simulation output, never the practice bins.
  const {plan,mass,count,recipeSize}=state
  const collected=state.recovered.reduce((sum,kg)=>sum+kg,0)
  const perPanel=outlets.reduce((sum,_,i)=>sum+yieldKg(i,plan,mass),0)
  show('Estimate ROI',`<form class="stack" id="roi-form">
    <p><strong>PV Circulator ${modelName(state)}</strong> · Simulation</p>
    <div class="roi-output">
      <div class="spec"><span>Recovered since reset</span><b>${collected.toFixed(2)} kg</b></div>
      <div class="spec"><span>Current recipe</span><b>${mass.toFixed(2)} kg / panel</b></div>
      <div class="spec"><span>Estimated recovery</span><b>${perPanel.toFixed(2)} kg / panel</b></div>
    </div>
    <label>Panels per month<input id="roi-volume" type="number" inputmode="numeric" required min="1" max="9999999" step="1" value="${count||recipeSize}"></label>
    <p class="note">Starting value: ${count?count+' completed panels':recipeSize+' panels in one batch'}. Enter your expected monthly volume. Playback speed and practice loads are excluded.</p>
    <div class="spec"><span>Estimated monthly recovery</span><b id="roi-weight" aria-live="polite"></b></div>
    <p class="note">Only monthly panel volume goes to the US calculator. Its cost assumptions are a Standard (Basic) reference. Your configuration and simulated weights stay here.</p>
    <button class="primary">Open Business Case ${icon('arrow',16)}</button>
  </form>`)
  const volume=$('roi-volume')
  volume.oninput=()=>$('roi-weight').textContent=volume.validity.valid?
    (volume.valueAsNumber*perPanel/1000).toLocaleString('en-US',{maximumFractionDigits:3})+' t':'—'
  volume.oninput()
  $('roi-form').onsubmit=e=>{
    e.preventDefault()
    calculator(state,volume.valueAsNumber)
  }
}

export function calculator(state,volume){
  track('calculator',state)
  const query=volume?'?panelsPerMonth='+volume:''
  show('Business Case Calculator',`<iframe id="calculator" title="Business Case Calculator" src="/business-case.html${query}"></iframe>`)
}
