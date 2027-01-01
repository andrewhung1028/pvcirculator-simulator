import {$,icon,show,esc} from './ui.js'
import {materialList} from './recovered.js'

export function materialLinks(station,plan){
  const choices=materialList(plan).filter(item=>
    item.station===station||(plan==='Mobile'&&station===7&&[3,4].includes(item.station)))
  if(!choices.length)return ''
  return '<div class="material-links">'+choices.map(({index,name})=>
    `<button data-outlet="${index}" class="question" aria-label="View material · ${name}">${icon('box',16)} ${name} ${icon('next',15)}</button>`
  ).join('')+'</div>'
}

function rows(fields){
  return fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value??'Pending verification')}</dd></div>`).join('')
}

export function renderMaterial(card,item,bar,ask){
  const {key,title,description,photo,examples}=item
  const caption=examples?'Component examples only':photo?'Sample photo':'Illustration'
  const image=examples?
    '<div class="sample-components">'+examples.map(m=>
      `<figure><img src="${esc(m.photo)}" alt="${esc(m.name)}"><figcaption>${esc(m.name)}</figcaption></figure>`
    ).join('')+'</div>':`<img src="${esc(photo||'/material-'+key+'.webp')}" alt="${caption} · ${title}">`
  card.querySelector('video')?.pause()
  card.hidden=false
  card.innerHTML=bar+`
    <h2>${title}</h2><p>${description}</p>
    <div class="footage sample${photo||examples?' photo':''}" data-material="${key}">${image}${photo||examples?'':`<figcaption>${caption}</figcaption>`}
      <button id="expand-sample" aria-label="Enlarge material image">${icon('full',16)}</button>
    </div>
    ${examples?'<small class="component-note">Separate examples of the three components. A photo of the mixture is pending verification.</small>':''}
    <dl class="material-data">${rows([
      ['Batch ID',item.batch],['Sample photo',photo?'Shown above':null],['Composition',item.composition],
      ['Test results',item.results],['Data source',item.source],['Applications',item.applications]
    ])}</dl>
    <dl class="out material-data">${rows([
      ['Market value',item.value],['Currency &amp; unit',item.unit],['Price date',item.date],['Price source',item.priceSource]
    ])}</dl>
    <button id="ask" class="question">${icon('message')} Ask about this material</button>`
  card.scrollTop=0
  $('expand-sample').onclick=()=>show(title,`<figure class="sample-full">${image}<figcaption>${caption}</figcaption></figure>`)
  $('ask').onclick=ask
}
