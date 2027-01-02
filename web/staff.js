import {campaigns,campaignUrl} from './marketing.js'
import {stops} from './process.js'
import {visitorOrigin} from './ui.js'
// Keep customer data and newly issued bearer links inside this dialog.
function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}
const stack = (...children) => element('div', 'stack', ...children)
const note = text => element('div', 'note', text)
const date = value => new Date(value).toLocaleDateString('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles'
})
function row(...children) {
  const node = element('div', 'row', ...children)
  node.style.flexWrap = 'wrap'
  return node
}
function button(label, click, style = '') {
  const node = element('button', style, label)
  node.type = 'button'
  node.onclick = click
  return node
}

export async function staff({ container, api, startHost, copy, notify, openUpdates }) {
  const desk = stack()
  desk.style.overflowWrap = 'anywhere'
  container.replaceChildren(desk)
  const feedback = note('')
  feedback.setAttribute('role', 'status')
  const problem = note('')
  problem.setAttribute('role', 'alert')
  const sections = { leads: 'Leads & visits', questions: 'Questions', invites: 'MOU links', marketing:'Marketing' }
  const nav = row()
  nav.setAttribute('role', 'group')
  nav.setAttribute('aria-label', 'Sales records')
  const records = stack()
  const issued = element('div')
  const drafts = new Map()
  let active = 'leads'
  let page = 0
  let data
  let pending = false
  let latestId

  async function run(task, failure) {
    if (pending) return
    pending = true
    problem.textContent = ''
    feedback.textContent = 'Working…'
    desk.setAttribute('aria-busy', 'true')
    const enabled = desk.querySelectorAll('button:enabled, input:enabled, select:enabled, textarea:enabled')
    enabled.forEach(control => { control.disabled = true })
    try {
      await task()
    } catch {
      problem.textContent = failure
    } finally {
      enabled.forEach(control => { control.disabled = false })
      desk.setAttribute('aria-busy', 'false')
      feedback.textContent = ''
      pending = false
    }
  }

  const company = Object.assign(element('input'), { required: true, maxLength: 160 })
  const email = Object.assign(element('input'), { required: true, type: 'email', maxLength: 254 })
  const verified = Object.assign(element('input'), { required: true, type: 'checkbox' })
  verified.style.width = 'auto'
  const issue = element('form', 'stack',
    element('label', '', 'Company', company),
    element('label', '', 'Contact email', email),
    element('label', '', verified, ' I verified the signed MOU for this company.'),
    element('button', 'primary', 'Create MOU link'))
  issue.autocomplete = 'off'
  issue.onsubmit = event => {
    event.preventDefault()
    if (!verified.checked || !company.value.trim()) {
      problem.textContent = 'Enter the company and verify the signed MOU.'
      return
    }
    const contact = { email: email.value.trim(), company: company.value.trim() }
    run(async () => {
      const result = await api('invite', contact)
      const link = visitorOrigin + '/#mou=' + encodeURIComponent(result.token)
      latestId = result.id
      const field = Object.assign(element('input'), { readOnly: true, value: link })
      field.onfocus = () => field.select()
      issued.replaceChildren(stack(
        element('label', '', 'Private link for ' + result.company, field),
        note('Copy it now. Anyone with this link can view this company’s questions and replies.'),
        row(button('Copy link', () => copy(link), 'primary'),
          button('Hide link', () => issued.replaceChildren()))))
      issue.reset()
      data.invites.unshift({ ...contact, id: result.id, expiresAt: result.expiresAt, created: Date.now() })
      render()
      field.focus()
    }, 'Could not create the link. Check the company and email, then try again.')
  }

  const channel = item => [item.source,item.medium,item.campaign,item.content].filter(Boolean).join(' / ')
  function lead(item) {
    const fields = stack()
    const detail=item.attribution
    if(detail)fields.append(note(channel(detail)+' · '+detail.configuration+(detail.event==='pdf'?' · PDF requested':'')))
    if (item.kind === 'visit') {
      fields.append(element('div', '', 'Requested visit · ' + item.day + ' at ' + item.time + ' PT'),
        note('Panel models · ' + (item.models.join(', ') || 'None selected')))
      if (item.note) fields.append(element('div', '', item.note))
    }
    const status = element('select')
    for (const value of ['new', 'contacted', 'closed']) {
      status.add(new Option(value[0].toUpperCase() + value.slice(1), value))
    }
    status.value = item.status
    status.onchange = () => {
      const value = status.value
      run(async () => {
        try {
          await api('status', { id: item.id, status: value })
          item.status = value
          notify('Status updated')
        } finally {
          status.value = item.status
        }
      }, 'Could not save the new status.')
    }
    fields.append(row(element('label', '', 'Follow-up status', status), button('Prepare MOU link', () => {
      company.value = item.company
      email.value = item.email
      verified.checked = false
      select('invites')
      company.focus()
    })))
    return fields
  }

  function question(item) {
    const input = Object.assign(element('textarea'), {
      required: true, maxLength: 2000, rows: 3, value: drafts.get(item.id) ?? item.answer
    })
    input.oninput = () => drafts.set(item.id, input.value)
    const submit = element('button', '', item.answer ? 'Update reply' : 'Post reply')
    const form = element('form', 'stack',
      element('strong', '', 'Station ' + String(item.station).padStart(2, '0') + ' · ' + stops[item.station-1].short),
      element('div', '', item.question),
      element('label', '', 'Reply visible to everyone with this MOU link', input), submit)
    form.onsubmit = event => {
      event.preventDefault()
      const answer = input.value.trim()
      if (!answer) {
        input.focus()
        problem.textContent = 'Enter a reply before posting.'
        return
      }
      run(async () => {
        await api('reply', { id: item.id, answer })
        item.answer = input.value = answer
        drafts.delete(item.id)
        submit.textContent = 'Update reply'
        notify('Reply posted')
      }, 'Could not post the reply. Your draft is still here.')
    }
    return form
  }

  function invite(item) {
    const expired = new Date(item.expiresAt).getTime() <= Date.now()
    if (item.revoked || expired) return note(item.revoked ? 'Revoked' : 'Expired')
    const controls = row(note('Expires ' + date(item.expiresAt) + ' PT'))
    controls.append(button('Revoke link', () => {
      controls.replaceChildren(note('Disable access for everyone with this link?'),
        button('Confirm revocation', () => run(async () => {
          await api('revoke', { id: item.id })
          item.revoked = true
          if (latestId === item.id) issued.replaceChildren()
          controls.replaceChildren(note('Revoked'))
          notify('Link revoked')
        }, 'Could not revoke this link. Try again.')),
        button('Cancel', () => controls.replaceWith(invite(item))))
    }))
    return controls
  }

  function render() {
    for (const tab of nav.children) {
      const selected = tab.value === active
      tab.setAttribute('aria-pressed', String(selected))
      tab.className = selected ? 'primary' : ''
    }
    records.replaceChildren()
    if (active === 'invites') records.append(issued, issue)
    if(active==='marketing'){
      const {stations,channels,choices}=data.marketing
      records.append(element('strong','','Share the showroom'),
        row(...campaigns.map(c=>button('Copy '+c.label+' link',()=>copy(campaignUrl(c))))),
        row(button('Refresh',()=>load(0)),note('Last 30 days · Top 100 campaigns')),
        note('Source / medium / campaign / content. A session is one browser tab, attributed to its latest tagged campaign. Visit rate counts sessions with a submitted tour request.'))
      if(!channels.length)records.append(note('No activity yet.'))
      if(stations.length)records.append(stack(element('strong','','Station opens'),
        ...stations.map(s=>note(stops[s.station-1].short+' · '+s.clicks))))
      if(choices.length)records.append(stack(element('strong','','Configurations selected'),
        ...choices.map(c=>note(c.configuration+' · '+c.selections))))
      const priority=item=>item.source==='apollo'?0:item.source==='linkedin'?1:2
      for(const item of [...channels].sort((a,b)=>priority(a)-priority(b))){
        records.append(element('article','stack campaign',
          element('strong','',channel(item)),
          note(item.sessions+' sessions · '+(100*item.converted/item.sessions).toFixed(1)+'% visit rate'),
          note(item.monitors+' monitor opens · '+item.starts+' starts · '+item.completions+' batches completed · '+item.configurations+' Configure opens'),
          note(item.leads+' leads · '+item.pdfs+' PDFs served · '+item.roi+' ROI opens · '+item.calculators+' calculator opens · '+item.calculated+' results'),
          note(item.bookings+' tour form opens · '+item.visits+' visit requests')))
      }
      return
    }
    const items = data[active]
    const actions = row(button('Refresh', () => load(page)), note('Page ' + (page + 1)))
    if (page) actions.append(button('Previous', () => load(page - 1)))
    if (items.length >= 100) actions.append(button('Next', () => load(page + 1)))
    records.append(actions)
    if (!items.length) records.append(note('No records on this page.'))
    for (const item of items) {
      const card = element('article', 'stack', element('strong', '', item.company),
        note([item.name, item.email, date(item.created)].filter(Boolean).join(' · ')),
        ({ leads: lead, questions: question, invites: invite })[active](item))
      card.style.cssText = 'border-top:1px solid #dce0e4;padding:15px 0 5px;min-width:0'
      records.append(card)
    }
  }
  function select(key) {
    active = key
    problem.textContent = ''
    render()
    if (page) load(0)
  }
  for (const [key, label] of Object.entries(sections)) {
    const tab = button(label, () => select(key))
    tab.value = key
    nav.append(tab)
  }
  function load(nextPage) {
    return run(async () => {
      data = await api('dashboard', { page: nextPage })
      page = nextPage
      if (!desk.contains(nav)) {
        desk.replaceChildren(button('Host a guided tour', () =>
          run(startHost, 'Could not start the tour. Try again.'), 'primary'),
          note('Your guests can follow your camera and annotations for 20 minutes.'),
          button('US delivery updates', openUpdates),
          nav, problem, feedback, records)
      }
      render()
    }, 'Could not load sales records. Check staff access and try again.')
  }
  desk.append(problem, feedback, button('Retry', () => load(0)))
  await load(0)
}
