# PV Circulator · 數位展間

公開展間由 GitHub main 部署至 [Vercel](https://pvcirculator-simulator.vercel.app/)，正式入口為 [www.pvcirculator.com](https://www.pvcirculator.com/)。業務台在本機執行，與公開展間共用正式資料庫。內部模擬器及員工登入維持原狀。

## 開啟與驗收

| 用途 | 入口 | 資料 |
| --- | --- | --- |
| 訪客 | [本機展間](http://127.0.0.1:4271/) | R740。送出表單會新增正式紀錄 |
| 展場共用機 | [兩分鐘閒置復歸](http://127.0.0.1:4271/?kiosk=1) | 同上。導覽中暫停閒置計時。使用獨立瀏覽器，勿開業務台 |
| 業務 | 展間執行時，雙擊 `開啟業務台.command` | 本機受控使用者的專用分頁。含客戶資料，請勿投影或交給訪客 |
| 排演 | `npm run dev` 後開 [測試展間](http://127.0.0.1:4272/) | 記憶體 PostgreSQL。重啟即清空，與正式資料分開 |

本機服務停止後，雙擊 `開啟展間.command` 或在專案執行 `npm start`。首次安裝或重建相依套件用 `npm ci`。需有 Node.js、npm、Mac 鑰匙圈和既有用戶端憑證。伺服器啟動時驗證 R740 身分與四張表的權限。無法連線時停止，絕不自動改用排演庫。測試模式另開業務台可在同一個專案執行 `PORT=4272 npm run sales`。

## 三分鐘導覽

1. **第一分鐘**　首頁預設全寬 Rendered，可切換為 Process，鋁擠型透明度 75%。Rendered 保留原站 2.2 Premium 的機身配色、機罩與白底，白灰鈑金呈現細紋粉體烤漆，提供 Operator 與 Service 視角。直立集塵筒使用拉絲不鏽鋼材質，反射隨視角移動。旋風筒、錐底與下段直筒沿用集塵箱的烤漆，風管依原路徑呈現波紋。鏡頭與產線靜止時提高取樣解析度並加強接觸陰影。在 03、05、06 工站按 Bags 可切換白色開口吊袋近景。03 拆盒的 0.8 m 立方袋直接掛在機身。05、06 各用兩個 1 m 立方袋，集塵筒用原立柱加掛勾，旋風筒用獨立架。尺寸只計袋身，掛勾、吊帶和棧板為展示示意。01 進料使用黃黑叉車式 AGV，車身造型依照片示意。雙叉跟隨公開動畫的搬運及下降軌跡，未驗證實機尺寸、載重或轉彎空間。Premium 依序為 01 進料、02 量測、03 接線盒、04 拆框、05 銑削一、06 銑削二、07 玻璃出料。PLUS 為獨立選配。
2. **第二分鐘**　在頁首 Guided tour 右側按 Virtual PLC。預設收合，按鈕在展開時為黑底白字，桌機開啟時在右側佔 25%，可拖曳分隔線或雙擊恢復，手機點按後於下方展開。以 ?plc=1 開啟可直接顯示。Start 會檢查展示配方（預設 20 片、每片 19 公斤，模擬上限 1,000 公斤）。預設自動進料，每棧最多 20 片、1,000 公斤。Panels per batch 為整批片數，例如 45 片依序載入 20、20、5 片。每棧由系統呼叫 AGV 送入一次，待 AGV 退出後按 Resume。前片離開量測區後才從同棧取下一片。手動模式逐片按 Feed。長按 Stop 一秒停止進料，已進線的板片繼續完成。Reset 清空批次和回收重量。底欄 Start line 可直接預覽、拖動時間軸或連續播放。Step 會讓目前工站跑完後暫停，點工站可跳轉並查看特寫。Event log 僅保留本頁最近 60 筆模擬事件。預設播放 16 倍速，可選 1、2、4、8、16、32 倍速。此為瀏覽器端動畫，不連實機、不寫 PLC，減配跳過的工站保留原編號。工程 I/O、手動軸控、刀路、故障演練、BOM 和原始 CAD 不在前端檔案中。
3. **第三分鐘**　用 Measure 選擇英尺或公尺，點兩點量距離，輸入廠房長寬、通道與一或兩條線。40′ HC 與 53′ trailer 比對單條整線與內部平面。每條線四周暫按 1.5 m，另加共用通道。這些值只作初步比較，需另核實轉彎、拆裝、裝載、載重與現場要求。
4. Configure 可直接選擇 2.2 Premium、3.0 Premium、3.0 Standard（原 Basic）或 3.0 Economic，按 View line in 3D 套用。3.0 使用 2.2 展示模型示意配置，兩種 Premium 共用七站外觀。Standard 及 Economic 分別示意五站及四站。留下公司與 Email 或有 MOU 連結後，可比較占地及電力、選配 PLUS、查看營運試算及詢價。3.0 尺寸和用電沿用既有參考資料，PLUS 預留空間依直線排列估算。
5. 右下 Book a tour 和 US updates 的預約入口都在桌機右側 25% 開啟表單，左側 3D 可繼續操作。手機直向在 3D 下方填表。切換至 Virtual PLC 暫時保留表單，按 × 或 Esc 則清除草稿。表單收集姓名、聯絡資料、2027 年 2 月 22–28 日的偏好日期和加州時間、選帶的面板型號及備註。此區間是對「2 月底」的規劃假設。未接正式日曆，預約由業務人工確認。查不到型號可填備註。本站不會自行寄信或保證可試跑。

## 業務台

- 在 Leads & visits 查看聯絡資料、預約需求及面板清單，更新跟進狀態。對已簽 MOU 的公司核實後才建立連結。連結只在建立時顯示，持有連結的人可看同一公司浮水印、留言與回覆。遺失或誤傳時在 MOU links 撤銷。新連結至少有效 30 天，CES 期間簽發的連結涵蓋至加州 2 月底。業務台 Questions 可回覆問題，來賓可在同站或公司選單查閱。訪客端每 30 秒重新檢查存取權。
- 先按 Host a guided tour，點房號複製連結。另一個瀏覽器用連結或 Guided tour 輸入房號。20 分鐘內同步鏡頭、工站、播放和畫筆，轉動鏡頭會清掉原視角的筆跡。表單、名單、MOU 連結及桌面不參與同步。用 End tour 提前結束。本機正式業務台產生公開展間連結，排演服務只產生本機連結。
- 在有權限的分頁關閉業務台，開 US updates，選階段、實際日期、公開說明和已核准的官網圖片或 MP4 位址。勾選核實後新增。進度顯示最新一筆日期的階段，沒有證據時保留空白。已寫入的紀錄採附加方式，請發布前複核。進行中的展覽機不要使用業務分頁。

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
- [官網產品規格](https://www.pvcirconomy.com/pv-circulator/?market=US#specification)及[營運試算](https://www.pvcirconomy.com/business-case/?market=US#operation)。玻璃純度及 Basic、Premium 進料重量回收率依官網說明。未把未附報告的 SGS 背書或零排放當成已驗證結論。
- 01、03、04、05、07 暫用[官網運轉影片](https://www.pvcirconomy.com/videos/pvc-operation.mp4) 0、12、25、45、62 秒片段。02 配[辨識畫面](https://www.pvcirconomy.com/videos/pvc-process-02.mp4)，06 配[集料畫面](https://www.pvcirconomy.com/videos/pvc-process-06.mp4)。片段每段約 10 秒，並非已交付的麻豆新片，可在 web/process.js 替換。
- 面板目錄使用[官網查詢 API](https://www.pvcirconomy.com/api/panel-models/?q=CS6)，單次最多列出 30 筆，可跨搜尋勾選 20 款。本機驗證時上游回報 uploaded-reference，沒有證據確認總數為 456。
- [40 呎高櫃](https://www.hapag-lloyd.com/en/services-information/cargo-fleet/container/40-standard-high-cube.html)及[53 呎拖車內部尺寸範例](https://storagetrailersllc.com/files-static/VanSpecs.pdf)。實際車型可能不同。

## 配方與換料

- Recipe 從 R740 唯讀的 pv_ces_panel_models 查詢官網公開面板目錄快照，依型號帶入重量。可改用自訂重量。來源有 22,531 筆，其中 83 筆有已驗證重量。尺寸、構造和重量標示來自快照，3D 板型仍是展示模型。此表獨立安裝，排演庫只有兩筆範例。用 `node tools/panels.js verify <本機目錄檔>` 逐筆核對，目錄檔不進 Git。
- Stations 依各片進度同步顯示工站動作、燈號、各容器淨重與容量。Recovery 可選容器和起始負載，黃燈 75%、橙燈 90%、紅燈 100% 停機。Change 暫停產線，接線盒袋及銑削太空包須由人員按 Change，操作員用電動拖板車換袋。系統自動叫 AGV 更換鋁框車及玻璃棧板。換料後按 Resume。練習負載不計入累計回收量，滿載餘料留到下一容器。重量依[官網公開試算](https://www.pvcirconomy.com/pv-circulator/?market=US)比例估算，分流、運動、門檻與換料皆為示意。
- 04 鋁框車同時監看 100 kg 和 355 mm 可用堆高。兩者取較高的使用率，75% 黃燈通知、90% 橙燈警報。下一組若放不下，先暫停再提示處置。按 Level frames 模擬理料，重量不變。若整理後仍無空間或下一組會超重，系統自動叫 AGV 換車，再按 Resume。鋁框整組入車，不拆分重量。堆高為展間簡化估算，非實機感測。可在 Recovery 選 Frame cart，空車時按 Simulate uneven frames 練習。
- 點擊工站會自動靜音播放可用的實拍短片。按影片右上角可放大、慢放、暫停、拖曳及切換 Detail 銳化，現有來源為 720p。Process 可雙擊零件聚焦，05、06 工站可按 First filter 看第一道過濾桶的擋板與濾網。色彩與粒徑為流向示意。Rendered 保留不鏽鋼外觀。
- 2.2 Premium 以 1,629 mm 標準模擬板為基準，首片 314.52 秒含整棧進料，銜接順暢時相鄰出料間隔 75.83 秒。各站依工序時間並行，接收站忙碌時等待。1,525 至 2,199 mm 採標準模擬樣本按板長內插，其餘顯示參考時間。3.0 為配置示意。跨棧先完成前棧，再送下一棧。人工停等不計入模擬時間。
- 07 出料平台預升，每收一片下降約 3.375 mm（展示基準為玻璃 3.2 mm 加殘留 EVA 0.175 mm）。交換時才降至底部，AGV 更換空棧後再預升。

## 資料庫和發布

R740 的 website_db 使用獨立的 pv_ces_access、pv_ces_questions、pv_ces_rooms、pv_ces_updates。web_app 只授予展間各表需要的讀寫權。管理員建表腳本只由工作站執行，已安裝的資料庫勿重建。憑證、私鑰、連線位址、業務台暫時憑證及客戶資料不進 Git。應將這四表納入既有備份及資料保留管理，本次不包含主機備份驗收。

- `npm run db -- verify` 唯讀查驗。 `npm run db -- smoke` 執行應用情境並回滾。
- `npm test` 執行資料庫、API、配置與動畫測試。 `npm run browser` 需先啟動排演服務，使用 Chrome 實測兩個瀏覽器情境。測試腳本會先核實 sandbox 狀態。
- 本機 .env.local 僅存 PG_HOST。密碼取自 Mac 鑰匙圈，雙向 TLS 憑證位於既有 .postgresql/pv-circonomy 目錄。正式服務與排演服務分用連接埠，僅限回送介面。
- 獨立的 Vercel 專案由 main 建置。自訂網址須有對應 DNS。原員工網域及既有 Vercel 服務保留。vercel.json 指定測試、建置與 dist，Vercel API 僅接受正式環境 main 及目標網址同源請求。Preview 不配置正式連線。
- 正式環境限定 PG_HOST、PG_PORT、PG_DATABASE、PG_USER、PG_PASSWORD、PG_CA_CERT、PG_CLIENT_CERT、PG_CLIENT_KEY。僅使用 web_app。CES_SALES_KEY 為可選的獨立高熵業務存取金鑰，缺少時管理介面不開放。
