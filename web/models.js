// Keep the original layout and inquiry keys separate from the visitor-facing names.
// FAQ v1.1 and the 2.3 design manual rate the three 3.0 lines at one standard 60-cell panel per minute.
// Omit unconfirmed ratings. Simulator timing and Quick Estimate are not model specifications.
// Estimated framed-panel ranges (mm) from the frame-removal geometry.
const panels30={length:[1550,2250],width:[982,1100]}
export const models=[
  {version:'2.2',panelRange:{length:[1604,2199],width:[965,1079]},plan:'Premium',label:'Premium',ratedPanelsPerHour:60},
  {version:'3.0',panelRange:panels30,plan:'Premium',label:'Premium',ratedPanelsPerHour:60},
  {version:'3.0',panelRange:panels30,plan:'Basic',label:'Standard',ratedPanelsPerHour:60},
  {version:'3.0',panelRange:panels30,plan:'Economic',label:'Economic',ratedPanelsPerHour:60}
]

// PV Circulator 2.3 design manual, version comparison. Shredding is downstream.
export const economicProcess={
  preparation:'Remove junction boxes before loading. The line weighs each panel and checks its length before frame removal.',
  intact:'For intact panels, a single mill removes the backsheet and EVA together with the cells, leaving a small allowance above the glass.',
  broken:'For broken panels, the mill removes only the backsheet. The panels then go to a shredder.'
}

const defaultModel=models.find(m=>m.version==='3.0'&&m.plan==='Basic')

export function modelFor({plan,version}={}){
  return models.find(m=>m.plan===plan&&m.version===version)
    ??models.find(m=>m.plan===plan)??defaultModel
}

export function modelName(config){
  const {version,label}=modelFor(config)
  return version+' '+label+(config.plus?' + PLUS':'')
}
