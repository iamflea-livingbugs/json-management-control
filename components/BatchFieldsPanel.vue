<template>
  <Modal :visible="visible" title="批量字段" width="900px" @update:visible="$emit('update:visible', $event)">
    <div class="batch-fields">
      <p>只处理匹配的对象，不覆盖已有字段。保存或删除规则不会改变文档；所有变更须预览并确认。</p>
      <div class="batch-row">
        <label>规则 <select v-model="selectedRule" class="my-input" @change="loadRule"><option value="">新规则</option><option v-for="rule in rules" :key="rule.id" :value="rule.id">{{ rule.name }}{{ rule.legacy ? '（旧配置，只读）' : '' }}</option></select></label>
        <label>规则名称 <input v-model="ruleName" class="my-input" /></label>
        <button class="my-btn" @click="saveRule">保存规则</button>
        <button class="my-btn" :disabled="!selectedRule || selectedRule.startsWith('legacy:')" @click="removeRule">删除规则</button>
      </div>
      <p v-if="selectedRule.startsWith('legacy:')">旧定义保留不变：包含标记字段筛选，或原点分隔路径转换为路径段；默认值为空字符串。保存将创建新规则，不再自动同步。</p>
      <div class="batch-row">
        <label>范围 <select v-model="scope" class="my-input"><option value="current">当前路径及子树</option><option value="document">整文档</option></select></label>
        <code>当前路径 {{ JSON.stringify(store.currentPath) }}</code>
        <label>筛选 <select v-model="filterType" class="my-input"><option value="hasField">包含字段（自有键）</option><option value="path">路径模式</option></select></label>
        <label v-if="filterType === 'hasField'">字段名 <input v-model="filterField" class="my-input" /></label>
        <label v-else>绝对路径段 JSON <input v-model="pattern" class="my-input" /></label>
      </div>
      <p v-if="filterType === 'path'">例如 ["content", "*"]；* 匹配单段，** 匹配任意层。点号和斜杠保留为键的一部分，[] 表示根对象。</p>
      <div v-for="(op, index) in operations" :key="index" class="batch-row">
        <select v-model="op.type" aria-label="操作" class="my-input"><option value="addMissing">补充缺失字段</option><option value="remove">删除字段</option></select>
        <input v-model="op.field" aria-label="目标字段" class="my-input" placeholder="字段名（允许空键）" />
        <input v-if="op.type === 'addMissing'" v-model="op.json" aria-label="JSON 默认值" class="my-input" placeholder="JSON 默认值" />
        <button class="my-btn" :disabled="operations.length === 1" @click="operations.splice(index, 1)">移除此操作</button>
      </div>
      <button class="my-btn" @click="operations.push({ type: 'addMissing', field: '', json: JSON.stringify('') })">添加操作</button>
      <button class="my-btn my-btn-primary" data-test="preview" @click="preview">生成预览</button>
      <p v-if="message" role="status">{{ message }}</p>
      <section v-if="previewResult">
        <h3>命中 {{ previewResult.plan.matchedPaths.length }} 个对象 / {{ previewResult.plan.changes.length }} 项变更</h3>
        <p v-if="stale" role="alert">计划已过期，请重新预览。</p>
        <details><summary>全部命中路径</summary><pre>{{ JSON.stringify(previewResult.plan.matchedPaths, null, 2) }}</pre></details>
        <div class="batch-preview"><table><thead><tr><th>操作</th><th>路径（JSON 段数组）</th><th>新增值 / 删除前值</th></tr></thead><tbody><tr v-for="(change, index) in previewResult.plan.changes" :key="index"><td>{{ change.type === 'remove' ? '删除' : '新增' }}</td><td><code>{{ JSON.stringify(change.path) }}</code></td><td><code>{{ JSON.stringify(change.value) }}</code></td></tr></tbody></table></div>
        <label v-if="hasRemoval"><input v-model="confirmRemove" type="checkbox" data-test="confirm-remove" /> 我确认删除预览中列出的字段及其值</label>
        <button class="my-btn my-btn-primary" data-test="apply" :disabled="stale || !previewResult.plan.changes.length || (hasRemoval && !confirmRemove)" @click="apply">确认应用以上变更</button>
      </section>
    </div>
  </Modal>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import Modal from './base/Modal.vue'
import { useStoryStore } from '../stores/storyStore.js'
import { loadBatchRules, saveBatchRule, deleteBatchRule } from '../js/logic/logic-batchRules.js'
const props = defineProps({ visible: Boolean })
defineEmits(['update:visible'])
const store = useStoryStore()
const scope = ref('current'), filterType = ref('hasField'), filterField = ref('id'), pattern = ref('["content", "*"]')
const operations = ref([{ type: 'addMissing', field: '', json: '""' }])
const rules = ref([]), selectedRule = ref(''), ruleName = ref('')
const previewResult = ref(null), confirmRemove = ref(false), message = ref('')
const stale = computed(() => previewResult.value && previewResult.value.dataVersion !== store.dataVersion)
const hasRemoval = computed(() => previewResult.value?.plan.changes.some(c => c.type === 'remove'))
watch(() => props.visible, () => { rules.value = loadBatchRules(); invalidate() }, { immediate: true })
watch([scope, filterType, filterField, pattern, operations], invalidate, { deep: true, flush: 'sync' })
function invalidate() { previewResult.value = null; confirmRemove.value = false; message.value = '' }
function request() {
  return {
    scope: scope.value === 'document' ? { type: 'document' } : { type: 'current', path: [...store.currentPath] },
    filter: filterType.value === 'hasField' ? { type: 'hasField', field: filterField.value } : { type: 'path', pattern: JSON.parse(pattern.value) },
    operations: operations.value.map(op => op.type === 'remove' ? { type: op.type, field: op.field } : { type: op.type, field: op.field, value: JSON.parse(op.json) })
  }
}
function attempt(fn) { try { fn() } catch (error) { message.value = error.message } }
function preview() { invalidate(); attempt(() => { previewResult.value = store.previewBatchFields(request()) }) }
function apply() { attempt(() => { store.applyBatchFields(previewResult.value, { confirmRemove: confirmRemove.value }); invalidate(); message.value = '已应用批量字段变更。' }) }
function loadRule() {
  invalidate()
  const rule = rules.value.find(r => r.id === selectedRule.value)
  if (!rule) { ruleName.value = ''; return }
  ruleName.value = rule.name
  const r = rule.request
  scope.value = r.scope.type
  filterType.value = r.filter.type
  filterField.value = r.filter.field ?? ''
  pattern.value = JSON.stringify(r.filter.pattern || [])
  operations.value = r.operations.map(op => ({ type: op.type, field: op.field, json: op.type === 'addMissing' ? JSON.stringify(op.value) : '""' }))
}
function saveRule() {
  attempt(() => {
    const id = selectedRule.value && !selectedRule.value.startsWith('legacy:') ? selectedRule.value : crypto.randomUUID()
    saveBatchRule({ id, name: ruleName.value, request: request() })
    rules.value = loadBatchRules(); selectedRule.value = id; message.value = '规则已保存，文档未修改。'
  })
}
function removeRule() { attempt(() => { deleteBatchRule(selectedRule.value); rules.value = loadBatchRules(); selectedRule.value = ''; message.value = '规则已删除，文档未修改。' }) }
</script>

<style scoped>
.batch-fields { display: grid; gap: 12px; }
.batch-fields p { margin: 0; color: var(--text-dim); }
.batch-row { display: flex; align-items: end; flex-wrap: wrap; gap: 8px; }
.batch-row label { display: grid; gap: 4px; }
.batch-row .my-input { max-width: 250px; }
.batch-preview { max-height: 300px; overflow: auto; margin: 12px 0; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 6px; text-align: left; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
pre { max-height: 180px; overflow: auto; }
</style>
