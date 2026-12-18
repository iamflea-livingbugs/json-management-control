/* mock.js — 方向切换 + 静态 JSON 上色（无依赖）
   地址参数：?dir=A|B|C ，?shot=1 隐藏切换器与说明卡（截图用） */
(function () {
  var params = new URLSearchParams(location.search);
  var dir = (params.get('dir') || 'A').toUpperCase();
  if (['A', 'B', 'C'].indexOf(dir) === -1) dir = 'A';

  document.documentElement.className = 'dir-' + dir.toLowerCase();
  document.body.className = 'dir-' + dir.toLowerCase();
  if (params.get('shot') === '1') document.body.className += ' shot';

  Array.prototype.forEach.call(document.querySelectorAll('.switcher a'), function (a) {
    if (a.dataset.dir === dir) a.classList.add('on');
  });

  var titles = { A: '深色专业工作台', B: '浅色纸感编辑台', C: '高对比现代派' };
  document.title = '视觉方向稿 ' + dir + ' · ' + titles[dir];

  /* --- 极简 JSON 上色：键 / 字符串 / 数字 / 布尔 --- */
  var RE = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function paint(el) {
    var src = el.textContent;
    el.innerHTML = src.replace(RE, function (m, str, colon, bool, num) {
      if (str && colon) return '<span class="key">' + esc(str) + '</span>' + esc(colon);
      if (str) return '<span class="str">' + esc(str) + '</span>';
      if (bool) return '<span class="bool">' + esc(bool) + '</span>';
      return '<span class="num">' + esc(num) + '</span>';
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.code'), paint);
})();
