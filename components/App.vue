<template>
  <div id="app-root">
    <!-- ===== 顶部工具栏：文件操作 / 文件名 / 编辑工具（三段式，窄窗口自动换行）===== -->
    <header class="app-toolbar" id="app-toolbar">
      <div class="toolbar-group toolbar-group-actions">
        <button id="btn-add-node" class="my-btn my-btn-create" @click="onCreate">＋ 新建 JSON</button>
        <div class="btn-cluster" role="group" aria-label="历史操作">
          <button id="btn-undo" class="my-btn my-btn-cluster" title="撤销 (Ctrl+Z)" :disabled="!store.canUndo" @click="store.undo()">↶</button>
          <button id="btn-redo" class="my-btn my-btn-cluster" title="重做 (Ctrl+Shift+Z)" :disabled="!store.canRedo" @click="store.redo()">↷</button>
        </div>
        <span class="toolbar-sep" aria-hidden="true"></span>
        <button id="btn-import" class="my-btn" title="打开本地 .json 文件（获得读写权限，Chrome/Edge）" @click="onImport">📥 导入 JSON</button>
        <button id="btn-save" class="my-btn my-btn-primary" title="覆盖保存到已打开的本地文件（需先导入）" @click="onSave">💾 保存</button>
        <button id="btn-save-as" class="my-btn" title="另存为本地文件（新位置）" @click="onSaveAs">另存为</button>
        <button id="btn-export" class="my-btn" title="下载 JSON 副本（原样保存，不影响原文件）" @click="onDownload">⬇️ 下载 JSON</button>
        <button id="btn-export-clean" class="my-btn" title="导出纯净版（删除空字符串/null/空对象，导出前会列出将删除的字段）" @click="onDownloadClean">🧹 纯净版</button>
      </div>

      <div class="toolbar-group toolbar-group-file">
        <label class="toolbar-label" for="curjson-name">文件名</label>
        <input id="curjson-name" class="my-input toolbar-name-input" :value="curJsonName" @input="onNameInput" />
      </div>

      <div class="toolbar-group toolbar-group-tools">
        <button class="my-btn" @click="batchFieldsOpen = true">批量字段</button>
        <button class="my-btn" @click="templateEditorOpen = true">📋 编辑模板</button>
        <button class="my-btn" title="管理字段显示名称" @click="labelManagerOpen = true">🏷️ 标签</button>
      </div>
    </header>

    <div class="main-area">
      <!-- 活动栏（Vue 组件，props/emit 通信） -->
      <ActivityBar
        :active-view="activeView"
        @view-change="onViewChange"
      />

      <!-- 侧面板 -->
      <div
        class="panel panel-side"
        id="panel-side"
        :class="{ collapsed: !sidePanelOpen }"
      >
        <div class="panel-header" id="side-panel-header">
          <span id="side-panel-title">{{ sideTitle }}</span>
          <button class="my-btn-icon" id="btn-close-side" title="关闭侧面板" @click="closeSidePanel">◀</button>
        </div>
        <div class="panel-side-inner">
          <OutlineView v-show="activeView === 'outline'" />
          <StatsPanel v-show="activeView === 'stats'" />
          <SettingsPanel v-show="activeView === 'settings'" @layout-reset="onLayoutReset" />
        </div>
      </div>

      <div class="splitter" data-target="side"></div>

      <PanelCenter />

      <div class="splitter" data-target="right"></div>

      <PanelRight />
    </div>

    <!-- ===== 底部状态栏：文件名 / 当前路径 / 自动保存状态 ===== -->
    <footer class="status-bar" id="status-bar">
      <div class="status-group">
        <span class="status-item status-file" :title="curJsonName">{{ curJsonName }}</span>
        <span class="status-sep" aria-hidden="true"></span>
        <span class="status-item status-path" :title="'当前路径：' + statusPath">{{ statusPath }}</span>
        <span class="status-sep" aria-hidden="true"></span>
        <span class="status-item status-node" :title="'当前节点：' + statusType">{{ statusType }}</span>
        <span class="status-sep" aria-hidden="true"></span>
        <span class="status-item status-size" :title="'当前节点体积：' + statusSize">{{ statusSize }}</span>
      </div>
      <div class="status-group">
        <span class="status-item status-view">{{ sideTitle ? '侧栏 · ' + sideTitle : '侧栏已收起' }}</span>
        <span class="status-sep" aria-hidden="true"></span>
        <AutoSaveIndicator />
      </div>
    </footer>

    <BatchFieldsPanel v-model:visible="batchFieldsOpen" />
    <TemplateEditor v-model:visible="templateEditorOpen" />
    <LabelManager v-model:visible="labelManagerOpen" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useStoryStore } from '../stores/storyStore.js'
import { createCurJson, createBlankCurJson } from '../js/logic/logic-storyTypes.js'
import { exportJSONText, importJSONLossless } from '../js/logic/logic-storyIO.js'
import { setFileName } from '../js/logic/logic-autoSave.js'
import { showAlert, showConfirm } from './base/useDialog.js'
import { showCreateDialog } from './base_reusable/useCreateDialog.js'
import {
  openLocalJsonFile, writeLocalJsonText, saveLocalJsonTextAs,
  getCurrentFileHandle, clearCurrentFileHandle, isFileSystemAccessSupported
} from '../js/logic/logic-localFile.js'
import ActivityBar from './layout/layout_main-area/L-side/ActivityBar.vue'
import AutoSaveIndicator from './layout/layout_toolbar/AutoSaveIndicator.vue'
import { useSplitters } from './layout/useSplitters.js'
useSplitters()
import PanelRight from './layout/layout_main-area/R-side/PanelRight.vue'
import OutlineView from './layout/layout_main-area/L-side/OutlineView.vue'
import PanelCenter from './layout/layout_main-area/M-side/PanelCenter.vue'
import SettingsPanel from './Settings/SettingsPanel.vue'
import StatsPanel from './layout/layout_main-area/L-side/StatsPanel.vue'
import TemplateEditor from './base_reusable/TemplateEditor.vue'
import LabelManager from './base_reusable/LabelManager.vue'
import BatchFieldsPanel from './BatchFieldsPanel.vue'

const VIEW_LABELS = { outline: '大纲', stats: '统计', settings: '设置' }
const store = useStoryStore()
const activeView = ref('outline')
const sidePanelOpen = ref(true)
const sideTitle = computed(() => VIEW_LABELS[activeView.value] || activeView.value)
const templateEditorOpen = ref(false)
const labelManagerOpen = ref(false)
const batchFieldsOpen = ref(false)

// 状态栏：当前选中路径（只读展示，不参与数据逻辑）
const statusPath = computed(() => {
  const p = store.currentPath || []
  return p.length === 0 ? '(root)' : p.join(' → ')
})

// 状态栏：当前节点类型与体积（只读展示，不参与数据逻辑）
const statusNode = computed(() => {
  const p = store.currentPath || []
  return p.length ? store.getByPath(p) : store.curJson
})
const statusType = computed(() => {
  const v = statusNode.value
  if (v === null) return 'null'
  if (Array.isArray(v)) return `数组 · ${v.length} 项`
  if (typeof v === 'object') return `对象 · ${Object.keys(v).length} 项`
  if (typeof v === 'string') return '字符串'
  if (typeof v === 'number') return '数字'
  if (typeof v === 'boolean') return '布尔'
  return '空'
})
const statusSize = computed(() => {
  let s
  try {
    s = JSON.stringify(statusNode.value)
  } catch {
    return '—'
  }
  if (s === undefined) s = String(statusNode.value)
  const bytes = new TextEncoder().encode(s).length
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
})

// ===== 工具栏：文件名 =====
const curJsonName = computed(() => store.getCurJsonName())
function onNameInput(e) {
  const v = e.target.value
  store.setCurJsonName(v)
  setFileName((v || 'Untitled') + '.json')
}

// ===== 工具栏：文件操作 =====
function onCreate() {
  showCreateDialog({
    title: '新建章节',
    blankDesc: '仅返回 {}，不添加任何字段',
    // 新建文档不再对应任何本地文件：清掉旧句柄，避免「保存」写回上一个文件
    onBlank: () => { clearCurrentFileHandle(); store.newCurJson(createBlankCurJson()) },
    onTemplate: () => { clearCurrentFileHandle(); store.loadCurJson(createCurJson()) }
  })
}

async function onImport() {
  if (isFileSystemAccessSupported()) {
    try {
      const { json, name, rawNumbers } = await openLocalJsonFile()
      store.loadCurJson(json, rawNumbers)
      applyFileName(name.replace(/\.json$/i, ''))
      showAlert(`已打开本地文件：${name}。编辑后用「💾 保存」写回原文件，或用「另存为」保存到新位置。`)
    } catch (err) {
      if (err?.name === 'AbortError') return // 用户取消
      showAlert(err?.message || '打开文件失败')
    }
  } else {
    // 降级：传统文件选择器，没有可写回的句柄
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.addEventListener('change', async () => {
      const file = input.files[0]
      if (!file) return
      try {
        const { json, rawNumbers } = await importJSONLossless(file)
        clearCurrentFileHandle()
        store.loadCurJson(json, rawNumbers)
        applyFileName(file.name.replace(/\.json$/i, ''))
      } catch (err) {
        showAlert(err?.message || '打开文件失败')
      }
      input.value = ''
    })
    input.click()
  }
}

async function onSave() {
  const handle = getCurrentFileHandle()
  if (!handle) {
    showAlert('当前未关联本地文件。请先「📥 导入 JSON」打开文件，或用「另存为」保存到新位置。')
    return
  }
  try {
    // 写回文件前保留当前数据快照，覆盖保存后仍可撤销回退
    store.markSavePoint()
    await writeLocalJsonText(handle, store.toRawJSONText())
    showAlert(`已保存到：${handle.name}`)
  } catch (err) {
    if (err?.name === 'AbortError') return // 用户取消
    showAlert(err?.message || '保存失败')
  }
}

async function onSaveAs() {
  store.markSavePoint()
  const text = store.toRawJSONText()
  const name = store.getCurJsonName() + '.json'
  if (!isFileSystemAccessSupported()) {
    exportJSONText(text, name)
    return
  }
  try {
    await saveLocalJsonTextAs(text, name)
    showAlert('已另存为本地文件。后续「💾 保存」将直接写回该文件。')
  } catch (err) {
    if (err?.name === 'AbortError') return // 用户取消
    showAlert(err?.message || '另存为失败')
  }
}

// 默认原样下载：保留空字符串、null、空对象等原始字段，大数字按原始字面量输出
function onDownload() {
  exportJSONText(store.toRawJSONText(), store.getCurJsonName() + '.json')
}

// 显式「导出纯净版」：先列出将被删除的字段，用户确认后才导出
async function onDownloadClean() {
  const removals = store.getCleanRemovals()
  if (removals.length > 0) {
    const preview = removals.slice(0, 40).join('、')
    const suffix = removals.length > 40 ? ` … 等共 ${removals.length} 项` : ''
    const ok = await showConfirm(
      `导出纯净版将删除 ${removals.length} 个字段（空字符串 / null / 空对象）：\n${preview}${suffix}\n\n确认导出？`
    )
    if (!ok) return
  }
  const clean = store.toCleanJSON()
  if (clean === undefined) {
    showAlert('当前数据在纯净版规则下会被完全清空（顶层为 null 或空字符串），已取消导出。')
    return
  }
  exportJSONText(store.toCleanJSONText(), store.getCurJsonName() + '.clean.json')
}

// 打开本地文件后同步文件名（store / 自动保存）
function applyFileName(name) {
  if (!name) return
  store.setCurJsonName(name)
  setFileName(name + '.json')
}

function closeSidePanel() {
  sidePanelOpen.value = false
  activeView.value = null
}

function onLayoutReset() {
  sidePanelOpen.value = true
  activeView.value = 'outline'
}

function onViewChange(view) {
  if (!sidePanelOpen.value) {
    // 面板关闭时点击 → 展开并切换
    sidePanelOpen.value = true
    activeView.value = view
  } else if (activeView.value === view) {
    // 点击已激活 → 折叠
    sidePanelOpen.value = false
  } else {
    // 切换视图
    activeView.value = view
  }
}

// ===== 撤销/重做快捷键 =====
function isEditableTarget(el) {
  if (!el || !el.tagName) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function onHistoryKeydown(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const key = e.key.toLowerCase()
  if (key !== 'z' && key !== 'y') return
  // 输入框/文本域内保留浏览器原生文本撤销，避免与正在输入的文本冲突
  if (isEditableTarget(e.target)) return
  const isRedo = key === 'y' || (key === 'z' && e.shiftKey)
  if (isRedo) {
    if (store.redo()) e.preventDefault()
  } else if (store.undo()) {
    e.preventDefault()
  }
}

onMounted(() => document.addEventListener('keydown', onHistoryKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onHistoryKeydown))
</script>
