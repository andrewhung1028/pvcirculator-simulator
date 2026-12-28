// Keep the original layout and inquiry keys separate from the visitor-facing names.
export const models=[
  {version:'2.2',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Premium',label:'Premium'},
  {version:'3.0',plan:'Basic',label:'Standard'},
  {version:'3.0',plan:'Economic',label:'Economic'}
]

export function modelFor({plan,version}){
  return models.find(m=>m.plan===plan&&m.version===version)
    ??models.find(m=>m.plan===plan)??models[0]
}

export function modelName(config){
  const {version,label}=modelFor(config)
  return version+' '+label+(config.plus?' + PLUS':'')
}
