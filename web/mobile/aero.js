// Conventional day cab with integrated wheel arches. Local x starts at the trailer load face.
export function fairing(h,kit,colors){
 const {box,tube,plate,surface}=kit
 const {white,shell,bright,silver,frame,gun,black,seal,glass,amber,ice}=colors
 const xyz=([x,y,z])=>[x+h,y,z]
 const B=(m,x,y,z,...sizes)=>box(m,h+x,y,z,...sizes)
 const T=(m,a,b,r,n=14)=>tube(m,xyz(a),xyz(b),r,n)
 const L=(m,path,r,n=10)=>{for(let i=1;i<path.length;i++)T(m,path[i-1],path[i],r,n)}
 const P=(m,points,z)=>plate(m,points.map(([x,y])=>[x+h,y]),z)
 const clamp=u=>Math.max(0,Math.min(1,u))
 const curve=(m,rows,wrap=false)=>{
   const p=[],tri=[],w=rows[0].length
   for(let j=0;j<rows.length;j++){
     for(let i=0;i<w;i++){
       const a=p.length/3,b=a+(i+1===w?1-w:1)
       p.push(...xyz(rows[j][i]))
       if(j&&(wrap||i+1<w))tri.push(a-w,a,b,b,b-w,a-w)
     }
   }
   surface(m,p,tri)
 }
 // Corner cutting preserves the end points and makes the transitions tangent-continuous.
 function roundPath(row,passes=2){
   for(let k=0;k<passes;k++){
     const next=[row[0]]
     for(let i=1;i<row.length;i++){
       for(const f of [.25,.75])next.push(row[i].map((v,j)=>row[i-1][j]*(1-f)+v*f))
     }
     next.push(row.at(-1));row=next
   }
   return row
 }
 // A series of tangent rounded rectangles, with a separate top deflector.
 const loft=(m,rows)=>{
   const rings=rows.map(([y,back,front,half,r,rb=r])=>{
     const ring=[]
     for(let j=0;j<4;j++)for(let k=0;k<=9;k++){
       const a=(j+k/9)*Math.PI/2,near=j===0||j===3,rad=near?r:rb
       ring.push([(near?front-rad:back+rad)+rad*Math.cos(a),y,(j<2?1:-1)*(half-rad)+rad*Math.sin(a)])
     }
     return ring
   })
   curve(m,rings,true)
   for(const r of [rings[0],rings.at(-1)]){
     const idx=[],ctr=[r.reduce((sum,a)=>sum+a[0],0)/r.length,r[0][1],0]
     for(let k=0;k<r.length;k++)idx.push(r.length,k,(k+1)%r.length)
     surface(m,[...r,ctr].flatMap(xyz),idx)
   }
 }
 const sides=[-1,1]
 B(frame,2.47,1.055,0,2.30,.31,1.55,.061)
 B(silver,.52,1.021,0,1.42,.074,1.56,.015)
 // Low, cab-width rocker panels leave the cylindrical tanks exposed at the rear.
 for(const s of sides){
   const tank=(m,a,b,r)=>T(m,[a,.675,s*.871],[b,.675,s*.871],r,40)
   tank(silver,.245,1.837,.329)
   for(const a of [.256,1.806]){
     tank(bright,a-.019,a+.022,.333)
     tank(gun,a-.027,a+.025,.306)
   }
   for(const a of [.624,1.47]){
     tank(frame,a-.048,a+.048,.337);tank(bright,a-.024,a+.024,.342)
   }
   T(gun,[.97,.908,s*1.027],[.97,1.014,s*1.106],.073)
   B(white,2.696,.726,s*.983,1.90,.769,.415,.092)
   B(white,2.711,.399,s*1.137,1.872,.15,.167,.032)
   B(shell,2.72,.708,s*1.178,1.844,.448,.045,.022)
   for(const y of [.454,.80]){
     B(gun,2.99,y+.071,s*1.201,1.04,.152,.01,.004)
     B(bright,2.99,y,s*1.208,1.088,.047,.125,.013)
     for(let k=0;k<21;k++)B(frame,2.536+.045*k,y+.024,s*1.238,.022,.004,.033)
   }
   B(shell,2.68,1.066,s*1.161,1.816,.059,.07,.022)
 }
 loft(white,[[1.083,1.661,3.49,1.10,.19],[1.125,1.64,3.52,1.14,.18],[1.192,1.64,3.54,1.15,.175],
 [1.945,1.64,3.54,1.15,.175],[2.046,1.64,3.474,1.15,.17],[2.907,1.64,3.147,1.15,.19],
 [2.996,1.64,3.073,1.147,.194],[3.065,1.65,2.98,1.135,.207]])
 // Convex roof cap. The front sweeps continuously into a rounded crown and rolled shoulders.
 const roof=roundPath([
   [3.001,1.159,3.052,1.146,.297,.077],
   [3.102,1.159,2.987,1.151,.308,.077],
   [3.311,1.159,2.887,1.143,.344,.077],
   [3.654,1.159,2.714,1.122,.385,.08],
   [3.878,1.162,2.532,1.094,.42,.081],
   [4.017,1.166,2.312,1.041,.403,.096],
   [4.101,1.184,2.082,.943,.335,.114],
   [4.138,1.218,1.831,.785,.227,.139],
   [4.15,1.31,1.636,.518,.13,.11],
   [4.153,1.413,1.532,.233,.062,.048]
 ],3)
 loft(white,roof)
 for(const s of sides){
   const z=1.152*s
   P(white,[[1.155,1.143],[1.912,1.143],[1.912,3.033],[1.16,3.033]],z)
   P(shell,[[1.155,1.143],[1.206,1.143],[1.237,3.033],[1.16,3.033]],z+.003*s)
   B(white,1.20,2.085,1.126*s,.089,1.9,.079,.031)
   L(0x94a0a7,[[1.159,3.038,z+.004*s],[1.91,3.038,z+.004*s],[2.72,3.046,z-.019*s]],.005)
   L(0xc1c8cd,[[1.911,1.156,z+.004*s],[1.911,3.036,z+.004*s]],.005)
   // Side fairing mould line follows the actual surface rather than a flat extension.
   const lip=[]
   for(let k=0;k<=42;k++){
     const u=k/42,x=1.249+1.343*u,y=3.831-.678*u*u*(2.8-1.8*u)
     const i=roof.findIndex(v=>v[0]>y),a=roof[i-1],b=roof[i]
     const w=a[3]+(b[3]-a[3])*(y-a[0])/(b[0]-a[0])
     lip.push([x,y,s*(w+.001)])
   }
   L(0xc2cbd0,lip,.004,8)
   const seam=[[2.023,1.179],[2.003,1.216],[2.025,2.799],[2.062,2.915],[2.139,2.949],[2.939,2.949],[3.202,2.013],[3.181,1.193],[3.132,1.164],[2.023,1.179]]
   L(0x87949e,seam.map(([x,y])=>[x,y,s*1.151]),.0065)
   const cut=[[2.169,2.225],[2.174,2.766],[2.218,2.816],[2.943,2.874],[3.02,2.849],[3.264,2.10],[3.22,2.07],[2.222,2.132]]
   P(seal,cut,s*1.156)
   P(glass,cut.map(([x,y])=>[2.69+(x-2.69)*.94,2.45+(y-2.45)*.908]),s*1.161)
   P(0x263b49,[[2.233,2.728],[2.231,2.774],[2.917,2.827],[2.968,2.782]],s*1.163)
   L(black,[[2.974,2.108,s*1.168],[2.859,2.831,s*1.168]],.016)
   B(seal,2.252,1.367,s*1.155,.244,.095,.026,.012)
   B(frame,2.252,1.381,s*1.172,.18,.018,.023,.006)
   B(gun,1.852,1.38,s*1.162,.111,.097,.022,.009)
   for(const y of [1.294,1.904])B(silver,3.181,y,s*1.156,.044,.119,.02,.005)
   // Twin panes on a common aerodynamic mirror with the triangular base against the A pillar.
   B(seal,3.04,2.457,s*1.324,.172,.800,.25,.070)
   for(const y of [2.108,2.801]){
     T(seal,[3.16,y,s*1.122],[3.047,y,s*1.315],.035)
     T(frame,[2.785,y-.009,s*1.137],[3.046,y,s*1.311],.017)
   }
   B(glass,2.959,2.54,s*1.321,.015,.488,.195,.006)
   B(0x496072,2.958,2.203,s*1.321,.015,.131,.188,.006)
   B(0x1a242e,3.122,2.438,s*1.325,.025,.654,.178,.012)
 }
 // Compound windshield and visor. All edges follow the cab rake.
 const windshield=(y,z)=>3.509-(y-2.046)*.377-.068*(z/1.1)**4
 function screen(m,y0,y1,half,dx){
   curve(m,[y0,y0+.035,y1-.041,y1].map((y,i)=>Array.from({length:37},(_,k)=>{
      const z=(half-((i===0||i===3)?.033:0))*(k/18-1)
      return [windshield(y,z)+dx,y,z]
   })))
 }
 screen(seal,2.029,2.935,1.067,0)
 screen(0x315560,2.082,2.884,1.026,.007)
 screen(0x23394b,2.748,2.882,1.02,.011)
 for(const s of sides){
   const xy=(y,z)=>[windshield(y,z*s)+.024,y,z*s]
   T(black,xy(2.076,.943),xy(2.206,.48),.013)
   T(black,xy(2.241,.722),xy(2.177,.064),.013)
 }
 loft(shell,[[2.91,2.897,3.288,1.10,.16],[2.99,2.82,3.304,1.125,.17],[3.057,2.75,3.124,1.124,.20],[3.068,2.649,3.001,1.092,.188]])
 B(seal,3.228,2.902,0,.106,.034,1.974,.011)
 for(const z of [-.897,-.413,0,.413,.897])B(0xf6ae3c,3.302,2.971,z,.023,.026,.099,.009)
 // The hood crown, the upper fender and the wheel return are lofted along the chassis.
 const arch=x=>.506+Math.sqrt(Math.max(0,.562**2-(x-4.25)**2))
 const crown=x=>2.071-.119*(x-3.28)-.065*(x-3.28)**2-.010*(x-3.28)**3
 const face=z=>5.622-.078*(z/.955)**2
 const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
 const angle=u=>clamp((u-.717)/.283)*Math.PI/2
 const edge=u=>{
   const a=angle(u)
   const x=u<.717?3.29+2.225*u:4.8853+.635*Math.sin(a)
   const z=1.233-.492*(1-Math.cos(a))
   const y=1.123+.208*Math.exp(-((u-.411)**2)/.087)-.173*clamp((u-.411)/.589)**1.58
   return [x,y,z]
 }
 for(const s of sides){
   // A single surface from the crown to the wheel cutout and lamp shelf.
   curve(white,points(166,u=>{
     const x=3.29+2.225*u,y=crown(x),span=.945-.258*u
     const [xe,ye,w]=edge(u),low=Math.max(arch(x),.506+.164*clamp((u-.685)/.137))
     const pr=(f,b,z)=>[x+(xe-x)*f,b,z*s]
     const side=(f,b)=>pr(f,b,span+(w-span)*f)
     const shoulder=Math.min(.152,Math.max(.085,(y-ye)*.31))
     const tip=Math.min(.148,(ye-low)*.65)
     const blend=roundPath([
       pr(0,y,0),pr(0,y-.004,span*.42),pr(0,y-.022,span*.75),
       pr(0,y-.068,span*.936),pr(0,y-shoulder,span),
       side(.103,ye+(y-ye)*.369),side(.204,ye+.088),
       side(.372,ye+.078),side(.616,ye+.049),side(.846,ye+.006),
       side(.974,ye-tip*.36),side(1,ye-tip),side(1,low)
     ],2)
     return [...blend,pr(1,low-.003,w-.079)]
   }))
   const fender=points(104,u=>Math.PI*u)
   curve(white,fender.map(a=>roundPath([[.607,1.222],[.59,1.236],[.565,1.242],[.55,1.235],[.541,1.217],[.541,1.191]],2).map(([r,z])=>[4.25+r*Math.cos(a),.506+r*Math.sin(a),s*z])))
   curve(frame,fender.map(a=>[[.547,1.195],[.54,1.177],[.54,.789]].map(([r,z])=>[4.25+r*Math.cos(a),.506+r*Math.sin(a),s*z])))
   // Low swept inlet behind the front mirror. Its lower line follows the fender.
   function inlet(m,offset,scale){
     curve(m,points(38,u=>{
       const t=.374+.469*u,x=3.29+2.225*t,z=.945-.258*t
       const top=crown(x)-.163-.009*u,high=(.006+.124*Math.sin(u*Math.PI)**.78+.117*u**1.46)*scale
       return [0,.35,.71,1].map(v=>[x,top-high*v,s*(z+.036+.056*v+offset)])
     }))
   }
   inlet(0x20272d,.004,1)
   inlet(0x10191d,.007,.929)
   // Continuous light cluster follows the swept corner from the side to the grille.
   const ray=(t,f,bias)=>{
     const u=.584+.371*t,[x,y,z]=edge(u),a=angle(u)
     const hi=y-.101-.011*t
     const lo=hi-(hi-.754)*(1-(1-t)**2.1)
     const off=.004+bias-.009*(1-f)**3
     return [x+Math.sin(a)*off,hi*(1-f)+lo*f,(z+Math.cos(a)*off)*s]
   }
   function lens(m,start,end,lo,hi,d){
     curve(m,points(44,q=>points(5,v=>ray(start+q*(end-start),lo+v*(hi-lo),d))))
   }
   lens(seal,.001,1,0,1,.006)
   lens(0x5d7281,.096,.975,.066,.938,.011)
   lens(0x293c4a,.18,.968,.133,.696,.016)
   lens(0x9cb0c1,.385,.961,.204,.589,.021)
   lens(0xe2f5f9,.445,.967,.774,.864,.021)
   lens(0xbbd7e8,.337,.959,.18,.251,.024)
   for(const t of [.673,.839]){
     const [x,y,z]=ray(t,.448,.021),a=angle(.584+.371*t)
     const point=d=>[x+Math.sin(a)*d,y,z+s*Math.cos(a)*d]
     T(frame,point(-.015),point(.004),.046,22)
     T(ice,point(.005),point(.013),.031,22)
   }
   B(gun,4.966,.684,s*1.235,.211,.032,.008,.004,-.11)
   B(amber,4.956,.688,s*1.24,.161,.019,.009,.003,-.11)
   // Three-piece black hood mirrors with rising brackets and horizontal housings.
   const stalk=[[5.052,1.402,s*.746],[4.999,1.525,s*.802],[4.858,1.735,s*.956],[4.763,1.79,s*1.028],[4.548,1.796,s*1.153]]
   T(seal,stalk[0],stalk[2],.054,16)
   L(seal,stalk.slice(2),.039,14)
   B(seal,4.484,1.846,s*1.168,.209,.165,.221,.047)
   B(0x354455,4.378,1.848,s*1.168,.009,.134,.184,.004)
   // Raised centre crease and subtle return along the hood.
   L(0xd0d5d7,points(28,u=>[3.481+1.941*u,crown(3.481+1.941*u)-.009,s*(.61-.176*u)]),.006,6)
   const lower=points(48,u=>{
      const a=Math.PI*u/2
      return [4.825+.722*Math.sin(a),.955+.282*Math.cos(a)]
   })
   const outline=[[4.811,1.233],...lower,...points(33,u=>[face(.955*(1-u)),.955*(1-u)])]
   curve(white,outline.map(([x,z],j)=>{
     const a=clamp((j-1)/48)*Math.PI/2
     return [[.262,-.067],[.292,-.018],[.359,0],[.657,0],[.694,-.013],[.715,-.053],[.716,-.221]].map(([y,d])=>[x+Math.sin(a)*d,y,(z+Math.cos(a)*d)*s])
   }))
   L(0x66717b,outline.map(([x,z])=>[x,.67,z*s]),.006,7)
   for(const [m,r,off]of [[gun,.102,.02],[silver,.084,.029],[ice,.057,.037]]){
     const z=s*.871
     T(m,[face(z)-.035,.478,z],[face(z)+off,.478,z+s*.009],r,32)
   }
 }
 // Black inset with metallic surround, including the fine crossed radiator mesh.
 const gridPoint=(z,y,dx)=>[5.593-.094*(y-.7)-.049*z*z+dx,.7+.714*(y-.70)-.073*z*z*clamp((y-.7)/.9)**3,z]
 function grille(m,lo,hi,base,top,f){
   curve(m,points(32,u=>{
     const y=lo+u*(hi-lo),w=base+(top-base)*u-.062*Math.abs(2*u-1)**14
     return points(36,k=>{
       const z=(k*2-1)*w
       return gridPoint(z,y,f)
     })
   }))
 }
 grille(white,.64,1.672,.74,.761,-.004)
 grille(silver,.681,1.626,.676,.715,.001)
 grille(gun,.701,1.597,.656,.693,.006)
 grille(black,.722,1.581,.64,.676,.011)

 for(let j=0;j<15;j++){
   const y=.754+j*.056,w=.625+.037*(y-.7)
   const row=points(26,i=>gridPoint(w*(2*i-1),y+.018*(i*26%2),.018))
   L(0x25313c,row,.007,6)
   if(j!==14)L(0x273442,points(26,i=>gridPoint(w*(2*i-1),y+.058-.020*(i*26%2),.019)),.006,6)
 }
 for(const s of sides){
   curve(white,points(12,k=>{
     const y=.68+k*.666
     return points(13,i=>[5.577-.093*k-.174*(i**1.69),y-.078*i,s*(.685+.069*i)])
   }))
 }
 curve(0x1d2831,points(32,k=>[.323,.336,.507,.519].map(y=>{
    const z=(k*2-1)*.607
    return [face(z)+.005,y,z]
 })))
 for(const y of [.362,.405,.448,.491])L(frame,points(15,u=>[face((2*u-1)*.593)+.008,y,(2*u-1)*.593]),.005,6)
}
