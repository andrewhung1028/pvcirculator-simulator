import {business} from './business.js'
import { randomUUID } from 'node:crypto'
import { dispatch } from './service.js'

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

async function catalog(query) {
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 100 || /[\x00-\x1f\x7f]/.test(query)) {
    fail(400, 'invalid_search')
  }
  const url = new URL('https://www.pvcirconomy.com/api/panel-models/')
  url.searchParams.set('q', query.trim())
  let response
  try {
    response = await fetch(url, {
      redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000)
    })
  } catch {
    fail(502, 'catalog_unavailable')
  }
  if (response.status === 429) fail(429, 'rate_limited')
  if (!response.ok || !/^application\/json\b/i.test(response.headers.get('content-type'))) fail(502, 'catalog_unavailable')
  const data = await response.json().catch(() => null)
  if (!Array.isArray(data?.models)) fail(502, 'catalog_unavailable')
  const models = data.models.slice(0, 30).map(row => {
    if (typeof row?.manufacturer !== 'string' || typeof row.model !== 'string') fail(502, 'catalog_unavailable')
    const watts = /^\d+(?:\.\d+)?$/.test(row.rated_watts) ? row.rated_watts + ' W' : ''
    return [row.manufacturer, row.model, watts].filter(Boolean).join(' · ').slice(0, 200)
  })
  return { ok: true, models }
}

// The recipe picker reads the R740 snapshot. Never return raw catalog rows.
async function panels(db,q) {
  if (typeof q !== 'string' || q.length > 100 || /[\x00-\x1f\x7f]/.test(q)) fail(400,'invalid_search')
  const tokens=q.trim().split(/\s+/)
  const {rows}=await db.query(`
    SELECT spec FROM public.pv_ces_panel_models
    WHERE NOT EXISTS (SELECT 1 FROM unnest($1::text[]) t WHERE strpos(search_text,lower(t))=0)
    ORDER BY lower(spec->>'model')=lower($2) DESC, (spec->>'verified_weight_kg') IS NOT NULL DESC, search_text, id
    LIMIT 30`,[tokens,q.trim()])
  const models=rows.map(({spec:m})=>({
    id:m.id, manufacturer:m.manufacturer, model:m.model, watts:m.rated_watts,
    length:m.length_mm, width:m.width_mm, construction:m.construction,
    kg:m.verified_weight_kg??m.estimated_weight_kg, verified:m.verified_weight_kg!=null,
    estimatedSize:!['CEC','datasheet'].includes(m.dimension_category)
  }))
  return {ok:true,models}
}

async function updates(db) {
  const result = await db.query(
    'SELECT step, date, body AS text, media FROM public.pv_ces_updates ORDER BY date DESC, created DESC, id LIMIT 100',
    []
  )
  return result.rows
}

async function postUpdate(db, { step, date, text, media }, staff) {
  if (typeof staff !== 'string' || !staff.trim()) fail(403, 'forbidden')
  if (!Number.isInteger(step) || step < 0 || step > 3 ||
      typeof date !== 'string' || !/^202[67]-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || date !== new Date(date).toISOString().slice(0, 10) ||
      date > new Date().toISOString().slice(0, 10) ||
      typeof text !== 'string' || !text.trim() || text.length > 500 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text) ||
      typeof media !== 'string' || media.length > 512 ||
      (media && !/^https:\/\/www\.pvcirconomy\.com\/(images|videos)\/[a-zA-Z0-9_/-]+\.(mp4|jpg|webp|png)$/.test(media))) {
    fail(400, 'invalid_update')
  }
  await db.query('INSERT INTO public.pv_ces_updates (id,step,date,body,media) VALUES ($1,$2,$3,$4,$5)',
    [randomUUID(), step, date, text.trim(), media])
  return { ok: true, updates: await updates(db) }
}

// Only the local and Vercel request handlers can supply the staff identity.
export async function handle(db, body, context = {}) {
  if(body?.action==='support-chat'){
    const {liveSupport}=await import('./live-support.js')
    return liveSupport(db,body,context)
  }
  if(typeof body?.action==='string' && body.action.startsWith('portal-')){
    const {portal}=await import('./portal.js')
    return portal(db,body,context)
  }
  const {staff=null,sandbox=false}=context
  if(['account','account-activation','account-options','account-verify','account-save','account-logout','account-forget'].includes(body?.action)){
    const {account}=await import('./account.js')
    return account(db,body,context)
  }
  switch (body?.action) {
    case 'calculate':
    case 'parameters':
    case 'summary': return business(body,sandbox)
    case 'panels': return panels(db,body.q)
    case 'catalog': return catalog(body.q)
    case 'info': return { ok: true, staff: !!staff, sandbox, updates: await updates(db) }
    case 'update': return postUpdate(db, body, staff)
    default: return dispatch(db, body, { staff })
  }
}
