// All dimensions in metres. The STEP coordinate origin is retained for mesh data.
export const gap=2.740,centre=2.438+gap, dx=-1.433,dz=8.300-centre
export const rear=2.1245,collectionX=rear-6.058/2,wallZ=1.219-centre
export const width=centre+2*3.93645, reach=3.93645-1.219
export const systemShift=.890
export const outlets=[-1.6555,.8065],sockets=[-1.6915,.6985].map(x=>x+dx+systemShift)
export const bags=[1.8765,.6985,-.5135,-1.6915].map(x=>x+dx+systemShift)
