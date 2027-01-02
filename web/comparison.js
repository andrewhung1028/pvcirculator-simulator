import {mobilePoster} from './mobile/player.js'
import {models,modelName,economicProcess} from './models.js'
import {mobileStationCount} from './mobile/mobile.js'
import {equipmentSize,powerKW,footprintValues} from './layout.js'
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

// The preview can be compared without becoming a fixed line for pricing or PLUS.
export const mobilePreview={mobile:true,name:'2.0 Mobile',panelRange:{length:[1604,2218],width:[965,1079]},ratedPanelsPerHour:60,image:mobilePoster}
const choices=[models[0],mobilePreview,...models.slice(1)]
const nameOf=m=>m===mobilePreview?m.name:modelName(m)

// Third column holds only the Mobile process details shown in the tour.
// Missing entries must stay empty, never fall back to a fixed line's specs.
const rows=[
  ['Stations',stationCount,mobileStationCount],
  ['Panels per load',batch],
  ['Container layout',()=>'Fixed line, no containers','40 ft processing + 20 ft support'],
  ['Adhesive removal unit',m=>m.version==='2.2'?'':m.plan==='Economic'?'Rear platform brush for intact panels':'Rear platform brush',
    'Station 06 · Brush and air knife'],
  ['Panel feeding',m=>m.version==='2.2'?'Single lift, pusher':'Dual lifts, vacuum pickup','External lift, pusher'],
  ['Junction box',m=>m.plan==='Premium'?'Removed in line':'Remove before loading','Remove before loading'],
  ['Panel checks',m=>m.plan==='Premium'?'Dimensions and layer thickness':'Weight and length'],
  ['Milling depth',m=>m.plan==='Premium'?'Measured thickness':'Cutting resistance'],
  ['Milling stages',m=>available(5,m.plan)?'Two':'One','Two'],
  ['Backsheet and EVA',m=>m.plan==='Economic'?'Collected together':'Collected separately','Collected separately'],
  ['Broken panels',m=>m.plan==='Economic'?'Backsheet removal before shredding':'Not supported']
]

function valueFor(m,[,read,mobileValue='']){
  return m===mobilePreview?mobileValue:read(m)
}

export function processSpecs(m){
  return rows.map(row=>[row[0],valueFor(m,row)]).filter(([,v])=>v!=='')
}

export const fitNote='These ranges are estimates for framed panels. Confirm fit with a sample panel before ordering.'
export function panelSpecs(model){
  const range=axis=>model.panelRange?.[axis]?.map(n=>n.toLocaleString('en-US')).join('–')??''
  return [['Panel length',range('length')],['Panel width',range('width')]]
}

// Keep specification rows visible even when neither selected model has a published value.
function siteRows(columns,unit,highlight){
  const specs=columns.map(m=>Object.fromEntries([
    ...footprintValues(equipmentSize(m),unit),...powerKW(m),
    ['Rated capacity',m.ratedPanelsPerHour],...panelSpecs(m)
  ]))
  const labels=[
    ['Length × width'],['Footprint'],
    ['Installed power','kW'],['Average power','kW'],['Rated capacity','panels/hour'],
    ['Panel length','mm'],['Panel width','mm']
  ]
  return labels.map(([key,rowUnit])=>
    `<tr><th scope="row">${key}${rowUnit?` <span>(${rowUnit})</span>`:''}</th>${columns.map((m,i)=>{
      const value=specs[i][key]??''
      const deployed=m.mobile&&key==='Footprint'
      return `<td${highlight(m)}>${deployed?`<b>≈ ${value}</b> <span>deployed</span>`:value}</td>`
    }).join('')}</tr>`).join('')
}

function comparisonTable(columns,selected,compact,unit){
  const modern=columns.find(m=>m.version==='3.0')
  const heading=(m,i)=>compact
    ?`<select aria-label="Model ${i+1}">${choices.map((item,index)=>
        `<option value="${index}"${item===m?' selected':''}>${nameOf(item)}</option>`).join('')}</select>`
    :nameOf(m)
  const highlight=m=>m===selected?' class="chosen"':''
  function column(m,i){
    const mobile=m===mobilePreview
    const action=mobile?'Preview':'Choose'
    return `<th scope="col"${highlight(m)}>
      <div class="comparison-name">${heading(m,i)}${mobile?'<small>Coming soon</small>':''}</div>
      <div class="comparison-photo"><img alt="" src="${mobile?m.image:previewPath(m)}"></div>
      <button data-choose="${choices.indexOf(m)}" aria-label="${action} ${nameOf(m)}">${m===selected?icon('check',15)+' Selected':action}</button></th>`
  }
  return `<table aria-label="Base model comparison">
    <thead><tr><th scope="col">Base models</th>${columns.map(column).join('')}</tr></thead>
    <tbody class="site-requirements">${siteRows(columns,unit,highlight)}</tbody>
    <tbody>${rows.map(row=>`<tr><th scope="row">${row[0]}</th>${columns.map(m=>
      `<td${highlight(m)}>${valueFor(m,row)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
  ${columns.some(m=>m.version==='2.2')?'<p class="mobile-note"><strong>2.2 Premium</strong> Dimensions and power are reference values. Collection equipment may extend beyond the nominal width.</p>':''}
  ${modern?`<p class="mobile-note"><strong>3.0</strong> Rated capacity assumes standard 60-cell panels. For Standard and Economic, it excludes time spent removing junction boxes before loading.</p>
    <p class="mobile-note">Footprints include dust collectors, filters and bag stands. Allow extra space for service and access.</p>`:''}
  ${columns.includes(mobilePreview)?`<p class="mobile-note"><strong>2.0 Mobile · Planned layout</strong>
    The deployed footprint includes the open wings and the aisle between containers. Allow extra space for trucks and lifting.
    The 40 ft container houses the seven-station line, with a dedicated adhesive removal station between the second mill and glass outfeed.
    The 20 ft container houses the dust collectors for both mills and the air compressor.</p>`:''}
  <p class="mobile-note">Figures exclude PLUS. Blank cells indicate specifications awaiting confirmation.</p>`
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
    <label class="compare-units">Equipment units<select id="compare-unit" aria-label="Footprint units"><option>m</option><option>ft</option></select></label>
    <p class="mobile-note"><strong>Panel sizes</strong> ${fitNote}</p>
    <div id="comparison-grid"></div>
    <h3>What changes from 2.x to 3.x?</h3>
    <div class="generation-notes">
      <div><strong>Fewer pallet changes</strong><p>Compared with 2.2 Premium, 3.0 increases the load from ${loads['2.2']} to ${loads['3.0']} panels. Larger loads reduce time lost to reloading.</p></div>
      <div><strong>Frame weighing on the line</strong><p>The 3.x line weighs each panel before and after frame removal. This saves a separate weighing step when changing collection carts.</p></div>
    </div>
    <p class="panel-range"><strong>3.0 frame removal</strong> Clamps hold the frame as the short rails come off first. The recommended maximum panel length is 2,250 mm.</p>
    <p class="future-range"><strong>Future 3.x</strong> A later release targets panels up to 2,500 mm long. A width of 1,350 mm is under review. Neither limit applies to the current 3.0 line.</p>`,update)
  const compact=matchMedia('(max-width: 819px)')
  const pair=[selected,selected===models[0]?models[1]:models[0]]
  const grid=$('comparison-grid'),units=$('compare-unit')
  units.onchange=render
  function render(){
    grid.innerHTML=comparisonTable(compact.matches?pair:choices,selected,compact.matches,units.value)
    grid.querySelectorAll('select').forEach((field,i)=>field.onchange=()=>{
      const next=choices[field.value]
      if(next===pair[1-i])pair[1-i]=pair[i]
      pair[i]=next
      render()
      grid.querySelectorAll('select')[i].focus({preventScroll:true})
    })
    for(const button of grid.querySelectorAll('[data-choose]')){
      button.onclick=()=>back(choices[button.dataset.choose])
    }
  }
  compact.addEventListener('change',render,{signal})
  render()
}
