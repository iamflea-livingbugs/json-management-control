import { beforeEach, it, expect } from 'vitest'
import { saveStructs, addStructField, removeStructField, deleteStruct, createNodeFromTemplate, saveTemplate } from './logic-storyTypes.js'
import { loadBatchRules, saveBatchRule, deleteBatchRule } from './logic-batchRules.js'
import { createPinia, setActivePinia } from 'pinia'
import { useStoryStore } from '../../stores/storyStore.js'
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
it('旧结构配置增删不再隐式修改文档，模板创建不隐式同步', () => {
  const doc = { id: 1, old: 'keep' }
  saveStructs([{ id: 'test', match: { type: 'struct', marker: 'id' }, fields: ['old'] }])
  addStructField('test', 'new', doc)
  removeStructField('test', 'old', doc)
  saveTemplate('sample', { id: 1 })
  expect(createNodeFromTemplate('sample')).toEqual({ id: 1 })
  deleteStruct('test', doc)
  expect(doc).toEqual({ id: 1, old: 'keep' })
})
it('新规则保存删除不修改文档或通知，旧规则可显式转换且保留', () => {
  const store = useStoryStore()
  store.newCurJson({ id: 1 })
  const version = store.dataVersion
  saveStructs([{ id: 'old', label: '旧规则', match: { type: 'struct', marker: 'id' }, fields: ['text'] }])
  const rules = loadBatchRules()
  expect(rules[0].request.operations).toEqual([{ type: 'addMissing', field: 'text', value: '' }])
  saveBatchRule({ id: 'new', name: '新规则', request: rules[0].request })
  deleteBatchRule('new')
  expect(loadBatchRules()).toHaveLength(1)
  expect(store.curJson).toEqual({ id: 1 })
  expect(store.dataVersion).toBe(version)
})
it('store 仅确认应用后一次提交；失败不通知且过期拒绝', () => {
  const store = useStoryStore()
  store.newCurJson({ id: 1, old: 2 })
  const req = { scope: { type: 'document' }, filter: { type: 'hasField', field: 'id' }, operations: [{ type: 'remove', field: 'old' }] }
  const plan = store.previewBatchFields(req)
  const version = store.dataVersion
  expect(() => store.applyBatchFields(plan)).toThrow()
  expect(store.dataVersion).toBe(version)
  store.applyBatchFields(plan, { confirmRemove: true })
  expect(store.dataVersion).toBe(version + 1)
  expect(store.curJson).toEqual({ id: 1 })
  expect(() => store.applyBatchFields(plan, { confirmRemove: true })).toThrow(/过期/)
})
