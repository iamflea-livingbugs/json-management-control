/* app.js — 三版布局的静态渲染与可点交互（不写文件、不改数据） */
(function () {
  var q = new URLSearchParams(location.search);
  var layout = q.get('layout') || 'table';
  if (['table', 'doc', 'focus'].indexOf(layout) === -1) layout = 'table';

  document.body.className = 'layout-' + layout + (q.get('shot') === '1' ? ' shot' : '');
  Array.prototype.forEach.call(document.querySelectorAll('.switcher a[data-l]'), function (a) {
    if (a.dataset.l === layout) a.classList.add('on');
  });

  /* ---------- 扁平化 ---------- */
  var LINES = [];
  DATA.scenes.forEach(function (sc, si) {
    sc.lines.forEach(function (ln) {
      LINES.push({
        no: LINES.length + 1,
        id: ln.id,
        speaker: ln.speaker,
        head: ln.head,
        voice: ln.voice,
        zh: ln.zh,
        en: ln.en,
        sceneIdx: si,
        sceneTitle: sc.title
      });
    });
  });

  var stat = {
    total: LINES.length,
    missEn: LINES.filter(function (l) { return !l.en; }).length,
    missVoice: LINES.filter(function (l) { return !l.voice; }).length
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-count="all"]'), function (el) { el.textContent = stat.total; });
  Array.prototype.forEach.call(document.querySelectorAll('[data-count="en"]'), function (el) { el.textContent = stat.missEn; });
  Array.prototype.forEach.call(document.querySelectorAll('[data-count="voice"]'), function (el) { el.textContent = stat.missVoice; });
  var l1Stat = document.getElementById('l1Stat');
  if (l1Stat) l1Stat.textContent = stat.total + ' 条 · 缺 en ' + stat.missEn + ' · 缺 voice ' + stat.missVoice;
  var l2Stat = document.getElementById('l2Stat');
  if (l2Stat) l2Stat.textContent = stat.total + ' 条 · ' + DATA.scenes.length + ' 场 · 缺 en ' + stat.missEn;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ==========================================================
     L1 表格
     ========================================================== */
  function buildTable() {
    var body = document.getElementById('l1Body');
    if (!body) return;
    var html = '';
    LINES.forEach(function (l) {
      var cls = [];
      if (!l.en) cls.push('no-en');
      if (!l.voice) cls.push('no-voice');
      html += '<tr data-no="' + l.no + '" data-id="' + l.id + '" class="' + cls.join(' ') + '">';
      html += '<td class="c-no">' + l.no + '</td>';
      html += '<td class="c-id">' + l.id + '</td>';
      html += '<td class="c-speaker"><input class="cell" data-field="speaker" value="' + esc(l.speaker) + '"></td>';
      html += '<td class="c-head"><input class="cell mono" data-field="head" value="' + esc(l.head) + '"></td>';
      html += '<td class="c-voice' + (l.voice ? '' : ' miss') + '"><input class="cell mono" data-field="voice" value="' + esc(l.voice) + '" placeholder="缺 voice"></td>';
      html += '<td class="c-zh"><input class="cell" data-field="zh" value="' + esc(l.zh) + '"></td>';
      html += '<td class="c-en' + (l.en ? '' : ' miss') + '"><input class="cell" data-field="en" value="' + esc(l.en) + '" placeholder="缺 en 翻译"></td>';
      html += '</tr>';
    });
    body.innerHTML = html;

    body.addEventListener('click', function (e) {
      var tr = e.target.closest('tr');
      if (!tr) return;
      Array.prototype.forEach.call(body.children, function (r) { r.classList.remove('sel'); });
      tr.classList.add('sel');
      document.getElementById('l1Sel').textContent = '第 ' + tr.dataset.no + ' 条 · ' + tr.dataset.id;
    });

    body.addEventListener('input', function (e) {
      var td = e.target.closest('td');
      if (!td) return;
      if (td.classList.contains('miss') && e.target.value.trim()) td.classList.remove('miss');
      if (!td.classList.contains('miss') && !e.target.value.trim() && e.target.dataset.field !== 'zh') td.classList.add('miss');
    });
  }

  function applyFilter(kind) {
    var rows = document.querySelectorAll('#l1Body tr');
    var term = (document.getElementById('l1Search') || {}).value || '';
    term = term.trim().toLowerCase();
    Array.prototype.forEach.call(rows, function (tr) {
      var okKind = kind === 'all' || (kind === 'no-en' && tr.classList.contains('no-en')) || (kind === 'no-voice' && tr.classList.contains('no-voice'));
      var text = tr.innerText.toLowerCase() + ' ' + tr.dataset.id.toLowerCase();
      var okTerm = !term || text.indexOf(term) !== -1;
      tr.style.display = okKind && okTerm ? '' : 'none';
    });
  }

  if (layout === 'table') {
    buildTable();
    Array.prototype.forEach.call(document.querySelectorAll('.filters .chip'), function (chip) {
      chip.addEventListener('click', function () {
        Array.prototype.forEach.call(document.querySelectorAll('.filters .chip'), function (c) { c.classList.remove('on'); });
        chip.classList.add('on');
        applyFilter(chip.dataset.filter);
      });
    });
    var search = document.getElementById('l1Search');
    if (search) search.addEventListener('input', function () {
      var on = document.querySelector('.filters .chip.on');
      applyFilter(on ? on.dataset.filter : 'all');
    });

    var colBtn = document.getElementById('colBtn');
    var colPop = document.getElementById('colPop');
    colBtn.addEventListener('click', function (e) { e.stopPropagation(); colPop.classList.toggle('open'); });
    document.addEventListener('click', function () { colPop.classList.remove('open'); });
    colPop.addEventListener('click', function (e) { e.stopPropagation(); });
    Array.prototype.forEach.call(colPop.querySelectorAll('input'), function (cb) {
      cb.addEventListener('change', function () {
        document.body.classList.toggle('hide-' + cb.dataset.col, !cb.checked);
      });
    });
  }

  /* ==========================================================
     L2 文档流
     ========================================================== */
  function buildDoc() {
    var outline = document.getElementById('l2Outline');
    var doc = document.getElementById('l2Doc');
    if (!outline || !doc) return;

    var ol = '<div class="ol-title">场景</div>';
    DATA.scenes.forEach(function (sc, i) {
      var miss = sc.lines.filter(function (l) { return !l.en; }).length;
      ol += '<div class="ol-item' + (i === 0 ? ' on' : '') + '" data-scene="' + i + '">' +
        '<span>' + esc(sc.title) + '</span><span class="cnt">' + sc.lines.length + (miss ? ' · 缺' + miss : '') + '</span></div>';
    });
    ol += '<div class="ol-miss">整片缺 en：<b>' + stat.missEn + '</b> 条<br>缺 voice：<b>' + stat.missVoice + '</b> 条</div>';
    outline.innerHTML = ol;

    var html = '';
    DATA.scenes.forEach(function (sc, i) {
      var miss = sc.lines.filter(function (l) { return !l.en; }).length;
      html += '<article class="scene' + (miss === 0 ? ' miss-none' : '') + '" id="scene-' + i + '">';
      html += '<header class="scene-head"><h2>' + esc(sc.title) + '</h2><span class="place">' + esc(sc.place) + '</span>' +
        '<span class="cnt">' + sc.lines.length + ' 条' + (miss ? ' · 缺译 <b>' + miss + '</b>' : '') + '</span></header>';
      var no = LINES.filter(function (l) { return l.sceneIdx === i; })[0].no - 1;
      sc.lines.forEach(function (ln, j) {
        no += 1;
        html += '<div class="line' + (!ln.en ? ' no-en' : '') + '" data-no="' + no + '" data-id="' + ln.id + '">';
        html += '<div class="no">' + no + '</div>';
        html += '<div class="body">';
        html += '<div><span class="who">' + esc(ln.speaker) + '</span><span class="meta2"><span>' + esc(ln.head) + '</span><span>' + (ln.voice ? esc(ln.voice) : '缺 voice') + '</span></span></div>';
        html += '<p class="zh" contenteditable="true" spellcheck="false">' + esc(ln.zh) + '</p>';
        html += ln.en
          ? '<p class="en" contenteditable="true" spellcheck="false">' + esc(ln.en) + '</p>'
          : '<p class="en empty" contenteditable="true" spellcheck="false">缺 en 翻译</p>';
        html += '</div>';
        html += '<div class="acts"><button title="在下方插入">＋</button><button title="删除">🗑</button></div>';
        html += '</div>';
      });
      html += '</article>';
    });
    doc.innerHTML = html;

    outline.addEventListener('click', function (e) {
      var item = e.target.closest('.ol-item');
      if (!item) return;
      Array.prototype.forEach.call(outline.querySelectorAll('.ol-item'), function (x) { x.classList.remove('on'); });
      item.classList.add('on');
      var card = document.getElementById('scene-' + item.dataset.scene);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    var dirty = 0;
    doc.addEventListener('click', function (e) {
      var line = e.target.closest('.line');
      if (!line) return;
      Array.prototype.forEach.call(doc.querySelectorAll('.line'), function (x) { x.classList.remove('sel'); });
      line.classList.add('sel');
    });
    doc.addEventListener('input', function (e) {
      var line = e.target.closest('.line');
      if (!line) return;
      if (!line.dataset.dirty) {
        line.dataset.dirty = '1';
        dirty += 1;
        document.getElementById('l2Dirty').textContent = dirty;
      }
      if (e.target.classList.contains('en') && e.target.textContent.trim()) e.target.classList.remove('empty');
    });
    doc.addEventListener('focusin', function (e) {
      var line = e.target.closest('.line');
      if (!line) return;
      Array.prototype.forEach.call(doc.querySelectorAll('.line'), function (x) { x.classList.remove('sel'); });
      line.classList.add('sel');
    });

    var missBtn = document.getElementById('l2Miss');
    missBtn.addEventListener('click', function () {
      missBtn.classList.toggle('on');
      document.body.classList.toggle('miss-only', missBtn.classList.contains('on'));
      if (missBtn.classList.contains('on')) doc.scrollTo({ top: 0 });
    });

    var s2 = document.getElementById('l2Search');
    s2.addEventListener('input', function () {
      var term = s2.value.trim().toLowerCase();
      Array.prototype.forEach.call(doc.querySelectorAll('.line'), function (line) {
        var hit = !term || line.innerText.toLowerCase().indexOf(term) !== -1;
        line.style.display = hit ? '' : 'none';
      });
    });
  }

  if (layout === 'doc') buildDoc();

  /* ==========================================================
     L3 单栏专注
     ========================================================== */
  var focus = { idx: 11, mode: 'line' };
  var pal = { open: false, items: [], cursor: 0 };

  function sceneOf(line) { return DATA.scenes[line.sceneIdx]; }

  function renderFocus() {
    var line = LINES[focus.idx];
    var sc = sceneOf(line);
    document.getElementById('f3Crumb').innerHTML =
      '<b>' + esc(sc.title) + '</b> / ' + line.id + ' / ' + (focus.idx + 1) + ' of ' + LINES.length;
    document.getElementById('f3Prog').textContent = (focus.idx + 1) + ' / ' + LINES.length;
    document.getElementById('f3FootInfo').textContent = '第 ' + (focus.idx + 1) + ' / ' + LINES.length + ' 条';
    document.getElementById('f3Bar').style.width = ((focus.idx + 1) / LINES.length * 100) + '%';

    var body = document.getElementById('f3Body');
    if (focus.mode === 'line') {
      var prev = LINES[focus.idx - 1];
      var next = LINES[focus.idx + 1];
      body.innerHTML =
        '<div class="focus-stack">' +
        (prev ? '<div class="fc-neighbor">↑ ' + prev.no + ' · ' + esc(prev.speaker) + ' · ' + esc(prev.zh) + '</div>' : '<div class="fc-neighbor"></div>') +
        '<div class="focus-card">' +
        '<div class="fc-meta"><span class="fc-who">' + esc(line.speaker) + '</span><span>' + esc(line.head) + '</span>' +
        '<span>' + (line.voice ? esc(line.voice) : '缺 voice') + '</span><span style="margin-left:auto">' + line.id + '</span></div>' +
        '<p class="fc-zh" contenteditable="true" spellcheck="false">' + esc(line.zh) + '</p>' +
        (line.en
          ? '<p class="fc-en" contenteditable="true" spellcheck="false">' + esc(line.en) + '</p>'
          : '<p class="fc-en empty" contenteditable="true" spellcheck="false">缺 en 翻译 —— 点击补写（不保存）</p>') +
        '<div class="focus-nav">' +
        '<button class="btn ghost" data-step="-1">← 上一条</button>' +
        '<button class="btn ghost" data-step="1">下一条 →</button>' +
        '</div></div>' +
        (next ? '<div class="fc-neighbor">↓ ' + next.no + ' · ' + esc(next.speaker) + ' · ' + esc(next.zh) + '</div>' : '<div class="fc-neighbor"></div>') +
        '</div>';
    } else {
      var html = '<div class="chapter-list"><div class="cl-head">' + esc(sc.title) + ' · ' + sc.lines.length + ' 条 · ' + esc(sc.place) + '</div>';
      LINES.forEach(function (l) {
        if (l.sceneIdx !== line.sceneIdx) return;
        html += '<div class="cl-line' + (l.no === line.no ? ' cur' : '') + '" data-idx="' + (l.no - 1) + '">' +
          '<div class="n">' + l.no + '</div><div><span class="who">' + esc(l.speaker) + '</span>' +
          '<p>' + esc(l.zh) + '</p>' +
          (l.en ? '<p class="en">' + esc(l.en) + '</p>' : '<p class="en empty">缺 en 翻译</p>') +
          '</div></div>';
      });
      html += '</div>';
      body.innerHTML = html;
    }
  }

  function stepFocus(d) {
    var next = focus.idx + d;
    if (next < 0 || next >= LINES.length) return;
    focus.idx = next;
    renderFocus();
  }

  function jumpTo(no) {
    focus.idx = no - 1;
    focus.mode = 'line';
    Array.prototype.forEach.call(document.querySelectorAll('#f3Mode button'), function (b) {
      b.classList.toggle('on', b.dataset.mode === 'line');
    });
    renderFocus();
  }

  function matchLine(l, term) {
    if (!term) return true;
    if (/缺译|缺\s*en|缺翻译/.test(term)) return !l.en;
    if (/缺\s*voice|缺语音/.test(term)) return !l.voice;
    return (l.zh + ' ' + l.en + ' ' + l.speaker + ' ' + l.id).toLowerCase().indexOf(term) !== -1;
  }

  function renderPalette(term) {
    term = (term || '').trim().toLowerCase();
    pal.items = LINES.filter(function (l) { return matchLine(l, term); }).slice(0, 40);
    pal.cursor = 0;
    var list = document.getElementById('palList');
    if (!pal.items.length) {
      list.innerHTML = '<li class="empty">没有匹配的台词</li>';
      return;
    }
    list.innerHTML = pal.items.map(function (l, i) {
      return '<li data-no="' + l.no + '" class="' + (i === 0 ? 'on' : '') + '">' +
        '<span class="k">' + l.no + '</span><span class="who">' + esc(l.speaker) + '</span>' +
        '<span class="t">' + esc(l.zh) + '</span>' +
        (!l.en ? '<span class="mark">缺译</span>' : '') + '</li>';
    }).join('');
  }

  function openPalette() {
    pal.open = true;
    document.getElementById('palette').classList.add('open');
    var input = document.getElementById('palInput');
    input.value = '';
    renderPalette('');
    input.focus();
  }

  function closePalette() {
    pal.open = false;
    document.getElementById('palette').classList.remove('open');
  }

  if (layout === 'focus') {
    renderFocus();

    document.getElementById('f3Body').addEventListener('click', function (e) {
      var step = e.target.closest('[data-step]');
      if (step) { stepFocus(Number(step.dataset.step)); return; }
      var cl = e.target.closest('.cl-line');
      if (cl) { jumpTo(Number(cl.dataset.idx) + 1); }
    });

    document.getElementById('f3Mode').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      focus.mode = b.dataset.mode;
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      renderFocus();
    });

    document.getElementById('f3PaletteBtn').addEventListener('click', openPalette);

    var palInput = document.getElementById('palInput');
    palInput.addEventListener('input', function () { renderPalette(palInput.value); });

    palInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!pal.items.length) return;
        pal.cursor = (pal.cursor + (e.key === 'ArrowDown' ? 1 : -1) + pal.items.length) % pal.items.length;
        Array.prototype.forEach.call(document.querySelectorAll('#palList li'), function (li, i) {
          li.classList.toggle('on', i === pal.cursor);
        });
      } else if (e.key === 'Enter') {
        var item = pal.items[pal.cursor];
        if (item) { jumpTo(item.no); closePalette(); }
      }
    });

    document.getElementById('palList').addEventListener('click', function (e) {
      var li = e.target.closest('li');
      if (!li) return;
      jumpTo(Number(li.dataset.no));
      closePalette();
    });

    document.getElementById('palette').addEventListener('click', function (e) {
      if (e.target.id === 'palette') closePalette();
    });

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        pal.open ? closePalette() : openPalette();
        return;
      }
      if (e.key === 'Escape' && pal.open) { closePalette(); return; }
      if (pal.open) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || e.target.isContentEditable) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stepFocus(1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stepFocus(-1); }
    });
  }
})();
