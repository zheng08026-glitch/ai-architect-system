// Candidate entry is off by default; localhost preview may opt in without changing public config.
const a23LocalTest = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
  && new URLSearchParams(location.search).get("a2_3_test") === "1";
const a23EntryEnabled = window.ARCHITECT_AI_A2_3_ENABLED === true || a23LocalTest;
const a2Plus = window.AIAS_A2_PLUS;
const a2PlusEntryEnabled = window.ARCHITECT_AI_A2_PLUS_ENABLED === true || (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).get("a2_plus_test") === "1");
const isA2Plus = system => Boolean(a2Plus?.presets[system.id]);
const systems = [
  {
    id: "A1-1",
    activeTitle: "A1-1｜AI Visual Prompt",
    title: "AI Visual Prompt",
    subtitle: "訪客可試用｜圖形辨識AI提詞－白話文",
    desc: "上傳圖形，由 AI 辨識內容並產生容易理解、可直接使用的白話文提示詞。",
    tier: "訪客試用",
    status: "Live System",
    result: "prompt",
    inputs: [{ key: "building", label: "真實建築照片 / 渲染參考圖" }],
    count: false,
    prompt: false,
  },
  {
    id: "A1-2",
    activeTitle: "A1-2｜AI Visual Prompt",
    title: "AI Visual Prompt",
    subtitle: "訪客可試用｜圖形辨識AI提詞－文言文",
    desc: "上傳圖形，由 AI 辨識內容並轉化為精煉的文言文提示詞。",
    tier: "訪客試用",
    status: "Live System",
    result: "prompt",
    inputs: [{ key: "building", label: "真實建築照片 / 渲染參考圖" }],
    count: false,
    prompt: false,
  },
  {
    id: "A2-1",
    activeTitle: "A2-1｜One-Click Rendering",
    title: "One-Click Rendering",
    subtitle: "一鍵渲染透視",
    desc: "將手繪圖或 3D 線稿一鍵轉化為擬真建築透視圖。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "image", label: "手繪圖 / 3D 線稿" }],
    count: true,
    prompt: false,
  },
  {
    id: "A2-2",
    activeTitle: "A2-2｜One-Click Rendering",
    title: "One-Click Rendering",
    subtitle: "一鍵平面上色",
    desc: "上傳平面圖線稿並搭配風格類型，轉化為上色平面圖。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "image", label: "平面圖線稿" }],
    count: true,
    prompt: true,
  },
  {
    id: "A3",
    title: "Sketch Prompt",
    subtitle: "自行提詞 + Sketch",
    desc: "上傳草圖、3D 量體或基地初稿，搭配自行輸入的建築提示詞產生外觀提案。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "sketch", label: "Sketch / 3D 量體圖" }],
    count: true,
    prompt: true,
  },
  {
    id: "A4",
    title: "Style Sketch",
    subtitle: "風格圖 + Sketch",
    desc: "以草圖或量體圖為基礎，加入風格參考圖，產生符合指定材質與立面語彙的外觀提案。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [
      { key: "sketch", label: "Sketch / 3D 量體圖" },
      { key: "style", label: "風格參考圖" },
    ],
    count: true,
    prompt: false,
  },
  {
    id: "A5",
    title: "Style Sketch Site",
    subtitle: "風格圖 + Sketch + Site",
    desc: "整合主建築量體、風格參考與基地周邊關係，產出更貼近提案討論情境的建築外觀圖。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [
      { key: "sketch", label: "Sketch / 3D 量體圖" },
      { key: "style", label: "風格參考圖" },
      { key: "site", label: "基地與周邊環境圖" },
    ],
    count: true,
    prompt: false,
  },
  {
    id: "A6-1",
    gridDisplayId: "A6",
    activeTitle: "A6-1｜Creative Multi-View",
    title: "Creative Multi-View",
    subtitle: "單張圖AI產生8個視角",
    desc: "上傳一張完成的建築渲染圖，由 AI 快速延伸近景、廣角、左右 45°、左右 90°、鳥瞰與低角度等 8 個透視視角。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "building", label: "AI推測建築視角參考圖" }],
    count: false,
    prompt: false,
  },
  {
    id: "A6-2",
    activeTitle: "A6-2｜Creative Multi-View",
    title: "Creative Multi-View",
    subtitle: "單張圖AI產生8個經典視角",
    desc: "使用較高精度的多視角處理方式，從一張完成渲染圖生成 8 個不同角度，適合重視立面一致性與透視細節的提案。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "building", label: "AI推測建築視角參考圖" }],
    count: false,
    prompt: false,
  },
  {
    id: "A6-3",
    activeTitle: "A6-3｜Free Camera View",
    title: "Creative Multi-View",
    subtitle: "自由選擇視角",
    desc: "上傳一張建築透視圖，用 3D 球體、滑桿或數值自訂水平角度、垂直角度與遠近，由 AI 產生該視角的建築圖。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "building", label: "建築透視圖（原始視角）" }],
    count: false,
    prompt: false,
    cameraPicker: true,
  },
  {
    id: "A7-1",
    activeTitle: "A7-1｜Style PLUS",
    title: "Style PLUS",
    subtitle: "建築形體隨風格圖向外變形",
    desc: "上傳建築量體圖與風格參考圖，AI 會讓建築形體跟隨風格圖增加、延展與變形。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [
      { key: "sketch", label: "建築量體圖 / Massing" },
      { key: "style", label: "風格圖 / Style Reference" },
    ],
    count: false,
    prompt: false,
  },
  {
    id: "A7-2",
    activeTitle: "A7-2｜Biomimetic Architecture",
    title: "Biomimetic Architecture",
    subtitle: "擬態／仿生建築轉化",
    desc: "上傳動物、昆蟲或植物參考圖，搭配仿生建築提示詞，將其形態轉譯為可使用的建築空間與結構。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "image", label: "動物／昆蟲／植物參考圖" }],
    count: false,
    prompt: true,
  },
  {
    id: "A8-1",
    gridDisplayId: "A8",
    title: "HD Enhance",
    subtitle: "建築圖片快速高畫質放大",
    desc: "使用AI推算直接放大圖形解析度，適合一般高解析輸出。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "building", label: "待增強建築圖片" }],
    count: false,
    prompt: false,
  },
  {
    id: "A8-2",
    activeTitle: "A8-2 Rerender",
    title: "Rerender",
    subtitle: "AI自動判斷重繪",
    desc: "使用 AI 判斷重新演算繪圖，強化材質、紋理與細節，亦適合模糊圖片轉為高品質。",
    tier: "會員",
    status: "Live System",
    result: "image",
    inputs: [{ key: "building", label: "待重繪建築圖片" }],
    count: false,
    prompt: false,
  },
  {
    id: "A9-1",
    gridDisplayId: "A9",
    activeTitle: "A9-1｜AI Motion Render",
    title: "AI Motion Render",
    subtitle: "單張圖像轉 AI 建築動畫",
    desc: "上傳 1 張建築圖像並選擇鏡頭提示詞，生成具有運鏡效果的 AI 動畫影片。",
    tier: "會員",
    status: "Live System",
    result: "video",
    inputs: [{ key: "image", label: "建築圖像 / Render" }],
    count: false,
    prompt: true,
  },
  {
    id: "A9-2",
    activeTitle: "A9-2｜AI Motion Render",
    title: "AI Motion Render",
    subtitle: "7 張關鍵圖像轉 AI 動畫",
    desc: "依序上傳 7 張關鍵圖像，等待約 10 分鐘生成一段 AI 動畫影片。適用於施工動畫模擬、立面表情轉換與室內場景變化。",
    tier: "會員",
    status: "Live System",
    result: "video",
    inputs: [
      { key: "image_1", label: "關鍵圖像 1｜起始畫面" },
      { key: "image_2", label: "關鍵圖像 2" },
      { key: "image_3", label: "關鍵圖像 3" },
      { key: "image_4", label: "關鍵圖像 4" },
      { key: "image_5", label: "關鍵圖像 5" },
      { key: "image_6", label: "關鍵圖像 6" },
      { key: "image_7", label: "關鍵圖像 7｜結束畫面" },
    ],
    count: false,
    prompt: false,
  },
  {
    id: "A9-3",
    activeTitle: "A9-3｜AI Motion Render",
    title: "AI Motion Render",
    subtitle: "7 張圖 + 6 段引導提示詞",
    desc: "沿用 A9-2 的七張關鍵圖動畫流程，並在每兩張圖之間加入可編輯的引導提示詞，控制影片連續變化方向。",
    tier: "會員",
    status: "Live System",
    result: "video",
    inputs: [
      { key: "image_1", label: "關鍵圖 1 / Start", optional: true },
      { key: "image_2", label: "關鍵圖 2", optional: true },
      { key: "image_3", label: "關鍵圖 3", optional: true },
      { key: "image_4", label: "關鍵圖 4", optional: true },
      { key: "image_5", label: "關鍵圖 5", optional: true },
      { key: "image_6", label: "關鍵圖 6", optional: true },
      { key: "image_7", label: "關鍵圖 7 / End", optional: true },
    ],
    count: false,
    prompt: false,
    transitionPrompts: true,
  },
];

systems.push({
  id: "A10", activeTitle: "A10｜2D to 3D｜DXF to Skp", title: "2D to 3D",
  subtitle: "DXF to Skp", desc: "上傳 2D 建築 DXF，分析平面、立面與剖面，建立可編輯的 SketchUp 模型。會員獨立額度，成果需複核。",
  tier: "會員・獨立額度", status: "Live System", result: "model",
  inputs: [{ key: "dxf", label: "建築圖面 DXF" }], count: false, prompt: false,
});

if (a23EntryEnabled) systems.push({
  id: "A2-3", activeTitle: "A2-3｜局部重繪", title: "局部重繪",
  subtitle: "圈選範圍・局部修正", desc: "圈出範圍，描述你要改的地方。保留圈外原圖，完成後比較最終成果。",
  tier: "會員", status: "Live System", result: "image",
  inputs: [{ key: "original_image", label: "乾淨原圖" }, { key: "mask_image", label: "完整區域遮罩" }],
  count: false, prompt: true,
});

// Candidate entries preserve existing systems and use separate workflow IDs.
if (a2Plus) Object.entries(a2Plus.presets).forEach(([id, p]) => {
  systems.push({id, displayId: p.label, activeTitle: `${p.label}｜One-Click Rendering`,
    tabLabel: p.floor ? 'A2-2+' : id.endsWith('PRECISE') ? 'A2-1+精準版' : 'A2-1+可編輯',
    title: 'One-Click Rendering', subtitle: p.floor ? '新風格平面上色' : id.endsWith('PRECISE') ? '精準構圖・可編輯光線與材質' : '可編輯光線與材質',
    desc: p.floor ? '選擇新風格並編輯提詞，保留 AI 原始上色與線稿疊回成果。' : '上傳圖片、選擇光線並編輯共用規則、材質與攝影語言，完成後與原圖比較。',
    tier: '會員', status: 'Live System', result: 'image', inputs: [{key: 'image', label: p.floor ? '平面圖線稿' : '手繪圖 / 3D 線稿'}], count: false, prompt: false});
});

const legacyA10 = systems.find(s => s.id === "A10");
Object.assign(legacyA10, {title:"A10-Bata", displayId:"A10-Bata", activeTitle:"A10-Bata｜2D TO 3D"});
systems.push({...legacyA10,id:"A10_V1",displayId:"A10-v1",title:"A10-v1",activeTitle:"A10-v1｜2D TO 3D",desc:"上傳 DXF，選擇樓板、建築量體、外牆或外牆含室內隔間。"});
// Keep the legacy ID only for authenticated history and result downloads.
Object.assign(legacyA10, {status:"Retired",inputs:[],desc:"A10-Bata 已停止接受新任務。既有成果仍可從會員任務紀錄查看與下載；新的建模任務請使用 A10-v1。"});
const gridSystems = [
  {
    ...systems.find((system) => system.id === "A1-1"),
    id: "A1",
    targetId: "A1-1",
    title: "AI Visual Prompt",
    subtitle: "圖像提詞",
  },
  {
    ...systems.find((system) => system.id === "A2-1"),
    id: "A2",
    targetId: "A2-1",
    title: "One-Click Rendering",
    subtitle: "一張圖一鍵渲染 - 擬真透視/平面",
  },
  systems.find((system) => system.id === "A3"),
  systems.find((system) => system.id === "A4"),
  systems.find((system) => system.id === "A5"),
  {
    ...systems.find((system) => system.id === "A6-1"),
    id: "A6",
    targetId: "A6-1",
    title: "Creative Multi-View",
    subtitle: "8視角×2套＋自由選擇視角",
  },
  {
    ...systems.find((system) => system.id === "A7-1"),
    id: "A7",
    targetId: "A7-1",
    title: "Style PLUS",
    subtitle: "風格融合與仿生建築轉化",
  },
  {
    ...systems.find((system) => system.id === "A8-1"),
    id: "A8",
    targetId: "A8-1",
    subtitle: "圖片畫質提升",
  },
  {
    ...systems.find((system) => system.id === "A9-1"),
    id: "A9",
    targetId: "A9-1",
    subtitle: "AI圖像轉動畫",
  },
];

const sidebarGroups = [
  { id: "A1", title: "AI Visual Prompt", summary: "AI提詞", childIds: ["A1-1", "A1-2"] },
  { id: "A2", title: "One-Click Rendering", summary: "一鍵渲染", childIds: ["A2-1", "A2-2"] },
  { id: "A3", systemId: "A3" },
  { id: "A4", systemId: "A4" },
  { id: "A5", systemId: "A5" },
  { id: "A6", title: "Creative Multi-View", summary: "多角度透視", childIds: ["A6-1", "A6-2", "A6-3"] },
  { id: "A7", title: "Style PLUS", summary: "風格融合／仿生轉化", childIds: ["A7-1", "A7-2"] },
  { id: "A8", title: "HD Enhance", summary: "提升畫質", childIds: ["A8-1", "A8-2"] },
  { id: "A9", title: "AI Motion Render", summary: "ＡＩ動畫模擬", childIds: ["A9-1", "A9-2", "A9-3"] },
];
gridSystems.push({...systems.find((system) => system.id === "A10_V1"), targetId:"A10_V1", gridDisplayId: "A10", title: "2D TO 3D"});
systems.push({...legacyA10,id:"A10_SITE",status:"Live System",subtitle:"基地模型・SKP 2019",displayId:"A10-Site",title:"A10-Site",activeTitle:"A10-Site｜基地模型",desc:"框選基地，生成地形、街廓與建築示意模型。",tier:"全功能開通",result:"site"});
sidebarGroups.push({id:"A10",title:"2D TO 3D",summary:"DXF／基地 → SketchUp",childIds:["A10_V1","A10_SITE"]});
// A11-1 PDF(向量格式) 2 DXF: embedded tool (a11/embedded.js) with its own queue; members, no credits.
systems.push({id:"A11_1",status:"Live System",tier:"會員",result:"dxf",inputs:[],count:false,prompt:false,
  displayId:"A11",title:"PDF TO DXF",subtitle:"PDF(向量格式) 2 DXF",activeTitle:"A11-1｜PDF(向量格式) 2 DXF",
  desc:"上傳 CAD 直接輸出的向量 PDF 圖面，轉成保留圖層、實際尺寸（mm）的 DXF，並自動核對尺寸標註。會員可用，不扣點數。"});
gridSystems.push({...systems.find((system) => system.id === "A11_1"), targetId:"A11_1", gridDisplayId:"A11", title:"PDF TO DXF", subtitle:"PDF(向量格式) 2 DXF"});
sidebarGroups.push({id:"A11",systemId:"A11_1"});
// A12-1 自動排平面-高層建築 (測試中, 2026-12-13): embedded tool (a12/embedded.js) with its own CPU queue; no credits.
// The dispatch lets only full-access members in until the owner opens it to everyone.
systems.push({id:"A12_1",status:"Live System",statusLabel:"測試中",tier:"全功能開通",result:"plan",inputs:[],count:false,prompt:false,
  displayId:"A12-1",title:"AUTO PLAN",subtitle:"自動排平面-高層建築",activeTitle:"A12-1｜自動排平面-高層建築（測試中）",tabLabel:"A12-1 自動排平面",
  desc:"填寫基地、退縮與法規數字，自動排出辦公大樓（停車優先）的地下室、核心與各層平面，附剖面、臨路立面與檢核表，可下載 DXF。結果僅供初步評估。"});
gridSystems.push({...systems.find((system) => system.id === "A12_1"), targetId:"A12_1", gridDisplayId:"A12", title:"AUTO PLAN", subtitle:"自動排平面-高層建築"});
// A12-v2 (測試中, 2026-12-22): same engine, queue and job list as A12-1, but the site is chosen and confirmed first.
// It runs beside A12-1 until the owner decides whether to retire A12-1; each version keeps its own folder and draft.
systems.push({id:"A12_V2",status:"Live System",statusLabel:"測試中",tier:"全功能開通",result:"plan",inputs:[],count:false,prompt:false,
  displayId:"A12-v2",title:"AUTO PLAN v2",subtitle:"先選基地，再排平面",activeTitle:"A12-v2｜自動排平面-高層建築（測試中）",tabLabel:"A12-v2 先選基地",
  desc:"先用地籍圖、截圖或座標選好並確認基地，再填分區、退縮與設計條件，自動排出辦公大樓的地下室、核心與各層平面。計算方式與 A12-1 相同，結果僅供初步評估。"});
sidebarGroups.push({id:"A12",title:"AUTO PLAN",summary:"自動排平面-高層建築",childIds:["A12_1","A12_V2"]});
const EMBEDDED_TOOL_IDS = ["A2-3", "A10_SITE", "A11_1", "A12_1", "A12_V2"];
// A11 is free, but its jobs still appear in 會員中心 → 近期任務 so members can download again later.
const A11_RECORD_FILES = [
  {kind: "dxf", label: "下載 DXF", suffix: ".dxf"},
  {kind: "preview", label: "預覽圖", suffix: "_preview.png"},
  {kind: "dimensions", label: "尺寸核對表", suffix: "_dimensions.csv"},
  {kind: "report", label: "轉換報告", suffix: "_report.json"},
];
// A12 is free too; its jobs keep DXF and plan downloads in 會員中心 → 近期任務.
const A12_RECORD_FILES = [
  {kind: "dxf", label: "下載 DXF", suffix: ".dxf"},
  {kind: "plan", label: "平面圖", suffix: "_plan.png"},
  {kind: "sections", label: "剖面立面", suffix: "_sections.png"},
];
async function downloadA11RecordFile(job, kind, button, system = "a11") {
  const item = (system === "a12" ? A12_RECORD_FILES : A11_RECORD_FILES).find(file => file.kind === kind);
  if (!job?.job_id || !item) return;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "下載中…";
  try {
    const response = await fetch(`${getApiBase()}/api/${system}/jobs/${encodeURIComponent(job.job_id)}/files/${kind}`, {
      headers: getAuthHeaders(), cache: "no-store",
    });
    if (response.status === 401) throw new Error("登入驗證已過期，請重新登入後下載。");
    if (!response.ok) throw new Error("下載失敗，請稍後再試。");
    const blob = await response.blob();
    if (!blob.size) throw new Error("下載檔案內容是空的，請稍後再試。");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (job.source_name || (system === "a12" ? "auto-plan" : "drawing")) + item.suffix;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    window.alert(error.message || "下載失敗，請稍後再試。");
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

if (a2PlusEntryEnabled && a2Plus) sidebarGroups.find(group => group.id === "A2").childIds = ["A2-1", "A2-1-PLUS", "A2-1-PLUS-PRECISE", "A2-2", "A2-2-PLUS"];
if (a23EntryEnabled) sidebarGroups.find(group => group.id === "A2").childIds.push("A2-3");

let activeId = a23LocalTest ? "A2-3" : "A1-1";
let expandedSidebarGroup = a23LocalTest ? "A2" : null;
let a23EditorPromise = null;
let siteEditorPromise = null;
let a11EditorPromise = null;
const A12_EDITORS = [
  {id: "A12_1", hostId: "a12Host", name: "A12-1", load: () => import('./a12/embedded.js?v=20261213-a12'), mounted: null},
  {id: "A12_V2", hostId: "a12v2Host", name: "A12-v2", load: () => import('./a12-v2/embedded.js?v=20261230-advice1'), mounted: null},
];

function renderA12Editor(system) {
  document.querySelector('.tool-panel').classList.toggle('a12-active', A12_EDITORS.some(editor => editor.id === system.id));
  A12_EDITORS.forEach(editor => renderA12Version(editor, system));
}

function renderA12Version(version, system) {
  const panel = document.querySelector('.tool-panel');
  let host = document.getElementById(version.hostId);
  if (system.id !== version.id) { if (host) host.hidden = true; return; }
  if (host) { host.hidden = false; version.mounted?.then(editor => editor?.refreshAccess()); return; }
  host = document.createElement('div'); host.id = version.hostId; panel.append(host);
  host.textContent = `正在載入 ${version.name} 自動排平面-高層建築…`;
  version.mounted = version.load().then(async editor => {
    host.textContent = '';
    return editor.mount(host, {
      apiBase: getApiBase, token: getAuthToken, email: getAuthEmail,
      refreshMember: loadMemberCenter,
      login: () => { authMessage.textContent = `請登入會員後使用 ${version.name} 自動排平面-高層建築。`; authDialog.showModal(); },
    });
  }).catch(() => {
    host.remove();
    const error = document.createElement('div'); error.id = version.hostId;
    error.innerHTML = `<p>${version.name} 工作區載入失敗，請重試。</p><button type="button" class="text-button">重新載入工作區</button>`;
    error.hidden = activeId !== version.id; panel.append(error);
    error.querySelector('button').onclick = () => { error.remove(); version.mounted = null; renderA12Editor(getActiveSystem()); };
    return null;
  });
}

function renderA11Editor(system) {
  const panel = document.querySelector('.tool-panel');
  const active = system.id === 'A11_1';
  panel.classList.toggle('a11-active', active);
  let host = document.getElementById('a11Host');
  if (!active) { if (host) host.hidden = true; return; }
  if (host) { host.hidden = false; a11EditorPromise?.then(editor => editor?.refreshAccess()); return; }
  host = document.createElement('div'); host.id = 'a11Host'; panel.append(host);
  host.textContent = '正在載入 A11-1 PDF(向量格式) 2 DXF…';
  a11EditorPromise = import('./a11/embedded.js?v=20261221-scale').then(async editor => {
    host.textContent = '';
    return editor.mount(host, {
      apiBase: getApiBase, token: getAuthToken, email: getAuthEmail,
      refreshMember: loadMemberCenter,
      login: () => { authMessage.textContent = '請登入會員後使用 A11-1 PDF(向量格式) 2 DXF。'; authDialog.showModal(); },
    });
  }).catch(() => {
    host.remove();
    const error = document.createElement('div'); error.id = 'a11Host';
    error.innerHTML = '<p>A11-1 工作區載入失敗，請重試。</p><button type="button" class="text-button">重新載入工作區</button>';
    error.hidden = activeId !== 'A11_1'; panel.append(error);
    error.querySelector('button').onclick = () => { error.remove(); a11EditorPromise = null; renderA11Editor(getActiveSystem()); };
    return null;
  });
}

function renderSiteEditor(system) {
  const panel = document.querySelector('.tool-panel');
  const active = system.id === 'A10_SITE';
  panel.classList.toggle('site-active', active);
  let host = document.getElementById('a10SiteHost');
  if (!active) { if (host) host.hidden = true; return; }
  if (host) {
    host.hidden = false;
    siteEditorPromise?.then(editor => editor?.refreshAccess());
    return;
  }
  host = document.createElement('div'); host.id = 'a10SiteHost'; panel.append(host);
  host.textContent = '正在載入 A10-Site 工作區…';
  siteEditorPromise = import('./a10-site/src/embedded.js?v=20261101-ux').then(async editor => {
    host.textContent = '';
    return editor.mount(host, {
      apiBase: getApiBase, token: getAuthToken, email: getAuthEmail,
      refreshMember: loadMemberCenter,
      login: () => { authMessage.textContent = '請登入會員後使用 A10-Site。'; authDialog.showModal(); },
    });
  }).catch(() => {
    host.remove();
    const error = document.createElement('div'); error.id = 'a10SiteHost';
    error.innerHTML = '<p>A10-Site 工作區載入失敗，請重試。</p><button type="button" class="text-button">重新載入工作區</button>';
    error.hidden = activeId !== 'A10_SITE'; panel.append(error);
    error.querySelector('button').onclick = () => { error.remove(); siteEditorPromise = null; renderSiteEditor(getActiveSystem()); };
    return null;
  });
}


function renderA23Editor(system) {
  const active = system.id === "A2-3";
  const panel = document.querySelector(".tool-panel");
  panel.classList.toggle("a23-active", active);
  let host = document.getElementById("a23EditorHost");
  if (!active) { if (host) host.hidden = true; return; }
  if (!host) {
    host = document.createElement("div");
    host.id = "a23EditorHost";
    panel.append(host);
    a23EditorPromise = window.AiasA23Editor.mount(host, {
      apiBase: getApiBase, token: getAuthToken, email: getAuthEmail, clientId: getClientId,
      refreshMember: loadMemberCenter,
      login: () => { authMessage.textContent = "請登入會員後使用 A2-3 局部重繪。"; authDialog.showModal(); },
    }).catch(() => {
      host.textContent = "A2-3 編輯器載入失敗，請重新整理。";
      return null;
    });
  }
  host.hidden = false;
  // Retain one editor instance across route changes, preserving masks and exact-job polling.
  a23EditorPromise?.then(editor => { editor?.resize(); editor?.refreshAccess(); });
}
const previews = new Map();
const uploadedFiles = new Map();
// A10-v1 candidate: independent file, mode and idempotency state.
let a10V1File = null;
let a10V1Exterior = "";
let a10V1Unit = "cm";
let a10V1Submitting = false;
const a10V1Keys = new Map();
const a10JobVersions = new Map();

function a10V1Inputs() {
  inputStack.innerHTML = `<div class="upload-box">
    <span class="upload-label">上傳 DXF 圖面（最大 ${A10_V1_MAX_MB} MB）</span>
    <label class="drop-zone"><span>${a10V1File ? escapeHtml(a10V1File.name) : "選擇 DXF 檔案"}</span>
      <input type="file" accept=".dxf" aria-label="上傳新版 DXF" ${a10V1Submitting ? "disabled" : ""}></label>
    <label>圖面單位 <select data-v1-unit aria-label="圖面單位" ${a10V1Submitting ? "disabled" : ""}>
      <option value="cm">公分（cm）</option><option value="mm">毫米（mm）</option><option value="m">公尺（m）</option>
    </select></label><p class="generation-notice">預設公分，請確認原圖單位；選錯會造成模型尺寸錯誤。</p>
    <label>外牆類型 <select data-v1-exterior aria-label="外牆類型" ${a10V1Submitting ? "disabled" : ""}>
      <option value="">請選擇</option><option value="solid">實體牆面</option><option value="curtain">玻璃帷幕</option>
    </select></label><p class="generation-notice">項目 3、4 必須選擇外牆類型；項目 1、2 不需要。</p>
    <section class="a10-v1-generation"><h3>開始生成3D模型</h3><div class="a10-v1-buttons">
      ${["僅生成樓板", "僅生成建築量體", "生成建築外牆", "生成建築外牆＋室內隔間"].map((label,i)=>
        `<button type="button" class="generate-button" data-v1-mode="${i+1}" ${!a10V1File || a10V1Submitting || (i>1&&!a10V1Exterior) ? "disabled" : ""}>${i+1}．${label}</button>`).join("")}
    </div></section><p role="status" data-v1-error></p></div>`;
  const input = inputStack.querySelector("input");
  input.addEventListener("change", () => {
    const f = input.files[0];
    if (!f) return;
    if (!/\.dxf$/i.test(f.name) || !f.size || f.size>A10_V1_MAX_BYTES) {
      inputStack.querySelector("[data-v1-error]").textContent=`請選擇非空白、${A10_V1_MAX_MB} MB 以下的 DXF。`;return;
    }
    resetA10View();a10V1File=f;a10V1Keys.clear();a10V1Inputs();renderResult(getActiveSystem());
  });
  const unit=inputStack.querySelector("[data-v1-unit]");unit.value=a10V1Unit;
  unit.addEventListener("change",()=>{resetA10View();a10V1Unit=unit.value;a10V1Inputs();renderResult(getActiveSystem());});
  const exterior=inputStack.querySelector("[data-v1-exterior]");exterior.value=a10V1Exterior;
  exterior.addEventListener("change",()=>{resetA10View();a10V1Exterior=exterior.value;a10V1Inputs();renderResult(getActiveSystem());});
  inputStack.querySelectorAll("[data-v1-mode]").forEach(button=>button.addEventListener("click",()=>
    submitA10V1(Number(button.dataset.v1Mode)).catch(error=>{
      if(activeId==="A10_V1")showResultMessage(getActiveSystem(),a10ErrorMessage(error));
    })));
  renderToolGuide();
}

// A10-v1 uploads pass through the Cloudflare tunnel (100 MB request limit); 95 MB leaves room for the form.
const A10_V1_MAX_MB = 95;
const A10_V1_MAX_BYTES = A10_V1_MAX_MB * 1024 * 1024;

async function submitA10V1(mode) {
  if(a10V1Submitting)return;
  if(!getAuthToken()){authMessage.textContent="請先登入會員。";authDialog.showModal();return;}
  if(!a10V1File || (mode>2&&!a10V1Exterior))throw a10PublicError("請完成檔案與外牆類型選擇。");
  const file=a10V1File, exterior=mode>2?a10V1Exterior:"", unit=a10V1Unit, key=`${mode}:${exterior}:${unit}`;
  if(!a10V1Keys.has(key))a10V1Keys.set(key,crypto.randomUUID());
  const requestKey=a10V1Keys.get(key);
  const view=resetA10View();
  renderResult(getActiveSystem());
  a10V1Submitting=true;a10V1Inputs();
  try {
    const config=await a10FetchJson(`${getApiBase()}/api/a10-v1/config`);
    if(view!==a10ViewVersion || activeId!=="A10_V1")return;
    if(!config.enabled)throw a10PublicError("A10-v1 尚未啟用，請稍後再試。");
    if(!config.drawing_units?.includes(unit))throw a10PublicError("主機單位功能尚未更新，本次未送件。請聯絡管理員。");
    if(config.max_upload_bytes && file.size>config.max_upload_bytes)throw a10PublicError(`此 DXF 超過主機目前的上傳上限（${Math.floor(config.max_upload_bytes/1048576)} MB），本次未送件、未扣額。`);
    const form=new FormData();form.append("dxf",file);form.append("mode",String(mode));
    form.append("exterior_type",exterior);form.append("drawing_unit",unit);form.append("request_key",requestKey);
    const data=await a10FetchJson(`${getApiBase()}/api/a10-v1/jobs`,{method:"POST",headers:getAuthHeaders(),body:form},{timeoutMs:600000});
    a10JobVersions.set(data.job_id,"A10_V1");
    if(view===a10ViewVersion && activeId==="A10_V1")void watchA10(data.job_id,"A10_V1");
    loadMemberCenter().catch(()=>{});
  } catch(error) {
    if(view===a10ViewVersion && activeId==="A10_V1")showResultMessage(getActiveSystem(),`${a10ErrorMessage(error)} 若送件狀態不明，請先查看會員任務紀錄；原選項重試會使用同一送件識別，請勿重新上傳。`);
  } finally {a10V1Submitting=false;if(activeId==="A10_V1")a10V1Inputs();}
}

let a10Watching = null;
let a10ViewVersion = 0;
const A10_STATUS_TIMEOUT_MS = 15000;
const A10_WATCH_DURATION_MS = 2 * 60 * 60 * 1000;
const A10_POLL_INTERVAL_MS = 5000;
const A10_FETCH_FAILURE_LIMIT = 5;
const transitionPromptValues = new Map();
let a93PresetLoadVersion = 0;
let activeResultUrl = "";
let activeResultType = "";
let activeResultBlob = null;
let activeResultBlobPromise = null;
let activeResultUrls = [];
let activeResultOriginalUrls = [];
let activeResultJobId = "";
let activeResultIndex = 0;
let isHowToUseOpen = false;
const MULTI_IMAGE_ZIP_SYSTEM_IDS = new Set(["A6-1", "A6-2"]);
const JOB_POLL_LIMIT = 900;
const JOB_POLL_INTERVAL_MS = 2000;
const JOB_STATUS_FETCH_FAILURE_LIMIT = 5;
const ZIP_FETCH_RETRY_LIMIT = 3;
const TRANSIENT_FETCH_MESSAGE = "連線不穩，繼續等待";
const JOB_DISCONNECTED_MESSAGE = "連線暫時中斷，系統仍可能在背景執行中，請稍候或至任務紀錄查看結果。";
const PUBLIC_INPUT_JOB_ERROR_MESSAGE = "生成失敗，請聯絡管理員。";
const PUBLIC_SYSTEM_JOB_ERROR_MESSAGE = "生成失敗，請聯絡管理員。";
const PUBLIC_JOB_ERROR_MESSAGE = PUBLIC_SYSTEM_JOB_ERROR_MESSAGE;
const INPUT_JOB_ERROR_PATTERN =
  /missing required file|must be an image|invalid image|cannot identify image file|unsupported image|image file is truncated|exceeds the available context|available context size|n_prompt_tokens|prompt is too long|prompt too long|too many tokens/i;
const INTERNAL_JOB_ERROR_PATTERN =
  /ComfyUI|OllamaChat|workflow|node|safetensors|Traceback|RuntimeError|prompt_outputs_failed_validation|execution failed|status code|available context|CLIPLoader|VAELoader|UNETLoader/i;

const $ = (selector) => document.querySelector(selector);
const systemList = $("#systemList");
const systemsGrid = $("#systemsGrid");
const inputStack = $("#inputStack");
const activeTier = $("#activeTier");
const activeTitle = $("#activeTitle");
const activeDesc = $("#activeDesc");
const activeStatus = $("#activeStatus");
const resultTitle = $("#resultTitle");
const promptOutput = $("#promptOutput");
const renderOutput = $("#renderOutput");
const mainPreview = $("#mainPreview");
const thumbGrid = $("#thumbGrid");
const howToUseButton = $("#howToUseButton");
const howToUsePopover = $("#howToUsePopover");
const howToUseImage = $("#howToUseImage");
const howToUseTitle = $("#howToUseTitle");
const howToUseClose = $("#howToUseClose");
const authButton = $("#authButton");
const adminButton = $("#adminButton");
const memberAdminButton = $("#memberAdminButton");
const authEmail = $("#authEmail");
const authPassword = $("#authPassword");
const authSubmit = $("#authSubmit");
const authRegister = $("#authRegister");
const authReset = $("#authReset");
const authGoogle = $("#authGoogle");
const authMessage = $("#authMessage");
const authFormPanel = $("#authFormPanel");
const authSignOut = $("#authSignOut");
const memberPanel = $("#memberPanel");
const memberSummary = $("#memberSummary");
const profileForm = $("#profileForm");
const usageList = $("#usageList");
const jobList = $("#jobList");
const usagePages = $("#usagePages"), jobPages = $("#jobPages");
const profileFields = {
  name: $("#profileName"),
  company: $("#profileCompany"),
  phone: $("#profilePhone"),
  tax_id: $("#profileTaxId"),
  invoice_title: $("#profileInvoiceTitle"),
  profession: $("#profileProfession"),
};
const AUTH_TOKEN_KEY = "architect-ai-auth-token";
const AUTH_EMAIL_KEY = "architect-ai-auth-email";
const CLIENT_ID_KEY = "architect-ai-client-id";
let memberJobs = [];
let currentMember = null;
let memberLoadVersion = 0;
let sessionMemberLoad = null;
const MEMBER_REQUEST_TIMEOUT_MS = 20000;

function getSupabaseConfig() {
  return {
    url: (window.ARCHITECT_AI_SUPABASE_URL || "").trim(),
    key: (window.ARCHITECT_AI_SUPABASE_ANON_KEY || "").trim(),
  };
}

function hasSupabaseConfig() {
  const config = getSupabaseConfig();
  return Boolean(config.url && config.key && window.supabase?.createClient);
}

let supabaseClient = null;

function getSupabaseClient() {
  if (!hasSupabaseConfig()) return null;
  if (!supabaseClient) {
    const config = getSupabaseConfig();
    supabaseClient = window.supabase.createClient(config.url, config.key);
  }
  return supabaseClient;
}

function getClientId() {
  let clientId = localStorage.getItem(CLIENT_ID_KEY);
  if (!clientId) {
    clientId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(CLIENT_ID_KEY, clientId);
  }
  return clientId;
}

function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || "";
}

function getAuthEmail() {
  return localStorage.getItem(AUTH_EMAIL_KEY) || "";
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

function isInternalJobError(message = "") {
  return INTERNAL_JOB_ERROR_PATTERN.test(String(message || ""));
}

function classifyPublicJobError(job = {}) {
  const errorType = String(job.error_type || "").toLowerCase();
  if (errorType === "input" || errorType === "system") return errorType;
  const rawMessage = String(job.internal_error || job.error || job.public_error || "");
  return INPUT_JOB_ERROR_PATTERN.test(rawMessage) ? "input" : "system";
}

function getPublicJobError(job = {}) {
  if (!job) return "";
  if (["A10", "A10_V1"].includes(job.system_id) &&
      ["failed", "timeout", "timed_out", "expired", "unsupported", "needs_review", "cancelled", "canceled"].includes(job.status))
    return a10JobFailure(job);
  const rawMessage = String(job.public_error || job.error || "");
  const publicMessage = String(job.public_error || "");
  if (!rawMessage && job.status !== "failed") return "";
  if (["A2-3", "A2-1-PLUS", "A2-1-PLUS-PRECISE", "A2-2-PLUS"].includes(job.system_id)) {
    return job.error_type === "input" ? PUBLIC_INPUT_JOB_ERROR_MESSAGE : PUBLIC_SYSTEM_JOB_ERROR_MESSAGE;
  }
  // A10-Site's OpenStreetMap/Overpass outage text, in the owner's wording (same as a10-site/src/main.js).
  if (job.system_id === "A10_SITE" && publicMessage.includes("外部資料服務忙碌")) {
    return "相關資訊網站維護中，請稍晚再來操作使用。本次不扣點數。";
  }
  if (publicMessage.includes("輸入錯誤") || publicMessage.includes("系統錯誤")) {
    return publicMessage;
  }
  if (job.status === "failed" || isInternalJobError(rawMessage)) {
    return classifyPublicJobError(job) === "input"
      ? PUBLIC_INPUT_JOB_ERROR_MESSAGE
      : PUBLIC_SYSTEM_JOB_ERROR_MESSAGE;
  }
  return rawMessage;
}

function formatJobTime(value) {
  if (!value) return "";
  const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("zh-TW");
}

function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function setMemberCenterVisible(isVisible) {
  if (authFormPanel) authFormPanel.hidden = isVisible;
  if (memberPanel) memberPanel.hidden = !isVisible;
}

function renderProfile(profile = {}) {
  Object.entries(profileFields).forEach(([key, field]) => {
    if (field) field.value = profile[key] || "";
  });
}

function renderMemberSummary(profileData = {}, usageData = {}) {
  if (!memberSummary) return;
  const plan = profileData.plan || "free";
  const email = profileData.email || getAuthEmail();
  const records = Array.isArray(usageData.usage) ? usageData.usage : [];
  const a1A8Record = records.find((record) => record.bucket === "member_a1_a8_monthly") || {};
  const a9Record = records.find((record) => record.bucket === "member_a9_monthly") || {};
  const a1A8Used = Number(a1A8Record.used || 0);
  const a1A8Limit = Number(a1A8Record.limit || 15);
  const a9Used = Number(a9Record.used || 0);
  const a9Limit = Number(a9Record.limit || 3);
  const a10Record = usageData.current_usage?.a10 || records.find((record) => record.bucket === "member_a10_lifetime") || {};
  memberSummary.innerHTML = `
    <span>${email || "會員"}</span>
    <span>${plan.toUpperCase()}</span>
    ${hasAdminAccess(profileData) ? `<span>${profileData.is_primary_admin ? "PRIMARY ADMIN" : "ADMIN"}</span>` : ""}
    <span>A1-A8 本月 ${a1A8Used}/${a1A8Limit}</span>
    <span>A9 本月 ${a9Used}/${a9Limit}</span>
    <span>A10 獨立額度 ${Number(a10Record.used || 0)}/${Number(a10Record.limit || 0)}${!a10Record.limit ? "（尚未開通）" : ""}</span>
    ${freeUsageChips(usageData.free_usage)}
  `;
}

// A11 / A12 are free: they never touch the credit buckets, but members still see how often they used them.
const FREE_USAGE_SYSTEMS = {
  A11_PDF2DXF: {name: "A11-1 PDF 轉 DXF（免費）", short: "A11 PDF 轉 DXF"},
  A12_AUTOPLAN: {name: "A12 自動排平面（測試中・免費）", short: "A12 自動排平面"},
};

function freeUsageRecords(records) {
  return (Array.isArray(records) ? records : []).filter(record => FREE_USAGE_SYSTEMS[record?.system_id]);
}

function freeUsageChips(records) {
  const month = new Date().toISOString().slice(0, 7); // same UTC month the dispatch uses
  return freeUsageRecords(records)
    .filter(record => record.period === month && Number(record.used) > 0)
    .map(record => `<span>${FREE_USAGE_SYSTEMS[record.system_id].short} 本月 ${Number(record.used)} 次（免費）</span>`)
    .join("");
}

function freeUsageText(record) {
  const used = Number(record.used || 0), completed = Number(record.completed || 0), failed = Number(record.failed || 0);
  const running = Math.max(0, used - completed - failed);
  return `送出 ${used} 次：完成 ${completed}、失敗 ${failed}${running ? `、處理中 ${running}` : ""}・不扣額度`;
}

function renderMemberRecordPages(pager, count, label) {
  if (!pager) return;
  const total = Math.min(count, 30);
  pager.hidden = !total;
  if (!total) { pager.replaceChildren(); return; }
  const pages = Math.ceil(total / 10);
  pager.innerHTML = `<span data-record-range role="status">第 1–${Math.min(total, 10)} 筆／共 ${total} 筆</span>
    <nav aria-label="${label}分頁">${Array.from({length:pages}, (_, index) => `<button type="button" data-record-page="${index + 1}" aria-label="第 ${index + 1} 頁" ${index === 0 ? 'aria-current="page"' : ''}>${index + 1}</button>`).join('')}</nav>`;
}

function bindMemberRecordPages(pager, list) {
  if (!pager || !list) return;
  pager.addEventListener('click', event => {
    const button = event.target.closest('[data-record-page]');
    if (!button || !pager.contains(button)) return;
    const rows = [...list.querySelectorAll('.record-item')];
    const page = Number(button.dataset.recordPage);
    if (!Number.isInteger(page) || page < 1 || page > Math.ceil(rows.length / 10)) return;
    const start = (page - 1) * 10;
    rows.forEach((row, index) => { row.hidden = index < start || index >= start + 10; });
    for (const item of pager.querySelectorAll('[data-record-page]')) {
      if (item === button) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    pager.querySelector('[data-record-range]').textContent = `第 ${start + 1}–${Math.min(start + 10, rows.length)} 筆／共 ${rows.length} 筆`;
  });
}

function renderUsageList(records = [], freeRecords = []) {
  if (!usageList) return;
  const paid = Array.isArray(records) ? records : [];
  const free = freeUsageRecords(freeRecords).map(record => ({...record, free: true}));
  // Newest period first; the sort is stable, so paid buckets keep their order and lead within a month.
  records = [...paid, ...free].sort((a, b) => String(b.period || "").localeCompare(String(a.period || ""))).slice(0, 30);
  renderMemberRecordPages(usagePages, records.length, "使用紀錄");
  if (!records.length) {
    usageList.innerHTML = "<span>尚無用量紀錄。註冊會員每月 A1-A8 共用 15 次，A9 可用 3 次。</span>";
    return;
  }
  const bucketLabels = {
    member_a1_a8_monthly: "A1-A8 本月共用額度",
    member_a9_monthly: "A9 本月額度",
    member_a10_lifetime: "A10 累計獨立額度",
    anon_a1_a2_daily: "匿名 A1-1/A1-2 今日試用額度",
  };
  usageList.innerHTML = records
    .map(
      (record, index) => `
        <div class="record-item" ${index >= 10 ? "hidden" : ""}>
          ${record.free
            ? `<strong>${escapeHtml(FREE_USAGE_SYSTEMS[record.system_id].name)}</strong>
          <small>${escapeHtml(freeUsageText(record))}</small>`
            : `<strong>${bucketLabels[record.bucket] || record.bucket || "使用額度"}</strong>
          <small>${record.used || 0}/${record.limit || 0}，剩餘 ${record.remaining ?? Math.max(0, (record.limit || 0) - (record.used || 0))}</small>`}
          <small>${escapeHtml(record.period || "")}</small>
        </div>
      `,
    )
    .join("");
}

function renderJobList(records = []) {
  if (!jobList) return;
  records = Array.isArray(records) ? records.slice(0, 30) : [];
  memberJobs = records;
  renderMemberRecordPages(jobPages, records.length, "近期任務");
  if (!records.length) {
    jobList.innerHTML = "<span>尚無任務紀錄。</span>";
    return;
  }
  jobList.innerHTML = records
    .map((job, index) => {
      const imageUrls = job.output_images || (job.output_image ? [job.output_image] : []);
      const videoUrls = job.output_videos || (job.output_video ? [job.output_video] : []);
      const hasResult =
        job.status === "completed" && (imageUrls.length || videoUrls.length || job.output_text || job.output_files?.length);
      const downloadUrl = imageUrls[0] || "";
      const errorMessage = getPublicJobError(job);
      const isA11 = job.system_id === "A11_PDF2DXF";
      const isA12 = job.system_id === "A12_AUTOPLAN";
      const a11Buttons = isA11 && job.status === "completed"
        ? A11_RECORD_FILES.filter(item => (job.a11_files || []).includes(item.kind))
          .map(item => `<button type="button" class="text-button" data-a11-download="${index}" data-a11-kind="${item.kind}">${item.label}</button>`).join("")
        : isA12 && job.status === "completed"
        ? A12_RECORD_FILES.filter(item => (job.a12_files || []).includes(item.kind))
          .map(item => `<button type="button" class="text-button" data-a12-download="${index}" data-a12-kind="${item.kind}">${item.label}</button>`).join("")
        : "";
      const recordTitle = isA11 ? "A11-1 PDF 轉 DXF（免費）"
        : isA12 ? `A12 自動排平面（測試中）${job.status === "completed" ? (job.a12_verdict === "PASS" ? "・無不合格" : "・有不合格") : ""}`
        : a2Plus?.presets[job.system_id]?.label || job.system_id || "AI";
      return `
        <div class="record-item" data-job-index="${index}" ${index >= 10 ? "hidden" : ""}>
          <strong>${escapeHtml(recordTitle)} · ${escapeHtml(job.status || "pending")}</strong>
          <small>${escapeHtml(formatJobTime(job.completed_at || job.failed_at || job.created_at) || job.job_id || "")}${isA11 && job.source_name ? ` · ${escapeHtml(job.source_name)}.pdf` : isA12 && job.source_name ? ` · ${escapeHtml(job.source_name)}` : ""}</small>
          ${errorMessage ? `<small>${escapeHtml(errorMessage)}</small>` : ""}
          <div class="record-actions">
            ${a11Buttons}
            ${
              (hasResult && (job.system_id !== "A2-3" || a23EntryEnabled)) || (["A10","A10_V1", ...(a23EntryEnabled ? ["A2-3"] : [])].includes(job.system_id) && ["pending", "processing", "finalizing"].includes(job.status))
                ? `<button type="button" class="text-button" data-open-job="${index}">${hasResult ? "查看成果" : "查看進度"}</button>`
                : ""
            }
            ${
              downloadUrl && job.system_id !== "A2-3" && !isA2Plus({id: job.system_id})
                ? `<a class="text-button" href="${escapeHtml(downloadUrl)}" download target="_blank" rel="noreferrer">下載</a>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");
}

async function fetchMemberJson(path) {
  const apiBase = getApiBase();
  const token = getAuthToken();
  if (!apiBase || !token) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MEMBER_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBase}${path}`, {
      headers: getAuthHeaders(),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("無法取得會員資料");
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("會員資料讀取逾時");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function setAdminVisible(isVisible) {
  if (adminButton) adminButton.hidden = !isVisible;
  if (memberAdminButton) memberAdminButton.hidden = !isVisible;
}

function hasAdminAccess(profileData = {}) {
  return profileData?.role === "admin" || profileData?.is_primary_admin === true;
}

async function loadMemberCenter() {
  const version = ++memberLoadVersion;
  const email = getAuthEmail();
  const token = getAuthToken();
  const isCurrent = () => version === memberLoadVersion && email === getAuthEmail() && token === getAuthToken();
  setMemberCenterVisible(Boolean(email));
  setAdminVisible(false);
  currentMember = null;
  if (!email || !getApiBase()) {
    renderUsageList([]);
    renderJobList([]);
    return true;
  }

  try {
    const [profileData, usageData, jobsData] = await Promise.all([
      fetchMemberJson("/api/member/profile"),
      fetchMemberJson("/api/member/usage"),
      fetchMemberJson("/api/member/jobs"),
    ]);
    if (!isCurrent()) return false;
    currentMember = profileData || null;
    siteEditorPromise?.then(editor => editor?.refreshAccess());
    setAdminVisible(hasAdminAccess(profileData));
    renderProfile(profileData?.profile || {});
    renderMemberSummary(profileData || {}, usageData || {});
    renderUsageList(usageData?.usage || [], usageData?.free_usage || []);
    renderJobList(jobsData?.jobs || []);
    return true;
  } catch (error) {
    if (isCurrent() && authMessage) authMessage.textContent = `${error.message}，請稍後再試。`;
    return false;
  }
}

// getSession, INITIAL_SESSION and SIGNED_IN (after a login or Google return) report the same
// session two or three times; load the member center once per session instead of once per report.
function loadMemberCenterForSession() {
  const key = `${getAuthEmail()}|${getAuthToken()}`;
  if (sessionMemberLoad?.key === key) return sessionMemberLoad.promise;
  const promise = loadMemberCenter().then((loaded) => {
    if (!loaded && sessionMemberLoad?.promise === promise) sessionMemberLoad = null;
    return loaded;
  });
  sessionMemberLoad = { key, promise };
  return promise;
}

let a12Email = null;
function updateAuthUi() {
  const email = getAuthEmail();
  // The A12 form holds a member's site: a sign-out or another member closes it at once (a token refresh does not).
  if (email !== a12Email) { a12Email = email; A12_EDITORS.forEach(version => version.mounted?.then(editor => editor?.refreshAccess())); }
  a2Plus?.refreshAccess(email);
  if (authButton) authButton.textContent = email ? "會員中心" : "登入";
  if (!email) setAdminVisible(false);
  setMemberCenterVisible(Boolean(email));
  a23EditorPromise?.then(editor => editor?.refreshAccess());
  siteEditorPromise?.then(editor => editor?.refreshAccess());
  if (authMessage) {
    authMessage.textContent = email
      ? `已登入：${email}`
      : hasSupabaseConfig()
        ? "請使用 Email 註冊或登入；註冊後需完成信箱驗證。"
        : "尚未設定 Supabase，會員驗證功能尚未啟用。";
  }
}

async function refreshAuthSession() {
  const client = getSupabaseClient();
  if (!client) return;
  const { data } = await client.auth.getSession();
  const session = data?.session;
  if (session?.access_token) {
    localStorage.setItem(AUTH_TOKEN_KEY, session.access_token);
    localStorage.setItem(AUTH_EMAIL_KEY, session.user?.email || "");
  } else {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_EMAIL_KEY);
  }
  updateAuthUi();
  await loadMemberCenterForSession();
}

function handleAuthCallbackError() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  const description = params.get("error_description") || "";
  if (!error) return;

  const isMissingState = description.toLowerCase().includes("state parameter missing");
  authMessage.textContent = isMissingState
    ? "Google 登入流程已過期，請重新按「使用 Google 帳號繼續」。"
    : `登入失敗：${description || error}`;
  if (!authDialog.open) authDialog.showModal();

  ["error", "error_code", "error_description"].forEach((key) => params.delete(key));
  const cleanQuery = params.toString();
  const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${window.location.hash}`;
  window.history.replaceState({}, document.title, cleanUrl);
}

function requiresMember(system) {
  return !["A1-1", "A1-2"].includes(system.id);
}

function getActiveSystem() {
  return systems.find((system) => system.id === activeId) || systems[0];
}

function getSystem(systemId) {
  return systems.find((system) => system.id === systemId);
}

function sidebarGroupContains(group, systemId) {
  return group.systemId === systemId || group.childIds?.includes(systemId);
}

function activateSystem(systemId, groupId = null) {
  const system = getSystem(systemId);
  if (!system || system.status !== "Live System") return;
  resetA10View();
  if (activeId === "A9-3" && system.id !== activeId) a93PresetLoadVersion += 1;
  activeId = system.id;
  expandedSidebarGroup = groupId;
  isHowToUseOpen = false;
  renderApp();
  document.querySelector("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
}

function systemButton(system, { child = false, groupId = null } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `system-button${child ? " system-child-button" : ""}${system.id === activeId ? " active" : ""}`;
  button.dataset.systemId = system.id;
  button.disabled = system.status !== "Live System";
  button.setAttribute("aria-current", system.id === activeId ? "true" : "false");
  button.innerHTML = `
    ${child ? "" : systemIllustration(system.id, "sidebar-system-art")}
    <span class="system-id">${system.displayId || system.id}</span>
    <span><strong>${system.title}</strong><small>${system.subtitle}</small></span>
    <span class="tier-chip">${system.tier}</span>
  `;
  button.addEventListener("click", () => {
    activateSystem(system.id, groupId);
  });
  return button;
}

function sidebarGroup(group) {
  if (group.systemId) {
    const system = getSystem(group.systemId);
    if (!system) return document.createDocumentFragment();
    const row = systemButton(system);
    row.classList.add("system-group-single");
    return row;
  }

  const children = group.childIds.map(getSystem).filter(Boolean);
  const isExpanded = expandedSidebarGroup === group.id;
  const hasActiveChild = children.some((system) => system.id === activeId);
  const groupElement = document.createElement("div");
  groupElement.className = `system-group${isExpanded ? " expanded" : ""}${hasActiveChild ? " has-active" : ""}`;

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "system-group-toggle";
  toggle.dataset.groupId = group.id;
  toggle.setAttribute("aria-expanded", String(isExpanded));
  toggle.setAttribute("aria-controls", `sidebar-${group.id}-children`);
  toggle.innerHTML = `
    ${systemIllustration(group.id, "sidebar-system-art")}
    <span class="system-id">${group.id}</span>
    <span class="system-group-copy">
      <strong>${group.title}</strong>
      <small>${group.summary}</small>
    </span>
    <span class="system-group-actions">
      <span class="tier-chip">${children[0]?.tier || ""}</span>
      <span class="system-chevron" aria-hidden="true">⌄</span>
    </span>
  `;
  toggle.addEventListener("click", () => {
    expandedSidebarGroup = isExpanded ? null : group.id;
    renderSystemList();
  });

  const childrenRegion = document.createElement("div");
  childrenRegion.className = "system-group-children";
  childrenRegion.id = `sidebar-${group.id}-children`;
  childrenRegion.setAttribute("aria-hidden", String(!isExpanded));
  childrenRegion.toggleAttribute("inert", !isExpanded);
  const childrenInner = document.createElement("div");
  childrenInner.className = "system-group-children-inner";
  children.forEach((system) => {
    childrenInner.append(systemButton(system, { child: true, groupId: group.id }));
  });
  childrenRegion.append(childrenInner);
  groupElement.append(toggle, childrenRegion);
  return groupElement;
}

function renderSystemList() {
  systemList.innerHTML = "";
  sidebarGroups.forEach((group) => systemList.append(sidebarGroup(group)));
}

// Display the user's original artwork without redrawing it. Coordinates are in
// the unmodified 1280 x 720 reference JPG; clips exclude adjacent UI text/buttons.
const systemArtworkCrops = {
  A1: { box: [72, 289, 180, 74] },
  A2: { box: [338, 270, 166, 110], clip: "375,270 504,270 504,363 469,363 469,367 416,367 416,380 405,380 405,367 338,367 338,284 375,284" },
  A3: { box: [549, 289, 194, 74] },
  A4: { box: [798, 276, 176, 96], clip: "878,276 974,276 974,363 941,363 941,372 798,372 798,286 878,286" },
  A5: { box: [1065, 267, 162, 114], clip: "1100,267 1227,267 1227,363 1192,363 1192,381 1080,381 1080,369 1065,369 1065,283 1100,283" },
  A6: { box: [82, 508, 167, 125], clip: "140,508 249,508 249,624 231,624 231,633 82,633 82,525 140,525" },
  A7: { box: [335, 511, 162, 115], clip: "375,511 497,511 497,626 335,626 335,526 375,526" },
  A8: { box: [577, 525, 157, 104] },
  A9: { box: [791, 529, 190, 90] },
  A10: { box: [1039, 532, 194, 103], clip: "1039,532 1233,532 1233,621 1189,621 1189,635 1080,635 1080,631 1039,631" },
};
// Families with their own picture (not cut from the reference sheet): one file for dark themes, one for
// silver/white, cropped to the drawing (480 x 239). systems-ui.css shows the one that matches the theme.
const systemIconImages = {
  A11: { dark: "./assets/system-icons/a11-pdf-to-dxf-dark.webp", light: "./assets/system-icons/a11-pdf-to-dxf-light.webp", size: [480, 239] },
  A12: { dark: "./assets/system-icons/a12-auto-plan-dark.webp", light: "./assets/system-icons/a12-auto-plan-light.webp", size: [480, 239] },
};

function systemIllustration(systemId, className) {
  const familyId = systemId.match(/^A\d+/)?.[0] || "A1";
  const icon = systemIconImages[familyId];
  if (icon) {
    const [width, height] = icon.size;
    return `<svg class="${className} system-icon-picture" viewBox="0 0 ${width} ${height}" width="200" height="120" aria-hidden="true" focusable="false">
      <image class="icon-on-dark" href="${icon.dark}" width="${width}" height="${height}" />
      <image class="icon-on-light" href="${icon.light}" width="${width}" height="${height}" />
    </svg>`;
  }
  const crop = systemArtworkCrops[familyId] || systemArtworkCrops.A1;
  const clipId = `artwork-${familyId}-${className}`;
  const filterId = `${clipId}-background`;
  const [x, y, width, height] = crop.box;
  // The reference's navy background is below blue=74; the purple artwork is
  // above blue=110. Keep the original geometry and soften only this alpha edge.
  const backgroundKey = "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 7.0833 0 -2.0556";
  const filterBounds = `filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${height}" color-interpolation-filters="sRGB"`;
  return `<svg class="${className}" viewBox="${crop.box.join(" ")}" width="200" height="120" aria-hidden="true" focusable="false" overflow="hidden">
    <defs>
      <clipPath id="${clipId}">${crop.clip ? `<polygon points="${crop.clip}" />` : `<rect x="${x}" y="${y}" width="${width}" height="${height}" />`}</clipPath>
      <filter id="${filterId}" ${filterBounds}>
        <feColorMatrix type="matrix" values="${backgroundKey}" />
      </filter>
      <filter id="${filterId}-light" ${filterBounds}>
        <feColorMatrix in="SourceGraphic" type="matrix" values="${backgroundKey}" result="keyed" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 12 -12 0 1.5" result="neutral" />
        <feComposite in="SourceGraphic" in2="neutral" operator="out" result="purple" />
        <feFlood flood-color="#29263d" result="ink" />
        <feComposite in="ink" in2="neutral" operator="in" result="strokes" />
        <feComposite in="purple" in2="strokes" operator="arithmetic" k2="1" k3="1" result="colored" />
        <feComposite in="colored" in2="keyed" operator="in" />
      </filter>
    </defs>
    <image class="artwork-pixels" href="./assets/system-icons/reference-22962.jpg" width="1280" height="720" filter="url(#${filterId})" style="--artwork-light-filter: url(#${filterId}-light)" clip-path="url(#${clipId})" />
  </svg>`;
}

function renderSystemTabs(system) {
  const tabs = document.getElementById("systemTabs");
  const group = sidebarGroups.find((item) => sidebarGroupContains(item, system.id));
  const children = (group?.childIds || []).map(getSystem).filter((item) => item?.status === "Live System");
  tabs.replaceChildren();
  tabs.hidden = children.length < 2;
  children.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "system-tab";
    button.dataset.systemTab = item.id;
    button.setAttribute("aria-current", item.id === system.id ? "page" : "false");
    const label = item.id === "A1-1" ? "白話文" : item.id === "A1-2" ? "文言文" : item.subtitle;
    button.textContent = item.tabLabel || `${item.displayId || item.id} ${label}`;
    button.addEventListener("click", () => {
      if (item.id === activeId) return;
      activateSystem(item.id, group.id);
      tabs.querySelector(`[data-system-tab="${item.id}"]`)?.focus({ preventScroll: true });
    });
    tabs.append(button);
  });
  const art = document.getElementById("activeSystemArt");
  art.innerHTML = systemIllustration(system.id, "active-system-source");
}

function systemCard(system) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = `system-card ${system.status === "Live System" ? "" : "locked"}`;
  card.disabled = system.status !== "Live System";
  card.innerHTML = `
    <div class="system-card-top">
      <span class="system-id">${system.gridDisplayId || system.displayId || system.id}</span>
      <span class="status-pill ${system.status === "Live System" && !system.statusLabel ? "with-dot" : "pending"}">${system.statusLabel || system.status}</span>
    </div>
    <h3>${system.title}</h3>
    <p>${system.subtitle}</p>
    ${systemIllustration(system.id, "system-card-art")}
    <div class="system-meta">
      <span class="tier-chip">${system.tier}</span>
      <span class="card-arrow">→</span>
    </div>
  `;
  card.addEventListener("click", () => {
    if (system.status !== "Live System") return;
    const targetId = system.targetId || system.id;
    const targetGroup = sidebarGroups.find((group) => sidebarGroupContains(group, targetId));
    activateSystem(targetId, targetGroup?.childIds ? targetGroup.id : null);
  });
  return card;
}

function a10PublicError(message, code = "A10_PUBLIC_ERROR", retryable = false) {
  return Object.assign(new Error(message), { name: "A10PublicError", code, retryable });
}

function a10ErrorMessage(error) {
  return error?.name === "A10PublicError" ? error.message : "A10 服務暫時無法回應，請至會員任務紀錄查看。";
}

function stopA10Watch() {
  a10Watching?.controller.abort();
  a10Watching = null;
}

function resetA10View() {
  stopA10Watch();
  a10ViewVersion += 1;
  return a10ViewVersion;
}

// The deadline includes reading the response body. A stalled fetch/body must not
// leave the UI waiting forever, even if a transport ignores AbortSignal.
async function a10FetchJson(url, options = {}, { signal, timeoutMs = A10_STATUS_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  let timer;
  let onAbort;
  const stopped = new Promise((_, reject) => {
    onAbort = () => { controller.abort(); reject(new DOMException("Cancelled", "AbortError")); };
    if (signal?.aborted) { onAbort(); return; }
    signal?.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => {
      controller.abort();
      reject(a10PublicError("查詢服務逾時。", "A10_REQUEST_TIMEOUT", true));
    }, timeoutMs);
  });
  try {
    if (signal?.aborted) return await stopped;
    return await Promise.race([
      stopped,
      fetch(url, { ...options, signal: controller.signal }).then(a10Response),
    ]);
  } catch (error) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    if (error?.name === "A10PublicError") throw error;
    throw a10PublicError("無法取得服務回應，請確認網路連線。", "A10_NETWORK", true);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function a10PollDelay(ms, signal) {
  return new Promise((resolve) => {
    const finish = () => { clearTimeout(timer); signal.removeEventListener("abort", finish); resolve(); };
    const timer = setTimeout(finish, ms);
    if (signal.aborted) finish();
    else signal.addEventListener("abort", finish, { once: true });
  });
}

async function a10Response(response) {
  if (response.ok) return response.json();
  const detail = await response.json().catch(() => ({}));
  if (detail.detail === "A10_UNIT_CONFLICT") throw a10PublicError("DXF 宣告單位與所選單位不同，本次未建立任務、未扣額。請確認原圖單位後更正選項；若檔案宣告錯誤，請先由 CAD 修正後匯出。", "A10_UNIT_CONFLICT");
  if (detail.detail === "A10_INVALID_UNIT") throw a10PublicError("請選擇公分、毫米或公尺。", "A10_INVALID_UNIT");
  // Small public categories; never display raw proxy, engine, or filesystem diagnostics.
  const messages = { 400: "請檢查 DXF 格式與檔案內容。", 401: "請先登入會員，或重新登入後再試。",
    403: "此帳號目前無法使用 A10，請聯絡管理員。", 404: "找不到任務或沒有存取權限。",
    408: "查詢服務逾時。", 409: "任務狀態已改變，請重新整理會員任務紀錄。", 413: "DXF 超過上傳大小限制，本次未送件。",
    422: "輸入錯誤：目前無法處理此圖面或選項，請檢查 DXF 與生成設定。",
    429: "A10 獨立額度尚未開通或已用完，請聯絡管理員。", 503: "A10 建模服務尚未啟用，請稍後再試。" };
  throw a10PublicError(messages[response.status] || "A10 服務暫時無法回應，請至會員任務紀錄查看。", `A10_HTTP_${response.status}`, response.status >= 500 || response.status === 408);
}

async function submitA10() {
  throw a10PublicError("A10-Bata 已停止接受新任務，請改用 A10-v1。既有成果仍可下載。");
}

function a10JobFailure(job) {
  if (["A10_UNIT_CONFLICT", "A10_UNIT_UNRESOLVED"].includes(job.error_code))
    return "輸入錯誤：圖面單位需要確認，請聯絡管理員檢查此任務；不要重複送件。";
  if (["unsupported", "needs_review"].includes(job.status) || job.error_code === "A10_UNSUPPORTED")
    return "輸入錯誤：目前無法可靠處理此圖面，需先確認圖面條件，請聯絡管理員；不要重複送件。";
  if (["timeout", "timed_out", "expired"].includes(job.status) || job.error_code === "A10_TIMEOUT")
    return "系統錯誤：建模任務已逾時，系統已保留紀錄，請聯絡管理員；不要重複送件。";
  if (["cancelled", "canceled"].includes(job.status)) return "任務已取消，請至會員任務紀錄確認。";
  return job.error_type === "input"
    ? "輸入錯誤：建模未完成，請確認 DXF 圖面與選項，並聯絡管理員檢查紀錄。"
    : "系統錯誤：建模未完成，系統已保留紀錄，請聯絡管理員。";
}

function showA10WatchMessage(watch, message, retryable) {
  const system = getSystem(watch.systemId);
  showResultMessage(system, message);
  if (!retryable) return;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "text-button";
  retry.textContent = "重新查詢此任務";
  retry.addEventListener("click", () => {
    if (a10ViewVersion === watch.view && activeId === watch.systemId)
      void watchA10(watch.jobId, watch.systemId);
  });
  mainPreview.append(retry);
}

async function watchA10(jobId, systemId="A10") {
  const view = resetA10View();
  const watch = { jobId, systemId, view, controller: new AbortController() };
  a10Watching = watch;
  const isCurrent = () => a10Watching === watch && a10ViewVersion === view && activeId === systemId;
  const deadline = performance.now() + A10_WATCH_DURATION_MS;
  let failures = 0;
  activeResultJobId = "";
  activeResultType = "";
  thumbGrid.innerHTML = "";
  const renderProgress = (job = {}, notice = "") => {
    const labels = { queued: "等待建模主機", analyzing: "分析 DXF 圖面", modeling: "建立 SketchUp 模型",
      checking: "檢查模型成果", uploading: "回傳模型檔案" };
    const percent = Math.max(0, Math.min(99, Number(job.progress_percent) || 0));
    // The host names finer stages (e.g. 建立模型幾何 2/4); the local names cover an older host.
    const stageLabel = job.stage_label || labels[job.stage] || "查詢任務狀態";
    mainPreview.innerHTML = `<div class="a10-model-card" role="status"><strong>${escapeHtml(stageLabel)}</strong>
      <p>階段進度約 ${percent}%</p><progress max="100" value="${percent}" aria-label="建模階段進度"></progress>
      <p>${escapeHtml(notice || "可離開頁面，稍後從會員任務紀錄取得成果。")}</p>
      <button type="button" class="text-button" data-a10-stop>停止查詢</button></div>`;
    mainPreview.querySelector("[data-a10-stop]").addEventListener("click", () => {
      if (!isCurrent()) return;
      stopA10Watch();
      showA10WatchMessage(watch, "已停止查詢；背景任務不受影響。可稍後重新查詢，請勿重複送件。", true);
    });
    renderToolGuide();
  };
  try {
    if (!isCurrent()) return;
    renderProgress();
    while (isCurrent() && performance.now() < deadline) {
      let job;
      try {
        job = await a10FetchJson(`${getApiBase()}/api/jobs/${encodeURIComponent(jobId)}`, {
          headers: getAuthHeaders(), cache: "no-store",
        }, { signal: watch.controller.signal, timeoutMs: Math.min(A10_STATUS_TIMEOUT_MS, deadline - performance.now()) });
      } catch (error) {
        if (!isCurrent()) return;
        if (performance.now() >= deadline) break;
        failures += 1;
        if (!error.retryable || failures >= A10_FETCH_FAILURE_LIMIT) {
          showA10WatchMessage(watch, `${a10ErrorMessage(error)} 任務可能仍在執行，請至會員任務紀錄查看，勿重複送件。`, error.retryable);
          return;
        }
        renderProgress({}, `${a10ErrorMessage(error)} 正在重新查詢（${failures}/${A10_FETCH_FAILURE_LIMIT}），不會重新送件。`);
        await a10PollDelay(Math.min(A10_POLL_INTERVAL_MS, deadline - performance.now()), watch.controller.signal);
        continue;
      }
      if (!isCurrent()) return;
      if (!job || job.job_id !== jobId || (job.system_id && job.system_id !== systemId)) {
        showA10WatchMessage(watch, "任務回應無法確認，請重新查詢或至會員任務紀錄查看。", true);
        return;
      }
      failures = 0;
      if (job.status === "completed") { setA10Result(job); loadMemberCenter().catch(() => {}); return; }
      if (["failed", "timeout", "timed_out", "expired", "unsupported", "needs_review", "cancelled", "canceled"].includes(job.status)) {
        showA10WatchMessage(watch, a10JobFailure(job), false);
        return;
      }
      if (!["pending", "queued", "running", "processing", "finalizing"].includes(job.status)) {
        showA10WatchMessage(watch, "任務狀態無法確認，請重新查詢或至會員任務紀錄查看。", true);
        return;
      }
      renderProgress(job);
      await a10PollDelay(Math.min(A10_POLL_INTERVAL_MS, deadline - performance.now()), watch.controller.signal);
    }
    if (isCurrent()) showA10WatchMessage(watch, "本次查詢已到時間上限；任務可能仍在背景處理，請稍後重新查詢，勿重複送件。", true);
  } catch (error) {
    if (isCurrent()) showA10WatchMessage(watch, a10ErrorMessage(error), true);
  } finally {
    watch.controller.abort();
    if (a10Watching === watch) a10Watching = null;
  }
}

function setA10Result(job) {
  a10JobVersions.set(job.job_id,job.system_id || activeId);
  activeResultJobId = job.job_id;
  activeResultType = "model";
  const summary = job.model_summary || {};
  mainPreview.innerHTML = `<div class="a10-model-card"><strong>SketchUp 模型已完成</strong>
    <p>${Number(summary.level_count || 0)} 層・${Number(summary.wall_count || 0)} 牆・${Number(summary.slab_count || 0)} 樓板・${Number(summary.column_count || 0)} 柱</p>
    <p>請下載 SKP，在 SketchUp 中開啟、檢查與編輯。缺標註處可能採預設值，成果不代表全部圖面均已辨識。</p>
    <button type="button" class="text-button" data-a10-report>下載建模摘要</button><p role="status"></p></div>`;
  thumbGrid.innerHTML = "";
  mainPreview.querySelector("[data-a10-report]").addEventListener("click", async (event) => {
    event.target.disabled = true;
    try { await downloadA10(job.job_id, "report"); }
    catch (error) {
      if (error.name !== "AbortError") mainPreview.querySelector('[role="status"]').textContent = "摘要未能下載，請稍後重試。";
    }
    finally { event.target.disabled = false; }
  });
  toolResultReady = true;
  renderToolGuide();
}

async function downloadA10(jobId, kind) {
  const filename = kind === "skp" ? "A10-project.skp" : "A10-summary.json";
  // Ask while user activation is still available, then stream large models to disk.
  let handle = null;
  if (window.isSecureContext && window.showSaveFilePicker) {
    try {
      handle = await chooseSaveHandle(filename, kind === "skp" ? "model" : "text", kind === "skp" ? "skp" : "json",
        kind === "skp" ? "application/octet-stream" : "application/json");
    } catch (error) {
      if (!["SecurityError", "NotSupportedError"].includes(error.name)) throw error;
      // Embedded browsers may expose the picker without allowing its use.
    }
  }
  const response = await fetch(`${getApiBase()}/api/${a10JobVersions.get(jobId)==="A10_V1"?"a10-v1":"a10"}/jobs/${encodeURIComponent(jobId)}/files/${kind}`, {
    headers: getAuthHeaders(), cache: "no-store",
  });
  if (!response.ok) { await a10Response(response); return; }
  if (handle && response.body) {
    const writable = await handle.createWritable();
    await response.body.pipeTo(writable);
    const saved = await handle.getFile();
    const expectedSize = Number(response.headers.get("content-length") || 0);
    if (!saved.size || (expectedSize && saved.size !== expectedSize)) throw new Error("檔案未完整存入，請重新下載。");
    return;
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("下載檔案內容是空的，請稍後再試。");
  if (handle) { await saveBlob(blob, handle); return; }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function uploadField(input) {
  const wrapper = document.createElement("div");
  wrapper.className = "upload-box";
  const key = `${activeId}-${input.key}`;
  const src = previews.get(key);
  const placeholder = input.defaultLabel || "上傳 / 預覽 / 更換";
  const defaultSrc = input.defaultSrc || "";
  wrapper.innerHTML = `
    <span class="upload-label">${input.label}</span>
    <label class="drop-zone">
      ${
        src
          ? `<img src="${src}" alt="${escapeHtml(input.label)} preview" />`
          : defaultSrc
            ? `<img src="${escapeHtml(defaultSrc)}" alt="${escapeHtml(input.label)} preset preview" />`
            : `<span>${escapeHtml(placeholder)}</span>`
      }
      <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="${input.label}" />
    </label>
  `;
  wrapper.querySelector("input").addEventListener("change", (event) => {
    const [file] = event.target.files;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const problem = await uploadImageProblem(file, reader.result);
      if (problem) {
        event.target.value = "";
        showUploadProblem(wrapper, problem);
        return;
      }
      if (key.startsWith("A9-3-")) a93PresetLoadVersion += 1;
      previews.set(key, reader.result);
      uploadedFiles.set(key, file);
      renderApp();
    };
    reader.readAsDataURL(file);
  });
  return wrapper;
}

// Same limits as the dispatch server (MAX_UPLOAD_BYTES / MAX_UPLOAD_SIDE): stop here, before anything is sent or charged.
const UPLOAD_MAX_BYTES = 20 * 1024 * 1024;
const UPLOAD_MAX_SIDE = 4096;
const UPLOAD_TOO_LARGE_MESSAGE = `圖片太大，請縮小後再上傳（檔案上限 20 MB、長邊上限 ${UPLOAD_MAX_SIDE} 像素）。`;

function uploadImageProblem(file, dataUrl) {
  if (file.size > UPLOAD_MAX_BYTES) return Promise.resolve(UPLOAD_TOO_LARGE_MESSAGE);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      resolve(Math.max(width, height) > UPLOAD_MAX_SIDE
        ? `${UPLOAD_TOO_LARGE_MESSAGE}這張是 ${width} × ${height} 像素。`
        : "");
    };
    image.onerror = () => resolve("無法讀取圖片，請改用 JPG 或 PNG 再上傳。");
    image.src = dataUrl;
  });
}

function showUploadProblem(wrapper, message) {
  let notice = wrapper.querySelector(".upload-problem");
  if (!notice) {
    notice = document.createElement("p");
    notice.className = "generation-notice upload-problem";
    notice.setAttribute("role", "alert");
    wrapper.append(notice);
  }
  notice.textContent = message;
}

const A9_HORIZONTAL_PROMPT = `对于目标视频，在目标视频的第 0.00 秒，完全参考 <Picture 1>（来自 [Shot 1]）。

integrated_multimodal_description: [Shot 1] 电影级建筑可视化，现代建筑，晴朗蓝天与金色黄昏光线。严格保持起始图像中建筑物的精确几何结构、立面材质、木质垂直百叶、窗户灯光、广场铺装、人车树以及整体光影不变。仅摄像机运动。摄像机以平滑、缓慢、连续的方式围绕建筑物进行水平顺时针 90 度轨道运镜，从当前正面三分之三视角开始，结束于侧面立面视角，全程保持建筑物居中、比例稳定。背景建筑与运河产生自然轻微视差。不新增任何物体，不变形，不扭曲建筑结构。高端房地产电影质感，细节锐利，光影一致。

overall_soundscape: 轻柔的城市环境音，远处轻微车流与运河水声，广场上细微脚步声，安静而精致。

non_diegetic_music: 优雅纯器乐，无任何人声，高雅当代古典或氛围钢琴配合柔和弦乐，高端精致奢华氛围，音量适中，全程持续。`;
const A9_HORIZONTAL_LEFT_PROMPT = A9_HORIZONTAL_PROMPT.replace("水平顺时针", "水平逆时针");
const A9_ASCEND_PROMPT = `对于目标视频，在目标视频的第 0.00 秒，完全参考 <Picture 1>（来自 [Shot 1]）。

integrated_multimodal_description: [Shot 1] 电影级建筑可视化，现代建筑，晴朗蓝天与金色黄昏光线。严格保持起始图像中建筑物的精确几何结构、立面材质、木质垂直百叶、窗户灯光、广场铺装、人车树以及整体光影不变。仅摄像机运动。仅摄像机运动。摄像机从当前人行高度视角开始，以平滑、缓慢、连续的方式向上升起并向前推进，最终移动至建筑物正上方，以稳定的俯视角度完整展示建筑物顶部与周边环境。全程保持建筑物居中、比例稳定。背景建筑与运河产生自然轻微视差。不新增任何物体，不变形，不扭曲建筑结构。高端房地产电影质感，细节锐利，光影一致。

overall_soundscape: 轻柔的城市环境音，远处轻微车流与运河水声，广场上细微脚步声，安静而精致。

non_diegetic_music: 优雅纯器乐，无任何人声，高雅当代古典或氛围钢琴配合柔和弦乐，高端精致奢华氛围，音量适中，全程持续。`;
const A9_FLY_AROUND_PROMPT =
  "Stable drone shot, flying around the skyscraper complex, smooth sweeping cinematic arc movement, breathtaking architectural perspective.";
const A9_ORBIT_PROMPT =
  "Smooth architectural camera orbit around the building corner, locking focus on the structure, parallax effect, flawless vertical lines.";

const A9_PROMPT_PRESETS = {
  horizontal: A9_HORIZONTAL_PROMPT,
  "horizontal-left": A9_HORIZONTAL_LEFT_PROMPT,
  ascend: A9_ASCEND_PROMPT,
  "fly-around": A9_FLY_AROUND_PROMPT,
  orbit: A9_ORBIT_PROMPT,
};

const A9_3_EMPTY_PROMPTS = Array(6).fill("");

const A9_3_CONSTRUCTION_PROMPTS = [
  "基地由現況逐步轉為施工準備狀態，施工圍籬與臨時設施出現。",
  "施工機具由施工圍籬外側進入基地，並且開始運作整理地形。",
  "增加地下室開挖深度，並且架設水平支撐。",
  "由筏基底板逐層建設到一樓樓地版。",
  "逐層增高的建築物，塔吊也隨之增加高度。",
  "建築物體固定不動，先拆除塔吊後，外牆立面由上往下改變表面狀態。",
];

const A9_3_MASSING_PROMPTS = [
  "建築量體從初始輪廓逐步向外延展，保持基地與背景穩定。",
  "主要量體開始增加水平與垂直層次，建築邊界更清楚。",
  "外部陽台、退縮、懸挑與轉角量體逐步生成，動作平順。",
  "立面開口、垂直線條與結構節奏逐步形成，維持建築比例。",
  "材質與外牆系統逐步覆蓋量體，建築保持穩定不漂移。",
  "最後整理立面細節、光影與材質一致性，完成清楚的建築成果。",
];

const A9_3_FACADE_PROMPTS = [
  "鏡頭維持穩定，建築物量體不位移，立面從概念狀態開始轉換。",
  "立面材質由粗略表面逐步變成清楚的建築外牆系統。",
  "窗框、開口、欄杆與遮陽元素依照原本量體位置逐步出現。",
  "立面細節由下往上或由左往右連續完成，背景保持不變。",
  "材質、玻璃反射與陰影逐步加強，建築輪廓保持穩定。",
  "最後完成整體立面表情，畫面保持清楚、連續、沒有跳動。",
];

const A9_3_SITE_LOCATION_PROMPTS = [
  "太空梭穿越大氣層的視角,進入地球看見台灣。",
  "穿越雲霧後進入到城市並且看見直升機正在飛行。",
  "進入前方直升機座艙內,在穿越直升機駕駛艙玻璃。",
  "看見台北市信義計畫區台北101等地標建築。",
  "繼續往前走到本案基地空拍圖。",
  "鳥瞰圖漸漸轉成TOP VIEW，同時顯示出基地範圍、面積、尺寸。",
];

const A9_3_CONSTRUCTION_IMAGES = [
  "./assets/workflow-defaults/a9-3/01.jpg",
  "./assets/workflow-defaults/a9-3/02.jpg",
  "./assets/workflow-defaults/a9-3/03.jpg",
  "./assets/workflow-defaults/a9-3/04.jpg",
  "./assets/workflow-defaults/a9-3/05.jpg",
  "./assets/workflow-defaults/a9-3/06.jpg",
  "./assets/workflow-defaults/a9-3/07.jpg",
];

const A9_3_SITE_LOCATION_IMAGES = [
  "./assets/workflow-defaults/a9-3/site-location/S01.png",
  "./assets/workflow-defaults/a9-3/site-location/S02.jpg",
  "./assets/workflow-defaults/a9-3/site-location/S03.jpg",
  "./assets/workflow-defaults/a9-3/site-location/S04.jpg",
  "./assets/workflow-defaults/a9-3/site-location/S05.jpg",
  "./assets/workflow-defaults/a9-3/site-location/S06.png",
  "./assets/workflow-defaults/a9-3/site-location/S07.png",
];

const A9_3_TRANSITION_PROMPT_FIELDS = A9_3_EMPTY_PROMPTS.map((value, index) => ({
  key: `prompt_${index + 1}`,
  label: `轉場提示詞 ${index + 1}：圖 ${index + 1} 到圖 ${index + 2}`,
  value,
}));

const A9_3_TRANSITION_PROMPT_PRESETS = {
  reset: A9_3_EMPTY_PROMPTS,
  construction: A9_3_CONSTRUCTION_PROMPTS,
  massing: A9_3_MASSING_PROMPTS,
  facade: A9_3_FACADE_PROMPTS,
  siteLocation: A9_3_SITE_LOCATION_PROMPTS,
};

const A9_3_TRANSITION_IMAGE_PRESETS = {
  construction: A9_3_CONSTRUCTION_IMAGES,
  siteLocation: A9_3_SITE_LOCATION_IMAGES,
};

const A2_FLOOR_PLAN_PROMPT_PRESETS = {
  custom: "change image 1 to realistic photograph",
  residential: `change image 1 to realistic photograph, clean professional interior floor plan rendering, top-down orthographic view,
only the interior area inside the apartment walls is colored and rendered,
all exterior area outside the apartment boundary is pure clean white paper,
no background texture, no border texture, no title block rendering,
realistic interior materials, light oak wood floor, warm gray tiles,
soft fabric furniture, wood cabinetry, stone countertop,
subtle shadows, premium interior design presentation,
preserve original layout, preserve wall lines, clean black linework`,
  multifamilyRealMaterial: `Transform this architectural CAD floor plan into a fully colored presentation floor plan.

Preserve the original layout exactly.
Do not change walls, doors, windows, room sizes, furniture positions, circulation, or dimensions.

Apply realistic architectural materials only.

Materials:
- light oak wood flooring
- polished concrete flooring
- marble tiles
- ceramic tiles in bathrooms
- white painted walls
- wood cabinetry
- natural stone countertops
- glass partitions
- realistic furniture textures
- indoor plants

Professional architectural presentation.
Top-down orthographic view.
Realistic lighting.
Clean shadows.
High resolution.
Ultra detailed.
Modern residential interior.
Photorealistic material rendering.
Warm walnut wood.
Travertine stone.
Large porcelain slabs.
Brushed brass.
Premium kitchen.
Designer furniture.
Luxury residence.`,
  officeRealMaterial: `Transform this architectural CAD floor plan into a fully colored presentation floor plan.

Preserve the original layout exactly.
Do not change walls, doors, windows, room sizes, furniture positions, circulation, or dimensions.

Apply realistic architectural materials only.

Materials:
- light oak wood flooring
- polished concrete flooring
- marble tiles
- ceramic tiles in bathrooms
- white painted walls
- wood cabinetry
- natural stone countertops
- glass partitions
- realistic furniture textures
- indoor plants

Professional architectural presentation.
Top-down orthographic view.
Realistic lighting.
Clean shadows.
High resolution.
Ultra detailed.
Modern residential interior.
Photorealistic material rendering.
Commercial office floor plan.
Carpet tiles.
Glass meeting rooms.
Concrete flooring.
Modern workstation.
Minimal office furniture.
Corporate design.`,
  architecturalWatercolor: `Transform this architectural CAD floor plan into a professional architectural watercolor presentation.
Keep the original floor plan exactly unchanged.
Do not modify walls, doors, windows, furniture, room layout or geometry.
Apply watercolor rendering only.
Soft watercolor wash.
Transparent watercolor layers.
Natural pigment texture.
Subtle color bleeding.
Hand painted architectural illustration.
Warm earth tone palette.
Soft shadows.
Professional architectural presentation.
Top-down orthographic view.
High quality.
Architectural watercolor rendering.
Minimal ink outlines.
Light brush strokes.
Architectural competition board style.
Elegant presentation.
Hand painted texture.`,
  japaneseWatercolor: `Japanese architectural watercolor.
Soft pastel color palette.
Minimal rendering.
Natural watercolor texture.
Light ink outlines.
Elegant composition.
Muji aesthetic.
Warm atmosphere.
Architectural illustration.`,
  nordicWatercolor: `Scandinavian architectural illustration.
Muted colors.
Soft watercolor.
Natural oak.
Light concrete.
Minimal furniture.
Elegant presentation.
Nordic design.`,
};

const A7_2_PROMPT_PRESETS = {
  animal: [
    "A monumental biomimetic architectural megastructure inspired by the anatomy and silhouette of a [ANIMAL], transformed into a fully habitable building rather than a sculpture.",
    "The animal's body is reinterpreted as a multi-level architectural complex, with large transparent glass curtain walls, curved steel space-frame structures, exposed structural ribs, visible floor slabs, interior atriums, public galleries, offices and observation decks.",
    "Different parts of the animal's body contain usable interior spaces and are connected by elevated pedestrian bridges, skywalks, ramps and enclosed circulation corridors. The legs or lower body function as structural cores, entrances, elevators and vertical circulation towers.",
    "Highly detailed steel-and-glass construction, realistic architectural joints, structural logic, curtain-wall mullions, occupied interiors visible through the glazing, warm interior lighting, people walking inside and across the bridges.",
    "Monumental scale, surrounded by wetlands, forest and reflective water, cinematic aerial architectural photography, photorealistic, ultra-detailed, realistic construction, contemporary futuristic architecture, organic architecture, high-end architectural visualization.",
  ].join("\n\n"),
  plant: [
    "A monumental biomimetic architectural complex inspired by the geometry and growth pattern of a [PLANT], transformed into a fully habitable multi-level building.",
    "The botanical form is reinterpreted through contemporary architectural structure: the [PLANT PART] become large curved roof canopies, transparent glass curtain walls and layered occupied floor plates. The central stem becomes a structural circulation core containing elevators, staircases and building services.",
    "Visible interior floors, public galleries, offices, restaurants, indoor gardens and observation decks behind the transparent facade. Different architectural volumes are connected by elevated pedestrian bridges, enclosed glass corridors, curved ramps and landscaped walkways.",
    "Large-span steel space-frame structure, branching structural columns, exposed structural ribs, realistic curtain-wall mullions, believable construction joints and functional entrances.",
    "Monumental architectural scale, tiny people and vehicles for scale, surrounded by water, forest and landscaped gardens, aerial three-quarter view, wide establishing shot, entire building visible, photorealistic architectural visualization, ultra-detailed, realistic structural engineering.",
  ].join("\n\n"),
  elephant: [
    "A colossal elephant-inspired architectural megastructure standing in a lush wetland landscape, designed as a fully habitable public building rather than an elephant statue.",
    "The elephant's torso forms a vast multi-story glass atrium covered by a transparent curved glass curtain wall and a silver steel space-frame exoskeleton. The back contains several large interior floors, public exhibition halls, offices, gardens and observation decks, clearly visible through the glass facade.",
    "The four legs are redesigned as massive structural towers containing entrances, elevators, stairs, service cores and vertical circulation. The trunk becomes an enclosed elevated promenade and panoramic gallery, gently curving downward toward a circular entrance pavilion. The ears become huge translucent glass canopies supported by structural ribs.",
    "Multiple elevated pedestrian bridges, skywalks and curved ramps connect the elephant building to surrounding landscape pavilions and neighboring structures. Realistic steel joints, curtain-wall mullions, floor slabs, structural columns, occupied interiors, tiny people walking on the bridges, vehicles near the entrance for scale.",
    "Monumental biomimetic architecture, organic steel-and-glass design, believable structural engineering, futuristic architectural landmark, lush forest, wetland and reflective water, cinematic aerial view, architectural photography, photorealistic, extremely detailed, realistic materials, high-end architectural visualization.",
  ].join("\n\n"),
  beetle: [
    "A gigantic beetle-inspired architectural complex, transformed into a fully habitable cultural center rather than a giant insect sculpture.",
    "The beetle's hard shell becomes two enormous curved glass-and-metal roof structures, partially opened to reveal a multi-level interior atrium. The shell is supported by a sophisticated steel exoskeleton with visible structural ribs, space frames and curtain-wall mullions.",
    "The insect's segmented body contains exhibition halls, offices, restaurants and indoor gardens. Its six legs become structural entrance towers, stair cores and elevated supports. Multiple skybridges and enclosed glass walkways connect the body segments and surrounding landscape pavilions.",
    "Transparent glass curtain walls, realistic floors visible inside, people walking through the atrium, suspended platforms, bridges and observation decks, believable architectural engineering, monumental scale, futuristic biomimetic architecture, surrounded by forest and water, cinematic aerial view, photorealistic architectural visualization.",
  ].join("\n\n"),
  butterfly: [
    "A monumental butterfly-inspired airport terminal and cultural complex, designed as a fully occupiable building rather than a butterfly sculpture.",
    "The butterfly wings are transformed into enormous lightweight glass roofs supported by branching steel space frames. Each wing contains multi-level public halls, galleries and indoor gardens. The central body functions as the main circulation spine with elevators, escalators and a large transparent atrium.",
    "Elevated pedestrian bridges, suspended walkways and enclosed glass corridors connect both wings. Realistic curtain-wall systems, structural ribs, floor slabs, interior lighting and occupied public spaces. Tiny people and vehicles emphasize the enormous architectural scale.",
    "Elegant biomimetic architecture, organic structural engineering, steel and glass, futuristic landmark, aerial architectural photography, photorealistic, highly detailed.",
  ].join("\n\n"),
  lotus: [
    "A monumental lotus-flower-inspired cultural center floating above a landscaped wetland, designed as a fully habitable multi-level architectural complex.",
    "The blooming lotus petals are transformed into a series of enormous curved glass-and-steel roof structures. Each petal contains occupied interior spaces, exhibition galleries, performance halls, restaurants and elevated viewing terraces.",
    "The petals are constructed with transparent glass curtain walls, silver steel space-frame structures and elegant branching structural ribs. Visible floor slabs, interior staircases, suspended platforms and people can be clearly seen behind the transparent facade.",
    "The center of the lotus forms a vast circular atrium with a skylight, vertical gardens, elevators and spiral circulation ramps. The central stem becomes a structural core extending down into the water and containing vertical circulation and building services.",
    "Large circular lotus-leaf-shaped pavilions float around the main building. They are connected by elevated pedestrian bridges, curved glass corridors and landscaped walkways above the water.",
    "Contemporary biomimetic architecture, realistic structural engineering, believable glass curtain-wall construction, monumental scale, tiny people and vehicles for scale, reflective water, lush wetlands and forest, aerial three-quarter view, wide architectural photography, photorealistic, ultra-detailed, high-end architectural visualization.",
  ].join("\n\n"),
  seedpod: [
    "A monumental lotus-seedpod-inspired mixed-use architectural tower, designed as a fully habitable building with realistic structural engineering.",
    "The rounded seedpod form becomes a large multi-level steel-and-glass architectural volume. Its circular openings are transformed into recessed panoramic windows, sky gardens, observation terraces and illuminated interior atriums.",
    "The facade consists of transparent and semi-transparent glass curtain walls, metallic structural rings, deep circular window frames and branching load-bearing columns. Multiple occupied floor slabs, offices, galleries, restaurants and indoor gardens are visible through the facade.",
    "A central structural stem supports the building and contains elevators, stairs and mechanical services. Elevated pedestrian bridges connect the main seedpod tower to smaller lotus-leaf-shaped pavilions floating above a reflective wetland landscape.",
    "Believable architectural construction, realistic structural joints, monumental biomimetic design, tiny people and vehicles for scale, cinematic aerial architectural photography, photorealistic, ultra-detailed.",
  ].join("\n\n"),
  christmasTree: [
    "A monumental conical mixed-use tower inspired by the layered geometry of a Christmas tree, designed as a fully habitable contemporary architectural landmark.",
    "The building consists of multiple stacked and gradually receding circular floor plates, forming an elegant tree-like silhouette. Each level contains offices, hotels, restaurants, public galleries and landscaped sky terraces.",
    "A massive central structural core functions as the trunk, containing elevators, staircases and building services. Branch-like steel structures extend outward from the core to support the cantilevered floors and terraces.",
    "The exterior is enclosed by large transparent glass curtain walls, curved metallic structural frames and integrated vertical greenery. Visible occupied interior floors, warm interior lighting, people, furniture and circulation spaces can be clearly seen through the facade.",
    "A continuous spiral pedestrian promenade wraps around the building like a ribbon, connecting the sky gardens, observation decks and public terraces. Several elevated glass bridges connect the tower to surrounding pavilions.",
    "The top of the tower contains an illuminated geometric observation deck and architectural crown. Sophisticated festive lighting integrated into the facade, elegant and restrained, contemporary architecture rather than decorative installation.",
    "Realistic structural engineering, monumental scale, people and vehicles for scale, urban park landscape, cinematic dusk architectural photography, aerial three-quarter view, photorealistic, ultra-detailed, high-end architectural visualization.",
  ].join("\n\n"),
};

const OPERATION_GUIDES = {
  "A1-1": "./assets/operation-guides/A1-1.jpg",
  "A1-2": "./assets/operation-guides/A1-2.jpg",
  "A2-1": "./assets/operation-guides/A2-1.jpg",
  "A2-2": "./assets/operation-guides/A2-2.jpg",
  A3: "./assets/operation-guides/A3.jpg",
  A4: "./assets/operation-guides/A4.jpg",
  A5: "./assets/operation-guides/A5.jpg",
  "A6-1": "./assets/operation-guides/A6-1.jpg",
  "A6-2": "./assets/operation-guides/A6-2-operation.png",
  A7: "./assets/operation-guides/A7.jpg",
  "A7-1": "./assets/operation-guides/A7-1.jpg",
  "A8-1": "./assets/operation-guides/A8-1.jpg",
  "A8-2": "./assets/operation-guides/A8-2.jpg",
  "A9-1": "./assets/operation-guides/A9-1.jpg",
  "A9-2": "./assets/operation-guides/A9-2.jpg",
  "A9-3": "./assets/operation-guides/A9-2.jpg",
};

function textPromptField(system) {
  const wrapper = document.createElement("div");
  wrapper.className = "field-box";
  const isA9 = system.id === "A9-1";
  const isA2FloorPlan = system.id === "A2-2";
  const isA7Biomimetic = system.id === "A7-2";
  wrapper.innerHTML = `
    <label for="customPrompt">${
      isA9
        ? "影像提示詞"
        : isA2FloorPlan
          ? "風格與圖形狀況提詞"
          : isA7Biomimetic
            ? "仿生建築提示詞"
            : "建築提示詞"
    }</label>
    <textarea id="customPrompt" placeholder="${
      isA9
        ? "描述鏡頭方向、運動方式、光線與動畫氛圍..."
        : isA2FloorPlan
          ? "請選擇下方提詞選項，或直接在此編輯內容。"
          : isA7Biomimetic
            ? "請選擇下方仿生建築範本，或直接輸入想轉化的動物、昆蟲或植物形態。"
            : "例如：低樓層集合住宅、清水混凝土、深窗框、街角基地、柔和日光..."
    }"></textarea>
    ${
      isA9
        ? `
          <div class="prompt-presets" aria-label="推薦提示詞">
            <span>推薦提示詞</span>
            <button type="button" data-prompt-preset="horizontal">1. 水平移動-向右</button>
            <button type="button" data-prompt-preset="horizontal-left">2. 水平移動-向左</button>
            <button type="button" data-prompt-preset="ascend">3. 往建築物上方移動</button>
            <button type="button" data-prompt-preset="fly-around">4. Fly Around (航拍大範圍透視)</button>
            <button type="button" data-prompt-preset="orbit">5. Orbit (建築環繞)</button>
          </div>
        `
        : isA7Biomimetic
          ? `
          <div class="prompt-presets" aria-label="A7-2 仿生建築輔助提詞">
            <span>輔助提詞</span>
            <button type="button" data-biomimetic-preset="reset">重新設置</button>
            <button class="prompt-preset-with-hint" type="button" data-biomimetic-preset="animal">
              <span>1. 仿生建築－通用動物</span>
              <small>自行修改 [ANIMAL]</small>
            </button>
            <button class="prompt-preset-with-hint" type="button" data-biomimetic-preset="plant">
              <span>2. 仿生建築－通用植物</span>
              <small>自行修改 [PLANT]、[PLANT PART]</small>
            </button>
            <button type="button" data-biomimetic-preset="elephant">3. 仿生建築－大象</button>
            <button type="button" data-biomimetic-preset="beetle">4. 仿生建築－甲蟲</button>
            <button type="button" data-biomimetic-preset="butterfly">5. 仿生建築－蝴蝶</button>
            <button type="button" data-biomimetic-preset="lotus">6. 仿生建築－荷花／蓮花</button>
            <button type="button" data-biomimetic-preset="seedpod">7. 仿生建築－蓮蓬</button>
            <button type="button" data-biomimetic-preset="christmasTree">8. 仿生建築－耶誕樹</button>
            <button type="button" disabled>9. 待更新</button>
            <button type="button" disabled>10. 待更新</button>
          </div>
        `
          : isA2FloorPlan
          ? `
          <div class="prompt-presets" aria-label="平面上色提詞預設">
            <span>提詞預設</span>
            <button type="button" data-floor-plan-preset="custom">1.自行提詞</button>
            <button type="button" data-floor-plan-preset="residential">2.住宅單元上色</button>
            <button type="button" data-floor-plan-preset="multifamilyRealMaterial">3.集合住宅-真實材質</button>
            <button type="button" data-floor-plan-preset="officeRealMaterial">4.商辦-真實材質</button>
            <button type="button" data-floor-plan-preset="architecturalWatercolor">5.建築水彩風格</button>
            <button type="button" data-floor-plan-preset="japaneseWatercolor">6.日系建築水彩</button>
            <button type="button" data-floor-plan-preset="nordicWatercolor">7.北歐風水彩</button>
            <button type="button" disabled>8. 待更新</button>
          </div>
        `
          : ""
    }
  `;
  wrapper.querySelectorAll("[data-prompt-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      wrapper.querySelector("#customPrompt").value = A9_PROMPT_PRESETS[button.dataset.promptPreset] || "";
    });
  });
  wrapper.querySelectorAll("[data-floor-plan-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      wrapper.querySelector("#customPrompt").value =
        A2_FLOOR_PLAN_PROMPT_PRESETS[button.dataset.floorPlanPreset] || "";
      wrapper.querySelector("#customPrompt").focus();
    });
  });
  wrapper.querySelectorAll("[data-biomimetic-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      const preset = button.dataset.biomimeticPreset;
      wrapper.querySelector("#customPrompt").value = preset === "reset" ? "" : A7_2_PROMPT_PRESETS[preset] || "";
      wrapper.querySelector("#customPrompt").focus();
    });
  });
  return wrapper;
}

function transitionPromptFields(system) {
  const wrapper = document.createElement("div");
  wrapper.className = "field-box transition-prompt-box";
  const fields = system.id === "A9-3" ? A9_3_TRANSITION_PROMPT_FIELDS : [];
  wrapper.innerHTML = `
    <label>A9-3 圖面之間引導提示詞</label>
    <div class="prompt-presets" aria-label="A9-3 推薦提示詞">
      <span>推薦提示詞</span>
      <button type="button" data-transition-preset="reset">1. 重新設置</button>
      <button type="button" data-transition-preset="construction">2. 施工成長</button>
      <button type="button" data-transition-preset="massing">3. 量體變形</button>
      <button type="button" data-transition-preset="facade">4. 立面完成</button>
      <button type="button" data-transition-preset="siteLocation">5. 基地定位導覽</button>
    </div>
    <div class="transition-prompt-grid">
      ${fields
        .map(
          (field) => `
            <label class="transition-prompt-field">
              <span>${escapeHtml(field.label)}</span>
              <textarea data-transition-prompt="${field.key}" placeholder="描述這兩張圖之間要如何連續變化">${escapeHtml(transitionPromptValues.get(`${system.id}-${field.key}`) ?? field.value)}</textarea>
            </label>
          `,
        )
        .join("")}
    </div>
  `;
  wrapper.querySelectorAll("[data-transition-prompt]").forEach((textarea) => {
    textarea.addEventListener("input", () => {
      a93PresetLoadVersion += 1;
      transitionPromptValues.set(`${system.id}-${textarea.dataset.transitionPrompt}`, textarea.value);
    });
  });
  wrapper.querySelectorAll("[data-transition-preset]").forEach((button) => {
    button.addEventListener("click", async () => {
      const presetKey = button.dataset.transitionPreset;
      const values = A9_3_TRANSITION_PROMPT_PRESETS[presetKey] || A9_3_EMPTY_PROMPTS;
      const imageSources = A9_3_TRANSITION_IMAGE_PRESETS[presetKey];
      if (!imageSources) {
        a93PresetLoadVersion += 1;
        system.inputs.forEach((input) => {
          const key = `${system.id}-${input.key}`;
          previews.delete(key);
          uploadedFiles.delete(key);
        });
        wrapper.querySelectorAll("[data-transition-prompt]").forEach((textarea, index) => {
          textarea.value = values[index] || "";
          transitionPromptValues.set(`${system.id}-${textarea.dataset.transitionPrompt}`, textarea.value);
        });
        renderApp();
        return;
      }

      const presetButtons = [...wrapper.querySelectorAll("[data-transition-preset]")];
      const generateButton = document.querySelector(".generate-button");
      const editableControls = [...inputStack.querySelectorAll('input[type="file"], textarea')];
      const originalLabel = button.textContent;
      const loadVersion = ++a93PresetLoadVersion;
      presetButtons.forEach((presetButton) => {
        presetButton.disabled = true;
      });
      if (generateButton) generateButton.disabled = true;
      editableControls.forEach((control) => {
        control.disabled = true;
      });
      button.textContent = `${originalLabel}（素材載入中…）`;

      try {
        const files = await loadTransitionPresetFiles(system, imageSources);
        if (loadVersion !== a93PresetLoadVersion || activeId !== system.id) return;

        values.forEach((value, index) => {
          transitionPromptValues.set(`${system.id}-prompt_${index + 1}`, value || "");
        });
        system.inputs.forEach((input, index) => {
          const key = `${system.id}-${input.key}`;
          previews.set(key, imageSources[index]);
          uploadedFiles.set(key, files[index]);
        });
        renderApp();
      } catch (error) {
        console.error("A9-3 preset images could not be loaded", error);
        button.title = error.message || "素材載入失敗，請重試。";
        button.textContent = `${originalLabel}（載入失敗）`;
        window.setTimeout(() => {
          button.textContent = originalLabel;
        }, 2400);
      } finally {
        presetButtons.forEach((presetButton) => {
          presetButton.disabled = false;
        });
        if (generateButton) generateButton.disabled = false;
        editableControls.forEach((control) => {
          control.disabled = false;
        });
        if (button.isConnected && button.textContent.includes("素材載入中")) {
          button.textContent = originalLabel;
        }
      }
    });
  });
  return wrapper;
}

async function loadTransitionPresetFiles(system, imageSources) {
  if (imageSources.length !== system.inputs.length) {
    throw new Error("預設素材數量與 A9-3 圖片欄位不一致。");
  }

  return Promise.all(
    imageSources.map(async (src, index) => {
      const response = await fetch(src);
      if (!response.ok) {
        throw new Error(`無法載入預設素材 ${index + 1}。`);
      }
      const blob = await response.blob();
      const filename = decodeURIComponent(src.split("/").pop()?.split("?")[0] || `image_${index + 1}`);
      const extension = filename.split(".").pop()?.toLowerCase();
      const fallbackType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
      return new File([blob], filename, { type: blob.type || fallbackType });
    }),
  );
}

// Every A9 workflow center-crops its images to the chosen canvas on the GPU worker, so all offer portrait canvases.
function videoRatioOption([w, h], checked) {
  const longest = Math.max(w, h);
  const iconWidth = Math.round((22 * w) / longest);
  const iconHeight = Math.round((22 * h) / longest);
  return `
      <label class="video-ratio-option">
        <input type="radio" name="videoAspectRatio" value="${w}:${h}"${checked ? " checked" : ""} />
        <span>${w}:${h}</span>
        <i class="video-ratio-icon" style="width:${iconWidth}px;height:${iconHeight}px" aria-hidden="true"></i>
      </label>`;
}

function videoOutputFields(system) {
  const isA91 = system.id === "A9-1";
  const ratios = [[1, 1], [4, 3], [16, 9], [3, 4], [9, 16]];
  const wrapper = document.createElement("div");
  wrapper.className = "field-box";
  wrapper.innerHTML = `
    <label id="videoAspectRatioLabel">影片尺寸</label>
    <div class="video-ratio-group" id="videoAspectRatio" role="radiogroup" aria-labelledby="videoAspectRatioLabel">
      ${ratios.map((ratio, index) => videoRatioOption(ratio, index === 0)).join("")}
    </div>
    <label for="videoMegapixels">影片品質</label>
    <select id="videoMegapixels">
      ${isA91 ? `
      <option value="0.3">低品質</option>
      <option value="0.5">中品質</option>
      <option value="unavailable" disabled>高品質（暫不開放）</option>
      ` : `
      <option value="0.3">低品質</option>
      <option value="0.7">中品質</option>
      `}
    </select>
    ${isA91 ? `
    <label for="videoDuration">影片時間</label>
    <select id="videoDuration">
      <option value="10">10秒</option>
      <option value="15" disabled>15秒（暫不開放）</option>
    </select>
    ` : ""}
    <small>預設為 1:1／低品質。中品質需要較多運算時間。圖片比例與影片尺寸不同時，會置中裁切成滿版。</small>
  `;
  return wrapper;
}

function countField() {
  const wrapper = document.createElement("div");
  wrapper.className = "field-box";
  wrapper.innerHTML = `
    <label for="outputCount">輸出張數</label>
    <select id="outputCount">
      <option>1 View - Quick Test</option>
      <option>6 Views - Design Exploration</option>
    </select>
  `;
  return wrapper;
}

function renderHowToUse(system) {
  if (!howToUseButton || !howToUsePopover || !howToUseImage || !howToUseTitle) return;

  const guideSrc = OPERATION_GUIDES[system.id];
  const isA10 = system.id === "A10";
  const isPlus = isA2Plus(system);
  const isA63 = system.id === "A6-3";
  const hasGuide = Boolean(guideSrc || isA10 || isPlus || isA63);
  const isVisible = Boolean(hasGuide && isHowToUseOpen);
  howToUseButton.hidden = !hasGuide;
  howToUseButton.setAttribute("aria-expanded", String(isVisible));
  howToUseButton.setAttribute("aria-pressed", String(isVisible));
  howToUsePopover.hidden = !isVisible;
  const toolHeader = document.querySelector(".tool-header");
  if (toolHeader) {
    howToUsePopover.style.setProperty("--how-to-popover-top", `${toolHeader.offsetTop + toolHeader.offsetHeight + 8}px`);
  }

  let textGuide = document.getElementById("a10HowToUse");
  if (!textGuide && isA10) {
    textGuide = document.createElement("div");
    textGuide.id = "a10HowToUse";
    textGuide.className = "a10-how-to-use";
    textGuide.innerHTML = `<p><strong>A10-Bata｜歷史任務</strong></p>
      <ol>
        <li>此版本已停止接受新任務。請從會員中心的近期任務開啟既有紀錄。</li>
        <li>已完成的任務仍可下載 SKP 與建模摘要；下載會驗證原任務擁有者的會員身分。</li>
        <li>新的 DXF 建模任務請使用 A10-v1。A10 獨立額度與會員用量紀錄保留不變。</li>
      </ol>`;
    howToUsePopover.append(textGuide);
  }
  if (textGuide) textGuide.hidden = !isA10;
  let plusGuide = document.getElementById("a2PlusHowToUse");
  if (!plusGuide && isPlus) {
    plusGuide = document.createElement("div"); plusGuide.id = "a2PlusHowToUse";
    plusGuide.className = "a10-how-to-use";
    plusGuide.innerHTML = '<p><strong>A2 + 操作說明</strong></p><ol><li>上傳圖片。</li><li>透視圖選光線；平面圖選更新版風格。所選提詞可直接修改。</li><li>檢查並修改 A 共用規則；透視圖另可修改 B 材質、C 攝影語言。平面圖的材質與光線已包含在風格提詞內。</li><li>選擇 1 張或 6 張（預設 1 張），按「AI生成圖說」。</li><li>完成後會顯示原圖與最終成果。點選成果縮圖換圖；A2-2 + 可切換「AI 原始上色」與「線稿疊回版」。按「切換疊圖比對」，拖曳分隔線查看同一位置的修改前後。</li><li>「下載最終成果 PNG」下載目前選擇的成果；「下載全部成果 ZIP」保留全部成果及版本。歷史成果可從會員中心重新開啟。</li></ol>';
    howToUsePopover.append(plusGuide);
  }
  if (plusGuide) plusGuide.hidden = !isPlus;
  let a63Guide = document.getElementById("a63HowToUse");
  if (!a63Guide && isA63) {
    a63Guide = document.createElement("div"); a63Guide.id = "a63HowToUse";
    a63Guide.className = "a10-how-to-use";
    a63Guide.innerHTML = '<p><strong>A6-3 自由選擇視角｜操作說明</strong></p><ol><li>上傳一張建築透視圖（完成的渲染圖效果最好）。圖片會貼在 3D 預覽方塊的正面。</li><li>在 3D 預覽中拖曳：<b>藍點</b>沿圓環調整水平角度、<b>紫點</b>沿弧線調整垂直角度、<b>黃色相機</b>前後拖曳調整遠近；拖曳空白處可旋轉預覽，雙擊恢復。</li><li>也可以拉滑桿、直接輸入數值，或按快速按鈕（正面、右前、俯視、近景⋯）。</li><li>AI 會把角度歸成 8 個方位 × 4 種高度 × 3 種遠近；亮起的按鈕與「AI 鏡頭」就是實際送出的鏡頭。只在同一格內微調，成果不會改變。</li><li>按「依選定視角產生建築圖」，每次扣 1 點 A1–A8 會員額度；同一張圖、同一個鏡頭重複送出會直接顯示先前成果，不再扣點。</li><li>完成後可下載成果 PNG，歷史成果可從會員中心重新開啟（會還原當時的角度）。</li></ol>';
    howToUsePopover.append(a63Guide);
  }
  if (a63Guide) a63Guide.hidden = !isA63;
  howToUseImage.hidden = isA10 || isPlus || isA63 || !guideSrc;
  if (!hasGuide) return;

  const guideTitle = `${system.displayId || system.id} How To Use / 如何使用`;
  howToUseTitle.textContent = guideTitle;
  if (guideSrc) howToUseImage.src = guideSrc;
  howToUseImage.alt = guideTitle;
}

function toggleHowToUse() {
  isHowToUseOpen = !isHowToUseOpen;
  renderHowToUse(getActiveSystem());
}

function a2PlusContext(system) {
  return {
    base: getApiBase, token: getAuthToken, owner: getAuthEmail, main: mainPreview, thumbs: thumbGrid,
    comparison: $("#a2PlusResults"), clear: () => renderResult(system),
    downloadAll: (button, isCurrent) => downloadImageZip(system, button, isCurrent),
    login: () => { authMessage.textContent = "請先登入會員後使用。"; authDialog.showModal(); },
    error: message => showResultMessage(system, message),
    progress: job => renderJobProgress(system, job), refresh: loadMemberCenter,
    results: job => { activeResultJobId = job.job_id; return a2Plus.showResults(system.id, job, a2PlusContext(system)); },
    select: (url, index, images) => {
      activeResultUrl = url; activeResultType = "image"; activeResultIndex = index;
      activeResultUrls = images; activeResultOriginalUrls = images;
      prepareResultBlob(url, index); updateDownloadButtonForResults(system);
      toolResultReady = true; renderToolGuide();
    },
  };
}

// A6-3 自由選擇視角: one picker instance survives re-renders (its host node is moved, the WebGL canvas kept).
let a63Camera = { horizontal: 45, vertical: 0, zoom: 5 };
let a63Picker = null;
let a63PickerPromise = null;
const a63PickerHost = document.createElement("div");
a63PickerHost.className = "a63-picker-host";

function a63CameraField() {
  if (!a63PickerPromise) {
    a63PickerHost.textContent = "正在載入視角工具…";
    a63PickerPromise = import("./a6-3/camera-picker.js?v=20261114-a63")
      .then((module) => {
        a63Picker = module.mountCameraPicker(a63PickerHost, {
          value: a63Camera,
          onChange: (value) => { a63Camera = value; a63Picker?.setNote(""); },
        });
        return a63Picker;
      })
      .catch(() => {
        a63PickerHost.innerHTML = '<p class="generation-notice">視角工具載入失敗，請重新整理頁面後再試。</p>';
        a63PickerPromise = null;
        return null;
      });
  }
  a63PickerPromise.then((picker) => picker?.setImage(previews.get("A6-3-building") || ""));
  return a63PickerHost;
}

async function submitA63(system) {
  const file = uploadedFiles.get("A6-3-building");
  if (!file) throw new Error("請先上傳：建築透視圖（原始視角）");
  const apiBase = getApiBase();
  const config = await fetch(`${apiBase}/api/a6-3/config`).then((response) => (response.ok ? response.json() : null)).catch(() => null);
  if (!config) throw new Error("A6-3 服務暫時無法回應，請稍後再試。");
  if (!config.enabled) throw new Error("A6-3 自由選擇視角尚未開放，請稍後再試。");
  if (config.max_upload_bytes && file.size > config.max_upload_bytes) throw new Error("圖片超過 25 MB，請縮小後再上傳。");

  const camera = a63Picker?.getValue() || a63Camera;
  const formData = new FormData();
  formData.append("image", file);
  formData.append("horizontal_angle", String(camera.horizontal));
  formData.append("vertical_angle", String(camera.vertical));
  formData.append("zoom", String(camera.zoom));
  const response = await fetch(`${apiBase}/api/a6-3/jobs`, { method: "POST", headers: getAuthHeaders(), body: formData });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "任務送出失敗");

  a63Picker?.setNote(data.reused
    ? "此圖片在這個視角已經產生過，直接顯示先前成果，未再扣點數。"
    : !config.workers_online ? "目前 A6-3 主機忙碌或離線，任務已排隊，主機上線後會自動處理。" : "");
  renderJobProgress(system, { stage: "analyzing", stage_label: "分析使用者提供資訊", progress_percent: 8 });
  a63Picker?.setDisabled(true);
  try {
    await pollJob(data.job_id, system);
  } finally {
    a63Picker?.setDisabled(false);
  }
  await loadMemberCenter();
}

function renderInputs(system) {
  if (isA2Plus(system)) {
    a2Plus.renderInputs(system.id, inputStack, uploadField(system.inputs[0]),
      button => a2Plus.submit(system.id, uploadedFiles.get(`${system.id}-image`), a2PlusContext(system), button));
    return;
  }
  if(system.id === "A10") {
    inputStack.classList.remove("multi-image-inputs");
    inputStack.innerHTML = '<p class="generation-notice">A10-Bata 已停止接受新任務。此頁僅供查看與下載既有成果。</p><button type="button" class="text-button" data-open-a10-v1>前往 A10-v1</button>';
    inputStack.querySelector("[data-open-a10-v1]").addEventListener("click",()=>activateSystem("A10_V1","A10"));
    return;
  }
  if(system.id === "A10_V1") {a10V1Inputs();return;}
  inputStack.innerHTML = "";
  inputStack.classList.toggle("multi-image-inputs", system.inputs.length >= 4);
  system.inputs.forEach((input) => inputStack.append(uploadField(input)));
  if (["A9-1", "A9-2", "A9-3"].includes(system.id)) inputStack.append(videoOutputFields(system));
  if (system.prompt) inputStack.append(textPromptField(system));
  if (system.transitionPrompts) inputStack.append(transitionPromptFields(system));
  if (system.count) inputStack.append(countField());
  if (system.cameraPicker) inputStack.append(a63CameraField());

  const generateButton = document.createElement("button");
  generateButton.className = "generate-button";
  generateButton.type = "button";
  generateButton.textContent =
    system.result === "prompt"
      ? "產生提示詞"
      : system.result === "video"
        ? "AI製作影片"
        : MULTI_IMAGE_ZIP_SYSTEM_IDS.has(system.id)
          ? "生成 8 個建築視角"
        : system.cameraPicker
          ? "依選定視角產生建築圖"
        : "產生建築圖";
  generateButton.addEventListener("click", submitOrSimulateGenerate);
  inputStack.append(generateButton);

  const usageNotice = document.createElement("p");
  usageNotice.className = "generation-notice";
  usageNotice.innerHTML =
    'AI 成果僅供提案、設計討論與概念視覺化，可能有錯誤或變形，送出前請確認素材權利，使用與公開發布前請自行檢查。<a href="#usage-notice">查看完整使用須知</a>';
  inputStack.append(usageNotice);
}

function renderResult(system) {
  activeResultUrl = "";
  activeResultType = "";
  activeResultBlob = null;
  activeResultBlobPromise = null;
  activeResultUrls = [];
  activeResultOriginalUrls = [];
  activeResultJobId = "";
  activeResultIndex = 0;
  toolResultReady = false;
  const downloadButton = $("#downloadResult");
  if (downloadButton) {
    downloadButton.textContent = getDownloadButtonLabel(system);
    downloadButton.title = isZipDownloadMode(system)
      ? "下載 8 張成果 ZIP"
      : "下載成果";
  }
  const isPrompt = system.result === "prompt";
  resultTitle.textContent = isPrompt
    ? "提示詞結果"
    : system.result === "video"
      ? "AI演算影像結果"
      : "建築圖結果";
  promptOutput.classList.toggle("hidden", !isPrompt);
  renderOutput.classList.toggle("hidden", isPrompt);
  $("#copyResult").hidden = ["A10","A10_V1"].includes(system.id);

  if (["A10","A10_V1"].includes(system.id)) {
    resultTitle.textContent = "SketchUp 模型";
    mainPreview.innerHTML = system.id === "A10"
      ? '<div class="a10-model-card"><strong>A10 歷史成果</strong><p>請從會員任務紀錄開啟既有成果，再下載 SKP 或建模摘要。</p></div>'
      : '<div class="a10-model-card"><strong>DXF → SketchUp</strong><p>上傳圖面 → 排隊分析 → 建立模型 → 下載 SKP</p><small>成果為可編輯模型，不是渲染圖片。模型完成後會出現在會員任務紀錄。</small></div>';
    thumbGrid.innerHTML = "";
    return;
  }

  if (isPrompt) return;

  const uploadedImages = system.inputs
    .map((input) => previews.get(`${system.id}-${input.key}`))
    .filter(Boolean);

  const firstImage = uploadedImages[0];
  mainPreview.innerHTML = firstImage
    ? `<img src="${firstImage}" alt="主要預覽圖" />`
    : "<span>上傳圖片後可先確認預覽，送出後會顯示生成成果。</span>";

  thumbGrid.innerHTML = "";
  if (!system.count) return;

  for (let index = 0; index < 6; index += 1) {
    const button = document.createElement("button");
    button.type = "button";
    const image = uploadedImages[index % uploadedImages.length];
    button.innerHTML = image ? `<img src="${image}" alt="Preview ${index + 1}" />` : `Preview ${index + 1}`;
    button.addEventListener("click", () => {
      if (image) mainPreview.innerHTML = `<img src="${image}" alt="主要預覽圖" />`;
    });
    thumbGrid.append(button);
  }
}

function getApiBase() {
  return (window.ARCHITECT_AI_API_BASE || "").replace(/\/$/, "");
}

function publicSystemFileId(system = getActiveSystem()) {
  return (system.id || activeId || "AIA").toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "AIA";
}

function getResultFileLabel(system = getActiveSystem(), type = activeResultType) {
  if (type === "video") return "video";
  return publicSystemFileId(system).startsWith("A6") ? "view" : "result";
}

function getResultFilename(system, index, extension, type = activeResultType) {
  const safeExtension = String(extension || (type === "video" ? "mp4" : "png")).replace(/^\./, "");
  return `${publicSystemFileId(system)}-${getResultFileLabel(system, type)}-${String(index + 1).padStart(2, "0")}.${safeExtension}`;
}

function getJobOutputUrl(system, jobId, index, originalUrl, type = "image") {
  const apiBase = getApiBase();
  if (!apiBase || !jobId) return originalUrl;

  const group = type === "video" ? "videos" : "images";
  const extension = getResultExtension(originalUrl, type);
  const filename = getResultFilename(system, index, extension, type);
  return `${apiBase}/api/jobs/${encodeURIComponent(jobId)}/outputs/${group}/${index + 1}/${encodeURIComponent(filename)}`;
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isZipDownloadMode(system = getActiveSystem()) {
  return system.result === "image" && (MULTI_IMAGE_ZIP_SYSTEM_IDS.has(system.id) || activeResultUrls.length > 1);
}

function updateDownloadButtonForResults(system = getActiveSystem()) {
  const downloadButton = $("#downloadResult");
  if (!downloadButton) return;

  downloadButton.textContent = getDownloadButtonLabel(system);
  downloadButton.title = isZipDownloadMode(system)
    ? `下載 ${activeResultUrls.length || 8} 張成果 ZIP`
    : "下載成果";
}

function isRecoverableFetchError(error) {
  const message = String(error?.message || "");
  return (
    error?.code === "JOB_STATUS_FETCH" ||
    error?.name === "TypeError" ||
    error?.name === "SyntaxError" ||
    /Failed to fetch|NetworkError|Load failed/i.test(message)
  );
}

function createJobStatusFetchError(message = "無法取得任務狀態") {
  const error = new Error(message);
  error.code = "JOB_STATUS_FETCH";
  return error;
}

function createJobDisconnectedError() {
  const error = new Error(JOB_DISCONNECTED_MESSAGE);
  error.code = "JOB_STATUS_DISCONNECTED";
  return error;
}

function isJobDisconnectedError(error) {
  return error?.code === "JOB_STATUS_DISCONNECTED";
}

function getJobErrorMessage(error) {
  if (isJobDisconnectedError(error) || isRecoverableFetchError(error)) {
    return JOB_DISCONNECTED_MESSAGE;
  }
  const rawMessage = String(error?.message || "");
  const safeMessage = isInternalJobError(rawMessage)
    ? INPUT_JOB_ERROR_PATTERN.test(rawMessage)
      ? PUBLIC_INPUT_JOB_ERROR_MESSAGE
      : PUBLIC_SYSTEM_JOB_ERROR_MESSAGE
    : rawMessage;
  if (safeMessage.startsWith("任務未完成") || safeMessage === PUBLIC_SYSTEM_JOB_ERROR_MESSAGE) return safeMessage;
  return `任務未完成：${safeMessage || "任務失敗"}`;
}

function showResultMessage(system, message) {
  if (system.result === "prompt") {
    promptOutput.textContent = message;
  } else {
    mainPreview.textContent = message;
    thumbGrid.innerHTML = "";
  }
  renderToolGuide();
}

function fieldNameForInput(input) {
  if (input.key === "building") return "image";
  if (input.key === "style") return "style_image";
  if (input.key === "site") return "site_image";
  return input.key;
}

function createResultImage(src, alt, fallbackSrc = "") {
  const image = document.createElement("img");
  image.src = src;
  image.alt = alt;
  if (fallbackSrc && fallbackSrc !== src) {
    image.addEventListener("error", () => {
      image.src = fallbackSrc;
    }, { once: true });
  }
  return image;
}

function renderMainResultImage(src, fallbackSrc = "") {
  mainPreview.innerHTML = "";
  mainPreview.append(createResultImage(src, "AI render result", fallbackSrc));
}

function getOriginalPreview(system) {
  return system.inputs
    .map((input) => previews.get(`${system.id}-${input.key}`))
    .find(Boolean);
}

function setComparisonResult(originalUrl, resultUrl, fallbackResultUrl = resultUrl) {
  activeResultUrl = resultUrl;
  activeResultType = "image";
  activeResultUrls = [resultUrl];
  activeResultOriginalUrls = [fallbackResultUrl];
  activeResultIndex = 0;
  updateDownloadButtonForResults();
  prepareResultBlob(resultUrl);
  mainPreview.innerHTML = `
    <div class="image-compare">
      <img src="${originalUrl}" alt="處理前圖片" />
      <div class="image-compare-after">
        <img src="${resultUrl}" alt="處理後圖片" />
      </div>
      <div class="image-compare-line" aria-hidden="true"></div>
      <span class="image-compare-label before">處理前</span>
      <span class="image-compare-label after">處理後</span>
      <input type="range" min="0" max="100" value="50" aria-label="拖曳比較處理前後圖片" />
    </div>
  `;
  const comparison = mainPreview.querySelector(".image-compare");
  const afterImage = comparison.querySelector(".image-compare-after img");
  if (fallbackResultUrl && fallbackResultUrl !== resultUrl) {
    afterImage.addEventListener("error", () => {
      afterImage.src = fallbackResultUrl;
    }, { once: true });
  }
  comparison.querySelector("input").addEventListener("input", (event) => {
    comparison.style.setProperty("--compare-position", `${event.target.value}%`);
  });
  thumbGrid.innerHTML = "";
}

function setImageResults(imageUrls, system = getActiveSystem(), jobId = activeResultJobId) {
  if (!imageUrls.length) {
    activeResultUrl = "";
    activeResultType = "";
    activeResultBlob = null;
    activeResultBlobPromise = null;
    activeResultUrls = [];
    activeResultOriginalUrls = [];
    activeResultIndex = 0;
    updateDownloadButtonForResults();
    mainPreview.innerHTML = "<span>任務完成，但沒有收到可顯示的成果圖。</span>";
    return;
  }

  activeResultOriginalUrls = [...imageUrls];
  activeResultUrls = imageUrls.map((imageUrl, index) => getJobOutputUrl(system, jobId, index, imageUrl, "image"));
  activeResultUrl = activeResultUrls[0];
  activeResultType = "image";
  activeResultIndex = 0;
  updateDownloadButtonForResults();
  prepareResultBlob(activeResultUrl, 0);
  renderMainResultImage(activeResultUrl, activeResultOriginalUrls[0]);
  thumbGrid.innerHTML = "";
  activeResultUrls.forEach((imageUrl, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(createResultImage(imageUrl, `Result ${index + 1}`, activeResultOriginalUrls[index]));
    button.addEventListener("click", () => {
      activeResultUrl = imageUrl;
      activeResultType = "image";
      activeResultIndex = index;
      prepareResultBlob(imageUrl, index);
      renderMainResultImage(imageUrl, activeResultOriginalUrls[index]);
    });
    thumbGrid.append(button);
  });
}

function setVideoResults(videoUrls, system = getActiveSystem(), jobId = activeResultJobId) {
  if (!videoUrls.length) {
    activeResultUrl = "";
    activeResultType = "";
    activeResultBlob = null;
    activeResultBlobPromise = null;
    activeResultUrls = [];
    activeResultOriginalUrls = [];
    activeResultIndex = 0;
    updateDownloadButtonForResults();
    mainPreview.innerHTML = "<span>任務完成，但沒有收到可播放的影片。</span>";
    thumbGrid.innerHTML = "";
    return;
  }

  activeResultOriginalUrls = [...videoUrls];
  activeResultUrls = videoUrls.map((videoUrl, index) => getJobOutputUrl(system, jobId, index, videoUrl, "video"));
  activeResultUrl = activeResultUrls[0];
  activeResultType = "video";
  activeResultIndex = 0;
  updateDownloadButtonForResults();
  prepareResultBlob(activeResultUrl, 0);
  mainPreview.innerHTML = `
    <video controls playsinline preload="metadata">
      <source src="${activeResultUrl}" />
      您的瀏覽器無法播放此影片。
    </video>
  `;
  thumbGrid.innerHTML = "";
}

// Step guide (same light as A10-Site): the one control to press next glows —
// upload, prompt, generate, then download/copy once a result is shown.
let toolResultReady = false;

function nextToolControl(system) {
  if (toolResultReady) return system.result === "prompt" ? $("#copyResult") : $("#downloadResult");
  if (mainPreview.querySelector(".job-progress, [data-a10-stop]") || promptOutput.querySelector(".job-progress")) return null;
  if (system.id === "A10_V1") return inputStack.querySelector(a10V1File ? ".a10-v1-buttons" : ".drop-zone");
  const missing = system.inputs.findIndex((input) => !input.optional && !uploadedFiles.get(`${system.id}-${input.key}`));
  if (missing >= 0) return inputStack.querySelectorAll(".upload-box")[missing];
  const prompt = $("#customPrompt");
  if (system.prompt && prompt && !prompt.value.trim()) return prompt.closest(".field-box");
  return inputStack.querySelector(".generate-button");
}

function renderToolGuide() {
  document.querySelectorAll(".tool-panel .is-next").forEach((element) => element.classList.remove("is-next"));
  const system = getActiveSystem();
  // A2-3 and A10-Site run their own editors with their own guide.
  if (system.status !== "Live System" || EMBEDDED_TOOL_IDS.includes(system.id)) return;
  const next = nextToolControl(system);
  if (next && !next.disabled && next.offsetParent !== null) next.classList.add("is-next");
}

function setJobResults(system, job) {
  activeResultJobId = job.job_id || "";
  if (isA2Plus(system)) return a2Plus.showResults(system.id, job, a2PlusContext(system));
  if (["A10","A10_V1"].includes(system.id)) return setA10Result(job);
  if (system.result === "video") {
    setVideoResults(job.output_videos || (job.output_video ? [job.output_video] : []), system, activeResultJobId);
    return;
  }
  const imageUrls = job.output_images || (job.output_image ? [job.output_image] : []);
  const originalUrl = getOriginalPreview(system);
  if (["A8-1", "A8-2"].includes(system.id) && originalUrl && imageUrls[0]) {
    setComparisonResult(originalUrl, getJobOutputUrl(system, activeResultJobId, 0, imageUrls[0], "image"), imageUrls[0]);
    return;
  }
  setImageResults(imageUrls, system, activeResultJobId);
}

function openJobResult(index) {
  const job = memberJobs[index];
  if (!job) return;
  resetA10View();
  const system = systems.find((item) => item.id === job.system_id) || getActiveSystem();
  if (activeId === "A9-3" && system.id !== activeId) a93PresetLoadVersion += 1;
  activeId = system.id;
  if (system.id === "A6-3" && job.camera) {
    a63Camera = { horizontal: job.camera.horizontal_angle, vertical: job.camera.vertical_angle, zoom: job.camera.zoom };
    a63Picker?.setValue(a63Camera);
  }
  renderApp();

  if (system.id === "A2-3") {
    a23EditorPromise?.then(editor => editor?.openJob(job.job_id));
    document.querySelector("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
    authDialog.close();
    return;
  }

  if (["A10","A10_V1"].includes(system.id) && job.status !== "completed") {
    void watchA10(job.job_id,system.id);
  } else if (system.result === "prompt") {
    promptOutput.textContent = job.output_text || "此任務沒有提示詞內容。";
    toolResultReady = true;
  } else {
    setJobResults(system, job);
    toolResultReady = true;
  }
  renderToolGuide();

  document.querySelector("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  authDialog.close();
}

function renderJobProgress(system, job = {}) {
  const percent = Math.max(1, Math.min(Number(job.progress_percent || 8), 99));
  const activeStage = job.stage || "analyzing";
  const stageOrder = ["analyzing", "encoding", "generating", "uploading"];
  const activeIndex = Math.max(0, stageOrder.indexOf(activeStage));
  const stages = [
    ["analyzing", "分析使用者提供資訊"],
    ["encoding", "影像編碼中"],
    ["generating", "影像生成中"],
    ["uploading", "成果整理與上傳中"],
  ];
  const markup = `
    <div class="job-progress">
      <div class="job-progress-header">
        <strong>${escapeHtml(job.stage_label || "分析使用者提供資訊")}</strong>
        <span>預估 ${percent}%</span>
      </div>
      <div class="job-progress-track" aria-label="預估作業進度">
        <span style="width: ${percent}%"></span>
      </div>
      <ol class="job-progress-stages">
        ${stages
          .map(
            ([key, label], index) => `
              <li class="${index < activeIndex ? "done" : index === activeIndex ? "active" : ""}">
                <span>${index + 1}</span>${label}
              </li>
            `,
          )
          .join("")}
      </ol>
      <small>通常約 2-6 分鐘，繁忙或複雜任務可能更久。百分比為預估，完成後會自動顯示成果。</small>
    </div>
  `;
  if (system.result === "prompt") {
    promptOutput.innerHTML = markup;
  } else {
    mainPreview.innerHTML = markup;
    thumbGrid.innerHTML = "";
  }
  toolResultReady = false;
  renderToolGuide();
}

async function pollJob(jobId, system) {
  const apiBase = getApiBase();
  let consecutiveFetchFailures = 0;
  let lastJob = {
    stage: "analyzing",
    stage_label: "分析使用者提供資訊",
    progress_percent: 8,
  };

  for (let attempt = 0; attempt < JOB_POLL_LIMIT; attempt += 1) {
    try {
      const response = await fetch(`${apiBase}/api/jobs/${jobId}`);
      if (!response.ok) throw createJobStatusFetchError();
      const job = await response.json();
      consecutiveFetchFailures = 0;
      lastJob = job;

      if (job.status === "completed") {
        if (system.result === "prompt") {
          promptOutput.textContent = job.output_text || "任務完成，但沒有收到提示詞。";
        } else {
          setJobResults(system, job);
        }
        toolResultReady = true;
        renderToolGuide();
        return;
      }

      if (job.status === "failed") {
        throw new Error(getPublicJobError(job) || "任務失敗");
      }

      renderJobProgress(system, job);
      await wait(JOB_POLL_INTERVAL_MS);
    } catch (error) {
      if (!isRecoverableFetchError(error)) throw error;
      consecutiveFetchFailures += 1;

      if (consecutiveFetchFailures >= JOB_STATUS_FETCH_FAILURE_LIMIT) {
        throw createJobDisconnectedError();
      }

      renderJobProgress(system, {
        ...lastJob,
        stage_label:
          consecutiveFetchFailures === 1
            ? TRANSIENT_FETCH_MESSAGE
            : `${TRANSIENT_FETCH_MESSAGE}（第 ${consecutiveFetchFailures} 次重試）`,
        progress_percent: Math.max(8, Number(lastJob.progress_percent || 8)),
      });
      await wait(JOB_POLL_INTERVAL_MS * Math.min(consecutiveFetchFailures + 1, 4));
    }
  }

  throw new Error("等待時間過長，請稍後再至任務紀錄查看結果");
}

function validateInputs(system) {
  const missing = system.inputs.filter((input) => !input.optional && !uploadedFiles.get(`${system.id}-${input.key}`));
  if (missing.length) {
    return `請先上傳：${missing.map((input) => input.label).join("、")}`;
  }
  return "";
}

async function submitRealJob(system) {
  if (system.id === "A10") return submitA10();
  if (requiresMember(system) && !getAuthToken()) {
    authMessage.textContent = "請先登入會員後再使用 A2-1～A9。A1-1／A1-2 可免登入試用。";
    authDialog.showModal();
    throw new Error("請先登入會員後再使用 A2-1～A9。A1-1／A1-2 可免登入試用。");
  }

  const validationError = validateInputs(system);
  if (validationError) throw new Error(validationError);
  if (system.id === "A6-3") return submitA63(system);

  const formData = new FormData();
  formData.append("system_id", system.id);
  formData.append("prompt", $("#customPrompt")?.value || "");
  formData.append("count", ($("#outputCount")?.value || "1").trim().startsWith("6") ? "6" : "1");
  formData.append("client_id", getClientId());
  if (["A9-1", "A9-2", "A9-3"].includes(system.id)) {
    formData.append("video_aspect_ratio", $('input[name="videoAspectRatio"]:checked')?.value || "1:1");
    formData.append("video_megapixels", $("#videoMegapixels")?.value || "0.3");
    if (system.id === "A9-1") formData.append("video_duration", $("#videoDuration")?.value || "10");
  }
  if (system.transitionPrompts) {
    document.querySelectorAll("[data-transition-prompt]").forEach((textarea) => {
      formData.append(textarea.dataset.transitionPrompt, textarea.value || "");
    });
  }

  system.inputs.forEach((input) => {
    const file = uploadedFiles.get(`${system.id}-${input.key}`);
    if (file) formData.append(fieldNameForInput(input), file);
  });

  const apiBase = getApiBase();
  const headers = {};
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${apiBase}/api/jobs`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || "任務送出失敗");
  }

  const data = await response.json();
  renderJobProgress(system, {
    stage: "analyzing",
    stage_label: "分析使用者提供資訊",
    progress_percent: 8,
  });

  await pollJob(data.job_id, system);
  await loadMemberCenter();
}

async function submitOrSimulateGenerate() {
  const system = getActiveSystem();
  if (system.status !== "Live System") {
    if (system.result === "prompt") {
      promptOutput.textContent = "此系統尚未開放。";
    } else {
      mainPreview.innerHTML = "<span>此系統尚未開放。</span>";
    }
    return;
  }

  if (!getApiBase()) {
    if (system.id === "A10") {
      showResultMessage(system, "A10 建模服務尚未連線，無法送出任務。");
      return;
    }
    simulateGenerate();
    return;
  }

  try {
    await submitRealJob(system);
  } catch (error) {
    showResultMessage(system, getJobErrorMessage(error));
    if ((isJobDisconnectedError(error) || isRecoverableFetchError(error)) && getAuthToken()) {
      wait(3000)
        .then(loadMemberCenter)
        .catch(() => {});
    }
  }
}

function simulateGenerate() {
  const system = getActiveSystem();
  if (system.result === "prompt") {
    promptOutput.textContent =
      "urban high-rise tower, vertical facade rhythm, glass curtain wall, refined podium base, warm daylight, dense urban context, professional architectural visualization";
    return;
  }

  mainPreview.innerHTML = "<span>展示模式已建立預覽。正式 API 啟用後會送出任務並回傳生成成果。</span>";
}

function renderApp() {
  a2Plus?.resetView();
  const system = getActiveSystem();
  document.querySelector(".tool-panel").classList.toggle("a2plus-active", isA2Plus(system));

  renderSystemList();
  renderSystemTabs(system);

  systemsGrid.innerHTML = "";
  gridSystems.forEach((item) => systemsGrid.append(systemCard(item)));

  activeTier.textContent = `${system.tier} Access`;
  activeTitle.textContent =
    system.activeTitle || `${system.displayId || system.id} ${system.title}`;
  activeDesc.textContent = system.desc;
  activeStatus.textContent = system.id === "A10" ? "僅供歷史成果" : system.statusLabel || system.status;
  activeStatus.classList.toggle("pending", system.status !== "Live System" || Boolean(system.statusLabel));

  renderA23Editor(system);
  renderSiteEditor(system);
  renderA11Editor(system);
  renderA12Editor(system);
  if (EMBEDDED_TOOL_IDS.includes(system.id)) { renderHowToUse(system); renderToolGuide(); return; }
  renderInputs(system);
  renderResult(system);
  renderHowToUse(system);
  renderToolGuide();
}

// Typing a prompt or picking a preset can move the step guide on.
inputStack.addEventListener("input", renderToolGuide);
inputStack.addEventListener("click", renderToolGuide);

async function convertImageBlobToPng(blob) {
  if (blob.type === "image/png") return blob;

  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (pngBlob) => (pngBlob ? resolve(pngBlob) : reject(new Error("PNG conversion failed"))),
      "image/png",
    );
  });
}

$("#copyResult").addEventListener("click", async () => {
  const system = getActiveSystem();
  const button = $("#copyResult");
  button.disabled = true;

  try {
    if (system.result === "prompt") {
      await navigator.clipboard.writeText(promptOutput.textContent.trim());
      button.textContent = "Copied";
      return;
    }

    if (!activeResultUrl) {
      button.textContent = "No result";
      return;
    }

    if (activeResultType === "image" && window.ClipboardItem && navigator.clipboard.write) {
      const pngBlob = await convertImageBlobToPng(await fetchResultBlobWithRetry(activeResultUrl, activeResultIndex));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      button.textContent = "Image copied";
      return;
    }

    await navigator.clipboard.writeText(activeResultUrl);
    button.textContent = activeResultType === "video" ? "Video link copied" : "Link copied";
  } catch {
    try {
      if (activeResultUrl) {
        await navigator.clipboard.writeText(activeResultUrl);
        button.textContent = "Link copied";
      } else {
        button.textContent = "Copy failed";
      }
    } catch {
      button.textContent = "Copy failed";
    }
  } finally {
    button.disabled = false;
    window.setTimeout(() => (button.textContent = "Copy"), 1800);
  }
});

function getResultExtension(url, type) {
  try {
    const extension = new URL(url, window.location.href).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1];
    if (extension) return extension.toLowerCase();
  } catch {
    // Use a sensible default when the result URL cannot be parsed.
  }
  return type === "video" ? "mp4" : "png";
}

function getBlobExtension(blob, url, type) {
  const extensionsByMimeType = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
  };
  return extensionsByMimeType[blob.type.split(";")[0]] || getResultExtension(url, type);
}

function prepareResultBlob(url, index = activeResultIndex) {
  activeResultBlob = null;
  activeResultBlobPromise = fetchResultBlobWithRetry(url, index)
    .then((blob) => {
      if (url === activeResultUrl) activeResultBlob = blob;
      return blob;
    })
    .catch(() => null);
}

function getSavePickerTypes(type, extension, mimeType) {
  const description =
    type === "model" ? "SketchUp 模型" : type === "video"
      ? "影片檔案"
      : type === "image"
        ? "圖片檔案"
        : type === "archive"
          ? "ZIP 壓縮檔"
          : "文字檔案";
  return [{
    description,
    accept: {
      [mimeType.split(";")[0]]: [`.${extension}`],
    },
  }];
}

async function chooseSaveHandle(filename, type, extension, mimeType) {
  if (!window.isSecureContext || !window.showSaveFilePicker) {
    throw new Error("SAVE_PICKER_UNSUPPORTED");
  }
  return window.showSaveFilePicker({
    suggestedName: filename,
    types: getSavePickerTypes(type, extension, mimeType),
  });
}

async function saveBlob(blob, handle) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!bytes.byteLength) throw new Error("Result file is empty");

  const writable = await handle.createWritable();
  await writable.write({
    type: "write",
    position: 0,
    data: bytes,
  });
  await writable.truncate(bytes.byteLength);
  await writable.close();

  const savedFile = await handle.getFile();
  if (savedFile.size !== bytes.byteLength) {
    throw new Error(`Saved file size mismatch: ${savedFile.size}/${bytes.byteLength}`);
  }
}

function getDownloadButtonLabel(system = getActiveSystem()) {
  if (["A10","A10_V1"].includes(system.id)) return "下載 SKP";
  return isZipDownloadMode(system) ? "Save ZIP" : "Save";
}

async function fetchResultBlobWithRetry(url, index) {
  let lastError = null;
  const candidateUrls = [...new Set([url, activeResultOriginalUrls[index]].filter(Boolean))];
  for (const candidateUrl of candidateUrls) {
    for (let attempt = 1; attempt <= ZIP_FETCH_RETRY_LIMIT; attempt += 1) {
      try {
        const response = await fetch(candidateUrl, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        if (!blob.size || blob.type.startsWith("text/")) {
          throw new Error("invalid media");
        }
        return blob;
      } catch (error) {
        lastError = error;
        if (attempt < ZIP_FETCH_RETRY_LIMIT) {
          await wait(600 * attempt);
        }
      }
    }
  }

  const detail = lastError?.message ? `（${lastError.message}）` : "";
  throw new Error(`第 ${index + 1} 張成果下載失敗${detail}`);
}

async function fetchServerZipBlob() {
  const apiBase = getApiBase();
  if (!apiBase || !activeResultJobId) return null;

  const response = await fetch(`${apiBase}/api/jobs/${encodeURIComponent(activeResultJobId)}/outputs.zip`, {
    cache: "no-store",
    ...(isA2Plus(getActiveSystem()) ? {headers: getAuthHeaders()} : {}),
  });
  if (!response.ok) {
    throw new Error(`API ZIP download failed: ${response.status}`);
  }

  const blob = await response.blob();
  if (!blob.size || blob.type.startsWith("text/")) {
    throw new Error("API ZIP is empty or invalid");
  }
  return blob;
}

function getCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(view, offset, value) {
  view.setUint16(offset, value, true);
}

function writeUint32(view, offset, value) {
  view.setUint32(offset, value >>> 0, true);
}

function getDosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  return {
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
  };
}

async function createStoredZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  const { date, time } = getDosDateTime();
  let localOffset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = new Uint8Array(await file.blob.arrayBuffer());
    if (!data.byteLength) throw new Error(`Empty ZIP entry: ${file.name}`);
    const crc32 = getCrc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    writeUint32(localView, 0, 0x04034b50);
    writeUint16(localView, 4, 20);
    writeUint16(localView, 6, 0x0800);
    writeUint16(localView, 8, 0);
    writeUint16(localView, 10, time);
    writeUint16(localView, 12, date);
    writeUint32(localView, 14, crc32);
    writeUint32(localView, 18, data.byteLength);
    writeUint32(localView, 22, data.byteLength);
    writeUint16(localView, 26, nameBytes.length);
    writeUint16(localView, 28, 0);
    localHeader.set(nameBytes, 30);
    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    writeUint32(centralView, 0, 0x02014b50);
    writeUint16(centralView, 4, 20);
    writeUint16(centralView, 6, 20);
    writeUint16(centralView, 8, 0x0800);
    writeUint16(centralView, 10, 0);
    writeUint16(centralView, 12, time);
    writeUint16(centralView, 14, date);
    writeUint32(centralView, 16, crc32);
    writeUint32(centralView, 20, data.byteLength);
    writeUint32(centralView, 24, data.byteLength);
    writeUint16(centralView, 28, nameBytes.length);
    writeUint16(centralView, 30, 0);
    writeUint16(centralView, 32, 0);
    writeUint16(centralView, 34, 0);
    writeUint16(centralView, 36, 0);
    writeUint32(centralView, 38, 0);
    writeUint32(centralView, 42, localOffset);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    localOffset += localHeader.byteLength + data.byteLength;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.byteLength, 0);
  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  writeUint32(endView, 0, 0x06054b50);
  writeUint16(endView, 4, 0);
  writeUint16(endView, 6, 0);
  writeUint16(endView, 8, files.length);
  writeUint16(endView, 10, files.length);
  writeUint32(endView, 12, centralSize);
  writeUint32(endView, 16, localOffset);
  writeUint16(endView, 20, 0);

  return new Blob([...localParts, ...centralParts, endRecord], { type: "application/zip" });
}

async function downloadImageZip(system, button, isCurrent = () => true) {
  const ensureCurrent = () => { if (!isCurrent()) throw new DOMException("Result view changed", "AbortError"); };
  ensureCurrent();
  const resultUrls = [...activeResultUrls];
  if (resultUrls.length < 2) {
    throw new Error(`ZIP 至少需要 2 張成果，目前收到 ${resultUrls.length} 張`);
  }

  const filename = `${publicSystemFileId(system)}-architect-ai-${resultUrls.length}-views.zip`;
  let zipBlob = null;
  try {
    button.textContent = "Preparing ZIP...";
    zipBlob = await fetchServerZipBlob();
  } catch {
    zipBlob = null;
  }
  ensureCurrent();

  if (!zipBlob) {
    const files = [];
    for (const [index, url] of resultUrls.entries()) {
      ensureCurrent();
      button.textContent = `ZIP ${index + 1}/${resultUrls.length}`;
      const blob = await fetchResultBlobWithRetry(url, index);
      ensureCurrent();
      const extension = getBlobExtension(blob, url, "image");
      files.push({
        name: getResultFilename(system, index, extension, "image"),
        blob,
      });
    }
    zipBlob = await createStoredZip(files);
  }

  ensureCurrent();
  button.textContent = "Choose location...";
  const handle = await chooseSaveHandle(filename, "archive", "zip", "application/zip");
  ensureCurrent();
  button.textContent = "Saving ZIP...";
  await saveBlob(zipBlob, handle);
}

$("#downloadResult").addEventListener("click", async () => {
  const system = getActiveSystem();
  const button = $("#downloadResult");
  const defaultLabel = getDownloadButtonLabel(system);
  const filenameBase = `${activeId.toLowerCase()}-architect-ai-result`;
  if (["A10","A10_V1"].includes(system.id)) {
    if (!activeResultJobId || activeResultType !== "model") return;
    button.disabled = true;
    button.textContent = "下載中…";
    try { await downloadA10(activeResultJobId, "skp"); button.textContent = "已送出下載"; }
    catch (error) { if (error?.name !== "AbortError") showResultMessage(system, "模型下載未完成，請重新嘗試或使用 Edge／Chrome。"); }
    finally { button.disabled = false; window.setTimeout(() => { button.textContent = getDownloadButtonLabel(); }, 2500); }
    return;
  }

  if (system.result === "prompt") {
    const blob = new Blob([promptOutput.textContent.trim()], { type: "text/plain;charset=utf-8" });
    button.disabled = true;
    button.textContent = "Choose location...";
    try {
      const filename = `${filenameBase}.txt`;
      const handle = await chooseSaveHandle(filename, "text", "txt", "text/plain");
      await saveBlob(blob, handle);
      button.textContent = "Saved";
    } catch (error) {
      button.textContent =
        error?.name === "AbortError"
          ? "Cancelled"
          : error?.message === "SAVE_PICKER_UNSUPPORTED"
            ? "Use Edge / Chrome"
            : "Save failed";
    } finally {
      button.disabled = false;
      window.setTimeout(() => (button.textContent = defaultLabel), 1800);
    }
    return;
  }

  if (isZipDownloadMode(system)) {
    if (!activeResultUrls.length) {
      button.textContent = "No result";
      window.setTimeout(() => (button.textContent = defaultLabel), 1600);
      return;
    }

    button.disabled = true;
    try {
      await downloadImageZip(system, button);
      button.textContent = "ZIP Saved";
    } catch (error) {
      button.textContent =
        error?.name === "AbortError"
          ? "Cancelled"
          : error?.message === "SAVE_PICKER_UNSUPPORTED"
            ? "Use Edge / Chrome"
            : "ZIP failed";
      button.title = error?.message || "ZIP failed";
    } finally {
      button.disabled = false;
      window.setTimeout(() => updateDownloadButtonForResults(system), 2400);
    }
    return;
  }

  if (!activeResultUrl) {
    button.textContent = "No result";
    window.setTimeout(() => (button.textContent = defaultLabel), 1600);
    return;
  }

  if (!activeResultBlob) {
    button.disabled = true;
    button.textContent = "Preparing...";
    const blob = await activeResultBlobPromise;
    button.disabled = false;
    button.textContent = blob?.size ? "Ready - click Save" : "Save failed";
    window.setTimeout(() => (button.textContent = defaultLabel), 2400);
    return;
  }

  button.textContent = "Saving...";
  button.disabled = true;
  const extension = getBlobExtension(activeResultBlob, activeResultUrl, activeResultType);
  const filename = getResultFilename(system, activeResultIndex, extension, activeResultType);

  try {
    button.textContent = "Choose location...";
    const fallbackMimeType = activeResultType === "video" ? "video/mp4" : "image/png";
    const handle = await chooseSaveHandle(
      filename,
      activeResultType,
      extension,
      activeResultBlob.type || fallbackMimeType,
    );
    button.textContent = "Saving...";
    await saveBlob(activeResultBlob, handle);
    button.textContent = "Saved";
  } catch (error) {
    button.textContent =
      error?.name === "AbortError"
        ? "Cancelled"
        : error?.message === "SAVE_PICKER_UNSUPPORTED"
          ? "Use Edge / Chrome"
          : "Save failed";
  } finally {
    button.disabled = false;
    window.setTimeout(() => (button.textContent = defaultLabel), 1800);
  }
});

const authDialog = $("#authDialog");
document.querySelectorAll("[data-open-auth]").forEach((button) => {
  button.addEventListener("click", () => {
    authDialog.showModal();
    if (getAuthToken()) loadMemberCenter().catch(() => {});
  });
});

const contactDialog = $("#contactDialog");
document.querySelectorAll("[data-open-contact]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    if (!contactDialog?.open) contactDialog?.showModal();
  });
});

contactDialog?.addEventListener("click", (event) => {
  if (event.target === contactDialog) contactDialog.close();
});

async function loginWithEmail() {
  const email = authEmail?.value.trim();
  const password = authPassword?.value || "";
  if (!email) {
    authMessage.textContent = "請輸入 Email。";
    return;
  }

  if (!password) {
    authMessage.textContent = "請輸入密碼。";
    return;
  }

  const client = getSupabaseClient();
  if (!client) {
    authMessage.textContent = "尚未設定 Supabase，無法使用正式會員登入。";
    return;
  }

  authSubmit.disabled = true;
  authMessage.textContent = "登入中...";

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    localStorage.setItem(AUTH_TOKEN_KEY, data.session.access_token);
    localStorage.setItem(AUTH_EMAIL_KEY, data.user?.email || email);
    updateAuthUi();
    await loadMemberCenterForSession();
    authDialog.close();
  } catch (error) {
    authMessage.textContent = error.message || "登入失敗";
  } finally {
    authSubmit.disabled = false;
  }
}

async function registerWithEmail() {
  const email = authEmail?.value.trim();
  const password = authPassword?.value || "";
  if (!email) {
    authMessage.textContent = "請輸入 Email。";
    return;
  }
  if (password.length < 8) {
    authMessage.textContent = "密碼至少需要 8 個字元。";
    return;
  }

  const client = getSupabaseClient();
  if (!client) {
    authMessage.textContent = "尚未設定 Supabase，無法註冊正式會員。";
    return;
  }

  authRegister.disabled = true;
  authMessage.textContent = "註冊中...";

  try {
    const { error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    authMessage.textContent = "註冊成功，請到信箱收驗證信。完成驗證後再登入。";
  } catch (error) {
    authMessage.textContent = error.message || "註冊失敗";
  } finally {
    authRegister.disabled = false;
  }
}

async function resetPassword() {
  const email = authEmail?.value.trim();
  if (!email) {
    authMessage.textContent = "請先輸入 Email。";
    return;
  }

  const client = getSupabaseClient();
  if (!client) {
    authMessage.textContent = "尚未設定 Supabase，無法寄送重設密碼信。";
    return;
  }

  authMessage.textContent = "寄送重設密碼信...";
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  authMessage.textContent = error ? error.message : "已寄送重設密碼信，請檢查信箱。";
}

async function loginWithGoogle() {
  const client = getSupabaseClient();
  if (!client) {
    authMessage.textContent = "尚未設定 Supabase，無法使用 Google 登入。";
    return;
  }

  authGoogle.disabled = true;
  authMessage.textContent = "正在前往 Google 登入...";
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      scopes: "openid email profile",
    },
  });
  if (error) {
    authMessage.textContent = error.message || "Google 登入啟動失敗，請稍後再試。";
    authGoogle.disabled = false;
  }
}

async function signOut() {
  memberLoadVersion++;
  renderUsageList([]);
  renderJobList([]);
  resetA10View();
  const client = getSupabaseClient();
  if (client) await client.auth.signOut();
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_EMAIL_KEY);
  currentMember = null;
  setAdminVisible(false);
  renderProfile({});
  renderUsageList([]);
  renderJobList([]);
  updateAuthUi();
  if (authMessage) authMessage.textContent = "已登出，A2-1～A9 需重新登入後使用。";
}

async function saveProfile(event) {
  event.preventDefault();
  const apiBase = getApiBase();
  const token = getAuthToken();
  if (!apiBase || !token) {
    authMessage.textContent = "請先登入會員後再儲存資料。";
    return;
  }

  const payload = Object.fromEntries(
    Object.entries(profileFields).map(([key, field]) => [key, field?.value || ""]),
  );

  try {
    const response = await fetch(`${apiBase}/api/member/profile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error("會員資料儲存失敗");
    authMessage.textContent = "會員資料已儲存。";
    await loadMemberCenter();
  } catch (error) {
    authMessage.textContent = error.message || "會員資料儲存失敗";
  }
}

authSubmit?.addEventListener("click", loginWithEmail);
authRegister?.addEventListener("click", registerWithEmail);
authReset?.addEventListener("click", resetPassword);
authGoogle?.addEventListener("click", loginWithGoogle);
authSignOut?.addEventListener("click", signOut);
howToUseButton?.addEventListener("click", toggleHowToUse);
howToUseClose?.addEventListener("click", () => {
  isHowToUseOpen = false;
  renderHowToUse(getActiveSystem());
});
howToUsePopover?.addEventListener("click", (event) => {
  if (event.target !== howToUsePopover) return;
  isHowToUseOpen = false;
  renderHowToUse(getActiveSystem());
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !isHowToUseOpen) return;
  isHowToUseOpen = false;
  renderHowToUse(getActiveSystem());
});
profileForm?.addEventListener("submit", saveProfile);
bindMemberRecordPages(usagePages, usageList);
bindMemberRecordPages(jobPages, jobList);
jobList?.addEventListener("click", (event) => {
  const a11Button = event.target.closest("[data-a11-download]");
  if (a11Button) {
    void downloadA11RecordFile(memberJobs[Number(a11Button.dataset.a11Download)], a11Button.dataset.a11Kind, a11Button);
    return;
  }
  const a12Button = event.target.closest("[data-a12-download]");
  if (a12Button) {
    void downloadA11RecordFile(memberJobs[Number(a12Button.dataset.a12Download)], a12Button.dataset.a12Kind, a12Button, "a12");
    return;
  }
  const button = event.target.closest("[data-open-job]");
  if (!button) return;
  openJobResult(Number(button.dataset.openJob));
});
authEmail?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loginWithEmail();
  }
});
authPassword?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loginWithEmail();
  }
});

const themeButtons = document.querySelectorAll("[data-theme-option]");

function setTheme(theme) {
  document.body.dataset.theme = theme;
  localStorage.setItem("architect-ai-theme", theme);
  themeButtons.forEach((button) => {
    const isActive = button.dataset.themeOption === theme;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

themeButtons.forEach((button) => {
  button.addEventListener("click", () => setTheme(button.dataset.themeOption));
});

setTheme(localStorage.getItem("architect-ai-theme") || "violet");
updateAuthUi();
refreshAuthSession().finally(handleAuthCallbackError);
getSupabaseClient()?.auth.onAuthStateChange((event, session) => {
  // Supabase holds its auth lock (shared by every open tab, the admin page included) until this
  // callback returns, so the member API calls run afterwards instead of inside the lock.
  setTimeout(() => {
    const changed = (session?.access_token || "") !== getAuthToken()
      || (session?.access_token ? session.user?.email || "" : "") !== getAuthEmail();
    if (session?.access_token) {
      localStorage.setItem(AUTH_TOKEN_KEY, session.access_token);
      localStorage.setItem(AUTH_EMAIL_KEY, session.user?.email || "");
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_EMAIL_KEY);
    }
    // Login, logout and page load already updated the UI (and its message) for this session.
    if (changed || getAuthEmail() !== a12Email) updateAuthUi();   // another tab may have stored the new member already
    void loadMemberCenterForSession();
    if (event === "SIGNED_IN" && authDialog?.open) authDialog.close();
  }, 0);
});

document.querySelectorAll("[data-scroll-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = document.getElementById(button.dataset.scrollTarget);
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - 78;
    window.scrollTo({ top, behavior: "smooth" });
  });
});

renderApp();
