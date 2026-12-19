import { readSchema, writeSchema } from './logic-migration.js'
import { validateBatchRequest } from './logic-batchFields.js'

export function loadBatchRules() {
  const schema = readSchema() || {}
  const legacy = (schema.structs || []).map(s => {
    const request = {
      scope: { type: 'document' },
      filter: s.match?.type === 'struct' ? { type: 'hasField', field: s.match.marker } : { type: 'path', pattern: (s.match?.pattern || '').split('.') },
      operations: [...new Set(s.fields || [])].map(field => ({ type: 'addMissing', field, value: '' }))
    }
    return { id: 'legacy:' + s.id, name: s.label || s.id, legacy: true, request }
  })
  return JSON.parse(JSON.stringify([...(schema.batchFieldRules || []), ...legacy]))
}

export function saveBatchRule(rule) {
  const request = validateBatchRequest(rule.request)
  if (!rule.id || rule.id.startsWith('legacy:') || !rule.name?.trim()) throw new Error('请输入规则名称')
  const schema = readSchema() || {}
  schema.batchFieldRules = [...(schema.batchFieldRules || []).filter(r => r.id !== rule.id), { id: rule.id, name: rule.name.trim(), request }]
  writeSchema(schema)
}

export function deleteBatchRule(id) {
  const schema = readSchema() || {}
  schema.batchFieldRules = (schema.batchFieldRules || []).filter(r => r.id !== id)
  writeSchema(schema)
}
