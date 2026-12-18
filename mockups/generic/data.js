/* 通用 JSON 编辑器布局稿 · 多份结构完全不同的样例 */
window.SAMPLES = {
  config: {
    label: 'deep-object',
    desc: '深层嵌套对象 + 混合数组',
    data: {
      app: {
        name: 'atlas-console',
        version: '3.8.2',
        build: { channel: 'stable', commit: 'a41f9c2', time: '2026-12-18T09:12:44Z' },
        experimental: {
          features: {
            vectorSearch: {
              enabled: true,
              threshold: 0.82,
              index: { type: 'hnsw', m: 16, ef: 200 },
              fallback: null
            },
            coldStart: { enabled: false, budgetMs: 0 }
          }
        }
      },
      servers: [
        { id: 'cn-north-1', host: '10.0.0.11', port: 8080, tls: true, tags: ['edge', 'prod'], meta: {} },
        { id: 'cn-east-2', host: '10.0.0.24', port: 8080, tls: true, tags: ['edge'], meta: { region: 'east', note: '' } },
        { id: 'cn-west-3', host: '10.0.0.31', port: 9090, tls: false, tags: [], meta: null }
      ],
      limits: { maxUsers: 5000, maxConn: 1200, note: '' },
      flags: { beta: null, legacy: false, zero: 0 }
    },
    defaultPath: ['app', 'experimental', 'features', 'vectorSearch']
  },

  users: {
    label: 'isomorphic-array',
    desc: '顶层数组 · 元素结构一致',
    data: [
      { id: 'u_1041', name: '林知夏', email: 'zhixia@atlas.dev', role: 'editor', active: true, team: 'content', quota: 12 },
      { id: 'u_1042', name: '周砚', email: 'zhouyan@atlas.dev', role: 'viewer', active: false, team: 'ops', quota: 4 },
      { id: 'u_1043', name: '陈默', email: 'chenmo@atlas.dev', role: 'admin', active: true, team: 'platform', quota: 30 },
      { id: 'u_1044', name: '苏迟', email: 'suchi@atlas.dev', role: 'editor', active: true, team: 'content', quota: 18 },
      { id: 'u_1045', name: '何以舟', email: 'hezhou@atlas.dev', role: 'viewer', active: true, team: 'design', quota: 6 },
      { id: 'u_1046', name: '沈青', email: 'shenqing@atlas.dev', role: 'editor', active: false, team: 'ops', quota: 9 },
      { id: 'u_1047', name: '罗望', email: 'luowang@atlas.dev', role: 'viewer', active: true, team: 'design', quota: 2 },
      { id: 'u_1048', name: '程野', email: 'chengye@atlas.dev', role: 'admin', active: true, team: 'platform', quota: 44 }
    ],
    defaultPath: []
  },

  mixed: {
    label: 'mixed-array',
    desc: '对象内含混合类型数组',
    data: {
      id: 'm-0001',
      title: '混合类型与异常值',
      values: [1, 'two', null, true, { k: 1 }, [3, 4], {}, ''],
      matrix: [[1, 2], [3, 4], [5, null]],
      nested: { deep: { deeper: { deepest: { value: 'bottom' } } } }
    },
    defaultPath: ['values']
  },

  edge: {
    label: 'empty-values',
    desc: 'null / 空对象 / 空数组 / 空字符串',
    data: {
      emptyString: '',
      emptyObject: {},
      emptyArray: [],
      nullValue: null,
      zero: 0,
      falseValue: false,
      nested: { a: { b: { c: null } } }
    },
    defaultPath: []
  },

  primitive: {
    label: 'top-level-primitive',
    desc: '顶层原始值（字符串）',
    data: 'draft-2026-12-19T03:10:00Z::release-candidate::schema-v2',
    defaultPath: []
  }
}
