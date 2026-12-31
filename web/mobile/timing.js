// [presentation seconds, mechanical scene time] — shared by playback, seeking and export.
// Preserve every motion cue while allowing longer inspections and a slower final orbit.
const cues=[
 [0,0],[4,4],[16,16],[29.4,28.4],[31.5,30.5],[36.56,35.56],
 [38.2,37.16],[46.2,37.20],[51.04,42.04],[52.68,42.88],
 [57.72,47.92],[61.5,51.7],[65.35,55.55],[68.1,57.7],[70.34,59.34],
 [73.4,60.4],[74,61]
]
export const pusherPhase=t=>Math.max(0,Math.min(1,(t-37.16)/.04))
function convert(n,from){
 const to=1-from
 if(n<=0)return 0
 const i=cues.findIndex(a=>a[from]>n)
 if(i<0)return cues.at(-1)[to]
 const a=cues[i-1],b=cues[i]
 return a[to]+(b[to]-a[to])*(n-a[from])/(b[from]-a[from])
}
export const toScene=v=>convert(v,0),toSeconds=t=>convert(t,1),runTime=cues.at(-1)[0]
