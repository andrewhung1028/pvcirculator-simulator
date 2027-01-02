import {zh} from './copy-zh.js'

const key='showroom-locale'
const params=new URLSearchParams(location.search)
const kiosk=params.has('kiosk')
const locales={en:'English','zh-Hant':'中文'}

function read(){
  const requested=params.get('lang')||params.get('locale')
  if(requested==='zh-Hant'||requested==='zh-TW'||requested==='zh')return 'zh-Hant'
  if(requested==='en')return 'en'
  try{
    const saved=(kiosk?sessionStorage:localStorage).getItem(key)
    if(saved==='zh-Hant'||saved==='en')return saved
  }catch{}
  return 'en'
}

export let locale=read()
export const chinese=()=>locale==='zh-Hant'
export const localeName=()=>locales[locale]||locales.en
export const calculatorLocale=()=>chinese()?'zh-TW':'en-US'

const reverse=Object.fromEntries(Object.entries(zh).map(([en,tw])=>[tw,en]))
const markets={
  'United States':'美國',Japan:'日本',Australia:'澳洲',Canada:'加拿大',
  'United Kingdom':'英國',Europe:'歐洲',International:'國際',
  Detecting:'偵測中'
}

function keep(text){
  return /^(2\.2 Premium|3\.0 Premium|3\.0 Standard|3\.0 Economic|2\.0 Mobile|Coming soon|PLUS|English|中文|PV Circulator|EVA|AGV|PLC|EBITDA|ROI|FAT|SAT)$/.test(text)
}

function lookup(text){
  if(!text||keep(text))return text
  if(zh[text])return zh[text]
  if(zh[text+' '])return zh[text+' ']
  if(zh[' '+text])return zh[' '+text]
  if(zh[' '+text+' '])return zh[' '+text+' ']
  if(markets[text])return markets[text]
  return text
}

function pattern(text){
  const rules=[
    [/^Language and market · (English|中文) · (.+)$/,(_,lang,market)=>
      (chinese()?'語言與市場':'Language and market')+' · '+(chinese()?'中文':'English')+' · '+lookup(market)],
    [/^(\d+) stations$/,(_,n)=>n+' 站'],
    [/^(2\.x|3\.x|\d\.\d) · (.+) panels per load$/,(_,gen,load)=>gen+' · '+load+' 片／批'],
    [/^runs the batch with automatic feed\. The simulation uses up to (\d+) panels per pallet for all models\. Turn off continuous feed before starting to preview one panel on the timeline\.$/,
      (_,n)=>'會以自動進料執行批次。模擬每棧最多使用 '+n+' 片，各機型相同。開始前關閉連續進料，可在時間軸預覽單片。'],
    [/^Choose (.+)$/,(_,name)=>'選擇 '+lookup(name)],
    [/^Preview (.+)$/,(_,name)=>'預覽 '+lookup(name)],
    [/^Factory length \($/,()=>'廠房長度（'],
    [/^Factory width \($/,()=>'廠房寬度（'],
    [/^AGV aisle \($/,()=>'AGV 走道（'],
    [/^Site aisle \($/,()=>'場地走道（'],
    [/^Length · (.+)$/,(_,n)=>'長度 · '+n],
    [/^Width · (.+)$/,(_,n)=>'寬度 · '+n],
    [/^AGV aisle · (.+)$/,(_,n)=>'AGV 走道 · '+n],
    [/^AGV (.+)$/,(_,n)=>'AGV '+n],
    [/^L (.+)$/,(_,n)=>'長 '+n],
    [/^W (.+)$/,(_,n)=>'寬 '+n],
    [/^Factory length (.+), width (.+), AGV aisle (.+)$/,(_,a,b,c)=>'廠房長度 '+a+'，寬度 '+b+'，AGV 走道 '+c],
    [/^panels\/hour$/,()=>'片/時'],
    [/^(\d+) \/ (\d+) panels$/,(_,a,b)=>a+' / '+b+' 片'],
    [/^View material · (.+)$/,(_,name)=>'查看物料 · '+lookup(name)],
    [/^Change (.+)$/,(_,name)=>'更換'+lookup(name)],
    [/^View (?!·)(.+)$/,(_,name)=>'查看'+lookup(name)],
    [/^(\d+) left$/,(_,n)=>'剩餘 '+n],
    [/^Ask about (.+)$/,(_,name)=>'詢問'+lookup(name)],
    [/^Previous (stop|material)$/,(_,kind)=>kind==='stop'?'上一站':'上一項物料'],
    [/^Next (stop|material)$/,(_,kind)=>kind==='stop'?'下一站':'下一項物料'],
    [/^(\d{2}) (.+)$/,(_,n,name)=>zh[name]?n+' '+zh[name]:null],
    [/^(\d{2}) · (.+)$/,(_,n,name)=>{
      const mapped=lookup(name)
      return mapped!==name?n+' · '+mapped:null
    }],
    [/^(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) m$/,null],
    [/^(.+) · Specs$/,(_,name)=>name+' · 規格'],
    [/^(.+) · Simulation$/,(_,name)=>lookup(name)+' · 模擬'],
    [/^Market · (.+)\. The calculator uses monthly panel volume and Standard \(Basic\) cost assumptions\. Your configuration and simulated weights stay here\.$/,
      (_,market)=>'市場 · '+lookup(market)+'。試算使用每月處理片數與 Standard（Basic）成本假設。你的配置與模擬重量留在本頁。'],
    [/^Starting value: (.+)\. Enter your expected monthly volume\. Playback speed and practice loads are excluded\.$/,
      (_,value)=>'起始值：'+value.replace(' completed panels',' 片已完成').replace(' panels in one batch',' 片為一批')+'。請輸入預期的每月處理量。播放速度與練習負載不計入。'],
    [/^Required for (\d+) × (.+) and aisle · (.+)$/,(_,n,name,size)=>n+' × '+name+' 與走道所需 · '+size],
    [/^Required for (\d+) × (.+) and aisle ·$/,(_,n,name)=>n+' × '+name+' 與走道所需 ·'],
    [/^Open footprint · (.+) · (.+)$/,(_,size,area)=>'展開占地 · '+size+' · '+area],
    [/^Open footprint ·$/,()=>'展開占地 ·'],
    [/^Equipment per line · (.+) · (.+)$/,(_,size,area)=>'每條線設備 · '+size+' · '+area],
    [/^Equipment per line ·$/,()=>'每條線設備 ·'],
    [/^(.+) short on (length|width)$/,(_,n,axis)=>((axis==='length'?'長度':'寬度')+'不足 '+n)],
    [/^(.+) · (\d+) stations\. All models use the PV Circulator Standard financial reference\.$/,
      (_,name,n)=>name+' · '+n+' 站。各機型共用 PV Circulator Standard 財務基準。'],
    [/^Maximum per machine · (.+) panels\/month$/,(_,n)=>'單台上限 · 每月 '+n+' 片'],
    [/^EBITDA at (.+) panels · (.+)$/,(_,n,money)=>n+' 片時的 EBITDA · '+money],
    [/^Checking EBITDA at (.+) panels…$/,(_,n)=>'正在核對 '+n+' 片時的 EBITDA…'],
    [/^1 machine · (\d+) × 8 h\/day · (.+) days\/month$/,(_,shifts,days)=>'1 台 · 每日 '+shifts+' 班 × 8 小時 · 每月 '+days+' 天'],
    [/^Monthly EBITDA goal \((.+)\)$/,(_,c)=>'每月 EBITDA 目標（'+c+'）'],
    [/^Processing fee \((.+)\)$/,(_,u)=>'處理費（'+u+'）'],
    [/^Enter 1 to (.+) panels\.$/,(_,n)=>'請輸入 1 至 '+n+' 片。'],
    [/^No positive whole EBITDA target at (.+) panels\. Increase the processing fee or choose another region\.$/,
      (_,n)=>n+' 片時沒有正整數 EBITDA 目標。請提高處理費或改選地區。'],
    [/^No volume up to (.+) panels\/month meets this goal\. Review the fee or target\.$/,
      (_,n)=>'每月最多 '+n+' 片仍無法達到此目標。請檢查處理費或目標。'],
    [/^(.+) · (.+) hours\/month\. Monthly revenue is (.+) and operating costs are (.+)\. Annual EBITDA at (.+) panels\/month is (.+)\.$/,
      (_,source,hours,rev,cost,panels,ebitda)=>lookup(source)+' · 每月 '+hours+' 小時。每月收入 '+rev+'，營運成本 '+cost+'。每月 '+panels+' 片的年度 EBITDA 為 '+ebitda+'。'],
    [/^(.+) · (\d+) stations · Simulated values only$/,(_,name,n)=>name+' · '+n+' 站 · 僅為模擬數值'],
    [/^(.+) · (\d+) mm · First sheet estimate (.+) s$/,(_,note,mm,s)=>lookup(note)+' · '+mm+' mm · 首片預估 '+s+' 秒'],
    [/^(.+) panels per batch$/,(_,n)=>'每批 '+n+' 片'],
    [/^(.+) · (\d+) panels per batch$/,(_,model,n)=>model+' · 每批 '+n+' 片'],
    [/^Recipe weight · (.+) kg$/,(_,kg)=>'配方重量 · '+kg+' kg'],
    [/^W0 estimate · (.+) kg$/,(_,kg)=>'W0 估算 · '+kg+' kg'],
    [/^Waiting for (.+)$/,(_,name)=>'等待'+lookup(name)],
    [/^Sheets on pallet · (.+)$/,(_,n)=>'棧板上玻璃 · '+n],
    [/^AGV delivering (\d+) panels$/,(_,n)=>'AGV 正在送入 '+n+' 片'],
    [/^(.+) · (\d+) \/ (\d+) left$/,(_,head,a,b)=>head+' · 剩餘 '+a+' / '+b],
    [/^Fed (\d+) \/ (\d+) · (\d+) left on pallet$/,(_,a,b,c)=>'已進料 '+a+' / '+b+' · 棧板剩餘 '+c],
    [/^Panel (\d+) completed · (.+) s (since previous|to first sheet)$/,
      (_,n,s,kind)=>'第 '+n+' 片完成 · '+s+' 秒'+(kind==='since previous'?'（距上一片）':'（至首片）')],
    [/^Speed set to (.+)×$/,(_,n)=>'速度設為 '+n+'×'],
    [/^Continuous feed (on|off)$/,(_,v)=>'連續進料'+(v==='on'?'開啟':'關閉')],
    [/^Auto Resume (on|off)$/,(_,v)=>'自動復歸'+(v==='on'?'開啟':'關閉')],
    [/^(.+) selected$/,(_,name)=>'已選擇 '+name],
    [/^(Ready|Running|Paused|Complete|Loading|Changing|Held|Danger|Stopping|Stepping) · (\d{2}) (.+)$/,
      (_,status,n,name)=>lookup(status)+' · '+n+' '+lookup(name)],
    [/^(.+) · (Normal|Notice|Alarm|Danger) · (.+)$/,(_,a,level,b)=>lookup(a)+' · '+lookup(level)+' · '+lookup(b)],
    [/^Until (.+)$/,(_,d)=>'有效至 '+d],
    [/^On · Until (.+)$/,(_,d)=>'開啟 · 有效至 '+d],
    [/^Quick Sign-in · Until (.+)$/,(_,d)=>'快速登入 · 有效至 '+d],
    [/^Access expires (.+)\.$/,(_,d)=>'存取權限於 '+d+' 到期。'],
    [/^Published (.+) · v(\d+)$/,(_,when,v)=>'發布於 '+when+' · 第 '+v+' 版'],
    [/^Members & permissions \((\d+)\)$/,(_,n)=>'成員與權限（'+n+'）'],
    [/^(\d+) pending (action|actions)$/,(_,n)=>n+' 項待辦'],
    [/^Waiting \((\d+)\)$/,(_,n)=>'等候中（'+n+'）'],
    [/^Queue \((\d+)\)$/,(_,n)=>'佇列（'+n+'）'],
    [/^(.+) waiting$/,(_,n)=>n+' 人等候'],
    [/^My Support · (.+) waiting$/,(_,n)=>'我的支援 · '+n+' 人等候'],
    [/^Support · (.+) waiting$/,(_,n)=>'支援 · '+n+' 人等候'],
    [/^Download (PDF|CSV)$/,(_,fmt)=>'下載 '+fmt],
    [/^(.+) · Model preview$/,(_,name)=>name+' · 機型預覽'],
    [/^(.+) · Manuals$/,(_,name)=>name+' · 手冊'],
    [/^(\d+) parts$/,(_,n)=>n+' 項零件'],
    [/^Choose a PV Circulator$/,()=>'選擇 PV Circulator'],
    [/^PV Circulator (.+) · Operator view of the base line$/,(_,name)=>'PV Circulator '+name+' · 基礎機型操作視角'],
    [/^Compare PV Circulator with$/,()=>'比較光電循環器與'],
    [/^(.+) · Idle$/,(_,name)=>lookup(name)+' · 閒置'],
    [/^(.+) · Active$/,(_,name)=>lookup(name)+' · 進行中'],
    [/^(.+) · Selected$/,(_,name)=>lookup(name)+' · 已選取'],
    [/^(.+) · Complete$/,(_,name)=>lookup(name)+' · 完成'],
    [/^Normal · View (.+)$/,(_,name)=>'正常 · 查看'+lookup(name)],
    [/^Notice · View (.+)$/,(_,name)=>'注意 · 查看'+lookup(name)],
    [/^Alarm · View (.+)$/,(_,name)=>'警報 · 查看'+lookup(name)],
    [/^Danger · View (.+)$/,(_,name)=>'危險 · 查看'+lookup(name)],
    [/^Est\. W1 (.+) − W2 (.+) = (.+) kg of frame$/,(_,a,b,c)=>'估算 W1 '+a+' − W2 '+b+' = 框架 '+c+' kg'],
    [/^(.+) · Est\. (.+) kg$/,(_,text,kg)=>lookup(text)+' · 估算 '+kg+' kg'],
    [/^1 pallet × (\d+) · (.+) kg per batch$/,(_,n,kg)=>'1 棧 × '+n+' · 每批 '+kg+' kg'],
    [/^(\d+) pallets × (\d+)(?: \+ (\d+) on final pallet)? · (.+) kg per batch$/,
      (_,p,size,rest,kg)=>p+' 棧 × '+size+(rest?' + 末棧 '+rest:'')+' · 每批 '+kg+' kg'],
    [/^(\d+(?:\.\d+)?) mm high · Leveling does not pause production\.$/,(_,n)=>'高度 '+n+' mm · 理料不會暫停生產。'],
    [/^Cart full · (.+) kg$/,(_,kg)=>'料車已滿 · '+kg+' kg'],
    [/^Next set would reach (.+) \/ (.+) kg$/,(_,a,b)=>'下一組將達 '+a+' / '+b+' kg'],
    [/^Next set would reach (.+) \/ (.+) mm$/,(_,a,b)=>'下一組將達 '+a+' / '+b+' mm'],
    [/^(.+) kg on cart · (.+) mm high$/,(_,kg,mm)=>'車上 '+kg+' kg · 高度 '+mm+' mm'],
    [/^04 · Frames leveled · (.+) → (.+) mm · (.+) kg retained$/,
      (_,a,b,kg)=>'04 · 框架已理平 · '+a+' → '+b+' mm · 保留 '+kg+' kg'],
    [/^Recipe · (?:(.+) · )?(\d+) panels × (.+) kg$/,(_,model,n,kg)=>'配方 · '+(model?model+' · ':'')+n+' 片 × '+kg+' kg'],
    [/^Check passed · (Automatic|Manual) feed$/,(_,mode)=>'檢查通過 · '+(mode==='Automatic'?'自動':'手動')+'進料'],
    [/^(.+) · 10 s$/,(_,caption)=>lookup(caption)+' · 10 秒'],
    [/^(.+) footage$/,(_,caption)=>lookup(caption)+' 影片'],
    [/^Illustration · (.+)$/,(_,title)=>'示意圖 · '+lookup(title)],
    [/^Sample photo · (.+)$/,(_,title)=>'樣品照片 · '+lookup(title)],
    [/^Component examples only · (.+)$/,(_,title)=>'僅為組件示例 · '+lookup(title)],
    [/^(.+) · Current load \/ limit$/,()=>'模擬重量 · 目前負載 / 上限'],
    [/^Per line · 2 lines selected$/,()=>'每條線 · 已選 2 條線'],
    [/^(.+) · Per line$/,(_,name)=>name+' · 每條線'],
    [/^(.+) · Per line · 2 lines selected$/,(_,name)=>name+' · 每條線 · 已選 2 條線'],
    [/^Factory length \((m|ft)\)$/,(_,u)=>'廠房長度（'+u+'）'],
    [/^Factory width \((m|ft)\)$/,(_,u)=>'廠房寬度（'+u+'）'],
    [/^AGV aisle \((m|ft)\)$/,(_,u)=>'AGV 走道（'+u+'）'],
    [/^Site aisle \((m|ft)\)$/,(_,u)=>'場地走道（'+u+'）'],
    [/^Length × width$/,()=>'長 × 寬'],
    [/^The plan allows (.+) around each line\. (Both lines face the shared aisle\. )?The AGV route is illustrative\. Check turns, obstacles and access with your site team\.$/,
      (_,gap,both)=>'平面為每條線保留 '+gap+'。'+(both?'兩條線朝向共用走道。':'')+'AGV 動線僅供示意。轉彎、障礙與進出請與現場團隊確認。'],
    [/^The footprint includes the filter, dust collector and bag stands shown in blue\. (.+)$/,
      (_,rest)=>'占地含藍色所示的過濾桶、集塵器與袋架。'+pattern(rest)],
    [/^The 2\.2 collection equipment can extend beyond the nominal width into the aisle\. (.+)$/,
      (_,rest)=>'2.2 集料設備可能超出標稱寬度並進入走道。'+pattern(rest)],
    [/^Includes the open wings and 2\.74 m between containers\. The plan adds (.+) on each side\. Allow additional space for trucks and lifting\.$/,
      (_,gap)=>'含展開翼板與貨櫃間 2.74 m。平面在各側另加 '+gap+'。車輛與吊裝需再留空間。'],
    [/^ PLUS is shown end to end for scale\.$/,()=>' PLUS 以頭尾相接方式顯示比例。'],
    [/^(.+) panels\/month$/,(_,n)=>'每月 '+n+' 片'],
    [/^Standard reference$/,()=>'Standard 基準'],
    [/^(.+) · Standard reference$/,(_,region)=>region+' · Standard 基準'],
    [/^Awaiting calculation$/,()=>'尚未試算'],
    [/^Batch average$/,()=>'批次平均'],
    [/^(.+)% changeover downtime$/,(_,n)=>'換料停機 '+n+'%'],
    [/^Since reset$/,()=>'自重設起'],
    [/^Simulation only · No machine control$/,()=>'僅供模擬 · 不控制實機'],
    [/^PLC Monitor · Simulation$/,()=>'PLC 監控 · 模擬'],
    [/^Support · Ask AI, Live chat, Help & manuals$/,()=>'支援 · 詢問 AI、即時對話、說明與手冊'],
    [/^My Support · Ask AI, Live chat, Help & manuals$/,()=>'我的支援 · 詢問 AI、即時對話、說明與手冊'],
    [/^Process view · 製程$/,()=>'製程視圖'],
    [/^Rendered view · 渲染圖$/,()=>'渲染視圖'],
    [/^Unable to load the showroom\. Please refresh the page\.$/,()=>'無法載入展間。請重新整理頁面。'],
    [/^Directory \((\d+)\)$/,(_,n)=>'名冊（'+n+'）'],
    [/^Separate review · (\d+)$/,(_,n)=>'另行審核 · '+n],
    [/^(\d+) records$/,(_,n)=>n+' 筆紀錄'],
    [/^(\d+) selected$/,(_,n)=>'已選 '+n],
    [/^(\d+) actions$/,(_,n)=>n+' 項動作'],
    [/^Starts (.+)$/,(_,d)=>'開始於 '+d],
    [/^Standard access will start on (.+)\.$/,(_,d)=>'標準權限將於 '+d+' 開始。'],
    [/^MS08 · (.+) only$/,(_,dept)=>'MS08 · 僅限'+lookup(dept)],
    [/^(\d+) standard actions · (\d+) removed$/,(_,a,b)=>a+' 項標準動作 · 已移除 '+b],
    [/^Change pending review · (.+)\. Current access is unchanged\.$/,(_,role)=>'變更待審核 · '+lookup(role)+'。目前權限不變。'],
    [/^Private link for (.+)$/,(_,name)=>'給 '+name+' 的私人連結'],
    [/^Requested visit · (.+) at (.+) PT$/,(_,day,time)=>'申請參觀 · '+day+' '+time+'（太平洋時間）'],
    [/^Panel models · (.+)$/,(_,models)=>'模組型號 · '+lookup(models)],
    [/^Expires (.+) PT$/,(_,when)=>'到期 '+when+'（太平洋時間）'],
    [/^Page (\d+)$/,(_,n)=>'第 '+n+' 頁'],
    [/^Copy (.+) link$/,(_,label)=>'複製'+lookup(label)+'連結'],
    [/^Station (\d+) · (.+)$/,(_,n,name)=>'工站 '+n+' · '+lookup(name)],
    [/^(\d+) sessions · (.+)% visit rate$/,(_,n,rate)=>n+' 次工作階段 · 參觀率 '+rate+'%'],
    [/^(\d+) monitor opens · (\d+) starts · (\d+) batches completed · (\d+) Configure opens$/,
      (_,a,b,c,d)=>a+' 次監控開啟 · '+b+' 次開始 · '+c+' 批完成 · '+d+' 次選型開啟'],
    [/^(\d+) leads · (\d+) PDFs served · (\d+) ROI opens · (\d+) calculator opens · (\d+) results$/,
      (_,a,b,c,d,e)=>a+' 筆潛在客戶 · '+b+' 份 PDF · '+c+' 次 ROI 開啟 · '+d+' 次試算開啟 · '+e+' 筆結果'],
    [/^(\d+) tour form opens · (\d+) visit requests$/,(_,a,b)=>a+' 次導覽表單開啟 · '+b+' 筆參觀申請'],
    [/^Initial password · (.+)$/,(_,email)=>'初始密碼 · '+email],
    [/^Review your invitation for (.+)$/,(_,name)=>'查看邀請：'+name],
    [/^Issue an initial password for (.+) on (.+)\?$/,(_,email,equipment)=>'要為 '+email+' 在 '+equipment+' 核發初始密碼嗎？'],
    [/^Provide these details only to (.+), separately from the email verification code\. This password is shown once\.$/,
      (_,email)=>'請只把這些資料交給 '+email+'，並與電子郵件驗證碼分開提供。此密碼只顯示一次。'],
    [/^Expires (.+) · Switching tabs or leaving this page hides the password\.$/,
      (_,when)=>'到期 '+when+' · 切換分頁或離開此頁會隱藏密碼。'],
    [/^(\d+) ready for your action · (\d+) in review · (\d+) exceptions$/,
      (_,a,b,c)=>a+' 項待你處理 · '+b+' 項審核中 · '+c+' 項例外'],
    [/^Awaiting (.+)$/,(_,stage)=>'等待'+lookup(stage)],
    [/^Customer sees · (.+)$/,(_,value)=>'客戶看到 · '+value],
    [/^Draft · (\d+) changes?$/,(_,n)=>'草稿 · '+n+' 項變更'],
    [/^Weekly review from (.+)$/,(_,when)=>'每週審核自 '+when],
    [/^Locked · PUB(\d+)$/,(_,n)=>'已鎖定 · PUB'+n],
    [/^Source (.+) · Submitted (.+)$/,(_,source,when)=>'來源 '+source+' · 提交於 '+when],
    [/^Published handover · (.+)$/,(_,value)=>'已發布交接 · '+lookup(value)],
    [/^Approval ends (.+)$/,(_,when)=>'核准有效至 '+when],
    [/^Password expires (.+)$/,(_,when)=>'密碼到期 '+when]
  ]
  for(const [re,fn] of rules){
    if(!fn)continue
    const match=re.exec(text)
    if(!match)continue
    const next=fn(...match)
    if(next)return next
  }
  return text
}

export function translate(text){
  if(!chinese()||text==null)return text
  const raw=String(text)
  const trim=raw.trim()
  if(!trim)return raw
  const key=trim.replace(/\s+/g,' ')
  if(reverse[key]||reverse[trim])return raw
  const mapped=lookup(key)
  let next=mapped!==key?mapped:pattern(key)
  if(next===key&&key.includes(' · ')){
    const bits=key.split(' · ')
    const painted=bits.map(bit=>{
      const item=lookup(bit)
      return item!==bit?item:pattern(bit)
    })
    if(painted.some((bit,i)=>bit!==bits[i]))next=painted.join(' · ')
  }
  if(next===key){
    const bits=key.split(/(?<=\.)\s+/)
    if(bits.length>1){
      const painted=bits.map(bit=>{
        const item=lookup(bit)
        return item!==bit?item:pattern(bit)
      })
      if(painted.some((bit,i)=>bit!==bits[i]))next=painted.join('')
    }
  }
  return next===key?raw:raw.replace(trim,next)
}

const skipTags=new Set(['SCRIPT','STYLE','NOSCRIPT','CODE'])
const skipClosest='#live-log .lc-msg p, [data-no-i18n], code'
const attrs=['title','aria-label','placeholder','alt','aria-valuetext']

function skipNode(node){
  const el=node.nodeType===1?node:node.parentElement
  if(!el)return true
  if(skipTags.has(el.tagName))return true
  if(el.closest(skipClosest))return true
  if(el.closest('#watermark'))return true
  return false
}

function paintText(node){
  if(!chinese()||skipNode(node))return
  const next=translate(node.nodeValue)
  if(next!==node.nodeValue)node.nodeValue=next
}

function paintAttrs(el){
  if(!chinese()||skipNode(el))return
  for(const name of attrs){
    if(!el.hasAttribute?.(name))continue
    const value=el.getAttribute(name)
    const next=translate(value)
    if(next!==value)el.setAttribute(name,next)
  }
  if(el.tagName==='OPTION'||el.tagName==='BUTTON'||el.tagName==='SPAN'||el.tagName==='LABEL'||el.tagName==='SMALL'||el.tagName==='B'||el.tagName==='STRONG'||el.tagName==='P'||el.tagName==='H1'||el.tagName==='H2'||el.tagName==='H3'||el.tagName==='DT'||el.tagName==='DD'||el.tagName==='TH'||el.tagName==='TD'||el.tagName==='LEGEND'||el.tagName==='SUMMARY'||el.tagName==='FIGCAPTION'||el.tagName==='A'){
    // Text nodes handled separately.
  }
}

export function paint(root=document){
  if(!chinese()||!root)return
  if(root.nodeType===3)return paintText(root)
  if(root.nodeType===1)paintAttrs(root)
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT)
  let node=root
  if(root.nodeType===1||root.nodeType===9||root.nodeType===11){
    while(node=walker.nextNode()){
      if(node.nodeType===3)paintText(node)
      else paintAttrs(node)
    }
  }
}

function applyDocument(){
  document.documentElement.lang=chinese()?'zh-Hant':'en'
  document.documentElement.dataset.locale=locale
  if(document.title)document.title=translate(document.title)
  const description=document.querySelector('meta[name="description"]')
  if(description)description.setAttribute('content',translate(description.getAttribute('content')))
}

export function chooseLocale(next){
  const value=next==='zh-Hant'||next==='zh-TW'||next==='zh'?'zh-Hant':'en'
  if(value===locale)return false
  locale=value
  let saved=false
  try{
    (kiosk?sessionStorage:localStorage).setItem(key,value)
    saved=true
  }catch{}
  const url=new URL(location.href)
  // Keep the choice in the URL when storage cannot remember it, or when the visit already named a locale.
  if(!saved||url.searchParams.has('lang')||url.searchParams.has('locale')){
    url.searchParams.set('lang',value)
    url.searchParams.delete('locale')
    history.replaceState(history.state,'',url)
  }
  location.reload()
  return true
}

export function bindLocale(select){
  if(!select)return
  if(![...select.options].some(option=>option.value==='zh-Hant')){
    const option=document.createElement('option')
    option.value='zh-Hant'
    option.lang='zh-Hant'
    option.textContent='中文'
    select.append(option)
  }
  select.value=locale
  select.onchange=()=>chooseLocale(select.value)
}

let watching=false
export function bootLocale(){
  applyDocument()
  if(!chinese())return
  paint(document)
  if(watching||typeof MutationObserver!=='function')return
  watching=true
  const observer=new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='characterData')paintText(record.target)
      else if(record.type==='attributes')paintAttrs(record.target)
      else for(const node of record.addedNodes)paint(node)
    }
  })
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs})
}

if(typeof document!=='undefined')bootLocale()
