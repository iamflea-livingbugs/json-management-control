// E2E：在真实 Chromium 中复现/验证四条 P0
// 用法：node run.mjs <baseUrl> <outDir> <label>
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'

const baseUrl = process.argv[2]
const outDir = process.argv[3]
const label = process.argv[4] || 'run'
fs.mkdirSync(outDir, { recursive: true })

const results = { label, baseUrl, startedAt: new Date().toISOString(), cases: [], consoleErrors: [] }

const A_CONTENT = fs.readFileSync('/workspace/json-management-control-ovwr5ctq/e2e-artifacts/a.json', 'utf8')

const browser = await puppeteer.launch({
  executablePath: '/opt/google/chrome/chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--window-size=1440,900']
})

const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
page.on('console', msg => {
  if (msg.type() === 'error') results.consoleErrors.push({ where: page.url(), text: msg.text() })
})
page.on('pageerror', err => results.consoleErrors.push({ where: page.url(), text: 'pageerror: ' + err.message }))

await page.evaluateOnNewDocument(content => {
  window.__fsaWrites = []
  function makeHandle(name, text) {
    return {
      name,
      kind: 'file',
      async getFile() { return { name, text: async () => text } },
      async queryPermission() { return 'granted' },
      async requestPermission() { return 'granted' },
      async createWritable() {
        return {
          write: async data => { window.__fsaWrites.push({ name, data: String(data) }) },
          close: async () => {}
        }
      }
    }
  }
  window.__handleA = makeHandle('A.json', content)
  window.showOpenFilePicker = async () => [window.__handleA]
  window.showSaveFilePicker = async () => makeHandle('saved.json', '')
}, A_CONTENT)

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function shot(name) {
  await page.screenshot({ path: path.join(outDir, `${label}-${name}.png`), fullPage: false })
}

async function dismissDialog() {
  const ok = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.my-modal-overlay.open .my-modal-footer button')]
    const target = btns.find(b => /确定|保存/.test(b.textContent)) || btns[0]
    if (target) { target.click(); return true }
    return false
  })
  await sleep(350)
  return ok
}

async function openSample(file) {
  await page.goto(`${baseUrl}?load=e2e-artifacts/${file}`, { waitUntil: 'networkidle0' })
  await page.waitForFunction(() => document.querySelectorAll('.field-row').length > 0, { timeout: 8000 })
  await sleep(300)
}

/** 清空 origin 的 localStorage：先离开应用页（触发它的 beforeunload），再清空 */
const storageClient = await page.createCDPSession()
async function clearOriginStorage() {
  await page.goto('about:blank')
  await storageClient.send('Storage.clearDataForOrigin', {
    origin: new URL(baseUrl).origin,
    storageTypes: 'local_storage'
  })
}

async function openSampleFresh(file) {
  await clearOriginStorage()
  await openSample(file)
}

// ---------- Bug 1：保存写错文件 ----------
async function bug1() {
  const item = { bug: '1 保存写错文件', steps: [] }
  await clearOriginStorage()
  await page.goto(baseUrl, { waitUntil: 'networkidle0' })
  await sleep(300)
  await page.click('#btn-import')
  await sleep(600)
  item.steps.push('点击「导入 JSON」，FSA 桩返回 A.json：' + await dismissDialog())
  item.handleAfterImport = await page.evaluate(() => window.__fsaWrites.length)
  // 新建空白文档
  await page.click('#btn-add-node')
  await sleep(300)
  await page.evaluate(() => document.querySelector('.create-choice-card').click())
  await sleep(500)
  // 保存
  await page.click('#btn-save')
  await sleep(500)
  item.writes = await page.evaluate(() => window.__fsaWrites)
  item.writesToA = item.writes.filter(w => w.name === 'A.json')
  item.dialogText = await page.evaluate(() => {
    const body = document.querySelector('.my-modal-overlay.open .my-modal-body')
    return body ? body.textContent.trim() : ''
  })
  await shot('bug1-save-after-new')
  item.pass = item.writesToA.length === 0 && /未关联本地文件/.test(item.dialogText)
  item.expect = 'A.json 写入次数为 0，并提示「当前未关联本地文件」'
  item.actual = `A.json 写入 ${item.writesToA.length} 次；提示：${item.dialogText}`
  results.cases.push(item)
  await dismissDialog()
}

// ---------- Bug 2：自动保存兜底失效 ----------
async function bug2() {
  const item = { bug: '2 自动保存兜底失效', steps: [] }
  await openSampleFresh('a.json')
  // 进入 meta 编辑
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.field-row')].find(r => r.dataset.field === 'meta')
    row.querySelector('.my-btn-jump').click()
  })
  await sleep(300)
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.field-row')].find(r => r.dataset.field === 'name')
    const input = row.querySelector('input.my-form-field')
    input.value = '编辑后名称'
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await sleep(300)
  item.steps.push('编辑 meta.name 后 10 秒内导航刷新')
  // 不带 ?load 重新加载，触发 beforeunload
  await page.goto(baseUrl, { waitUntil: 'networkidle0' })
  await sleep(800)
  item.storageAfterReload = await page.evaluate(() => localStorage.getItem('storyeditor_document'))
  item.restorePrompt = await page.evaluate(() => {
    const body = document.querySelector('.my-modal-overlay.open .my-modal-body')
    return body ? body.textContent.trim() : ''
  })
  const saved = item.storageAfterReload ? JSON.parse(item.storageAfterReload) : null
  item.savedName = saved?.data?.meta?.name ?? null
  if (/检测到未保存的编辑数据/.test(item.restorePrompt)) {
    await dismissDialog()
    await page.evaluate(() => {
      const row = [...document.querySelectorAll('.field-row')].find(r => r.dataset.field === 'meta')
      row.querySelector('.my-btn-jump').click()
    })
    await sleep(300)
    item.restoredInputValue = await page.evaluate(() => {
      const row = [...document.querySelectorAll('.field-row')].find(r => r.dataset.field === 'name')
      return row ? row.querySelector('input.my-form-field').value : null
    })
  }
  await shot('bug2-autosave-restore')
  item.pass = !!saved && item.savedName === '编辑后名称' && item.restoredInputValue === '编辑后名称'
  item.expect = 'localStorage 有存档且恢复后 meta.name = 编辑后名称'
  item.actual = `localStorage=${item.storageAfterReload ? '有' : '空'}，savedName=${item.savedName}，restored=${item.restoredInputValue}`
  results.cases.push(item)
}

// ---------- Bug 3：大整数被静默改写 ----------
async function bug3() {
  const item = { bug: '3 大整数被静默改写', steps: [] }
  const downloadDir = path.join(outDir, `${label}-downloads`)
  fs.rmSync(downloadDir, { recursive: true, force: true })
  fs.mkdirSync(downloadDir, { recursive: true })
  const client = await page.createCDPSession()
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
  await openSampleFresh('big.json')
  item.hugeInput = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.field-row')].find(r => r.dataset.field === 'huge')
    return row ? row.querySelector('input.my-form-field').value : null
  })
  await page.click('#btn-export')
  let file = null
  for (let i = 0; i < 40; i++) {
    const files = fs.readdirSync(downloadDir).filter(f => f.endsWith('.json') && !f.endsWith('.crdownload'))
    if (files.length) { file = path.join(downloadDir, files[0]); break }
    await sleep(150)
  }
  item.downloaded = file ? fs.readFileSync(file, 'utf8') : null
  item.exact = {
    huge: /12345678901234567890/.test(item.downloaded || ''),
    negative: /-98765432109876543210/.test(item.downloaded || ''),
    decimal: /0\.123456789012345678901234567890/.test(item.downloaded || ''),
    sci: /1\.234567890123456789e\+30/.test(item.downloaded || ''),
    nested: /9007199254740993/.test(item.downloaded || ''),
    safeNumber: /"safe": 42\b/.test(item.downloaded || '')
  }
  await shot('bug3-bigint-download')
  item.pass = item.hugeInput === '12345678901234567890' && Object.values(item.exact).every(Boolean)
  item.expect = '表单显示与下载文件都保留原始数字字面量'
  item.actual = `输入框=${item.hugeInput}；${JSON.stringify(item.exact)}`
  results.cases.push(item)
}

// ---------- Bug 4：键名 XSS ----------
async function bug4() {
  const item = { bug: '4 键名 XSS', steps: [] }
  await openSampleFresh('evil.json')
  await page.evaluate(() => { window.__xss = 0 })
  const clicked = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.field-row')]
      .find(r => (r.dataset.field || '').startsWith('<img'))
    if (!row) return false
    const btn = row.querySelector('button[title="保存为模板"]')
    if (!btn) return false
    btn.click()
    return true
  })
  await sleep(900)
  item.clicked = clicked
  item.xss = await page.evaluate(() => window.__xss || 0)
  item.imgCount = await page.evaluate(() => document.querySelectorAll('img').length)
  item.dialogText = await page.evaluate(() => {
    const body = document.querySelector('.my-modal-overlay.open .my-modal-body')
    return body ? body.textContent.trim() : ''
  })
  item.dialogHasImg = await page.evaluate(() => {
    const body = document.querySelector('.my-modal-overlay.open .my-modal-body')
    return body ? body.querySelectorAll('img').length : -1
  })
  await shot('bug4-template-dialog')
  item.pass = clicked && item.xss === 0 && item.imgCount === 0 && item.dialogHasImg === 0 && item.dialogText.includes('<img src=x')
  item.expect = 'window.__xss 保持 0，页面与弹窗都没有 img 节点，恶意键名按文本显示'
  item.actual = `xss=${item.xss}, img=${item.imgCount}, dialogImg=${item.dialogHasImg}, text=${item.dialogText.slice(0, 80)}`
  results.cases.push(item)
  await dismissDialog()
}

try {
  await bug1()
  await bug2()
  await bug3()
  await bug4()
} catch (err) {
  results.error = err.stack || String(err)
  await shot('error').catch(() => {})
}
results.finishedAt = new Date().toISOString()
fs.writeFileSync(path.join(outDir, `${label}-results.json`), JSON.stringify(results, null, 2))
console.log(JSON.stringify({
  label,
  error: results.error || null,
  cases: results.cases.map(c => ({ bug: c.bug, pass: c.pass, actual: c.actual })),
  consoleErrors: results.consoleErrors
}, null, 2))
await browser.close()
