import {models,modelName,economicProcess} from './models.js'
import {available,stops} from './process.js'
import {$,dialog,icon} from './ui.js'

// Customer-facing batch ranges are independent of the simulated pallet size.
const loads={'2.2':'15–20','3.0':'30–35'}
const batch=m=>loads[m.version]
export const stationCount=m=>stops.filter(s=>available(s.at,m.plan)).length
export const previewPath=m=>'/line-'+m.version.replace('.','')+'-'+m.label.toLowerCase()+'.png'

export function modelSummary(m){
  const legacy=m.version==='2.2'
  const description=legacy
    ?'A single lift feeds the line. It measures each panel, removes the junction box and frame, then mills the backsheet and cell layer separately.'
    :m.plan==='Premium'
      ?'Dual lifts reduce pallet changes. The line scans for the junction box, removes it and the frame, then uses layer thickness to guide two milling passes.'
      :m.plan==='Basic'
        ?'Remove junction boxes before loading. The line weighs each panel, checks its length and removes the frame. Two mills use cutting resistance to separate the backsheet from the cell layer.'
        :[economicProcess.preparation,economicProcess.intact,economicProcess.broken].join(' ')
  return '<strong>'+(legacy?'2.x':'3.x')+' · '+batch(m)+' panels per load</strong>'+description
}

const rows=[
  ['Stations',stationCount],
  ['Panels per load',batch],
  ['Panel feeding',m=>m.version==='2.2'?'Single lift, pusher':'Dual lifts, vacuum pickup'],
  ['Junction box',m=>m.plan==='Premium'?'Removed in line':'Remove before loading'],
  ['Panel checks',m=>m.plan==='Premium'?'Dimensions and layer thickness':'Weight and length'],
  ['Milling depth',m=>m.plan==='Premium'?'Measured thickness':'Cutting resistance'],
  ['Milling stages',m=>available(5,m.plan)?'Two':'One'],
  ['Backsheet and EVA',m=>m.plan==='Economic'?'Collected together':'Collected separately'],
  ['Broken panels',m=>m.plan==='Economic'?'Backsheet removal before shredding':'Not supported']
]

function comparisonTable(columns,selected,compact){
  const heading=(m,i)=>compact
    ?`<select aria-label="Model ${i+1}">${models.map((item,index)=>
        `<option value="${index}"${item===m?' selected':''}>${modelName(item)}</option>`).join('')}</select>`
    :modelName(m)
  const highlight=m=>m===selected?' class="chosen"':''
  return `<table aria-label="Base model comparison">
    <thead><tr><th scope="col">Base models</th>${columns.map((m,i)=>
      `<th scope="col"${highlight(m)}>${heading(m,i)}
        <img alt="" src="${previewPath(m)}">
        <button data-choose="${models.indexOf(m)}" aria-label="Choose ${modelName(m)}">${m===selected?icon('check',15)+' Selected':'Choose'}</button></th>`).join('')}</tr></thead>
    <tbody>${rows.map(([title,value])=>`<tr><th scope="row">${title}</th>${columns.map(m=>
      `<td${highlight(m)}>${value(m)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`
}

// Keep the original form, draft choice, PLUS and scroll position while inspecting a model.
function openPanel(id,title,trigger,content,onChoose){
  const heading=$('dialogtitle'),original=heading.textContent
  const config=$('configurator'),scroll=dialog.scrollTop
  const panel=document.createElement('section')
  panel.id=id
  panel.className='config-panel'
  panel.innerHTML=`<button id="compare-back">${icon('left',16)} Back to Configure</button>${content}`
  config.hidden=true
  config.after(panel)
  heading.textContent=title
  const events=new AbortController()
  function back(model){
    events.abort()
    panel.remove()
    config.hidden=false
    heading.textContent=original
    if(model)onChoose(model)
    dialog.scrollTop=model?0:scroll
    const focus=model?config.querySelector('#options [aria-pressed=true]'):$(trigger)
    focus.focus({preventScroll:true})
  }
  const {signal}=events
  dialog.addEventListener('cancel',e=>{e.preventDefault();back()},{signal})
  dialog.addEventListener('close',()=>events.abort(),{signal})
  $('compare-back').onclick=()=>back()
  dialog.scrollTop=0
  $('compare-back').focus({preventScroll:true})
  return {back,signal}
}

export function compareModels(selected,update){
  const {back,signal}=openPanel('model-comparison','Compare models','compare-models',`
    <div id="comparison-grid"></div>
    <h3>What changes from 2.x to 3.x?</h3>
    <div class="generation-notes">
      <div><strong>Fewer pallet changes</strong><p>Dual lifts and vacuum pickup increase the load from ${loads['2.2']} to ${loads['3.0']} panels. Larger loads reduce time lost to reloading.</p></div>
      <div><strong>Frame weighing on the line</strong><p>The 3.x line weighs each panel before and after frame removal. This saves a separate weighing step when changing collection carts.</p></div>
    </div>
    <p class="panel-range"><strong>3.0 frame removal</strong> Clamps hold the frame as the short rails come off first. The recommended maximum panel length is 2,250 mm. Confirm fit at 1,134 mm wide.</p>
    <p class="future-range"><strong>Future 3.x</strong> A later release targets panels up to 2,500 mm long. A width of 1,350 mm is under review. Neither limit applies to the current 3.0 line.</p>`,update)
  const compact=matchMedia('(max-width: 819px)')
  const pair=[selected,selected===models[0]?models[1]:models[0]]
  const grid=$('comparison-grid')
  function render(){
    grid.innerHTML=comparisonTable(compact.matches?pair:models,selected,compact.matches)
    grid.querySelectorAll('select').forEach((field,i)=>field.onchange=()=>{
      const next=models[field.value]
      if(next===pair[1-i])pair[1-i]=pair[i]
      pair[i]=next
      render()
      grid.querySelectorAll('select')[i].focus({preventScroll:true})
    })
    for(const button of grid.querySelectorAll('[data-choose]')){
      button.onclick=()=>back(models[button.dataset.choose])
    }
  }
  compact.addEventListener('change',render,{signal})
  render()
}

// A concept illustration only. Mobile has no production, costing or PDF key.
function containerView(width,main){
  const right=width+17,edge=main?'#657787':'#b69a0e'
  return `<svg viewBox="0 0 406 96" aria-hidden="true">
    <ellipse cx="${width/2+12}" cy="84" rx="${width/2+10}" ry="5" fill="#233340" opacity=".1"/>
    <path d="M4 17L19 7H${right}L${width+4} 17Z" fill="${main?'#f0f4f7':'#ffeb86'}" stroke="${edge}"/>
    <path d="M${width+4} 17L${right} 7V74L${width+4} 84Z" fill="${main?'#acbcc6':'#dcb519'}" stroke="${edge}"/>
    <rect x="4" y="17" width="${width}" height="67" fill="${main?'#e4ebef':'#ffda18'}" stroke="${edge}"/>
    ${Array.from({length:width/12-1},(_,i)=>`<path d="M${13+i*12} 21v59h5V21" fill="${edge}" opacity=".19"/><path d="M${18+i*12} 21v59" stroke="#fff" opacity=".7"/>`).join('')}
    <path d="M4 20H${width+4}M4 81H${width+4}M${width+10} 15v63" stroke="${edge}" stroke-width="1.6"/>
    ${main?`<rect x="28" y="32" width="152" height="35" rx="2" fill="white"/>
      <image href="/wordmark.svg" x="39" y="42" width="130" height="15"/>`:''}
    <rect x="${width-65}" y="33" width="52" height="35" fill="#202d36" rx="3"/>
    <text x="${width-39}" y="57" text-anchor="middle" fill="#fff" font-weight="800" font-size="20">${main?'40':'20'}′</text>
  </svg>`
}
export function mobileConcept(){
  openPanel('mobile-overview','PV Circulator 2.0 Mobile','mobile-concept',`
    <div class="concept-intro"><span>Coming soon</span><h3>Solar panel recycling on site</h3>
    <p>PV Circulator 2.0 Mobile brings the recycling line to the solar farm. Two containers house the equipment. Loading and unloading lifts sit outside the main container.</p></div>
    <div class="concept-unit">${containerView(384,true)}
      <h3>40 ft processing container</h3>
      <p>Remove junction boxes before loading. The line measures each panel, removes the frame and mills the backsheet and cell layer in two stages. A new brush removes residual adhesive from the glass.</p>
    </div>
    <div class="concept-unit">${containerView(192,false)}
      <h3>20 ft support container</h3>
      <p>A separate dust collection system serves both milling stages.</p>
    </div>
    <p class="note">Concept illustration. The site layout, utility requirements and throughput are still under review.</p>`)
}
