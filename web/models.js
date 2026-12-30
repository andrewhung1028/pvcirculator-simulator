// Keep the original layout and inquiry keys separate from the visitor-facing names.
export const models=[
  {version:'2.2',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Basic',label:'Standard'},
  {version:'3.0',plan:'Economic',label:'Economic'}
]

// PV Circulator 2.3 design manual, version comparison. Shredding is downstream.
export const economicProcess={
  preparation:'Remove junction boxes before loading. The line measures length and width, then removes the frame.',
  intact:'For intact panels, a single mill collects the backsheet and EVA together.',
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
