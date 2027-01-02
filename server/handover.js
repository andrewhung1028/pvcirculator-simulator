import {stationGuide} from './station-guide.js'
import {serviceGuide} from './service-guide.js'
import {siteChapters} from './site-manual.js'
import {installChapters} from './install-manual.js'
import {records,shiftGuide,acceptance} from './manual-records.js'
import {stationFigures} from './station-figures.js'
import {planningFigures} from './planning-figures.js'
import parts from './service-parts.json' with {type:'json'}
import {readFile} from 'node:fs/promises'
import list from './technical-list-v1.json' with {type:'json'}
import {requireThat as guard} from './portal-auth.js'

// Model and trim are not stored in the order table. Match verified pairs only.
// No account, audience or permission is created by this catalogue.
export const matches = order => order.order_ref==='SO-2027-001' && order.equipment==='PVC-30-US-001'
const guides=[
  {id:'orientation',title:'Operation manual',ref:'1.1–1.4, 3.1, 6.1–6.7',intro:'Use this map to identify the station in a training record or support request. It covers the base line only.',rows:[
    ['01   Panel infeed','Infeed stages the panel stack. The training model distinguishes the first panel, repeated feed and empty pallet.'],
    ['02   Panel measurement','The line weighs the panel and checks its length. Width and thickness sensing are outside the Standard configuration.'],
    ['04   Frame removal','The frame separates from the panel. The simulator tracks the four rails separately from the panel transfer.'],
    ['05   Milling I','Backsheet removal. In the training model, centering and breakage detection precede this stage.'],
    ['06   Milling II','Cell layer removal. The simulator distinguishes the encapsulant and cells from the glass.'],
    ['07   Glass outfeed','Glass leaves the line. The training model links the output weight and image to the panel ID.']
  ],notes:[
    ['Scope','Station 03 is absent from this Standard configuration. Junction box removal is outside the base line. Confirm your equipment ID and installed configuration against the order.'],
    ['Training record','Record the equipment ID, software revision, course, instructor and date. Identify the station and any displayed message when requesting support.'],
    ['Procedures pending','Request the issued operating manual and site training before use. Start, stop, alarm recovery and responses to power or network loss are outside this guide.']
  ]},
  {id:'maintenance',title:'Maintenance & repair manual',ref:'7.1–7.6, 8.1–8.2',intro:'Use the service log to track assignments and supporting records. The issued equipment manual defines tasks, limits and intervals.',rows:[
    ['01   Routine care','Trained and authorized operators record routine checks, observations and issues for follow-up.'],
    ['02   Preventive work','Qualified maintenance personnel plan scheduled work within their authorization and record the procedure revision.'],
    ['03   Specialist service','TSGC or its authorized personnel handle specialist diagnosis, major repairs and control changes.']
  ],notes:[
    ['Before scheduling','Match the equipment and station to the applicable manual revision. Record the approved interval, its basis and the next due point. Leave unknown values open for confirmation.'],
    ['Record the work','Use one log row per service event. Include the observation, work order, person responsible, component reference, completion evidence and any follow-up.'],
    ['Parts and support','Request the equipment-specific spare parts list and current availability from the project manager. This guide supplies no service intervals, repair steps or authorization to work.']
  ]},
  {id:'handover',title:'Acceptance & handover manual',ref:'10.1–10.7',intro:'Review the evidence for your equipment ID and agreed technical revision. Record missing documents and owners separately.',rows:[
    ['Factory acceptance','Locate the FAT report, tested configuration, results and open items. Check that the report matches this equipment.'],
    ['Installation','Find the installation record, utility confirmations, drawings and commissioning record. Check each revision.'],
    ['Site acceptance','Find the SAT dates and results for stability, throughput, recovery and output quality, plus the operator training record.'],
    ['Document transfer','Record the issued operating and maintenance manuals, parts list, software revision and applicable reports.'],
    ['Open items','Track each item, responsible party, target date, retest evidence and resolution.'],
    ['Handover','Check that the acceptance certificate identifies the equipment, SAT result and signatures of both authorized parties.']
  ],notes:[
    ['Status in My Overview','The project moves to After handover when site acceptance and signed handover are both confirmed. Reviewing or downloading this list does not sign or change anything.']
  ]}
]
const walkthroughs={
  orientation:['Practice a shift in PLC Monitor',[
    ['Open the simulator','From My Overview select Try the PLC simulator, or use PLC Monitor in the top bar. Check the Simulation label. The simulator runs independently of the physical line.','Use a practice batch of 20 panels. This is a training example, not a machine recipe.'],
    ['Set up the practice batch','Select Start. Review Panels per batch and kg per panel. In Feed mode choose Automatic · Run the full batch, then Start automatic feed.','Use the prefilled panel mass for this exercise and label it as a simulation value in your notes.'],
    ['Follow one panel','Choose Stations. Follow infeed, measurement, frame removal, both milling stages and glass outfeed. The simulated clock advances independently of the manual tab.','Record each station number and the first completed panel time. If the sequence differs, check which model the simulator is displaying.'],
    ['Review the result','Select Pause. Open Recovery to inspect simulated fractions and Event log to review the sequence. Record the count and time before leaving.','Compare two training runs with only one changed input. Keep their results separate from production and acceptance evidence.']
  ]],
  maintenance:['From an observation to a service record',[
    ['Identify the issue','Record the equipment ID, station, time, message as displayed, observed condition and production impact. Refer physical work to the trained person named in the site procedure.','Example · At 09:15 the shift log records a change in backsheet quality at 05. Cause unknown. No repair has been authorized.'],
    ['Choose the right owner','Use the service levels in this manual. Routine observations belong in the shift record. Qualified technicians assess equipment faults. Major repairs require manufacturer support.','Example · Assign a review to the maintenance lead. Include the batch reference, first affected panel and last satisfactory sample.'],
    ['Document the decision','Select Maintenance log template in Manuals & Handover. With download access, save a CSV copy. Record work order, approved procedure revision, assigned person and part reference.','Example · Keep the order open until a qualified reviewer records the cause, procedure and permitted action. A suspected part is not a confirmed fault.'],
    ['Verify and close','Link completion evidence, reviewer, date and outstanding actions. A log entry alone cannot release the machine for service. Retain the signed return-to-service record separately.','Example · If verification is missing, record the outstanding check, owner and target date instead of marking the repair complete.']
  ]],
  handover:['Review your delivery file',[
    ['Confirm the equipment','In My Overview compare the site, equipment ID and order with the delivery notice. Use Switch if more than one assignment is available. Select the order to see published progress.','Keep a review folder for each equipment ID. Put the drawing revision and date in each file name.'],
    ['Reconcile the records','Open Manuals & Handover. Compare the issued document list with the FAT record, installation evidence, training roster, SAT record and certificate. The Technical information index tracks the 60 source items.','For each expected file record its number, revision, equipment, author and review date. Flag a mismatch for the project manager.'],
    ['Record a gap','A source answer or an unsigned template does not establish acceptance. Keep the missing evidence and action owner visible until the supplied document matches the equipment.','Example · A schematic identifies an earlier model. Record the item as open, request a matching revision and retain the original reference.'],
    ['Check the final stage','Read the published status under Site acceptance & handover. SAT completion and signed handover must both be confirmed. Reading a manual cannot change either record.','If the two records disagree, send their references to the project manager for reconciliation. Leave the status unchanged.']
  ]]
}

// Keep each V1 topic in exactly one manual and in the exported register.
guides.splice(2,0,
  {id:'site',title:'Site planning manual',ref:'3.4–3.6, 4.1–4.6, 9.1–9.4',
    intro:'For facility leads, EHS reviewers and site engineers. Compare the preliminary space plan with the actual building and record every unresolved interface.',
    rows:[['Survey','Identify the site, equipment, revision and clearances.'],['Utility review','Reconcile the supplier interface list and local services.'],['Readiness','File the review evidence and assign unresolved work.']]},
  {id:'installation',title:'Installation manual',ref:'3.1–3.3',
    intro:'For installation supervisors and qualified contractors. Use this file to manage receipt, installation evidence and commissioning readiness alongside approved drawings and work instructions.',
    rows:[['Receipt','Reconcile modules, packing lists and discrepancies.'],['Installation','Record interface ownership and qualified inspections.'],['Transfer','Document open items and commissioning authority.']]})
const sections={orientation:[1,2,5,6],maintenance:[7,8],site:[3,4,9],installation:[3],handover:[10]}
const extras={orientation:[...shiftGuide,...stationGuide],maintenance:serviceGuide,site:siteChapters,installation:installChapters,handover:acceptance}
for(const file of guides){
  file.figure=planningFigures[file.id]
  file.records=records[file.id]
  file.chapters=[]
  if(walkthroughs[file.id]){
    const [title,steps]=walkthroughs[file.id]
    file.chapters.push({title,topics:steps.map(([title,body,assumption],i)=>({id:'Step '+(i+1),title,body,assumption,status:'Practice'}))})
  }
  for(const c of extras[file.id]){
    const station=c.title.match(/\bS0[124567]\b/)?.[0]
    file.chapters.push({...c,figure:station?stationFigures[station]:undefined})
  }
  for(const n of sections[file.id]){
    const rows=list.filter(([id])=>id.startsWith(n+'.')&&(n!==3||(file.id==='site'?Number(id)>=3.4:Number(id)<3.4)))
    file.chapters.push({title:'V1 · '+n+'   '+rows[0][1],topics:rows.map(([id,,title,status,body,assumption])=>({id,title,status,body,assumption}))})
  }
}
const bom={id:'bom',title:'Parts list · Service BOM',intro:'49 selected service items from engineering BOM r4, Standard column (Basic). Quantities are planned installed quantities. Verify each part against the machine tag and approved revision before ordering. These quantities do not specify stock levels.',
  rows:parts.map(p=>['S'+p.station+' · '+p.name,p.code+' · '+p.quantity+' '+p.unit+' · '+p.ref]),
  columns:['Station','Description','Reference code','Design quantity','Unit','BOM r4 reference','Review requirement','Equipment ID to verify','Confirmed part and revision','Actual count'],
  values:parts.map(p=>['S'+p.station,p.name,p.code,String(p.quantity),p.unit,p.ref,p.note,'','',''])}
const register={id:'register',title:'Technical information index',intro:'60 topics from Technical Information List V1. “Answered” describes a response in the source list. It does not establish document release, certification or applicability to this machine.',
  rows:list.map(([id,,topic,status])=>[id+'   '+topic,status]),columns:['Item ID','Request category','Information to be provided','Source status (V1)','Equipment revision to verify','Review notes'],values:list.map(row=>[...row.slice(0,4),'',''])}
const log={id:'log',title:'Maintenance log template',intro:'Blank worksheet. Keep a separate record for each equipment ID and station. Completed entries stay in your own copy.',
  columns:['Equipment ID','Station','Date','Work order','Service level','Observation','Procedure and revision','Assigned to','Interval and basis','Part reference','Completion evidence','Next due','Follow-up'],values:[]}
const forms={id:'records',title:'Field records · 10 templates',intro:'Copy one group of rows per record. Keep completed records in your controlled project file. This worksheet cannot authorize equipment operation or sign an acceptance.',
  columns:['Record type','Field','Entry','Evidence ID','Recorded by','Date'],
  rows:Object.values(records).flat().map(([title,...fields])=>[title,fields.join(' · ')]),
  values:Object.values(records).flat().flatMap(([title,...fields])=>fields.map(f=>[title,f,'','','','']))}
const files=[...guides,bom,register,log,forms]

export function library(){
  return {model:'3.0 Standard',files:files.map(({values,...file})=>file)}
}
const csv=rows=>'\uFEFF'+rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
export async function download(id){
  const file=files.find(f=>f.id===id)
  guard(file)
  const name='PV-30-Standard-'+file.id+'-v2'
  if(file.columns)return {name:name+'.csv',type:'text/csv',content:Buffer.from(csv([file.columns,...file.values])).toString('base64')}
  return {name:name+'.pdf',type:'application/pdf',content:await readFile(new URL('./sheets/'+name+'.pdf',import.meta.url),'base64')}
}
