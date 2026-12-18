<template>
  <div class="editor-tab-panel" id="panel-form">
    <div class="editor-header">
      <h3>{{ pathLabel }}</h3>
      <span v-if="entries.length > 0" class="editor-header-meta">{{ isArray ? '数组' : '对象' }} · {{ entries.length }} 项</span>
    </div>

    <!-- null / undefined -->
    <div v-if="currentValue === null || currentValue === undefined" class="empty-hint">null</div>

    <!-- 原始值（非对象） -->
    <div v-else-if="typeof currentValue !== 'object'" class="field-row">
      <label class="field-label">值</label>
      <input class="my-input my-form-simple-value" :value="String(currentValue)"
        @change="(e) => updateRootValue(e.target.value)" />
    </div>

    <!-- 对象/数组 -->
    <template v-else>
      <div class="editor-fields" :key="'fields-' + renderKey">
        <FormField v-for="(entry, idx) in entries" :key="entry.key + '-' + idx + '-' + renderKey" :key-name="entry.key"
          :value="entry.value" :parent-path="currentPath" />
      </div>

      <!-- 添加按钮（数组/对象共用） -->
      <div class="array-add-bar">
        <select v-model="addType" class="my-input-sm array-add-type">
          <option v-for="opt in addOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
        <button class="my-btn my-btn-sm my-btn-create" @click="addItem">＋ 添加</button>
        <button class="my-btn my-btn-sm my-btn-jump" @click="addByTemplate">+ 按模板添加</button>
      </div>


      <!-- 选项编辑器 -->
      <div v-if="showOptions" class="editor-options">
        <OptionsEditor :node="currentValue" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useStoryStore } from '../../../../stores/storyStore.js'
import { showTemplatePicker } from '../../../base_reusable/useCreateDialog.js'
import FormField from './FormField.vue'
import OptionsEditor from './OptionsEditor.vue'

const storyStore = useStoryStore()

// 强制刷新 key：数据版本变化时手动触发表单重新渲染
const renderKey = ref(0)
watch(() => storyStore.dataVersion, () => { renderKey.value++ })

const currentPath = computed(() => storyStore.currentPath || [])
const currentValue = computed(() => {
  renderKey.value // 追踪版本变化，强制重算
  if (currentPath.value.length === 0) return storyStore.curJson
  return storyStore.getByPath(currentPath.value)
})

const pathLabel = computed(() => {
  const p = currentPath.value
  return p.length === 0 ? '(root)' : p.join(' → ')
})

// ---- 遍历字段 ----
const isArray = computed(() => Array.isArray(currentValue.value))
const entries = computed(() => {
  const val = currentValue.value
  if (!val || typeof val !== 'object') return []
  if (Array.isArray(val)) {
    return val.map((item, i) => ({ key: String(i), value: item }))
  }
  return Object.entries(val).map(([k, v]) => ({ key: k, value: v }))
})

// ---- 添加类型选项（数组/对象共用）----
const addType = ref('object')
const addOptions = computed(() => {
  const pStr = currentPath.value.join('.')
  const isContent = currentPath.value.length === 1 && currentPath.value[0] === 'content'
  const isOptions = pStr.includes('options')
  const isActions = pStr.includes('actions')

  const opts = []
  if (isContent) opts.push({ value: 'content', label: '对话节点(content模板)' })
  if (isOptions) opts.push({ value: 'option', label: '选项(option模板)' })
  if (isActions) opts.push({ value: 'action', label: '动作(action模板)' })
  opts.push({ value: 'object', label: '空对象 {}' })
  opts.push({ value: 'string', label: '字符串 ""' })
  opts.push({ value: 'number', label: '数字 0' })
  opts.push({ value: 'array', label: '空数组 []' })
  return opts
})

/** 统一添加：数组 push，对象自动生成新 key */
function addItem() {
  const selected = addType.value
  const parent = storyStore.getByPath(currentPath.value)
  if (!parent) return

  // 模板类型 → 委托给 store 的模板方法
  if (selected === 'content' || selected === 'option' || selected === 'action') {
    if (Array.isArray(parent)) {
      storyStore.addArrayItem(currentPath.value)
    } else {
      storyStore.addNode(selected, currentPath.value)
    }
    return
  }

  // 基本类型
  let item
  switch (selected) {
    case 'string': item = ''; break
    case 'number': item = 0; break
    case 'array': item = []; break
    default: item = {}
  }

  if (Array.isArray(parent)) {
    // 追加到数组末尾
    const idx = parent.length
    storyStore.setByPath([...currentPath.value, String(idx)], item)
  } else if (typeof parent === 'object') {
    let newKey = 'new_key'
    let i = 1
    while (newKey in parent) newKey = 'new_key_' + i++
    storyStore.setByPath([...currentPath.value, newKey], item)
  }
}

/** 按模板添加：弹窗选模板后创建节点 */
async function addByTemplate() {
  const ctx = await showTemplatePicker()
  if (!ctx) return
  storyStore.addNode(ctx, currentPath.value)
}

function updateRootValue(val) {
  // 空路径表示编辑整个 JSON 根节点（顶层原始值），setByPath 支持空路径直接写根
  storyStore.setByPath([...currentPath.value], val)
}

// ---- 选项编辑器 ----
const showOptions = computed(() => {
  const p = currentPath.value
  const val = currentValue.value
  return p.length === 2 && p[0] === 'content' && val && val.options
})
</script>
