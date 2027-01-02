// Public navigation guidance only. The workspace checks access when a link opens.
export const topics = [
  {
    key: 'tour', action: 'help',
    en: 'In 3D tour, select a yellow number or station name for a close-up. Drag to rotate and scroll or pinch to zoom. Choose Process to look inside or Rendered to see the enclosed line.',
    zh: '在 3D tour 點黃色編號或工站名稱，就能近看該站。拖曳可旋轉，滾輪或雙指可縮放。選 Process 查看內部，選 Rendered 查看整條產線的外觀。',
    examples: [
      'Where can I spin the 3D tour around and get a closer look at a station?',
      'Can I see inside the line instead of just its outer shell in the 3D view?',
      'How do I jump straight to one station in the virtual tour?',
      'Is there a way to zoom in on those numbered spots in the 3D tour?',
      'Where do I switch between the process view and the rendered line?',
      '我想在 3D 導覽裡轉一轉產線，從哪裡看？',
      '虛擬導覽可以直接放大看某個工站嗎？',
      '哪裡能把整線外觀切換成看內部流程的畫面？',
      '3D 畫面上的黃色編號要怎麼用來看近一點？',
      '我想在立體導覽裡找到特定工站，該點哪裡？',
      'spin the model', 'view different angles', 'Can I see inside the enclosure', '看模型外觀', '切換製程視角', '黃點代表什麼', '從上面看機台',
      '3D tour', 'How do I explore a station?', 'What do the yellow numbers mean?', 'How do I rotate or zoom in?', 'Can I look inside the machine?', 'Show me around the showroom',
      '3D 導覽', '怎麼看各個工站？', '黃色數字是什麼？', '怎麼旋轉或放大模型？', '想看看設備內部'
    ]
  },
  {
    key: 'specs', action: 'help',
    en: 'Choose a model in Configure, then open Specs beside the 3D view. Check the model name at the top before reading the listed capacity and panel dimensions. Ask the team about any specification that is missing.',
    zh: '先在 Configure 選擇機型，再點 3D 畫面旁的 Specs。核對上方機型名稱後，可查閱列出的產能與面板尺寸。未列出的規格請向團隊確認。',
    examples: [
      'Hourly processing rate', 'panels per hour throughput', 'standard panel capacity per hour', '模組長寬限制', '核對模組尺寸', '適用模組長寬', '每小時幾片',
      "Where can I check a selected model's panels-per-hour capacity?",
      'Which page lists the panel dimensions supported by each model?',
      'I picked a configuration; where are its technical specs?',
      'How can I compare the hourly throughput shown for a model?',
      'Where do I find capacity and panel size details next to the 3D view?',
      '我選好機型了，哪裡可以看規格表？',
      '想查這款設備每小時能處理多少面板，要去哪裡看？',
      '哪裡列有各機型適用的面板尺寸？',
      '3D 畫面旁邊的設備產能資料在哪？',
      '如何確認目前看到的是所選機型的技術規格？',
      'machine model specifications', 'equipment capacity per hour', 'dimensions of solar panels', '技術規格', '機型的規格參數', '規格表', '可以處理多大的板子',
      'Specs', 'Where are the technical specifications?', 'What is the rated capacity?', 'Which panel sizes are listed?', 'How do I choose a model?', 'Show me the 3.0 Standard specs',
      '設備規格', '額定產能在哪裡？', '想查支援的面板尺寸', '怎麼選擇機型？', '哪裡看 3.0 Standard 的規格？'
    ]
  },
  {
    key: 'measure', action: 'help',
    en: 'Open Measure in the top bar. Enter the dimensions of your space and choose the number of lines to preview the floor plan. Use the project drawings for the approved layout.',
    zh: '在上方選 Measure，輸入廠房尺寸與產線數量，預覽平面配置。正式配置請以專案核准圖面為準。',
    examples: [
      'Can I preview how many lines might fit in my factory space?',
      'Where do I enter my floor dimensions to see a possible layout?',
      'Is there a tool for trying different numbers of production lines in a room?',
      "I'd like to sketch out the footprint using my building's measurements; where is that?",
      'How do I see a floor-plan preview for the space I have?',
      '我想看看廠房空間大概能放幾條產線，去哪裡試？',
      '哪裡可以輸入場地長寬，預覽平面配置？',
      '有沒有工具能試排不同數量的產線？',
      '想先用廠房尺寸看看設備怎麼擺，有配置預覽嗎？',
      '我的空間大小已經量好了，要在哪裡看產線占地示意？',
      'floor plan', 'building footprint', 'factory space needed', 'site layout', '廠房需要多大', '平面圖', '量測空間', '模擬廠區擺放',
      'Measure', 'How much floor space is needed?', 'Will the line fit in my factory?', 'Where is the floor plan?', 'Can I enter my building dimensions?', 'Show a two-line layout',
      '場地量測', '廠房空間放得下嗎？', '怎麼看平面配置圖？', '哪裡輸入廠房長寬？', '想看兩條產線的平面佈局'
    ]
  },
  {
    key: 'estimate', action: 'help',
    en: 'Open Quick Estimate and choose a reference region. Use By Volume to estimate EBITDA from the monthly panel volume. By Goal estimates the monthly panel count needed for a monthly EBITDA target. Expand Assumptions & EBITDA to review the inputs behind the result.',
    zh: '開啟 Quick Estimate 並選擇參考地區。用 By Volume 依月處理量估算每月 EBITDA，或用 By Goal 反推每月 EBITDA 目標所需的每月面板數量。展開 Assumptions & EBITDA 可查看估算依據。',
    examples: [
      'Where can I estimate monthly EBITDA from the number of panels we process?',
      'How many panels per month might we need to reach an earnings target?',
      'Is there a quick financial projection based on our monthly volume and region?',
      'Can I see the assumptions behind the monthly EBITDA estimate?',
      'Where do I work backward from a monthly profit goal to a panel count?',
      '我想用每月處理片數試算 EBITDA，該去哪裡？',
      '如果有每月 EBITDA 目標，哪裡可以反推需要處理多少片？',
      '有沒有依地區和月處理量做的收益試算？',
      '這個每月獲利預估是根據哪些假設算的？',
      '我想粗估一個月能賺多少，網站哪裡可以輸入處理量？',
      'calculate expected returns', 'recycling economics', 'EBITDA target', 'estimated profit', '試算報酬', '收益計算', '每月處理量目標',
      'Quick Estimate', 'Where is the calculator?', 'How do I estimate monthly EBITDA?', 'Can I enter a profit goal?', 'How many panels per month would I need?', 'What assumptions does the estimate use?',
      '快速估算', '怎麼試算每月收益？', '想用目標反推月處理量', 'EBITDA 試算在哪裡？', '如何看估算的假設條件？'
    ]
  },
  {
    key: 'quote', action: 'live',
    en: 'For equipment pricing or a formal quotation, open Live chat and tell the team which model you are considering. If the team is offline, use Open email app. Quick Estimate shows planning figures only.',
    zh: '要詢問設備售價或索取正式報價，請開啟 Live chat，告訴團隊你想了解的機型。若團隊離線，可選 Open email app。Quick Estimate 的試算僅供規劃參考。',
    examples: [
      'Cost to buy a model', 'how much is a 3.0 machine', 'purchase price for standard model', '我想買一台', '問業務價錢',
      'Who can give me a formal quote for the equipment?',
      'Where do I ask how much a production line costs to buy?',
      "I'm considering a model and want its selling price; whom should I contact?",
      "Can someone send me a quotation for the equipment I'm looking at?",
      'Where can I discuss purchase pricing with the sales team?',
      '想知道這套設備的售價，應該去哪裡詢問？',
      '我可以向誰索取正式設備報價單？',
      '考慮購買某個機型，哪裡能跟團隊談價格？',
      '網站上要從哪裡詢問整條產線的購置費用？',
      '想請業務針對設備提供報價，有什麼聯絡管道？',
      'sales quotation', 'buying equipment', 'request pricing', 'machine cost', '機器價格', '詢價', '一套多少錢', '我要買設備',
      'Price', 'Can I get a quote?', 'How much does the machine cost?', 'I need a formal quotation', 'Who can help with pricing?', 'Contact sales',
      '報價', '設備一台多少錢？', '想索取正式報價單', '請問售價', '我要找業務'
    ]
  },
  {
    key: 'signin', action: 'signin',
    en: 'Select the account icon at the top right. Staff choose Sign in with Microsoft. For first-time customer activation, choose Use your equipment account and enter the equipment account and initial password supplied by the company, then follow the prompts to set up your personal passkey. Returning customers choose Sign in with a passkey.',
    zh: '點右上角帳號圖示。同仁選 Sign in with Microsoft。客戶首次啟用選 Use your equipment account，使用公司提供的設備帳號與初始密碼，再依指示建立個人通行金鑰。後續登入選 Sign in with a passkey，使用個人通行金鑰。',
    examples: [
      'temporary password', 'first time machine ID', 'Microsoft work account sign in', 'factory team Microsoft login', '員工登入', '臨時密碼', '機器帳號', '如何註冊新帳號',
      'Where do employees sign in with their work Microsoft account?',
      "It's my first time as a customer; where do I activate my equipment account?",
      'How do I get back in using my personal passkey?',
      'Which login option should a staff member use for work?',
      'I received an initial equipment account; where do I start my customer sign-in?',
      '同仁要用公司的 Microsoft 帳號登入，入口在哪裡？',
      '客戶第一次拿到設備帳號，要從哪裡啟用登入？',
      '我之前設過個人通行金鑰，現在要從哪裡登入？',
      '員工的工作帳號登入選項在哪？',
      '第一次使用客戶平台，設備帳號登入入口怎麼找？',
      'equipment activation', 'passkey login', 'staff login', 'Microsoft 365', 'first sign-in', '首次登入', '通行金鑰', '啟用設備帳號', '微軟登入',
      'Sign in', 'How do I log in?', 'Where do staff sign in with Microsoft?', 'First customer login', 'Where do I enter my equipment account and initial password?', 'How do I use my passkey?', 'Activate my equipment account',
      '登入', '員工怎麼用微軟帳號登入？', '客戶第一次要怎麼啟用？', '設備帳號和初始密碼在哪輸入？', '如何用通行金鑰登入？', '我有 passkey'
    ]
  },
  {
    key: 'switch', action: 'signin',
    en: 'Open the account icon at the top right. Select Switch account to return to the sign-in choices, or Sign out to leave the workspace. If a remembered account appears at sign-in, choose Use another account.',
    zh: '點右上角帳號圖示。選 Switch account 重新選擇登入身分，或選 Sign out 離開工作區。若登入時出現已記住的帳號，可選 Use another account。',
    examples: [
      'logged in under wrong name', 'switch user on work computer', 'change from another user', '切換帳號登入', '用錯信箱換帳戶',
      "I'm signed in as the wrong person; where can I switch accounts?",
      'How do I sign out of this workspace and use another identity?',
      'The login screen keeps showing a remembered account; can I choose a different one?',
      "Where is the option to change who I'm signed in as?",
      'I need to leave this account and log in with another one; where do I go?',
      '現在登入的身分不對，要去哪裡切換帳號？',
      '我想登出這個工作區，改用另一個帳號登入。',
      '登入畫面一直顯示記住的帳號，怎麼選其他帳號？',
      '哪裡可以更換目前使用的登入身分？',
      '我需要先退出目前帳號再換人登入，選項在哪裡？',
      'change login', 'log off', 'logout', 'change user', 'signout', '登出', '換個帳戶', '切換使用者',
      'Sign out', 'Switch account', 'How do I log out?', 'I signed in as the wrong person', 'Can I use a different login?', 'Change user',
      '登出', '切換帳號', '我登入錯帳號了', '怎麼換人登入？', '我要改用其他身分'
    ]
  },
  {
    key: 'quick', action: 'signin',
    en: 'On a personal device, select Remember this device for 30 days. Quick Sign-in remembers your sign-in method and still asks you to verify your identity. To remove it, open the account menu and choose Forget this device.',
    zh: '在個人裝置上勾選 Remember this device for 30 days。Quick Sign-in 會記住登入方式 30 天，再次登入仍需驗證身分。若要取消，請在帳號選單選 Forget this device。',
    examples: [
      '每次都要重新登入', '記住本機', 'enable fast login',
      'Can this personal device remember my sign-in method for a while?',
      'Where do I turn on Quick Sign-in for my laptop?',
      'How do I stop this device from remembering my login method?',
      'Is there a way to make repeat sign-ins quicker on my own device?',
      'Where can I forget a device that was set up for quick login?',
      '我的個人電腦可以記住登入方式，方便下次快速登入嗎？',
      '哪裡可以開啟這台裝置的 Quick Sign-in？',
      '不想讓這台裝置繼續記住登入方式，要去哪裡取消？',
      '每次回來登入都要重新選方式，有快速登入選項嗎？',
      '之前設了記住此裝置，現在要從哪裡清除？',
      'forget this device', 'disable remembered sign-in', '30 days', '關閉快速登入', '清除記住裝置', '三十天記住裝置',
      'Quick Sign-in', 'Remember this device', 'Can I sign in faster next time?', 'How long is my login remembered?', 'Forget this browser', 'Do I still need to verify my identity?',
      '快速登入', '可以記住裝置 30 天嗎？', '下次怎麼登入比較快？', '取消記住這台電腦', '記住帳號後還要驗證嗎？'
    ]
  },
  {
    key: 'settings', action: 'signin',
    en: 'After signing in, select the account icon at the top right to see your active role. Choose My Setting to open the settings available to you in a new tab. Choose My Overview to return to your daily work.',
    zh: '登入後點右上角帳號圖示，可查看目前角色。選 My Setting 會在新分頁開啟你可使用的設定。要回到日常工作區，請選 My Overview。',
    examples: [
      '帳戶設定', '修改個人設定', '修改自己的帳戶設定', '目前帳戶角色',
      'Where do I open my account settings after signing in?',
      'How can I see which role is currently active on my account?',
      'I need to change something in My Setting; where is it?',
      'Where is the personal settings page in the account menu?',
      'How do I get from my account menu into the settings available to me?',
      '登入之後，我的帳號設定在哪裡？',
      '想查看目前使用的角色，要點哪裡？',
      '帳號選單裡的 My Setting 要從哪裡開啟？',
      '我想進入自己的設定頁面，入口在哪？',
      '目前這個帳號有哪些設定可以調整，去哪裡看？',
      'where is my role', 'see current role', 'profile settings', 'account menu', '個人設定', '看自己的角色', '帳號設定', '我是什麼身分',
      'My Setting', 'Where are my account settings?', 'What role do I have?', 'How can I check my role code?', 'Where is my profile?', 'Account menu',
      '我的設定', '我現在是什麼角色？', '角色代碼在哪看？', '怎麼打開帳號選單？', '個人設定在哪裡？'
    ]
  },
  {
    key: 'workspace', action: 'guide',
    en: 'Open My Overview from the account menu. Select your site and equipment, then use Orders, My Tasks or Updates. For manuals and the Workspace guide, select the question mark at the top right and choose Help & manuals.',
    zh: '從帳號選單開啟 My Overview，選擇廠區與設備後，可切換 Orders、My Tasks 或 Updates。若要查閱手冊或 Workspace guide，請點右上角的問號，再選 Help & manuals。',
    examples: [
      'Where is my main workspace with the selected site, equipment and documents?',
      'How do I get back to My Overview and open my work in tabs?',
      'Is there a guide to finding my way around the workspace?',
      'Where can I choose a site and equipment before opening a document?',
      'Can I keep the monitor and support alongside my desktop workspace?',
      '我要回到日常工作區，看廠區、設備和文件，入口在哪？',
      'My Overview 要從哪裡開啟？',
      '有沒有工作區的導覽，教我怎麼找到各個頁面？',
      '想先選廠區和設備，再開啟相關文件，應該去哪裡？',
      '桌面版工作區旁邊可以同時開監看和支援嗎？',
      'tabs', 'workspace columns', 'minimize panel', 'return to overview', '右側欄位', '工作區分頁', '首頁分割畫面', '最小化',
      'My Overview', 'How do I use the workspace?', 'How do I get my side panel back?', 'Can I keep several tabs open?', 'Where is the workspace guide?', 'What do I do after signing in?',
      '工作區導覽', '登入後要怎麼用？', '右側欄不見了怎麼找回？', '如何開啟分頁？', '想看工作區使用說明'
    ]
  },
  {
    key: 'staff', action: 'signin',
    en: 'As M01, open the account menu, choose My Setting, then Manage staff & roles. Use Add staff member for an existing Microsoft 365 identity. Review the role, order scope and dates before confirming. M01 includes MS08, but order access needs a separate assignment.',
    zh: 'M01 可從帳號選單進入 My Setting，再選 Manage staff & roles。用 Add staff member 新增已有 Microsoft 365 帳號的同仁，核對角色、訂單範圍和期限後再確認。M01 已含 MS08，訂單存取仍需另行指派。',
    examples: [
      'assign an employee to staff list', 'add new hire', 'add new staff with Microsoft 365', 'staff list', '授權新同仁',
      'Where can a staff administrator add a colleague and assign an internal role?',
      'How do I manage employee roles and order access for our Microsoft work accounts?',
      "I need to update an internal staff member's role dates; where is that managed?",
      "Where does a platform administrator set a colleague's staff permissions?",
      'Can I add an existing Microsoft 365 user as staff in the portal?',
      '平台管理員要在哪裡新增內部同仁並指派角色？',
      '我想調整員工的角色期限和訂單存取範圍，去哪裡管理？',
      '公司同仁已有 Microsoft 365 帳號，要怎麼加入員工名單？',
      '哪裡可以管理內部員工的權限與職務角色？',
      '我要替同事設定平台角色，員工管理入口在哪裡？',
      'new staff member', 'add staff to the team', 'grant employee role', 'create Microsoft staff account', 'administrator MS08', '內部同仁', '員工帳號', '新增專案經理', '管理原廠角色',
      'Staff & Roles', 'How do I add an employee?', 'Assign a project manager to an order', 'Where can M01 manage staff?', 'Do I need MS08?', 'How do I assign an M04 role?',
      '新增公司同仁', 'M01 怎麼管理員工權限？', '如何指派 M04 專案經理？', '需要另外申請 MS08 嗎？', '如何把訂單指派給同仁？'
    ]
  },
  {
    key: 'members', action: 'organization',
    en: 'If you manage customer members, select the equipment in My Overview. In Orders, choose Members & access, then Manage members & permissions. Choose a verified contact to invite or edit. Invitations appear in the portal for the member to accept.',
    zh: '有客戶成員管理權限時，先在 My Overview 選設備，再依序開啟 Orders、Members & access、Manage members & permissions。選擇已驗證的聯絡人進行邀請或編輯。受邀者需在平台接受邀請。',
    examples: [
      'invite plant users', 'invite a supervisor', 'buyer admin invite plant supervisor', '邀請廠長', '邀請客戶管理員',
      'Where can a customer administrator invite a colleague to access our equipment?',
      'How do I manage customer members and their permissions for a selected machine?',
      "I need to edit an invited customer's access; where is the member list?",
      "Where does our organization's equipment admin add a verified contact as a member?",
      'How can I manage who from our customer team can use this equipment portal?',
      '客戶企業管理員要在哪裡邀請同事使用設備平台？',
      '如何管理所選設備的客戶成員和權限？',
      '我想修改已邀請的客戶成員權限，名單在哪裡？',
      '要把已驗證的聯絡人加入設備成員，該去哪裡？',
      '我們公司哪些人可以使用這台設備的入口，要在哪裡管理？',
      'organization member management', 'invite teammate', 'remove team member', 'change role for customer user', '邀請成員', '客戶企業用戶管理', '成員移除', '撤權',
      'Members & access', 'How do I invite a customer member?', 'Add a colleague to our organization', 'Where can the organization administrator edit member roles?', 'How do I revoke a member’s access?', 'Manage customer users',
      '邀請企業成員', '如何新增客戶使用者？', '組織管理員在哪裡編輯成員角色？', '怎麼撤銷成員權限？', '邀請同事加入公司'
    ]
  },
  {
    key: 'permissions', action: 'guide',
    en: 'Select the equipment in My Overview. Open My Setting from the account menu and check My permissions. Ask your organization administrator about missing access. Finance, contracts and formal sign-off each require separate approval from the Organization Owner.',
    zh: '在 My Overview 選設備後，從帳號選單開啟 My Setting，查看 My permissions。若缺少權限，請聯絡企業管理員。財務、合約及正式簽認各需由 Organization Owner 另行核准。',
    examples: [
      'allowed actions', 'what am I allowed to do', 'check my allowed actions', '檢視我能進行的操作',
      'Where can I check what permissions my account has for this equipment?',
      "I can't access a contract; how do I check my own permissions?",
      'Who should I ask about missing access to financial information?',
      'Where do I see whether I have permission for formal sign-off?',
      'My access seems limited for this equipment; where can I review it?',
      '我要在哪裡查看自己對這台設備有哪些權限？',
      '合約頁面進不去，哪裡可以檢查我的存取權？',
      '如果缺少財務資料的權限，應該找誰確認？',
      '我要去哪裡看自己有沒有正式簽認的權限？',
      '選好設備後，在哪裡查看目前帳號的權限範圍？',
      'restricted access', 'finance and contracts', 'special rights', 'grant signatory rights', 'access to invoices', '權限不足', '財務合約', '權限範圍', '簽認權限',
      'My permissions', 'Why is access denied?', 'What can a customer administrator see?', 'Who can approve contract access?', 'Do I have permission to sign off?', 'Why is financial information missing?',
      '客戶權限', '為什麼我沒有存取權？', '企業管理員可以看財務嗎？', '合約權限誰核准？', '正式簽認需要另外授權嗎？'
    ]
  },
  {
    key: 'orders', action: 'orders',
    en: 'In My Overview, select the site and equipment. In Orders, choose Track my order before handover or Order details afterward. The customer view shows published updates for that assignment. Check whether the delivery date is marked Estimated or Confirmed.',
    zh: '在 My Overview 選擇廠區與設備。開啟 Orders，交機前選 Track my order，交機後選 Order details。客戶只能看到該指派範圍內已發布的進度。交期請留意 Estimated（預估）或 Confirmed（已確認）標示。',
    examples: [
      'Where can I see the latest published progress on my equipment order?',
      'How do I track my order before the equipment is handed over?',
      'Where can I find order details after handover?',
      'Is the delivery date on my order confirmed or just an estimate?',
      'I want to check the current delivery stage for our selected site; where is it?',
      '我的設備訂單目前進度到哪裡，可以去哪裡查？',
      '交機前要追蹤訂單，入口在哪裡？',
      '設備交機後，訂單明細要從哪裡看？',
      '訂單上的交期是預估的還是已經確認了？',
      '想看所選廠區設備的已發布交付進度，去哪裡找？',
      'shipment status', 'check production timeline', 'track delivery', 'expected arrival date', '查訂單', '何時出貨', '追蹤進度', '製造到哪了', '貨期',
      'Order progress', 'How do I check my order?', 'When is delivery?', 'Where can I track manufacturing progress?', 'Is the shipping date confirmed?', 'Order status',
      '訂單進度', '怎麼查詢我的訂單？', '預計什麼時候交貨？', '生產進度在哪裡？', '交期已經確認了嗎？'
    ]
  },
  {
    key: 'tasks', action: 'tasks',
    en: 'Choose the relevant equipment in My Overview and open My Tasks. Review the pending actions for that selection. If you expected a task, check that the correct equipment and role are active before asking the person who assigned it.',
    zh: '在 My Overview 選擇相關設備，再開啟 My Tasks，查看這個範圍的待辦事項。若找不到預期的任務，先確認目前的設備與角色，再向指派人核對。',
    examples: [
      'todays to do list', 'work waiting on me', '待辦', '今天的待辦事項', '有什麼待辦', '任務清單',
      'Where can I see the tasks waiting for me on this equipment?',
      "I was assigned an action but can't find it; where should I look?",
      'How do I open my pending work for the selected machine?',
      'Is there a list of things I still need to do in My Overview?',
      'Where are the outstanding tasks for my current equipment and role?',
      '這台設備有哪些待辦事項，在哪裡看？',
      '有人指派工作給我，我要去哪裡找那項任務？',
      '選好設備後，如何開啟我的待辦清單？',
      'My Overview 裡哪裡列出我還沒完成的工作？',
      '我找不到預期的任務，在哪裡查看目前設備的待辦？',
      'things to do', 'pending work', 'what is due', 'check my assignments', '待辦清單', '任務指派', '還有什麼事沒做', '工作項目',
      'My Tasks', 'What tasks do I need to do?', 'Where are my assigned tasks?', 'Why is my to-do list empty?', 'What is waiting for my review?', 'Pending actions',
      '我的任務', '在哪裡看待辦事項？', '找不到指派給我的工作', '還有什麼要處理？', '待辦清單為什麼是空的？'
    ]
  },
  {
    key: 'manuals', action: 'documents',
    en: 'After signing in, select your equipment in My Overview. Select the question mark at the top right to open My Support. Choose Help & manuals, then Manuals & Handover. Expand a title, then a chapter. The arrow beside the library shows available shortcuts. Viewing and downloading require separate permissions.',
    zh: '登入後在 My Overview 選擇設備，點右上角問號開啟 My Support，選 Help & manuals，再選 Manuals & Handover。點書名後展開章節。書庫旁的箭頭可展開可用的快捷入口。檢視與下載需要不同權限。',
    examples: [
      'Where is the equipment manual library after I sign in?',
      'How do I find a particular chapter in the user manual?',
      'I need to read the equipment documentation; where are the manuals?',
      'Where can I browse the manuals available for my selected equipment?',
      'Why can I view a manual but not download it?',
      '登入後要去哪裡找設備手冊書庫？',
      '使用手冊裡的特定章節要從哪裡找？',
      '我想閱讀所選設備的操作文件，手冊入口在哪？',
      '哪裡可以瀏覽這台設備提供的各種手冊？',
      '手冊可以看卻不能下載，要去哪裡確認相關權限？',
      'user guides', 'operator handbook', 'technical documents', 'download manual', '操作手冊', '使用說明書', '文件下載', '手冊權限',
      'Manuals', 'Where are my equipment manuals?', 'How do I find the operating manual?', 'Can I download a PDF?', 'Where are the illustrated instructions?', 'How do I open the document library?',
      '手冊', '設備操作手冊在哪裡？', '如何下載說明書 PDF？', '我要看圖文使用說明', '交機文件從哪裡開啟？'
    ]
  },
  {
    key: 'maintenance', action: 'documents', book: 'maintenance',
    en: 'In Manuals & Handover, choose Maintenance & repair and expand the relevant chapter. For a blank record form, look for Maintenance log template in the same library. Ask your project contact for the issued version if only a draft is shown.',
    zh: '在 Manuals & Handover 選 Maintenance & repair，展開所需章節。若需要空白保養紀錄表，可在同一書庫找 Maintenance log template。若只看到草稿，請向專案窗口索取正式版本。',
    examples: [
      'Where can I find the equipment maintenance and repair guide?',
      'Is there a blank maintenance log template in the document library?',
      'I need the issued maintenance guide rather than a draft; where should I look?',
      'Which manual section covers maintenance documentation?',
      'Where can I get a form for recording equipment maintenance?',
      '設備的保養與維修指南在哪裡？',
      '文件庫裡有空白的保養紀錄表可以找嗎？',
      '我需要正式版保養手冊，目前只看到草稿，該去哪裡詢問？',
      '手冊裡的維修保養章節要從哪裡開啟？',
      '想找記錄設備保養的空白表單，入口在哪裡？',
      'service manual', 'maintenance log', 'maintenance schedule', 'service records', '保養記錄', '維修保養手冊', '維護手冊', '保養表單',
      'Maintenance manual', 'Where is the repair handbook?', 'I need a maintenance log template', 'Show the service manual', 'Where can I find the maintenance record form?',
      '維修保養手冊', '保養紀錄表在哪裡？', '想查維護文件', '哪裡有維修說明書？'
    ]
  },
  {
    key: 'installation', action: 'documents', book: 'installation',
    en: 'Open Manuals & Handover for the selected equipment. Choose Installation for the installation manual or Site planning for the site guide. Check the document status and ask your project contact for any missing approved drawings.',
    zh: '開啟所選設備的 Manuals & Handover。安裝手冊請選 Installation，場地手冊請選 Site planning。請查看文件狀態，若缺少核准圖面，可向專案窗口索取。',
    examples: [
      'Where can I find the installation manual for the selected equipment?',
      'Is there a site planning guide for preparing the facility?',
      'Which document library section contains installation documents?',
      'I need the approved site drawings; where should I look or ask?',
      "Where is the guide for planning the equipment's installation site?",
      '所選設備的安裝手冊在哪裡？',
      '有沒有廠房場地規劃指南可以查閱？',
      '文件庫裡哪個區域放安裝相關資料？',
      '我想找已核准的場地圖面，應該去哪裡查或詢問？',
      '設備安裝場地的規劃文件要從哪裡開啟？',
      'site planning guide', 'site preparation', 'installation drawings', '安裝指南', '場地規劃手冊', '安裝圖面',
      'Installation manual', 'Where is the installation guide?', 'Do you have a site planning manual?', 'Which file covers site preparation?', 'Where can I find installation drawings?',
      '安裝手冊', '場地規劃手冊在哪？', '想找廠區準備文件', '哪裡可以看安裝圖面？'
    ]
  },
  {
    key: 'bom', action: 'documents', book: 'bom',
    en: 'Open Manuals & Handover and choose Parts list · Service BOM. Search by station, part name or code. If the list is a model preview, ask your project contact for the parts list matching the installed revision.',
    zh: '在 Manuals & Handover 開啟 Parts list · Service BOM，可依工站、零件名稱或料號搜尋。若畫面為機型預覽，請向專案窗口索取符合實際交付版本的零件表。',
    examples: [
      'Where can I search the service parts list for a station?',
      'Is there a bill of materials for the installed equipment revision?',
      'How do I find a spare part in the service BOM by its name?',
      'Where is the equipment parts list in the document library?',
      'The parts list looks like a preview; where can I get the one matching our delivered equipment?',
      '我要在哪裡搜尋某個工站的維修零件表？',
      '有沒有對應實際交付版本的設備 BOM？',
      '可以用零件名稱在服務料表裡查詢嗎？',
      '文件庫裡的設備零件清單在哪裡？',
      '現在看到的料表像是預覽，哪裡能找到實際設備版本的零件表？',
      'spare parts', 'bill of materials', 'part number', 'find component code', 'BOM表', '備品清單', '查詢料號', '零組件',
      'BOM', 'Where is the parts list?', 'How do I look up a part number?', 'Search for a spare part', 'Do you have a bill of materials?', 'Service parts catalogue',
      '零件表', '怎麼查詢料號？', '哪裡有備品清單？', '想找物料明細表', 'BOM 表在哪？'
    ]
  },
  {
    key: 'handover', action: 'documents', book: 'handover',
    en: 'Open Acceptance & handover in Manuals & Handover for reference documents. Check the order in My Overview for the published stage. The project moves to After handover only after site acceptance testing (SAT) is complete and handover is signed. Reading a file does not sign it.',
    zh: '在 Manuals & Handover 開啟 Acceptance & handover 查閱驗收資料。已發布的階段請看 My Overview 的訂單。完成 SAT 現場驗收及交機簽認後，才會進入 After handover。查閱文件不會完成簽認。',
    examples: [
      'Where can I read the acceptance and handover documents?',
      'How do I check whether the project has reached the handover stage?',
      'Where are the site acceptance reference documents kept?',
      'I want to see the published acceptance status for our order; where is it?',
      'Does opening a handover file count as signing it?',
      '驗收和交機的參考文件在哪裡？',
      '我要去哪裡確認專案是否已進入交機階段？',
      '現場驗收相關資料放在哪個文件區？',
      '想查訂單目前公布的驗收進度，應該看哪裡？',
      '打開交機文件閱讀，就代表已經簽認了嗎？',
      'handover milestone', 'handover progress', 'check handover', 'SAT status', 'acceptance and signoff', '交機狀態', '交機進度', '交機簽認', '驗收完成', '查詢驗收階段',
      'SAT', 'Where are the handover documents?', 'What is site acceptance testing?', 'When does the project move to after handover?', 'Does reading the acceptance form sign it?', 'Digital handover',
      '現場驗收', '數位交機文件在哪裡？', '何時才會進入交機後？', '完成 SAT 就算交機了嗎？', '看過驗收單就算簽認嗎？'
    ]
  },
  {
    key: 'plc', action: 'plc',
    en: 'Open PLC Monitor in the top bar. Select Guide to see the simulation controls, or Start to explore a simulated batch. The monitor runs in your browser and cannot control physical equipment.',
    zh: '在上方開啟 PLC Monitor。選 Guide 查看模擬介面說明，或選 Start 體驗批次模擬。這是瀏覽器中的模擬功能，無法控制實體設備。',
    examples: [
      'Where can I try the browser-based PLC simulation?',
      'Is there a guide to the simulated monitor controls?',
      'How do I explore a simulated batch in PLC Monitor?',
      'Can I open a demonstration of the production monitor in my browser?',
      'Where is the PLC Monitor simulator, and does it control real equipment?',
      '瀏覽器裡的 PLC 模擬功能在哪裡？',
      '有沒有模擬監看介面的導覽可以看？',
      '我想在 PLC Monitor 體驗模擬批次，要從哪裡開始？',
      '哪裡可以開啟產線監看的示範畫面？',
      'PLC Monitor 是模擬器嗎？會連動實體設備嗎？',
      'run virtual line', 'simulation controls', 'try the simulator', '模擬操作', '模擬功能', '線上模擬', '模擬生產線', '虛擬試跑',
      'PLC Monitor', 'How do I use the PLC simulator?', 'Where do I start a simulation?', 'How do I simulate a batch?', 'Is this connected to a real machine?', 'Show the virtual PLC controls',
      'PLC 模擬', '模擬器怎麼用？', '哪裡能試跑一批？', '這會控制現場機器嗎？', '如何開啟虛擬控制面板？'
    ]
  },
  {
    key: 'reception', action: 'live',
    en: 'As M01, select the question mark at the top right to open My Support, then choose Live chat. Choose Available to receive requests, then Accept to take a conversation. Queue returns to the list. Go offline stops new requests and lets you finish active chats.',
    zh: '具備有效 M01 平台角色時，點右上角問號開啟 My Support，再選 Live chat。點 Available 開始接待，點 Accept 接手對話。選 Queue 返回清單。Go offline 會停止接收新請求，仍可完成現有對話。',
    examples: [
      'As a support agent, where do I go available to receive live chats?',
      'How can staff accept a waiting customer conversation from the chat queue?',
      'Where do I switch off new chat requests while finishing my current conversations?',
      "I'm covering support today; how do I return to the incoming chat queue?",
      'Where can an authorized staff member start taking live support requests?',
      '我是客服同仁，要在哪裡設為上線並接收即時聊天？',
      '客服人員如何從佇列接手等待中的客戶對話？',
      '我想停止接收新的聊天請求，但繼續處理手上的對話，選項在哪？',
      '今天輪到我值班，要怎麼回到待接聊天清單？',
      '有平台接待權限的同仁，要從哪裡開始接收支援請求？',
      'accept chat requests', 'agent dashboard', 'go available', 'manage queue', '客服接待', '員工接待線上對話', '接待線上客服', '如何接待對話', '接單回覆訪客', '開啟客服值班',
      'M01 reception', 'How do I make myself available to take chats?', 'Where can staff accept incoming chats?', 'Show the waiting queue', 'How do I stop receiving new requests?', 'I want to answer customer messages',
      'M01 接待', '同仁如何上線接待訪客？', '客服人員怎麼接手對話？', '哪裡看等候中的訪客？', '我要停止接收新的客服請求'
    ]
  },
  {
    key: 'chat', action: 'live',
    en: 'Select the question mark at the top right, then choose Live chat. If the team is available, type a question and select Send. Wait for a team member to accept the chat. Keep passwords, personal information and confidential details out of your message.',
    zh: '點右上角的問號，再選 Live chat。若團隊在線，輸入問題後點 Send，等待同仁接待。訊息中請勿填入密碼、個資或機密內容。',
    examples: [
      'open chat', 'chat with team', 'start a live conversation', '開始線上諮詢', '開始線上對談', '線上聊天', '線上找同仁聊天', '和你們的同仁聊一下', '轉接真人服務',
      'Where can I start a live chat to ask the support team a question?',
      'I need help from a person; how do I send a message in support chat?',
      'Is there someone online I can talk to about the website?',
      'After opening Live chat, where do I send my question and wait for a reply?',
      'How do I reach the support team through chat while signed in?',
      '我想用即時聊天問支援團隊問題，入口在哪裡？',
      '需要真人協助，我要怎麼在客服聊天室傳訊息？',
      '現在有線上人員可以聊聊網站的問題嗎？',
      '開啟 Live chat 後，要在哪裡送出問題並等待接待？',
      '登入後想透過聊天聯絡支援團隊，該去哪裡？',
      'begin a chat', 'chat with someone', 'start live support', 'human', 'speak to a representative', 'talk to an operator', '轉真人', '真人服務', '真人接待', '請轉接人工服務', '開始聊天', '開始客服對談', '聯絡專人',
      'Live chat', 'Can I talk to a human?', 'Connect me to a real person', 'Is an agent available?', 'How do I contact support?', 'I need customer service',
      '真人客服', '我要找人聊聊', '可以轉接專人嗎？', '現在有人在線嗎？', '怎麼聯絡客服？'
    ]
  },
  {
    key: 'offline', action: 'live',
    en: 'If Live chat shows the team is offline, choose Check availability to try again or Open email app to prepare a message to business@pvcirconomy.com. Review and send it in your email app. Chat and account details are not attached automatically.',
    zh: '若 Live chat 顯示團隊離線，可選 Check availability 重新確認，或選 Open email app 撰寫郵件給 business@pvcirconomy.com。請在郵件程式核對後自行寄出。系統不會自動附上對話或帳號資料。',
    examples: [
      '客服沒人接', '離線信箱', '寄信至客服信箱', '客服沒人時寄信', 'email address for offline agents',
      'Live chat says the team is offline; how else can I reach them?',
      'Where can I check again to see if support has come back online?',
      'Nobody is available in chat; can I open an email instead?',
      'The support team is away. How do I prepare an email from the chat screen?',
      'Will my chat history be attached if I use the offline email option?',
      '即時客服顯示離線，我還能怎麼聯絡團隊？',
      '哪裡可以重新確認支援人員是否上線？',
      '聊天室目前沒有人接待，可以改用電子郵件嗎？',
      '客服不在線時，要怎麼從聊天畫面開啟郵件程式？',
      '使用離線郵件選項時，之前的聊天內容會自動附上嗎？',
      'agent is offline', 'send an email', 'mail contact', 'support not online', '沒有客服在線', '客服信箱', '寄信', '客服不在',
      'Offline', 'How do I email support?', 'There is no one online', 'The team is unavailable', 'Can I leave an email?', 'How do I check availability again?',
      '客服離線', '沒有人接怎麼辦？', '如何寄信給客服？', '聯絡信箱是什麼？', '可以再確認是否上線嗎？'
    ]
  }
]
