// Original training diagrams. View geometry and layer thicknesses are schematic.
// No IDs, links or imported assets, so multiple copies can share an inline page.
const ink='#172e43', steel='#7894a6', mid='#9bb4c4', pale='#d8e4eb', light='#f4f8fa'
const yellow='#ffda18', glass='#d7f4f7', edge='#619da7'
const path=(d,fill='none',stroke=ink,width=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const rect=(x,y,w,h,fill,r=0,stroke=ink,width=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const dot=(x,y,r,fill=yellow)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="2"/>`
const text=(x,y,s,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, sans-serif" font-weight="bold" font-size="20" stroke="none" fill="${ink}">${s}</text>`
const draw=(description,items)=>`<svg viewBox="0 0 680 175" xmlns="http://www.w3.org/2000/svg" width="100%" role="img" aria-label="${description}" stroke-linejoin="round" stroke-linecap="round"><rect width="680" height="175" fill="white"/>${items}</svg>`
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const arrow=(x,y,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle})">${path('M0 -4h23v-7L38 0 23 11V4H0Z',yellow)}</g>`
const leader=(x,y,d)=>path('M'+x+' '+y+d,'none',steel,2)+dot(x,y,4)
function slab(x,y,w,h,dx,dy,top,front=pale,side=steel){
  return path(`M${x} ${y}l${dx} ${-dy}h${w}l${-dx} ${dy}Z`,top)+
    rect(x,y,w,h,front)+path(`M${x+w} ${y}l${dx} ${-dy}v${h}l${-dx} ${dy}Z`,side)
}
const stack=(x,y,w,n,clear=false)=>series(n,i=>slab(x,y-i*9,w,7,63,32,clear?glass:light,clear?'#bde8ed':pale,clear?edge:steel))
const glints=(x,y)=>path(`M${x} ${y}l30 -23m-15 23l15 -11m54 10l27 -21`,'none','white',5)

const infeed=draw('A lift presents the upper panel of a stack to the receiving conveyor.',
  path('M57 158h541','none',pale,3)+
  rect(75,130,37,24,steel)+rect(276,130,37,24,steel)+
  slab(61,132,267,12,67,33,mid,mid,steel)+
  stack(70,121,243,4)+slab(108,66,243,8,63,32,light,pale,steel)+
  path('M124 62l48 -24h220l-48 24Z','white',mid,1.8)+
  arrow(31,129,-90)+arrow(430,54)+
  rect(490,116,13,40,mid)+rect(630,116,13,40,mid)+
  slab(466,105,189,17,17,23,pale,mid,steel)+
  series(7,i=>dot(479+i*27,104,10,light)+dot(479+i*27,104,2.5,steel))+
  text(29,23,'Top panel')+leader(190,48,'L149 16H132')+
  text(474,60,'Receiver')+text(413,149,'Lift','end')+leader(315,138,'H370')
)

const measure=draw('S02 feeds one panel for weighing and a length check.',
  text(59,62,'Feed','middle')+arrow(43,85)+
  slab(138,110,309,14,96,47,mid,steel,ink)+
  slab(155,92,276,9,90,44,light,pale,mid)+
  path('M175 87l72 -35h253l-72 35Z','white',steel,1.6)+
  text(330,27,'Panel','middle')+leader(323,64,'V37')+
  path('M155 137v19m0 -9h91m94 0h91m0 -10v19M164 142l-9 5 9 5m258 -10l9 5 -9 5','none',ink,2)+
  text(293,154,'Length','middle')+
  leader(447,117,'H537L556 98')+
  rect(552,68,101,42,ink,6)+rect(559,74,87,30,yellow,3)+
  text(603,96,'kg','middle')+text(603,52,'Weight','middle')
)

const frame=draw('An unframed panel and four detached rails, two short and two long.',
  rect(209,45,260,86,light,3)+
  rect(218,54,242,68,'white',1,mid,1.6)+
  path('M209 19h260l-12 12H221Z',pale)+path('M209 157h260l-12 -12H221Z',pale)+
  path('M171 40l12 13v70l-12 13Z',mid)+path('M507 40l-12 13v70l12 13Z',mid)+
  arrow(233,88,180)+arrow(445,88)+arrow(278,69,-90)+arrow(400,107,90)+
  text(339,95,'Panel','middle')+
  text(17,95,'Short rail')+leader(177,88,'H114')+
  text(533,32,'Long rail')+leader(438,25,'H523')
)

const cutter=(x,y)=>`<g transform="translate(${x} ${y})">`+
  rect(-19,-70,38,33,steel)+rect(-33,-65,66,23,pale,4)+
  path('M-27 -42h54l-5 13h-44Z',mid)+rect(-51,-29,102,21,mid,3)+
  series(6,i=>path(`M${-49+i*17} -21h13l-4 20h-13Z`,light))+
  path('M-58 -53c-32 14 19 24 88 11m-8 -5 8 5 -8 7','none',ink,2.5)+'</g>'
function milling(second){
  const level=second?110:74
  const cellStart=second?341:99
  return draw(second?'Milling II section showing a removed cell layer and the remaining film on glass.':'Milling I section showing backsheet removal above the cell layer.',
    rect(99,119,463,22,glass,1)+
    path('M124 136l14 -12m-2 12l14 -12m183 12l14 -12m-2 12l14 -12','none','white',4)+
    rect(99,110,463,9,second?yellow:pale)+
    rect(cellStart,74,562-cellStart,36,pale)+
    series(second?4:8,i=>rect(cellStart+4+i*(second?55:58),84,second?47:50,14,second?yellow:steel,1,ink,1.6))+
    (second?'':rect(341,57,221,17,yellow))+
    cutter(289,level)+
    series(4,i=>path(`M${350+i*13} ${level-(second?50:28)-i*6}l5 -5 6 3 -4 5Z`,yellow,ink,1.5))+
    (second?text(24,61,'Residual film')+leader(157,114,'V72H105')+
      text(457,47,'Cell layer')+leader(534,91,'V55'):
      text(21,47,'Cell layer')+leader(131,91,'V60H75')+
      text(442,32,'Backsheet')+leader(496,65,'V40'))+
    text(572,137,'Glass')+text(330,164,'Cross-section · not to scale','middle')
  )
}
const outfeed=draw('Separated glass settles on the receiving stack for weighing and identification.',
  path('M89 158H609','none',pale,3)+
  rect(204,134,31,21,steel)+rect(394,134,31,21,steel)+
  slab(176,129,270,13,70,34,mid,mid,steel)+
  stack(188,119,240,4,true)+glints(240,88)+
  slab(165,52,240,7,63,32,glass,'#bde8ed',edge)+glints(222,48)+
  text(18,30,'Glass')+leader(207,42,'H116L101 23H81')+
  text(18,115,'Stack')+leader(221,109,'H82')+
  arrow(519,23,90)+
  rect(553,96,12,61,mid)+rect(515,76,101,42,ink,6)+rect(522,82,87,30,yellow,3)+
  text(565,104,'kg','middle')+text(549,54,'Scale')
)

export const stationFigures={S01:infeed,S02:measure,S04:frame,S05:milling(false),S06:milling(true),S07:outfeed}
