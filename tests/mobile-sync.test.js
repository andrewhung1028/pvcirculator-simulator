import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewSync} from '../web/mobile/s05-sync.js'
import {syncAt,progressAt,starts} from '../web/mobile/cycle.js'
import {poseAt} from '../web/mobile/motion.js'
const ids={PanelID:7,MillID:7,AcceptedID:7,EventID:7,InspectionID:7}
const valid={...ids,Length_mm:1617,MotorRPM:600,Stroke_mm:700,TailDetected:false,
 DataValid:true, GuardQualified:true,PathClear:true,SupportValid:true,NoBreakage:true,NoFault:true,
 EncoderValid:true,DustAOK:true,DustBOK:true,ColdFlowOK:true,ColdTempOK:true,ReturnTempOK:true,
 Mill2Ready:true,CombHome:true,NipReady:true,CutValid:true,EntrySeen:true,EntryWindowOK:true,
 BackRollSupported:true,BrushHeightOK:true,NipBothOK:true,NipTaken:true,SpeedMatch:true,
 TailValid:true,TailWindowOK:true,AllToolsBack:true,AllZero:true,QualityOK:true,MassValid:true,
 ClampsOpen:true,VacuumReleased:true,ResumeReviewed:true,RestartPathOK:true,Mill2Clear:true}
function check(phase,overrides={}){
 const stopped=phase===50||phase===60
 return reviewSync(phase,{...valid,LineMoving:!stopped,BrushRunning:true,Mill2Stopped:stopped,NipStopped:stopped,
    BrushContactOK:phase>=30&&!stopped,BrushClearBoth:phase<30||stopped,TailDetected:phase===50,...overrides})
}
test('G3: two stations, single sheet. Stay synced until measured trailing edge',()=>{
 const route=[10,20,30,40,45,45,50,60,70,80,80]
 for(const [i,k] of route.slice(0,-1).entries()){
   const r=check(k,i===5?{TailDetected:true,Stroke_mm:1567}:{})
   assert.equal(r.next,route[i+1]);assert.equal(r.blocked,false)
   assert.equal(r.complete,k===80)
 }
 assert.equal(check(45,{Stroke_mm:1489.9}).speed.toFixed(2),'38.94')
 assert.equal(check(45,{Stroke_mm:1490}).speed.toFixed(2),'44.51')
 for(const v of [NaN,Infinity,-1,1567])assert.ok(check(45,{Stroke_mm:v}).blocked)
 for(const v of [{TailValid:false},{TailWindowOK:false}])assert.ok(check(45,{TailDetected:true,...v}).blocked)
})
test('No reuse of previous panel or incomplete air, extraction and release confirmations',()=>{
 for(const k of [10,20,30,40,45,50,60,70,80]){
   for(const id of ['AcceptedID','EventID','MillID',...(k>=60?['InspectionID']:[])]){
     assert.ok(check(k,{[id]:8}).blocked)
   }
   for(const key of ['GuardQualified','SupportValid','ColdFlowOK','ColdTempOK','ReturnTempOK','DustAOK','DustBOK','EncoderValid','NoBreakage','NoFault']){
     assert.ok(check(k,{[key]:false}).blocked)
   }
 }
 for(const [k,list] of [[10,['CombHome','NipReady']],[20,['EntrySeen','EntryWindowOK']],[30,['BrushRunning','BackRollSupported','BrushHeightOK']],[40,['NipBothOK','NipTaken','SpeedMatch']],[45,['SpeedMatch','BrushContactOK']],[50,['Mill2Stopped','NipStopped','BrushClearBoth']],[60,['AllZero','AllToolsBack','QualityOK','MassValid','VacuumReleased']],[70,['ResumeReviewed','RestartPathOK']],[80,['Mill2Clear']]])
   for(const key of list)assert.ok(check(k,{[key]:false}).blocked,key)
})
test('Playback follows the actual G3 roller, brush and nip order, holds and resumes without a jump',()=>{
 const sheet=p=>poseAt(p).x
 const millTime=t=>progressAt(starts[4]+t)
 for(const t of [21.5,26.5,30.5,38.5,59.4,60.88]){
   const p=millTime(t)
   assert.ok(Math.abs((sheet(p)+.032)*1000-syncAt(p).mm)<1e-6)
 }
 for(const t of [61.5,62.5,64.5,65.5,65.64]){
   const p=millTime(t)
   assert.ok(Math.abs(sheet(p)-1.535)<1e-6)
   assert.equal(syncAt(p).speed,0)
   assert.equal(poseAt(p).brushLift,1)
 }
 assert.ok(Math.abs(sheet(5)-sheet(5-1e-9))<1e-7)
 assert.ok(sheet(5)>1.535&&sheet(5)<1.8695)
 assert.ok(syncAt(progressAt(starts[5]+3.7)).label.includes('Tail clear of brush'))
 assert.equal(syncAt(6),null)
})
