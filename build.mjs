// Puts the whole page in one file. No bundler, no packages: the modules are small and only import each other.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), read = (p) => readFileSync(join(here, p), 'utf8');

export function bundle(files, global) {
  let js = 'const __m = {};\n';
  for (const f of files) {
    const names = []; let s = read(f);
    s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?\s*$/gm, (_, n, from) => `const {${n.replace(/\bas\b/g, ':')}} = __m['${basename(from)}'];`);
    s = s.replace(/^import\s*\*\s*as\s+(\w+)\s+from\s*'([^']+)';?\s*$/gm, (_, n, from) => `const ${n} = __m['${basename(from)}'];`);
    s = s.replace(/^export\s*\{([^}]*)\};?\s*$/gm, (_, n) => { names.push(...n.split(',').map((v) => v.trim()).filter(Boolean)); return ''; });
    s = s.replace(/^export\s+(const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
    if (/^\s*(import|export)\s/m.test(s)) throw new Error(`${f}: an import or export this bundler does not know`);
    js += `__m['${basename(f)}'] = (() => {\n${s}\nreturn { ${[...new Set(names)].join(', ')} };\n})();\n`;
  }
  return `(() => {\n${js}${global}\n})();`;
}
const b64 = (p) => readFileSync(join(here, p)).toString('base64');
export function page() {
  const engine = bundle(['patch/font.js', 'patch/digitize.js', 'patch/render.js', 'patch/designs.js', 'patch/poster.js', 'patch/work.js'], "globalThis.Patch = { ...__m['work.js'], ...__m['designs.js'] };");
  const app = bundle(['site/peel.js', 'site/sound.js', 'site/paint.js', 'site/sew.js', 'site/app.js'], '');
  const config = JSON.parse(read('config.json')); if (process.env.BOARD != null) config.board = process.env.BOARD; const jobs = JSON.parse(read('jobs.json'));
  const css = read('site/style.css').replace('PATCH_FONT', b64('site/fonts/Patch.woff2')).replace('TEXT_FONT', b64('site/fonts/Archivo.woff2'));
  const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return read('site/page.html').replaceAll('{{name}}', config.name).replace('/*css*/', () => css).replace('/*engine*/', () => engine).replace('/*data*/', () => `globalThis.DATA = ${safe({ config, jobs })};`).replace('/*app*/', () => app);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const to = process.env.OUT || 'docs/index.html'; mkdirSync(dirname(join(here, to)), { recursive: true }); const h = page(); writeFileSync(join(here, to), h); console.log(to, (h.length / 1024).toFixed(0) + ' KB'); }
