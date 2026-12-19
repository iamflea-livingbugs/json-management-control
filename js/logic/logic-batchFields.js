const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key)
const clone = value => JSON.parse(JSON.stringify(value))

function assertJson(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number' && Number.isFinite(value)) return
  if (!value || typeof value !== 'object' || seen.has(value) || (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value)))) throw new Error('需要合法 JSON 值')
  seen.add(value)
  for (const item of Object.values(value)) assertJson(item, seen)
  seen.delete(value)
}

export function validateBatchRequest(request) {
  assertJson(request)
  const r = clone(request)
  if (!r.scope || !['document', 'current'].includes(r.scope.type)) throw new Error('无效范围')
  if (r.scope.type === 'current' && (!Array.isArray(r.scope.path) || !r.scope.path.every(x => typeof x === 'string'))) throw new Error('路径必须是字符串段数组')
  if (!r.filter || !['hasField', 'path'].includes(r.filter.type)) throw new Error('无效筛选')
  if (r.filter.type === 'hasField' && typeof r.filter.field !== 'string') throw new Error('包含字段必须是字符串')
  if (r.filter.type === 'path' && (!Array.isArray(r.filter.pattern) || !r.filter.pattern.every(x => typeof x === 'string'))) throw new Error('路径模式必须是字符串段数组')
  if (!Array.isArray(r.operations) || !r.operations.length) throw new Error('至少需要一个操作')
  const fields = new Set()
  for (const op of r.operations) {
    if (!['addMissing', 'remove'].includes(op.type) || typeof op.field !== 'string' || fields.has(op.field)) throw new Error('操作无效或字段重复')
    if (op.type === 'addMissing' && !own(op, 'value')) throw new Error('缺少 JSON 默认值')
    fields.add(op.field)
  }
  return r
}

function at(root, path) {
  let node = root
  for (const key of path) {
    if (!node || typeof node !== 'object' || !own(node, key)) throw new Error('范围路径不存在')
    node = node[key]
  }
  return node
}

function matchPath(path, pattern, i = 0, j = 0) {
  if (j === pattern.length) return i === path.length
  if (pattern[j] === '**') return matchPath(path, pattern, i, j + 1) || (i < path.length && matchPath(path, pattern, i + 1, j))
  return i < path.length && (pattern[j] === '*' || pattern[j] === path[i]) && matchPath(path, pattern, i + 1, j + 1)
}

export function planBatchFields(document, request) {
  assertJson(document)
  const r = validateBatchRequest(request)
  const base = r.scope.type === 'current' ? r.scope.path : []
  const matchedPaths = [], changes = []
  function visit(node, path) {
    if (!node || typeof node !== 'object') return
    if (!Array.isArray(node) && (r.filter.type === 'hasField' ? own(node, r.filter.field) : matchPath(path, r.filter.pattern))) {
      matchedPaths.push([...path])
      for (const op of r.operations) {
        const exists = own(node, op.field)
        if ((op.type === 'addMissing' && !exists) || (op.type === 'remove' && exists)) changes.push({ type: op.type, path: [...path, op.field], value: clone(op.type === 'remove' ? node[op.field] : op.value) })
      }
    }
    for (const [key, value] of Object.entries(node)) visit(value, [...path, key])
  }
  visit(at(document, base), base)
  return { version: 1, snapshot: JSON.stringify(document), request: r, matchedPaths, changes }
}

export function applyBatchFields(document, plan, { confirmRemove = false } = {}) {
  if (!plan || plan.snapshot !== JSON.stringify(document)) throw new Error('计划已过期，请重新预览')
  const expected = planBatchFields(document, plan.request)
  if (JSON.stringify(expected) !== JSON.stringify(plan)) throw new Error('计划不完整或已被修改，请重新预览')
  if (plan.changes.some(c => c.type === 'remove') && confirmRemove !== true) throw new Error('删除需要明确确认')
  const result = clone(document)
  // 先处理子树，避免祖先字段删除后使后续路径失效。
  for (const change of [...plan.changes].sort((a, b) => b.path.length - a.path.length)) {
    const parent = at(result, change.path.slice(0, -1))
    const key = change.path.at(-1)
    if (change.type === 'remove') delete parent[key]
    else Object.defineProperty(parent, key, { value: clone(change.value), enumerable: true, writable: true, configurable: true })
  }
  return result
}
