#!/usr/bin/env node
/* 仅用 Node.js 标准库，在内存中检查模板、样例、错误处理与复现性。 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { schema, kinds } = require('./schema.js');
const { compose, parse } = require('./compose.js');
const { load, studio } = require('./render.cjs');
const read = (f) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
const small = parse(read('assets/minimal.json'));
const full = parse(read('assets/showcase.json'));
const assets = load();
const output = (doc) => compose(doc, assets);
const single = (p) => ({ ...full, title: p.title, pages: [p] });
const task = (f) => {
  let doc = structuredClone(full);
  f(doc);
  return doc;
};
const by = (doc, kind) => doc.pages.find((p) => p.kind === kind);
function invalid(change, reason) {
  assert.throws(() => output(task(change)), reason);
}
assert.deepEqual(schema, JSON.parse(read('references/review.schema.json')), '请同步 JSON Schema');
assert.deepEqual(new Set(full.pages.map((p) => p.kind)), new Set(kinds), '完整样例需覆盖所有图型');
const prompt = read('references/prompt.md');
const example = prompt.split('## 最小输出示例')[1].split('## 提交前')[0];
assert.deepEqual(parse(example), small, '提示词中的示例已与最小输入分叉');
assert.deepEqual(parse('```json\n' + example + '\n```'), small);
for (const kind of kinds) assert.ok(prompt.includes(kind + ' '), '提示词缺少图型 ' + kind);
function valid(doc, clean = true) {
  const a = output(doc),
    b = output(parse(a.files['review.json']));
  assert.deepEqual(a, b, '同一输入应能逐字复现');
  if (clean) assert.deepEqual(a.checks, []);
  assert.equal(Object.keys(a.files).length, doc.pages.length + 3);
  const html = a.files['index.html'],
    md = a.files['review.md'];
  assert.doesNotMatch(
    html,
    /<(?:link|script|img|iframe)\b[^>]*\b(?:src|href)\s*=|@import\s|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i
  );
  assert.equal((html.match(/<section class="page /g) || []).length, doc.pages.length);
  assert.equal((html.match(/<script>/g) || []).length, 1);
  assert.deepEqual(parse(html), doc, '阅读版中的 JSON 源稿须能无损还原');
  for (const [name, svg] of Object.entries(a.files)) {
    if (!name.endsWith('.svg')) continue;
    assert.ok(html.includes(svg) && md.includes('(' + name + ')'));
    assert.match(svg, /viewBox="0 0 1200 600"/);
    assert.doesNotMatch(svg, /<foreignObject|<script|NaN|Infinity|<image/);
  }
  return a.files;
}
valid(full);
valid(small);
full.pages.forEach((p) => valid(single(p), false));
assert.throws(() => parse('{'), /JSON/);
assert.throws(() => parse('<!doctype html><title>普通页面</title>'), /没有内嵌源稿/);
invalid((d) => (d.version = '2.0'), /version/);
invalid((d) => (d.pages[0].status = '已验证'), /status/);
invalid((d) => delete d.pages[0].band, /band/);
invalid((d) => (d.unexpected = 42), /无法识别/);
invalid((d) => (d.pages[0].title = '   '), /非空/);
invalid((d) => (d.pages[0].caption = '无效\u0000字符'), /控制字符/);
for (const status of ['现状', '限制', '验证']) {
  invalid((d) => {
    const p = d.pages[0];
    p.status = status;
    delete p.evidence;
  }, /evidence/);
}
invalid((d) => (by(d, 'sequence').figure.events[0][0] = 4), /参与者/);
invalid((d) => (by(d, 'sequence').figure.events[0][0] = 2), /内部动作/);
invalid((d) => (by(d, 'sequence').figure.actors[2] = by(d, 'sequence').figure.actors[0]), /生命线/);
invalid((d) => (by(d, 'mapping').figure.fields[0][0] = '字段特别长'.repeat(6)), /超出图内宽度/);
invalid((d) => by(d, 'limits').figure.rows[0].pop(), /需要 4 项/);
invalid((d) => by(d, 'branches').figure.lanes.pop(), /需要 3 项/);
invalid((d) => by(d, 'matrix').figure.rows[0].pop(), /表头不一致/);
invalid((d) => (by(d, 'matrix').figure.columns[1] = by(d, 'matrix').figure.columns[0]), /不能重复/);
invalid((d) => (d.pages[0].details = [{ title: '空详情' }]), /请补充/);
invalid(
  (d) =>
    (d.pages[0].details = [
      {
        title: '表格',
        table: [
          ['甲', '乙'],
          ['1', '2', '3'],
        ],
      },
    ]),
  /列数/
);
invalid((d) => (d.pages[0].details = [{ title: '样例', code: '{', language: 'json' }]), /JSON 示例/);
invalid((d) => (by(d, 'sequence').details[0].samples[0][2] = '[1,]'), /JSON 无法解析/);
const literal = structuredClone(small);
literal.title = '$title & <标题>';
literal.decision = '示例字符 </script> 与 $title';
literal.pages[0].figure.entry[0] = 'A < B & C > D';
literal.pages[0].details = [
  {
    title: '表与代码',
    code: '示例\n```\n结束',
    language: 'md',
    table: [
      ['甲', '乙'],
      ['a|b', '`item`'],
    ],
  },
];
const files = valid(literal);
assert.ok(files['index.html'].includes('&lt;/script&gt; 与 $title'));
assert.ok(files['review.md'].includes('````md') && files['review.md'].includes('a\\|b'));
assert.match(files['diagrams/01-branches.svg'], /A &lt; B &amp; C &gt; D/);
const toShare = (doc) => compose(doc, assets, { share: true });
const draft = structuredClone(small);
const marker = '仅供折叠区的占位内容';
draft.pages[0].evidence = [marker];
draft.pages[0].details = [{ title: marker, shortcut: '仅本地', text: marker, code: marker }];
const local = output(draft).files['index.html'];
assert.ok(local.includes(marker) && local.includes('仅本地'));
assert.deepEqual(parse(local), draft);
const shared = toShare(draft).files;
assert.deepEqual(Object.keys(shared), ['index.html']);
assert.ok(shared['index.html'].includes(draft.pages[0].title));
assert.doesNotMatch(shared['index.html'], /仅供折叠区|仅本地|review-source|<details[ >]|application\/json/);
assert.throws(() => parse(shared['index.html']), /没有内嵌源稿/);
for (const d of [full, small]) {
  const html = toShare(d).files['index.html'];
  assert.equal((html.match(/<figure>/g) || []).length, d.pages.length);
  assert.ok(!html.includes('review-source') && !html.includes('<details'));
  assert.deepEqual(toShare(d), toShare(parse(output(d).files['index.html'])));
}
const testValue = 'sample' + String.fromCharCode(64) + 'example' + '.invalid';
const reject = (error) => error.message.includes('邮箱') && !error.message.includes(testValue);
for (const create of [output, toShare]) {
  const input = structuredClone(draft);
  input.pages[0].details[0].text = testValue;
  assert.throws(() => create(input), reject);
}
const extra = structuredClone(small);
extra[testValue] = 'test';
assert.throws(
  () => output(extra),
  (e) => !e.message.includes(testValue)
);
const workbench = studio();
assert.equal(studio(), workbench);
assert.equal((workbench.match(/<\/script>/gi) || []).length, 2);
assert.doesNotMatch(workbench, /@@(CONTENT|ENGINE|STUDIO|STYLE)@@/);
console.log(
  '自检通过　结构定义、跨模型提示词、极简与完整示例、' +
    kinds.length +
    ' 种图型、错误定位、转义与可重复生成。'
);
