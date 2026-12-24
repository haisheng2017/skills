/* 语义数据 → 独立 SVG。所有图共用坐标系、图标和文字宽度检查。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReviewFigures = factory();
})(globalThis, () => {
  'use strict';
  const ink = '#112d43',
    body = '#334e62',
    gray = '#506a7d',
    rule = '#d4e0e8',
    paper = '#f4f8fb',
    white = '#ffffff';
  const blue = ['#2056b2', '#edf4ff', '#b6cdf4'],
    green = ['#007567', '#e8f8f4', '#9bd7ca'],
    purple = ['#6441ad', '#f3effe', '#d1c0ef'],
    gold = ['#994906', '#fff4e3', '#ebc78e'],
    slate = ['#365468', '#f0f5f8', '#cedce6'];
  const stage = {
    现状: blue,
    示例: green,
    限制: gold,
    提案: purple,
    后续: purple,
    验证: green,
    待核实: slate,
  };
  const font = "Arial, 'PingFang SC', 'Noto Sans CJK SC', sans-serif";
  const code = "Menlo, Consolas, 'Liberation Mono', 'PingFang SC', 'Noto Sans CJK SC', monospace";
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const no = (n) => String(n).padStart(2, '0');
  const round = (n) => Math.round(n * 10) / 10;
  function units(s, mono = false, bold = false) {
    let n = 0;
    for (const ch of s) {
      if (ch.codePointAt(0) > 127) {
        n += 1.02;
        continue;
      }
      if (mono) {
        n += 0.635;
        continue;
      }
      n +=
        (/[MW@%#&]/.test(ch)
          ? 0.99
          : /[A-Z]/.test(ch)
            ? 0.775
            : /[a-z0-9]/.test(ch)
              ? /[iltfrj]/.test(ch)
                ? 0.407
                : /[mw]/.test(ch)
                  ? 0.91
                  : 0.605
              : /[\s.,:;|!'()]/.test(ch)
                ? 0.355
                : 0.63) * (bold ? 1.055 : 1);
    }
    return n;
  }
  // 等宽测量与绘制解耦。优先保持单行；换行时保留标识符，优先在句读处分行。
  function splitLines(text, width, rows, widthOf) {
    const tokens = text.match(/[A-Za-z0-9_.@/+{}%-]+|./gu) || [];
    const memo = new Map();
    function best(start, remaining) {
      while (tokens[start] === ' ') start++;
      if (start >= tokens.length) return { score: 0, lines: [] };
      if (!remaining) return null;
      const key = start * 10 + remaining;
      if (memo.has(key)) return memo.get(key);
      let candidate = null,
        line = '';
      for (let j = start; j < tokens.length; j++) {
        line += tokens[j];
        if (tokens[j] === ' ') continue;
        const used = widthOf(line);
        if (used > width) break;
        let next = j + 1;
        while (tokens[next] === ' ') next++;
        if (
          next < tokens.length &&
          (/^[，。；、）】！？」…,.!?:：]/u.test(tokens[next]) || /[（【「“]$/u.test(line))
        )
          continue;
        const tail = best(next, remaining - 1);
        if (!tail) continue;
        const punctuation = /[，。；、！？：,.!?]$/u.test(line);
        const score =
          tail.score + Math.pow(1 - used / width, 2) + (next < tokens.length && !punctuation ? 0.14 : 0);
        if (!candidate || score < candidate.score) candidate = { score, lines: [line, ...tail.lines] };
      }
      memo.set(key, candidate);
      return candidate;
    }
    return best(0, rows)?.lines;
  }
  function fit(raw, w, size, min, lines, mono, bold) {
    const s = raw.replace(/\s+/g, ' ').trim();
    const width = units(s, mono, bold);
    for (let fs = size; fs >= min; fs--) if (width * fs <= w - 1) return { lines: [s], fs };
    for (let rows = 2; rows <= lines; rows++)
      for (let fs = size; fs >= min; fs--) {
        if (width * fs > (w + fs) * rows) continue;
        const out = splitLines(s, w - 1, rows, (t) => units(t, mono, bold) * fs);
        if (out) return { lines: out, fs };
      }
    throw Error(
      '文字超出图内宽度，请将这处文字缩短到约 ' +
        Math.floor((w / min / 1.02) * lines) +
        ' 个汉字，长路径请换成仓库与模块别名'
    );
  }
  function canvas(name, desc, id) {
    const arr = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600" role="img" aria-labelledby="title-${id} desc-${id}" xml:lang="zh-CN">`,
      `<title id="title-${id}">${esc(name)}</title><desc id="desc-${id}">${esc(desc)}</desc>`,
    ];
    function box(x, y, w, h, fill = paper, stroke = 'none', r = 12, sw = 1.5) {
      arr.push(
        '<rect x="' +
          round(x) +
          '" y="' +
          round(y) +
          '" width="' +
          round(w) +
          '" height="' +
          round(h) +
          '" fill="' +
          fill +
          '" rx="' +
          r +
          '" stroke="' +
          stroke +
          '" stroke-width="' +
          sw +
          '"/>'
      );
    }
    function path(d, color, sw = 2, fill = 'none', dash = '') {
      arr.push(
        '<path d="' +
          d +
          '" stroke="' +
          color +
          '" fill="' +
          fill +
          '" stroke-width="' +
          sw +
          '" stroke-linecap="round" stroke-linejoin="round"' +
          (dash ? ' stroke-dasharray="' + dash + '"' : '') +
          '/>'
      );
    }
    function line(x, y, a, b, c = rule, sw = 1.5, dash = '') {
      path('M' + round(x) + ' ' + round(y) + ' L' + round(a) + ' ' + round(b), c, sw, 'none', dash);
    }
    function dot(x, y, r, fill) {
      arr.push('<circle cx="' + x + '" cy="' + round(y) + '" r="' + r + '" fill="' + fill + '"/>');
    }
    function arrow(x, y, a, b, c = gray, dash = '', sw = 2.6) {
      let dx = Math.sign(a - x),
        dy = Math.sign(b - y);
      if (!!dx === !!dy) throw Error('箭头须水平或垂直');
      let ax = a - dx * 11,
        ay = b - dy * 11;
      line(x, y, ax, ay, c, sw, dash);
      path(
        'M' +
          round(ax + dy * 5.5) +
          ' ' +
          round(ay + dx * 5.5) +
          ' L' +
          round(a) +
          ' ' +
          round(b) +
          ' L' +
          round(ax - dy * 5.5) +
          ' ' +
          round(ay - dx * 5.5) +
          'Z',
        c,
        1,
        c
      );
    }
    // x 是文本框的左边，y 是垂直中心。容量不够时拒绝输出，避免裁掉条件或文件名。
    function t(
      x,
      y,
      w,
      text,
      size = 19,
      color = ink,
      weight = 500,
      align = 'start',
      rows = 1,
      mono = false,
      min = 16
    ) {
      const q = fit(text, w, size, Math.min(size, min), rows, mono, weight > 500);
      let xx = x + (align === 'middle' ? w / 2 : align === 'end' ? w : 0);
      q.lines.forEach((s, i) => {
        let yy = y + (i - (q.lines.length - 1) / 2) * q.fs * 1.28;
        arr.push(
          '<text x="' +
            round(xx) +
            '" y="' +
            round(yy + q.fs * 0.345) +
            '" font-family="' +
            (mono ? code : font) +
            '" font-size="' +
            q.fs +
            '" font-weight="' +
            weight +
            '" text-anchor="' +
            align +
            '" fill="' +
            color +
            '" data-left="' +
            round(x) +
            '" data-width="' +
            round(w) +
            '">' +
            esc(s) +
            '</text>'
        );
      });
    }
    function mid(x, y, w, text, size = 19, color = ink, weight = 600, rows = 1, mono = false, min = 16) {
      t(x, y, w, text, size, color, weight, 'middle', rows, mono, min);
    }
    function tag(x, y, w, h, text, c, solid = true, size = 18) {
      box(x, y, w, h, solid ? c[0] : c[1], 'none', 8);
      mid(x + 8, y + h / 2, w - 16, text, size, solid ? white : c[0], 650);
    }
    function glyph(x, y, k, c) {
      arr.push('<g transform="translate(' + round(x) + ',' + round(y) + ')">');
      const a = c[0];
      if (k === 'file') path('M6 3 H22 L30 11 V33 H6Z M22 3 V12 H30 M12 18 H24 M12 24 H21', a, 2.4);
      if (k === 'pool')
        path(
          'M3 9 C3 1 33 1 33 9 V27 C33 35 3 35 3 27 Z M3 9 C3 17 33 17 33 9 M3 18 C3 26 33 26 33 18',
          a,
          2.4
        );
      if (k === 'cube') path('M18 2 L33 10 V26 L18 34 L3 26 V10 Z M3 10 L18 18 L33 10 M18 18 V34', a, 2.4);
      if (k === 'server')
        for (const yy of [4, 21]) {
          box(2, yy, 32, 11, 'none', a, 3, 2.4);
          dot(9, yy + 5.5, 2, a);
          line(16, yy + 5.5, 28, yy + 5.5, a, 2.1);
        }
      arr.push('</g>');
    }
    function band(pair, c) {
      const labelWidth = Math.min(265, Math.max(162, Math.ceil(units(pair[0], false, true) * 18 + 25)));
      box(18, 518, 1164, 66, c[1], 'none', 11);
      tag(33, 533, labelWidth, 36, pair[0], c);
      t(54 + labelWidth, 551, 1105 - labelWidth, pair[1], 20, c[0], 600, 'start', 2, false, 17);
    }
    function head(x, y, w, h, title, c) {
      box(x, y, w, h, c[0], 'none', 12);
      box(x, y + h / 2, w, h / 2, c[0], 'none', 0);
      mid(x + 12, y + h / 2, w - 24, title, 22, white, 650);
    }
    box(0, 0, 1200, 600, white, 'none', 0);
    return {
      box,
      line,
      arrow,
      dot,
      t,
      mid,
      tag,
      glyph,
      head,
      band,
      finish: () => arr.join('\n') + '\n</svg>\n',
    };
  }
  function compare(c, g) {
    for (const [x, theme, s] of [
      [18, blue, g.left],
      [611, green, g.right],
    ]) {
      c.box(x, 14, 571, 488, theme[1]);
      c.t(x + 22, 49, 310, s.name, 24, theme[0], 650);
      c.t(x + 344, 49, 204, s.role, 18, theme[0], 500, 'end');
      const n = s.steps.length,
        h = n === 3 ? 81 : 119,
        gap = (324 - n * h) / (n - 1);
      s.steps.forEach(([title, desc], i) => {
        const y = 79 + i * (h + gap);
        c.box(x + 22, y, 527, h, white, theme[2]);
        c.glyph(x + 39, y + h / 2 - 18, ['file', 'cube', 'server'][i], theme);
        c.t(x + 92, y + h / 2 - 14, 440, title, 21, ink, 650);
        c.t(x + 92, y + h / 2 + 15, 440, desc, 18, body, 400);
        if (i < n - 1) c.arrow(x + 285, y + h + 2, x + 285, y + h + gap - 3, theme[0]);
      });
      c.mid(x + 20, 452, 531, s.result, 20, theme[0], 600, 2);
    }
  }
  function mapping(c, g, color, status) {
    c.box(18, 14, 1164, 88, blue[1]);
    c.tag(36, 39, 116, 38, '原流程', blue);
    g.before.forEach((s, i) => {
      const x = 167 + i * 342;
      c.mid(x, 58, 286, s, 20, blue[0], 600, 2);
      if (i < 2) c.arrow(x + 290, 58, x + 337, 58, blue[0]);
    });
    c.box(18, 117, 1164, 386, purple[1]);
    const label =
      { 现状: '当前流程', 限制: '受限流程', 验证: '验证对象', 待核实: '待核实', 示例: '示例变更' }[status] ||
      '拟变更';
    c.tag(36, 136, 116, 37, label, purple);
    c.t(174, 154, 990, g.lead, 21, purple[0], 650);
    g.inputs.forEach(([name, detail], i) => {
      const y = 195 + 151 * i;
      c.box(35, y, 306, 134, white, green[2]);
      c.glyph(51, y + 16, i ? 'file' : 'pool', green);
      c.t(96, y + 34, 230, name, 20, green[0], 650);
      c.t(53, y + 90, 271, detail, 18, body, 400, 'start', 2);
      c.arrow(345, y + 67, 386, y + 67, green[0]);
    });
    c.box(391, 195, 426, 285, white, purple[2]);
    c.head(391, 195, 426, 55, g.object, purple);
    const h = 215 / g.fields.length;
    g.fields.forEach(([key, value], i) => {
      const y = 257 + h * (i + 0.5);
      if (i) c.line(409, y - h / 2, 799, y - h / 2, purple[2], 1);
      c.t(408, y, 211, key, 18, body, 500, 'start', 1, true, 15);
      c.t(627, y, 172, value, 18, purple[0], 650, 'end', 1, false, 15);
    });
    c.arrow(819, 338, 856, 338, purple[0]);
    c.box(860, 195, 305, 285, white, purple[2]);
    c.glyph(876, 211, 'cube', purple);
    c.t(921, 229, 230, g.target[0], 20, purple[0], 650);
    g.target.slice(1).forEach((s, i) => {
      const y = 292 + 72 * i;
      if (i) c.line(876, y - 36, 1149, y - 36, purple[2], 1);
      c.t(877, y, 271, s, 18, ink, 500, 'start', 2);
    });
  }
  function sequence(c, g, color) {
    const dx = [111, 389, 667];
    c.box(18, 16, 742, 490, white, rule);
    g.actors.forEach((s, i) => {
      const x = dx[i];
      c.tag(x - 85, 31, 170, 45, s, color, false, 20);
      c.line(x, 78, x, 489, '#a8bdca', 1.7, '6 6');
    });
    g.events.forEach(([from, to, label, way], i) => {
      const x = dx[from - 1],
        xx = dx[to - 1],
        y = 128 + (348 * i) / (g.events.length - 1),
        back = way === '返回',
        clr = back ? gray : color[0];
      if (Math.abs(from - to) === 2) c.box(381, y - 33, 16, 28, white, 'none', 0);
      c.dot(x, y, 4, clr);
      c.arrow(x, y, xx, y, clr, back ? '7 5' : '', 2.15);
      c.mid(Math.min(x, xx) + 10, y - 18, Math.abs(xx - x) - 20, label, 18, back ? body : ink, 500);
      c.mid(26, y - 9, 40, no(i + 1), 15, gray, 600, 1, true);
    });
    c.box(780, 16, 402, 490, paper);
    c.head(780, 16, 402, 58, '关键判断', color);
    const h = 425 / g.notes.length;
    g.notes.forEach(([name, desc], i) => {
      const y = 76 + h * i;
      if (i) c.line(802, y, 1160, y, rule);
      c.t(802, y + h / 2 - 23, 358, name, 20, color[0], 650);
      c.t(802, y + h / 2 + 14, 358, desc, 18, body, 420, 'start', 2);
    });
  }
  function topology(c, g) {
    c.box(357, 15, 486, 139, slate[1], slate[2]);
    c.mid(373, 54, 454, g.control[0], 23, ink, 650);
    c.mid(373, 109, 454, g.control[1], 19, body, 450, 2);
    for (const [x, data, color] of [
      [18, g.left, green],
      [880, g.right, blue],
    ]) {
      c.box(x, 189, 302, 309, white, color[2]);
      c.head(x, 189, 302, 65, data[0], color);
      c.mid(x + 15, 318, 272, data[1], 19, ink, 600, 2);
      c.line(x + 21, 375, x + 281, 375, rule);
      c.mid(x + 15, 431, 272, data[2], 18, color[0], 600, 2);
    }
    c.line(169, 186, 169, 84, gray, 2, '6 5');
    c.arrow(169, 84, 353, 84, gray, '6 5', 2);
    c.line(1031, 186, 1031, 84, gray, 2, '6 5');
    c.arrow(1031, 84, 847, 84, gray, '6 5', 2);
    c.mid(38, 54, 305, g.links[0], 18, body, 550);
    c.mid(857, 54, 305, g.links[1], 18, body, 550);
    c.box(435, 240, 330, 210, green[1], green[2]);
    c.glyph(582, 261, 'pool', green);
    c.mid(447, 330, 306, g.store[0], 22, green[0], 650);
    c.mid(452, 393, 296, g.store[1], 18, body, 450, 2);
    for (const [x, label] of [
      [324, g.links[2]],
      [769, g.links[3]],
    ]) {
      c.arrow(x, 347, x + 106, 347, green[0]);
      c.mid(x, 307, 106, label, 18, green[0], 650, 2);
    }
  }
  function branches(c, g, color) {
    function strip(y, item) {
      c.box(18, y, 1164, 89, color[1]);
      c.t(39, y + 29, 1118, item[0], 22, color[0], 650);
      c.t(39, y + 61, 1118, item[1], 18, body, 450);
    }
    strip(14, g.entry);
    strip(413, g.commit);
    g.lanes.forEach(([name, a, b, gate], i) => {
      const x = 18 + 394 * i,
        k = [blue, green, purple][i];
      c.arrow(x + 188, 106, x + 188, 133, k[0]);
      c.box(x, 136, 376, 244, white, k[2]);
      c.head(x, 136, 376, 51, name, k);
      c.mid(x + 15, 221, 346, a, 20, ink, 600, 2);
      c.mid(x + 15, 279, 346, b, 18, body, 430, 2);
      c.line(x + 20, 312, x + 356, 312, k[2]);
      c.mid(x + 15, 345, 346, gate, 18, k[0], 620, 2);
      c.arrow(x + 188, 382, x + 188, 410, k[0]);
    });
  }
  function limits(c, g, color, status) {
    const cols = [
      [18, 160, '环节', slate],
      [191, 338, status === '待核实' ? '行为待核实' : '当前行为', green],
      [542, 306, '可能的影响', gold],
      [861, 321, '建议改法', purple],
    ];
    for (const [x, w, tag, k] of cols) c.t(x + 17, 35, w - 31, tag, 21, k[0], 650);
    const h = 450 / g.rows.length;
    g.rows.forEach((row, i) =>
      row.forEach((s, j) => {
        const [x, w, , color] = cols[j],
          y = 59 + h * i;
        c.box(x, y, w, h - 9, color[1], 'none', 10);
        if (!j) c.mid(x + 12, y + (h - 9) / 2, w - 24, s, 19, ink, 650, 2);
        else c.t(x + 17, y + (h - 9) / 2, w - 34, s, 19, ink, 500, 'start', g.rows.length < 5 ? 3 : 2);
      })
    );
  }
  function matrix(c, g) {
    const gap = 10,
      n = g.columns.length,
      w = (959 - (n - 1) * gap) / n,
      h = 420 / g.rows.length;
    c.mid(20, 44, 190, '当前 ↓   目标 →', 19, gray);
    g.columns.forEach((title, i) =>
      c.tag(223 + i * (w + gap), 19, w, 54, title, [slate, blue, green][i], true, 20)
    );
    g.rows.forEach(([name, ...cells], i) => {
      const y = 85 + i * h;
      c.box(18, y, 194, h - 10, slate[1]);
      c.mid(29, y + (h - 10) / 2, 172, name, 21, ink, 650, 2);
      cells.forEach(([a, b, v], j) => {
        const x = 223 + j * (w + gap),
          color = { 通过: green, 注意: purple, 拒绝: gold, 常规: slate }[v],
          midY = y + (h - 10) / 2;
        c.box(x, y, w, h - 10, v === '拒绝' ? gold[1] : white, color[2]);
        c.mid(x + 14, midY - 20, w - 28, a, 20, color[0], 650);
        c.mid(x + 14, midY + 16, w - 28, b, 18, body, 430, 2);
      });
    });
  }
  function paths(c, g) {
    c.box(18, 14, 1164, 52, slate[1]);
    for (const [x, text, k] of [
      [34, '环节', slate],
      [192, '来源仓库与路径', green],
      [612, '目标仓库与路径', purple],
      [977, '改动与核验', slate],
    ])
      c.t(x, 40, 200, text, 19, k[0], 650);
    const h = 430 / g.rows.length;
    g.rows.forEach(([label, a, b, test], i) => {
      const y = 72 + i * h + h / 2;
      if (i % 2 === 0) c.box(18, y - h / 2 + 2, 1164, h - 4, '#f6f9fc', 'none', 9);
      c.t(34, y, 142, label, 18, ink, 650, 'start', 2);
      c.t(192, y, 343, a, 17, green[0], 550, 'start', 1, true, 14);
      c.arrow(545, y, 591, y, slate[0], '', 2.1);
      c.t(608, y, 353, b, 17, purple[0], 550, 'start', 1, true, 14);
      c.t(976, y, 192, test, 17, body, 500, 'start', 2);
    });
  }
  function roadmap(c, g) {
    const h = 485 / g.rows.length;
    c.line(53, 18 + h / 2, 53, 503 - h / 2, rule, 3);
    g.rows.forEach(([name, action, check], i) => {
      const y = 18 + h * (i + 0.5),
        k = [green, blue, purple, gold, slate][i];
      c.dot(53, y, 24, k[0]);
      c.mid(30, y, 46, no(i + 1), 17, white, 650, 1, true);
      c.t(98, y, 186, name, 20, k[0], 650, 'start', 2);
      c.box(289, y - h / 2 + 6, 495, h - 12, k[1]);
      c.t(308, y, 456, action, 19, ink, 530, 'start', g.rows.length > 4 ? 2 : 3);
      c.arrow(795, y, 839, y, k[0]);
      c.box(851, y - h / 2 + 6, 331, h - 12, white, k[2]);
      c.t(871, y, 292, check, 18, ink, 540, 'start', g.rows.length > 4 ? 2 : 3);
    });
  }
  function api(c, g, color) {
    c.box(18, 14, 1164, 83, color[1]);
    c.t(39, 55, 149, '公共路径', 21, color[0], 650);
    c.t(190, 55, 966, g.prefix, 18, body, 550, 'start', 1, true, 15);
    const h = 399 / g.rows.length;
    g.rows.forEach(([title, method, path, use], i) => {
      const y = 106 + (i + 0.5) * h,
        k = ['GET', 'HEAD'].includes(method) ? green : method === 'DELETE' ? gold : purple;
      if (i % 2 === 0) c.box(18, y - h / 2 + 3, 1164, h - 6, paper, 'none', 9);
      c.t(35, y, 140, title, 18, ink, 650);
      c.tag(181, y - 17, 167, 34, method, k, false, 17);
      c.t(365, y, 428, path, 18, ink, 600, 'start', 1, true, 15);
      c.t(804, y, 360, use, 18, body, 450, 'start', 2);
    });
  }
  const drawers = { compare, mapping, sequence, topology, branches, limits, matrix, paths, roadmap, api };
  function render(p, n) {
    const id = no(n),
      c = canvas(p.title, p.status + '。' + p.band.join('，') + ' ' + p.caption.replace(/\*\*|`/g, ''), id),
      color = stage[p.status];
    try {
      drawers[p.kind](c, p.figure, color, p.status);
      c.band(p.band, color);
      return c.finish();
    } catch (e) {
      throw Error('图 ' + id + '（' + p.kind + '）　' + e.message);
    }
  }
  return { render, units, esc, no };
});
