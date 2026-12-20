// ==========================================
// logic-autoSave.js — 自动保存核心逻辑
// 纯数据层，不依赖 UI
// ==========================================

import { readDocument, writeDocument, clearDocument } from './logic-migration.js';

const DEBOUNCE_MS = 10000;  // 防抖间隔 10s
const HEARTBEAT_MS = 60000; // 兜底检查间隔 60s

let _debounceTimer = null;
let _heartbeatTimer = null;
let _savedVersion = -1;
let _statusListeners = [];
let _storeRef = null;
let _fileName = '';

// ---- 状态枚举 ----
export const Status = {
  IDLE: 'idle',
  SAVING: 'saving',
  SAVED: 'saved',
  ERROR: 'error',
};

let _currentStatus = Status.IDLE;

function setStatus(status) {
  if (_currentStatus === status) return;
  _currentStatus = status;
  _statusListeners.forEach(fn => fn(status));
}

export function getStatus() {
  return _currentStatus;
}

export function onStatusChange(fn) {
  _statusListeners.push(fn);
  return () => {
    _statusListeners = _statusListeners.filter(f => f !== fn);
  };
}

// ---- 核心保存逻辑 ----

/** 读取 store 的真实数据版本号（Pinia setup store 暴露的是 dataVersion） */
function dataVersionOf(store) {
  const v = store?.dataVersion;
  return typeof v === 'number' ? v : 0;
}

function performSave() {
  if (!_storeRef) return;
  setStatus(Status.SAVING);

  try {
    const curJson = _storeRef.curJson;
    if (!curJson) { setStatus(Status.IDLE); return; }

    // 超精度数字的原始字面量一并存档，恢复后导出仍无损
    const raw = _storeRef.rawNumbers;
    const rawNumbers = raw instanceof Map ? [...raw] : [];

    const data = {
      meta: {
        version: 1,
        fileName: _fileName || 'untitled.json',
        savedAt: Date.now(),
        displayTime: new Date().toLocaleString('zh-CN')
      },
      data: JSON.parse(JSON.stringify(curJson)),
      rawNumbers
    };

    writeDocument(data);
    _savedVersion = dataVersionOf(_storeRef);

    setStatus(Status.SAVED);

    // 3 秒后自动回到 IDLE（仅当版本没再变化时）
    clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(() => {
      if (dataVersionOf(_storeRef) === _savedVersion) {
        setStatus(Status.IDLE);
      }
    }, 3000);

  } catch (err) {
    console.warn('[AutoSave] 保存失败:', err);
    setStatus(Status.ERROR);
  }
}

// ---- 防抖通知 ----

export function notifyChange() {
  // 重置防抖计时器
  clearTimeout(_debounceTimer);
  _debounceTimer = setTimeout(() => {
    performSave();
  }, DEBOUNCE_MS);
}

// ---- 兜底心跳 ----

function heartbeat() {
  if (!_storeRef) return;
  const currentVersion = dataVersionOf(_storeRef);
  if (currentVersion > _savedVersion) {
    performSave();
  }
}

// ---- 生命周期 ----

export function start(store, fileName = '') {
  _storeRef = store;
  _fileName = fileName;
  _savedVersion = dataVersionOf(store);

  // 兜底定时器
  clearInterval(_heartbeatTimer);
  _heartbeatTimer = setInterval(heartbeat, HEARTBEAT_MS);

  // beforeunload 立即保存（先移除旧监听，重复 start 不会叠加）
  window.removeEventListener('beforeunload', onBeforeUnload);
  window.addEventListener('beforeunload', onBeforeUnload);
}

function onBeforeUnload() {
  if (_storeRef && dataVersionOf(_storeRef) > _savedVersion) {
    performSave();
  }
}

// ---- 恢复检测 ----

export function hasSavedDocument() {
  return readDocument() !== null;
}

export function getSavedDocument() {
  return readDocument();
}

export function discardSavedDocument() {
  clearDocument();
  _savedVersion = -1;
}

// ---- 设置文件名 ----

export function setFileName(name) {
  _fileName = name;
}
