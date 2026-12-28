import {$,icon} from './ui.js'
import {models,modelFor,modelName} from './models.js'
import {available,stops} from './process.js'
import {market,region,marketReady} from './preferences.js'
import {caseInputs} from './business.js'
import {businessCaseMarketForCountry,initialBusinessCaseRegion} from './calculator/market.ts'
import {businessCaseDefaultShiftsPerLine,businessCaseOpexValue,defaultPanelsForRegion,shiftsPerLineParameter} from './calculator/defaults.ts'
import {formatCurrency} from './calculator/region-format.ts'
import {findVolume,monthly,maxVolume,quickVolume} from './quick-math.js'

const report='https://www.pvcirconomy.com/business-case/'
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:3})
const whole=new Intl.NumberFormat('en-US',{maximumFractionDigits:0})
function slider(key,min){
  const attributes=key==='fee'?'type="number" inputmode="decimal" min="0" step="any"':'type="text" inputmode="numeric" autocomplete="off"'
  return `<div class="qe-input" id="qe-${key}-row" ${key==='goal'?'hidden':''}>
    <label><span id="qe-${key}-label"></span><input id="qe-${key}" ${attributes} required></label>
    <input id="qe-${key}-slider" type="range" aria-labelledby="qe-${key}-label" min="${min}">
    ${key==='volume'?'<p>Maximum per machine · '+whole.format(maxVolume)+' panels/month</p>':''}
    ${key==='goal'?'<p id="qe-goal-limit" aria-live="polite"></p>':''}
  </div>`
}
function writeField(key,value){
  const input=$('qe-'+key)
  input.setCustomValidity('')
  input.value=Number.isFinite(value)?(key==='fee'?value:whole.format(value)):''
}
function readWhole(input,key,typing){
  const text=input.value.trim().normalize('NFKC').replaceAll(',','')
  const value=/^\d+(?:\.\d+)?$/.test(text)?Math.round(Number(text)):NaN
  const maximum=key==='volume'?maxVolume:Number($('qe-goal-slider').max)
  if(value>maximum){
    writeField(key,maximum)
    return maximum
  }
  if(!Number.isSafeInteger(value)||value<1){
    input.setCustomValidity(key==='volume'?'Enter 1 to '+whole.format(maxVolume)+' panels.':'Enter a positive whole amount.')
    return NaN
  }
  // Finish a typed fraction before rounding, so a second fractional digit
  // cannot accidentally become a new digit in the integer.
  if(typing&&text.includes('.')){
    input.setCustomValidity('')
    return value
  }
  // Count digits to the right so adding a comma never moves the caret past a digit.
  const tail=input.value.slice(input.selectionStart).split('.')[0].replace(/\D/g,'').length
  writeField(key,value)
  let pos=input.value.length
  for(let left=tail;pos>0&&left>0;)if(input.value[--pos]!==',')left--
  input.setSelectionRange(pos,pos)
  return value
}
async function request(action,values,signal){
  const response=await fetch('/api/ces',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,values}),signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])})
  if(!response.ok)throw Error('Business Case unavailable')
  return response.json()
}

export function quickEstimate(state){
  const root=$('quick-estimate')
  root.innerHTML=`<div class="qe-content">
    <div class="qe-top"><div><h2 id="qe-title" tabindex="-1">Explore Your Potential</h2>
      <div class="qe-location"><label for="qe-region">Reference region</label>
        <select id="qe-region" aria-label="Business Case region"></select></div></div>
      <button id="qe-close" aria-label="Close quick estimate">${icon('close',19)}</button></div>
    <div><label class="qe-model">Model<select id="qe-model">${models.map((model,i)=>`<option value="${i}">${modelName(model)}</option>`).join('')}</select></label></div>
    <div class="qe-tabs" role="group" aria-label="Estimate by">
      <button id="qe-by-volume" aria-pressed="true">By Volume</button><button id="qe-by-goal" aria-pressed="false">By Goal</button>
    </div>
    ${slider('volume',1)}${slider('goal',1)}${slider('fee',0)}
    <div class="qe-result" role="status" aria-live="polite" aria-atomic="true">
      <p id="qe-error" hidden></p><p id="qe-pending">Loading Business Case…</p>
      <div id="qe-output" hidden>
        <strong id="qe-value"></strong><span id="qe-caption"></span>
        <div><span id="qe-detail"></span><b id="qe-secondary"></b></div>
        <div>Panels per day<b id="qe-daily"></b></div>
        <p id="qe-lines" hidden></p>
      </div>
    </div>
    <details><summary>Assumptions &amp; EBITDA</summary>
      <p id="qe-context"></p><p id="qe-basis"></p>
      <p>Monthly EBITDA is annual EBITDA divided by 12. Targets use whole panels and account for additional shifts and lines. Daily counts round up.</p>
      <button id="qe-reset">${icon('reset',14)} Reset this estimate</button>
    </details>
  </div>
  <div class="qe-cta"><a class="button primary" id="qe-report" href="${report}" target="_blank" rel="noopener noreferrer">View Full Business Case ${icon('arrow',17)}</a></div>`

  const selector=$('qe-model'),regions=$('qe-region')
  const controls=root.querySelectorAll('input,select,.qe-tabs button')
  const drafts=new Map()
  let data,reg,draft,current,lastMarket,previousInputs,controller,timer,ceiling
  function stop(){
    clearTimeout(timer)
    controller?.abort()
  }
  function link(result){
    const url=new URL(report)
    const country=reg?businessCaseMarketForCountry(reg.countryCode):market
    if(country)url.searchParams.set('market',country)
    if(reg||region)url.searchParams.set('region',reg?.code??region)
    if(result){
      url.searchParams.set('panelsPerMonth',result.panels)
      url.searchParams.set('fee',draft.fee)
      url.searchParams.set('compare',draft.compare)
    }
    $('qe-report').href=url.href
  }
  function pending(message,error=false){
    const output=$('qe-output')
    if(!output.hidden)output.parentElement.style.minHeight=output.parentElement.offsetHeight+'px'
    output.hidden=true
    $('qe-basis').textContent=''
    $('qe-error').hidden=!error
    $('qe-pending').hidden=error
    $(error?'qe-error':'qe-pending').textContent=message
    link()
  }
  function failure(signal){
    if(!signal.aborted&&$('qe-goal').disabled)$('qe-goal-limit').textContent=''
    if(!signal.aborted)pending('Business Case unavailable. Reset this estimate to retry or open the full calculator.',true)
  }
  function sync(key){
    const range=$('qe-'+key+'-slider')
    const value=draft[key]
    if(!Number.isFinite(value))return
    if(key==='fee'&&value>Number(range.max))range.max=value
    range.value=value
    range.style.setProperty('--fill',range.max===range.min?'100%':(range.valueAsNumber-range.min)/(range.max-range.min)*100+'%')
  }
  function setGoalLimit(result){
    const input=$('qe-goal'),range=$('qe-goal-slider'),note=$('qe-goal-limit')
    const maximum=result?Math.round(result.ebitda):0
    input.disabled=range.disabled=maximum<1
    range.max=Math.max(1,maximum)
    note.textContent=result
      ?'EBITDA at '+whole.format(maxVolume)+' panels · '+formatCurrency(result.ebitda,reg,{maximumFractionDigits:0})
      :'Checking EBITDA at '+whole.format(maxVolume)+' panels…'
    if(maximum<1){
      writeField('goal',null)
      return false
    }
    if(!Number.isFinite(draft.goal))draft.goal=maximum
    draft.goal=Math.min(draft.goal,maximum)
    if(input.value!==whole.format(draft.goal))writeField('goal',draft.goal)
    sync('goal')
    return true
  }
  function display(result){
    const goal=draft.mode==='goal'
    const money=v=>formatCurrency(v,reg,{maximumFractionDigits:0})
    const value=$('qe-value')
    value.textContent=goal?number.format(result.panels):money(result.ebitda)
    value.style.setProperty('--digits',Math.max(7,value.textContent.length))
    $('qe-caption').textContent=goal?'Panels needed per month':'Estimated monthly EBITDA'
    $('qe-detail').textContent=goal?'Monthly input weight':'Monthly material revenue'
    $('qe-secondary').textContent=goal?number.format(result.tonnes)+' t':money(result.materialRevenue)
    $('qe-daily').textContent=number.format(result.daily)
    $('qe-lines').hidden=result.pv.equipmentLines<=1
    $('qe-lines').textContent=`Business Case includes ${result.pv.equipmentLines} lines at this region’s standard operating hours.`
    $('qe-basis').textContent=`${data.source} · ${number.format(result.days)} days/month · ${result.pv.requiredShifts} shift${result.pv.requiredShifts===1?'':'s'} · ${result.pv.equipmentLines} line${result.pv.equipmentLines===1?'':'s'}. Annual EBITDA at ${number.format(result.panels)} panels/month is ${money(result.pv.annualEbitda)}.`
    $('qe-output').parentElement.style.minHeight=''
    $('qe-output').hidden=false
    $('qe-pending').hidden=true
    link(result)
  }
  async function run(signal){
    const {fee,compare,volume,mode}=draft
    const regionCode=reg.code
    async function calculate(panels){
      if(panels===maxVolume&&ceiling?.fee===fee)return ceiling.result
      if(!Number.isInteger(panels)||panels<1||panels>maxVolume)throw Error('Invalid quick estimate volume')
      const {result}=await request('calculate',{regionCode,panelsPerMonth:panels,processingFee:fee,
        solutionCodes:['PVCIRCULATOR',compare]},signal)
      signal.throwIfAborted()
      const quote=monthly(result)
      if(panels===maxVolume)ceiling={fee,result:quote}
      return quote
    }
    try{
      const base=await calculate(mode==='volume'?volume:maxVolume)
      if(signal.aborted)return
      if(mode==='volume'){
        draft.goal=Math.max(1,volume===maxVolume?Math.round(base.ebitda):Math.floor(base.ebitda))
        $('qe-by-goal').disabled=false
        return display(base)
      }
      if(!setGoalLimit(base))return pending('No positive whole EBITDA target at '+whole.format(maxVolume)+' panels. Increase the processing fee or choose another region.',true)
      // The top tick shows rounded currency. Verify it against the exact quote.
      const goal=draft.goal===Math.round(base.ebitda)?base.ebitda:draft.goal
      const limit=businessCaseOpexValue(data.opex,shiftsPerLineParameter,reg.countryCode)??businessCaseDefaultShiftsPerLine
      const result=await findVolume(base,goal,limit,calculate)
      if(signal.aborted)return
      if(!result)return pending('No volume up to '+number.format(maxVolume)+' panels/month meets this goal. Review the fee or target.',true)
      draft.volume=result.panels
      writeField('volume',result.panels)
      sync('volume')
      display(result)
    }catch{failure(signal)}
  }
  function update(delay=0){
    stop()
    if(draft.mode==='goal'&&ceiling?.fee!==draft.fee)setGoalLimit(null)
    for(const key of [draft.mode,'fee']){
      const input=$('qe-'+key)
      if(!input.validity.valid)return pending(input.validationMessage,true)
    }
    pending('Calculating with Business Case…')
    controller=new AbortController()
    timer=setTimeout(run,delay,controller.signal)
  }
  function chooseMode(mode){
    draft.mode=mode
    for(const key of ['volume','goal']){
      $('qe-'+key+'-row').hidden=key!==mode
      $('qe-by-'+key).setAttribute('aria-pressed',String(key===mode))
    }
    if(mode==='goal')setGoalLimit(ceiling?.fee===draft.fee?ceiling.result:null)
    update()
  }
  function load(reset=false){
    ceiling=null
    reg=data.regions.find(r=>r.code===regions.value)
    for(const el of controls)el.disabled=false
    $('qe-fee-row').hidden=false
    const model=models[selector.value]
    const count=stops.filter((_,i)=>available(i,model.plan)).length
    $('qe-context').textContent=modelName(model)+' · '+count+' stations. All models use the PV Circulator Standard financial reference.'
    const id=reg.code+'-'+selector.value
    const preset=!reset&&previousInputs?.region===reg.code?previousInputs:null
    if(reset||!drafts.has(id))drafts.set(id,{mode:'volume',volume:quickVolume(preset?.volume??defaultPanelsForRegion(data,reg)),
      fee:preset?.fee??reg.defaultFee,compare:preset?.compare??'CONVENTIONAL'})
    draft=drafts.get(id)
    const fields={
      volume:['Panels per month',maxVolume,1],
      goal:['Monthly EBITDA goal ('+reg.currency+')',1,1],
      fee:['Processing fee ('+reg.feeUnit+')',Math.max(1,reg.defaultFee*5),reg.currency==='JPY'?1:.01]
    }
    for(const [key,[label,max,step]] of Object.entries(fields)){
      $('qe-'+key+'-label').textContent=label
      writeField(key,draft[key])
      Object.assign($('qe-'+key+'-slider'),{max,step})
      sync(key)
    }
    $('qe-by-goal').disabled=draft.mode==='volume'&&!draft.goal
    chooseMode(draft.mode)
  }
  for(const key of ['volume','goal','fee']){
    const input=$('qe-'+key),range=$('qe-'+key+'-slider')
    if(key!=='fee')input.onbeforeinput=e=>{
      const pos=input.selectionStart
      if(pos!==input.selectionEnd)return
      if(e.inputType==='deleteContentBackward'&&input.value[pos-1]===',')input.setSelectionRange(pos-1,pos-1)
      if(e.inputType==='deleteContentForward'&&input.value[pos]===',')input.setSelectionRange(pos+1,pos+1)
    }
    if(key!=='fee')input.onblur=()=>{
      if(input.value.includes('.')&&Number.isFinite(draft[key]))writeField(key,draft[key])
    }
    input.oninput=e=>{
      draft[key]=key==='fee'?input.valueAsNumber:readWhole(input,key,e?.inputType==='insertText'&&e.data?.length===1)
      sync(key)
      update(350)
    }
    range.oninput=()=>{input.value=range.value;input.oninput()}
  }
  $('qe-by-goal').onclick=()=>chooseMode('goal')
  $('qe-by-volume').onclick=()=>chooseMode('volume')
  $('qe-reset').onclick=()=>data&&reg?load(true):open()
  selector.onchange=regions.onchange=()=>load()
  async function open(){
    stop()
    controller=new AbortController()
    const {signal}=controller
    $('qe-title').focus({preventScroll:true})
    root.scrollTop=0
    root.querySelector('.qe-content').scrollTop=0
    for(const el of controls)el.disabled=true
    const prior=reg?.code
    reg=null
    regions.replaceChildren(new Option('Loading regions…',''))
    for(const row of root.querySelectorAll('.qe-input'))row.hidden=true
    $('qe-context').textContent=''
    pending('Loading Business Case…')
    try{
      await marketReady()
      if(signal.aborted)return
      link()
      const master=await request('parameters',undefined,signal)
      if(signal.aborted)return
      data=master
      const list=data.regions.filter(r=>r.active!==false&&businessCaseMarketForCountry(r.countryCode))
      const changed=lastMarket!==market||previousInputs!==caseInputs()
      lastMarket=market
      previousInputs=caseInputs()
      if(changed)drafts.clear()
      // Use the calculator's US reference for unlisted markets without
      // changing the visitor's showroom market or measurement units.
      const selected=list.find(r=>r.code===(changed?previousInputs?.region:prior))
        ??initialBusinessCaseRegion(list,market||'US',region)
        ??initialBusinessCaseRegion(list,'US')
        ??list[0]
      if(!selected)throw Error('No active Business Case regions')
      regions.replaceChildren(...list.map(r=>new Option((r.region===r.country?r.country:r.region+', '+r.countryCode)+' · '+r.currency,r.code)))
      regions.value=selected.code
      if(current!==modelFor(state)){
        current=modelFor(state)
        selector.value=String(models.indexOf(current))
      }
      load()
    }catch{
      if(!signal.aborted)regions.replaceChildren(new Option('Regions unavailable',''))
      failure(signal)
    }
  }
  return {open,close:stop,marketChanged(){if(!root.hidden)open()}}
}
