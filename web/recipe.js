import {$,api} from './ui.js'

// Bind the draft to the open dialog only. Closing it discards unsaved changes.
export function bindModel(initial,validate){
  const search=$('panel-query'),picker=$('panel-model'),note=$('panel-info'),mass=$('feed-mass')
  let chosen=initial,timer,sequence=0,rows=[]
  function describe(){
    if(!chosen){
      note.textContent='Custom panel · Enter the weight below.'
      return
    }
    const {length,width,construction,estimatedSize,verified,kg}=chosen
    const weight=mass.valueAsNumber!==kg?'Custom weight':verified?'Verified weight':'Estimated weight'
    note.textContent=[(estimatedSize?'≈ ':'')+length+' × '+width+' mm',construction!=='unknown'&&construction,weight].filter(Boolean).join(' · ')
  }
  function choices(results){
    rows=chosen?[chosen,...results.filter(m=>m.id!==chosen.id)]:results
    picker.replaceChildren(new Option('Custom panel',''))
    for(const m of rows)picker.add(new Option(m.model+' · '+m.manufacturer+' · '+m.watts+' W',m.id))
    picker.value=chosen?.id||''
  }
  async function load(){
    const q=search.value.trim(),request=++sequence
    const hint=$('panel-results')
    hint.textContent='Searching…'
    try{
      const {models}=await api('panels',{q})
      if(!picker.isConnected||request!==sequence)return
      choices(models)
      hint.textContent=q?(models.length===0?'No matches':models.length===30?'Top 30 matches':models.length+' found'):''
    }catch{
      if(picker.isConnected&&request===sequence)hint.textContent='Catalog unavailable'
    }
  }
  search.oninput=()=>{
    sequence++
    clearTimeout(timer)
    timer=setTimeout(()=>{if(search.isConnected)load()},250)
  }
  picker.onchange=()=>{
    chosen=rows.find(m=>m.id===picker.value)||null
    if(chosen)mass.value=chosen.kg
    describe()
    validate()
  }
  mass.oninput=describe
  choices([])
  describe()
  load()
  return ()=>chosen
}
