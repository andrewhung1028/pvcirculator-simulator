import {mountVideo} from './mobile/player.js'
import {market,marketReady} from './preferences.js'
import {calculator} from './business.js'
import {track,context} from './marketing.js'
import {$,all,api,copy,dialog,esc,fragment,icon,notify,show,submit} from './ui.js'
import {stops,stopsFor,available} from './process.js'
import {models,modelFor,modelName} from './models.js'
import {compareModels,mobilePreview,modelSummary,previewPath,stationCount} from './comparison.js'
import {equipmentSize,electricalSpec} from './layout.js'

const website='https://www.pvcirconomy.com'
const companyFields=`<label>Company<input name="company" autocomplete="organization" maxlength="160" required></label>
  <label>Work email<input name="email" autocomplete="email" type="email" maxlength="254" required></label>`
const privacy='<div class="note">PV Circonomy will use your details to follow up on this request. <a href="https://www.pvcirconomy.com/privacy-policy/" target="_blank" rel="noreferrer">Privacy policy</a></div>'
const steps=['Factory test','Ocean shipment','California installation','On-site trials']
const atDate=value=>new Date(value).toLocaleDateString('en-US',{dateStyle:'medium',timeZone:'UTC'})
const choice=(name,label,value=false)=>`<label class="row"><input type="checkbox" id="${name}" ${value?'checked':''}>${label}</label>`
const media=url=>!url?'':url.endsWith('.mp4')?`<video controls muted playsinline class="media" src="${esc(url)}"></video>`:`<img class="media" src="${esc(url)}" alt="Delivery progress">`

export function customer({state,reset,select,openBooking,closeBooking,mobile}){
  let token=fragment.get('mou')||sessionStorage.getItem('pass'),grant=null
  function clear(){
    sessionStorage.removeItem('pass')
    grant=token=null
    $('share').hidden=$('watermark').hidden=true
    $('watermark').textContent=''
    if(state.plus){state.plus=false;reset()}
  }
  async function access(){
    if(!token)return false
    try{
      const current=token
      const result=await api('access',{token})
      if(current!==token)return false
      grant=result
      sessionStorage.setItem('pass',token)
      $('watermark').textContent=grant.tier==='mou'?grant.company:''
      $('watermark').hidden=grant.tier!=='mou'
      $('share').hidden=false
      return true
    }catch(e){
      clear()
      notify(e.status===401?'This link has expired or was revoked.':'Could not verify your access. Reopen your link to try again.')
      return false
    }
  }
  function activate(res){
    if(grant?.tier==='mou')return
    grant=res;token=res.token
    sessionStorage.setItem('pass',token);$('share').hidden=false
  }
  async function configure(pending,savedPlus=state.plus){
    if(!pending)track('configure',state)
    const [unlocked]=await Promise.all([access(),marketReady()])
    let selected=models.includes(pending)?pending:modelFor(state)
    let plus=unlocked&&savedPlus
    const options=models.map(m=>`
      <button data-version="${m.version}" aria-label="${modelName(m)}"><strong>${modelName(m)}</strong>
        <small>${stationCount(m)} stations</small>${icon('check',16)}</button>`)
    // Keep keyboard order aligned with the rows without adding Mobile to the selectable models.
    options.splice(2,0,`<button id="mobile-concept" aria-label="2.0 Mobile"><strong>2.0 Mobile</strong><small>3D tour &amp; video</small>${icon('check',16)}</button>`)
    show('Choose a PV Circulator',`<div id="configurator" class="stack">
      <div id="options" role="group" aria-label="Line version">${options.join('')}</div>
      <img id="line-preview" alt=""><div id="mobile-player" hidden></div>
      <div class="stack" aria-live="polite"><p id="features"></p><p id="model-note" class="note"></p></div>
      ${unlocked?choice('extra','Add PLUS for damaged and dual-glass panels',plus):''}
      <div class="model-actions">
        <button id="compare-models">${icon('compare',17)} Compare models</button>
        <button id="apply" class="primary">View line in 3D ${icon('right')}</button>
      </div>
      ${unlocked?`<div id="specs"></div>
        <div class="row links"><button id="business-link">Business Case ${icon('calculator',16)}</button>
        <a class="button" id="quote" target="_blank" rel="noreferrer">Request a quote ${icon('arrow',16)}</a></div>`:''}
    </div>`)
    const lineButtons=all('#options [data-version]')
    let previewMobile=false,pauseFilm
    function toggleMobile(on){
      previewMobile=on
      $('mobile-concept').setAttribute('aria-pressed',String(on))
      $('line-preview').hidden=on
      $('mobile-player').hidden=!on
      if(unlocked)for(const el of [$('extra').parentElement,$('specs'),$('quote').parentElement])el.hidden=on
      if(!on){pauseFilm?.();return}
      lineButtons.forEach(b=>b.setAttribute('aria-pressed','false'))
      if(!pauseFilm){
        pauseFilm=mountVideo($('mobile-player'))
        dialog.addEventListener('close',pauseFilm,{once:true})
      }
      $('features').innerHTML='<strong>2.0 Mobile · Coming soon</strong>A 40 ft processing line and a 20 ft support unit with dust collection and compressed air.'
      $('model-note').hidden=false
      $('model-note').textContent='Select Deploy in the 3D tour to explore installation. The layout and cycle are illustrative.'
    }
    function update(model){
      toggleMobile(false)
      selected=model
      const {plan,version}=model
      lineButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(models[i]===selected)))
      const preview=$('line-preview')
      preview.alt='PV Circulator '+modelName(model)+' · Operator view of the base line'
      preview.src=previewPath(model)
      $('features').innerHTML=modelSummary(model)
      $('model-note').textContent=(plus?'The 3D view adds PLUS in line. ':'')+(unlocked?(version==='3.0'?'The footprint includes filters, dust collectors and bag stands in the 2.2 layout. Confirm placement before installation.':'Dimensions and power are reference estimates.'):'')
      $('model-note').hidden=!$('model-note').textContent
      if(!unlocked)return
      const {length,width,area}=equipmentSize({...model,plus})
      const electrical=electricalSpec({...model,plus})
      $('business-link').onclick=()=>calculator({...selected,plus})
      $('quote').href=website+'/pv-circulator/?'+(market?'market='+market+'&':'')+'model='+plan.toLowerCase()+(plus?'&plus=1':'')+'&inquiry=1#specification'
      $('specs').innerHTML=[
        ['Length × width',length+' × '+width+' m'],
        ['Equipment footprint',area.toFixed(1)+' m²'],
        ...electrical.metrics
      ].map(([key,v])=>`<div class="spec"><span>${key}</span><b>${v}</b></div>`).join('')+
        electrical.notes.map(note=>`<p class="note">${esc(note)}</p>`).join('')
    }
    function apply(){
      if(selected===modelFor(state)&&plus===state.plus)return
      Object.assign(state,{version:selected.version,plan:selected.plan,plus})
      reset()
    }
    lineButtons.forEach((b,i)=>b.onclick=()=>update(models[i]))
    $('mobile-concept').onclick=()=>toggleMobile(true)
    $('compare-models').onclick=()=>{
      pauseFilm?.()
      compareModels(previewMobile?mobilePreview:selected,model=>{
        if(model===mobilePreview)toggleMobile(true)
        else update(model)
      })
    }
    $('apply').onclick=()=>{
      dialog.close()
      if(previewMobile)return mobile.open()
      mobile.close()
      apply();track('selected',state)
    }
    if(unlocked)$('extra').onchange=e=>{plus=e.target.checked;update(selected)}
    update(selected)
    if(mobile.active&&!pending)toggleMobile(true)
    if(savedPlus&&!unlocked)notify('You need configuration access to review PLUS.')
  }
  function visit(){
    track('booking',state)
    openBooking()
    const body=$('booking-body')
    if(body.childElementCount)return
    $('booking').scrollTop=0
    $('booking-title').textContent='Book a California tour'
    body.innerHTML=`<form class="stack" id="visit">
      <p>Request a machine trial for February 22–28, 2027. A sales representative will confirm availability by email.</p>
      <label>Full name<input name="name" autocomplete="name" required maxlength="120"></label>${companyFields}
      <div class="row"><label>Preferred date<select name="day" required><option value="">Choose a day</option>
      ${[22,23,24,25,26,27,28].map((d,i)=>`<option value="2027-02-${d}">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}, Feb ${d}</option>`).join('')}</select></label>
      <label>Preferred time (PT)<input type="time" name="time" required></label></div>
      <label>Panels for your trial (optional)<input id="search" maxlength="100" type="search" autocomplete="off" placeholder="Search brand or model, e.g. CS6"></label>
      <div id="models" hidden></div><div class="row" id="selected"></div>
      <label>Trial notes (optional)<textarea name="note" maxlength="1200" rows="2" placeholder="Panel condition, models or questions"></textarea></label>
      ${privacy}<button class="primary">Request a visit ${icon('right')}</button></form>`
    const form=$('visit'),selected=new Set()
    const search=$('search'),models=$('models'),chips=$('selected')
    function render(){
      chips.innerHTML=[...selected].map(m=>`<button type="button" title="Remove panel">${esc(m)} ${icon('close',14)}</button>`).join('')
      Array.from(chips.children).forEach((b,i)=>b.onclick=()=>{
        const model=[...selected][i]
        selected.delete(model)
        for(const check of models.querySelectorAll('input'))if(check.value===model)check.checked=false
        render()
      })
    }
    let delay,seq=0
    search.oninput=()=>{
      clearTimeout(delay);const request=++seq
      const q=search.value.trim()
      models.hidden=q.length<2
      models.textContent='Searching the panel catalog…'
      if(q.length<2)return
      delay=setTimeout(async()=>{
        try{
          const result=await api('catalog',{q})
          if(request!==seq)return
          models.innerHTML=result.models.length?result.models.map(m=>`<label class="row"><input type="checkbox" value="${esc(m)}" ${selected.has(m)?'checked':''}>${esc(m)}</label>`).join(''):'No matches. Add the model in Trial notes.'
          models.onchange=e=>{
            if(e.target.checked&&selected.size>=20){e.target.checked=false;notify('Choose up to 20 models.');return}
            if(e.target.checked)selected.add(e.target.value);else selected.delete(e.target.value)
            render()
          }
        }catch{if(request===seq)models.textContent='Catalog unavailable. Enter your model in Trial notes.'}
      },260)
    }
    search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
    submit('visit',async data=>{
      const res=await api('visit',{...data,...context(state),models:[...selected]})
      activate(res)
      if(!form.isConnected)return
      $('booking-title').textContent='Visit requested'
      body.innerHTML=`<div class="stack"><p>We received your preference for <b>${atDate(data.day)} at ${esc(data.time)} Pacific time</b>. Your appointment is pending confirmation by email.</p>
        <p class="note">Request ${esc(res.id.slice(0,8))}</p>
        <button id="visit-compare" class="primary">Compare configurations</button><button id="done">Back to the line</button></div>`
      $('booking').scrollTop=0
      if(!$('booking').hidden)$('booking-title').focus({preventScroll:true})
      $('done').onclick=closeBooking
      $('visit-compare').onclick=()=>{closeBooking();configure()}
    })
  }
  async function question(i,material){
    const station=stopsFor(state.plan,state.version)[i]
    const topic=material||station.title
    if(!await access()||grant.tier!=='mou'){
      show('Ask about '+(material||station.short),`<div class="stack"><p>Station questions and team replies are available through a company link issued after an MOU is signed. Open the link from your sales representative to continue.</p>
        <a class="button" href="mailto:sales@pvcirconomy.com?subject=${encodeURIComponent('PV Circulator · '+topic)}">Contact sales ${icon('arrow')}</a></div>`)
      return
    }
    const items=grant.questions.filter(q=>q.station===i+1)
    show(topic,`<form id="question" class="stack"><p>Shared with ${esc(grant.company)} and the sales team. Anyone with this company link can see the discussion.</p>
      <label>Your question<textarea name="question" rows="3" maxlength="1200" required></textarea></label>
      <button class="primary">Send to sales</button>${items.map(q=>`<article class="entry"><strong>${esc(q.question)}</strong><p>${esc(q.answer||'Waiting for sales to reply.')}</p></article>`).join('')}</form>`)
    if(material)$('question').elements.question.value=material+' — '
    submit('question',async data=>{await api('ask',{...data,token,station:i+1});await question(i,material);notify('Question saved.')})
  }
  async function share(){
    if(!await access())return
    const mou=grant.tier==='mou'
    show('Company access',`<div class="stack"><h3>${esc(grant.company)}</h3><p>${mou?'Share the watermarked line and station discussions within your company.':'Configuration comparison is available to you. Team sharing is available with an MOU link.'}</p>
      <div class="note">Access expires ${atDate(grant.expiresAt)}.</div>
      ${mou?'<button id="copyPass" class="primary">Copy company link</button>':''}
      ${mou?grant.questions.map(q=>`<button class="discussion" data-station="${q.station-1}">${esc(stops[q.station-1].short)} · ${esc(q.question)}</button>`).join(''):''}
      <button id="exit">End company access</button></div>`)
    if(mou)$('copyPass').onclick=()=>copy(location.origin+'/#mou='+token)
    all('.discussion').forEach(b=>b.onclick=()=>question(Number(b.dataset.station)))
    $('exit').onclick=()=>{clear();dialog.close()}
  }
  async function updates(){
    show('US delivery updates','<p>Loading the latest updates…</p>')
    let info
    try{info=await api('info')}catch{$('body').textContent='Updates unavailable. Please try again.';return}
    if(!dialog.open||$('dialogtitle').textContent!=='US delivery updates')return
    const stations=stopsFor(state.plan,state.version).filter(s=>available(s.at,state.plan))
    const items=info.updates
    const stage=items[0]?.step??-1
    const today=new Date().toISOString().slice(0,10)
    show('US delivery updates',`<div class="stack">
      <h3>From Taiwan to California</h3>
      <div class="progress">${steps.map((step,i)=>`<div class="${i<=stage?'reached':''}">${step}</div>`).join('')}</div>
      ${!items.length?'<p>Factory and shipment dates are awaiting confirmation. Check back every two weeks for field updates.</p>':''}
      <button id="trial" class="primary">Request a late-February visit ${icon('calendar')}</button>
      ${items.map(u=>`<article class="entry stack"><strong>${atDate(u.date)} · ${steps[u.step]}</strong><p>${esc(u.text)}</p>${media(u.media)}</article>`).join('')}
      <h3>See the recycling process</h3><div class="videoLinks">${stations.map(s=>
        `<button data-clip="${s.at}">${icon(s.video?'video':'box',16)} ${esc(s.short)}</button>`).join('')}</div>
      ${info.staff?`<form id="post" class="stack entry"><h3>Post a verified update</h3>
        <label>Milestone<select name="step">${steps.map((s,i)=>`<option value="${i}">${s}</option>`).join('')}</select></label>
        <label>Observed on<input name="date" type="date" required max="${today}" value="${today}"></label>
        <label>Public note<textarea name="text" required maxlength="500"></textarea></label>
        <label>Official photo or video URL (optional)<input type="url" name="media" placeholder="https://www.pvcirconomy.com/images/…"></label>
        <label class="row"><input type="checkbox" required>Verified and cleared for visitors</label><button>Post to this showroom</button></form>`:''}
    </div>`)
    $('trial').onclick=visit
    all('[data-clip]').forEach(b=>b.onclick=()=>{
      dialog.close()
      select(Number(b.dataset.clip))
    })
    if(info.staff)submit('post',async body=>{await api('update',{...body,step:Number(body.step)});await updates()})
  }
  function init(){
    if(token)access()
    setInterval(()=>{if(token)access()},30000)
    addEventListener('pageshow',e=>{if(e.persisted&&token)access()})
  }
  return {init,clear,configure,visit,question,share,updates}
}
