import {modelFor,modelName} from './models.js'
import {available} from './process.js'

// Legacy 2.2 and the optional inline PLUS reference, in metres and kW.
// https://www.pvcirconomy.com/pv-circulator/?market=US#specification
const plans = {
  Premium:  {length: 20.1,   power: 103.66, avg: 46.07},
  PLUS:     {length: 5.147,  power: 35,     avg: 28}
}

// EP23 r1 STEP longitudinal station boundaries, in mm from the infeed edge.
// S02 is installed on every line. The rear platform is part of the outfeed.
const bays = [2080,2700,2760,3100,3165,3165,2990]
// The 2.2 collection assembly and the shared milling axis use the same datum.
// STEP service edge -846, conveyor centre -111.5 in the collection frame.
const rear = -846 - 111.5
const front = Math.max(2595, 2220 + 1025/2) // CX-505 and outer edge of the bag stand
export function equipmentSize(config = {}) {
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

export function electricalSpec(config) {
  const {version,plan,plus}=options(config)
  if(version==='2.2'){
    const kw=key=>(plans[plan][key]+(plus?plans.PLUS[key]:0)).toFixed(2)+' kW'
    return {metrics:[['Installed power',kw('power')],['Average power',kw('avg')]],notes:[]}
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
const containers = {
  // https://www.hapag-lloyd.com/en/services-information/cargo-fleet/container/40-standard-high-cube.html
  container: {label: '40′ high cube', length: 12.032, width: 2.350, height: 2.700},
  // Swing-door dry van, 52′6″ × 99″ × 110″. https://storagetrailersllc.com/files-static/VanSpecs.pdf
  trailer: {label: '53′ dry van', length: 52.5 * foot, width: 99 * foot / 12, height: 110 * foot / 12}
}

function options(config = {}) {
  const {plan,version}=modelFor(config)
  return {plan,version,plus:Boolean(config.plus)}
}

// Each line keeps its own operating space. The aisle is extra space, separate
// from the operating areas. PLUS is drawn in-line for a length comparison.
export function measureLayout(config) {
  const {lines, aisle, length, roomWidth, mode = 'room'}=config
  if (mode !== 'room' && !Object.hasOwn(containers, mode)) throw new Error('Unknown comparison')
  if (mode === 'room' && (![1, 2].includes(lines) ||
    ![length, roomWidth, aisle].every(n => Number.isFinite(n) && n > 0 && n <= 500))) {
    throw new RangeError('Use positive dimensions up to 500 m.')
  }
  const {base,length:machine,width,sections,area}=equipmentSize(config)
  const freight = mode !== 'room'
  const envelope = freight ? containers[mode] : {length, width: roomWidth}
  const bay = width + 2 * clearance
  const required = freight ? {length: machine, width} :
    {length: machine + 2 * clearance, width: lines * bay + aisle}
  const spare = {
    length: envelope.length - required.length,
    width: envelope.width - required.width
  }
  return {base, machine, width, sections, area, bay, required, envelope, spare, fits: Math.min(spare.length, spare.width) >= -1e-9}
}

function format(metres, unit, digits = 3) {
  return Number((metres / (unit === 'ft' ? foot : 1)).toFixed(digits))
}

function defaults(config) {
  return {...options(config), mode: 'room', unit: config.market === 'US' ? 'ft' : 'm', length: 30, roomWidth: 14, lines: 1, aisle: 3.5}
}

const styles = `
.fit-plan {color:#161c23;font-size:14px;line-height:1.45;font-variant-numeric:tabular-nums}
.fit-plan [hidden] {display:none!important}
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
.fit-plan .fit-switch {display:flex;gap:8px;margin:16px 0}
.fit-plan .fit-modes {display:flex;flex:1;gap:2px;background:#edf1f4;border-radius:9px;padding:3px}
.fit-plan .fit-modes button {flex:1;min-width:0;border-radius:7px;padding:7px 2px;white-space:nowrap;line-height:1.2;min-height:36px;font-size:clamp(11px,3vw,13px);font-weight:600;background:transparent;color:#414f5e;border:0}
.fit-plan .fit-modes button[aria-pressed="true"] {background:#161c23;color:white}
.fit-plan .fit-modes button:hover:not([aria-pressed="true"]) {background:#fff}
.fit-plan .fit-switch select {width:auto;padding:6px 8px;border-radius:8px;min-height:42px;margin:0}
.fit-plan .fit-fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.fit-plan .fit-fields label {display:flex;flex-direction:column;gap:5px;margin:0;min-width:0;font-size:13px;font-weight:600;line-height:1.35}
.fit-plan .fit-fields input,.fit-plan .fit-fields select,.fit-plan .fit-switch select {box-sizing:border-box;font:inherit;font-size:14px;color:#161c23;border:1px solid #ccd4dc;background:white}
.fit-plan .fit-fields input,.fit-plan .fit-fields select {min-width:0;width:100%;margin:0;border-radius:8px;padding:8px 10px;height:40px;font-weight:500}
.fit-plan .fit-readout {margin-top:16px;padding-top:14px;border-top:1px solid #dce2e7;display:grid;gap:4px;line-height:1.45}
.fit-plan .fit-readout strong {font-size:15px;color:#17634d}
.fit-plan .fit-readout strong.fit-over {color:#ae3b1c}
.fit-plan .fit-readout .fit-size {white-space:nowrap}
.fit-plan .fit-readout small {font-size:12px;color:#536271;margin-top:4px}
`

export function layoutHTML(config = {}) {
  const state = defaults(config)
  const field = (key, text) => `<label><span>${text} (<span data-unit>${state.unit}</span>)</span>
    <input type="number" inputmode="decimal" step="any" min="0.001" max="${format(500,state.unit)}" data-size="${key}" value="${format(state[key],state.unit)}"></label>`
  return `<style>${styles}</style><section class="fit-plan">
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
      </div>
    </div>
    <div class="fit-switch">
      <div class="fit-modes" role="group" aria-label="Compare with">
        <button type="button" data-mode="room" aria-pressed="true">Factory</button>
        <button type="button" data-mode="container" aria-pressed="false" title="40-foot high cube container">40′ HC</button>
        <button type="button" data-mode="trailer" aria-pressed="false">53′ trailer</button>
      </div>
      <select aria-label="Units" data-units><option value="m">m</option><option value="ft"${state.unit === 'ft' ? ' selected' : ''}>ft</option></select>
    </div>
    <div class="fit-fields">
      ${field('length', 'Factory length')}${field('roomWidth', 'Factory width')}
      <label>Parallel lines<select data-lines><option value="1">1 line</option><option value="2">2 lines</option></select></label>
      ${field('aisle', 'AGV aisle')}
    </div>
    <div class="fit-readout" role="status"></div>
  </section>`
}

function result(state, {envelope, fits, spare, required, machine, width, area}) {
  const display = n => format(n, state.unit) + ' ' + state.unit
  const dimensions = ({length, width}) => `<span class="fit-size">${format(length, state.unit)} × ${display(width)}</span>`
  const room = state.mode === 'room'
  const over = ['length','width'].filter(k => spare[k] < -1e-9)
    .map(k => `${display(-spare[k])} short on ${k}`).join(' · ')
  const name = modelName(state)
  const modern = state.version==='3.0'
  const floorArea = state.unit==='ft' ? (area/foot**2).toFixed(1)+' ft²' : area.toFixed(1)+' m²'
  const headline = fits ? (room ? 'Inside your factory footprint' : 'Inside the example envelope') : over
  const comparison = room ?
    `Required for ${state.lines} × ${name} and aisle · ${dimensions(required)}` :
    `${envelope.label} interior · ${dimensions(envelope)}<br>One assembled ${name} line · ${dimensions(required)}`
  const note = room ?
    `Includes ${display(clearance)} around each line, plus a separate aisle. Check turning space, access and local requirements with your site team.` :
    'Plan view only. Confirm module breakdown, packaging, doors, height and payload with your carrier.'
  return `<strong class="${fits ? '' : 'fit-over'}">${headline}</strong>
    ${modern&&room?`<span>Equipment per line · ${dimensions({length:machine,width})} · ${floorArea}</span>`:''}
    <span>${comparison}</span>
    <small>${modern?'Includes the 2.2 filter, dust collector and bag stand layout shown in blue. Confirm placement before installation. ':''}${note}${state.plus ? ' PLUS is shown end to end for scale.' : ''}</small>`
}

// All drawing coordinates are proportional to metres in both axes. Labels
// and touch targets retain their legibility as the factory size changes.
function diagram(state, model) {
  const {base, machine, width, sections, bay, required, envelope, fits} = model
  const room = state.mode === 'room'
  const length = Math.max(envelope.length, required.length)
  const breadth = Math.max(envelope.width, required.width)
  const scale = Math.min(406 / length, 174 / breadth)
  const x = 250 - length * scale / 2
  const y = 129 - breadth * scale / 2
  const w = envelope.length * scale, h = envelope.width * scale
  const left = x + (room ? clearance * scale : 0)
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
  function line(top) {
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
      if (size > 43) html += text(left + base * scale + size/2, top + depth/2, 'PLUS', 12, 'white')
    }
    return html
  }

  let drawing = `<defs>
    <pattern id="fit-grid" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#bac9d6"/></pattern>
    <pattern id="fit-hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9L9 0" stroke="#b7c7d2" stroke-width="2"/></pattern>
    </defs>
    ${rect(0,0,500,264,'fill="url(#fit-grid)" opacity=".65"')}
    ${rect(x,y,w,h,'fill="white"')}
    ${dimension(x, y-20, w, dim(envelope.length))}
    ${dimension(x-20, y+h, h, dim(envelope.width), -90)}`
  if (room) {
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
      drawing += line(top + clearance * scale)
    }
  } else {
    drawing += line(y + Math.max(0,(h - width * scale) / 2))
  }
  drawing += rect(x,y,w,h,`fill="none" stroke="${edge}" stroke-width="2"`)
  drawing += dimension(left, y + breadth * scale + 24, machine * scale,
    modelName(state) + '  ·  ' + dim(machine))
  return {drawing, scale}
}

export function bindLayout(container, config = {}) {
  const root = container.querySelector('.fit-plan')
  const get = selector => root.querySelector(selector)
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
    const room = state.mode === 'room'
    get('.fit-fields').hidden = !room
    for (const button of root.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode))
    }
    if (room && sizes.some(input => !input.value || !input.validity.valid)) {
      scale = null
      svg.innerHTML = ''
      readout.textContent = 'Enter positive dimensions up to ' + format(500,state.unit) + ' ' + state.unit + '.'
      clearTape()
      return
    }
    const model = measureLayout(state)
    const shape = diagram(state, model)
    scale = shape.scale
    svg.innerHTML = shape.drawing + '<g data-tape></g>'
    readout.innerHTML = result(state, model)
    if (keepTape) paintTape()
    else clearTape()
  }
  for (const button of root.querySelectorAll('[data-mode]')) {
    button.onclick = () => {state.mode = button.dataset.mode; render()}
  }
  for (const input of sizes) {
    input.oninput = () => {
      if (input.value && input.validity.valid) {
        state[input.dataset.size] = Math.min(500, input.valueAsNumber * (state.unit === 'ft' ? foot : 1))
      }
      render()
    }
  }
  get('[data-lines]').onchange = event => {state.lines = Number(event.target.value); render()}
  function setUnit(unit) {
    state.unit = unit
    get('[data-units]').value = unit
    for (const el of root.querySelectorAll('[data-unit]')) el.textContent = state.unit
    for (const input of sizes) {
      input.max = String(format(500, state.unit))
      input.value = String(format(state[input.dataset.size], state.unit))
    }
  }
  get('[data-units]').onchange = event => {setUnit(event.target.value); render(true)}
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
    render(!changed)
  }
}
