// ==========================================
// logic-lossless-json.test.js — 大整数无损往返回归测试
// 覆盖：超 2^53 整数、负数、小数、科学计数法、嵌套位置、普通数字类型
// ==========================================
import { describe, it, expect, beforeEach } from 'vitest'
import { parseLosslessText, stringifyLossless } from './logic-lossless-json.js'
import { importJSONLossless } from './logic-storyIO.js'

/** 解析文本并原样导出（4 空格缩进） */
function roundTrip(text) {
  const { value, rawNumbers } = parseLosslessText(text)
  return { value, text: stringifyLossless(value, rawNumbers) }
}

describe('parseLosslessText / stringifyLossless 无损往返', () => {
  it('超过 2^53 的整数：导出仍是原始字面量', () => {
    const { value, text } = roundTrip('{"n":12345678901234567890}')
    expect(text).toBe('{\n    "n": 12345678901234567890\n}')
    // 内存里仍是 number，结构类型不变
    expect(typeof value.n).toBe('number')
  })

  it('负数大整数保持符号与精度', () => {
    const { value, text } = roundTrip('{"n":-98765432109876543210}')
    expect(text).toBe('{\n    "n": -98765432109876543210\n}')
    expect(typeof value.n).toBe('number')
  })

  it('高精度小数不丢尾数', () => {
    const raw = '0.123456789012345678901234567890'
    const { text } = roundTrip(`{"n":${raw}}`)
    expect(text).toBe(`{\n    "n": ${raw}\n}`)
  })

  it('科学计数法：数值等价，精度丢失时保留原始字面量', () => {
    // 1.25e-7 是精确可表示值，导出按 JS 规范形式即可
    const normal = roundTrip('{"n":1.25e-7}')
    expect(Number(JSON.parse(normal.text).n)).toBe(1.25e-7)

    // 超出双精度有效位的科学计数法必须原样保留
    const lossy = roundTrip('{"n":1.234567890123456789e+30}')
    expect(lossy.text).toBe('{\n    "n": 1.234567890123456789e+30\n}')
  })

  it('嵌套位置（数组套对象）也不丢精度', () => {
    const { text } = roundTrip('{"content":[{"id":9007199254740993},{"id":-9007199254740993}]}')
    expect(text).toBe('{\n    "content": [\n        {\n            "id": 9007199254740993\n        },\n        {\n            "id": -9007199254740993\n        }\n    ]\n}')
  })

  it('普通数字仍是 number，输出与 JSON.stringify 一致', () => {
    const { value, text } = roundTrip('{"a":42,"b":3.14,"c":true,"d":"文本"}')
    expect(typeof value.a).toBe('number')
    expect(typeof value.b).toBe('number')
    expect(text).toBe(JSON.stringify({ a: 42, b: 3.14, c: true, d: '文本' }, null, 4))
  })

  it('重复出现的大整数按各自路径分别保留', () => {
    const { text } = roundTrip('{"a":12345678901234567890,"b":{"a":12345678901234567890}}')
    expect(text.match(/12345678901234567890/g)).toHaveLength(2)
  })

  it('非法 JSON 与 JSON.parse 一样抛错', () => {
    expect(() => parseLosslessText('{ 非法')).toThrow()
  })
})

describe('importJSONLossless', () => {
  it('返回解析值与原始数字字面量映射', async () => {
    const file = new File(['{"n":12345678901234567890}'], 'big.json', { type: 'application/json' })
    const { json, rawNumbers } = await importJSONLossless(file)
    expect(typeof json.n).toBe('number')
    expect(stringifyLossless(json, rawNumbers)).toBe('{\n    "n": 12345678901234567890\n}')
  })
})
