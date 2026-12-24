// src/maskview.js から配布用ファイルを作る
//   node scripts/build.mjs          dist/ と docs/ を書き出す
//   node scripts/build.mjs --check  書き出し済みのファイルが最新か確かめる（CI 用）
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { minify } from 'terser';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const src = await readFile(join(root, 'src/maskview.js'), 'utf8');

const m = /var VERSION = '([^']+)'/.exec(src);
if (!m || m[1] !== pkg.version || !src.includes(`MaskView v${pkg.version} `)) {
  console.error(`版番号が package.json (${pkg.version}) と src/maskview.js で一致していません`);
  process.exit(1);
}

const min = await minify(src, {
  compress: { passes: 2 },
  mangle: true,
  format: { comments: false, preamble: `/*! MaskView v${pkg.version} | (c) 2026 門王 | BSD-3-Clause | https://github.com/monou-jp/maskview */` }
});
const types = await readFile(join(root, 'types/maskview.d.ts'), 'utf8');

const out = {
  'dist/maskview.js': src,
  'dist/maskview.min.js': min.code + '\n',
  'dist/maskview.d.ts': types,
  'docs/maskview.js': src,
  'docs/maskview.min.js': min.code + '\n'
};

let stale = [];
for (const [file, body] of Object.entries(out)) {
  const path = join(root, file);
  if (check) {
    const now = await readFile(path, 'utf8').catch(() => null);
    if (now !== body) stale.push(file);
  } else {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
    console.log(`${relative(root, path)}  ${Buffer.byteLength(body)} bytes`);
  }
}
if (check && stale.length) {
  console.error('次のファイルが古くなっています。npm run build を実行してください:\n  ' + stale.join('\n  '));
  process.exit(1);
}
if (check) console.log('配布用ファイルは最新です');
