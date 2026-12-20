// ==========================================
// logic-autoSave.test.js — 自动保存兜底回归测试
// 覆盖：编辑后 10 秒内刷新立即写盘、防抖写盘、心跳兜底、恢复数据
// ==========================================
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  start, notifyChange, hasSavedDocument, getSavedDocument, discardSavedDocument
} from './logic-autoSave.js'
import { DOCUMENT_KEY } from './logic-migration.js'

/**
 * 构造最小 store 桩：dataVersion 是 Pinia setup store 真实暴露的字段。
 * 修复前逻辑读取不存在的 _dataVersion，所有版本比较都失效。
 */
function makeStore(data = {}) {
  return { curJson: data, dataVersion: 0, rawNumbers: new Map() }
}

function readSaved() {
  const raw = localStorage.getItem(DOCUMENT_KEY)
  return raw ? JSON.parse(raw) : null
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  discardSavedDocument()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('编辑后保存', () => {
  it('回归：编辑后 10 秒内刷新（beforeunload）立即写入 localStorage', () => {
    const store = makeStore({ a: 1 })
    start(store)

    // 模拟一次真实编辑
    store.curJson = { a: 2 }
    store.dataVersion++

    // 防抖还没到 10 秒就刷新页面
    window.dispatchEvent(new Event('beforeunload'))

    const saved = readSaved()
    expect(saved).not.toBeNull()
    expect(saved.data).toEqual({ a: 2 })
  })

  it('防抖 10 秒后写入 localStorage', () => {
    const store = makeStore({ a: 1 })
    start(store)

    store.curJson = { a: 3 }
    store.dataVersion++
    notifyChange()

    expect(readSaved()).toBeNull()
    vi.advanceTimersByTime(10000)

    expect(readSaved().data).toEqual({ a: 3 })
  })

  it('心跳 60 秒兜底：未触发防抖也能补写', () => {
    const store = makeStore({ a: 1 })
    start(store)

    store.curJson = { a: 4 }
    store.dataVersion++
    vi.advanceTimersByTime(60000)

    expect(readSaved().data).toEqual({ a: 4 })
  })

  it('刷新后可读回并识别为待恢复文档', () => {
    const store = makeStore({ a: 1 })
    start(store)

    store.curJson = { meta: { name: '编辑后' }, content: [{ id: '0' }] }
    store.dataVersion++
    window.dispatchEvent(new Event('beforeunload'))

    expect(hasSavedDocument()).toBe(true)
    const saved = getSavedDocument()
    expect(saved.data).toEqual({ meta: { name: '编辑后' }, content: [{ id: '0' }] })
    expect(saved.meta.fileName).toBeTruthy()
    expect(saved.meta.displayTime).toBeTruthy()
  })
})
