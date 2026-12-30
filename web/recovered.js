import {outlets,present} from './recovery.js'

// Public display names only. Keep the PLC mass balance and the evidence
// for each material separate. Set photo to a reviewed sample image URL.
const catalog={
  junction:{name:'Junction boxes',title:'Recovered junction boxes',
    description:'Station 03 removes junction boxes from solar panels and collects them in this bag.'},
  frames:{name:'Aluminum frames',title:'Recovered aluminum frames',
    description:'Station 04 removes the aluminum frame and collects the rails on this cart.'},
  backsheet:{name:'Backsheet chips',title:'Backsheet chips',
    description:'At Station 05, both the filter and cyclone bags collect backsheet chips.'},
  eva:{name:'EVA',title:'Recovered EVA',
    description:'At Station 06, the filter bag collects EVA from the panel’s encapsulant layer.'},
  powder:{name:'Cell powder',title:'Solar cell powder',
    description:'At Station 06, the cyclone bag collects powder from the solar cell layer.'},
  glass:{name:'Glass',title:'Recovered glass',
    description:'The outfeed platform at Station 07 stacks glass sheets after milling.'}
}
// Same order as the seven recovery outlets. Both first-pass bags share one card.
const keys=['junction','frames','backsheet','backsheet','powder','eva','glass']
export function materialFor(index,plan){
  const key=keys[index]
  if(!key||!present(index,plan))return
  const item={...catalog[key],key,station:outlets[index].station,index}
  if(plan==='Economic'){
    if(key==='backsheet')item.description='For intact panels, Station 05 collects backsheet chips and EVA together. For broken panels, it removes only the backsheet.'
    if(key==='glass'){
      item.title='Glass in intact panels'
      item.description='On the Economic line, intact panels leave with the cell layer still attached. Broken panels go to a shredder.'
    }
  }
  return item
}
export function materialList(plan){
  return keys.flatMap((key,i)=>{
    const item=materialFor(i,plan)
    return item&&keys.indexOf(key)===i?[item]:[]
  })
}
