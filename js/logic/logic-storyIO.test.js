// ==========================================
// logic-storyIO.test.js — JSON 导入 / 导出单测
// 覆盖：任意合法 JSON（含 null、空字符串、顶层数组/字符串）原样解析
// ==========================================
import { describe, it, expect } from 'vitest'
import { importJSON } from './logic-storyIO.js'

function makeFile(text) {
  return new File([text], 'sample.json', { type: 'application/json' })
}

describe('importJSON 只解析、不改造结构', () => {
  it('解析普通对象', async () => {
    const json = await importJSON(makeFile('{"meta":{"name":"章节"}}'))
    expect(json).toEqual({ meta: { name: '章节' } })
  })

  it('接受顶层 null', async () => {
    await expect(importJSON(makeFile('null'))).resolves.toBeNull()
  })

  it('接受顶层字符串与空字符串', async () => {
    await expect(importJSON(makeFile('"顶层字符串"'))).resolves.toBe('顶层字符串')
    await expect(importJSON(makeFile('""'))).resolves.toBe('')
  })

  it('接受顶层数组', async () => {
    await expect(importJSON(makeFile('[{}, null, ""]'))).resolves.toEqual([{}, null, ''])
  })

  it('非法 JSON 仍然明确报错', async () => {
    await expect(importJSON(makeFile('{ 非法'))).rejects.toThrow('JSON 格式解析失败')
  })
})
