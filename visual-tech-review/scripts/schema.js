/* 唯一的结构定义。供 Node、浏览器与 JSON Schema 导出共用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReviewInput = factory();
})(globalThis, () => {
  'use strict';
  const txt = (n = 120) => ({ type: 'string', minLength: 1, maxLength: n, pattern: '\\S' });
  const str = txt(),
    small = txt(42);
  function obj(properties, optional = []) {
    return {
      type: 'object',
      properties,
      required: Object.keys(properties).filter((k) => !optional.includes(k)),
      additionalProperties: false,
    };
  }
  const list = (items, minItems, maxItems) => ({ type: 'array', items, minItems, maxItems });
  const tuple = (...items) => ({
    type: 'array',
    prefixItems: items,
    minItems: items.length,
    maxItems: items.length,
    items: false,
  });
  const one = (...values) => ({ enum: values });
  const pair = tuple(small, str);
  const rail = obj({ name: small, role: small, steps: list(pair, 2, 3), result: str });
  const actor = { type: 'integer', minimum: 1, maximum: 3 };
  const cell = tuple(small, str, one('通过', '注意', '拒绝', '常规'));
  const pattern = {
    compare: obj({ left: rail, right: rail }),
    mapping: obj({
      before: tuple(small, small, small),
      lead: str,
      inputs: tuple(pair, pair),
      object: small,
      fields: list(tuple(small, small), 2, 5),
      target: tuple(small, str, str, str),
    }),
    sequence: obj({
      actors: tuple(small, small, small),
      events: list(tuple(actor, actor, str, one('请求', '返回')), 3, 8),
      notes: list(pair, 2, 4),
    }),
    topology: obj({
      control: pair,
      left: tuple(small, str, str),
      right: tuple(small, str, str),
      store: pair,
      links: tuple(small, small, small, small),
    }),
    branches: obj({ entry: pair, lanes: tuple(...Array(3).fill(tuple(small, str, str, str))), commit: pair }),
    limits: obj({ rows: list(tuple(small, str, str, str), 2, 5) }),
    matrix: obj({
      columns: list(small, 2, 3),
      rows: list({ oneOf: [tuple(small, cell, cell), tuple(small, cell, cell, cell)] }, 2, 4),
    }),
    paths: obj({ rows: list(tuple(small, txt(180), txt(180), str), 2, 6) }),
    roadmap: obj({ rows: list(tuple(small, str, str), 2, 5) }),
    api: obj({ prefix: txt(110), rows: list(tuple(small, small, txt(100), str), 2, 7) }),
  };
  const stages = ['现状', '示例', '限制', '提案', '后续', '验证', '待核实'];
  const lang = { type: 'string', minLength: 1, maxLength: 16, pattern: '^[a-zA-Z0-9_+.#-]+$' };
  const detail = obj(
    {
      title: txt(90),
      text: txt(4500),
      bullets: list(txt(800), 1, 25),
      table: list(list(txt(1500), 2, 6), 2, 60),
      code: txt(80000),
      language: lang,
      samples: list(tuple(txt(32), lang, txt(45000)), 2, 12),
      shortcut: txt(9),
    },
    ['text', 'bullets', 'table', 'code', 'language', 'samples', 'shortcut']
  );
  detail.anyOf = ['text', 'bullets', 'table', 'code', 'samples'].map((k) => ({
    properties: { [k]: {} },
    required: [k],
  }));
  detail.dependentRequired = { language: ['code'] };
  const page = obj(
    {
      title: txt(60),
      nav: txt(16),
      group: txt(22),
      status: one(...stages),
      kind: one(...Object.keys(pattern)),
      figure: { type: 'object' },
      band: tuple(txt(14), txt(110)),
      caption: txt(155),
      details: list(detail, 1, 15),
      evidence: list(txt(750), 1, 24),
    },
    ['nav', 'group', 'details', 'evidence']
  );
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: '技术方案图解 · 内容输入 1.0',
    ...obj(
      {
        version: { const: '1.0' },
        brand: txt(22),
        title: txt(90),
        decision: txt(240),
        context: txt(280),
        revision: txt(38),
        pages: list({ $ref: '#/$defs/page' }, 1, 60),
      },
      ['context', 'revision']
    ),
    $defs: {
      page: {
        ...page,
        allOf: [
          ...Object.keys(pattern).map((kind) => ({
            if: { properties: { kind: { const: kind } } },
            then: { properties: { figure: { $ref: '#/$defs/' + kind } } },
          })),
          {
            if: { properties: { status: one('现状', '限制', '验证') } },
            then: { properties: { evidence: {} }, required: ['evidence'] },
          },
        ],
      },
      detail,
      ...pattern,
    },
  };
  schema.$defs.page.properties.details.items = { $ref: '#/$defs/detail' };
  const err = (path, msg) => {
    throw Error(path + '　' + msg);
  };
  // 识别常见格式。只返回类别，校验信息不带原文。名称与多字段关联仍要人工复核。
  const privacyPatterns = [
    ['邮箱', /[a-z\d.!#$%&'*+/=?^_{|}~-]{1,64}@[a-z\d-]+(?:\.[a-z\d-]+)+/i],
    ['手机号', /(?:^|[^\d])(?:\+?86[\s-]?)?1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}(?!\d)/],
    [
      '证件编号',
      /(?:^|[^\d])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\d)/,
    ],
    [
      '本机路径',
      /(?:file:\/+|\/(?:home|Users|private\/var\/folders|Volumes)\/|\b[A-Za-z]:[\\/]+|~\/)[^\s"'<>]+/,
    ],
    [
      '网络地址',
      /(?:https?|wss?|ftp|ssh):\/\/[^\s<>"']+|(?:\b[\w-]+\.)+(?:internal|intranet|local|corp|lan|svc|com|cn|net|org|io|edu|gov)\b/i,
    ],
    ['网络地址', /(?:^|[^\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/],
    [
      '网络地址',
      /(?:^|[^\da-f:])(?=[a-f\d:]*\d)(?:(?:[a-f\d]{0,4}:){3,7}[a-f\d]{0,4}|[a-f\d]{0,4}::[a-f\d]{1,4})(?=$|[^\da-f:])/i,
    ],
    [
      '访问凭据',
      /(?:\b(?:access[_-]?key(?:[_-]?(?:id|secret))?|api[_-]?key|client[_-]?secret|secret(?:[_-]?key)?|(?:refresh[_-]?|access[_-]?)?token|authorization|set-cookie|cookie|password|passwd|private[_-]?key)\b|口令|密码|密钥|令牌)["']?\s*[:=]\s*["']?[^\s"',;}\]]+/i,
    ],
    ['访问凭据', /\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}|-{3,}BEGIN [A-Z ]*PRIVATE KEY-{3,}/i],
  ];
  function inspectText(value, path) {
    const text = value
      .normalize('NFKC')
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
      .replace(/\\\//g, '/');
    for (const [kind, pattern] of privacyPatterns) {
      if (pattern.test(text))
        err(path, '疑似含有' + kind + '。请在本地删除该值或换用不含原值的别名，再重新生成。');
    }
  }
  function checkPair(row, path) {
    // 表格和字段映射可能把标签和值分成两个字段。
    if (row.length < 2 || typeof row[0] !== 'string') return;
    if (
      /^(?:姓名|工号|身份证号|电子邮箱|手机号|公司名称|内部域名|账户名称|账号|口令|密码|令牌|私钥|员工编号|密钥|(?:api|access)[_-]?key|password|token|authorization|secret|cookie)$/i.test(
        row[0].normalize('NFKC').trim()
      )
    )
      err(path, '疑似含有身份信息或凭据字段。请删除该行或改用匿名角色与公开的行为描述。');
  }
  function check(s, v, path) {
    if (s.$ref) return check(schema.$defs[s.$ref.slice(8)], v, path);
    if (s.const !== undefined && s.const !== v) err(path, '请使用 ' + s.const);
    if (s.enum && !s.enum.includes(v)) err(path, '可选值为 ' + s.enum.join(' / '));
    if (s.type === 'object') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) err(path, '应为对象 {…}');
      if (!s.properties) return;
      for (const k of s.required) if (!Object.hasOwn(v, k)) err(path + '.' + k, '缺少必填项');
      for (const k of Object.keys(v)) {
        if (!Object.hasOwn(s.properties, k))
          err(path, '存在无法识别的字段，可用字段为 ' + Object.keys(s.properties).join('、'));
        check(s.properties[k], v[k], path + '.' + k);
      }
    } else if (s.type === 'array') {
      if (!Array.isArray(v)) err(path, '应为数组 […]');
      if (v.length < s.minItems || v.length > s.maxItems)
        err(
          path,
          '需要 ' +
            (s.minItems === s.maxItems ? s.minItems : s.minItems + '–' + s.maxItems) +
            ' 项，收到 ' +
            v.length +
            ' 项'
        );
      v.forEach((a, i) => check(s.prefixItems ? s.prefixItems[i] : s.items, a, path + '[' + i + ']'));
    } else if (s.type === 'string') {
      if (typeof v !== 'string' || !v.trim()) err(path, '请提供非空文本');
      if (v.length <= 160000) inspectText(v, path);
      if ([...v].length > s.maxLength) err(path, '超过 ' + s.maxLength + ' 字，请缩短或拆页');
      if (!new RegExp(s.pattern).test(v)) err(path, '文本格式不符合输入规范');
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\uD800-\uDFFF]/u.test(v))
        err(path, '含无效控制字符或无效 Unicode 字符');
    } else if (s.type === 'integer' && (!Number.isInteger(v) || v < s.minimum || v > s.maximum))
      err(path, '参与者序号应为 1、2、3');
    if (s.oneOf) {
      const match = s.oneOf.find((option) => Array.isArray(v) && v.length === option.minItems);
      if (!match) err(path, '矩阵行需要行名和 2–3 个单元格');
      check(match, v, path);
    }
  }
  function validate(doc) {
    check(schema, doc, 'doc');
    doc.pages.forEach((p, n) => {
      const base = 'doc.pages[' + n + ']（图 ' + String(n + 1).padStart(2, '0') + '）';
      check(pattern[p.kind], p.figure, base + '.figure');
      const g = p.figure;
      if (['现状', '限制', '验证'].includes(p.status) && !p.evidence)
        err(base + '.evidence', '请补来源和证据范围，无法核实的事实标为“待核实”');
      if (p.kind === 'mapping')
        g.fields.forEach((row, i) => checkPair(row, base + '.figure.fields[' + i + ']'));
      if (p.kind === 'matrix') {
        if (new Set(g.columns).size !== g.columns.length) err(base + '.figure.columns', '目标名称不能重复');
        if (new Set(g.rows.map((v) => v[0])).size !== g.rows.length)
          err(base + '.figure.rows', '来源名称不能重复');
        g.rows.forEach((row, i) => {
          if (row.length !== g.columns.length + 1)
            err(base + '.figure.rows[' + i + ']', '行名后的单元格数量与表头不一致');
        });
      }
      if (p.kind === 'sequence') {
        if (new Set(g.actors).size !== 3) err(base + '.figure.actors', '三条生命线应对应可区分的角色');
        g.events.forEach(([a, b], i) => {
          if (a === b) err(base + '.figure.events[' + i + ']', '同一角色的内部动作可放入 notes');
        });
      }
      (p.details || []).forEach((d, i) => {
        const loc = base + '.details[' + i + ']';
        if (!d.text && !d.bullets && !d.table && !d.code && !d.samples)
          err(loc, '请补充说明、要点、表格或代码');
        if (d.language && !d.code) err(loc, 'language 需要同时提供 code');
        if (d.table && d.table.some((row) => row.length !== d.table[0].length))
          err(loc + '.table', '各行列数应相同，第一行是表头');
        if (d.table) {
          d.table.forEach((row, i) => checkPair(row, loc + '.table[' + i + ']'));
          d.table[0].forEach((header, i) => checkPair([header, d.table[1][i]], loc + '.table[0][' + i + ']'));
        }
        (d.samples || []).forEach(([, lang, s], n) => {
          if (lang.toLowerCase() === 'json')
            try {
              JSON.parse(s);
            } catch {
              err(loc + '.samples[' + n + ']', 'JSON 无法解析');
            }
        });
        if (d.language?.toLowerCase() === 'json') {
          try {
            JSON.parse(d.code);
          } catch (e) {
            err(loc + '.code', 'JSON 示例无法解析，请检查引号、逗号和括号');
          }
        }
      });
    });
    return doc;
  }
  return { schema, validate, kinds: Object.keys(pattern), stages };
});
