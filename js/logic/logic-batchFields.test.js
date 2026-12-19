// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { planBatchFields, applyBatchFields } from './logic-batchFields.js'

const request = (overrides = {}) => ({ scope: { type: 'document' }, filter: { type: 'hasField', field: 'id' }, operations: [{ type: 'addMissing', field: 'value', value: { nested: [] } }], ...overrides })

describe('批量字段纯核心', () => {
  it('预览真实命中与路径，只补缺失，输入与默认值不变', () => {
    const doc = { rows: [{ id: 1 }, { id: 2, value: null }, { id: 3, value: false }, { id: 4, value: 0 }, { id: 5, value: '' }] }
    const before = JSON.stringify(doc)
    const req = request()
    const plan = planBatchFields(doc, req)
    expect(plan.matchedPaths).toHaveLength(5)
    expect(plan.changes).toEqual([{ type: 'addMissing', path: ['rows', '0', 'value'], value: { nested: [] } }])
    const result = applyBatchFields(doc, JSON.parse(JSON.stringify(plan)))
    expect(JSON.stringify(doc)).toBe(before)
    expect(result.rows.slice(1)).toEqual(doc.rows.slice(1))
    result.rows[0].value.nested.push(1)
    expect(req.operations[0].value.nested).toEqual([])
  })
  it('当前路径仅遍历子树，路径筛选使用绝对路径段及通配符', () => {
    const doc = { a: [{ id: 1 }], b: [{ id: 2 }] }
    const plan = planBatchFields(doc, request({ scope: { type: 'current', path: ['a'] }, filter: { type: 'path', pattern: ['*', '*'] } }))
    expect(plan.matchedPaths).toEqual([['a', '0']])
    expect(() => planBatchFields(doc, request({ scope: { type: 'current', path: ['missing'] } }))).toThrow()
  })
  it('删除预览原值，必须明确确认；嵌套删除不会部分失败', () => {
    const doc = { id: 1, value: { id: 2, value: 3 } }
    const plan = planBatchFields(doc, request({ operations: [{ type: 'remove', field: 'value' }] }))
    expect(plan.changes).toHaveLength(2)
    expect(plan.changes[0].value).toEqual(doc.value)
    expect(() => applyBatchFields(doc, plan)).toThrow(/确认/)
    expect(applyBatchFields(doc, plan, { confirmRemove: true })).toEqual({ id: 1 })
    expect(doc.value.value).toBe(3)
  })
  it('点号、斜杠、空键和原型键均作为普通自有 JSON 键处理', () => {
    const doc = JSON.parse('{"a.b/~":{"id":1},"__proto__":{"id":2}}')
    const plan = planBatchFields(doc, request({ operations: [{ type: 'addMissing', field: '__proto__', value: { safe: true } }, { type: 'addMissing', field: '', value: 0 }] }))
    const result = applyBatchFields(doc, plan)
    expect(Object.hasOwn(result['a.b/~'], '__proto__')).toBe(true)
    expect(result['a.b/~']['']).toBe(0)
    expect({}.safe).toBeUndefined()
    expect(plan.changes[0].path).toEqual(['a.b/~', '__proto__'])
  })
  it('过期或被篡改的计划拒绝且不修改任何输入', () => {
    const doc = { id: 1 }
    const plan = planBatchFields(doc, request())
    expect(() => applyBatchFields({ id: 2 }, plan)).toThrow(/过期/)
    plan.changes.push({ type: 'remove', path: ['id'], value: 1 })
    expect(() => applyBatchFields(doc, plan, { confirmRemove: true })).toThrow()
    expect(doc).toEqual({ id: 1 })
  })
  it('非法 JSON 默认值和重复字段操作在规划时拒绝', () => {
    for (const value of [undefined, NaN, Infinity, new Date(), () => {}]) {
      expect(() => planBatchFields({}, request({ operations: [{ type: 'addMissing', field: 'x', value }] }))).toThrow()
    }
    expect(() => planBatchFields({}, request({ operations: [{ type: 'remove', field: 'x' }, { type: 'addMissing', field: 'x', value: 1 }] }))).toThrow()
  })
})
