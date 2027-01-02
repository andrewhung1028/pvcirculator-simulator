import {models,modelFor,modelName} from './models.js'
import {available,projectX} from './process.js'

// Legacy 2.2 and the optional inline PLUS reference, in metres and kW.
// https://www.pvcirconomy.com/pv-circulator/?market=US#specification
const plans = {
  Premium:  {length: 20.1,   power: 103.66, avg: 46.07},
  PLUS:     {length: 5.147,  power: 35,     avg: 28}
}

// EP23 assembly STEP longitudinal station boundaries, in mm from the infeed edge.
// S02 is installed on every line. The rear platform is part of the outfeed.
const bays = [2080,2700,2760,3100,3165,3165,2990]
// The 2.2 collection assembly and the shared milling axis use the same datum.
// STEP service edge -846, conveyor centre -111.5 in the collection frame.
const rear = -846 - 111.5
const front = Math.max(2595, 2220 + 1025/2) // CX-505 and outer edge of the bag stand
export function equipmentSize(config = {}) {
  if(config.mobile)return {base:17.8,length:17.8,width:13.1,sections:[],area:17.8*13.1}
  const {version,plan,plus}=options(config)
  const modern=version==='3.0'
  const installed=bays.filter((_,i)=>available(i,plan))
  const base=modern ? installed.reduce((a,b)=>a+b,0)/1000 : plans.Premium.length
  const sections=modern ? installed.map(n=>n/1000) : Array(7).fill(base/7)
  const length=Number((base+(plus?plans.PLUS.length:0)).toFixed(3))
  const width=modern ? (front-rear)/1000 : 1.883
  return {base,length,width,sections,area:length*width}
}

// EP23-UL-DB Rev A §4 and EP23-UL-001. P1 excludes separate building circuits and PLUS.
const mainPanel = {
  Premium:  {kVA:169, fullLoadA:256.2},
  Basic:    {kVA:160, fullLoadA:243.3},
  Economic: {kVA:99,  fullLoadA:150.3}
}

// Only documented kW figures belong in the comparison. Panel ratings are separate.
export function powerKW(config) {
  const {version,plan,plus}=options(config)
  if(version!=='2.2')return []
  const kw=key=>(plans[plan][key]+(plus?plans.PLUS[key]:0)).toFixed(2)
  return [['Installed power',kw('power')],['Average power',kw('avg')]]
}

export function electricalSpec(config) {
  if(config?.mobile)return {metrics:[],notes:[]}
  const {version,plan,plus}=options(config)
  if(version==='2.2'){
    return {metrics:powerKW(config).map(([label,value])=>[label,value+' kW']),notes:[]}
  }
  const {kVA,fullLoadA}=mainPanel[plan]
  return {
    metrics:[['Connected load',kVA+' kVA'],['Full-load current',fullLoadA.toFixed(1)+' A']],
    notes:[
      'The main panel uses 380Y/220 V, 3-phase, 4-wire + ground, 60 Hz.',
      'The IPC cabinet and dry cold-air unit each use a separate 220 V, 15 A circuit.',
      'Design values under review. Installed and average power (kW) are pending confirmation.',
      ...(plus?['Electrical values exclude PLUS. The combined load is pending confirmation.']:[])
    ]
  }
}

const clearance = 1.5, foot = 0.3048

function options(config = {}) {
  if(config.mobile)return {mobile:true,version:'2.0',plan:'Mobile',plus:false}
  const {plan,version}=modelFor(config)
  return {plan,version,plus:Boolean(config.plus)}
}

// Each line keeps its own operating space. The aisle is extra space, separate
// from the operating areas. PLUS is drawn in-line for a length comparison.
export function measureLayout(config) {
  const {lines, aisle, length, roomWidth, mode = 'room'}=config
  if (mode !== 'room') throw new Error('Only factory layouts are supported.')
  if (![1, 2].includes(lines) ||
    ![length, roomWidth, aisle].every(n => Number.isFinite(n) && n > 0 && n <= 500)) {
    throw new RangeError('Use positive dimensions up to 500 m.')
  }
  const {base,length:machine,width,sections,area}=equipmentSize(config)
  const envelope = {length, width: roomWidth}
  const bay = width + 2 * clearance
  const required = {length: machine + 2 * clearance, width: lines * bay + aisle}
  const spare = {
    length: envelope.length - required.length,
    width: envelope.width - required.width
  }
  // The showroom infeed starts at X = -10. Positive Z faces the operator.
  // Keep the same rear-left anchor in both views, even for undersized rooms.
  const {version,plan}=options(config)
  const x=-10-clearance, z=(version==='3.0'?rear/1000:-width/2)-clearance
  const span={length:Math.max(envelope.length,required.length),width:Math.max(envelope.width,required.width)}
  // Loading fork, frame cart and glass pallet, using the same station cuts as the 3D line.
  const stops=[[-8.649,2.941],[-.757,1.49],[8.96,-.11]]
    .map(([px,pz])=>({x:projectX(px,plan)-x,z:pz-z}))
  const unit=config.unit==='ft'?'ft':'m'
  const labels=[length,roomWidth,aisle].map(n=>format(n,unit)+' '+unit)
  return {base, machine, width, sections, area, bay, required, envelope, spare, fits: Math.min(spare.length, spare.width) >= -1e-9,
    x,z,span,lines,aisle,stops,labels}
}

function format(metres, unit, digits = 3) {
  return Number((metres / (unit === 'ft' ? foot : 1)).toFixed(digits))
}

function formatArea(area,unit){
  return (unit==='ft'?area/foot**2:area).toFixed(1)+' '+unit+'²'
}

export function footprintValues({length,width,area},unit){
  return [
    ['Length × width',format(length,unit)+' × '+format(width,unit)+' '+unit],
    ['Footprint',formatArea(area,unit)]
  ]
}

function defaults(config) {
  const side = 100 * foot
  return {...options(config), unit: config.market === 'US' ? 'ft' : 'm', length: side, roomWidth: side, lines: 1, aisle: 3.5}
}

const siteModels=[...models,{version:'2.0',plan:'Mobile',label:'Mobile'}]

function siteRows({version,plan},valuesFor) {
  return siteModels.map(model=>{
    const current=model.version===version&&model.plan===plan
    const cells=valuesFor(model).map(value=>`<td>${value??''}</td>`).join('')
    return `<tr${current?' aria-current="true"':''}><th scope="row">${model.version} ${model.label}</th>${cells}</tr>`
  }).join('')
}

// Only confirmed site connections for one base line belong here. Panel loads,
// reference voltages and estimated power in Configure are different quantities.
function utilitiesTable(state) {
  const us=state.unit==='ft'
  const rows=siteRows(state,({siteUtilities:site={}})=>[
    site.voltageV,site.capacityKVA,us?site.pressurePsi:site.pressureBar,us?site.flowCfm:site.flowLpm
  ])
  return `<table class="fit-ratings" aria-label="Site requirements per base line">
    <colgroup><col class="fit-model"></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup>
    <thead>
      <tr><th scope="col" rowspan="2">Model</th><th scope="colgroup" colspan="2">Electrical power</th><th scope="colgroup" colspan="2">Compressed air</th></tr>
      <tr><th scope="col">Voltage<span>V</span></th><th scope="col">Capacity<span>kVA</span></th>
        <th scope="col">Pressure<span>${us?'psi':'bar'}</span></th><th scope="col">Flow<span>${us?'ft³/min':'L/min'}</span></th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="fit-ratings-note">Each row covers one base line. Blank cells indicate unconfirmed requirements.</p>`
}

function siteUtilities(state) {
  const {mobile,version,plus,lines}=state
  const model=mobile?'2.0 Mobile':modelName(state)
  const scope=lines===2?'Per line · 2 lines selected':'Per line'
  const water=mobile
    ? 'Confirm water supply and drainage for the final mobile package.'
    : 'Dry separation needs no process water. Check auxiliary equipment for cooling water and drainage needs.'
  const air=mobile
    ? 'The support container houses the compressor. Confirm whether the site must supply additional air.'
    : 'At the machine inlet, confirm the required pressure, normal and peak flow, and air quality.'
  const power=mobile
    ? 'Confirm voltage, phase, frequency and total load for both containers.'
    : version==='2.2'
      ? 'Confirm three-phase supply, frequency and service capacity for the installation.'
      : 'Confirm three-phase power with neutral and ground. The industrial PC cabinet and dry cold-air unit each need a separate circuit.'
  const checks=[]
  if(plus)checks.push('Confirm the additional utilities for PLUS and the combined load.')
  if(lines===2)checks.push('Confirm combined demand for both lines and any shared services.')
  return `${utilitiesTable(state)}
    <p class="fit-scope">${model} · ${scope}</p>
    <dl>
      <div><dt>Water</dt><dd>${water}</dd></div>
      <div><dt>Electrical power</dt><dd>${power}</dd></div>
      <div><dt>Compressed air</dt><dd>${air}</dd></div>
    </dl>
    ${checks.length?`<p class="fit-checks">${checks.join(' ')}</p>`:''}`
}

// Floor capacity requires model-specific support loads. Never infer it from
// weight divided by area, shipping weights or the displayed layout.
function floorFoundation(state) {
  const us=state.unit==='ft'
  const rows=siteRows(state,({foundation={}})=>[
    us?foundation.weightLb:foundation.weightKg,
    us?foundation.capacityLbFt2:foundation.capacityKgM2,
    us?foundation.flatnessIn:foundation.flatnessMm,
    foundation.fixingMethod
  ])
  return `<table class="fit-ratings" aria-label="Floor and foundation requirements per base line">
    <colgroup><col class="fit-model"><col span="4"></colgroup>
    <thead><tr>
      <th scope="col">Model</th>
      <th scope="col">Weight<span>${us?'lb':'kg'}</span></th>
      <th scope="col">Floor capacity<span>${us?'lb/ft²':'kg/m²'}</span></th>
      <th scope="col">Flatness<span>${us?'in':'mm'}</span></th>
      <th scope="col">Fixing method</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="fit-ratings-note">Blank cells indicate unconfirmed requirements. Check loads at each support point against the approved foundation drawing.</p>
  ${state.plus||state.lines===2?'<p class="fit-checks">Confirm the foundation requirements for the full configuration.</p>':''}`
}

// Use shipment-specific access data only. Machine footprints, operating
// clearances and pallet handling specifications do not describe delivery.
function installationAccess(state) {
  const {unit,plus,lines}=state
  const rows=siteRows(state,model=>{
    const access=model.installationAccess?.[unit]??{}
    return [access.minDoorWidth,access.minDoorHeight,access.unloadingSpace,access.lifting,access.forklift]
  })
  const checks=[]
  if(plus)checks.push('Check the access route for PLUS as well.')
  if(lines===2)checks.push('Confirm unloading space for both lines against the delivery schedule.')
  return `<table class="fit-ratings" aria-label="Installation access by base model">
    <colgroup><col class="fit-model"></colgroup><colgroup span="2"></colgroup><colgroup span="3"></colgroup>
    <thead>
      <tr>
        <th scope="col" rowspan="2">Model</th>
        <th scope="colgroup" colspan="2">Min. door opening</th>
        <th scope="col" rowspan="2">Unload area<span>L × W (${unit})</span></th>
        <th scope="col" rowspan="2">Lifting needs</th>
        <th scope="col" rowspan="2">Forklift specs</th>
      </tr>
      <tr><th scope="col">Width<span>${unit}</span></th><th scope="col">Height<span>${unit}</span></th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="fit-ratings-note">Blank cells indicate unconfirmed requirements. Check the clear door opening against the largest package. Confirm unloading space and handling needs with the supplier.</p>
  ${checks.length?`<p class="fit-checks">${checks.join(' ')}</p>`:''}`
}

function siteSection(key,title,subtitle,content) {
  return `<details class="fit-${key} fit-site">
    <summary>${title} <span>${subtitle}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <div data-${key}>${content}</div>
  </details>`
}

const styles = `
.fit-plan {color:#161c23;font-size:14px;line-height:1.45;font-variant-numeric:tabular-nums}
.fit-site {container-type:inline-size;margin:0 0 12px;border-bottom:1px solid var(--line)}
.fit-site summary {list-style:none;display:flex;align-items:center;gap:8px;min-height:44px;margin-top:-8px;padding:6px 2px;cursor:pointer;font-size:15px;font-weight:750}
.fit-site summary::-webkit-details-marker {display:none}
.fit-site summary span {margin-left:auto;font-size:12px;font-weight:600;color:var(--grey)}
.fit-site summary svg {flex:none}
.fit-site summary:focus-visible {outline-offset:-2px}
.fit-site[open] summary svg {transform:rotate(180deg)}
.fit-site summary:hover {background:var(--soft)}
.fit-ratings {width:100%;overflow-wrap:normal;border-collapse:collapse;margin-top:4px;font-size:clamp(11px,3.6cqw,13px);line-height:1.35}
.fit-ratings .fit-model {width:30%}
.fit-ratings :is(th,td) {text-align:center;padding:6px 1px;border:1px solid #dce2e7}
.fit-ratings th {font-weight:650}
.fit-ratings :is([scope=row],[rowspan]) {text-align:left;padding-left:6px}
.fit-ratings thead {background:var(--soft)}
.fit-utilities .fit-ratings thead tr:first-child th {font-weight:800}
.fit-utilities .fit-ratings thead tr:last-child th {white-space:nowrap;padding-inline:3px}
.fit-foundation .fit-ratings thead th {font-weight:700;padding:8px 3px}
.fit-foundation thead th:first-child {text-align:left;padding-left:6px}
.fit-access .fit-ratings {font-size:clamp(11px,3.35cqw,13px)}
.fit-access .fit-model {width:28%}
.fit-access .fit-ratings thead th {font-weight:650;padding:6px 2px}
.fit-access .fit-ratings [rowspan]:not(:first-child) {text-align:center}
.fit-access .fit-ratings thead tr:first-child th:first-child {padding-left:5px}
.fit-access .fit-ratings [scope=colgroup] {font-weight:750}
.fit-access .fit-ratings span {white-space:nowrap}
@container (max-width:300px) {
  .fit-access .fit-ratings th {letter-spacing:-.015em}
  .fit-access .fit-ratings thead th {padding-inline:1px}
  .fit-access .fit-ratings tbody th {padding-inline:3px}
}
@container (max-width:275px) {
  .fit-access .fit-ratings th {letter-spacing:-.02em}
  .fit-access .fit-ratings tbody th {padding-inline:1px}
  .fit-access .fit-ratings span {white-space:normal}
  .fit-foundation .fit-ratings thead th {padding-inline:1px;font-weight:650;letter-spacing:-.015em}
  .fit-foundation thead th:first-child {padding-left:2px}
  .fit-foundation .fit-ratings tbody th {padding-inline:2px;letter-spacing:-.015em}
  .fit-utilities .fit-ratings thead tr:last-child th {padding-inline:0}
  .fit-ratings :is([scope=row],[rowspan]) {padding-left:2px}
}
.fit-ratings span {display:block;color:#536271;font-weight:500}
.fit-ratings [aria-current] {background:#fff6c4}
.fit-ratings [aria-current] th {font-weight:800}
.fit-site .fit-ratings-note {margin:7px 0 16px;color:#536271;font-size:12px}
.fit-site .fit-scope {margin:0;color:var(--grey);font-size:13px;font-weight:650}
.fit-site dl {margin:12px 0 14px}
.fit-site dl div+div {margin-top:12px}
.fit-site dt {font-weight:800}
.fit-site dd {margin:3px 0 0;color:#394b5b}
.fit-site .fit-checks {font-size:13px;margin-bottom:14px;color:#85500a}
.fit-plan .fit-sheet {background:#eff3f6;border-radius:10px;overflow:hidden;border:1px solid #dce2e7}
.fit-plan svg.fit-svg {display:block;width:100%;height:auto;cursor:crosshair;touch-action:manipulation;outline-offset:-3px}
.fit-plan svg.fit-svg:focus:not(:focus-visible) {outline:none}
.fit-plan .fit-svg .fit-dim text {font-size:clamp(15px,32px - 4cqw,21px)}
@container (max-width:420px) {
  .fit-plan .fit-svg .fit-aisle text {font-size:16px}
}
.fit-plan .fit-tools {display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 12px;background:#e8edf2;font-size:13px}
.fit-plan .fit-tools svg {flex:0 0 18px;width:18px;height:18px}
.fit-plan .fit-tools output {flex:auto;text-align:left;font-size:inherit;color:inherit}
.fit-plan .fit-tools button {min-height:34px;padding:3px 2px;color:inherit;background:transparent;border:0;font-size:13px;font-weight:600}
.fit-plan .fit-tools button:disabled {opacity:.45}
.fit-plan .fit-tools select {width:auto;padding:4px 6px;min-height:34px;margin:0;font-weight:600}
@container (max-width:360px) {
  .fit-plan .fit-tools {padding-inline:8px;gap:6px}
  .fit-plan .fit-tools svg {display:none}
}
.fit-plan .fit-fields {margin-top:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.fit-plan .fit-fields label {display:flex;flex-direction:column;gap:5px;margin:0;min-width:0;font-size:13px;font-weight:600;line-height:1.35}
.fit-plan .fit-fields input,.fit-plan .fit-fields select {box-sizing:border-box;font:inherit;font-size:14px;color:#161c23;border:1px solid #ccd4dc;background:white;min-width:0;width:100%;margin:0;border-radius:8px;padding:8px 10px;height:40px;font-weight:500}
.fit-plan .fit-readout {margin-top:16px;padding-top:14px;border-top:1px solid #dce2e7;display:grid;gap:4px;line-height:1.45}
.fit-plan .fit-readout strong {font-size:15px;color:#17634d}
.fit-plan .fit-readout strong.fit-nominal {color:#85500a}
.fit-plan .fit-readout strong.fit-over {color:#ae3b1c}
.fit-plan .fit-readout .fit-size {white-space:nowrap}
.fit-plan .fit-readout small {font-size:12px;color:#536271;margin-top:4px}
`

export function layoutHTML(config = {}) {
  const state = defaults(config)
  const field = (key, text) => `<label><span><span>${text}</span> (<span data-unit>${state.unit}</span>)</span>
    <input type="number" inputmode="decimal" step="any" min="0.001" max="${format(500,state.unit)}" data-size="${key}" value="${format(state[key],state.unit)}"></label>`
  return `<style>${styles}</style><section class="fit-plan">
    ${siteSection('utilities','Site utilities','Water · Power · Air',siteUtilities(state))}
    ${siteSection('foundation','Floor &amp; Foundation','Per line',floorFoundation(state))}
    ${siteSection('access','Installation Access','Delivery',installationAccess(state))}
    <div class="fit-sheet">
      <svg class="fit-svg" viewBox="0 0 500 264" tabindex="0" role="application"
        aria-label="Top view. Select two points to measure, or use arrow keys and Enter.">
      </svg>
      <div class="fit-tools">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
          <path d="M2 16 16 2l6 6L8 22Z M6 12l3 3m0-6 2 2m1-5 3 3"/>
        </svg>
        <output aria-live="polite">Tap two points to measure.</output>
        <button type="button" data-clear disabled>Clear</button>
        <select aria-label="Units" data-units><option value="m">m</option><option value="ft"${state.unit === 'ft' ? ' selected' : ''}>ft</option></select>
      </div>
    </div>
    <div class="fit-fields">
      ${field('length', 'Factory length')}${field('roomWidth', 'Factory width')}
      <label>Parallel lines<select data-lines><option value="1">1 line</option><option value="2">2 lines</option></select></label>
      ${field('aisle', state.mobile?'Site aisle':'AGV aisle')}
    </div>
    <div class="fit-readout" role="status"></div>
  </section>`
}

function result(state, {fits, spare, required, machine, width, area}) {
  const display = n => format(n, state.unit) + ' ' + state.unit
  const dimensions = ({length, width}) => `<span class="fit-size">${format(length, state.unit)} × ${display(width)}</span>`
  const over = ['length','width'].filter(k => spare[k] < -1e-9)
    .map(k => `${display(-spare[k])} short on ${k}`).join(' · ')
  const name = state.mobile?'2.0 Mobile':modelName(state)
  const modern = state.version==='3.0'
  const floorArea = formatArea(area,state.unit)
  const headline = !fits ? over : modern ? 'Inside your factory footprint' : 'Nominal footprint fits. Check collector clearance.'
  const comparison = `Required for ${state.lines} × ${name} and aisle · ${dimensions(required)}`
  if(state.mobile)return `<strong class="${fits?'':'fit-over'}">${fits?'Inside your site footprint':over}</strong>
    <span>Open footprint · ${dimensions({length:machine,width})} · ${floorArea}</span>
    <span>${comparison}</span><small>Includes the open wings and 2.74 m between containers. The plan adds ${display(clearance)} on each side. Allow additional space for trucks and lifting.</small>`
  const note = `The plan allows ${display(clearance)} around each line. ${state.lines===2?'Both lines face the shared aisle. ':''}The AGV route is illustrative. Check turns, obstacles and access with your site team.`
  return `<strong class="${!fits ? 'fit-over' : modern ? '' : 'fit-nominal'}">${headline}</strong>
    ${modern?`<span>Equipment per line · ${dimensions({length:machine,width})} · ${floorArea}</span>`:''}
    <span>${comparison}</span>
    <small>${modern?'The footprint includes the filter, dust collector and bag stands shown in blue. ':'The 2.2 collection equipment can extend beyond the nominal width into the aisle. '}${note}${state.plus ? ' PLUS is shown end to end for scale.' : ''}</small>`
}

// All drawing coordinates are proportional to metres in both axes. Labels
// and touch targets retain their legibility as the factory size changes.
function diagram(state, model) {
  const {base, machine, width, sections, bay, required, envelope, fits, span} = model
  const {length,width:breadth}=span
  const scale = Math.min(406 / length, 174 / breadth)
  const x = 250 - length * scale / 2
  const y = 129 - breadth * scale / 2
  const w = envelope.length * scale, h = envelope.width * scale
  const left = x + clearance * scale
  const edge = fits ? '#4b6071' : '#c64424'
  const dim = n => format(n, state.unit) + ' ' + state.unit
  const ink = '#293d50'
  const text = (tx, ty, label, size = 15, fill = ink) =>
    `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="650" fill="${fill}">${label}</text>`
  const rect = (rx, ry, rw, rh, props) => `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" ${props}/>`
  const dimension = (dx, dy, pixels, label, rot = 0) => `<g class="fit-dim" transform="translate(${dx} ${dy}) rotate(${rot})">
    <path d="M0 -5v10 M0 0h${pixels} m0 -5v10" fill="none" stroke="#708598" stroke-width="1.4"/>
    <g stroke="#eff3f6" stroke-width="6" paint-order="stroke">${text(rot ? pixels/2 : Math.max(6 * label.length - dx, pixels/2), 0, label)}</g>
  </g>`
  function line(top,reverse) {
    if(state.mobile){
      const start=left+(machine-12.192)*scale/2
      const main=top+(width-2.717-2.438)*scale
      return rect(left,top,machine*scale,width*scale,'fill="#f8fafc" stroke="#62788a"')+
        rect(start,main,12.192*scale,2.438*scale,'fill="#34495c"')+
        rect(start+(12.192-6.058)*scale,main-(2.438+2.740)*scale,6.058*scale,2.438*scale,'fill="#1376b2"')
    }
    const modern=state.version==='3.0'
    const depth = (modern ? 1.902 : width) * scale
    let html = '', sx=left
    if(modern){
      html+=rect(left,top,machine*scale,width*scale,'fill="#f8fafc" stroke="#62788a" stroke-dasharray="3 2"')
    }
    for (const [i,section] of sections.entries()) {
      const step=section*scale
      html += rect(sx, top, step, depth, `fill="${i ? '#34495c' : '#ffda18'}" stroke="#fff" stroke-width=".9" rx="2"`)
      if (step > 7 && depth > 6) html += rect(sx + 3, top + 3, step - 6, depth - 6,
        `fill="none" stroke="${i ? '#688090' : '#d4aa00'}" rx="1"`)
      if (i === 0 && step >= 15 && depth >= 12) {
        html += `<path d="M${sx + step/2 - 3} ${top + depth/2 - 4}l6 4-6 4Z" fill="${ink}"/>`
      }
      if(modern && section===3.165){
        const aux=(dx,z,w,d)=>rect(sx+dx*scale,top+(z-rear/1000)*scale,w*scale,d*scale,
          'fill="#1376b2" stroke="white" stroke-width=".7" rx="1"')
        html+='<g data-collection><title>Filter, dust collector and bag stands</title>'+
          aux(.6725,1.5025,1.075,1.075)+aux(1.7485,1.7075,1.025,1.025)+aux(2.775,1.845,.97,.75)+'</g>'
      }
      sx+=step
    }
    if (state.plus) {
      const size = plans.PLUS.length * scale
      html += rect(left + base * scale, top, size, depth, 'fill="#25746c" stroke="#fff" rx="2"')
      if (size > 43) {
        const cx=left+base*scale+size/2,cy=top+depth/2
        html += `<g transform="rotate(${reverse?180:0} ${cx} ${cy})">${text(cx,cy,'PLUS',12,'white')}</g>`
      }
    }
    return html
  }

  let drawing = `<defs>
    <pattern id="fit-grid" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#bac9d6"/></pattern>
    <pattern id="fit-hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9L9 0" stroke="#83c7c0" stroke-width="2"/></pattern>
    </defs>
    ${rect(0,0,500,264,'fill="url(#fit-grid)" opacity=".65"')}
    ${rect(x,y,w,h,'fill="white"')}
    ${dimension(x, y-20, w, dim(envelope.length))}
    ${dimension(x-20, y+h, h, dim(envelope.width), -90)}`
  const aisleTop = y + bay * scale
  const aisleSize = state.aisle * scale
  drawing += rect(x, aisleTop, required.length * scale, aisleSize, 'fill="url(#fit-hatch)"')
  if (aisleSize >= 16 && required.length * scale > 132) {
    drawing += `<g class="fit-aisle" stroke="white" stroke-width="5" paint-order="stroke">${text(x + required.length * scale/2,
      aisleTop + aisleSize/2, '←   Aisle  ' + dim(state.aisle) + '   →', 13)}</g>`
  }
  for (let i = 0; i < state.lines; i++) {
    const top = y + i * (bay + state.aisle) * scale
    drawing += rect(x, top, required.length * scale, bay * scale,
      'fill="#d6e4ec" fill-opacity=".65" stroke="#6d8397" stroke-dasharray="5 3"')
    const equipment=line(top+clearance*scale,i===1)
    drawing += i ? `<g transform="rotate(180 ${x+required.length*scale/2} ${top+bay*scale/2})">${equipment}</g>` : equipment
  }
  drawing += rect(x,y,w,h,`fill="none" stroke="${edge}" stroke-width="2"`)
  drawing += dimension(left, y + breadth * scale + 24, machine * scale,
    (state.mobile?'2.0 Mobile':modelName(state)) + '  ·  ' + dim(machine))
  return {drawing, scale}
}

export function bindLayout(container, config = {}, onLayout = () => {}) {
  const root = container.querySelector('.fit-plan')
  const get = selector => root.querySelector(selector)
  // Keep native Space activation from toggling the process playback shortcut.
  for(const summary of root.querySelectorAll('.fit-site summary')){
    summary.addEventListener('keydown',event=>{
      if(event.code==='Space')event.stopPropagation()
    })
  }
  const sizes = [...root.querySelectorAll('[data-size]')]
  const svg = get('.fit-svg'), readout = get('.fit-readout')
  const state = defaults(config)
  let scale, points = [], cursor = null

  function paintTape() {
    const [a,b] = points
    const dot = p => `<circle cx="${p.x}" cy="${p.y}" r="5.5" stroke="#161c23" stroke-width="2" fill="#ffda18"/>`
    const tape = get('[data-tape]')
    const line = b ? `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#161c23" stroke-width="5"/>
      <path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#ffda18" stroke-width="2.5"/>` : ''
    if (tape) tape.innerHTML = line + points.map(dot).join('') +
      (cursor ? `<path d="M${cursor.x-8} ${cursor.y}h16m-8 -8v16" stroke="#eb5015" stroke-width="2"/>` : '')
    get('output').textContent = b ?
      'Distance  ·  ' + format(Math.hypot(b.x-a.x, b.y-a.y) / scale, state.unit, 2) + ' ' + state.unit :
      a ? 'Select the second point.' : 'Tap two points to measure.'
    get('[data-clear]').disabled = !a
  }
  function clearTape() {
    points = []
    cursor = null
    paintTape()
  }
  function select(p) {
    if (!scale) return
    points = points.length === 1 ? [points[0],p] : [p]
    paintTape()
  }
  svg.addEventListener('click', event => {
    const matrix = svg.getScreenCTM()
    if (!matrix || !event.detail) return
    cursor = null
    select(new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()))
  })
  svg.addEventListener('keydown', event => {
    if (!scale || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(event.key)) return
    event.preventDefault()
    const {x,y} = cursor || {x:250,y:132}
    const step = event.shiftKey ? 10 : 1
    cursor = {
      x: Math.max(0,Math.min(500,x + step * ((event.key === 'ArrowRight') - (event.key === 'ArrowLeft')))),
      y: Math.max(0,Math.min(264,y + step * ((event.key === 'ArrowDown') - (event.key === 'ArrowUp'))))
    }
    if (event.key === 'Enter' || event.key === ' ') select(cursor)
    else paintTape()
  })
  get('[data-clear]').onclick = clearTape

  function render(keepTape = false) {
    if (sizes.some(input => !input.value || !input.validity.valid)) {
      scale = null
      onLayout(null)
      svg.innerHTML = ''
      readout.textContent = 'Enter positive dimensions up to ' + format(500,state.unit) + ' ' + state.unit + '.'
      clearTape()
      return
    }
    const model = measureLayout(state)
    onLayout(model)
    const shape = diagram(state, model)
    scale = shape.scale
    svg.innerHTML = shape.drawing + '<g data-tape></g>'
    readout.innerHTML = result(state, model)
    if (keepTape) paintTape()
    else clearTape()
  }
  for (const input of sizes) {
    input.oninput = () => {
      if (input.value && input.validity.valid) {
        state[input.dataset.size] = Math.min(500, input.valueAsNumber * (state.unit === 'ft' ? foot : 1))
      }
      render()
    }
  }
  function updateSiteSections() {
    get('[data-utilities]').innerHTML = siteUtilities(state)
    get('[data-foundation]').innerHTML = floorFoundation(state)
    get('[data-access]').innerHTML = installationAccess(state)
  }
  get('[data-lines]').onchange = event => {
    state.lines = Number(event.target.value)
    updateSiteSections()
    render()
  }
  function setUnit(unit) {
    state.unit = unit
    get('[data-units]').value = unit
    for (const el of root.querySelectorAll('[data-unit]')) el.textContent = state.unit
    for (const input of sizes) {
      input.max = String(format(500, state.unit))
      input.value = String(format(state[input.dataset.size], state.unit))
    }
  }
  get('[data-units]').onchange = event => {setUnit(event.target.value); updateSiteSections(); render(true)}
  render()

  // The adjacent 3D view can change configuration without closing Measure.
  let lastMarket = config.market
  return (line, market) => {
    const next = options(line)
    const changed = next.plan !== state.plan || next.version !== state.version || next.plus !== state.plus
    if (!changed && lastMarket === market) return
    if (lastMarket !== market) setUnit(market === 'US' ? 'ft' : 'm')
    lastMarket = market
    Object.assign(state, next)
    updateSiteSections()
    render(!changed)
  }
}
