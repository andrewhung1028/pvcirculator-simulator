// Keep the original layout and inquiry keys separate from the visitor-facing names.
export const models=[
  {version:'2.2',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Basic',label:'Standard'},
  {version:'3.0',plan:'Economic',label:'Economic'}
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
