// ==========================================
// ChapterView.test.js — 章节列表对任意 JSON 结构的渲染回归测试
// 重点：数组里出现 null / 空字符串时不能因为 node[column] 崩溃
// ==========================================
import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ChapterView from './ChapterView.vue'
import { useStoryStore } from '../../../../stores/storyStore.js'

describe('ChapterView 任意结构渲染', () => {
  let pinia

  beforeEach(() => {
    localStorage.clear()
    pinia = createPinia()
    setActivePinia(pinia)
  })

  it('数组含 null / 空字符串 / 普通对象时正常渲染', () => {
    const store = useStoryStore()
    store.loadCurJson({ content: [null, '', { id: '0', text: '文本' }] })
    store.selectPath(['content'])

    let wrapper
    expect(() => {
      wrapper = mount(ChapterView, { global: { plugins: [pinia] } })
    }).not.toThrow()

    // 3 个数组元素都应各占一行
    expect(wrapper.findAll('.chapter-row')).toHaveLength(3)
    wrapper.unmount()
  })
})
