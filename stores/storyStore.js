// ==========================================
// stores/storyStore.js — Pinia 唯一数据源
// 所有数据逻辑集中在此，不再依赖外部 class
// ==========================================
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { planBatchFields, applyBatchFields as applyBatchPlan } from '../js/logic/logic-batchFields.js'
import { createCurJson, createNodeFromTemplate, createOption, resolveTemplateContext } from '../js/logic/logic-storyTypes.js'
import { getStatus, onStatusChange } from '../js/logic/logic-autoSave.js'
import {
  encodePath, joinRawPath, isJsonNumberLiteral, stringifyLossless, subRawNumbers
} from '../js/logic/logic-lossless-json.js'

// ---- 编辑器元数据 ----
const EDITOR_META_KEY = 'storyeditor_editor_meta'

function loadEditorMeta() {
  try {
    const raw = localStorage.getItem(EDITOR_META_KEY)
    return raw ? JSON.parse(raw) : { fileName: 'Untitled' }
  } catch {
    return { fileName: 'Untitled' }
  }
}

function saveEditorMeta(meta) {
  localStorage.setItem(EDITOR_META_KEY, JSON.stringify(meta))
}

// ---- Pinia Store ----
export const useStoryStore = defineStore('story', () => {
  // ========== 响应式状态 ==========
  const curJson = shallowRef(createCurJson())
  const currentPath = ref([])
  const selectedId = ref(null)
  const dataVersion = ref(0)
  const autoSaveStatus = ref(getStatus())
  const editorMeta = ref(loadEditorMeta())
  // 超精度数字的原始字面量（路径编码 → 原始文本）；不存进数据本身，避免改变结构类型
  const rawNumbers = shallowRef(new Map())
  // 撤销/重做可用状态（供工具栏按钮绑定）
  const canUndo = ref(false)
  const canRedo = ref(false)

  // 监听 auto-save 状态
  onStatusChange((status) => { autoSaveStatus.value = status })

  // ========== 内部方法 ==========

  const _listeners = []

  function onChange(fn) {
    _listeners.push(fn)
    return () => { const i = _listeners.indexOf(fn); if (i >= 0) _listeners.splice(i, 1) }
  }

  // ========== 撤销/重做历史 ==========
  // 历史保存的是「数据状态快照」，只在数据真正变化时入栈。
  // 自动保存只读数据、不触发 _emit，因此不会占用历史。
  const HISTORY_LIMIT = 50
  let _history = []      // 每个元素为某个完整数据状态的 JSON 字符串
  let _historyIndex = -1 // 当前状态在 _history 中的下标

  /** 序列化数据状态；undefined 单独标记，避免 JSON.stringify 返回 undefined */
  function _serialize(value) {
    const text = JSON.stringify(value)
    return text === undefined ? 'undefined' : text
  }

  /** 深拷贝数据；与 _serialize 配套处理 undefined */
  function _clone(value) {
    const text = JSON.stringify(value)
    return text === undefined ? undefined : JSON.parse(text)
  }

  function _syncHistoryFlags() {
    canUndo.value = _historyIndex > 0
    canRedo.value = _historyIndex >= 0 && _historyIndex < _history.length - 1
  }

  /** 打开/新建文档时重置历史，避免上一份文档混入当前文档的撤销栈 */
  function _resetHistory() {
    _history = [_serialize(curJson.value)]
    _historyIndex = 0
    _syncHistoryFlags()
  }

  /** 数据确实变化时才追加快照；相同状态不重复入栈（刷新、自动保存等空操作不会塞满历史） */
  function _recordHistory() {
    const snapshot = _serialize(curJson.value)
    if (_historyIndex >= 0 && snapshot === _history[_historyIndex]) return
    _history.splice(_historyIndex + 1) // 产生新编辑后丢弃 redo 分支
    _history.push(snapshot)
    if (_history.length > HISTORY_LIMIT) _history.shift()
    _historyIndex = _history.length - 1
    _syncHistoryFlags()
  }

  /** 撤销/重做后，把当前路径收敛到仍然存在的最近祖先，避免表单指向已删除节点 */
  function _ensureValidPath() {
    const path = currentPath.value || []
    let cur = curJson.value
    const valid = []
    for (const seg of path) {
      if (cur === null || cur === undefined) break
      if (Array.isArray(cur)) {
        const idx = parseInt(seg)
        if (Number.isNaN(idx) || idx < 0 || idx >= cur.length) break
        cur = cur[idx]
        valid.push(seg)
      } else if (typeof cur === 'object') {
        if (!Object.prototype.hasOwnProperty.call(cur, seg)) break
        cur = cur[seg]
        valid.push(seg)
      } else {
        break
      }
    }
    currentPath.value = valid
    selectedId.value = valid.length === 2 && valid[0] === 'content' ? String(valid[1]) : null
  }

  function _restoreHistory() {
    const raw = _history[_historyIndex]
    curJson.value = raw === 'undefined' ? undefined : JSON.parse(raw)
    _ensureValidPath()
    _syncHistoryFlags()
    dataVersion.value++
    _listeners.forEach(fn => fn())
  }

  function undo() {
    if (_historyIndex <= 0) return false
    _historyIndex--
    _restoreHistory()
    return true
  }

  function redo() {
    if (_historyIndex < 0 || _historyIndex >= _history.length - 1) return false
    _historyIndex++
    _restoreHistory()
    return true
  }

  /** 写回文件前调用：确保当前数据已保留为历史快照（已有相同快照时不重复入栈） */
  function markSavePoint() {
    _recordHistory()
  }

  /** 触发变更通知 + 强制 Vue 响应式更新 */
  function _emit() {
    _recordHistory()
    dataVersion.value++
    // 创建新引用以触发 shallowRef 的响应式更新
    curJson.value = _clone(curJson.value)
    _listeners.forEach(fn => fn())
  }

  // 初始化当前（默认空章节）状态的历史
  _resetHistory()

  // ========== 数据加载 ==========

  /**
   * 导入/加载 JSON：只做解析与展示，保留原始结构。
   * 不再补 meta/content，也不注入 speaker/headimage/voice 等 AVG 字段；
   * 顶层数组、null、空对象、空字符串、字符串等合法 JSON 均可直接打开。
   * @param {any} json 解析后的数据
   * @param {Map<string,string>|null} [rawMap] 超精度数字的原始字面量
   */
  function loadCurJson(json, rawMap = null) {
    curJson.value = json
    rawNumbers.value = rawMap instanceof Map ? new Map(rawMap) : new Map()
    selectedId.value = null
    currentPath.value = []
    _resetHistory()
    _emit()
  }

  function newCurJson(json, rawMap = null) {
    curJson.value = json
    rawNumbers.value = rawMap instanceof Map ? new Map(rawMap) : new Map()
    selectedId.value = null
    currentPath.value = []
    _resetHistory()
    _emit()
  }

  // ========== 编辑器元数据 ==========

  function getCurJsonName() { return editorMeta.value.fileName || 'Untitled' }

  function setCurJsonName(name) {
    editorMeta.value.fileName = name || 'Untitled'
    saveEditorMeta(editorMeta.value)
    _emit()
  }

  // ========== 节点 CRUD ==========

  /**
   * 按模板创建节点
   * @param {string} ctx 模板上下文
   * @param {Array} [path] 目标路径，默认当前路径
   * @param {boolean} [navigate=true] 创建后是否将 currentPath 跳转到新节点
   */
  function addNode(ctx = null, path = null, navigate = true) {
    const targetPath = path || currentPath.value
    const parent = getByPath(targetPath)
    if (!parent) return

    const tpl = createNodeFromTemplate(ctx || 'default')
    delete tpl.id

    if (Array.isArray(parent)) {
      parent.push(tpl)
      if (navigate) currentPath.value = [...targetPath, String(parent.length - 1)]
    } else if (typeof parent === 'object' && parent !== null) {
      let key = 'new_key'
      let i = 1
      while (key in parent) key = 'new_key_' + i++
      parent[key] = tpl
      if (navigate) currentPath.value = [...targetPath, key]
    }
    _emit()
  }

  // ========== 选项操作 ==========

  function addOption(nodeId) { const node = getNode(nodeId); if (!node) return; if (!Array.isArray(node.options)) node.options = []; node.options.push(createOption()); _emit() }
  function updateOption(nodeId, optIndex, patch) { const node = getNode(nodeId); if (!node || !Array.isArray(node.options) || !node.options[optIndex]) return; Object.assign(node.options[optIndex], patch); _emit() }
  function deleteOption(nodeId, optIndex) { const node = getNode(nodeId); if (!node || !Array.isArray(node.options)) return; node.options.splice(optIndex, 1); _emit() }

  // ========== 动作操作 ==========

  function addAction(nodeId, optIndex) { const node = getNode(nodeId); if (!node || !Array.isArray(node.options) || !node.options[optIndex]) return; if (!Array.isArray(node.options[optIndex].actions)) node.options[optIndex].actions = []; node.options[optIndex].actions.push({ cmd: '', params: [] }); _emit() }
  function updateActionCmd(nodeId, optIndex, actionIndex, cmd) { const node = getNode(nodeId); if (!node || !Array.isArray(node.options) || !node.options[optIndex]) return; const act = (node.options[optIndex].actions || [])[actionIndex]; if (act) act.cmd = cmd; _emit() }
  function updateActionParams(nodeId, optIndex, actionIndex, paramsStr) {
    const node = getNode(nodeId); if (!node || !Array.isArray(node.options) || !node.options[optIndex]) return
    const act = (node.options[optIndex].actions || [])[actionIndex]
    if (act) { try { act.params = JSON.parse(paramsStr) } catch { act.params = paramsStr.split(',').map(s => s.trim().replace(/^["']|["']$/g, '')) } }
    _emit()
  }
  function deleteAction(nodeId, optIndex, actionIndex) { const node = getNode(nodeId); if (!node || !Array.isArray(node.options) || !node.options[optIndex]) return; const actions = node.options[optIndex].actions; if (!Array.isArray(actions)) return; actions.splice(actionIndex, 1); _emit() }

  // ========== 数据导出 ==========

  /** 原样导出：深拷贝当前数据，保留空字符串、null、空对象等原始字段 */
  function toRawJSON() {
    return _clone(curJson.value)
  }

  /**
   * 列出「导出纯净版」会删除的字段路径，供保存前确认。
   * 与 toCleanJSON 的清洗规则保持一致：空字符串 / null / undefined / 空对象。
   */
  function getCleanRemovals() {
    const removed = []
    const format = (path) => path.length ? path.join('.') : '(root)'
    function walk(val, path) {
      if (Array.isArray(val)) {
        val.forEach((item, index) => walk(item, [...path, String(index)]))
        return
      }
      if (val && typeof val === 'object') {
        const keys = Object.keys(val)
        if (keys.length === 0) { removed.push(format(path)); return }
        for (const key of keys) {
          const child = val[key]
          const childPath = [...path, key]
          if (child === '' || child === null || child === undefined) removed.push(format(childPath))
          else walk(child, childPath)
        }
        return
      }
      if (val === '' || val === null || val === undefined) removed.push(format(path))
    }
    walk(curJson.value, [])
    return removed
  }

  function toCleanJSON() {
    function clean(obj) {
      if (Array.isArray(obj)) return obj.map(clean).filter(x => x !== undefined)
      if (obj && typeof obj === 'object') {
        const out = {}
        for (const [k, v] of Object.entries(obj)) { const c = clean(v); if (c !== undefined) out[k] = c }
        if (Object.keys(out).length === 0) return undefined
        return out
      }
      if (obj === '' || obj === null || obj === undefined) return undefined
      return obj
    }
    return clean(curJson.value)
  }

  // ========== 无损数字导出 ==========

  /**
   * 序列化为 JSON 文本，超精度数字写回导入时的原始字面量。
   * @param {string[]|null} [path] 只序列化某个子树（源码视图/预览用）
   */
  function toRawJSONText(path = null) {
    if (path && path.length > 0) {
      return stringifyLossless(getByPath(path), subRawNumbers(rawNumbers.value, path))
    }
    return stringifyLossless(curJson.value, rawNumbers.value)
  }

  /** 纯净版导出文本：清洗规则不变，同样保留未改动的大数字字面量 */
  function toCleanJSONText() {
    return stringifyLossless(toCleanJSON(), rawNumbers.value)
  }

  /** 读取某路径上保留的原始数字字面量；值已改动或不存在时返回 null */
  function getNumberLiteral(path) {
    if (!rawNumbers.value.has(encodePath(path))) return null
    const literal = rawNumbers.value.get(encodePath(path))
    const value = path && path.length ? getByPath(path) : curJson.value
    return typeof value === 'number' && Number(literal) === value ? literal : null
  }

  /**
   * 记录某路径的数字原始字面量（表单/源码编辑后调用）。
   * 只在「字面量解析结果 === 当前值」时保留，避免展示与数据不一致。
   */
  function setNumberLiteral(path, literal) {
    const key = encodePath(path)
    const value = path && path.length ? getByPath(path) : curJson.value
    const next = new Map(rawNumbers.value)
    if (typeof value === 'number' && isJsonNumberLiteral(literal) && Number(literal.trim()) === value) {
      next.set(key, literal.trim())
    } else {
      next.delete(key)
    }
    rawNumbers.value = next
  }

  /** 用无损解析结果替换某路径：同步更新该子树的原始字面量 */
  function setByPathLossless(path, value, rawMap) {
    setByPath(path, value)
    const next = new Map()
    // 保留该路径之外的字面量
    const prefix = encodePath(path)
    for (const [key, literal] of rawNumbers.value) {
      if (!path || path.length === 0) continue
      if (key === prefix || key.startsWith(prefix + '\u0000')) continue
      next.set(key, literal)
    }
    if (rawMap instanceof Map) {
      for (const [subKey, literal] of rawMap) next.set(joinRawPath(path, subKey), literal)
    }
    rawNumbers.value = next
  }

  // ========== 节点查找 ==========

  function getNode(id) {
    // 导入的 JSON 可能是数组/字符串/null，content 不一定是节点数组
    const content = curJson.value?.content
    if (!Array.isArray(content)) return undefined
    return content.find(n => n && typeof n === 'object' && n.id === String(id))
  }

  // ========== 路径导航 ==========

  function getByPath(path) {
    const target = path || currentPath.value
    if (!target || target.length === 0) return curJson.value
    let cur = curJson.value
    for (const seg of target) {
      if (cur === null || cur === undefined) return undefined
      if (Array.isArray(cur)) cur = cur[parseInt(seg)]
      else cur = cur[seg]
    }
    return cur
  }

  function selectPath(path) {
    currentPath.value = path || []
    if (path.length === 2 && path[0] === 'content') selectedId.value = String(path[1])
    else selectedId.value = null
    _emit()
  }

  // ========== 数据写入 ==========

  function setByPath(path, value) {
    if (!path || path.length === 0) { curJson.value = value; _emit(); return }
    const parentPath = path.slice(0, -1)
    const lastSeg = path[path.length - 1]
    const parent = getByPath(parentPath)
    if (!parent) return
    if (Array.isArray(parent)) parent[parseInt(lastSeg)] = value
    else parent[lastSeg] = value
    _emit()
  }

  function addObjectProperty(path, key, val) {
    const parent = getByPath(path)
    if (!parent || typeof parent !== 'object' || Array.isArray(parent)) return
    // 防御：同名属性不静默覆盖，调用方应在 UI 层先检测；此处抛错便于发现遗漏
    if (key in parent) {
      console.warn('[addObjectProperty] 键 "' + key + '" 已存在，已忽略以避免覆盖')
      return
    }
    parent[key] = val
    _emit()
  }

  function addArrayItem(path) {
    const parent = getByPath(path)
    if (!parent || !Array.isArray(parent)) return
    const ctx = resolveTemplateContext([...path, '0'])
    // 新建对话节点时仍按 content 模板补齐 AVG 默认字段（导入时不再补）
    const effectiveCtx = ctx === 'default' && path.length === 1 && path[0] === 'content' ? 'content' : ctx
    const tpl = createNodeFromTemplate(effectiveCtx)
    delete tpl.id
    parent.push(tpl)
    currentPath.value = [...path, String(parent.length - 1)]
    _emit()
  }

  function duplicateEntry(path) {
    if (!path || path.length === 0) return
    const parentPath = path.slice(0, -1)
    const lastSeg = path[path.length - 1]
    const parent = getByPath(parentPath)
    if (!parent) return

    if (Array.isArray(parent)) {
      const idx = parseInt(lastSeg)
      if (isNaN(idx) || idx < 0 || idx >= parent.length) return
      const source = parent[idx]
      if (source === undefined || source === null) return
      const copy = JSON.parse(JSON.stringify(source))
      if (copy.id) copy.id = 'node_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
      parent.splice(idx + 1, 0, copy)
    } else if (typeof parent === 'object' && parent !== null) {
      if (!(lastSeg in parent)) return
      const source = parent[lastSeg]
      if (source === undefined) return
      const copy = JSON.parse(JSON.stringify(source))
      let newKey = lastSeg + '_copy'
      let i = 1
      while (newKey in parent) newKey = lastSeg + '_copy_' + i++
      parent[newKey] = copy
    }
    _emit()
  }

  function deleteAt(path) {
    if (!path || path.length === 0) return
    const parentPath = path.slice(0, -1)
    const lastSeg = path[path.length - 1]
    const parent = getByPath(parentPath)
    if (!parent) return
    if (Array.isArray(parent)) { const idx = parseInt(lastSeg); if (idx >= 0 && idx < parent.length) parent.splice(idx, 1) }
    else if (typeof parent === 'object') delete parent[lastSeg]
    currentPath.value = parentPath
    _emit()
  }

  // 批量字段统一应用边界：预览不写入，完整验证成功后一次提交。
  function previewBatchFields(request) {
    return { plan: planBatchFields(curJson.value, request), dataVersion: dataVersion.value }
  }

  function applyBatchFields(preview, options) {
    if (preview.dataVersion !== dataVersion.value) throw new Error('计划已过期，请重新预览')
    const next = applyBatchPlan(curJson.value, preview.plan, options)
    if (!preview.plan.changes.length) return
    curJson.value = next
    _emit()
  }

  // ========== 导出 ==========
  return {
    previewBatchFields, applyBatchFields,
    // 状态
    curJson, currentPath, selectedId, dataVersion, autoSaveStatus, editorMeta, rawNumbers,
    canUndo, canRedo,
    // 方法
    getByPath, getNode, getCurJsonName, toRawJSON, toCleanJSON, getCleanRemovals,
    toRawJSONText, toCleanJSONText, getNumberLiteral, setNumberLiteral, setByPathLossless,
    loadCurJson, newCurJson, setCurJsonName,
    addNode, selectPath, setByPath, deleteAt,
    addObjectProperty, addArrayItem, duplicateEntry,
    addOption, updateOption, deleteOption,
    addAction, updateActionCmd, updateActionParams, deleteAction,
    // 撤销/重做与保存快照
    undo, redo, markSavePoint,
    // 内部方法（供非 Vue 文件调用）
    _emit, onChange
  }
})
