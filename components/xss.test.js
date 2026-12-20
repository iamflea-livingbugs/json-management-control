// ==========================================
// xss.test.js — JSON 内容进入 DOM 的注入回归测试
// 覆盖：恶意键名 / 字符串值 / 字段名在树、表单、章节、模板、源码视图与弹窗中
// 要求：任何来自 JSON 的字符串都只能作为文本，不得生成可执行节点
// ==========================================
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useStoryStore } from '../stores/storyStore.js'
import FormField from './layout/layout_main-area/M-side/FormField.vue'
import ChapterView from './layout/layout_main-area/M-side/ChapterView.vue'
import JsonEditor from './layout/layout_main-area/M-side/JsonEditor.vue'
import PanelCenter from './layout/layout_main-area/M-side/PanelCenter.vue'
import OutlineView from './layout/layout_main-area/L-side/OutlineView.vue'
import TemplateTree from './base_reusable/TemplateTree.vue'

const EVIL_KEY = '<img src=x onerror="window.__xss=1">'
const EVIL_VALUE = '<img src=x onerror="window.__xss=2">'

let pinia

beforeEach(() => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  window.__xss = undefined
  document.body.innerHTML = ''
})

afterEach(() => {
  document.body.innerHTML = ''
  delete window.__xss
})

function mountWithPinia(comp, options = {}) {
  return mount(comp, { global: { plugins: [pinia] }, ...options })
}

describe('键名 XSS：存为模板弹窗', () => {
  it('字段「保存为模板」弹窗不把恶意键名当 HTML 执行', async () => {
    const wrapper = mountWithPinia(FormField, {
      props: { keyName: EVIL_KEY, value: 1, parentPath: ['content', '0'] }
    })
    await wrapper.find('button[title="保存为模板"]').trigger('click')
    await nextTick()

    expect(document.body.querySelector('img')).toBeNull()
    expect(window.__xss).toBeUndefined()
    // 恶意键名应作为纯文本出现在提示里
    expect(document.body.textContent).toContain(EVIL_KEY)
    // 输入框默认值也不能被截断/注入
    expect(document.querySelector('#tpl-name-input').value).toBe(EVIL_KEY + '_tpl')
    wrapper.unmount()
  })

  it('「存为模板」弹窗中恶意路径不执行', async () => {
    const store = useStoryStore()
    store.loadCurJson({ content: { [EVIL_KEY]: { a: 1 } } })
    store.selectPath(['content', EVIL_KEY])

    const wrapper = mountWithPinia(PanelCenter)
    await nextTick()
    await wrapper.find('button[title="将当前数据保存为模板"]').trigger('click')
    await nextTick()

    expect(document.body.querySelector('img')).toBeNull()
    expect(window.__xss).toBeUndefined()
    wrapper.unmount()
  })
})

describe('树 / 表单 / 章节 / 模板视图只按文本渲染', () => {
  it('树视图：恶意键名与字符串值不生成节点', async () => {
    const store = useStoryStore()
    store.loadCurJson({ [EVIL_KEY]: EVIL_VALUE })
    const wrapper = mountWithPinia(OutlineView)
    await nextTick()

    expect(wrapper.element.querySelector('img')).toBeNull()
    const keys = wrapper.findAll('.tree-key').map(n => n.text())
    expect(keys).toContain(EVIL_KEY)
    const summaries = wrapper.findAll('.tree-summary').map(n => n.text())
    expect(summaries).toContain(EVIL_VALUE)
    wrapper.unmount()
  })

  it('表单视图：恶意字段名作为文本显示', async () => {
    const wrapper = mountWithPinia(FormField, {
      props: { keyName: EVIL_KEY, value: EVIL_VALUE, parentPath: ['content', '0'] }
    })
    await nextTick()

    expect(wrapper.element.querySelector('img')).toBeNull()
    expect(wrapper.find('.field-label').text()).toContain(EVIL_KEY)
    expect(wrapper.find('input.my-form-field').element.value).toBe(EVIL_VALUE)
    wrapper.unmount()
  })

  it('章节视图：恶意键名与值不生成节点', async () => {
    const store = useStoryStore()
    store.loadCurJson({ content: { [EVIL_KEY]: EVIL_VALUE } })
    store.selectPath(['content'])
    const wrapper = mountWithPinia(ChapterView)
    await nextTick()

    expect(wrapper.element.querySelector('img')).toBeNull()
    expect(wrapper.find('.chapter-key-label').text()).toBe(EVIL_KEY)
    expect(wrapper.find('.chapter-simple-input').element.value).toBe(EVIL_VALUE)
    wrapper.unmount()
  })

  it('模板视图：恶意模板名与标签不生成节点', async () => {
    const groups = {
      '分类': [{ key: EVIL_KEY, cfg: { label: EVIL_KEY, description: EVIL_VALUE } }]
    }
    const wrapper = mountWithPinia(TemplateTree, { props: { groups } })
    await nextTick()

    expect(wrapper.element.querySelector('img')).toBeNull()
    expect(wrapper.text()).toContain(EVIL_KEY)
    wrapper.unmount()
  })
})

describe('源码视图高亮不引入可执行节点', () => {
  it('JsonEditor 对恶意键名/值只做转义高亮', async () => {
    const store = useStoryStore()
    store.loadCurJson({ [EVIL_KEY]: EVIL_VALUE })
    const wrapper = mountWithPinia(JsonEditor, { attachTo: document.body })
    // 触发一次数据版本变化，确保 renderJSON 执行
    store.selectPath([])
    await nextTick()
    await nextTick()

    expect(wrapper.find('pre').element.querySelector('img')).toBeNull()
    // 源码是高亮后的 JSON 文本（内部引号已转义），只要求原始标签以文本形式存在
    expect(wrapper.find('pre').text()).toContain('<img src=x onerror=')
    expect(window.__xss).toBeUndefined()
    wrapper.unmount()
  })
})
