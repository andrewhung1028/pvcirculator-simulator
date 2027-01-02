import {prepareBuffers,prepareShared} from './componentBuffers.js'

// One worker per cold desktop switch. The shared layer always arrives first
// here, even if the detail request finished first on the network.
let shared,motion,channels
self.onmessage=({data})=>{
  if(data.base){
    motion=data.motion
    channels=data.channels
    shared=prepareShared(data.base,motion)
    return
  }
  const result=prepareBuffers(shared,data.extra,motion,channels)
  self.postMessage(result.data,result.transfer)
}
