import {$,esc} from './ui.js'
import {modelFor,modelName} from './models.js'
import {equipmentSize,powerKW,footprintValues} from './layout.js'
import {mobilePreview,previewPath,processSpecs,panelSpecs,fitNote} from './comparison.js'
import {gap} from './mobile/layout.js'

const fields=rows=>'<dl>'+rows.map(([label,value])=>
  `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')+'</dl>'

function electrical(config){
  const power=powerKW(config)
  if(!power.length)return '<h3>Electrical</h3><p>Power requirements are pending confirmation.</p>'
  return '<h3>Electrical</h3>'+fields(power.map(([key,v])=>[key,v+' kW']))
}

export function showSpecs(config,market){
  const {mobile,plus}=config
  const model=mobile?mobilePreview:modelFor(config)
  const size=equipmentSize(config)
  const panels=panelSpecs(model).filter(([,value])=>value).map(([key,value])=>[key,value+' mm'])
  const modern=model.version==='3.0'
  const clearance=mobile
    ?`Includes the open wings and ${gap} m between containers. Allow extra space for trucks and lifting.`
    :modern?'Includes filters, dust collectors and bag stands. Allow extra space for service and access.'
    :'The collection equipment can extend beyond the nominal width. Dimensions and power are estimates.'
  const support=mobile?fields([
    ['Main unit','40 ft · Processing and controls'],
    ['Support unit','20 ft · Two dust collectors'],
    ['Compressed air','Air compressor']
  ]):''
  $('specs-title').textContent=(mobile?model.name:modelName(config))+' · Specs'
  $('specs-panel').scrollTop=0
  $('specs-body').innerHTML=`
    <article id="equipment-specs">
      <img alt="" ${mobile?'class="mobile-poster"':''} src="${mobile?model.image:previewPath(model)}">
      <div class="spec-sections">
        <section>
          ${mobile?'<strong class="muted">Coming soon</strong>':''}
          <h3>Panel compatibility</h3>
          ${fields(panels)}
          <p>${fitNote}</p>
        </section>
        <section>
          <div class="spec-heading">
            <h3>${mobile?'Approx. deployed size':'Equipment size'}</h3>
            <select id="spec-unit" aria-label="Dimension units"><option>m</option><option>ft</option></select>
          </div>
          <div id="spec-size"></div>
          <p>${clearance}</p>
          ${plus?'<p>Dimensions include PLUS in line. The image shows the base model.</p>':''}
          ${electrical(config)}
        </section>
        <section>
          <h3>${mobile?'Planned process':plus?'Base process':'Process'}</h3>
          ${fields([['Rated capacity',model.ratedPanelsPerHour+' panels/hour'],...processSpecs(model)])}
          ${modern?`<p>Rated capacity assumes standard 60-cell panels.${model.plan==='Premium'?'':' It excludes junction box removal before loading.'}</p>`:''}
          ${plus?'<p>PLUS adds processing for damaged and dual-glass panels.</p>':''}
          ${mobile?`<h3>Container layout</h3>${support}`:''}
        </section>
      </div>
    </article>`
  const units=$('spec-unit')
  units.value=market==='US'?'ft':'m'
  const update=()=>{$('spec-size').innerHTML=fields(footprintValues(size,units.value))}
  units.onchange=update
  update()
}
