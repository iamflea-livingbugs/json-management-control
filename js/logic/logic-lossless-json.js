// ==========================================
// logic-lossless-json.js — 无损 JSON 数字解析 / 序列化
// 纯逻辑层，不依赖 UI
//
// 背景：JSON.parse 把数字转成 IEEE-754 双精度，超过 2^53 的整数
// 或有效位过多的小数会被静默改写。这里不改内存中的数据类型
// （普通数字仍是 number、结构仍是对象/数组），而是在解析时记录
// 「失去精度的原始字面量」，导出时若该路径的值没有被改动，
// 就写回原始字面量，实现无损往返。
// ==========================================

// 路径编码分隔符：用不可能出现在 JSON 键里的控制字符
const PATH_SEP = '\u0000'

/** 把路径数组编码为 Map 的键（转义反斜杠与分隔符，避免键名碰撞） */
export function encodePath(path) {
    return (path || [])
        .map(seg => String(seg).replace(/\\/g, '\\\\').replace(/\u0000/g, '\\0'))
        .join(PATH_SEP)
}

/** 把子树的相对路径拼到父路径后面 */
export function joinRawPath(prefixPath, subKey) {
    if (!prefixPath || prefixPath.length === 0) return subKey
    return encodePath(prefixPath) + PATH_SEP + subKey
}

/** 是否为合法的 JSON 数字字面量（用于表单输入校验） */
export function isJsonNumberLiteral(str) {
    return typeof str === 'string' && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(str.trim())
}

/**
 * 把数字字面量归一化为不带指数、无多余前导/末尾零的十进制字符串。
 * 用于判断「原始字面量」与「双精度值」是否等价：
 * 等价说明没有丢精度，无需保留原始字面量。
 */
function canonicalNumber(str) {
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(String(str).trim())
    if (!m) return null
    const sign = m[1] === '-' ? '-' : ''
    const intPart = m[2] || ''
    const fracPart = m[3] || ''
    if (!intPart && !fracPart) return null

    let digits = intPart + fracPart
    let point = intPart.length + (m[4] ? parseInt(m[4], 10) : 0)

    // 去掉前导零，同时修正小数点位置
    let lead = 0
    while (lead < digits.length && digits[lead] === '0') lead++
    if (lead === digits.length) return sign ? '-0' : '0'
    digits = digits.slice(lead)
    point -= lead

    // 去掉小数部分末尾的零
    let end = digits.length
    while (end > point && digits[end - 1] === '0') end--
    digits = digits.slice(0, end)

    let out
    if (point <= 0) out = '0.' + '0'.repeat(-point) + digits
    else if (point >= digits.length) out = digits + '0'.repeat(point - digits.length)
    else out = digits.slice(0, point) + '.' + digits.slice(point)

    out = out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    return sign + out
}

/**
 * 扫描已通过 JSON.parse 校验的文本，按路径回调每个数字字面量。
 * 只做词法遍历，不构建值；字符串按键名解析以支持转义。
 */
function scanNumbers(text, onNumber) {
    let i = 0
    const len = text.length

    function skipWs() {
        while (i < len && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')) i++
    }

    function skipString() {
        i++ // 跳过起始引号
        while (i < len) {
            const ch = text[i]
            if (ch === '\\') { i += 2; continue }
            i++
            if (ch === '"') return
        }
    }

    function parseValue(path) {
        skipWs()
        const ch = text[i]
        if (ch === '{') {
            i++
            skipWs()
            if (text[i] === '}') { i++; return }
            while (i < len) {
                skipWs()
                const keyStart = i
                skipString()
                const key = JSON.parse(text.slice(keyStart, i))
                skipWs()
                i++ // 跳过冒号
                parseValue([...path, key])
                skipWs()
                if (text[i] === ',') { i++; continue }
                i++ // 跳过 }
                return
            }
            return
        }
        if (ch === '[') {
            i++
            skipWs()
            if (text[i] === ']') { i++; return }
            let index = 0
            while (i < len) {
                parseValue([...path, String(index++)])
                skipWs()
                if (text[i] === ',') { i++; continue }
                i++ // 跳过 ]
                return
            }
            return
        }
        if (ch === '"') { skipString(); return }
        if (text.startsWith('true', i)) { i += 4; return }
        if (text.startsWith('false', i)) { i += 5; return }
        if (text.startsWith('null', i)) { i += 4; return }
        const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(i))
        if (!m) throw new SyntaxError('JSON 数字解析失败，位置 ' + i)
        onNumber(path, m[0])
        i += m[0].length
    }

    parseValue([])
}

/**
 * 解析 JSON 文本，同时返回失去精度的数字字面量映射。
 * @returns {{ value: any, rawNumbers: Map<string, string> }}
 */
export function parseLosslessText(text) {
    // 先用标准 JSON.parse：错误信息、结构、类型都与原行为一致
    const value = JSON.parse(text)
    const rawNumbers = new Map()
    scanNumbers(text, (path, token) => {
        const parsed = Number(token)
        const tokenCanon = canonicalNumber(token)
        const valueCanon = Number.isFinite(parsed) ? canonicalNumber(String(parsed)) : null
        // 字面量与双精度值不等价 → 该位置有精度损失，记录原始文本
        if (tokenCanon !== null && tokenCanon !== valueCanon) {
            rawNumbers.set(encodePath(path), token)
        }
    })
    return { value, rawNumbers }
}

/**
 * 从完整字面量映射中截取某个子树（用于「源码视图只展示当前路径」）。
 */
export function subRawNumbers(rawNumbers, prefixPath) {
    if (!rawNumbers || rawNumbers.size === 0) return rawNumbers
    if (!prefixPath || prefixPath.length === 0) return rawNumbers
    const prefix = encodePath(prefixPath)
    const out = new Map()
    for (const [key, literal] of rawNumbers) {
        if (key === prefix) out.set('', literal)
        else if (key.startsWith(prefix + PATH_SEP)) out.set(key.slice(prefix.length + 1), literal)
    }
    return out
}

/**
 * 序列化 JSON，保持与 JSON.stringify(value, null, 4) 相同的排版。
 * 遇到记录过原始字面量、且当前值未被改动的数字，写回原始字面量。
 */
export function stringifyLossless(value, rawNumbers, indent = 4) {
    const gap = ' '.repeat(indent)

    function write(val, path, currentIndent) {
        if (val === null) return 'null'
        const type = typeof val
        if (type === 'string') return JSON.stringify(val)
        if (type === 'number') {
            if (rawNumbers && rawNumbers.size > 0) {
                const literal = rawNumbers.get(encodePath(path))
                // 仅当值仍等于该字面量解析结果时才写原始文本，避免改动后写错
                if (literal !== undefined && Number(literal) === val) return literal
            }
            return JSON.stringify(val)
        }
        if (type === 'boolean') return val ? 'true' : 'false'
        if (type !== 'object') return 'null' // undefined / function 等按 JSON 规则丢弃

        const nextIndent = currentIndent + gap
        if (Array.isArray(val)) {
            if (val.length === 0) return '[]'
            const items = val.map((item, index) =>
                nextIndent + write(item, [...path, String(index)], nextIndent)
            )
            return '[\n' + items.join(',\n') + '\n' + currentIndent + ']'
        }

        const parts = []
        for (const key of Object.keys(val)) {
            if (val[key] === undefined) continue
            parts.push(nextIndent + JSON.stringify(key) + ': ' + write(val[key], [...path, key], nextIndent))
        }
        if (parts.length === 0) return '{}'
        return '{\n' + parts.join(',\n') + '\n' + currentIndent + '}'
    }

    return write(value, [], '')
}
