/* app.js — 三版通用 JSON 编辑器布局稿：渲染 + 可点交互（不写文件） */
(function () {
  var q = new URLSearchParams(location.search);
  var layout = (q.get('layout') || 'g1').toLowerCase();
  if (['g1', 'g2', 'g3'].indexOf(layout) === -1) layout = 'g1';
  var sampleKey = q.get('sample') || '';
  if (!SAMPLES[sampleKey]) sampleKey = 'config';
  var shot = q.get('shot') === '1';
  document.body.className = layout + (shot ? ' shot' : '');

  Array.prototype.forEach.call(document.querySelectorAll('.chrome a[data-l]'), function (a) {
    if (a.dataset.l === layout) a.classList.add('on');
  });
  Array.prototype.forEach.call(document.querySelectorAll('.chrome a[data-s]'), function (a) {
    a.href = '?layout=' + layout + '&sample=' + a.dataset.s;
    if (a.dataset.s === sampleKey) a.classList.add('on');
  });

  var S = {
    key: sampleKey,
    data: JSON.parse(JSON.stringify(SAMPLES[sampleKey].data)),
    path: (SAMPLES[sampleKey].defaultPath || []).slice(),
    tab: { g1: 'form', g2: 'form' },
    mode: 'auto',
    expanded: {},
    term: { g1: '', g2: '', g3: '' }
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function summarize(v) {
    var t = typeOf(v);
    if (t === 'null') return 'null';
    if (t === 'array') return '[' + v.length + ']';
    if (t === 'object') return '{' + Object.keys(v).length + ' 项}';
    if (t === 'string') { var s = JSON.stringify(v); return s.length > 34 ? s.slice(0, 33) + '…"' : s; }
    return String(v);
  }
  function childrenOf(v) {
    if (Array.isArray(v)) return v.map(function (x, i) { return [i, x]; });
    if (isObj(v)) return Object.keys(v).map(function (k) { return [k, v[k]]; });
    return null;
  }
  function getAt(path) {
    var v = S.data;
    for (var i = 0; i < path.length; i++) {
      if (v === null || typeof v !== 'object') return undefined;
      v = v[path[i]];
    }
    return v;
  }
  function pathLabel(path) {
    if (!path.length) return '(root)';
    var s = '';
    path.forEach(function (seg) {
      if (typeof seg === 'number') s += '[' + seg + ']';
      else s += (s ? '.' : '') + seg;
    });
    return s;
  }
  function bytesOf(v) {
    try { return new Blob([JSON.stringify(v)]).size; } catch (e) { return 0; }
  }
  function fmtBytes(n) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB'; }
  var BADGE = { string: 'str', number: 'num', boolean: 'bool', object: 'obj', array: 'arr', null: 'nul' };

  /* ---------- 全局提示 ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1900);
  }

  /* ---------- 树 ---------- */
  function buildRows(v, path, depth, term, selectedKey) {
    var kids = childrenOf(v);
    if (!kids) return [];
    var rows = [];
    kids.forEach(function (kv) {
      var k = kv[0], val = kv[1];
      var p = path.concat([k]);
      var pk = JSON.stringify(p);
      var childRows = buildRows(val, p, depth + 1, term, selectedKey);
      var match = !term || (String(k) + ' ' + summarize(val)).toLowerCase().indexOf(term) !== -1;
      if (!match && !childRows.length) return;
      var hasKids = !!childrenOf(val);
      var open = term ? true : !!S.expanded[pk];
      rows.push({
        key: typeof k === 'number' ? '[' + k + ']' : k,
        idx: typeof k === 'number',
        path: p, pk: pk, depth: depth, hasKids: hasKids, open: open,
        sum: summarize(val), sel: pk === selectedKey,
        isNull: val === null
      });
      if (hasKids && open) rows = rows.concat(childRows);
    });
    return rows;
  }

  function treeHTML(term) {
    var selectedKey = JSON.stringify(S.path);
    if (!childrenOf(S.data)) {
      return '<div class="trow' + (S.path.length ? '' : ' sel') + '" data-path=\'[]\' style="padding-left:6px">' +
        '<span class="caret"></span><span class="key">(root)</span>' +
        '<span class="sum">' + esc(summarize(S.data)) + '</span></div>';
    }
    var rows = buildRows(S.data, [], 0, (term || '').trim().toLowerCase(), selectedKey);
    if (!rows.length) return '<div style="padding:10px;color:var(--text-faint);font-size:11.5px">无匹配节点</div>';
    return rows.map(function (r) {
      return '<div class="trow' + (r.sel ? ' sel' : '') + '" data-path=\'' + esc(JSON.stringify(r.path)) + '\'' +
        ' style="padding-left:' + (6 + r.depth * 12) + 'px">' +
        '<span class="caret" data-toggle="' + esc(r.pk) + '">' + (r.hasKids ? (r.open ? '▾' : '▸') : '') + '</span>' +
        '<span class="' + (r.idx ? 'idx' : 'key') + '">' + esc(r.key) + '</span>' +
        '<span class="sum">' + esc(r.sum) + '</span>' +
        (r.isNull ? '<span class="flag">null</span>' : '') +
        '</div>';
    }).join('');
  }

  function mountTree(id, termKey) {
    var el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = treeHTML(S.term[termKey]);
    el.onclick = function (e) {
      var toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        e.stopPropagation();
        var pk = toggle.dataset.toggle;
        if (S.expanded[pk]) delete S.expanded[pk]; else S.expanded[pk] = 1;
        renderAll();
        return;
      }
      var row = e.target.closest('.trow');
      if (!row) return;
      selectPath(JSON.parse(row.dataset.path));
    };
  }

  function selectPath(path) {
    S.path = path;
    (path.length ? path : []).forEach(function (_, i) {
      S.expanded[JSON.stringify(path.slice(0, i + 1))] = 1;
    });
    renderAll();
  }

  /* ---------- 表单 ---------- */
  function formHTML(node, scope) {
    var t = typeOf(node);
    var html = '';
    if (t === 'object' || t === 'array') {
      var rows = [];
      childrenOf(node).forEach(function (kv) {
        var k = kv[0], v = kv[1], vt = typeOf(v);
        rows.push('<div class="frow">' +
          '<span class="fkey">' + esc(typeof k === 'number' ? '[' + k + ']' : k) + '</span>' +
          '<span class="badge ' + (BADGE[vt] || '') + '">' + vt + '</span>' +
          (vt === 'object' || vt === 'array'
            ? '<span class="summary">' + esc(summarize(v)) + '</span>' +
              '<button class="jump" data-goto=\'' + esc(JSON.stringify(S.path.concat([k]))) + '\'>跳转</button>'
            : vt === 'boolean'
              ? '<span class="fval"><select class="input sm"><option' + (v ? ' selected' : '') + '>true</option><option' + (!v ? ' selected' : '') + '>false</option></select></span>'
              : '<span class="fval"><input class="input sm" value="' + esc(v === null ? '' : String(v)) + '"' +
                (v === null ? ' placeholder="null" style="color:var(--text-faint)"' : '') + '></span>') +
          '<div class="acts"><button title="删除">🗑</button></div>' +
          '</div>');
      });
      html = (scope === 'g2' ? '' : '<div class="node-head"><h2>' + esc(pathLabel(S.path)) + '</h2>' +
        '<span class="meta">' + (t === 'array' ? node.length + ' 个元素' : Object.keys(node).length + ' 个键') + '</span></div>') +
        rows.join('') +
        '<div class="addbar">' +
        '<select class="input sm" style="width:132px"><option>字符串 ""</option><option>对象 {}</option><option>数组 []</option><option>null</option></select>' +
        '<button class="btn sm" data-act="add">＋ 添加</button>' +
        '<button class="btn sm" data-act="addtpl">按模板添加</button>' +
        '</div>';
    } else {
      html = '<div class="node-head"><h2>' + esc(pathLabel(S.path)) + '</h2>' +
        '<span class="meta">' + t + '</span></div>' +
        '<div class="frow">' +
        '<span class="fkey">值</span><span class="badge ' + (BADGE[t] || '') + '">' + t + '</span>' +
        '<span class="fval"><input class="input" value="' + esc(node === null ? '' : String(node)) + '"' +
        (node === null ? ' placeholder="null"' : '') + '></span>' +
        '</div>' +
        '<div class="notice" style="margin-top:12px">顶层是原始值（' + t + '），表单只提供单值编辑；结构操作请到树或源码。</div>';
    }
    return html;
  }

  /* ---------- 源码 ---------- */
  function sourceHTML(node) {
    var raw = JSON.stringify(node, null, 2);
    if (raw === undefined) raw = String(node);
    return '<pre class="code">' + highlight(raw) + '</pre>';
  }
  function highlight(src) {
    var RE = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
    return esc(src).replace(RE, function (m, s, colon, b, n) {
      var mm = m.replace(/&quot;/g, '"');
      if (s && colon) return '<span class="k">' + esc(s.replace(/&quot;/g, '"')) + '</span>' + colon;
      if (s) return '<span class="s">' + s + '</span>';
      if (b) return '<span class="b">' + b + '</span>';
      return '<span class="n">' + n + '</span>';
    });
  }

  /* ---------- G3 表格 ---------- */
  function isoInfo(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    if (!arr.every(function (x) { return isObj(x); })) return null;
    var keys = Object.keys(arr[0]);
    for (var i = 1; i < arr.length; i++) {
      var k2 = Object.keys(arr[i]);
      if (k2.length !== keys.length) return null;
      for (var j = 0; j < keys.length; j++) if (!Object.prototype.hasOwnProperty.call(arr[i], keys[j])) return null;
    }
    return keys;
  }

  function tableHTML(arr, keys) {
    var head = '<th class="rowno">#</th>' + keys.map(function (k) {
      var types = {};
      arr.forEach(function (o) { types[typeOf(o[k])] = 1; });
      var t = Object.keys(types).join('|');
      return '<th>' + esc(k) + '<span class="t">' + esc(t) + '</span></th>';
    }).join('') + '<th></th>';

    var body = arr.map(function (o, i) {
      var cells = keys.map(function (k) {
        var v = o[k], t = typeOf(v);
        if (t === 'object' || t === 'array') {
          return '<td><span class="summary" style="color:var(--text-faint);font-family:var(--mono);font-size:11px">' +
            esc(summarize(v)) + '</span> ' +
            '<button class="jump" data-goto=\'' + esc(JSON.stringify(S.path.concat([i, k]))) + '\'>跳转</button></td>';
        }
        return '<td><input class="cell' + (v === null ? ' is-null' : '') + '" value="' +
          esc(v === null ? '' : String(v)) + '"' + (v === null ? ' placeholder="null"' : '') + '></td>';
      }).join('');
      return '<tr data-index="' + i + '"><td class="rowno">' + i + '</td>' + cells +
        '<td><button class="del" title="删除该行">🗑</button></td></tr>';
    }).join('');

    return '<div class="notice">检测到 <b>' + arr.length + ' 个元素结构完全一致</b>的对象数组 —— 已自动使用表格视图（条件视图，切换其它节点会自动回退）。</div>' +
      '<div class="tablewrap"><table class="gtable"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="addbar"><button class="btn sm" data-act="rowinsert">↕ 在中间插入行</button>' +
      '<button class="btn sm" data-act="rowappend">＋ 追加一行</button>' +
      '<span style="color:var(--text-faint);font-size:11px">行内值可直接改，嵌套值需跳转</span></div>';
  }

  /* ---------- 渲染 ---------- */
  function currentTab(scope) { return scope === 'g2' ? S.tab.g2 : S.tab.g1; }

  function editorHTML(scope) {
    var node = getAt(S.path);
    if (node === undefined) return '<div class="notice">路径已失效</div>';
    var tab = currentTab(scope);
    return tab === 'source' ? sourceHTML(node) : formHTML(node, scope);
  }

  function g3HTML() {
    var node = getAt(S.path);
    if (node === undefined) return '<div class="notice">路径已失效</div>';
    var iso = isoInfo(node);
    var mode = S.mode;
    if (mode === 'source') return sourceHTML(node);
    if (mode === 'form') return formHTML(node, 'g3');
    if (mode === 'table') {
      return iso ? tableHTML(node, iso)
        : '<div class="notice">当前节点不是<b>同构对象数组</b>（' + typeOf(node) + '），表格视图不适用。</div>' + formHTML(node, 'g3');
    }
    // auto
    if (iso) return tableHTML(node, iso);
    return '<div class="notice">当前节点为 <b>' + typeOf(node) + '</b>，不是同构对象数组 —— 自动回退到表单视图（可切源码）。</div>' + formHTML(node, 'g3');
  }

  function crumbsHTML() {
    var html = '<span class="crumb' + (S.path.length ? '' : ' on') + '" data-goto=\'[]\'>(root)</span>';
    S.path.forEach(function (seg, i) {
      html += '<span class="arrow">›</span><span class="crumb' + (i === S.path.length - 1 ? ' on' : '') +
        '" data-goto=\'' + esc(JSON.stringify(S.path.slice(0, i + 1))) + '\'>' + esc(seg) + '</span>';
    });
    return html;
  }

  function statusText(node) {
    var t = typeOf(node);
    var n = Array.isArray(node) ? node.length + ' 个元素'
      : isObj(node) ? Object.keys(node).length + ' 个键' : '原始值';
    return t + ' · ' + n + ' · ' + fmtBytes(bytesOf(node));
  }

  function setText(id, v) { var el = document.getElementById(id); if (el) el.textContent = v; }

  function renderAll() {
    var node = getAt(S.path);

    mountTree('g1-tree', 'g1');
    mountTree('g2-tree', 'g2');
    mountTree('g3-tree', 'g3');

    setText('g1-count', summarize(S.data));
    setText('g2-count', summarize(S.data));
    setText('g3-count', summarize(S.data));

    var g1e = document.getElementById('g1-editor');
    if (g1e) { g1e.innerHTML = editorHTML('g1'); bindEditor(g1e); }
    var g2e = document.getElementById('g2-body');
    if (g2e) { g2e.innerHTML = editorHTML('g2'); bindEditor(g2e); }
    var g3e = document.getElementById('g3-editor');
    if (g3e) { g3e.innerHTML = g3HTML(); bindEditor(g3e); }

    var pv = document.getElementById('g1-prev-body');
    if (pv) pv.innerHTML = highlight(JSON.stringify(node, null, 2) || String(node));
    var pv2 = document.getElementById('g2-prev-body');
    if (pv2) pv2.innerHTML = highlight(JSON.stringify(node, null, 2) || String(node));
    var pv3 = document.getElementById('g3-prev-body');
    if (pv3) pv3.innerHTML = highlight(JSON.stringify(node, null, 2) || String(node));

    var cr = document.getElementById('g2-crumbs');
    if (cr) cr.innerHTML = crumbsHTML();

    setText('g2-card-title', pathLabel(S.path));
    setText('g2-card-type', typeOf(node));
    setText('g1-type', typeOf(node));
    setText('g3-type', typeOf(node));
    setText('g2-foot-meta', summarize(node));

    setText('g1-path', pathLabel(S.path));
    setText('g2-path', pathLabel(S.path));
    setText('g3-path', pathLabel(S.path));
    setText('g1-stat', statusText(node));
    setText('g2-stat', statusText(node));
    setText('g3-stat', statusText(node));

    var name = SAMPLES[S.key].label + '.json';
    ['g1-name', 'g2-name', 'g3-name'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (el.tagName === 'INPUT') el.value = name; else el.textContent = name;
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {
      b.classList.toggle('on', currentTab(b.dataset.scope) === b.dataset.tab);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#g3-seg button'), function (b) {
      b.classList.toggle('on', S.mode === b.dataset.mode);
    });
  }

  /* ---------- 编辑器交互 ---------- */
  function bindEditor(el) {
    el.querySelectorAll('[data-goto]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        selectPath(JSON.parse(b.dataset.goto));
      };
    });
  }

  document.addEventListener('click', function (e) {
    var goto = e.target.closest('[data-goto]');
    if (goto) {
      selectPath(JSON.parse(goto.dataset.goto));
      return;
    }
    var tab = e.target.closest('[data-tab]');
    if (tab) {
      S.tab[tab.dataset.scope] = tab.dataset.tab;
      renderAll();
      return;
    }
    var mode = e.target.closest('#g3-seg button');
    if (mode) { S.mode = mode.dataset.mode; renderAll(); return; }

    var act = e.target.closest('[data-act]');
    if (act) {
      var a = act.dataset.act;
      if (a === 'clean') { openClean(); return; }
      if (a === 'undo' || a === 'redo' || a === 'save' || a === 'saveas' || a === 'download' || a === 'import' || a === 'new' || a === 'format' || a === 'rowinsert' || a === 'rowappend' || a === 'add' || a === 'addtpl') {
        toast('静态稿：' + labelOf(a) + ' 不会真正执行');
        return;
      }
      toast('静态稿：' + labelOf(a) + ' 不会真正执行');
      return;
    }

    var collapse = e.target.closest('[data-collapse]');
    if (collapse) {
      var id = collapse.dataset.collapse;
      var col = document.getElementById(id + '-prev');
      col.classList.toggle('collapsed');
      var isC = col.classList.contains('collapsed');
      document.querySelectorAll('[data-collapse="' + id + '"]').forEach(function (b) {
        if (b.classList.contains('btn')) b.textContent = isC ? '◀' : '▶';
      });
      return;
    }
  });

  function labelOf(a) {
    return ({
      undo: '撤销', redo: '重做', save: '覆盖保存', saveas: '另存为', download: '下载 JSON',
      import: '导入', new: '新建', format: '格式化', rowinsert: '插入行', rowappend: '追加行',
      add: '添加字段', addtpl: '按模板添加', tpl: '模板', labels: '标签'
    })[a] || a;
  }

  /* ---------- 菜单 ---------- */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-menu]');
    document.querySelectorAll('.menu.open').forEach(function (m) {
      if (!btn || m.dataset.menuPanel !== btn.dataset.menu) m.classList.remove('open');
    });
    if (btn) {
      var panel = document.querySelector('[data-menu-panel="' + btn.dataset.menu + '"]');
      panel.classList.toggle('open');
      e.stopPropagation();
    }
  });

  /* ---------- 纯净版对话框 ---------- */
  var mask = document.getElementById('mask');
  function findRemovals(v, path, out) {
    if (v === null || v === '' || (isObj(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length)) {
      if (path.length) out.push(pathLabel(path) + '  (' + (v === null ? 'null' : v === '' ? '""' : Array.isArray(v) ? '[]' : '{}') + ')');
      return;
    }
    var kids = childrenOf(v);
    if (kids) kids.forEach(function (kv) { findRemovals(kv[1], path.concat([kv[0]]), out); });
  }
  function openClean() {
    var out = [];
    findRemovals(S.data, [], out);
    var body = document.getElementById('clean-body');
    body.innerHTML = out.length
      ? '共 <b>' + out.length + '</b> 个字段会被删除（空字符串 / null / 空对象 / 空数组）：<br>' +
        out.slice(0, 12).map(function (p) { return '<code>' + esc(p) + '</code>'; }).join('<br>') +
        (out.length > 12 ? '<br>… 其余 ' + (out.length - 12) + ' 项' : '') +
        '<br><br>确认后才会生成纯净版文件（本稿为静态模拟，不会产生文件）。'
      : '当前数据中没有空字符串 / null / 空对象，纯净版与原文件内容一致。';
    mask.classList.add('open');
  }
  document.getElementById('clean-cancel').onclick = function () { mask.classList.remove('open'); };
  document.getElementById('clean-ok').onclick = function () {
    mask.classList.remove('open');
    toast('静态稿：未生成纯净版文件');
  };
  mask.onclick = function (e) { if (e.target === mask) mask.classList.remove('open'); };

  /* ---------- 搜索 / 路径跳转 ---------- */
  ['g1', 'g2', 'g3'].forEach(function (scope) {
    var input = document.getElementById(scope + '-search');
    if (!input) return;
    input.addEventListener('input', function () {
      S.term[scope] = input.value;
      mountTree(scope + '-tree', scope);
    });
  });

  var jump = document.getElementById('g2-jump');
  if (jump) {
    jump.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var path = parsePath(jump.value);
      if (path === null || getAt(path) === undefined) { toast('路径不存在：' + jump.value); return; }
      selectPath(path);
      toast('已跳转到 ' + pathLabel(path));
    });
  }

  function parsePath(str) {
    str = (str || '').trim();
    if (!str || str === '(root)' || str === '$') return [];
    str = str.replace(/^\$\.?/, '');
    var parts = [], re = /([^.[\]]+)|\[(\d+)\]/g, m;
    while ((m = re.exec(str))) parts.push(m[2] !== undefined ? Number(m[2]) : m[1]);
    return parts;
  }

  /* ---------- 初始展开：当前路径的所有祖先 + 根层级 ---------- */
  (function initExpanded() {
    S.path.forEach(function (_, i) { S.expanded[JSON.stringify(S.path.slice(0, i + 1))] = 1; });
    if (!Array.isArray(S.data)) {
      var top = childrenOf(S.data) || [];
      top.forEach(function (kv) { S.expanded[JSON.stringify([kv[0]])] = 1; });
    }
  })();

  renderAll();
})();
