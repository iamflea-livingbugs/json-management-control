// ==========================================
// storyStore.lossless.test.js — 大整数经 Store 的无损往返回归测试
// 覆盖：导入保留原始字面量、导出还原、类型不变、撤销重做不受影响
// ==========================================
import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useStoryStore } from './storyStore.js'
import { parseLosslessText } from '../js/logic/logic-lossless-json.js'

function load(store, text) {
  const { value, rawNumbers } = parseLosslessText(text)
  store.loadCurJson(value, rawNumbers)
  return value
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('store 无损数字导出', () => {
  it('导入大整数后 toRawJSONText 仍输出原始字面量', () => {
    const store = useStoryStore()
    load(store, '{"content":[{"id":12345678901234567890}]}')
    expect(typeof store.curJson.content[0].id).toBe('number')
    expect(store.toRawJSONText()).toBe('{\n    "content": [\n        {\n            "id": 12345678901234567890\n        }\n    ]\n}')
  })

  it('普通数字仍按 number 导出', () => {
    const store = useStoryStore()
    load(store, '{"n":42,"pi":3.14}')
    expect(store.toRawJSONText()).toBe('{\n    "n": 42,\n    "pi": 3.14\n}')
  })

  it('编辑其他字段后，未改动的大整数仍然精确', () => {
    const store = useStoryStore()
    load(store, '{"n":12345678901234567890,"name":"旧"}')
    store.setByPath(['name'], '新')
    expect(store.toRawJSONText()).toContain('12345678901234567890')
    expect(store.toRawJSONText()).toContain('"新"')
  })

  it('撤销/重做后大整数导出仍精确', () => {
    const store = useStoryStore()
    load(store, '{"n":12345678901234567890}')
    store.setByPath(['n'], 1)
    expect(store.toRawJSONText()).toContain('"n": 1')

    expect(store.undo()).toBe(true)
    expect(store.toRawJSONText()).toContain('12345678901234567890')

    expect(store.redo()).toBe(true)
    expect(store.toRawJSONText()).toContain('"n": 1')
  })

  it('新建文档后清空保留字面量，不会串到新文档', () => {
    const store = useStoryStore()
    load(store, '{"n":12345678901234567890}')
    store.newCurJson({})
    expect(store.toRawJSONText()).toBe('{}')
  })

  it('表单数值编辑可保留用户输入的精确字面量', () => {
    const store = useStoryStore()
    load(store, '{"n":1}')
    store.setByPath(['n'], Number('12345678901234567890'))
    store.setNumberLiteral(['n'], '12345678901234567890')
    expect(store.toRawJSONText()).toBe('{\n    "n": 12345678901234567890\n}')
    expect(store.getNumberLiteral(['n'])).toBe('12345678901234567890')
  })
})
