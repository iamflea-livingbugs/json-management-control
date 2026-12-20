# JSON Management Control 通用 JSON 管理编辑器

可视化编辑和管理 JSON 数据，支持树形结构导航、实时预览、撤销重做与批量字段规则，适用于任何嵌套 JSON 的编辑场景。

## 功能一览

### 核心编辑能力

- **多视图编辑** — 表单视图（字段级拆分编辑）、章节视图（表格化批量编辑）、源码视图（语法高亮编辑），Tab 切换
- **树形结构导航** — 从 JSON 根节点逐层展开，点击任意路径直接定位编辑，支持搜索筛选
- **实时 JSON 预览** — 右侧可收起面板实时同步高亮显示，支持格式化、语法校验、直接编辑源码
- **路径定位联动** — 点击树节点或路径标签，预览面板自动滚动并选中对应值区域
- **撤销 / 重做** — 表单、源码、树与章节列表的编辑和删除都可撤销；覆盖保存前记录快照，自动保存不写入历史；支持 Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y 与工具栏按钮
- **三栏 IDE 布局** — 左侧活动栏与树面板 / 中间编辑区 / 右侧可收起预览 / 顶部三段式工具栏 / 底部状态栏（文件名、当前路径、节点类型、节点体积、自动保存状态）

### 批量字段规则

- **范围与筛选** — 整文档或当前路径子树；按包含字段筛选或按绝对路径段通配（`*` 匹配单段、`**` 匹配任意层）
- **批量操作** — 补充缺失字段（JSON 默认值，不覆盖已有值）或删除字段
- **先预览后确认** — 列出命中路径与逐项变更，删除需勾选确认；文档变化后旧预览自动过期
- **规则保存** — 规则可命名保存；旧结构类型定义以只读 legacy 规则保留，不再隐式修改文档

### 数据操作

- **节点模板** — 按上下文（如 content / option 等）独立模板，自由定制字段默认值，新建节点自动套用
- **属性管理** — 表单内直接新增 / 删除 / 重命名属性，数组/对象模式统一处理
- **添加属性统一 API** — 树形面板 / 表单 / 列表三处共用 `useObjectAdd` 组合式函数，含重名检测，数组模式可选类型
- **字段标签管理** — 双击字段名自定义显示别名，全局统一管理
- **导入 / 导出** — 导入只解析、不改造结构（保留 null / 空对象 / 空字符串 / 顶层数组 / 顶层原始值）；保存、另存为、下载默认原样输出，「🧹 纯净版」为显式导出并先列出待删字段确认
- **超精度数字无损** — 超过 2^53 的整数与高精度小数导入时记录原始字面量，未改动前树、表单、章节、源码、预览与导出均输出原始写法，改动后按新值输出
- **拖放导入** — 直接将 `.json` 文件拖入窗口加载；新建文档、拖入或普通导入新文件会解除旧文件关联，避免「保存」写错文件
- **自动保存** — 编辑后防抖 10 秒写入（刷新前立即兜底写入），连同超精度数字字面量一起持久化到 localStorage，刷新或崩溃后自动恢复

### 界面与主题

- **色彩方案** — 内置中性深色（默认）/ 深海蓝 / 森林绿 / 浅色四套主题，可保存到 localStorage
- **标签颜色模式** — 字段别名支持"跟随主题"或"按类型着色"（字符串 / 数组 / 对象 / 数字 / null）
- **路径面包屑** — 章节视图顶部显示当前路径，超过 3 级自动省略，悬停查看完整路径，点击复制（点号分隔，如 `content.0.text`）便于直接搜索
- **显示列配置** — 章节列表选择可见字段，树形视图展示字段值结构（对象/数组可展开查看子键），未配置时自动显示实际字段
- **编辑器元数据** — 文件名、标签等编辑态元数据与 JSON 数据隔离存储，不污染数据本身

## 快速使用

1. 安装依赖：`npm install`
2. 启动开发服务器：`npx vite`（或 `npm run dev`）
3. 浏览器打开 http://localhost:5173
4. 点击"导入 JSON"或直接拖入 `.json` 文件加载数据
5. 左侧树形面板逐层展开，点击节点定位编辑
6. 中间面板 Tab 切换：表单模式编辑字段 / 章节模式表格批量操作 / 源码模式直接编辑 JSON
7. 右侧面板实时预览完整 JSON，可收起为竖条腾出编辑区
8. 左侧活动栏 ⚙️ 设置视图管理色彩方案、字体大小、标签颜色模式
9. 编辑完成后：「💾 保存」写回已打开的本地文件；「另存为」存到新位置；「⬇️ 下载 JSON」原样下载副本；「🧹 纯净版」先确认待删字段再导出
10. 误操作可用工具栏 ↶ / ↷ 或 Ctrl+Z / Ctrl+Shift+Z 撤销重做

## 批量字段规则

批量字段用于在数据树中按规则定位对象，统一补充缺失字段或删除字段。所有变更都要先预览、再确认，不会像旧「结构类型」那样在编辑时隐式修改文档。

### 范围与筛选

- **范围** — 整文档，或当前路径及其子树
- **筛选**
  - 包含字段 — 对象拥有指定自有键时命中
  - 路径模式 — 按绝对路径段数组匹配，`*` 匹配单段，`**` 匹配任意层，`[]` 表示根对象；点号与斜杠保留为键名的一部分

### 操作

| 操作 | 说明 |
|:----:|:-----|
| 补充缺失字段 | 字段不存在时才添加，已有值不会被覆盖；默认值需为合法 JSON |
| 删除字段 | 删除命中对象的指定字段，预览会列出删除前的原值 |

### 预览与确认

- 预览列出命中对象路径和每一项变更（新增值 / 删除前值），此时不写入文档
- 预览带数据版本号，文档一旦变化旧预览自动失效
- 含删除操作时必须勾选确认才能应用；应用时一次性提交，失败不会留下部分修改
- 规则可命名保存；旧版本保存的结构类型定义会作为只读 legacy 规则列出，可另存为新规则

入口：顶部工具栏「批量字段」按钮（`BatchFieldsPanel.vue`）。

## 项目结构

```
json-management-control/
├── index.html              ← HTML 入口（Vue 挂载点）
├── vite.config.js          ← Vite 配置
├── package.json
├── css/
│   └── style.css           ← 全部样式（CSS 变量主题系统）
├── components/             ← Vue 组件
│   ├── App.vue             ← 根组件，渲染整个布局（工具栏 / 三栏 / 状态栏 / 快捷键）
│   ├── BatchFieldsPanel.vue ← 批量字段规则面板（预览 + 确认应用）
│   ├── BatchFieldsPanel.test.js ← 批量字段面板组件测试
│   ├── App.fileHandle.test.js   ← 文件句柄与保存目标回归测试
│   ├── xss.test.js              ← 弹窗文本渲染（防 XSS）回归测试
│   ├── base/               ← 通用基础组件
│   │   ├── Modal.vue       ← 通用模态框
│   │   ├── ConfirmDialog.vue ← 确认对话框
│   │   ├── useDialog.js    ← 弹窗组合式函数
│   │   └── useObjectAdd.js ← 添加属性统一组合式函数
│   ├── base_reusable/      ← 可复用模板/新增组件
│   │   ├── TemplateTree.vue
│   │   ├── TemplateDetail.vue
│   │   ├── TemplatePicker.vue
│   │   ├── TemplateEditor.vue ← 模板编辑弹窗
│   │   ├── LabelManager.vue   ← 字段标签管理弹窗
│   │   ├── ColumnFieldNode.vue ← 显示列配置字段树（递归，顶层勾选/子键展开）
│   │   ├── NewStructDialog.vue ← 新建结构类型弹窗（已停用，仅保留文件）
│   │   └── useCreateDialog.js
│   ├── Settings/
│   │   └── SettingsPanel.vue ← 设置面板
│   └── layout/             ← 页面布局
│       ├── useSplitters.js ← 分隔条拖拽逻辑（composable）
│       ├── layout_toolbar/
│       │   └── AutoSaveIndicator.vue ← 自动保存状态指示（显示在底部状态栏）
│       └── layout_main-area/
│           ├── L-side/     ← 左侧（活动栏 + 树形大纲）
│           │   ├── ActivityBar.vue
│           │   ├── OutlineView.vue
│           │   ├── StatsPanel.vue
│           │   └── TreeNode.vue
│           ├── M-side/     ← 中间（编辑区）
│           │   ├── PanelCenter.vue
│           │   ├── JsonEditor.vue
│           │   ├── FormEditor.vue
│           │   ├── FormField.vue
│           │   ├── OptionsEditor.vue
│           │   ├── ActionEditor.vue
│           │   ├── ChapterView.vue
│           │   └── ChapterView.test.js ← 章节视图组件测试
│           └── R-side/     ← 右侧（JSON 预览，可收起为竖条）
│               └── PanelRight.vue
├── stores/
│   ├── storyStore.js       ← Pinia 唯一数据源：数据 CRUD、路径导航、无损导出、撤销/重做历史、批量字段预览/应用、变更通知
│   ├── storyStore.test.js  ← store 单元测试
│   └── storyStore.lossless.test.js ← 超精度数字无损往返测试
├── js/
│   ├── main.js             ← 入口：启动加载 + 拖放绑定 + 自动保存注册
│   ├── logic/              ← 纯数据层（不依赖 UI）
│   │   ├── logic-storyTypes.js   ← 数据模型、模板读写、旧结构类型配置读写、字段标签
│   │   ├── logic-storyIO.js      ← 文件导入/导出（只解析不改结构，保留数字原始字面量）、拖放绑定
│   │   ├── logic-lossless-json.js ← 无损 JSON 解析/序列化（记录并还原超精度数字字面量）
│   │   ├── logic-batchFields.js  ← 批量字段纯逻辑（请求校验、预览计划、应用变更）
│   │   ├── logic-batchRules.js   ← 批量字段规则读写 + 旧结构定义转只读 legacy 规则
│   │   ├── logic-columnConfig.js ← 章节显示列配置（按字段集签名分组存取）
│   │   ├── logic-localFile.js    ← File System Access API 本地文件打开/保存（文本直写，Chromium 系）
│   │   ├── logic-autoSave.js     ← 自动保存核心逻辑（防抖 + 心跳 + 状态通知 + 存档数字字面量）
│   │   ├── logic-migration.js    ← localStorage 三层结构 key（config / schema / document）读写
│   │   └── *.test.js             ← 各纯逻辑模块单元测试
├── config/
│   └── template-content.json     ← 默认节点/选项结构 + 模板
├── fonts/                       ← 字体文件（仓耳与墨 W04 + FiraCode）
├── lib/
│   └── atom-one-dark.min.css     ← 高亮主题样式
├── docs/                        ← 设计文档（design / system-analysis / architecture）
├── .github/workflows/deploy.yml ← GitHub Pages 自动部署
├── vitest.config.js             ← 测试配置
├── jsconfig.json                ← JS 路径/语法配置
└── LICENSE                       ← Mulan PSL v2
```

## 依赖层级

```
main.js → logic/ + stores/ + components    ← 直接 import，无中转
- logic/ 层：纯数据模型、模板、批量字段规则、显示列配置、文件 IO、自动保存
- components/：Vue 组件，通过 Vite 编译，import logic/ 与 stores/
- stores/：Pinia Store，应用唯一数据源（数据 CRUD、路径导航、撤销/重做历史、变更通知）
```

## 架构概览

当前采用 **Vue 3 + Pinia 单一数据源架构**：

- **App.vue** 渲染整个布局：顶部工具栏、三栏主区域、底部状态栏、全局撤销/重做快捷键
- **Pinia Store**（`stores/storyStore.js`）为应用唯一数据源，集数据 CRUD、路径导航、导出、撤销/重做历史、变更通知于一身
- **撤销/重做历史** — 保存每次数据变更的完整 JSON 快照（最多 50 步），相同状态不重复入栈；打开/新建文档时重置，自动保存不触发快照
- **批量字段** — 纯逻辑层生成预览计划，store 校验 `dataVersion` 未过期后一次性应用
- **Vue 组件** 通过 Composition API 的 `useStoryStore()` 响应式访问数据
- **原生 JS** 与 Vue 组件共用同一个 Pinia Store，通过 `onChange()` 订阅变更通知

### 数据流

```
原生 JS / Vue 组件操作 → storyStore.xxx() → _recordHistory() 快照 + dataVersion++ / 新引用 → 响应式更新 + onChange 通知
```

## 持久化存储（localStorage）

| Key | 用途 |
|-----|------|
| `storyeditor_config` | 主题、字体大小、标签颜色模式、字段标签（labels） |
| `storyeditor_schema` | 模板（templates / deletedTemplates / templateKeys）、旧结构类型定义（structs）、批量字段规则（batchFieldRules） |
| `storyeditor_document` | 自动保存的当前文档（meta + data + rawNumbers 数字字面量），刷新/崩溃恢复 |
| `storyeditor_editor_meta` | 编辑器元数据（文件名等，独立于 JSON 数据） |
| `storyeditor_chapter_cols` | 章节视图显示列配置（v2，按字段集签名分组） |

## 技术栈

- Vite 8 — 开发服务器与构建工具
- Vue 3.5（Composition API + `<script setup>`）— UI 层
- Pinia 3 — Vue 状态管理（应用唯一数据源）
- Bootstrap 5 — 布局栅格/flex 工具类（仅 CSS，JS 已移除）
- Highlight.js — JSON 语法高亮（npm 包）
- 原生 JavaScript (ES Module) — 核心逻辑
- CSS 变量主题系统 — 中性深色（默认）/ 深海蓝 / 森林绿 / 浅色
- localStorage — 配置、模板、规则、文档、显示列持久化

## 改动记录

### v0.20 — P0 修复：文件句柄 / 自动保存 / XSS / 无损数字

- [x] **保存写错文件**：新建文档、降级导入、拖放导入、示例加载都会清除当前文件句柄，保存前必须重新关联文件；新增 `App.fileHandle.test.js` 回归测试
- [x] **自动保存失效**：修正自动保存读取的版本号字段（Pinia store 暴露的是 `dataVersion` 而非 `_dataVersion`），刷新前立即写盘生效；避免重复注册 beforeunload 监听；新增 `logic-autoSave.test.js`
- [x] **弹窗 XSS**：`useDialog` 移除 `bodyHTML` / `innerHTML`，提示、确认与模板弹窗全部改用 VNode 文本节点渲染，JSON 键名与路径不再拼进 HTML；新增 `xss.test.js`
- [x] **超精度数字无损**：新增 `logic-lossless-json.js`，导入时记录超过 2^53 的整数与高精度小数的原始字面量，在树、表单、章节、源码、预览、保存、另存为、下载、纯净版导出与自动保存恢复全链路还原；编辑改动后按新值输出；新增无损解析与 store 测试

### v0.19 — 批量字段规则（预览 + 确认）

- [x] **新增批量字段面板**（`BatchFieldsPanel.vue`）：按范围（整文档 / 当前路径子树）和筛选（包含字段 / 路径模式 `*`、`**`）定位对象，支持「补充缺失字段」「删除字段」两类操作
- [x] **纯逻辑层**（`logic-batchFields.js` + `logic-batchRules.js`）：请求校验、生成预览计划、应用变更；规则命名保存到 schema.batchFieldRules
- [x] **预览与确认**：列出命中路径与逐项变更，删除需勾选确认；预览带 `dataVersion`，文档变化后自动失效；应用一次性提交
- [x] **旧结构类型改为只读 legacy 规则**：设置面板移除「结构类型管理」；`syncStruct` / `syncAllStructs` 等隐式改文档逻辑删除，增删结构字段不再触碰文档
- [x] **store 边界**：新增 `previewBatchFields` / `applyBatchFields`，走 `_emit()` 自动并入撤销历史
- [x] 新增批量字段逻辑、规则、面板组件测试

### v0.18 — 数据安全修复 + G1 三栏 IDE 布局落地

- [x] **撤销 / 重做**：表单、源码、树与章节列表的编辑和删除都可撤销；覆盖保存前记录快照（`markSavePoint`），自动保存不写入历史；工具栏 ↶ / ↷ 按钮 + Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
- [x] **导入只解析不改造结构**：保留 null、空对象、空字符串、顶层数组、顶层原始值，不再强制补 meta/content 与 AVG 字段
- [x] **保存 / 另存为 / 下载默认原样输出**；「🧹 纯净版」改为显式导出，先列出待删字段（空字符串 / null / 空对象）并确认
- [x] **修复**：ChapterView 数组含 null 时渲染崩溃；顶层原始值在表单中无法编辑（空路径直接写根）
- [x] **G1 三栏 IDE 布局**：左侧树 / 中间编辑区（表单·章节·源码）/ 右侧可收起预览 / 底部状态栏显示当前节点类型与体积 / 顶部三段式工具栏
- [x] **默认主题改为中性深色**，深海蓝、森林绿、浅色三套主题保留
- [x] 新增 ChapterView、logic-storyIO 回归测试与 storyStore 历史快照测试

### v0.17 — 回归通用 JSON 编辑器

- [x] **移除 i18n 概念**：删除 `getI18nMarker` / `getLanguages` / `isI18nObj`、语言管理区块及 speaker/text 的语言特判
- [x] **显示列配置按字段集签名分组**（`logic-columnConfig.js`，v2 格式 + 模式前缀），导入结构不同的 JSON 自动显示全部字段，旧格式忽略
- [x] **章节视图对象模式**修正为「属性 | 值」表格，修复进入单个对象后显示列弹窗只剩嵌套子键的问题
- [x] 删除 `runMigration` 迁移代码与若干死代码

### v0.16 — 章节视图显示列完善 + 显示列配置树形化

- [x] **显示列功能完善**：响应式修复（保存即时刷新）、对话框 Vue 化（`<Modal>` + 别名 + 全选/清空 + 草稿）、三态语义（未配置自动显示实际字段 / 显式选择 / 显式清空）
- [x] **列表表头**：列标题行（数组=说话人、对象=属性），i18n 字段附语言标签；speaker 列纳入配置可勾选/清空（含头像 Badge 联动）
- [x] **别名角标**：设置过字段标签的字段显示 🔖（章节列表头 + 表单），未设置不提供默认标签
- [x] **消除硬编码 i18n 判断**：新增 `getI18nMarker()`（读结构类型 marker），4 处写死 `'zh'` 判断统一读配置；新增 `hasFieldLabel()`
- [x] **显示列设置树形视图**（新增 `ColumnFieldNode.vue`）：递归字段树，顶层勾选作为列、对象/数组展开查看结构（零语义判断）；修复 v-model 绑 prop 导致的白屏编译错误
- [x] **cursor 修复**：全局 `input { cursor: text }` 误伤勾选框，恢复手型

### v0.15 — 移除 Naive UI + 章节视图面包屑增强

- [x] **移除 naive-ui**：全站仅用 1 个按钮 + 1 个主题桥接 provider，性价比极低，整体移除（`main.js` 全量注册、`AppButton` 的 `n-button`、`SettingsPanel` 的 `n-config-provider`+`naiveTheme`、`FormEditor` 的 `n-space` 全部替换为原生实现）
- [x] **补 `.my-btn-success` 样式**：此前从未定义（绿色按钮靠 naive 渲染），现复用 `--success` 变量
- [x] **移除 bootstrap JS**：`import 'bootstrap'` 为纯死代码（全站无 JS 交互使用），删除；保留 CSS 栅格/flex 工具类
- [x] **面包屑增强**：路径 >3 段自动截断 + hover 完整路径气泡 + 点击复制（点号分隔，便于搜索）+ toast 通知；复制采用同步 `execCommand` 保证用户手势内写入
- [x] 依赖清理：`npm install` 移除 20 个包；测试 35/35 通过

### v0.14 — 文档对齐实际代码

- [x] **结构树补全**：README / PROJECT_HANDOVER 补齐 `NewStructDialog.vue`、`StatsPanel.vue`、`useSplitters.js`、`TemplateTree`/`TemplateDetail`/`TemplatePicker`、测试文件、`.github/`、`docs/`、`vitest.config.js`、`jsconfig.json`
- [x] **删除过时项**：PROJECT_HANDOVER 移除不存在的 `config/template-contexts.json`、已删的 `lib/highlight.min.js`
- [x] **技术栈对齐**：SCSS 描述修正为"残留依赖未使用"（实际样式为纯 CSS）
- [x] **待实现清单对齐**：移除已实现的"自动保存"，统一为撤销/重做、数据校验 Schema 等高优先级项

### v0.13 — 移除 barrel.js 导出中枢

- [x] **删除 `js/barrel.js`**：此前仅 main.js 一个调用方，中转无意义
- [x] **main.js 直接 import**：`useStoryStore` / `loadContentConfig` / `io` / `showAlert` 改为从源模块直接引入
- [x] **移除 store Proxy**：原 barrel.js 用 Proxy 包装 Pinia store 供原生 JS 使用（历史遗留），现改为惰性 getter `store()` 在 Pinia 就绪后调用
- [x] **依赖层级简化**：`main.js → logic/ + stores/ + components`，无中转层

### v0.12 — 彻底清空 js/ui/ 原生层

- [x] **新建结构类型弹窗 Vue 化**：新增 `components/base_reusable/NewStructDialog.vue`（替代原生 `openNewStructDialog`），含匹配方式切换 + 实时预览 + 创建同步
- [x] **分隔条迁移**：原 `ui-init.js` 的 `initSplitters` 迁为 `components/layout/useSplitters.js`（Vue composable，App.vue 挂载）
- [x] **删除 ui-init.js / ui-settingsPanel.js**：设置加载（主题应用）本就被 SettingsPanel.vue `onMounted` 覆盖，属死代码；main.js / barrel.js 清理引用
- [x] **`js/ui/` 目录删除**：原生视图层彻底移除，所有界面逻辑已全部由 Vue 组件承担

### v0.11 — 工具栏 Vue 化 + 全局样式入口统一

- [x] **工具栏 5 按钮迁入 App.vue**：新建/导入/保存/另存为/下载 改 Vue `@click`，消除 `id` 隔空握手
- [x] **文件名输入框 Vue 化**：`:value` + `@input` 响应式绑定，外部变更自动回流
- [x] **ui-init.js 职责收缩**：仅剩分隔条 + 设置加载，`initUI()` 改无参
- [x] **全局样式统一入口**：bootstrap css/js、style.css 从 ui-init.js 移入 main.js 单一引入

### v0.10 — File System Access API 本地文件读写

- [x] **新增 `js/logic/logic-localFile.js`**：能力检测、打开/保存/另存为、句柄状态管理（纯逻辑层，可单测）
- [x] **📥 导入**：优先通过 `showOpenFilePicker` 打开本地 `.json` 并记住句柄，文件名自动同步到输入框与自动保存
- [x] **💾 保存 / 另存为**：拆分为两个显式操作——「保存」覆盖写回当前关联文件（写前重新申请读写权限，解决刷新后权限回收；无关联时明确提示，不静默）；「另存为」存到新位置并记住新句柄
- [x] **⬇️ 下载恢复纯下载**：下载副本，不触碰文件关联（消除原"有句柄就静默写回"的隐式行为；按钮文案"导出 JSON"→"下载 JSON"）
- [x] **降级**：Firefox/Safari 等不支持 FSA 的浏览器自动回落传统文件选择 + 下载，不破坏原有功能
- [x] **文档真源迁移**：打开本地文件后，磁盘文件成为文档真源，localStorage 自动保存保留为崩溃兜底
- [x] 新增 9 个单元测试（35/35 通过）；端到端验证打开→文件名联动→编辑→写回全链路
- [x] **修复 bug**：端到端测试发现 `applyFileName` 调用漏传 `store` 参数导致文件名不更新，已修复

### v0.09 — 原生模块 Vue 化收尾

- [x] **模板编辑器 Vue 化**：`LabelManager.vue`、`TemplateEditor.vue` 替代 `ui-storyTemplateUI.js` / `ui-labelManager.js`，由 App.vue 通过 `v-model:visible` 声明式控制
- [x] **Modal 增强**：新增 `esc-closable` prop，模板编辑器在嵌套确认弹窗打开时抑制 ESC，避免底层弹窗误关
- [x] **清理**：删除 `ui-storyTemplateUI.js`、`ui-labelManager.js`、`ui-modalDialog.js`（含 `makeModalDraggable`），`ui-init.js` / `barrel.js` 移除旧绑定
- [x] 行为保持一致：标签管理（实时保存）、模板编辑（内存草稿 + 脏状态关闭确认 + 上下文切换 + JSON 高亮镜像）

### v0.08.1 (代码清理 + 文档对齐)

- [x] 删除死代码：`js/ui/ui-chapterView.js`（旧版原生章节视图，已被 `ChapterView.vue` 替代）、`lib/highlight.min.js`（已被 npm 包替代）
- [x] 移除 `barrel.js` 中无引用的 `renderCurJsonView` 导出
- [x] README 结构树、技术栈与实际代码对齐（删除不存在的 `config/template-contexts.json`、SCSS 描述，修正重复条目）

### v0.08 (Pinia 单一数据源重构 + 交互修复)

**Pinia 唯一数据源**
- 删除 `js/logic/logic-storyStore.js`，数据 CRUD、路径导航、导出、变更通知全部并入 `stores/storyStore.js`
- 移除 `logic-storyStore` 与 Pinia 双数据源间的 `sync()` 桥接机制，消除手动同步
- 原生 JS 与 Vue 组件共用同一个 Pinia Store，通过 `onChange()` 订阅变更
- 移除约 14 个未使用的冗余方法，精简 store 接口

**交互 bug 修复**
- 修复表单行双击编辑失焦后无法再次编辑：`FormField.vue` 由手动 DOM 替换改为 Vue 状态驱动（`editingLabel` 控制 label/input 切换）
- 修复删除根级别字段（meta/content）后 JSON 编辑器失焦自动恢复：`PanelRight.vue` 根数据写入由 `loadCurJson`（触发规范化补全）改为 `setByPath([], parsed)` 直接写入

### v0.07 — 组件目录结构化 + 共享复制 API + 测试框架
- [x] **组件目录重组**：按 HTML 物理布局将组件归入 base / base_reusable / layout/L-side / layout/M-side / layout/R-side / layout_toolbar
- [x] **复制功能共享 API**：`storyStore.duplicateEntry(path)` 统一数组 push 和对象键名生成，ChapterView 和 FormField 共用
- [x] **Vitest 测试框架搭建**：引入 vitest + happy-dom，配置 `vitest.config.js`
- [x] **纯逻辑层 TDD**：为 `duplicateEntry` 编写 8 个单元测试（数组/对象/键名递增/深拷贝隔离/边界情况），先红后绿
- [x] **声明式 Modal 替代动态 createApp**：模板选择弹窗改为 `<Modal>` 声明式组件，使用 `v-for` / `v-model`
- [x] **清理死代码**：删除 `addEntry` 函数和未使用 import
- [x] **修复事件冒泡 bug**：复制按钮 `@click.stop` + `@dblclick.stop` 防止触发 `dblclick` 切到表单 Tab

### v0.06 — 章节视图 Vue 化 + Bootstrap 完整引入 + 添加属性统一 API
- [x] 章节列表视图（`ChapterView.vue`）Vue 组件化，替代原生 `ui-chapterView.js`
- [x] 列配置弹窗：选择可见字段，持久化到 localStorage
- [x] 复制行功能：深拷贝节点（含子结构），自动生成新 id 或键名
- [x] 新增条目弹窗：模板选择 + 基础类型选择（对象/字符串/数字/数组）
- [x] 自定义属性统一 API：大纲 / 表单 / 章节三处共用 `useObjectAdd` 组合式函数
- [x] 重名检测、数组模式可选类型、模板匹配
- [x] Bootstrap 5 完整引入（CSS + JS），替换 grid-only 导入
- [x] 项目自定义 CSS 类名加 `my-` 前缀，与 Bootstrap 隔离
- [x] 清理全部遗留 .html 片段
- [x] 修复弹窗 Enter 键确认（Teleport 导致的查找范围问题）
- [x] 修复表单视图及时刷新（`currentValue` 依赖 `renderKey` 强制重算）

### v0.05 — 自动保存 + localStorage 三层结构整理
- [x] 自动保存：防抖 10s + 心跳兜底 60s，状态通知（idle/saving/saved/error）
- [x] localStorage 数据迁移：`logic-migration.js` 定义三层结构 key（config/schema/document）并迁移旧 key
- [x] 编辑器元数据（文件名等）独立存储，不污染 JSON 数据

### v0.04 (Vue 渐进式迁移完成)

**阶段 1：App.vue 替代 layout.html**
- 创建 `components/App.vue`，渲染整个布局
- `index.html` 简化为仅保留 `<div id="app">` 挂载点
- 废弃 `layout.html` 文件

**阶段 2：Pinia Store 桥接**
- 新建 `stores/storyStore.js`，包装原生 StoryStore
- Vue 组件通过 `useStoryStore()` 响应式访问数据
- 原生 store 通过 `_emit()` → `sync()` 机制同步到 Pinia

**阶段 3：核心组件 Vue 化**
- 布局组件：`PanelRight.vue`、`OutlineView.vue`、`TreeNode.vue`
- 编辑组件：`PanelCenter.vue`、`JsonEditor.vue`、`FormEditor.vue`、`FormField.vue`、`OptionsEditor.vue`、`ActionEditor.vue`
- 基础组件：`Modal.vue`、`ConfirmDialog.vue`、`useDialog.js`、`useCreateDialog.js`

**阶段 4：清理废弃文件**
- 删除 `layout.html`
- 删除 `js/ui/ui-editorForm.js`、`js/ui/ui-storyTree.js`
- `ui-modalDialog.js` 精简为仅保留 `makeModalDraggable`

### v0.03

- 章节列表视图：表格化展示对话数组，支持列配置、行内快速编辑，i18n 字段按语言自动展开
- 列配置持久化到 localStorage
- 设置面板 Vue 组件化

### v0.02

- 结构类型系统：struct / glob / path 三种匹配方式
- 多语言管理：动态添加语言字段
- 设置面板：色彩方案、字体大小、语言列表、结构类型管理
- 标签颜色模式：跟随主题 / 按类型着色
- 选项系统：可视化编辑选项分支，支持 actions
- 字段标签管理：双击字段名自定义显示别名

### v0.01

- 初始版本：导入 / 导出 JSON
- 树形导航：从根节点逐层展开
- 双模式编辑：表单模式 + JSON 模式
- 实时 JSON 预览
- 节点模板：按上下文独立模板
- 四套色彩方案

## 未来待实现的功能

### 🔴 高优先级

- **数据校验与 Schema 支持** — 导入 JSON Schema 进行校验，必填字段检测、类型检查、引用完整性验证

### 🟡 中优先级

- **键盘快捷键** — Ctrl+S 导出、Ctrl+F 搜索、Delete 删除节点、Ctrl+N 新建节点等
- **多文件管理** — 多标签页同时编辑多个 JSON 文件，支持切换和对比
- **统计面板** — 侧栏统计视图，展示节点数量、字段分布、数据类型统计等
- **自定义样式组件化** — 持续推进自定义 CSS 组件化（已移除 Naive UI，Bootstrap 仅保留栅格）
- **编辑器元数据扩展** — 允许用户将任意 JSON 属性与编辑器元数据进行双向绑定

### 🟢 低优先级

- **可视化流程图** — 图形化展示节点间引用关系，适合有向无环图结构
- **查找替换** — 跨整个 JSON 批量查找和替换文本内容
- **右键上下文菜单** — 树节点右键菜单（复制路径、删除节点、展开/折叠全部等）
- **剪贴板操作** — Ctrl+C 复制节点、Ctrl+V 粘贴节点、Ctrl+X 剪切节点
- **拖拽排序** — 拖拽行/节点到目标位置，支持排序和跨层级移动

## 许可

[Mulan PSL v2](https://license.coscl.org.cn/MulanPSL2)
