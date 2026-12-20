// ==========================================
// storyIO.js — JSON 文件导入 / 导出
// 纯逻辑层，不依赖 UI
// ==========================================
import { parseLosslessText } from './logic-lossless-json.js';

/**
 * 读取文件并解析，同时保留超精度数字的原始字面量。
 * @returns {Promise<{json: any, rawNumbers: Map<string,string>}>}
 */
export function importJSONLossless(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                // 只做 JSON 解析，不在这里改造结构：null、空字符串、顶层数组/字符串都是合法 JSON
                const parsed = parseLosslessText(e.target.result);
                resolve({ json: parsed.value, rawNumbers: parsed.rawNumbers });
            } catch (err) { reject(new Error('JSON 格式解析失败：' + err.message)); }
        };
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsText(file);
    });
}

/** 兼容旧调用：只返回解析后的值（大数字在内存中为 number） */
export async function importJSON(file) {
    return (await importJSONLossless(file)).json;
}

/** 直接下载已序列化好的 JSON 文本（保留原始数字字面量） */
export function exportJSONText(text, filename = 'curjson.json') {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
}

export function exportJSON(json, filename = 'curjson.json') {
    exportJSONText(JSON.stringify(json, null, 4), filename);
}

export function setupDropZone(el, onLoad, onError) {
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop-active'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop-active'));
    el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('drop-active');
        const file = e.dataTransfer.files[0];
        if (!file || !file.name.endsWith('.json')) { if (onError) onError('请拖入 .json 文件'); return; }
        importJSONLossless(file).then(onLoad).catch(err => { if (onError) onError(err.message); });
    });
}
