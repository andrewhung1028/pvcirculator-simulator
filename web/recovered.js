import {outlets,present} from './recovery.js'

// Public display names only. Keep the PLC mass balance and the evidence
// for each material separate. Photos are examples, not batch evidence.
const catalog={
  junction:{photo:'/sample-junction.webp',name:'Junction boxes',title:'Recovered junction boxes',
    description:'Station 03 removes junction boxes from solar panels and collects them in this bag.'},
  frames:{photo:'/sample-frames.webp',name:'Aluminum frames',title:'Recovered aluminum frames',
    description:'Station 04 removes the aluminum frame and collects the rails on this cart.'},
  backsheet:{photo:'/sample-backsheet.webp',name:'Backsheet chips',title:'Backsheet chips',
    description:'At Station 05, both the filter and cyclone bags collect backsheet chips.'},
  eva:{photo:'/sample-eva.webp',name:'EVA',title:'Recovered EVA',
    description:'At Station 06, the filter bag collects EVA from the panel’s encapsulant layer.'},
  powder:{photo:'/sample-powder.webp',name:'Cell powder',title:'Solar cell powder',
    description:'At Station 06, the cyclone bag collects powder from the solar cell layer.'},
  glass:{photo:'/sample-glass.webp',name:'Glass',title:'Recovered glass',
    description:'The outfeed platform at Station 07 stacks glass sheets after milling.'}
}
// Same order as the seven recovery outlets. Both first-pass bags share one card.
const keys=['junction','frames','backsheet','backsheet','powder','eva','glass']
export function materialFor(index,plan){
  const key=keys[index]
  if(!key||!present(index,plan))return
  const item={...catalog[key],key,station:outlets[index].station,index}
  if(plan==='Economic'){
    if(key==='backsheet'){
      item.name=item.title='Mixed milling output'
      item.description='Station 05 removes the backsheet and EVA together with the cells on intact panels. On broken panels it removes only the backsheet.'
    }
    if(key==='glass'){
      item.title='Glass in intact panels'
      item.description='The single pass removes the cells from intact panels and leaves a thin allowance above the glass. Broken panels go to a shredder.'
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
