import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Shared body finishes for the autonomous and walk-behind carriers.
export const carrierFinish={
  yellow:[0xffbd00,.19,.32],gold:[0xffce13,.2,.34],
  black:[0x171b21,.2,.4],trim:[0x343b41,.48,.34],
  rubber:[0x0e1013,.04,.76]
}

// A display model of the driverless pallet carrier. The load faces -Z.
// Only the fork carriage follows the lift coordinate. The wheels stay on the floor.
export function createAGV({lowMast=false}={}){
  // S01 fit envelope below the open door stay. Only shorten the upright
  // sections, retaining the scanner, fork and chassis dimensions.
  const drop=lowMast?.418:0
  const chassis=new T.Group(),carriage=new T.Group()
  chassis.add(carriage)
  const components=new Map()
  function paint(color,metalness=.2,roughness=.4,emissive=0){
    return new T.MeshStandardMaterial({color,metalness,roughness,emissive})
  }
  const yellow=paint(...carrierFinish.yellow),gold=paint(...carrierFinish.gold)
  const black=paint(...carrierFinish.black),rubber=paint(...carrierFinish.rubber)
  const trim=paint(...carrierFinish.trim),steel=paint(0x84919b,.74,.29)
  const lens=paint(0x0b2636,.68,.14),glass=paint(0x17252d,.2,.14)
  const red=paint(0xe22116,.18,.34,0x7d0906),amber=paint(0xffc85e,.14,.21,0xff9300)
  const cyan=paint(0x5ec3d6,.17,.2,0x1f899e)
  function add(parent,mat,g,x,y,z,rotation){
    if(!components.has(parent))components.set(parent,new Map())
    const materials=components.get(parent)
    if(!materials.has(mat))materials.set(mat,[])
    if(rotation)g.rotateX(rotation)
    const geo=g.index?g.toNonIndexed():g
    geo.deleteAttribute('uv')
    materials.get(mat).push(geo.translate(x,y,z))
  }
  const box=(mat,x,y,z,w,h,d,r=.005,angle=0,parent=chassis)=>{
    add(parent,mat,new RoundedBoxGeometry(w,h,d,2,r),x,y,z,angle)
  }
  const drum=(mat,x,y,z,r,h,angle=0)=>add(chassis,mat,new T.CylinderGeometry(r,r,h,40),x,y,z,angle)
  // Crown the front sheet, chamfer the shoulders and leave a flat back for the lift.
  function cover(mat,y,h,w,d,bevel){
    const path=new T.Shape()
    path.moveTo(-w,.035);path.lineTo(w,.035);path.lineTo(w,d-.155)
    path.lineTo(w-.077,d-.05)
    path.quadraticCurveTo(0,d+.047,-w+.077,d-.05)
    path.lineTo(-w,d-.155);path.closePath()
    const g=new T.ExtrudeGeometry(path,{depth:h-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:24})
    add(chassis,mat,g.rotateX(Math.PI/2),0,y+h-bevel,0)
  }
  cover(rubber,.027,.047,.392,.705,.01)
  cover(black,.074,.071,.388,.693,.008)
  cover(yellow,.145,.92,.369,.667,.014)
  cover(gold,.155,.125,.371,.669,.014)
  cover(black,1.065,.074,.379,.68,.009)
  cover(trim,1.139,.062,.361,.653,.012)
  cover(black,1.201,.04,.334,.592,.012)
  box(gold,0,.841,.663,.287,.466,.044,.02)
  box(black,0,.85,.68,.247,.435,.03,.014)
  box(trim,0,.828,.697,.212,.349,.009,.004)
  box(rubber,0,.092,.694,.4,.041,.025)
  box(lens,0,.086,.708,.182,.032,.012)
  for(const s of [-1,1]){
    add(chassis,rubber,new T.CylinderGeometry(.099,.099,.079,32).rotateZ(Math.PI/2),s*.274,.099,.366)
    box(black,s*.362,.668,.072,.074,1.228,.143,.012)
    box(trim,s*.384,.682,.34,.004,.646,.267,.002)
    box(yellow,s*.388,.682,.34,.005,.628,.25,.002)
    box(black,s*.395,.745,.254,.016,.169,.024)
    for(const y of [.398,.964]){
      for(const z of [.242,.436])add(chassis,steel,new T.CylinderGeometry(.008,.008,.005,8).rotateZ(Math.PI/2),s*.392,y,z)
    }
    box(black,s*.398,.227,.105,.045,.124,.137,.008)
    for(const y of [.19,.225,.26])box(amber,s*.422,y,.106,.006,.017,.107,.002)
    box(black,s*.367,.093,.42,.082,.062,.39)
    for(const y of [.204,.239,.274])box(black,s*.387,y,.446,.012,.013,.124)
    box(black,s*.312,1.277,.164,.039,.032,.179,.009)
    for(const z of [.093,.234])box(black,s*.312,1.248,z,.038,.07,.031)
    drum(black,s*.308,1.213,.432,.039,.036)
    drum(red,s*.308,1.239,.432,.032,.027)
    // Twin uprights, cable guides and linear reflectors.
    box(black,s*.135,1.676-drop/2,.185,.049,.941-drop,.083,.006)
    box(trim,s*.135,1.718-drop/2,.23,.031,.763-drop,.008)
    box(steel,s*.161,1.748-drop/2,.18,.004,.482-drop,.038,.002)
    box(black,s*.135,2.045-drop,.179,.064,.155,.103)
    box(black,s*.309,.677,.024,.05,1.152,.046)
    box(steel,s*.309,.699,-.001,.024,.968,.005)
    // Slim forks enter the two inner openings of the existing pallet.
    const x=s*.175
    box(black,x,.358,-.591,.114,.033,1.17,.009,0,carriage)
    box(trim,x,.373,-.595,.104,.005,1.13,.002,0,carriage)
    box(rubber,x,.355,-1.166,.109,.024,.051,.009,0,carriage)
    box(black,x,.581,-.012,.114,.467,.056,.009,0,carriage)
  }
  box(black,0,.408,.016,.68,.154,.037,.006,0,carriage)
  box(trim,0,.769,.016,.68,.078,.04,.005,0,carriage)
  // Tilted local screen with inset bezel and indicator lights.
  box(black,0,1.292,.372,.237,.182,.198,.018)
  box(trim,0,1.359,.426,.269,.212,.06,.012,-.35)
  box(black,0,1.359,.451,.25,.196,.024,.01,-.35)
  box(glass,0,1.364,.466,.219,.16,.01,.004,-.35)
  for(let j=0;j<3;j++)box(j?trim:cyan,(j-1)*.036,1.264,.507,.023,.008,.007,.002)
  box(black,0,2.084-drop,.186,.321,.121,.114)
  box(trim,0,2.127-drop,.188,.206,.054,.131)
  drum(black,0,2.176-drop,.192,.056,.069)
  drum(lens,0,2.219-drop,.192,.082,.037)
  drum(black,0,2.247-drop,.192,.103,.023)
  drum(trim,0,2.263-drop,.192,.093,.01)
  box(black,0,2.004-drop,.218,.105,.138,.121)
  box(trim,0,1.931-drop,.243,.132,.099,.106,.012,.34)
  drum(black,0,1.921-drop,.302,.045,.053,Math.PI/2-.34)
  drum(lens,0,1.911-drop,.33,.032,.013,Math.PI/2-.34)
  for(const [parent,materials] of components){
    for(const [mat,parts] of materials){
      const mesh=new T.Mesh(mergeGeometries(parts),mat)
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
    }
  }
  return {chassis,carriage}
}

export function placeAGV(vehicle,keys,grid,at){
  const {chassis,carriage}=vehicle
  let i=0
  while(i+1<keys.length&&keys[i+1][0]<=at)i++
  const a=keys[i],b=keys[i+1]
  chassis.visible=a.length===4
  if(!chassis.visible)return
  const u=b?.length===4?(at-a[0])/(b[0]-a[0]):0
  const value=j=>(u?a[j]+(b[j]-a[j])*u:a[j])/grid
  chassis.position.set(-8.649+value(1),-.12,2.941+value(3))
  carriage.position.y=value(2)
}
