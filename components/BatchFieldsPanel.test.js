import { beforeEach, afterEach, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import BatchFieldsPanel from './BatchFieldsPanel.vue'
import { useStoryStore } from '../stores/storyStore.js'
import { saveBatchRule } from '../js/logic/logic-batchRules.js'
let wrapper
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
afterEach(() => { wrapper?.unmount() })
function open() { wrapper = mount(BatchFieldsPanel, { props: { visible: true }, global: { stubs: { teleport: true } } }); return wrapper }
it('真实面板：预览不写入，确认后补字段，编辑操作清除旧计划', async () => {
  const store = useStoryStore(); store.newCurJson({ id: 1 })
  open()
  await wrapper.get('[aria-label="目标字段"]').setValue('new')
  await wrapper.get('[aria-label="JSON 默认值"]').setValue('42')
  await wrapper.get('[data-test="preview"]').trigger('click')
  expect(wrapper.text()).toContain('命中 1 个对象 / 1 项变更')
  expect(store.curJson).toEqual({ id: 1 })
  await wrapper.get('[data-test="apply"]').trigger('click')
  expect(store.curJson).toEqual({ id: 1, new: 42 })
  await wrapper.get('[data-test="preview"]').trigger('click')
  await wrapper.get('[aria-label="目标字段"]').setValue('other')
  expect(wrapper.find('[data-test="apply"]').exists()).toBe(false)
})
it('删除必须勾选确认，文档改变后预览失效', async () => {
  const store = useStoryStore(); store.newCurJson({ id: 1, old: false })
  open()
  await wrapper.get('[aria-label="操作"]').setValue('remove')
  await wrapper.get('[aria-label="目标字段"]').setValue('old')
  await wrapper.get('[data-test="preview"]').trigger('click')
  expect(wrapper.get('[data-test="apply"]').element.disabled).toBe(true)
  await wrapper.get('[data-test="confirm-remove"]').setValue(true)
  await wrapper.get('[data-test="apply"]').trigger('click')
  expect(store.curJson).toEqual({ id: 1 })
  await wrapper.get('[data-test="preview"]').trigger('click')
  store.setByPath(['x'], 1)
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toContain('计划已过期')
})
it('加载已保存规则不把 null 默认值替换为空字符串', async () => {
  const store = useStoryStore(); store.newCurJson({ id: 1 })
  saveBatchRule({ id: 'null-rule', name: 'null default', request: { scope: { type: 'document' }, filter: { type: 'hasField', field: 'id' }, operations: [{ type: 'addMissing', field: 'x', value: null }] } })
  open()
  await wrapper.findAll('select')[0].setValue('null-rule')
  expect(wrapper.get('[aria-label="JSON 默认值"]').element.value).toBe('null')
  await wrapper.get('[data-test="preview"]').trigger('click')
  await wrapper.get('[data-test="apply"]').trigger('click')
  expect(store.curJson.x).toBeNull()
})
