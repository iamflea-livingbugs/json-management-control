<template>
  <div class="side-view-content">
    <div class="settings-section">
      <label class="settings-label">字体大小</label>
      <div class="settings-font-row">
        <input type="range" class="settings-slider" min="12" max="24" step="1" v-model.number="settings.fontSize" @input="onFontChange" />
        <span class="settings-font-value">{{ settings.fontSize }}px</span>
      </div>
    </div>

    <div class="settings-section">
      <label class="settings-label">色彩方案</label>
      <div class="settings-themes">
        <div v-for="(t, k) in themes" :key="k"
          class="settings-theme-card" :class="{ active: settings.theme === k }"
          @click="selectTheme(k)">
          <div class="settings-theme-preview">
            <span :style="{ background: t.vars['--accent'] }"></span>
            <span :style="{ background: t.vars['--bg-panel'] }"></span>
            <span :style="{ background: t.vars['--text'] }"></span>
            <span :style="{ background: t.vars['--bg'] }"></span>
          </div>
          <div class="settings-theme-name">{{ t.label }}</div>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <label class="settings-label">标签颜色模式</label>
      <div style="display:flex;gap:12px">
        <label style="cursor:pointer"><input type="radio" v-model="settings.labelColor" value="default" @change="saveLabelColor" /> 跟随主题</label>
        <label style="cursor:pointer"><input type="radio" v-model="settings.labelColor" value="type" @change="saveLabelColor" /> 按类型着色</label>
      </div>
    </div>


    <div class="settings-section settings-section-row">
      <AppButton type="success" @click="doExport">📤 导出配置</AppButton>
      <AppButton type="success" @click="doImport">📥 导入配置</AppButton>
      <AppButton type="primary" @click="doReset">重置为默认</AppButton>
      <AppButton type="primary" @click="doLayoutReset">恢复默认布局</AppButton>
    </div>
  </div>
</template>

<script setup>
import { reactive, onMounted } from 'vue'
import { useStoryStore } from '../../stores/storyStore.js'
const store = useStoryStore()
import { showAlert } from '../base/useDialog.js'
import AppButton from '../base/AppButton.vue'
import { readConfig, writeConfig, readSchema, writeSchema } from '../../js/logic/logic-migration.js'

const emit = defineEmits(['layout-reset'])

const themes = {
  dark:   { label: '中性深色', vars: { '--bg': '#14171c', '--bg-panel': '#191d23', '--bg-input': '#11151a', '--border': '#262b33', '--text': '#d7dbe2', '--text-dim': '#8b94a1', '--accent': '#7d9be0', '--accent-hover': '#93aeea', '--success': '#5aa07a', '--warn': '#c9a227' } },
  ocean:  { label: '深海蓝', vars: { '--bg': '#0d1b2a', '--bg-panel': '#1b2838', '--bg-input': '#1b3a4b', '--border': '#2a4a5a', '--text': '#d4e9f7', '--text-dim': '#7a9bb5', '--accent': '#4fc3f7', '--accent-hover': '#81d4fa', '--success': '#66bb6a', '--warn': '#ffa726' } },
  forest: { label: '森林绿', vars: { '--bg': '#1a2e1a', '--bg-panel': '#1e3820', '--bg-input': '#2a4a2e', '--border': '#2a4a30', '--text': '#d4e8d4', '--text-dim': '#7a9a7a', '--accent': '#66bb6a', '--accent-hover': '#81c784', '--success': '#4db6ac', '--warn': '#ffb74d' } },
  light:  { label: '浅色', vars: { '--bg': '#f5f5f5', '--bg-panel': '#ffffff', '--bg-input': '#e8e8e8', '--border': '#d0d0d0', '--text': '#222222', '--text-dim': '#888888', '--accent': '#e53935', '--accent-hover': '#c62828', '--success': '#43a047', '--warn': '#ef6c00' } }
}

function loadSettings() {
  try {
    const c = readConfig()
    if (c) return { theme: c.theme || 'dark', fontSize: c.fontSize || 16, labelColor: c.labelColorMode || 'type' }
  } catch {}
  return {}
}
const defaults = { theme: 'dark', fontSize: 16, labelColor: 'type' }
const settings = reactive({ ...defaults, ...loadSettings() })


function applyTheme(key) {
  const t = themes[key]
  if (!t) return
  const root = document.documentElement
  for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v)
}
function save() {
  const c = readConfig() || {}
  c.theme = settings.theme
  c.fontSize = settings.fontSize
  c.labelColorMode = settings.labelColor || 'type'
  delete c.meta
  writeConfig(c)
}
function onFontChange() {
  document.documentElement.style.setProperty('--font-size-base', settings.fontSize + 'px')
  save()
}
function selectTheme(key) { settings.theme = key; applyTheme(key); save() }
function saveLabelColor() {
  document.documentElement.dataset.labelColor = settings.labelColor || 'default'
  save()
}

function doExport(...args) {
  const config = {
    meta: { version: 1, exportedAt: new Date().toISOString() },
    config: readConfig() || {},
    schema: readSchema() || {}
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }))
  a.download = 'storyeditor-config.json'
  a.click()
}

function doImport() {
  const inp = document.createElement('input')
  inp.type = 'file'; inp.accept = '.json'
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return
    const r = new FileReader()
    r.onload = (e) => {
      try {
        const d = JSON.parse(e.target.result); let c = 0
        if (d.config) { writeConfig(d.config); c++ }
        if (d.schema) { writeSchema(d.schema); c++ }
        // 兼容旧格式（editor/custom 双层结构）：映射到新三层结构
        if (d.editor && d.custom) {
          const cfg = {}
          if (d.editor.settings) {
            cfg.theme = d.editor.settings.theme || 'dark'
            cfg.fontSize = d.editor.settings.fontSize || 16
            cfg.labelColorMode = d.editor.settings.labelColor || d.editor.settings.labelColorMode || 'type'
          }
          if (d.editor.chapterCols) cfg.chapterCols = d.editor.chapterCols
          if (d.custom.labels) cfg.labels = d.custom.labels
          if (Object.keys(cfg).length > 0) { writeConfig(cfg); c++ }
          const sch = {}
          if (d.custom.templates) sch.templates = d.custom.templates
          if (d.custom.deletedTemplates) sch.deletedTemplates = d.custom.deletedTemplates
          if (d.custom.templateKeys) sch.templateKeys = d.custom.templateKeys
          if (d.custom.structs) sch.structs = d.custom.structs
          if (Object.keys(sch).length > 0) { writeSchema(sch); c++ }
        } else if (!d.config && !d.schema) {
          // 兼容旧版平铺格式的配置文件（含 v0.5 前的 storyeditor_* key）
          const oldKeys = {
            settings: 'storyeditor_settings', labels: 'storyeditor_labels',
            chapterCols: 'storyeditor_chapter_cols', templates: 'storyeditor_templates',
            deletedTemplates: 'storyeditor_deleted_templates', templateKeys: 'storyeditor_template_keys',
            structs: 'storyeditor_structs'
          }
          for (const [k, v] of Object.entries(d)) {
            if (k.startsWith('storyeditor_')) {
              localStorage.setItem(k, JSON.stringify(v)); c++
            }
          }
        }
        showAlert(`导入成功！已恢复 ${c} 项配置。`)
        Object.assign(settings, { ...defaults, ...loadSettings() })
        applyTheme(settings.theme)
        store._emit()
      } catch { showAlert('导入失败') }
    }; r.readAsText(f); inp.value = ''
  }; inp.click()
}

function doReset() {
  localStorage.removeItem('storyeditor_config')
  Object.assign(settings, { ...defaults })
  applyTheme(defaults.theme)
  document.documentElement.style.setProperty('--font-size-base', defaults.fontSize + 'px')
  document.documentElement.dataset.labelColor = defaults.labelColor
  writeConfig({ theme: defaults.theme, fontSize: defaults.fontSize, labelColorMode: defaults.labelColor })
}

function doLayoutReset() {
  emit('layout-reset')
}

// 挂载时应用当前主题
onMounted(() => { applyTheme(settings.theme) })
</script>
