import {market,markets,chooseMarket,marketReady,region} from './preferences.js'
import {runTime} from './timing.js'
import {hourlyRate,recoveredKg,serviceImpact} from './indicators.js'
import {$,show,icon,esc} from './ui.js'
import {track} from './marketing.js'
import {modelName} from './models.js'
import {calculatorLocale} from './locale.js'
import {yieldKg,outlets} from './recovery.js'

export async function estimate(state){
  await marketReady()
  track('roi',state)
  // Snapshot the recipe and cumulative real simulation output, never the practice bins.
  const {plan,mass,count,recipeSize}=state
  const collected=recoveredKg(state)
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
    <p class="note">Market · ${markets[market]??'International'}. The calculator uses monthly panel volume and Standard (Basic) cost assumptions. Your configuration and simulated weights stay here.</p>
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

// Keep scenarios in this page only, separate from telemetry and shared tours.
let scenario=null
export function caseInputs(){return scenario?.inputs}
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:0})
function set(id,value){
  const node=$(id)
  if(node.textContent!==value)node.textContent=value
}
export function updateProduction(state){
  if($('hmi').hidden)return
  const rate=hourlyRate(state)
  set('hourly-rate',rate===null?'—':rate.toFixed(1))
  const impact=serviceImpact(state)
  set('service-time',runTime(state.serviceTicks/100))
  set('no-stop-rate',impact.rate===null?'—':impact.rate.toFixed(1)+' panels/h')
  set('rate-detail',state.serviceTicks?impact.percent.toFixed(1)+'% changeover downtime':'Batch average')
  set('total-kg',recoveredKg(state).toFixed(2))
}
export function setScenario(result){
  scenario=result
  set('ebitda',result?number.format(result.ebitda):'—')
  set('currency',result?.currency??'')
  set('case-scope',result?result.inputs.volume.toLocaleString('en-US')+' panels/month':'Awaiting calculation')
  set('payback-value',result?(result.years===null?'Unavailable':result.years<.05?'<0.1':result.years.toFixed(1)):'—')
  set('payback-unit',result&&result.years===null?'':'years')
  set('case-region',(result?result.inputs.region+' · ':'')+'Standard reference')
}
export async function calculator(state,volume){
  await marketReady()
  track('calculator',state)
  const inputs={market,region,...scenario?.inputs,rate:hourlyRate(state)}
  if(volume)inputs.volume=volume
  show('Business Case Calculator',`<iframe id="calculator" title="Business Case Calculator" data-inputs="${esc(JSON.stringify(inputs))}" src="/business-case.html?locale=${calculatorLocale()}"></iframe>`)
  const frame=$('calculator')
  // Discard messages from a closed or replaced calculator, including late responses.
  function receive(e){
    if(e.origin!==location.origin||!frame.isConnected||e.source!==frame.contentWindow)return
    if(e.data?.type==='case-invalidated')setScenario(null)
    if(e.data?.type==='case-calculated'&&e.data.summary){
      if(e.data.market && e.data.market!==market)chooseMarket(e.data.market)
      setScenario(e.data.summary)
      track('calculated',state)
    }
  }
  window.addEventListener('message',receive)
  $('calculator').closest('dialog').addEventListener('close',()=>window.removeEventListener('message',receive),{once:true})
}
