// Offline phase review. Inputs are qualified, same-sheet observations.
import {feedProfile,atTravel} from './s04-feed.js'
const common=["DataValid", "GuardQualified", "PathClear", "SupportValid", "NoBreakage", "NoFault", "EncoderValid", "DustAOK", "DustBOK", "ColdFlowOK", "ColdTempOK", "ReturnTempOK"]
const rules={
  "10": [
    "Mill2Ready",
    "BrushClearBoth",
    "CombHome",
    "NipReady"
  ],
  "20": [
    "CutValid",
    "LineMoving",
    "BrushRunning",
    "BrushClearBoth",
    "EntrySeen",
    "EntryWindowOK"
  ],
  "30": [
    "CutValid",
    "LineMoving",
    "BrushRunning",
    "EntrySeen",
    "BackRollSupported",
    "BrushHeightOK",
    "BrushContactOK"
  ],
  "40": [
    "CutValid",
    "LineMoving",
    "BrushRunning",
    "BrushContactOK",
    "BrushHeightOK",
    "EntrySeen",
    "NipBothOK",
    "NipTaken",
    "SpeedMatch"
  ],
  "45": [
    "NipBothOK",
    "NipTaken"
  ],
  "50": [
    "TailValid",
    "TailWindowOK",
    "Mill2Stopped",
    "NipStopped",
    "BrushClearBoth",
    "NipBothOK",
    "NipTaken"
  ],
  "60": [
    "Mill2Stopped",
    "NipStopped",
    "BrushClearBoth",
    "NipBothOK",
    "NipTaken",
    "AllToolsBack",
    "AllZero",
    "QualityOK",
    "MassValid",
    "ClampsOpen",
    "VacuumReleased"
  ],
  "70": [
    "NipTaken",
    "NipBothOK",
    "ResumeReviewed",
    "RestartPathOK",
    "BrushRunning",
    "LineMoving",
    "SpeedMatch",
    "BrushHeightOK",
    "BrushContactOK",
    "AllToolsBack",
    "AllZero",
    "QualityOK"
  ],
  "80": [
    "Mill2Clear",
    "NipTaken",
    "QualityOK",
    "AllToolsBack",
    "AllZero"
  ]
}
export function reviewSync(phase,f){
  const hold={next:phase,blocked:true,complete:false,speed:null}
  if(!Number.isInteger(phase)||!rules[phase]||!Number.isInteger(f.PanelID)||f.PanelID<=0||
     ![f.MillID,f.AcceptedID,f.EventID].every(id=>id===f.PanelID)||
     !Number.isFinite(f.Length_mm)||f.Length_mm<=613||!Number.isFinite(f.Stroke_mm)||f.Stroke_mm<0||
     !common.every(k=>f[k]===true)||!rules[phase].every(k=>f[k]===true))return hold
  const moving=phase>=20&&phase<=45&&!(phase===45&&f.TailDetected===true)
  if(phase===45){
    const signals=moving?['CutValid','LineMoving','SpeedMatch','BrushRunning','BrushHeightOK','BrushContactOK']:['TailValid','TailWindowOK']
    if(!signals.every(k=>f[k]===true))return hold
  }
  if(moving&&(!Number.isFinite(f.MotorRPM)||f.MotorRPM<=0||
     f.Stroke_mm>=f.Length_mm-50||f.TailDetected!==false))return hold
  if(phase===50&&f.TailDetected!==true)return hold
  if(phase>=60&&f.InspectionID!==f.PanelID)return hold
  const speed=moving?atTravel(feedProfile(f.Length_mm,f.MotorRPM),f.Stroke_mm).speed:null
  const next=phase===40?45:phase===45?(moving?45:50):Math.min(80,phase+10)
  return {next,blocked:false,complete:phase===80,speed}
}
