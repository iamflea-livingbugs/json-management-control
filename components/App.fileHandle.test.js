// ==========================================
// App.fileHandle.test.js — 保存写错文件的回归测试
// 场景：导入 A.json → 新建空白 / 导入其他文件 / 另存为
// 断言：文件句柄必须与当前文档一致，保存绝不能写回上一个文件
// ==========================================
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import App from './App.vue'
import {
  setCurrentFileHandle, clearCurrentFileHandle, getCurrentFileHandle
} from '../js/logic/logic-localFile.js'

function makeHandle(name = 'A.json', content = '{"meta":{"name":"A"}}') {
  const written = []
  return {
    name,
    written,
    async getFile() {
      return { name, text: async () => content }
    },
    async queryPermission() { return 'granted' },
    async createWritable() {
      return {
        write: async (data) => { written.push(data) },
        close: async () => {}
      }
    }
  }
}

/** 点击「新建 JSON」→ 选择空白文档 */
async function createBlankDocument(wrapper) {
  await wrapper.find('#btn-add-node').trigger('click')
  await flushPromises()
  const cards = document.body.querySelectorAll('.create-choice-card')
  expect(cards.length).toBeGreaterThan(0)
  cards[0].click()
  await flushPromises()
}

beforeEach(async () => {
  localStorage.clear()
  clearCurrentFileHandle()
  delete window.showOpenFilePicker
  delete window.showSaveFilePicker
  setActivePinia(createPinia())
})

afterEach(() => {
  clearCurrentFileHandle()
  document.body.innerHTML = ''
})

describe('文件句柄与当前文档一致', () => {
  it('回归：导入 A.json 后新建空白文档，保存不得写回 A.json', async () => {
    const handleA = makeHandle('A.json')
    setCurrentFileHandle(handleA)

    const wrapper = mount(App, { global: { plugins: [createPinia()] } })
    await flushPromises()

    await createBlankDocument(wrapper)
    expect(getCurrentFileHandle()).toBeNull()

    await wrapper.find('#btn-save').trigger('click')
    await flushPromises()

    // 关键：A.json 一个字节都不应被写入
    expect(handleA.written).toHaveLength(0)
    // 并给出明确提示（未关联本地文件）
    expect(document.body.textContent).toContain('当前未关联本地文件')

    wrapper.unmount()
  })

  it('导入新文件后句柄切换到新文件', async () => {
    const handleA = makeHandle('A.json')
    const handleB = makeHandle('B.json', '{"meta":{"name":"B"}}')
    setCurrentFileHandle(handleA)
    window.showOpenFilePicker = vi.fn().mockResolvedValue([handleB])

    const wrapper = mount(App, { global: { plugins: [createPinia()] } })
    await flushPromises()

    await wrapper.find('#btn-import').trigger('click')
    await flushPromises()

    expect(getCurrentFileHandle()).toBe(handleB)
    expect(wrapper.find('#curjson-name').element.value).toBe('B')

    await wrapper.find('#btn-save').trigger('click')
    await flushPromises()
    expect(handleB.written.length).toBe(1)
    expect(handleA.written).toHaveLength(0)

    wrapper.unmount()
  })

  it('另存为后句柄指向新文件，后续保存写新文件', async () => {
    const handleA = makeHandle('A.json')
    const handleC = makeHandle('C.json')
    setCurrentFileHandle(handleA)
    window.showOpenFilePicker = vi.fn()
    window.showSaveFilePicker = vi.fn().mockResolvedValue(handleC)

    const wrapper = mount(App, { global: { plugins: [createPinia()] } })
    await flushPromises()

    await wrapper.find('#btn-save-as').trigger('click')
    await flushPromises()
    expect(getCurrentFileHandle()).toBe(handleC)

    await wrapper.find('#btn-save').trigger('click')
    await flushPromises()
    // 另存为写一次，随后「保存」再写一次，两次都写新文件 C
    expect(handleC.written.length).toBe(2)
    expect(handleA.written).toHaveLength(0)

    wrapper.unmount()
  })

  it('新建空白后另存为，句柄绑定新文档', async () => {
    const handleA = makeHandle('A.json')
    const handleC = makeHandle('C.json')
    setCurrentFileHandle(handleA)
    window.showOpenFilePicker = vi.fn()
    window.showSaveFilePicker = vi.fn().mockResolvedValue(handleC)

    const wrapper = mount(App, { global: { plugins: [createPinia()] } })
    await flushPromises()

    await createBlankDocument(wrapper)
    await wrapper.find('#btn-save-as').trigger('click')
    await flushPromises()

    expect(getCurrentFileHandle()).toBe(handleC)
    // 另存内容应为空白文档，而不是 A 的内容
    expect(handleC.written[0]).toBe('{}')
    expect(handleA.written).toHaveLength(0)

    wrapper.unmount()
  })
})
