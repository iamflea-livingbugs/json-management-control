<template>
  <div id="app-root">
    <div class="container-fluid row justify-content-around mb-3 mt-3">
      <div class="d-flex col-4">
        <div class="btn-group">
          <button id="btn-add-node" class="my-btn my-btn-create" @click="onCreate">＋ 新建 JSON</button>
          <button id="btn-undo" class="my-btn" title="撤销 (Ctrl+Z)" :disabled="!store.canUndo" @click="store.undo()">↶</button>
          <button id="btn-redo" class="my-btn" title="重做 (Ctrl+Shift+Z)" :disabled="!store.canRedo" @click="store.redo()">↷</button>
          <button id="btn-import" class="my-btn" title="打开本地 .json 文件（获得读写权限，Chrome/Edge）" @click="onImport">📥 导入 JSON</button>
          <button id="btn-save" class="my-btn my-btn-primary" title="覆盖保存到已打开的本地文件（需先导入）" @click="onSave">💾 保存</button>
          <button id="btn-save-as" class="my-btn" title="另存为本地文件（新位置）" @click="onSaveAs">另存为</button>
          <button id="btn-export" class="my-btn" title="下载 JSON 副本（原样保存，不影响原文件）" @click="onDownload">⬇️ 下载 JSON</button>
          <button id="btn-export-clean" class="my-btn" title="导出纯净版（删除空字符串/null/空对象，导出前会列出将删除的字段）" @click="onDownloadClean">🧹 纯净版</button>
        </div>
      </div>
      <div class="d-flex col-4 justify-content-center align-items-center">
        <label for="curjson-name">文件名：</label>
        <input id="curjson-name" class="my-input-sm" :value="curJsonName" @input="onNameInput" />
      </div>
      <div class="d-flex col-4 justify-content-end">
        <button class="my-btn" @click="templateEditorOpen = true">📋 编辑模板</button>
        <button class="my-btn" title="管理字段显示名称" @click="labelManagerOpen = true">🏷️ 标签</button>
      </div>
    </div>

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

    <TemplateEditor v-model:visible="templateEditorOpen" />
    <LabelManager v-model:visible="labelManagerOpen" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useStoryStore } from '../stores/storyStore.js'
import { createCurJson, createBlankCurJson } from '../js/logic/logic-storyTypes.js'
import { exportJSON, importJSON } from '../js/logic/logic-storyIO.js'
import { setFileName } from '../js/logic/logic-autoSave.js'
import { showAlert, showConfirm } from './base/useDialog.js'
import { showCreateDialog } from './base_reusable/useCreateDialog.js'
import {
  openLocalJsonFile, saveLocalJsonFile, saveLocalJsonFileAs,
  getCurrentFileHandle, isFileSystemAccessSupported
} from '../js/logic/logic-localFile.js'
import ActivityBar from './layout/layout_main-area/L-side/ActivityBar.vue'
import { useSplitters } from './layout/useSplitters.js'
useSplitters()
import PanelRight from './layout/layout_main-area/R-side/PanelRight.vue'
import OutlineView from './layout/layout_main-area/L-side/OutlineView.vue'
import PanelCenter from './layout/layout_main-area/M-side/PanelCenter.vue'
import SettingsPanel from './Settings/SettingsPanel.vue'
import StatsPanel from './layout/layout_main-area/L-side/StatsPanel.vue'
import TemplateEditor from './base_reusable/TemplateEditor.vue'
import LabelManager from './base_reusable/LabelManager.vue'

const VIEW_LABELS = { outline: '大纲', stats: '统计', settings: '设置' }
const store = useStoryStore()
const activeView = ref('outline')
const sidePanelOpen = ref(true)
const sideTitle = computed(() => VIEW_LABELS[activeView.value] || activeView.value)
const templateEditorOpen = ref(false)
const labelManagerOpen = ref(false)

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
    onBlank: () => store.newCurJson(createBlankCurJson()),
    onTemplate: () => store.loadCurJson(createCurJson())
  })
}

async function onImport() {
  if (isFileSystemAccessSupported()) {
    try {
      const { json, name } = await openLocalJsonFile()
      store.loadCurJson(json)
      applyFileName(name.replace(/\.json$/i, ''))
      showAlert(`已打开本地文件：${name}。编辑后用「💾 保存」写回原文件，或用「另存为」保存到新位置。`)
    } catch (err) {
      if (err?.name === 'AbortError') return // 用户取消
      showAlert(err?.message || '打开文件失败')
    }
  } else {
    // 降级：传统文件选择器
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.addEventListener('change', async () => {
      const file = input.files[0]
      if (!file) return
      try {
        const json = await importJSON(file)
        store.loadCurJson(json)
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
    await saveLocalJsonFile(handle, store.toRawJSON())
    showAlert(`已保存到：${handle.name}`)
  } catch (err) {
    if (err?.name === 'AbortError') return // 用户取消
    showAlert(err?.message || '保存失败')
  }
}

async function onSaveAs() {
  store.markSavePoint()
  const data = store.toRawJSON()
  const name = store.getCurJsonName() + '.json'
  if (!isFileSystemAccessSupported()) {
    exportJSON(data, name)
    return
  }
  try {
    await saveLocalJsonFileAs(data, name)
    showAlert('已另存为本地文件。后续「💾 保存」将直接写回该文件。')
  } catch (err) {
    if (err?.name === 'AbortError') return // 用户取消
    showAlert(err?.message || '另存为失败')
  }
}

// 默认原样下载：保留空字符串、null、空对象等原始字段
function onDownload() {
  exportJSON(store.toRawJSON(), store.getCurJsonName() + '.json')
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
  exportJSON(clean, store.getCurJsonName() + '.clean.json')
}

// 打开本地文件后同步文件名（store / 自动保存）
function applyFileName(name) {
  if (!name) return
  store.setCurJsonName(name)
  setFileName(name + '.json')
}

function closeSidePanel() {
  sidePanelOpen.value = false
  activeView.value = ''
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
