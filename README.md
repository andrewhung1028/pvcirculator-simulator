# PV Circulator · 數位展間

公開展間由 GitHub main 部署至 [Vercel](https://pvcirculator-simulator.vercel.app/)，正式入口為 [www.pvcirculator.com](https://www.pvcirculator.com/)。業務台在本機執行，與公開展間共用正式資料庫。內部模擬器及員工登入維持原狀。

## 開啟與驗收

| 用途 | 入口 | 資料 |
| --- | --- | --- |
| 訪客 | [本機展間](http://127.0.0.1:4271/) | R740。送出表單會新增正式紀錄 |
| 展場共用機 | [兩分鐘閒置復歸](http://127.0.0.1:4271/?kiosk=1) | 同上。導覽中暫停閒置計時。使用獨立瀏覽器，勿開業務台 |
| 業務 | 展間執行時，雙擊 `開啟業務台.command` | 本機受控使用者的專用分頁。含客戶資料，請勿投影或交給訪客 |
| 排演 | `npm run dev` 後開 [測試展間](http://127.0.0.1:4272/) | 記憶體 PostgreSQL。重啟即清空，與正式資料分開 |

本機服務停止後，雙擊 `開啟展間.command` 或在專案執行 `npm start`。首次安裝或重建相依套件用 `npm ci`。需有 Node.js、npm、Mac 鑰匙圈和既有用戶端憑證。伺服器啟動時驗證 R740 身分與七張表的權限。無法連線時停止，絕不自動改用排演庫。測試模式另開業務台可在同一個專案執行 `PORT=4272 npm run sales`。

## 三分鐘導覽

1. **第一分鐘**　首頁預設 3.0 Standard（六站），以全寬 Rendered 顯示，可切換為 Process，鋁擠型透明度 75%。Rendered 保留原站 2.2 Premium 的機身配色、機罩與白底，白灰鈑金呈現細紋粉體烤漆，提供 Operator 與 Service 視角。直立集塵筒使用拉絲不鏽鋼材質，反射隨視角移動。旋風筒、錐底與下段直筒沿用集塵箱的烤漆，風管依原路徑呈現波紋。鏡頭與產線靜止時提高取樣解析度並加強接觸陰影。在 03、05、06 工站按 Bags 可切換白色開口吊袋近景。03 拆盒的 0.8 m 立方袋直接掛在機身。05、06 各用兩個 1 m 立方袋，集塵筒用原立柱加掛勾，旋風筒用獨立架。尺寸只計袋身，掛勾、吊帶和棧板為展示示意。01 進料使用黃黑叉車式 AGV，車身造型依照片示意。雙叉跟隨公開動畫的搬運及下降軌跡，未驗證實機尺寸、載重或轉彎空間。Premium 依序為 01 進料、02 量測、03 接線盒、04 拆框、05 銑削一、06 銑削二、07 玻璃出料。PLUS 為獨立選配。
2. **第二分鐘**　在頁首 Quick Estimate 右側按 PLC Monitor。預設收合，按鈕在展開時為黑底白字，桌機開啟時在右側佔 25%，可拖曳分隔線或雙擊恢復，手機點按後於下方展開。以 ?plc=1 開啟可直接顯示。Start 會檢查展示配方（預設 20 片、每片 19 公斤，模擬上限 1,000 公斤）。預設自動進料，每棧最多 20 片、1,000 公斤。Panels per batch 為整批片數，例如 45 片依序載入 20、20、5 片。每棧由系統呼叫 AGV 送入一次，待 AGV 退出後按 Resume。前片離開量測區後才從同棧取下一片。手動模式逐片按 Feed。長按 Stop 一秒停止進料，已進線的板片繼續完成。Reset 清空批次和回收重量。底欄 Start line 可直接預覽、拖動時間軸或連續播放。Step 會讓目前工站跑完後暫停，點工站可跳轉並查看特寫。Event log 僅保留本頁最近 60 筆模擬事件。預設播放 16 倍速，可選 1、2、4、8、16、32 倍速。此為瀏覽器端動畫，不連實機、不寫 PLC，減配跳過的工站保留原編號。工程 I/O、手動軸控、刀路、故障演練、BOM 和原始 CAD 不在前端檔案中。
3. **第三分鐘**　按 Measure 開啟右側量測欄。桌機可拖曳分隔線調寬，雙擊恢復預設寬度，手機直向則在 3D 下方展開。選擇英尺或公尺，點兩點量距離。輸入廠房長寬、AGV 走道寬度及產線數量，左側 3D 會同步顯示地坪與尺寸，超出廠房的部分以紅色斜線標示。每條線四周暫按 1.5 m，雙線的操作面朝向共用走道。綠色虛線示意進料、框車與玻璃出料的動線，不會改變 PLC 或 AGV 動畫。轉彎空間、避障、出入口與實際設備淨空仍須現場核實。
4. Configure 可直接選擇 2.2 Premium 或 3.0 的 Premium、Standard（原 Basic）、Economic，四款縮圖皆取自對應基礎機型的 Operator 視角，按 View line in 3D 套用。3.0 對應 2.3 工程圖，三款分別為七站、六站、五站。02 共用取片、秤重與板長核對。只有 Premium 提供線掃描、測寬和測厚。Standard 和 Economic 須先拆接線盒，依切削阻值判斷銑削深度。Economic 只設一台銑床。3.0 的 Process 依三份 2.3 整線組合圖及本機 r2 補件呈現機構，Rendered 沿用封板外觀，每台銑床沿用一組 2.2 過濾桶及集塵系統。Economic 動畫與收料估算採完整片，破片流程另以文字說明。送出預約或持有有效選型授權後，可比較占地及電力、選配 PLUS、查看營運試算及詢價。3.0 以整線組合圖的工站分段計算長度，沿用 2.2 的銑床中心線與集塵配置。設備占地採含過濾桶、集塵機及收料袋架的最大矩形外廓，維修側至中心線 846 mm，中心線至袋架外緣 2,844 mm。集塵器擺位待現場核對。Measure 的淨空與 AGV 通道另外加計。3.0 電力採電控送審 Rev A 主盤接入容量及滿載電流，另列兩路獨立電源，未計 PLUS。實際用電與施工尺寸待確認。
   - Rendered 右側的 Specs 免登入即可查看目前機型的尺寸、占地、工站與製程，長度與面積可切換公制和英制。2.2 電力為參考值，尚未確認整機用電的機型會提示待確認。Mobile 使用展開尺寸。Configure 的選型授權維持原規則。
   - Compare models 公開比較四款固定式機型與 2.0 Mobile，並說明 2.x、3.x 世代差異。窄螢幕一次比較兩款。每批進料量與動畫模擬托盤容量分開呈現，2,500 mm 是後續 3.x 的板長目標。
   - 2.0 Mobile（Coming soon）提供 40 呎主貨櫃及 20 呎集塵支援貨櫃的影片和 3D 預覽。比較表依 V5 導覽列出規劃中的七站流程，未確認的規格留白，不沿用固定式機型的規格或報價。
5. 點選右下 Book a tour 可在桌機右側 25% 開啟表單，左側 3D 可繼續操作。手機直向在 3D 下方填表。切換至 PLC Monitor 暫時保留表單，按 × 或 Esc 則清除草稿。表單收集姓名、聯絡資料、2027 年 2 月 22–28 日的偏好日期和加州時間、選帶的面板型號及備註。此區間是對「2 月底」的規劃假設。未接正式日曆，預約由業務人工確認。查不到型號可填備註。本站不會自行寄信或保證可試跑。

## 商務功能

- PLC Monitor 展開時，底列改為處理效率、累計回收量、年度 EBITDA 和簡單回收年限。效率以已完成片數除以本批模擬運轉時數，包含啟動。首片完成前顯示破折號。累計重量和 Recovery 同步，排除換料練習。
- 點擊財務指標可開啟 Business Case。可選用開啟時的模擬效率乘以該地區每月營運日數和每日標準工時，或自行輸入月處理量。試算成功才更新底列。編輯假設、重設產線或重新整理會清除結果。財務試算採官網 Standard 比較基準，與展示版本分開。試算結果不進入行銷追蹤或同步導覽。
- 右上角地球選單可選 English 或中文（繁體）。市場沿用官網的 US、JP、AU、CA、UK、EU，控制試算器與詢價入口。首次進站預設美國，試算地區預選加州。選取 Automatic 後依 Vercel 提供的 IP 國家碼判斷市場，未支援的國家顯示 International 並由訪客自行選擇試算國家。無法取得國家碼時沿用美國。網址指定的市場（如 `?market=JP`）優先於已儲存的選項。一般瀏覽器會記住選擇的市場或 Automatic，不儲存 IP 判斷結果，共用機不保留。Measure 在美國預設英尺，其餘使用公尺，量測欄內可切換單位。切換市場後重新試算，模擬進度不變。
- PLC Monitor 的 Run time 使用 HH:MM:SS，長批次超過 24 小時仍持續累計。

- 頁首 Quick Estimate 沿用 Business Case 地區、處理費單位及預設月處理量。若所在市場無對應資料，快速估算預選美國加州作為參考地區，可自行切換，不改變展間市場與量測單位。快速估算以單台每小時 60 片、每班 8 小時、每天最多 3 班、每月最多 30 天計算，月上限 43,200 片。一般處理量沿用當地標準工作日，三班滿載後依額外時數增加工作天數。官網回傳的薪資、雇主負擔和職災保險按單台工時換算，場地與維護取單台費用，其他收支維持官網基準。獲利上限由 43,200 片的單台月 EBITDA 計算，最高點用未取整金額反推。完整報告仍按官網當地標準工時計算，可能包含多條線。各機型共用 Standard 財務基準。View Full Business Case 帶入地區、月處理量、處理費和比較方案。
- 原有 PLC Monitor 底列仍可開啟完整試算器。展間載入官網前端計算表單，使用 PV Circonomy 的 calculator-data、calculate 與 follow-up，參數、計算與報告資料庫由官網維護。只有訪客自行送出 Email my business case 表單才會要求儲存及寄送。排演環境停用寄送。測試請勿向正式服務寄信。
- 右上 Sign in 共用入口提供同仁 Microsoft、客戶首次設備帳號啟用及回訪個人 Passkey 登入。無公開註冊。客戶可儲存一組機型設定，工作階段 8 小時到期，登出立即失效。Passkey 需自行保留或同步，尚無遺失補發機制。登入不授予實機操作權。共用機請使用 kiosk 模式。
- Quick Sign-in 由使用者在登入或 My Account 勾選。這台瀏覽器會保存一筆加密的帳號提示，固定 30 天到期。每次重新登入仍須通過 Microsoft 或個人 Passkey 驗證，並重新查核有效授權。Sign out 保留已選的提示，Switch account 清除提示和本瀏覽器的兩類工作階段，Forget this device 只移除提示。
- Manuals & Handover 提供 3.0 Standard 第 02 版審閱資料。取得清單與下載分別核對文件權限 30 和 31。M01 無訂單指派時只預覽通用內容。模型與設備對照在 server/handover.js。僅收錄工程 BOM r4 中選定的維修項目，設計數量須按實機覆核。未知值與訓練範例標為琥珀色。工程定版、現場操作與正式驗收各自需要核准文件。
- 登入後在首頁展開 My Overview。右側工作區依 Microsoft 同仁或個人 Passkey 客戶的有效指派載入，縮小後可還原。不同訂單依所選範圍分開顯示。工作區可見時每 15 秒重新查詢，分頁隱藏時清除內容。Role guide 是職責說明，不代表已指派工作或具備操作權。後台仍會重新核對身分與授權。
- 桌面版以視窗寬度的 25% 顯示各區，最多三欄。PLC Monitor、My Overview 和 My Support 都開啟時，工具分頁會與 My Overview 共用一欄。小於 950 像素的畫面改用單區切換。My Overview 預設顯示 Orders，可切換至 My Tasks 和 Updates。右上角「？」是 My Support 的單一入口，提供 Ask AI、Live chat 和 Help & manuals。手冊捷徑預設收合，依有效指派與權限顯示。
- 點右上角帳號圖示可確認角色、切換帳號或登出。My Setting 在新分頁開啟。M01 或獲委派的同仁可以從 Manage staff & roles 進入管理畫面，權限仍由伺服器核對。
- My Support 的 `PV_SUPPORT_AI=knowledge` 模式在 Ask AI 分頁提供網站導覽。伺服器以 `server/support-intent.js` 比對 `server/support-topics.js` 的英中問法，傳回已編寫的網站導覽，低信心或現場作業問題交由真人。此模式不發出外部模型請求。更新時只用公開介面文字在內部以 Codex CLI 整理候選問法，核對答案和角色限制，並執行 `node --test tests/assistant.test.js`。不得將網站訪客訊息、帳號、對話紀錄或訂單提供給 CLI。瀏覽器只顯示當前身分有權開啟的捷徑。
- 內部人員使用 `node tools/support-review.js prompt` 產出已遮蔽公用信箱的公開問答檢查稿，核對後才在獨立唯讀目錄交給已登入的 Codex CLI。將回覆另存 JSON，以 `node tools/support-review.js check <review.json>` 對照每個主題的兩種語言。這個步驟不修改站內內容，也不會在網站收到訊息時自動執行。
- 如未選用知識庫模式，只有同時設定伺服器端 `OPENAI_API_KEY` 和 `OPENAI_MODEL` 才會使用外部模型進行即時生成，傳送使用者本次輸入的問題。未設定或服務中斷時顯示網站導覽。正式站不使用個人訂閱憑證。
- Live chat 在 `server/staff-directory.sql` 後安裝 `server/live-support.sql`。於 Vercel 正式環境設定獨立的 `CRON_SECRET`，由 `vercel.json` 每分鐘呼叫 `/api/support-cleanup` 執行 `SELECT public.pv_support_purge()` 清除閒置資料。M01 在 Live chat 設為 Available 後可接待。30 秒無連線更新即離線，對話 15 分鐘無新訊息即失效，結束時刪除訊息。離線郵件由使用者自行確認寄出。
- 既有角色資料庫先由管理員在交易中套用一次 `server/equipment-access.sql`。新站依序安裝 schema、portal、customer-roles、equipment-access、staff-access。沿用授權工作站 `node tools/portal-admin.js apply` 從標準輸入讀取核准資料。先核對訂單、廠區、設備、可見範圍及指定同仁權限，再執行 `prepare-activation`。提供原有 authority、scope、organization、order、site、equipment、audience，以及 org 企業識別碼、issuer 指定 M01 或 M04 授權識別碼、verified=true、email、firstOwner、ms03 依據與 expires 授權截止時間（UTC）。首位 Owner 另需 ms02 依據。已有個人帳號跨設備沿用 reader 核准作業。
- 同仁平台入口獨立於訂單。既有站由管理員先在交易中套用一次 `server/staff-access.sql`。核准後從同一工作站執行 `grant-platform`，需要 authority、tenant、client、principal（Microsoft 物件識別碼）、role=M01、verified=true 和 email。信箱只供顯示。此資格持續至撤銷，可使用 My Overview、My Setting 的 MS08 同仁管理及 My Support 的接待功能。訂單、客戶資料及特殊權限須分別授權。撤權以 `revoke-platform` 提供相同 tenant、client、principal、role，另附 authority、target（原核准識別碼）。授予及撤銷都會結束該身分既有的同仁工作階段，並留下核准依據。
- 工作站回傳的 verificationCode 由核准人單獨交至指定企業信箱，無自動寄信。核准最長 7 天。指定同仁從 My Overview 的 Equipment Accounts 進入 Open Staff Portal，在 Equipment account setup 發放初始密碼，另途交付。密碼只顯示一次，最長 24 小時，重發、完成或撤銷即失效。核准人可用 `cancel-activation` 及 target 核准識別碼取消未完成的啟用。已完成者走正式成員撤權。一般新成員需獲邀並接受才能查看設備。
- 建置後執行 `node tools/signin-browser.js` 以隔離資料庫、虛擬驗證器和測試身分服務驗證登入、儲存與取回設定。另在排演服務使用 `node tools/customer-test.js` 測試三組 UTM、預約後的選型授權與試算。

- PLC Monitor 預設為 Simulation，沒有實機連線。Recovery → Estimate ROI 顯示目前模擬累計、配方與估計月回收量。訪客確認月處理片數後，將片數帶到站內的 Business Case。試算以 Standard（原 Basic）為比較基準。
- Configure 左欄為 2.2 Premium、2.0 Mobile，右欄為 3.0 Premium、Standard、Economic。公開頁底部提供 Compare models 和 View line in 3D。後端保留配置 PDF 服務。規格異動時更新 tools/sheets.py 版本日，以安裝 ReportLab 的 Python 執行該檔，核對八份 PDF 並一併提交。
- 業務台 Marketing 顯示近 30 天的活動，按來源、媒介、活動與素材分組。每分頁一個工作階段，沿用最近一次含 utm_source 的標記。預約率是該組送出預約的工作階段占比。下載計算伺服器提供 PDF 的次數。Help 可以退出，DNT 或 GPC 啟用時不記錄。共用機閒置復歸會重新計算工作階段。
- 例如 `/?utm_source=linkedin&utm_medium=social&utm_campaign=us_trial`。四個 UTM 標籤可使用英數、空白、底線、句點和連字號，開頭限英數，最多 40 字元。請勿放入個資或密鑰。活動表與留資、預約紀錄以內部 ID 關聯。30 天是報表範圍，資料保留期由資料庫管理。
- 已安裝前四張表的環境可用 `npm run db -- check-events` 演練及回滾，再用 `npm run db -- events` 一次建立活動、客戶與登入工作階段三張表，`npm run db -- smoke` 驗證後回滾測試資料。

## 業務台

- 在 Leads & visits 查看聯絡資料、預約需求及面板清單，更新跟進狀態。對已簽 MOU 的公司核實後才建立連結。連結只在建立時顯示，持有連結的人可看同一公司浮水印、留言與回覆。遺失或誤傳時在 MOU links 撤銷。新連結至少有效 30 天，CES 期間簽發的連結涵蓋至加州 2 月底。業務台 Questions 可回覆問題，來賓可在同站或公司選單查閱。訪客端每 30 秒重新檢查存取權。
- 先按 Host a guided tour，點房號複製連結。另一個瀏覽器用連結或在 Help → Guided tour 輸入房號。20 分鐘內同步鏡頭、工站、播放和畫筆，轉動鏡頭會清掉原視角的筆跡。表單、名單、MOU 連結及桌面不參與同步。用 End tour 提前結束。本機正式業務台產生公開展間連結，排演服務只產生本機連結。
- 在業務台開啟 US delivery updates，選階段、實際日期、公開說明和已核准的官網圖片或 MP4 位址。勾選核實後新增。進度顯示最新一筆日期的階段，沒有證據時保留空白。已寫入的紀錄採附加方式，請發布前複核。進行中的展覽機不要使用業務分頁。

## 建議內容節奏

下表是素材複核日，運輸及安裝里程碑按實況填寫。系統沒有自動造文、寄信或排程外發。

| 日期 | 現場或業務工作 |
| --- | --- |
| 1/5 | 核准並換上麻豆六支各 10 秒片段。逐站核對畫面、去除機密細節，保留 PLUS 示意 |
| 1/6–1/9 | CES 每日確認免登入首畫面、選站、播放及預約入口。業務分頁核對新需求 |
| 1/20、2/3、2/17 | 每兩週檢查出廠試車、裝櫃海運、加州定位與試跑紀錄。只發已證實的里程碑及公開素材，必要時另約導覽 |
| 2/22–2/28 | 業務逐筆確認加州時段、攜帶板型和到訪安排，敏感地址僅向已確認的訪客提供 |

## 素材及事實來源

- 精簡展示外觀 `web/static/line.gz` 與展示動作源於內部模擬器 2.2 Premium 的合併表面。相機、參觀熱點及配置另行實作。使用原設備字標、官方 [PV 標誌](https://www.pvcirconomy.com/images/pv-infinity.svg)、Manrope、Three.js 與 Lucide，授權檔與前端同目錄。外觀在瀏覽器可以擷取，公開 GitHub 也會提供檔案本身。
- 3.0 Process 改用 Engineering drawing 根目錄下 Premium、Basic、Economic 三份 2.3 整線組合圖，取代 r1 幾何基準。後平台另補單滾輪除膠單元。機構使用分件網格 `web/static/components.gz`，感測器與支架依本機 r2 校位，部分新增件採示意外形。展示網格可由瀏覽器擷取。原始 STEP、裝配樹及校位表不隨建置發送。
- Process 依模擬平台將鋁擠、氣壓、馬達、油壓、數位感測、類比感測和影像分色。鋁擠透明度為 75%，重疊的槽面只混色一次。雙擊聚焦，按住 Shift 雙擊優先選取鋁擠。3.0 分件支援 Isolate part 與 Show assembly。
- r2 校位供工程審查。SI-04、SF-06、SF-09、SF-10 缺安裝基準或圖面。透明玻璃光電檢出、感測距離、導輪與板邊間隙、動態干涉及除膠效果仍待驗證。
- [官網產品規格](https://www.pvcirconomy.com/pv-circulator/?market=US#specification)及[營運試算](https://www.pvcirconomy.com/business-case/?market=US#operation)。玻璃純度及 Basic、Premium 進料重量回收率依官網說明。未把未附報告的 SGS 背書或零排放當成已驗證結論。
- 01、03、04、05、07 暫用[官網運轉影片](https://www.pvcirconomy.com/videos/pvc-operation.mp4) 0、12、25、45、62 秒片段。02 配[辨識畫面](https://www.pvcirconomy.com/videos/pvc-process-02.mp4)，06 配[集料畫面](https://www.pvcirconomy.com/videos/pvc-process-06.mp4)。片段每段約 10 秒，並非已交付的麻豆新片，可在 web/process.js 替換。
- 面板目錄使用[官網查詢 API](https://www.pvcirconomy.com/api/panel-models/?q=CS6)，單次最多列出 30 筆，可跨搜尋勾選 20 款。本機驗證時上游回報 uploaded-reference，沒有證據確認總數為 456。

## 回收物料卡

單點 3D 收料位置或選擇工站卡 Output 下方的物料名稱。03 太空包顯示接線盒，04 平台車顯示鋁框，05 兩袋共用背板切屑卡，06 過濾桶袋顯示 EVA、旋風桶袋顯示電池粉末，07 出料平台顯示玻璃。Economic 的 05 顯示完整片單次銑除背板、EVA 與電池層的混料，07 顯示留有安全餘量的玻璃。破片僅去背板後送往粉碎機。工站編號維持工站介紹，Process 雙擊仍可聚焦。關閉物料卡可返回先前視角。

六張示意圖位於 `web/static/material-*.webp`。更換時將實拍照片放到 `web/static/` 的第一層，再於 `web/recovered.js` 對應項目設定 `photo`（例如 `'/sample-junction.webp'`），卡片和放大圖將改標 Sample photo。批次、檢測、用途和市價欄位留空時顯示 Pending verification。PLC 的重量和估價器的財務假設分開管理。啟動本機排演版後可執行 `node tools/material-test.js` 驗證點選。

## 配方與換料

- Recipe 從 R740 唯讀的 pv_ces_panel_models 查詢官網公開面板目錄快照，依型號帶入重量。可改用自訂重量。來源有 22,531 筆，其中 83 筆有已驗證重量。尺寸、構造和重量標示來自快照，3D 板型仍是展示模型。此表獨立安裝，排演庫只有兩筆範例。用 `node tools/panels.js verify <本機目錄檔>` 逐筆核對，目錄檔不進 Git。
- Stations 依各片進度同步顯示工站動作、燈號、各容器淨重與容量。Recovery 可選容器和起始負載，黃燈 75%、橙燈 90%、紅燈 100% 停機。Change 暫停產線，預設由人員按 Change 更換接線盒袋及銑削太空包，操作員用電動拖板車換袋。系統自動叫 AGV 更換鋁框車及玻璃棧板。換料後按 Resume。練習負載不計入累計回收量，滿載餘料留到下一容器。重量依[官網公開試算](https://www.pvcirconomy.com/pv-circulator/?market=US)比例估算，分流、運動、門檻與換料皆為示意。
- PLC Monitor 的 Auto Resume 預設關閉。啟用後會模擬人員換袋及 AGV 換車換棧，服務結束後自動續跑。搭配 Auto feed 可連續執行整批。Pause、Step、Stop 與手動逐片進料仍由使用者控制。
- Recovery 顯示本批換料停機時間與排除該時間後的參考產能。理料與出料並行，不估算時間、不計入停機。沿用換袋 10 秒、換車 8 秒、玻璃換棧含升降 75.37 秒的展示假設，均未經現場量測。進料換棧只計入後段加工結束後仍要等待的時間。首次上料計入啟動時間。Throughput 及傳入試算器的產能包含換料停機，手動操作按鈕的等待時間不計入。
- Stations 的 01 Infeed 顯示目前棧板的剩餘片數與百分比。每片離開棧板即扣除，換棧後以新棧實際上料片數為分母。例如 25 片分兩棧，第二棧從 5 / 5（100%）開始。剩餘量 ≤25% 黃燈、≤10% 橙燈、0% 紅燈。最後一片離棧立即呼叫 AGV，待升降台降妥後移走空棧。有後續需求就送新棧，最後一棧只回收空棧。
- PLC Monitor 的 Stations 在各集料重量下方顯示與 Recovery 同步的容量條和百分比。銑削站的旋風筒與過濾桶各自顯示，鋁框車以堆高為限制時標記 Height。
- 04 鋁框車同時監看 100 kg 和 355 mm 可用堆高。兩者取較高的使用率，75% 黃燈通知、90% 橙燈警報。可按 Level frames 提前理料，重量不變。下一組若因堆高放不下，模擬人員在生產中理料，無須按 Resume。若整理後仍無空間或下一組會超重，系統自動叫 AGV 換車，再按 Resume。鋁框整組入車，不拆分重量。堆高為展間簡化估算，非實機感測。可在 Recovery 選 Frame cart，空車時按 Simulate uneven frames 練習。
- 點擊工站會自動靜音播放可用的實拍短片。按影片右上角可放大、慢放、暫停、拖曳及切換 Detail 銳化，現有來源為 720p。Process 可雙擊零件聚焦，05、06 工站可按 First filter 看第一道過濾桶的擋板與濾網。色彩與粒徑為流向示意。Rendered 保留不鏽鋼外觀。
- 2.2 Premium 以 1,629 mm 標準模擬板為基準，標準首片時間 314.52 秒含整棧進料，標準連續出料間隔 75.83 秒。各站依工序時間並行，接收站忙碌時等待。1,525 至 2,199 mm 採標準模擬樣本按板長內插，其餘顯示參考時間。3.0 依製程重排站內動作，保留原有展示用的各站工時。換棧時後段持續加工，前棧完成且新棧就位後，預設等候 Resume。人工停等不計入模擬時間。
- 2.2 Premium 的 05、06 銑削動畫依每片工序時間計算 X 送料與 Y 橫移，四刀、滑座、集塵罩和曲柄同步。建議使用 1× 觀察。標準片兩站各有 40.01 秒的切削時段，約 28 次橫移往復。不同板長仍使用固定尺寸展示板，依工序時長調整動畫。以上採模擬數據，尚未以實機校準。3.0 使用相同的銑削運動模型。Economic 由銑一直接銜接後平台。
- 3.0 的 Process 依《PV Circulator 2.3 製程說明與感測器關聯》r2 第 5 節。01、02 共用取片機構。站內由 1.5 kW 馬達帶動螺桿及雙側剪刀腳，升起輸送架與龍門，伸出吸盤後下降找板，必要時由站外平台接力。吸盤拉入後交給壓輪及雙排帶。SM-06 啟動抬輪與夾正，SM-07 停帶。回輸送高度並放開導輪後秤 W0。停帶時量厚度、板寬與分層厚度。
- 依後續機構說明，Premium 以接線盒端先進料。固定掃描線由 r2 的 X＝690 mm 移至模擬座標 X＝−50 mm。SM-07 位於 X＝1,191 mm，停帶前已掃過 1,241 mm，涵蓋 1,500 至 2,250 mm 板長的前半部。剩餘區域在出站時掃完。這是沿進料方向的幾何檢查，實機視野、遮擋與安裝公差仍待確認。
- 03 只在 3.0 Premium 裝設。移除的接線盒先停在承料盒，板片送出後承料盒橫移 400 mm，經擋板卸盒，再返回。示範每片排料一次。04 依配方板長預調螺桿，板尾量到的長度只用於核對。接板後秤 W1、夾正、頂升。拆框刀組帶著半開氣缸及油壓旋轉下壓缸向外移動。半開氣缸觸框，磁簧開關跳脫後才判定半開到位。下壓缸旋轉 90° 並壓住鋁框，防止翻轉。刀刃直接抵住鋁框內緣下側向外推，先短邊後長邊。托框並降板後秤 W2，以差值估算鋁框重量。送板後再排框、轉向入車。07 在出料前清潔玻璃。
- 示範沿用 20 片棧板和固定約 1.63 m 板型。螺桿預調及節拍會隨有效配方板長改變，模型無法用來檢核實際尺寸或碰撞。剪刀腳臂長、螺桿導程、升降行程、半開氣缸觸發位移、刀刃接觸高度、排料時長、落框路徑及重量均為展示估算。尚待確認的感測器、故障聯鎖及試車數據不作為已驗證項目。展間沿用換車暫停的模擬規則。
- 批次生產依每片的定位與表面狀況模擬七站耗時差異。銑削時間隨切削行程比例變化，其他工序使用有界的時間偏差。這些變化是展間假設，尚無逐片實測資料校準。單片預覽仍使用標準時間。每批重新取樣，暫停、切換倍速、跨棧與同步導覽保留同批設定。
- 在 PLC Monitor 的 Event log 展開已完成的面板，查看各站作業秒數與標準差值。各站作業時間不含等待，首片時間及相鄰出料間隔包含前後站等待。工站並行時，各站秒數不能直接相加來推算出料間隔。
- 07 出料平台預升，每收一片下降約 3.375 mm（展示基準為玻璃 3.2 mm 加殘留 EVA 0.175 mm）。交換時才降至底部，AGV 更換空棧後再預升。

## 資料庫和發布

R740 的 website_db 使用獨立的 pv_ces_access、pv_ces_questions、pv_ces_rooms、pv_ces_updates、pv_ces_events、pv_ces_customers、pv_ces_sessions。web_app 只授予展間各表需要的讀寫權。管理員建表腳本只由工作站執行，已安裝的資料庫勿重建。憑證、私鑰、連線位址、業務台暫時憑證及客戶資料不進 Git。應將這七表納入既有備份及資料保留管理，本次不包含主機備份驗收。

- `npm run db -- verify` 唯讀查驗。 `npm run db -- smoke` 執行應用情境並回滾。
- `npm test` 執行資料庫、API、配置與動畫測試。 `npm run browser` 需先啟動排演服務，使用 Chrome 實測兩個瀏覽器情境。測試腳本會先核實 sandbox 狀態。
- 本機 .env.local 僅存 PG_HOST。密碼取自 Mac 鑰匙圈，雙向 TLS 憑證位於既有 .postgresql/pv-circonomy 目錄。正式服務與排演服務分用連接埠，僅限回送介面。
- 獨立的 Vercel 專案由 main 建置。自訂網址須有對應 DNS。原員工網域及既有 Vercel 服務保留。vercel.json 指定測試、建置與 dist，Vercel API 僅接受正式環境 main 及目標網址同源請求。Preview 不配置正式連線。
- 正式環境限定 PG_HOST、PG_PORT、PG_DATABASE、PG_USER、PG_PASSWORD、PG_CA_CERT、PG_CLIENT_CERT、PG_CLIENT_KEY。僅使用 web_app。CES_SALES_KEY 為可選的獨立高熵業務存取金鑰，缺少時管理介面不開放。

### 開發信和社群連結

業務台 Marketing 可直接複製 [Apollo Email](https://www.pvcirculator.com/?utm_source=apollo&utm_medium=email&utm_campaign=us_demo_2027) 與 [LinkedIn](https://www.pvcirculator.com/?utm_source=linkedin&utm_medium=social&utm_campaign=us_demo_2027) 連結。若需區分貼文或信件版本，增加 utm_content。請保留 UTM 以免轉址後來源遺失。首頁和分享卡使用不含追蹤參數的正式網址。網站端追蹤開始於訪客進站，不含信件開信或貼文曝光。
