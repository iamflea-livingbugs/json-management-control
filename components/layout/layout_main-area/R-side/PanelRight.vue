<template>
  <div class="panel panel-right" :class="{ collapsed }" id="panel-right">
    <div class="panel-header">
      <span class="panel-title">JSON 预览</span>
      <div class="panel-header-actions">
        <button class="my-btn my-btn-sm" title="格式化 JSON" @click="formatJSON">格式化</button>
        <button class="my-btn-icon" title="收起预览面板" @click="collapsed = true">▶</button>
      </div>
    </div>
    <div class="json-mirror">
      <pre class="json-highlight" ref="highlightPre"></pre>
      <textarea
        ref="editor"
        class="json-editor"
        spellcheck="false"
        @input="onInput"
        @scroll="onScroll"
        @keydown="onKeydown"
        @blur="onBlur"
      ></textarea>
      <div class="json-error" ref="errorDiv" style="display:none"></div>
    </div>
    <!-- 收起后只留一条竖向标签，点击恢复（窄窗口下腾出编辑区宽度） -->
    <button class="panel-rail" title="展开 JSON 预览" @click="collapsed = false">
      <span class="panel-rail-text">JSON 预览</span>
    </button>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import hljs from 'highlight.js'
import { useStoryStore } from '../../../../stores/storyStore.js'

const storyStore = useStoryStore()

const editor = ref(null)
const highlightPre = ref(null)
const errorDiv = ref(null)

// 预览面板收起状态（纯布局状态，不涉及数据）
const collapsed = ref(false)

// ---- 高亮辅助 ----
function applyHighlight(text) {
  const pre = highlightPre.value
  if (!pre) return
  try {
    pre.innerHTML = hljs.highlight(text, { language: 'json' }).value
  } catch (_) {
    pre.textContent = text
  }
}

function showError(msg) {
  if (errorDiv.value) {
    errorDiv.value.textContent = '⚠️ ' + msg
    errorDiv.value.style.display = 'block'
  }
}
function hideError() {
  if (errorDiv.value) errorDiv.value.style.display = 'none'
}

// ---- 渲染 JSON ----
function renderJSON() {
  const val = storyStore.getByPath(storyStore.currentPath || [])
  const jsonStr = JSON.stringify(val, null, 4)
  if (editor.value && document.activeElement !== editor.value) {
    editor.value.value = jsonStr
    applyHighlight(jsonStr)
  }
}

// ---- 滚动到当前路径 ----
function scrollToPath() {
  const path = storyStore.currentPath || []
  const el = editor.value
  if (!el) return
  if (path.length === 0) { el.scrollTop = 0; el.scrollLeft = 0; return }
  const val = storyStore.getByPath(path)
  if (!val) return
  const jsonStr = JSON.stringify(val, null, 4)
  const fullStr = JSON.stringify(storyStore.getByPath([]), null, 4)
  const idx = fullStr.indexOf(jsonStr)
  if (idx === -1) return
  const before = fullStr.substring(0, idx)
  const lines = before.split('\n').length - 1
  const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20
  el.scrollTop = Math.max(0, (lines - 3) * lineHeight)
}

// ---- 监听 store 变更 ----
let _lastPath = ''
watch(
  () => storyStore.dataVersion,
  () => {
    const pathKey = (storyStore.currentPath || []).join('|')
    if (pathKey !== _lastPath) {
      _lastPath = pathKey
      nextTick(scrollToPath)
    }
    renderJSON()
  },
  { immediate: true }
)

// ---- 事件处理 ----
function onInput() {
  applyHighlight(editor.value.value)
  try { JSON.parse(editor.value.value); hideError() } catch (e) { showError(e.message) }
}

function onScroll() {
  if (highlightPre.value) {
    highlightPre.value.scrollTop = editor.value.scrollTop
    highlightPre.value.scrollLeft = editor.value.scrollLeft
  }
}

function onKeydown(e) {
  if (e.key === 'Tab') {
    e.preventDefault()
    const ta = editor.value
    const start = ta.selectionStart, end = ta.selectionEnd
    ta.value = ta.value.substring(0, start) + '    ' + ta.value.substring(end)
    ta.selectionStart = ta.selectionEnd = start + 4
    ta.dispatchEvent(new Event('input'))
  }
}

function onBlur() {
  try {
    const parsed = JSON.parse(editor.value.value)
    const formatted = JSON.stringify(parsed, null, 4)
    editor.value.value = formatted
    applyHighlight(formatted)
    hideError()
    const path = storyStore.currentPath
    if (path && path.length > 0) storyStore.setByPath([...path], parsed)
    else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) storyStore.setByPath([], parsed)
    else showError('根节点必须是对象 {}')
  } catch (e) { showError(e.message) }
}

function formatJSON() {
  try {
    const parsed = JSON.parse(editor.value.value)
    const formatted = JSON.stringify(parsed, null, 4)
    editor.value.value = formatted
    applyHighlight(formatted)
    hideError()
    const path = storyStore.currentPath
    if (path && path.length > 0) storyStore.setByPath([...path], parsed)
    else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) storyStore.setByPath([], parsed)
    else showError('根节点必须是对象 {}')
  } catch (e) { showError(e.message) }
}
</script>
