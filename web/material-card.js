import {$,icon,show,esc} from './ui.js'
import {materialList} from './recovered.js'

export function materialLinks(station,plan){
  const choices=materialList(plan).filter(item=>item.station===station)
  if(!choices.length)return ''
  return '<div class="material-links">'+choices.map(({index,name})=>
    `<button data-outlet="${index}" class="question" aria-label="View material · ${name}">${icon('box',16)} ${name} ${icon('next',15)}</button>`
  ).join('')+'</div>'
}

function rows(fields){
  return fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value??'Pending verification')}</dd></div>`).join('')
}

export function renderMaterial(card,item,bar,ask){
  const {key,title,description,photo}=item
  const caption=photo?'Sample photo':'Illustration'
  const image=`<img src="${esc(photo||'/material-'+key+'.webp')}" alt="${caption} · ${title}">`
  card.querySelector('video')?.pause()
  card.hidden=false
  card.innerHTML=bar+`
    <h2>${title}</h2><p>${description}</p>
    <div class="footage sample${photo?' photo':''}" data-material="${key}">${image}${photo?'':`<figcaption>${caption}</figcaption>`}
      <button id="expand-sample" aria-label="Enlarge material image">${icon('full',16)}</button>
    </div>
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
