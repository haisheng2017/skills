#!/usr/bin/env node
/* Node.js 18+，无第三方运行依赖。只读取本地输入和本包模板。 */
'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '..');
const input = require('./schema.js');
const { compose, parse } = require('./compose.js');
const read = (f) => fs.readFileSync(f, 'utf8');
const asset = (r) => read(path.join(root, 'assets', r));
const load = () => Object.fromEntries(['reader.js', 'reader.css', 'reader.html'].map((f) => [f, asset(f)]));
const getDoc = (file) => parse(read(file));
const help = [
  '技术方案图解 · 输入规范 1.0 · Node.js 18+',
  'node scripts/render.cjs init review.json [showcase]',
  'node scripts/render.cjs check review.json',
  'check、build、verify、share 也接受本工具生成的可编辑 HTML 作为输入。',
  'node scripts/render.cjs build review.json 输出目录 [--replace]',
  'node scripts/render.cjs verify review.json 输出目录',
  'node scripts/render.cjs share review.json 分享版.html [--replace]',
  'share 只导出图文与导航，省去内嵌源稿和折叠详情。分享前请复核可见内容。',
  'node scripts/render.cjs studio 工作台.html [--replace]',
  'node scripts/render.cjs schema [review.schema.json] [--replace]',
  'node scripts/selftest.cjs',
  'build 生成 index.html、review.json、review.md、diagrams/*.svg。默认保护已有的不同内容。',
].join('\n');
function checkTarget(target, body, replace, compare) {
  const f = path.resolve(target);
  if (fs.existsSync(f)) {
    if (!fs.lstatSync(f).isFile()) throw Error('目标需要是普通文件。');
    if (read(f) === body) return false;
    if (compare) throw Error('输出和当前输入不一致，请检查对应的派生文件。');
    if (!replace) throw Error('已有不同内容，请换用空目录或在确认后使用 --replace。');
  } else if (compare) throw Error('缺少派生文件。');
  return true;
}
function writeAll(base, files, replace = false, compare = false) {
  const work = [];
  for (const [key, val] of Object.entries(files)) {
    const name = path.resolve(base, key);
    if (checkTarget(name, val, replace, compare)) work.push([name, val]);
  }
  for (const [name, val] of work) {
    fs.mkdirSync(path.dirname(name), { recursive: true });
    fs.writeFileSync(name, val, { encoding: 'utf8', flag: replace ? 'w' : 'wx' });
  }
}
function studio() {
  const config = {
    assets: load(),
    intro: read(path.join(root, 'references', 'prompt.md')),
    spec: read(path.join(root, 'references', 'style-spec.md')),
    sample: asset('showcase.json'),
    small: asset('minimal.json'),
  };
  const body = ['schema.js', 'figures.js', 'compose.js'].map((f) => read(path.join(__dirname, f))).join('\n');
  const inject = {
    CONTENT: JSON.stringify(config).replace(/</g, '\\u003c'),
    ENGINE: body,
    STUDIO: asset('studio.js'),
    STYLE: asset('studio.css'),
  };
  return asset('studio.html').replace(/@@(CONTENT|ENGINE|STUDIO|STYLE)@@/g, (m, k) => inject[k]);
}
function main(argv) {
  const replace = argv.includes('--replace');
  const [cmd, file, out, ...rest] = argv.filter((a) => a !== '--replace');
  if (!cmd || cmd === 'help' || cmd === '--help') {
    console.log(help);
    return;
  }
  if (rest.length) throw Error(help);
  if (cmd === 'schema' && !out) {
    const schema = JSON.stringify(input.schema, null, 2) + '\n';
    if (file) writeAll('.', { [file]: schema }, replace);
    else process.stdout.write(schema);
    return;
  }
  if (!file) throw Error(help);
  if (cmd === 'init' && (!out || out === 'showcase')) {
    writeAll('.', { [file]: asset(out ? 'showcase.json' : 'minimal.json') }, replace);
    console.log('已生成可编辑样例。');
    return;
  }
  if (cmd === 'studio' && !out) {
    writeAll('.', { [file]: studio() }, replace);
    console.log('已生成离线工作台。');
    return;
  }
  if (!['check', 'build', 'verify', 'share'].includes(cmd) || (cmd === 'check' ? !!out : !out))
    throw Error(help);
  const doc = getDoc(file);
  const r = compose(doc, load(), { share: cmd === 'share' });
  const nr = doc.pages.length;
  for (const note of r.checks) console.warn('提示　' + note);
  if (cmd === 'share') {
    if (!/\.html?$/i.test(out) || path.resolve(out) === path.resolve(file))
      throw Error('请给分享版指定单独的 .html 文件，不要覆盖源稿。');
    writeAll('.', { [out]: r.files['index.html'] }, replace);
    console.log('分享版已生成。已省去内嵌源稿和折叠详情，请人工复核可见内容。');
    return;
  }
  if (cmd !== 'check') {
    if (path.resolve(out, 'review.json') === path.resolve(file)) {
      // 不覆盖用户维护的输入文件，输出其余派生物即可。
      delete r.files['review.json'];
    }
    const dir = path.join(out, 'diagrams');
    if (fs.existsSync(dir)) {
      const stale = fs
        .readdirSync(dir)
        .filter((name) => /^\d{2}-[a-z]+\.svg$/.test(name) && !Object.hasOwn(r.files, 'diagrams/' + name));
      if (stale.length) {
        const note = '图目录含其他稿件的图。请使用新目录或核对旧图。';
        if (cmd === 'verify') throw Error(note);
        console.warn('提示　' + note);
      }
    }
    writeAll(out, r.files, replace, cmd === 'verify');
  }
  console.log(
    '通过　' +
      nr +
      ' 张图，' +
      new Set(doc.pages.map((p) => p.kind)).size +
      ' 种图型，' +
      r.checks.length +
      ' 条排版提示。' +
      (cmd === 'build'
        ? '本地编辑版 index.html 含完整源稿。对外分享请使用 share 并复核可见内容。'
        : cmd === 'verify'
          ? '输出与当前输入一致。'
          : '')
  );
}
if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error('未完成　' + (e.syscall ? '文件操作失败，请检查路径和读写权限。' : e.message));
    process.exitCode = 1;
  }
}
module.exports = { load, getDoc, writeAll, studio, main };
