import {randomUUID} from 'node:crypto'
import {models,modelName} from '../web/models.js'

const actions=['showroom','station','monitor','start','complete','selected','configure','roi','calculator','calculated','booking']
const tag=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9 _.-]{0,39}$/i.test(value)?value.toLowerCase():''
export function sheetKey(config){
  const index=models.findIndex(m=>m.plan===config?.plan&&m.version===config.version)
  if(index<0||typeof config.plus!=='boolean')return null
  return index+'-'+Number(config.plus)
}

// Conversions can only be written from the corresponding successful API path.
export async function recordEvent(db,{tracking,config,station},event,accessId=null){
  if(!accessId&&!actions.includes(event))return false
  if(!sheetKey(config)||typeof tracking?.session!=='string'||
     !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tracking.session))return false
  if(event==='station'&&(!Number.isInteger(station)||station<1||station>7))return false
  const tags=['source','medium','campaign','content'].map(k=>tag(tracking[k]))
  tags[0]||='direct'
  await db.query(`INSERT INTO public.pv_ces_events
    (id,session_id,event,source,medium,campaign,content,configuration,station,access_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [randomUUID(),tracking.session,event,...tags,modelName(config),event==='station'?station:null,accessId])
  return true
}
export async function marketing(db){
  // Last tagged campaign per tab, counting converting sessions once per campaign.
  const {rows:channels}=await db.query(`
    SELECT source,medium,campaign,content,count(distinct session_id)::int sessions,
      count(*) filter(where event='monitor')::int monitors,
      count(*) filter(where event='start')::int starts,
      count(*) filter(where event='complete')::int completions,
      count(*) filter(where event='configure')::int configurations,
      count(*) filter(where event='roi')::int roi,
      count(*) filter(where event='calculator')::int calculators,
      count(*) filter(where event='calculated')::int calculated,
      count(*) filter(where event='booking')::int bookings,
      count(*) filter(where event='pdf')::int pdfs,
      count(*) filter(where event='lead')::int leads,
      count(*) filter(where event='visit')::int visits,
      count(distinct session_id) filter(where event='visit')::int converted
    FROM public.pv_ces_events WHERE created>=now()-interval '30 days'
    GROUP BY source,medium,campaign,content ORDER BY sessions DESC,source LIMIT 100`)
  const {rows:stations}=await db.query(`SELECT station,count(*)::int clicks FROM public.pv_ces_events
    WHERE event='station' AND created>=now()-interval '30 days' GROUP BY station ORDER BY clicks DESC,station`)
  const {rows:choices}=await db.query(`SELECT configuration,count(*)::int selections FROM public.pv_ces_events
    WHERE event='selected' AND created>=now()-interval '30 days' GROUP BY configuration ORDER BY selections DESC`)
  return {channels,stations,choices}
}
