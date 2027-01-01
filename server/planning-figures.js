// Original explanatory figures. Nothing in the interface sketch locates a connection.
const navy='#173248', steel='#7390a5', blue='#a8c3d2', pale='#dde9ef', white='#fff', gold='#ffda18', aqua='#c6e9ef'
const path=(d,fill='none',stroke=navy,width=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const box=(x,y,w,h,fill=white,r=0,stroke=navy,width=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const circle=(x,y,r,fill=white,stroke=navy,width=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const label=(x,y,msg,size=19,color=navy,weight=700,align='middle')=>`<text x="${x}" y="${y}" font-family="Arial, sans-serif" text-anchor="${align}" font-size="${size}" font-weight="${weight}" fill="${color}">${msg}</text>`
const place=(x,y,body,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle})">${body}</g>`
const fig=(title,body)=>`<svg viewBox="0 0 680 220" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}" stroke-linecap="round" stroke-linejoin="round"><rect width="680" height="220" fill="white"/>${body}</svg>`
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const tip=(x,y,angle=0)=>place(x,y,path('M0 0l-9 -5v10Z',navy,navy,1.5),angle)
const arrow=(x,y,len)=>path(`M${x} ${y}h${len-4}`,'none',navy,2.5)+tip(x+len,y)
const rail=(w=66)=>box(-w/2,19,w,8,blue,2)+repeat(5,i=>circle(-24+i*12,20,4,white))
const head=path('M-10 -17H10V-4H17V4H-17V-4H-10Z',blue)+path('M-10 -4H10M-10 0H10')
const icons=[
  repeat(4,i=>box(-27,9-8*i,54,6,i===3?gold:i%2?blue:pale,1)),
  path('M-24 16V-16H24V16H17V-10H-17V16Z',blue)+path('M0 -9L-15 9H15Z',gold,'#dba600',1.5)+box(-28,10,56,5,pale),
  box(-18,-10,36,23,pale,1)+path('M-29 -13V16M29 -13V16M-20 -19H20M-20 19H20','none',navy,4)+rectLine(),
  head+box(-28,10,56,6,pale)+box(-2,5,30,5,gold),
  head+box(-28,12,56,4,aqua)+box(-2,5,30,7,gold)+path('M7 6v5m10 -5v5'),
  repeat(3,i=>box(-26,8-i*9,52,7,aqua,1))+path('M-15 -6l4 -3m12 3 4 -3m6 3 4 -3','none',white,2.5)
]
function rectLine(){return path('M-29 -13V16M29 -13V16M-20 -19H20M-20 19H20','none',gold,2)}
const names=['Infeed','Measure','Frame','Mill I','Mill II','Outfeed']
const outputs=['','','Rails','Backsheet','Cell mix','Glass']
const orientation=fig('The six Standard stations and their output streams. Junction boxes are removed upstream.',
  names.map((name,i)=>place(60+i*112,70,
    box(-23,-62,46,28,navy,5)+label(0,-41,['01','02','04','05','06','07'][i],20,white)+
    rail()+place(0,i===2?-6:0,icons[i])+label(0,54,name,19)+(i<5?arrow(38,5,35):'')+
    (i>1?path('M0 64v26')+tip(0,90,90)+box(-52,97,104,39,i===5?aqua:pale,5,'none')+label(0,123,outputs[i],18):'')
  )).join('')+
  label(17,171,'Junction boxes',18,navy,700,'start')+
  label(17,195,'removed upstream',18,navy,500,'start')
)

const sheet=(x,y)=>place(x,y,path('M-19 -23H8L20 -10V23H-19Z',white)+path('M8 -23V-10H20',pale)+path('M-10 -2H10M-10 6H10M-10 14H4','none',steel,2.5))
const maintenance=fig('Record the symptom and create a work order. Review the evidence and either follow up or close the record.',
  box(9,21,125,97,pale,8,'none')+
  path('M70 33L95 74H45Z',gold)+path('M70 46V59m0 7v1','none',navy,4)+label(71,102,'Symptom')+
  arrow(140,69,29)+box(176,21,132,97,pale,8,'none')+sheet(242,55)+label(242,102,'Work order')+
  arrow(314,69,34)+path('M437 6L525 69 437 132 349 69Z',gold)+label(437,64,'Review')+label(437,86,'passed?')+
  label(540,52,'Yes',17)+arrow(528,69,27)+box(560,21,111,97,pale,8,'none')+
  circle(615,54,21,aqua)+path('M604 54l8 8 15 -17','none',navy,4)+label(615,102,'Close job')+
  path('M437 132v28H243v-35')+tip(243,122,-90)+label(462,153,'No',17)+
  box(259,145,162,30,white,0,'none')+label(340,166,'Follow up',18)+
  label(340,205,'Return to service requires separate site authorization.',19)
)

const dim=(x,y,len,txt,space,angle=0)=>place(x,y,
  path(`M0 -6v12M${len} -6v12M0 0H${(len-space)/2}M${(len+space)/2} 0H${len}`,'none',navy,1.7)+
  tip(0,0,180)+tip(len,0)+label(len/2,6,txt,19),angle)
const site=fig('Preliminary plan. A 17.2 by 3.69 metre machine with a planning margin of 1.5 metres on each side. Junction boxes removed upstream.',
  // 22 drawing units per metre. Both rectangles use the same scale.
  box(121,36,444.4,147.18,'#fff5c1',0,'none')+
  '<g stroke-dasharray="6 5">'+box(121,36,444.4,147.18,'none',0,steel,1.8)+'</g>'+
  dim(121,17,444.4,'20.2 m',81)+dim(590,183.18,147.18,'6.69 m',79,-90)+
  box(154,69,378.4,81.18,pale,1)+
  label(343,100,'Machine · 17.2 × 3.69 m',21)+
  label(343,128,'Preliminary footprint',18,navy,500)+
  label(343,59,'1.5 m on each side',18)+
  path('M210 36v33')+tip(210,36,-90)+tip(210,69,90)+
  arrow(63,110,73)+label(55,93,'Infeed',18)+
  label(343,206,'Planning envelope · Junction boxes removed upstream',18)
)

// The central section is illustrative. Utilities are grouped by service,
// with no pipe, cable routing, terminal positions or specified load.
const installation=fig('Conceptual interface review. Power, air, cooling and extraction are shown by category only.',
  box(207,16,268,160,'#f4f8fa',10,'none')+
  path('M240 149V38H440V149H424V55H256V149Z',blue)+
  path('M312 55V67L287 91H393L368 67V55Z',pale)+
  path('M342 38V20H391V7H321V38Z',blue)+
  path('M341 69V80m-16 -11v11m32 -11v11','none',steel,3)+
  box(221,99,238,8,gold,1)+box(224,110,232,24,blue,2)+
  repeat(9,i=>circle(237+i*26,119,9,white)+circle(237+i*26,119,2.5,steel,navy,1))+
  box(223,149,234,10,pale)+path('M214 161H466','none',steel)+
  circle(37,53,25,gold)+path('M39 33L24 56H35L31 72L50 48H39Z',navy)+
  label(73,60,'Power',20,navy,700,'start')+
  circle(37,125,25,pale)+path('M20 119h24a6 6 0 1 0 -6 -6M20 126h31M25 133h14a5 5 0 1 1 -5 5','none',navy,2.5)+
  label(73,132,'Air',20,navy,700,'start')+
  circle(514,53,25,pale)+repeat(3,i=>place(514,53,path('M2 -4Q3 -23 16 -12Q22 -2 4 1Z',steel),i*120))+circle(514,53,4,white)+
  label(551,60,'Extraction',20,navy,700,'start')+
  circle(514,125,25,aqua)+repeat(6,i=>place(514,125,path('M0 0V-17M-5 -12L0 -8L5 -12'),60*i))+
  label(551,132,'Cooling',20,navy,700,'start')+
  label(340,204,'Service categories only · Refer to approved connection drawings',18)
)

const handover=fig('After factory acceptance and installation, both completed site acceptance and a signed handover record are required.',
  box(12,22,117,83,pale,7,'none')+
  path('M49 66V42L64 49V42L80 49V33H91V66Z',white)+path('M58 57h5m8 0h5m8 0h2','none',steel,3)+
  label(70,92,'FAT',20)+arrow(136,65,34)+
  box(176,22,141,83,pale,7,'none')+
  path('M220 67V40H274V67H264V49H230V67Z',blue)+path('M207 67H286','none',navy,3)+
  label(247,92,'Installation')+arrow(324,65,31)+
  box(363,8,299,113,'#fff8d1',9,'#dfba14',1.5)+
  label(514,34,'SAT completed',20)+
  path('M376 61H482M545 61H649','none','#d8bb52',1.8)+
  box(486,46,54,29,gold,5,'none')+label(513,67,'AND',18)+
  label(514,101,'Signed handover record',20)+
  path('M513 122V151')+tip(513,152,90)+
  box(363,158,299,51,navy,7,'none')+label(513,190,'After handover',21,white)+
  label(163,168,'Both records required',20)+
  label(163,194,'Missing either? Keep open.',18,navy,500)
)

export const planningFigures={orientation,maintenance,installation,site,handover}
