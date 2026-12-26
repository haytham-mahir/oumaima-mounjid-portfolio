// Bundles js/ and css/ into dist/ and writes index.html from src/index.html. Run: npm i && node build.mjs
import { build } from 'esbuild';
import { parse } from 'acorn';
import fs from 'node:fs';
import path from 'node:path';
// long building functions get a pause point before every step, so no single step can hold up a scroll
const pauses = { name: 'pauses', setup(b) { b.onLoad({ filter: /\/js\/(fast|cotonou|riad|academy|ifri|places|props)\.js$/ }, (a) => {
  let s = fs.readFileSync(a.path, 'utf8'); const at = [], t = parse(s, { ecmaVersion: 'latest', sourceType: 'module' });
  const walk = (list, d) => list.forEach((n, i) => { if (i || d) at.push(n.start); if (/^For(Of|In)?Statement$/.test(n.type) && n.body.type === 'BlockStatement' && d < 2) walk(n.body.body, d + 1); });
  for (const n of t.body) { const f = n.type === 'ExportNamedDeclaration' && n.declaration; if (f && f.type === 'FunctionDeclaration' && f.async) walk(f.body.body, 0); }
  at.sort((x, y) => y - x).forEach((p) => { s = s.slice(0, p) + 'await br_();' + s.slice(p); });
  return { contents: `import { br as br_ } from './kit.js';\n` + s, loader: 'js' }; }); } };
const clean = { name: 'clean', setup(b) { b.onResolve({ filter: /\?v=\d+$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?.*/, '')) })); b.onResolve({ filter: /^three$/ }, () => ({ path: path.resolve('node_modules/three/src/Three.js') })); } };
const r = await build({ entryPoints: { main: 'js/main.js' }, bundle: true, splitting: true, format: 'esm', minify: true, target: ['es2022', 'safari16'], outdir: 'dist', entryNames: '[name]-[hash]', chunkNames: 'c-[hash]', plugins: [clean, pauses], metafile: true, legalComments: 'none' });
const o = r.metafile.outputs, main = Object.keys(o).find((k) => o[k].entryPoint === 'js/main.js'), first = o[main].imports.filter((i) => i.kind === 'import-statement').map((i) => i.path);
for (const f of fs.readdirSync('dist')) if (!o['dist/' + f]) fs.unlinkSync('dist/' + f);
const css = (await build({ entryPoints: ['css/style.css'], minify: true, write: false, bundle: true, external: ['*'] })).outputFiles[0].text.replace(/\.\.\//g, '');
const html = fs.readFileSync('src/index.html', 'utf8').replace('<!--css-->', () => `<style>${css}</style>`).replace('<!--preload-->', [main, ...first].map((f) => `<link rel="modulepreload" href="${f}">`).join('')).replace('<!--js-->', `<script type="module" src="${main}"></script>`);
fs.writeFileSync('index.html', html);
for (const k in o) console.log(k, Math.round(o[k].bytes / 1e3) + ' KB', Object.keys(o[k].inputs).filter((f) => /js\/[a-z]+\.js/.test(f)).map((f) => path.basename(f)).slice(-3).join(' '));
