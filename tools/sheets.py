"""Regenerate the eight gated PDFs with python3 tools/sheets.py (ReportLab)."""
import json
import subprocess
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor as color

root = Path(__file__).resolve().parents[1]
out = root / "server" / "sheets"
out.mkdir(exist_ok=True)
data = subprocess.check_output(["node", "--input-type=module", "-e", """
import {models,modelName,economicProcess} from './web/models.js'
import {equipmentSize,electricalSpec} from './web/layout.js'
import {stops,available} from './web/process.js'
console.log(JSON.stringify(models.flatMap((model,i)=>[false,true].map(plus=>{
  const {length,width,area}=equipmentSize({...model,plus})
  return {key:i+'-'+Number(plus),name:modelName({...model,plus}),plan:model.plan,version:model.version,plus,
    process:model.plan==='Economic'?[economicProcess.preparation,economicProcess.intact,economicProcess.broken]:null,
    length,width,area,electrical:electricalSpec({...model,plus}),
    steps:stops.filter(s=>available(s.at,model.plan)).map(s=>[s.at+1,s.short])}
}))))
"""], cwd=root)
ink, light, gray, gold = "#151C24", "#F0F3F5", "#485865", "#FFDA00"

def draw(m):
    c = Canvas(str(out / (m["key"] + ".pdf")), pagesize=(612, 792), invariant=1)
    c.setTitle("PV Circulator | " + m["name"])
    c.setAuthor("PV Circonomy")
    def text(x, y, label, size=11, bold=False, tone=ink, right=False):
        c.setFillColor(color(tone))
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        (c.drawRightString if right else c.drawString)(x, 792-y, label)
    def box(x, y, w, h, tone):
        c.setFillColor(color(tone))
        c.rect(x, 792-y-h, w, h, stroke=0, fill=1)
    box(0, 0, 612, 7, gold)
    text(42, 49, "PV Circulator®", 17, True)
    revision = "31 DEC 2026" if m["version"] == "3.0" else "28 DEC 2026"
    text(570, 48, "US CONFIGURATION    /    " + revision, 10, True, gray, True)
    box(42, 69, 528, 1, light)
    text(42, 123, m["name"], 36, True)
    text(42, 149, "Solar panel recycling line", 15, False, gray)
    box(42, 177, 528, 87, ink)
    for i,(label,value) in enumerate([("Footprint", f"{m['area']:.1f} m²"), *m["electrical"]["metrics"]]):
        x=59+i*175
        if i:box(x-16,194,1,53,gray)
        text(x,207,label,11,True,gold)
        text(x,239,value,21,True,"#FFFFFF")
    text(42,307,"Process flow",17,True)
    text(570,306,f"{len(m['steps'])} stations on the base line",11,False,gray,True)
    titles=["Panel infeed","Measurement","Junction box removal","Frame removal",
            "Backsheet milling","Cell layer milling","Glass outfeed"]
    if m["plan"] != "Premium":
        titles[1] = "Length and mass" if m["plan"] == "Basic" else "Length and width"
    if m["plan"] == "Economic":
        titles[4], titles[6] = "Backsheet / EVA", "Panel outfeed"
    for j,(n,_) in enumerate(m["steps"]):
        x,y=42+j%4*134,325+j//4*58
        box(x,y,126,51,light)
        box(x,y,28,21,gold)
        text(x+8,y+15,f"{n:02d}",10,True)
        text(x+8,y+39,titles[n-1],10,True)
    if m["process"]:
        for j, line in enumerate(m["process"]):
            text(42,443+j*17,line)
    else:
        text(42,461,{"Premium":"The line measures each panel and removes its junction box before frame removal.",
                      "Basic":"Remove junction boxes before loading panels on the Standard line."}[m["plan"]])
    if m["plus"]:
        scope = "Dimensions" if m["version"] == "3.0" else "Figures"
        text(42,494 if m["process"] else 481,f"PLUS adds processing for damaged and dual-glass panels. {scope} include the in-line option.")
    text(42,526,"Space requirements",17,True)
    text(42,555,"Equipment length × width")
    text(570,555,f"{m['length']} × {m['width']} m",12,True,ink,True)
    box(42,568,528,1,light)
    text(42,592,"Planning envelope with 1.5 m clearance on each side")
    text(570,592,f"{m['length']+3:.3f} × {m['width']+3:.3f} m",12,True,ink,True)
    if m["version"] == "3.0":
        text(42,612,"Includes the 2.2 filter, dust collector and bag stand layout. Confirm placement before installation.",10,False,gray)
        for j, note in enumerate(m["electrical"]["notes"]):
            text(42,626+j*13,note,10,False,gray)
    else:
        text(42,627,"The footprint covers the equipment only. Allow additional space for material handling.",10,False,gray)
        text(42,645,"Dimensions and power are planning estimates. Confirm site requirements with PV Circonomy.",10,False,gray)
    text(42,683,"California trials: 22-28 February 2027. Select a panel model when booking. Visits require confirmation.",10,False,gray)
    box(42,694,231,41,gold)
    text(60,719,"Book a California tour    >",13,True)
    c.linkURL("https://www.pvcirculator.com/?tour=1&utm_source=configuration&utm_medium=pdf",(42,57,273,98),relative=0)
    text(570,719,"Open the US business case    >",12,True,ink,True)
    c.linkURL("https://www.pvcirconomy.com/business-case/?market=US#operation",(351,57,570,98),relative=0)
    text(42,766,"www.pvcirculator.com",10,True,gray)
    text(570,766,"PV Circonomy     /     01",10,False,gray,True)
    c.showPage()
    c.save()

for m in json.loads(data):
    draw(m)
