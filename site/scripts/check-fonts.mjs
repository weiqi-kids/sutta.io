// 建置後守門：逐頁打開實際產出的字型檔，確認每段用自架字型的文字，字都在檔案裡；
// 含母檔沒有的字的段落，必須整段標成後備字型（class xf）。違反就擋，避免同一行混字型上線。
// 整頁沒有注入字型（切字失敗退回系統字型）不算錯。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import fontverter from 'fontverter';
import { createScanner } from './font-scan.mjs';
import { assign, cmap, loadFamilies, pageCss } from './font-subset.mjs';
import config from './fonts.config.mjs';

const root = process.argv[2] ?? 'dist';
const families = await loadFamilies(config, new URL('./', import.meta.url));
const scanner = createScanner({ families });
const fonts = new Map(), bad = [];
const open = async (url) => {
  if (!fonts.has(url)) {
    const b = url.startsWith('data:') ? Buffer.from(url.split(',')[1], 'base64') : existsSync(root + url) ? readFileSync(root + url) : null;
    fonts.set(url, b && { chars: cmap(await fontverter.convert(b, 'truetype')), size: b.length });
  }
  return fonts.get(url);
};
let checked = 0, system = 0, off = 0;
for (const f of readdirSync(root, { recursive: true }).filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(`${root}/${f}`, 'utf8');
  const css = /<style data-fonts>([\s\S]*?)<\/style>/.exec(html)?.[1];
  const got = new Map();
  for (const m of (css ?? '').matchAll(/@font-face\{font-family:"([^"]+)";src:url\("([^"]+)"\)[^;]*;font-weight:([^;}]+)/g)) {
    if (m[2] === 'data:font/woff2,') continue;
    const font = await open(m[2]);
    if (!font) { bad.push(`${f} 指向不存在的 ${m[2]}`); continue; }
    const k = m[1] + ' ' + m[3]; (got.get(k) ?? got.set(k, []).get(k)).push(font.chars);
  }
  // 小的內嵌檔不留在快取，免得上萬頁把記憶體吃光
  for (const k of fonts.keys()) if (k.startsWith('data:')) fonts.delete(k);
  const miss = new Map();
  const runs = scanner.scan(html, pageCss(html, root, scanner)).filter((r) => !/class="[^"]*\bxf\b/.test(r.block.tag) || (system++, false));
  if (!css) { if (runs.some((r) => [...r.fam.keys()].some((v) => scanner.stacks(v).some((s) => s.length)))) off++; continue; }
  const blocks = assign(runs, scanner, families, (face, c) => {
    if (!/\s/.test(c) && !got.get(face.family + ' ' + face.weight)?.some((s) => s.has(c))) miss.set(face.id, (miss.get(face.id) ?? new Set()).add(c));
  });
  checked += runs.length;
  for (const b of blocks) bad.push(`${f}「${b.text.slice(0, 24)}」有母檔沒有的字 ${[...b.miss].join('')}，卻沒有整段退回`);
  for (const [id, s] of miss) bad.push(`${f} 的 ${id} 缺 ${[...s].join('')}`);
}
if (bad.length) { console.error(`[fonts] ${bad.length} 處會混字型：\n` + bad.slice(0, 50).join('\n')); process.exit(1); }
console.log(`[fonts] ✓ ${checked} 段文字的字都在字型檔裡，${system} 段整段用後備字型${off ? `，${off} 頁沒有自架字型（切字失敗，退回系統字型）` : ''}`);
