/* 单文件阅读版和可搬运的图源包，CLI 与工作台共用此模块。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./schema.js'), require('./figures.js'));
  else root.TechReview = factory(root.ReviewInput, root.ReviewFigures);
})(globalThis, (input, figures) => {
  'use strict';
  const { esc, no, units, render } = figures;
  const logo =
      '<svg class="logo" aria-hidden="true" width="33" height="35" viewBox="0 0 33 35" fill="none"><path d="m1 23 15.5 8.8L32 23" stroke="#633eb1" stroke-width="3.3"/><path d="m1 16 15.5 8.8L32 16" stroke="#007567" stroke-width="3.3"/><path d="M1 9 16.5.5 32 9l-15.5 8.7Z" fill="#2056b2"/></svg>',
    expand =
      '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>';
  const colors = {
    现状: 'blue',
    示例: 'green',
    限制: 'gold',
    提案: 'plum',
    后续: 'plum',
    验证: 'green',
    待核实: 'navy',
  };
  const prefix = {
    现状: '现有流程',
    示例: '示例推演',
    限制: '当前限制',
    提案: '方案建议',
    后续: '演进方向',
    验证: '验证记录',
    待核实: '待核实',
  };
  function inline(raw) {
    return String(raw)
      .split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g)
      .map((x) => {
        if (x.length >= 3 && x[0] === '`' && x.endsWith('`'))
          return '<code>' + esc(x.slice(1, -1)) + '</code>';
        if (x.length >= 5 && x.startsWith('**') && x.endsWith('**'))
          return '<strong>' + esc(x.slice(2, -2)) + '</strong>';
        return esc(x).replace(/\n/g, '<br>');
      })
      .join('');
  }
  const plain = (s) => s.replace(/\*\*|`/g, '');
  function highlight(raw, lang) {
    const escKey = (txt, t) => '<span class="' + t + '">' + esc(txt) + '</span>';
    if (lang === 'json') {
      return raw
        .split(/("(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b)/g)
        .map((v, i, all) =>
          i % 2
            ? escKey(
                v,
                (all[i + 1] || '').trimStart().startsWith(':') ? 'key' : v.startsWith('"') ? 'str' : 'val'
              )
            : esc(v)
        )
        .join('');
    }
    if (lang === 'yaml' || lang === 'yml') {
      return raw
        .split('\n')
        .map((x) => {
          let m = x.match(/^(\s*(?:-\s*)?)([\w.-]+)(:\s*)(.*)$/);
          return m ? esc(m[1]) + escKey(m[2], 'key') + m[3] + escKey(m[4], 'str') : esc(x);
        })
        .join('\n');
    }
    return esc(raw);
  }
  function sample(s, lang = 'text', hide = false) {
    return (
      '<div class="sample"' +
      (hide ? ' hidden' : '') +
      '><span class="format">' +
      esc(lang.toUpperCase()) +
      '</span><button type="button" class="copy">复制</button><pre><code>' +
      highlight(s, lang.toLowerCase()) +
      '</code></pre></div>'
    );
  }
  function table(rows) {
    const row = (cells, k) =>
      '<tr>' + cells.map((v) => '<' + k + '>' + inline(v) + '</' + k + '>').join('') + '</tr>';
    return (
      '<div class="table-wrap"><table><thead>' +
      row(rows[0], 'th') +
      '</thead><tbody>' +
      rows
        .slice(1)
        .map((v) => row(v, 'td'))
        .join('') +
      '</tbody></table></div>'
    );
  }
  function detail(d, id) {
    let parts = [];
    if (d.text) parts.push('<p>' + inline(d.text) + '</p>');
    if (d.bullets) parts.push('<ul>' + d.bullets.map((t) => '<li>' + inline(t) + '</li>').join('') + '</ul>');
    if (d.table) parts.push(table(d.table));
    if (d.code) parts.push(sample(d.code, d.language));
    if (d.samples) {
      parts.push(
        '<div class="variants"><div class="variant-bar" role="group" aria-label="示例">' +
          d.samples
            .map(
              ([name], i) =>
                '<button type="button" data-sample="' +
                i +
                '" aria-pressed="' +
                (i === 0) +
                '">' +
                esc(name) +
                '</button>'
            )
            .join('') +
          '</div>' +
          d.samples.map(([, lang, s], i) => sample(s, lang, i !== 0)).join('') +
          '</div>'
      );
    }
    return (
      '<details id="' + id + '"><summary>' + esc(d.title) + '</summary>' + parts.join('\n') + '</details>'
    );
  }
  function mdSafe(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function note(s) {
    return s
      .split(/(`[^`\n]+`)/g)
      .map((p, i) => (i % 2 ? p : mdSafe(p)))
      .join('');
  }
  function mdCode(s, l = 'text') {
    const fence = '`'.repeat(Math.max(3, ...(s.match(/`+/g) || []).map((v) => v.length + 1)));
    return fence + l + '\n' + s + '\n' + fence;
  }
  function mdDetail(d) {
    const lines = ['<details>', '<summary>' + mdSafe(d.title) + '</summary>', ''];
    if (d.text) lines.push(note(d.text), '');
    if (d.bullets) lines.push(...d.bullets.map((x) => '- ' + note(x)), '');
    if (d.table) {
      const row = (a) =>
        '| ' + a.map((v) => note(v).replace(/\|/g, '\\|').replace(/\n/g, '<br>')).join(' | ') + ' |';
      lines.push(row(d.table[0]), row(d.table[0].map(() => '---')), ...d.table.slice(1).map(row), '');
    }
    if (d.code) lines.push(mdCode(d.code, d.language), '');
    if (d.samples)
      for (const [label, l, code] of d.samples)
        lines.push('**' + mdSafe(label) + '**', '', mdCode(code, l), '');
    lines.push('</details>', '');
    return lines.join('\n');
  }
  function parse(raw) {
    // 离线阅读版可以单独交还给编辑者。只提取数据块，不加载页面或执行其中的脚本。
    if (raw.trimStart().startsWith('<')) {
      const source = raw.match(/<script id="review-source" type="application\/json">([\s\S]*?)<\/script>/);
      if (!source)
        throw Error('这份 HTML 没有内嵌源稿。分享版无法重新导入，请选择本工具的可编辑 HTML 或 review.json。');
      raw = source[1];
    }
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch (e) {
      if (!cleaned) throw Error('请先粘贴或导入图文稿 JSON。');
      const pos = e.message.match(/position (\d+)/i);
      const prefix = pos ? cleaned.slice(0, Number(pos[1])) : cleaned;
      const lines = prefix.split('\n'),
        row = lines.length,
        col = lines.at(-1).length + 1;
      const src =
        pos || /end of JSON/i.test(e.message) ? '第 ' + row + ' 行，第 ' + col + ' 列附近' : '输入内容';
      throw Error(src + ' 无法解析为 JSON。请检查引号、逗号、括号和换行，去掉对象外的解说。');
    }
  }
  function compose(doc, assets, { share = false } = {}) {
    input.validate(doc);
    const files = {},
      links = [],
      extras = [],
      sections = [],
      markdown = ['# ' + mdSafe(doc.title), '', note(doc.decision), ''];
    const groupTitle = doc.revision || doc.brand;
    const total = no(doc.pages.length);
    const template = assets['reader.html'];
    if (doc.context) markdown.push(note(doc.context), '');
    let last = '';
    const checks = [];
    doc.pages.forEach((p, i) => {
      let n = no(i + 1),
        key = 's' + n,
        status = p.status,
        cls = colors[status],
        group = p.group || prefix[status],
        short = p.nav || p.title;
      const picture = render(p, i + 1);
      const name = 'diagrams/' + n + '-' + p.kind + '.svg';
      if (!share) files[name] = picture;
      if (group !== last) links.push('<div class="group">' + esc(group) + '</div>');
      last = group;
      links.push(
        '<a class="jump ' + cls + '" href="#' + key + '"><b>' + n + '</b><span>' + esc(short) + '</span></a>'
      );
      const details = share ? [] : (p.details || []).slice();
      if (!share && p.evidence) details.push({ title: '依据与验证边界', bullets: p.evidence });
      if (units(p.title, false, true) > 36) checks.push('图 ' + n + ' 标题在打印时可能折行');
      const cap = plain(p.caption);
      if (units(cap) > 112) checks.push('图 ' + n + ' 图注建议缩到两行内');
      if (!p.nav && units(p.title) > 13) checks.push('图 ' + n + ' 可用 nav 缩短目录文字');
      const dhtml = details
        .map((d, k) => {
          const id = 'd' + n + '-' + no(k + 1);
          if (d.shortcut)
            extras.push('<a data-open="' + id + '" href="#' + id + '">' + esc(d.shortcut) + '</a>');
          return detail(d, id);
        })
        .join('\n');
      const title = esc(p.title),
        label = esc(status),
        caption = inline(p.caption);
      const printTitle = i === 0 && doc.pages.length > 1 && units(doc.title) <= 33 ? esc(doc.title) : title;
      sections.push(
        '<section class="page ' +
          cls +
          '" id="' +
          key +
          '" data-index="' +
          n +
          '">\n' +
          '<div class="printhead"><span class="p-brand">' +
          logo +
          esc(doc.brand) +
          ' <em>/</em> ' +
          esc(group) +
          '</span><span class="p-tag">' +
          label +
          '</span></div>\n' +
          '<div class="screenhead"><div class="num">' +
          n +
          '</div><h2><span class="stage">' +
          label +
          ' · </span>' +
          title +
          '</h2><button class="expand" type="button" aria-label="放大图 ' +
          n +
          '" data-zoom="' +
          n +
          '">' +
          expand +
          '<span>放大</span></button></div>\n' +
          '<h2 class="print-title">' +
          printTitle +
          '</h2>\n' +
          '<figure><button class="frame" type="button" data-zoom="' +
          n +
          '" aria-label="图 ' +
          n +
          '，' +
          title +
          '，点击放大">' +
          picture +
          '</button></figure>' +
          '<p class="caption">' +
          caption +
          '</p><p class="takeaway">' +
          caption +
          '</p>\n' +
          dhtml +
          '<div class="printfoot"><span>' +
          esc(groupTitle) +
          '　 /　 ' +
          (i === 0 && printTitle !== title ? title : esc(short)) +
          '</span><span>' +
          n +
          '　/　' +
          total +
          '</span></div>\n</section>'
      );
      if (!share)
        markdown.push(
          '## ' + n + '　' + status + ' · ' + mdSafe(p.title),
          '',
          '![图 ' + n + ' · ' + mdSafe(p.title).replace(/[\[\]]/g, '') + '](' + name + ')',
          '',
          note(p.caption),
          '',
          ...details.map(mdDetail)
        );
    });
    const values = {
      logo,
      brand: esc(doc.brand),
      category: share ? '技术方案图解 · 分享版' : '技术方案图解',
      meta: [esc(doc.brand), esc(doc.revision || ''), '共 ' + doc.pages.length + ' 图']
        .filter(Boolean)
        .join('<i></i>'),
      title: esc(doc.title),
      decision: inline(doc.decision),
      gloss: doc.context ? '<p class="gloss">' + inline(doc.context) + '</p>' : '',
      nav: links.join('\n'),
      extras: extras.length ? '<div class="extra-links">' + extras.join('') + '</div>' : '',
      sections: sections.join('\n'),
      source: share
        ? ''
        : '<script id="review-source" type="application/json">' +
          JSON.stringify(doc).replace(/</g, '\\u003c') +
          '<' +
          '/script>',
      css: assets['reader.css'],
      js: assets['reader.js'],
    };
    files['index.html'] = template.replace(/\$([a-zA-Z]+)/g, (_, k) => {
      if (!Object.hasOwn(values, k)) throw Error('模板变量不可用 ' + k);
      return values[k];
    });
    if (share) return { files, checks };
    files['review.md'] = markdown.join('\n').trimEnd() + '\n';
    files['review.json'] = JSON.stringify(doc, null, 2) + '\n';
    return { files, checks };
  }
  return { compose, parse };
});
