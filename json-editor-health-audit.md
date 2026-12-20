# json-management-control 全面体检报告

> 只读排查：未修改仓库代码、未提交、未推送。所有测试都在本机临时克隆上执行，测试期间仅生成 `node_modules`（已 gitignore）与 `dist`（已删除），`package-lock.json` 的临时改动已还原，`git status` 保持干净。

## 一、基线

| 项目 | 实际结果 |
|---|---|
| 仓库 | `https://github.com/iamflea-livingbugs/json-management-control.git` |
| 分支 / HEAD | `main` = `12bed8c21101f5c7d86f1c857c5201bd031f2820`（2026-12-20 05:17 +0800，`docs: README 同步至 v0.19…`） |
| 远端核实 | `git fetch origin main --depth=1` 后 `origin/main` 仍为 `12bed8c…`，与本地 HEAD 一致（浅克隆 depth=1） |
| 工作区 | 干净，无未跟踪文件 |

### 依赖安装

**`npm ci`：失败（阻断）**

```
npm error code EUSAGE
npm error `npm ci` can only install packages when your package.json and package-lock.json
or npm-shrinkwrap.json are in sync. Please update your lock file with `npm install` before continuing.
npm error Missing: @emnapi/core@1.11.3 from lock file
npm error Missing: @emnapi/runtime@1.11.3 from lock file
```

→ 用户提的「lockfile 与 package.json 不同步」**仍然存在**，且不止两个包。

**`npm install`：成功**

```
added 142 packages in 3s
```

对 lockfile 的实际改动：`1 file changed, 26 insertions(+), 387 deletions(-)`。除了补上 `@emnapi/core`/`@emnapi/runtime`，还删掉了 `@parcel/watcher` 等 300 余行——说明现有 lockfile 是在另一套平台/npm 版本下生成的，与当前 Node 22 / npm 10.9.9 不一致。改动后 lockfile 里混入了 `registry.npmmirror.com` 的 resolved 地址（原文件是 `registry.npmjs.org`），跨机器安装时存在镜像不可达风险。

### 测试与构建

**`npm run test`：通过**

```
✓ js/logic/logic-columnConfig.test.js (17 tests)
✓ js/logic/logic-localFile.test.js   (9 tests)
✓ stores/storyStore.test.js          (43 tests)
✓ js/logic/logic-batchFields.test.js (6 tests)
✓ js/logic/logic-batchRules.test.js  (3 tests)
✓ js/logic/logic-storyIO.test.js     (5 tests)
✓ components/BatchFieldsPanel.test.js (3 tests)
✓ ChapterView.test.js                (1 test)

Test Files  8 passed (8)
     Tests  87 passed (87)
  Duration  3.34s
```

**`npm run build`：通过**

```
✓ 259 modules transformed.
dist/index.html                          0.46 kB │ gzip:   0.32 kB
dist/assets/仓耳与墨W04-*.ttf         1,689.21 kB
dist/assets/index-*.css                268.72 kB │ gzip:  38.87 kB
dist/assets/index-*.js               1,103.77 kB │ gzip: 370.33 kB
✓ built in 540ms
(!) Some chunks are larger than 500 kB after minification.
```

构建产物 `dist/` 实测可启动（`vite preview` + Chromium 加载、模板弹窗可打开），唯一 404 是 `favicon.ico`。

---

## 二、实测通过项（真实浏览器，Chromium 157 / CDP，桌面 1440×900）

1. **导入七种结构全部原样保留**：对象、顶层数组（含字符串/数字/null 混合）、顶层字符串、顶层数字、顶层 `null`、含 `null`/`""`/`{}`/`[]` 的对象、混合数组。导入后源码面板内容与夹具**深度相等**，没有补 `meta/content`，没有注入 `speaker/headimage/voice`。树、表单、章节视图均不崩溃。
2. **编辑 → 下载 → 读回比对一致**：表单改 `content[0].text` 后点「⬇️ 下载 JSON」，落盘文件与当前数据 `JSON.stringify` 完全相等（原样导出语义成立）。
3. **撤销/重做**：单次编辑可撤销可重做；连续三次编辑后逐步撤销回放 `A3 → A2 → A1 → ""`，历史粒度正确（一次提交一步）；工具栏按钮 `disabled` 状态正确；`Ctrl+Z` / `Ctrl+Shift+Z` 全局可用，输入框内保留浏览器原生撤销（代码 `App.vue:295-312`，仅代码核对）。
4. **纯净版导出**：有删除项时弹确认框并列出路径（`a、b、c、e.f、h.0、h.1、i.j.k`）；点「取消」不产生文件；点「确定」产出 `*.clean.json`，空值被清掉。顶层 `null` 时走「完全清空」保护分支。
5. **批量字段**：整文档范围 + `hasField` 筛选 → 预览「命中 2 个对象 / 2 项变更」→ 应用后只给命中的 `content[*]` 补 `voice`，`meta` 未被波及；`remove` 操作未勾选确认时「确认应用」按钮为 `disabled`。
6. **右侧预览收起/展开**：收起后中间编辑区 646.5px → 1031px，竖排标签出现并可点击恢复；展开/收起各状态正确。
7. **四套主题**：中性深色 / 深海蓝 / 森林绿 / 浅色全部生效（`--bg` 分别变为 `#14171c`/`#0d1b2a`/`#1a2e1a`/`#f5f5f5`），选择结果写入 `storyeditor_config`。
8. **窄窗口 760 / 600**：`scrollWidth === innerWidth`，无横向溢出；760 下保持三栏（中栏 318px，工具栏换行到 83px 高）；600 下切为纵向堆叠；工具栏按钮与状态栏无裁切/重叠。
9. **拖放导入**：`File` + `DataTransfer` 真实 drop 后数据正确加载；拖入 `.txt` 提示「请拖入 .json 文件」。
10. **FSA 流程（文件选择器打桩）**：导入 → 覆盖保存 → 另存为均按预期写入桩句柄，写回内容是 4 空格格式化的当前数据。
11. **自动保存（正常路径）**：编辑后等待 11s，`localStorage.storyeditor_document` 写入成功；刷新后弹出「检测到未保存的编辑数据…是否恢复？」→ 确定后数据恢复，存储随后被清除。

---

## 三、问题清单（按影响排序，共 19 条）

### P0 — 数据丢失 / 崩溃 / 安全

#### P0-1 换了文档之后「💾 保存」会把当前内容写到上一个文件（覆盖错文件）
- **现象**：导入 `A.json` 后点「新建 JSON → 空白」，再点「💾 保存」，提示「已保存到：A.json」，`A.json` 被写成 `{}`。用户磁盘上的原文件被无关内容替换。
- **复现**：`导入 JSON`（选择 A.json）→ `新建 JSON` → 空白 → `💾 保存`。实测写入记录：`["A.json","A.json"]`，第二次内容为 `{}`。
- **代码位置**：`js/logic/logic-localFile.js:21-25` 定义了 `clearCurrentFileHandle()`，但全仓库**没有任何调用点**（仅测试用到，见 grep 结果）；`App.vue:205-220` 的 `onSave` 无条件取 `getCurrentFileHandle()`；`stores/storyStore.js:165-179` 的 `loadCurJson`/`newCurJson` 不碰句柄；`stores/storyStore.js:183-189` 的文件名也不复位，所以「另存为」的默认名仍是 `A.json`。
- **影响**：静默覆盖用户文件，属于最严重的数据丢失。
- **修复成本**：小。
- **建议**：现在修。`loadCurJson`/`newCurJson`（或 `onCreate`/拖放/`?load=`）里调用 `clearCurrentFileHandle()`，文件名回退 `Untitled`；无句柄时「保存」改为「另存为」并明确提示。

#### P0-2 自动保存的版本守卫引用了一个不存在的字段，10 秒内关闭/刷新会丢掉全部编辑
- **现象**：编辑一个字段后 10s 内刷新页面，`localStorage` 为空，数据回到导入时的样子；`beforeunload` 与 60s 心跳都不触发保存。实测：编辑后 `localStorage` 长度 `null`，刷新后 `content[0].text` 仍是 `第一句`。
- **代码位置**：`js/logic/logic-autoSave.js:66,73,98,109,120` 全部使用 `_storeRef._dataVersion`，而 store 导出的是 `dataVersion`（`stores/storyStore.js:414`）。于是 `_savedVersion = undefined`，`number > undefined === false`，`beforeunload`/`heartbeat` 永远不保存；`73` 行的比较恒为真，保存后 3 秒无条件回 IDLE（实测指示器回到 `asi-idle`，即使期间又改过数据）。
- **影响**：崩溃/误关恢复能力实际只剩「停止编辑 10 秒后」的防抖窗口，短时间编辑全部丢失。
- **修复成本**：小（一处字段名 + 补测试）。
- **建议**：现在修。同时给 `logic-autoSave.js` 补单测（目前零覆盖）。

#### P0-3 打开含大整数的 JSON 就会被改写，保存/下载把错误值写回磁盘
- **现象**：`{"big": 12345678901234567890}` 打开后源码面板显示 `12345678901234567000`；直接点「下载 JSON」，落盘文件同样是 `12345678901234567000`——**没有做任何编辑**。`1.0 → 1`、`1e5 → 100000` 同类。
- **代码位置**：`js/logic/logic-storyIO.js:12` 与 `logic-localFile.js:37` 用 `JSON.parse` 反序列化（Number 为双精度），`logic-storyIO.js:20-26`、`logic-localFile.js:56` 再 `JSON.stringify` 写回；`stores/storyStore.js:60-69` 的快照/克隆也走同一路径。
- **影响**：雪花 ID、订单号、时间戳等 >2^53 的数字被静默改写，属于「打开即损坏」。若数据里不含此类数字则无影响，所以定级取决于用户数据形态。
- **修复成本**：中（需要无损方案或显式告警）。
- **建议**：现在修。短期：导入时检测超出安全整数的数字 token 并提示；长期：改用保留原始数字文本的解析（如 JSON.parse 的 reviver + 原文切片）。

#### P0-4 存为模板弹窗把 JSON 键名拼进 `innerHTML`，可执行任意脚本
- **现象**：导入键名为 `<img src=x onerror="window.__xss=1">` 的 JSON，选中该节点点「💾 存为模板」后，弹窗 DOM 里出现真实 `<img>` 节点，`window.__xss` 变为 `1`。字段级「保存为模板」同样触发。
- **复现**：导入夹具（键名带 `onerror`）→ 点树节点 → `#panel-center .panel-header-action`（存为模板）。实测弹窗 body HTML 含 `<img src="x" onerror="window.__xss=1">`，`{x1:1}`。
- **代码位置**：`components/layout/layout_main-area/M-side/PanelCenter.vue:75-79`（`路径「${currentPath.join(' → ')}」`、`value="${defaultName}"` 均未转义）、`components/layout/layout_main-area/M-side/FormField.vue:186-190`（`字段「${props.keyName}」`），最终落到 `components/base/useDialog.js:42` 的 `h('div', { innerHTML: opts.bodyHTML })`。
- **影响**：本工具的核心用途就是打开来路不明的 JSON，等于「打开一个恶意 .json → 点两下 → 在本站 Origin 执行脚本」，可读写 localStorage（含自动保存的文档与配置）。
- **修复成本**：小。
- **建议**：现在修。改用 `renderBody` + `h()` 输出文本节点（`useDialog.js` 已有 `esc()`，可先对插值 `esc()`；属性值另需引号转义）。

### P1 — 阻塞日常使用

#### P1-5 1MB 级 JSON 就卡到不可用，5MB 级基本打不开
- **现象**（Chromium 157，桌面 1440×900，`performance.now()` + 双 `requestAnimationFrame` 计时，`performance.memory` 采样堆）：
  | 动作 | 1.38MB / 3200 节点 | 6.94MB / 16000 节点 |
  |---|---|---|
  | 打开到数据可读 | 3540 ms | 19189 ms（`readyState=complete` 已 16756 ms） |
  | 展开 `content` 数组 | 4542 ms（3203 行树） | 未测（已超时保护） |
  | 打开章节视图 | 883 ms（3200 行 / 12800 个 input） | — |
  | 编辑一个单元格 | 5502 ms，滚动位置被重置为 0 | — |
  | 撤销一次 | 5132 ms | — |
  | JS 堆 | 23.8 → 250 → 312 → **533 MB** | 47.8 MB（仅根节点渲染） |
- **代码位置**（四个叠加的放大器）：
  1. `stores/storyStore.js:147-153` 每次 `_emit` 都 `_recordHistory()`（全量 `JSON.stringify`）+ `_clone`（再 stringify+parse）；`stores/storyStore.js:55` 上限 50 份**完整文档字符串**，1.4MB 文档即 ~90MB 字符串（UTF-16 翻倍）。
  2. `components/layout/layout_main-area/L-side/OutlineView.vue:15` `:key="'tree-' + dataVersion"` —— 每次数据变化整棵树销毁重建。
  3. `components/layout/layout_main-area/M-side/PanelCenter.vue:34` `:key="'cv-' + dataVersion"` —— 章节列表整表重建；`FormEditor.vue:20-21,53-54` 用 `renderKey` 同样整片重建。
  4. `components/layout/layout_main-area/R-side/PanelRight.vue:66-73` 与 `M-side/JsonEditor.vue:40-47`：每个版本变化都对**整个文档**做 `JSON.stringify(val, null, 4)`（6.94MB 文档得到 9,116,238 字符）再 `hljs.highlight` 两次。
- **影响**：超过约 1MB 的 JSON 基本无法编辑（单击一次卡 5 秒），属于工具主场景的硬阻塞。
- **修复成本**：大。
- **建议**：现在修（先做最小集）。第一步去掉三处 `:key="…dataVersion"` 重挂载、把 `_emit` 的深拷贝改为按需/浅引用、预览面板只对**可见窗口**文本高亮 + 超过阈值退化为纯文本；第二步再谈虚拟滚动与增量（结构化）历史。

#### P1-6 章节视图把「看起来像数字的字符串」强转成 number，且与表单视图行为不一致
- **现象**：`{"s":"abc","big":"000123"}` 在章节视图把 `s` 改成 `123` → 存成 **number** `123`；把 `big` 改成 `00123` → 存成 number `123`（前导零丢失）。同样的 `000777` 在表单视图里仍是字符串 `"000777"`。
- **代码位置**：`components/layout/layout_main-area/M-side/ChapterView.vue:556-560`（`updateSimpleField`）、`:565-568`（`updatePropertyValue`）——`/^\d+$/.test(value)` 即 `Number(value)`；对照 `FormField.vue:149-154` 只在字段原本是 `num` 时才转换。
- **影响**：编号、版本号、手机号一类字符串被静默改类型/丢前导零；两个视图对同一字段的行为不同，用户无法预期。
- **修复成本**：小。
- **建议**：现在修。删掉按正则猜类型，改为「保持原类型」；确实需要改类型时给出显式操作。

#### P1-7 「JSON 预览」面板实际可编辑，失焦就整体回写文档
- **现象**：右侧面板 `textarea` 没有 `readonly`（实测 `readOnly:false`），在其中粘贴/修改后点击别处，`onBlur` 直接把解析结果 `setByPath(当前路径, parsed)`。本次实测在面板里粘贴一份新 JSON，文档整体被替换。根节点是数组时则弹「根节点必须是对象 {}」并**保留文字不改数据**。
- **代码位置**：`components/layout/layout_main-area/R-side/PanelRight.vue:12-20`（可编辑 textarea）、`:132-144`（`onBlur` 回写）、`:146-158`（`formatJSON` 同样回写）。
- **影响**：一个标着「预览」的面板可以静默改写整个文档；误触后只能靠撤销回退。
- **修复成本**：小。
- **建议**：现在修。要么设 `readonly`，要么改名「JSON 编辑」并在回写前比对/提示。

#### P1-8 `package-lock.json` 与 `package.json` 不同步，`npm ci` 直接失败
- **现象**：见「基线」——`npm ci` 报 `EUSAGE`，缺 `@emnapi/core@1.11.3`、`@emnapi/runtime@1.11.3`；`npm install` 后 lockfile 变动 +26/−387。
- **代码位置**：`package.json:24-35` vs `package-lock.json`（第 68 行附近缺 `@emnapi/*`）。
- **影响**：无法做可复现安装；任何把 CI 改成 `npm ci` 的动作都会立刻红；换机器/换 npm 版本安装结果漂移。
- **修复成本**：小。
- **建议**：现在修。在干净环境 `npm install` 后提交 lockfile，并把 CI 改成 `npm ci`。

#### P1-9 编辑一个字段后按 Tab，焦点直接掉到 `body`（表单整片重建）
- **现象**：在表单里改 `speaker` 后按 Tab，`document.activeElement` 变成 `BODY`，无法继续往下一个字段录入；必须重新用鼠标点。章节列表同理（编辑后 `scrollTop` 被重置为 0）。
- **代码位置**：`components/layout/layout_main-area/M-side/FormEditor.vue:20-21,53-54`（`renderKey` 变化 → `:key` 变化 → 整组 `FormField` 重挂）+ `PanelCenter.vue:34`。
- **影响**：批量录入时每一步都要重新定位，核心交互被打断。
- **修复成本**：中。
- **建议**：现在修（与 P1-5 第一步合并做，根因相同）。

### P2 — 明显摩擦

#### P2-10 「源码」页签里输入非法 JSON，失焦后静默丢弃且保留脏文本
- **现象**：输入 `{ 这是非法 JSON` 时下方有红字提示；失焦后不报错、不回滚，框里仍是非法文本，文档没变；切到别的页签再切回来，非法文本还在（不会按数据重新渲染）。用户会以为改动已生效。
- **代码位置**：`components/layout/layout_main-area/M-side/JsonEditor.vue:80-86`（`catch (_) {}` 静默吞掉）、`:40-47`（仅在 `dataVersion` 变化时重绘）。
- **修复成本**：小。**建议**：现在修（失焦失败时弹提示或回滚文本）。

#### P2-11 纯净版导出的「将删除 N 个字段」清单与实际删除不一致
- **现象**：`{"a":{"b":null},"c":{"d":{}},"e":"keep"}` 弹窗说「删除 2 个字段：a.b、c.d」，实际输出 `{"e":"keep"}`——`a`、`c` 整棵也被删了，清单没提；数组里删 null/空串会**改变后续索引**，弹窗同样没提示。
- **代码位置**：`stores/storyStore.js:249-272`（`getCleanRemovals` 只收集叶子）vs `:274-287`（`toCleanJSON` 会连带丢弃空父对象、`filter` 掉数组元素）。
- **修复成本**：小。**建议**：以后修（让预览直接基于 clean 结果做 diff）。

#### P2-12 `null` 字段在表单/章节里完全不可编辑
- **现象**：`null` 值的输入框是 `disabled`，既不能填值也不能改回 `null`；只能去源码页签改。
- **代码位置**：`components/layout/layout_main-area/M-side/FormField.vue:45-47`、`ChapterView.vue:102-103,135-136`。
- **修复成本**：小。**建议**：以后修（提供「设为 null / 输入值」两态）。

#### P2-13 自动保存有容量上限且无多标签页互斥，失败只有角落一行小字
- **现象**：本机 `localStorage` 实测单键可写 5,000,000 字符，6,000,000 字符抛 `QuotaExceededError`。6.94MB 的（紧凑）文档 2.68MB 能存下；超过 ~5M 字符的文档自动保存会失败，界面仅状态栏出现「保存失败」。另：`writeDocument` 是无条件覆盖（`logic-migration.js:48-50`），两个标签页会互相覆盖同一 key，无 `storage` 事件、无锁。
- **代码位置**：`js/logic/logic-migration.js:41-54`、`js/logic/logic-autoSave.js:47-82`。
- **影响**：大文档没有崩溃恢复；多开时后写覆盖前写。
- **修复成本**：中。**建议**：以后修（超限时改用 IndexedDB；多标签页加 `storage` 监听 + 版本戳提示）。

#### P2-14 开发模式下「新建 → 模板创建」抛异常且无任何用户提示
- **现象**：`vite dev` 下点「新建 JSON → 模板创建」，控制台 `SyntaxError: "undefined" is not valid JSON`（`deepCopy → createCurJson`），文档没有被替换，界面无提示。
- **代码位置**：`config/template-content.json:2` 顶层用的是 `chapter` 而不是代码读取的 `curJson`（`js/logic/logic-storyTypes.js:36,41,50-56`），而 `App.vue:169` 的 `onTemplate` 直接调 `createCurJson()`。生产构建里 `config/` 没有被复制进 `dist/`（`vite preview` 下 `fetch` 命中 SPA 回退拿回 HTML，JSON 解析失败→回退硬编码），所以**只有 dev 坏**。
- **修复成本**：小。**建议**：以后修（删掉这个文件或改成能被 `public/` 打包且与 `HARDCODED_CONTENT` 结构一致）。

#### P2-15 CI 只 build 不 test，且用 `npm install` 而不是 `npm ci`
- **现象**：`.github/workflows/deploy.yml:38-42` 只有 `npm install` + `npm run build`，没有 `npm run test`；lockfile 又不同步，等于每次部署的依赖树都不确定。
- **影响**：87 个测试在 main 上永远不跑，数据安全类回归只能靠人肉发现。
- **修复成本**：小。**建议**：现在修（与 P1-8 一起：`npm ci` + `npm run test` + `npm run build`）。

#### P2-16 热路径按节点读 `localStorage`，树一大就雪崩
- **现象**：每个 `TreeNode` 计算子节点模板时 `resolveTemplateContext` + `loadEffectiveTemplates()`（内部 `readSchema` 两次 + `JSON.parse`），`FormField` 也每字段一次；`getFieldLabel/hasFieldLabel` 每次调用都 `loadLabels()`（`localStorage.getItem` + `JSON.parse`），章节视图按行/按列调用。3200 节点时就是上万次同步存储读取。
- **代码位置**：`components/layout/layout_main-area/L-side/TreeNode.vue:158-166`、`components/layout/layout_main-area/M-side/FormField.vue:103-110`、`js/logic/logic-storyTypes.js:312-325`、`ChapterView.vue:61-72,118-119`。
- **修复成本**：小。**建议**：现在修（模块级缓存 + 变更时失效），对 P1-5 的展开 4.5s 有直接收益。

### P3 — 打磨

#### P3-17 版本号/仓库地址/面板状态与代码漂移
- **现象**：`package.json:3` 是 `0.8.0`，README 已写到 `v0.19`（`README.md:207`）；`package.json:12` 的 repository 指向 `gitee.com/livingbus/...`，实际部署在 GitHub；「📊 统计」面板只有 `统计面板（待实现）`（`StatsPanel.vue:4`），README 的技术栈/功能表未标注。
- **修复成本**：小。**建议**：以后修（版本号跟着 tag 走，统计面板要么实现要么从活动栏移除）。

#### P3-18 没有 lint/format，测试覆盖存在整块盲区
- **现象**：仓库无 eslint/prettier/stylelint 配置、无 `lint` 脚本；缩进风格本身就不统一（logic 用 4 空格，store/components 用 2 空格）。零覆盖模块：`logic-autoSave.js`（P0-2 的 bug 本可被一条测试拦住）、`logic-migration.js`、`logic-storyTypes.js`（325 行）、`App.vue`、`JsonEditor.vue`、`PanelRight.vue`、`FormEditor.vue`、`FormField.vue`、`TreeNode.vue`、`OutlineView.vue`、`SettingsPanel.vue`、`TemplateEditor.vue`。已有测试集中在 store 与纯逻辑，属于「测了数据层、没测接线层」。
- **修复成本**：中。**建议**：以后修（先补 autoSave/localFile 两条链路测试，再谈 lint）。

#### P3-19 首屏体积与静态资源
- **现象**：单 chunk JS 1,103.77 kB（gzip 370 kB），CSS 268.72 kB（Bootstrap 全量），字体 TTF 1,689.21 kB；`highlight.js` 用默认入口（引入全部语言）；`index.html` 无 favicon（构建产物唯一 404）。
- **修复成本**：小。**建议**：以后修（`highlight.js/lib/core` + 只注册 json、字体子集化、补 favicon）。

---

## 四、建议的迭代顺序（5 项）

1. **保存链路复位（P0-1）+ 保存前确认** —— 唯一会破坏用户磁盘上原文件的缺陷，且改动量最小（清句柄 + 复位文件名 + 无句柄时改走另存为），先止血。
2. **自动保存守卫与关闭兜底（P0-2）** —— 一处字段名错误，但直接决定「崩了/关了还能不能救回来」；顺手补 `logic-autoSave` 单测，避免以后再漂移。
3. **XSS 收口（P0-4）** —— 独立于数据层、两处模板字符串改成声明式渲染即可，可与 1/2 并行评审；因为产品定位就是打开陌生 JSON，安全面不能拖。
4. **大整数保真方案（P0-3）** —— 需要取舍（无损解析成本较高），建议先上「检测并明确告警 + 保存前提示」，再决定是否引入原文保留解析；放在前三项之后，因为它需要设计决策。
5. **大文件性能最小集（P1-5/P1-9/P1-16）** —— 去掉三处 `:key="…dataVersion"` 重挂载、`_emit` 深拷贝、预览面板全量高亮与热路径 `localStorage` 解析。改动面最大、回归风险最高，放在四个「小改动高收益」项稳定之后做，并用 1MB/5MB 夹具做基准回归。

> P1-6（章节视图强转类型）和 P1-8（lockfile/CI）可以随时插队：前者 10 行内可改，后者一条命令。

---

## 五、未验证项与不确定性

1. **FSA 降级路径（非 Chromium 浏览器）未实测**：`isFileSystemAccessSupported()` 依赖 `'showOpenFilePicker' in window`，在 Chromium 内无法真正移除该 API，故 `App.vue:184-202` 的 `input[type=file]` 分支只做了代码审查，没有真机执行。同一原因，`saveLocalJsonFileAs` 的「浏览器不支持 → 直接下载」分支也未跑到。
2. **系统文件选择器 / 磁盘权限弹窗用桩替代**：`showOpenFilePicker`/`showSaveFilePicker` 用内存句柄打桩（符合本次约定），真实 OS 选择器、Chrome 的「允许编辑文件」权限弹窗、写盘失败（只读目录/文件被占用）均未覆盖。
3. **GitHub Pages 线上站点未访问**：只用 `npm run build` + `vite preview` 在本机验证了产物可启动；线上 `base` 路径、CDN 缓存与 Pages 的 404 行为未验证。
4. **多标签页竞态（P2-13）仅代码推断**：`writeDocument` 无条件覆盖 + 无 `storage` 事件，未做双标签页对撞实测。
5. **内存数字是近似值**：来自 `performance.memory.usedJSHeapSize`（受 V8 分代/GC 影响，且浏览器对其做了量化），不是 RSS；533MB 反映的是「堆在两次编辑+一次撤销后达到的量级」，不代表精确峰值。
6. **5MB 夹具的章节视图未做全表渲染**：6.94MB 文档加载后当前路径是根，章节视图只渲染 2 个属性行（`meta`/`content`），因此 16000 行表格的渲染耗时没有单独测；表格性能以 1.38MB/3200 行为准（883ms 渲染、5.5s/次编辑），量级上只会更差。
7. **「连续 20 次编辑」的内存曲线未取到**：该压测脚本在历史栈见底时对按钮的同步循环把页面卡死（脚本缺陷，非产品缺陷），已放弃，未计入结论。
8. **大整数 P0-3 的实际影响取决于数据形态**：若用户的 JSON 里没有超过 2^53 的数字，则只体现为 `1.0 → 1` 这类等价重写；是否存在这类字段需要用户确认。
