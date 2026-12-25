// 自架中文字型：每次建置依頁面實際用到的字現切，不需要人工維護字表。
//
// 流程（astro build 收尾時自動跑，設定在 scripts/fonts.config.mjs）：
// 1. font-scan.mjs 照網頁自己的 CSS 找出每一頁哪些字會用到哪個自架字型、哪個粗細。
// 2. 每個字型切成兩份：
//    ・常用字檔：assets/fonts/core.json 記的字，全站共用一個檔，檔名帶內容雜湊、可長期快取。
//    ・單頁補字：這一頁用到、常用字檔沒有的字。很小就直接寫進頁面，大一點才另存檔。
//    core.json 只影響「怎麼分」不影響「有沒有」：新字會自動進單頁補字，不必更新它。
//    想重新挑常用字：FONT_CORE_UPDATE=1 跑一次建置。
// 3. 瀏覽器端才產生的字（程式裡的字串、互動元件的資料、設定檔的 runtime）與互動後才會套用的樣式，另切成 lazy 檔，用 unicode-range 宣告，真的出現才下載。
// 4. 母檔沒有的罕用字：含該字的整段（區塊元素）改用後備字型（class xf），同一行不會混兩種字型。
// 切字失敗時不寫入任何 @font-face，全站退回系統字型並印警示，不擋下內容更新。
// 開發伺服器直接供應整份母檔，畫面和上線一致。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createScanner, HAN } from './font-scan.mjs';

const INLINE_MAX = 6 * 1024;   // 補字檔小於這個大小就直接寫進頁面，省一次請求
const LAZY_CHUNK = 120;        // lazy 檔每份幾個字
const LATER_MIN = 20;          // 互動後才用到的字少於這個數就直接併進單頁補字
const LAZY_MODULE_MAX = 800;   // 單一程式檔的漢字種類超過這個數＝內建字典（如簡繁轉換表），不當成畫面文字
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);
const list = (s) => [...s].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));

// ccmp：「——」在字型裡是一個連起來的字，少了它會斷成兩截
const cut = async (sfnt, chars, targetFormat = 'woff2') => (await import('subset-font')).default(sfnt, list(chars).join(''), { targetFormat, keepFeatures: ['ccmp', 'kern', 'liga', 'palt', 'halt'], noHinting: true, notdefOutline: true });
// 上萬頁的補字分給多個工作緒切（壓 woff2 很吃 CPU）
if (!isMainThread && workerData?.fontSubset) parentPort.on('message', async ({ i, face, chars }) => {
  try { parentPort.postMessage({ i, buf: await cut(Buffer.from(workerData.fontSubset[face]), chars) }); }
  catch (e) { parentPort.postMessage({ i, error: String(e?.stack ?? e) }); }
});
async function cutAll(fonts, jobs) {
  const out = new Array(jobs.length); let next = 0;
  const one = () => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { fontSubset: fonts } });
    const feed = () => { if (next < jobs.length) { const i = next++; w.postMessage({ i, ...jobs[i] }); } else { w.terminate(); ok(); } };
    w.on('message', (m) => { if (m.error) { w.terminate(); fail(new Error(m.error)); } else { out[m.i] = Buffer.from(m.buf); feed(); } });
    w.on('error', fail); feed();
  });
  if (jobs.length) await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), Math.ceil(jobs.length / 20)) }, one));
  return out;
}

export function unicodeRange(chars) {
  const cp = list(chars).map((c) => c.codePointAt(0)), out = [];
  for (let i = 0; i < cp.length; i++) {
    let j = i; while (cp[j + 1] === cp[j] + 1) j++;
    out.push(`U+${cp[i].toString(16)}${j > i ? '-' + cp[j].toString(16) : ''}`); i = j;
  }
  return out.join(',');
}

// 頁面用到的樣式表：外部檔與頁內 <style>
export function pageCss(html, root, scanner) {
  const keys = [];
  for (const m of html.matchAll(/<link\b[^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/g)) {
    if (m[1] !== undefined) { const k = '#' + hash(m[1]); keys.push(k); scanner.addCss(k, m[1]); continue; }
    if (!/rel="?stylesheet/.test(m[0])) continue;
    const href = /href="?(\/[^"?\s>]+)/.exec(m[0])?.[1];
    if (href && existsSync(root + href) && !keys.includes(href)) { keys.push(href); scanner.addCss(href, readFileSync(root + href, 'utf8')); }
  }
  return keys;
}
// 逐段文字決定由哪個自架字型出字。onUse(face, char, 載入時就用到)；母檔缺字的區塊記進 fallback。
export function assign(runs, scanner, families, onUse) {
  const byName = new Map(families.map((f) => [f.name, f])), blocks = new Map();
  for (const r of runs) {
    r.use = new Map(); // 「字型順位＋粗細」→ 載入時就用到
    for (const [v, a] of r.fam) for (const s of scanner.stacks(v)) if (s.length) for (const [w, b] of r.wt) { const k = `${w}|${s.join('|')}`; r.use.set(k, r.use.get(k) || (a && b)); }
    r.use = [...r.use].map(([k, now]) => { const [w, ...names] = k.split('|'); return { w: Number(w), fams: names.map((n) => byName.get(n)), now }; });
    for (const { w, fams } of r.use) for (const f of fams) if (f.face(w)) for (const c of r.text) if (HAN.test(c) && !f.has(c)) {
      const b = blocks.get(r.block.at) ?? blocks.set(r.block.at, { ...r.block, miss: new Set(), text: '' }).get(r.block.at);
      b.miss.add(c);
    }
  }
  for (const r of runs) {
    const b = blocks.get(r.block.at); if (b) { b.text += r.text; continue; }
    for (const { w, fams, now } of r.use) for (const c of r.text) {
      const face = fams.find((x) => (!x.range || x.range.test(c)) && x.has(c))?.face(w);
      if (face) onUse(face, c, now);
    }
  }
  return [...blocks.values()];
}
export const withClass = (tag, cls) => /\sclass="/i.test(tag) ? tag.replace(/\sclass="/i, ` class="${cls} `)
  : /\sclass=/i.test(tag) ? tag.replace(/\sclass=([^\s>]+)/i, ` class="${cls} $1"`) : tag.replace(/^<[\w-]+/, `$& class="${cls}"`);

// 程式裡的字串（畫面上才組出來的字）：沿著 import 走，去掉註解
function scriptText(html, root, cache) {
  const seen = new Set(); let text = '';
  const literals = (js) => [...js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/[^\n]*/g, '$1').matchAll(/[^\0-\x7f]+/g)].map((m) => m[0]).join('');
  const visit = (p) => {
    if (seen.has(p) || !existsSync(root + p)) return; seen.add(p);
    if (!cache.has(p)) {
      const js = readFileSync(root + p, 'utf8'), t = literals(js);
      cache.set(p, { t: new Set(t).size > LAZY_MODULE_MAX ? '' : t, deps: [...js.matchAll(/["'](\.{0,2}\/[^"'\s]+\.js)["']/g)].map((m) => new URL(m[1], 'http://x' + p).pathname), cls: dynamicClasses(js) });
    }
    const c = cache.get(p); text += c.t; c.deps.forEach(visit);
  };
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (!/application\/ld\+json/.test(m[1])) text += literals(m[2]);
  for (const m of html.matchAll(/["'](\/[^"'\s]+\.js)["']/g)) visit(m[1]);
  for (const m of html.matchAll(/<astro-island\b[^>]*\sprops="([^"]*)"/g)) text += m[1];
  return text;
}
const dynamicClasses = (js) => [...js.matchAll(/classList\.(?:add|toggle|remove)\(([^)]*)/g)].flatMap((m) => [...m[1].matchAll(/["'`]([\w-]+)["'`]/g)].map((x) => x[1]))
  .concat([...js.matchAll(/className\s*[=:]\s*["'`]([\w\s-]+)["'`]/g)].flatMap((m) => m[1].split(/\s+/)));

export async function loadFamilies(config, base) {
  const fontverter = (await import('fontverter')).default;
  const families = [];
  for (const f of config.families) {
    const faces = [];
    for (const x of f.faces) {
      const sfnt = await fontverter.convert(readFileSync(new URL(x.source, base)), 'truetype');
      faces.push({ ...x, family: f.name, range: f.range, sfnt, have: cmap(sfnt), core: new Set(), pages: new Map() });
    }
    families.push({ ...f, faces, has: (c) => faces.every((x) => x.have.has(c)), face: (w) => faces.find((x) => w >= (x.min ?? 0) && w <= (x.max ?? 1000)) });
  }
  return families;
}

export default function fontSubset(config, base = import.meta.url) {
  const corePath = new URL('../assets/fonts/core.json', base);
  return {
    name: 'font-subset',
    hooks: {
      'astro:config:setup': ({ command, injectScript }) => {
        if (command !== 'dev') return;
        const css = config.families.map((f) => (f.dummy ? dummyFace(f) : '') + f.faces.map((x) => `@font-face{font-family:"${f.name}";src:url("/@fonts/${x.id}.woff2") format("woff2");font-weight:${x.weight};font-display:swap${f.cssRange ? `;unicode-range:${f.cssRange}` : ''}}`).join('')).join('');
        injectScript('head-inline', `document.head.insertAdjacentHTML('beforeend',${JSON.stringify(`<style>${css}</style>`)})`);
      },
      'astro:server:setup': ({ server }) => {
        for (const x of config.families.flatMap((f) => f.faces)) server.middlewares.use(`/@fonts/${x.id}.woff2`, (_q, res) => {
          res.setHeader('Content-Type', 'font/woff2'); res.end(readFileSync(new URL(x.source, base)));
        });
      },
      'astro:build:done': async ({ dir, logger }) => {
        try { await run({ root: fileURLToPath(dir).replace(/\/$/, ''), config, base, corePath, logger }); }
        catch (e) { logger.warn(`切字失敗，自架中文字型這次不用，全站改用系統字型：${e.stack ?? e}`); }
      },
    },
  };
}
const dummyFace = (f) => `@font-face{font-family:"${f.name}";src:url("data:font/woff2,") format("woff2");font-weight:${f.dummy};unicode-range:U+10ffff}`;

async function run({ root, config, base, corePath, logger }) {
  const t0 = Date.now();
  const families = await loadFamilies(config, base), faces = families.flatMap((f) => f.faces);
  const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.html')).sort();
  const jsCache = new Map(), dyn = new Set(), pages = [];
  // 先收全站 JS 會動態加上的 class，再掃頁面
  for (const f of readdirSync(root, { recursive: true })) if (f.endsWith('.js')) for (const c of dynamicClasses(readFileSync(`${root}/${f}`, 'utf8'))) dyn.add(c);
  const inlineSeen = new Set();
  for (const f of files) for (const m of readFileSync(`${root}/${f}`, 'utf8').matchAll(/<script\b[^>]*>([^<][\s\S]*?)<\/script>/g))
    if (!inlineSeen.has(m[1]) && m[1].includes('class')) { inlineSeen.add(m[1]); for (const c of dynamicClasses(m[1])) dyn.add(c); }
  inlineSeen.clear();
  const scanner = createScanner({ families, dynamicClasses: dyn });
  const fallback = [];
  // 一次只留一頁的 HTML 在記憶體：這輪只記每頁要哪些字，最後再逐頁改寫
  for (const name of files) {
    const html = readFileSync(`${root}/${name}`, 'utf8');
    if (!/<\/head>/i.test(html)) continue;
    const keys = pageCss(html, root, scanner), use = new Map(), later = new Map();
    const blocks = assign(scanner.scan(html, keys), scanner, families, (face, c, now) => { const m = now ? use : later; (m.get(face) ?? m.set(face, new Set()).get(face)).add(c); });
    for (const b of blocks) fallback.push(`${name}「${b.text.replace(/\s+/g, '').slice(0, 24)}」缺 ${[...b.miss].join('')}`);
    const lazy = new Set([...scriptText(html, root, jsCache), ...(config.runtime?.(name, root) ?? '')].filter((c) => HAN.test(c)));
    const page = { name, blocks: blocks.map(({ at, tag }) => ({ at, tag })), use, later, lazy };
    pages.push(page);
    for (const [face, s] of use) face.pages.set(page, s);
    for (const [face, s] of later) for (const c of s) (face.extra ??= new Set()).add(c);
  }
  // 常用字
  const saved = existsSync(corePath) ? JSON.parse(readFileSync(corePath, 'utf8')) : {};
  for (const face of faces) {
    const df = new Map(); for (const s of face.pages.values()) for (const c of s) df.set(c, (df.get(c) ?? 0) + 1);
    face.used = new Set(df.keys());
    const pick = process.env.FONT_CORE_UPDATE || !saved[face.id]
      ? [...df].filter(([c, n]) => c > '~' && n > 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, face.coreSize ?? 300).map(([c]) => c) : saved[face.id];
    saved[face.id] = list(pick).join('');
    face.core = new Set([...ASCII, ...pick].filter((c) => face.have.has(c) && (!face.range || face.range.test(c))));
  }
  if (process.env.FONT_CORE_UPDATE) writeFileSync(corePath, JSON.stringify(saved, null, 1) + '\n');

  mkdirSync(`${root}/fonts`, { recursive: true });
  // 先登記全部要切的檔（同一組字只切一次），一起切完再逐頁寫入
  const memo = new Map(); let nFiles = 0;
  const want = (face, chars, inline) => {
    const k = `${face.id}\0${inline}\0${list(chars).join('')}`;
    if (!memo.has(k)) memo.set(k, { face, chars: list(chars).join(''), inline });
    return memo.get(k);
  };
  const faceCss = (face, url, chars) => `@font-face{font-family:"${face.family}";src:url("${url}") format("woff2");font-weight:${face.weight};font-display:swap${chars ? `;unicode-range:${unicodeRange(chars)}` : ''}}`;
  for (const face of faces) {
    // 先縮成全站會用到的字，後面逐頁切才快
    const all = new Set([...face.core, ...face.used, ...face.extra ?? []]);
    for (const p of pages) for (const c of p.lazy) if (face.have.has(c)) all.add(c);
    face.small = await cut(face.sfnt, all, 'truetype');
    face.coreFile = want(face, face.core, false);
  }
  for (const p of pages) {
    p.parts = [];
    for (const f of families) for (const face of f.faces) {
      const used = p.use.get(face) ?? new Set();
      const tail = new Set([...used].filter((c) => !face.core.has(c)));
      const later = [...p.later.get(face) ?? []].filter((c) => !face.core.has(c) && !tail.has(c));
      if (later.length < LATER_MIN) for (const c of later.splice(0)) tail.add(c);
      // 可能和補字重複：不扣掉，各頁才能共用同一份檔；補字宣告在後面，重複的字以它為準
      const lazy = list([...p.lazy].filter((c) => !face.core.has(c) && face.have.has(c) && (!f.range || f.range.test(c))));
      if (!used.size && !tail.size && !lazy.length && !p.later.get(face)?.size) continue;
      const chunks = [];
      for (const s of [lazy, list(later)]) for (let i = 0; i < s.length; i += LAZY_CHUNK) chunks.push(want(face, s.slice(i, i + LAZY_CHUNK), false));
      p.parts.push({ f, face, usesCore: [...used].some((c) => c !== ' ' && face.core.has(c)), chunks, tail: tail.size ? want(face, tail, true) : null });
    }
  }
  const jobs = [...memo.values()], bufs = await cutAll(Object.fromEntries(faces.map((x) => [x.id, x.small])), jobs.map((j) => ({ face: j.face.id, chars: j.chars })));
  jobs.forEach((j, i) => {
    const b = bufs[i]; j.size = b.length;
    if (j.inline && b.length <= INLINE_MAX) j.url = `data:font/woff2;base64,${b.toString('base64')}`;
    else { j.url = `/fonts/${j.face.id}.${hash(b)}.woff2`; writeFileSync(root + j.url, b); nFiles++; }
  });
  const weights = [];
  for (const p of pages) {
    let css = '', bytes = 0, preload = '', last;
    for (const { f, face, usesCore, chunks, tail } of p.parts) {
      if (f.dummy && f !== last) css += dummyFace(f);
      last = f;
      css += faceCss(face, face.coreFile.url, f.range && face.core);
      if (usesCore) { bytes += face.coreFile.size; if (face.preload && !preload) preload = `<link rel="preload" href="${face.coreFile.url}" as="font" type="font/woff2" crossorigin>`; }
      for (const c of chunks) css += faceCss(face, c.url, c.chars);
      if (tail) { bytes += tail.size; css += faceCss(face, tail.url, tail.chars); }
    }
    if (!css) continue;
    if (p.blocks.length) css += `.xf,.xf *{font-family:${config.fallback}!important}`;
    let html = readFileSync(`${root}/${p.name}`, 'utf8');
    for (const b of p.blocks.sort((a, b) => b.at - a.at)) html = html.slice(0, b.at) + withClass(b.tag, 'xf') + html.slice(b.at + b.tag.length);
    const at = html.search(/<\/head>/i);
    let head = html.slice(0, at);
    if (preload) head = head.replace(/<meta name="viewport"[^>]*>/, (m) => m + preload);
    writeFileSync(`${root}/${p.name}`, `${head}<style data-fonts>${css}</style>${html.slice(at)}`);
    weights.push([bytes, p.name]);
  }
  weights.sort((a, b) => b[0] - a[0]);
  const kb = (n) => Math.round(n / 1024);
  logger.info(`${pages.length} 頁、${nFiles} 個字型檔；常用字檔 ${faces.map((f) => `${f.id} ${kb(f.coreFile.size)} KB`).join('、')}；單頁中文字型最多 ${weights.slice(0, 3).map(([b, n]) => `${n} ${kb(b)} KB`).join('、')}（${Math.round((Date.now() - t0) / 1000)} 秒）`);
  if (weights[0]?.[0] > 300 * 1024) logger.warn(`${weights.filter(([b]) => b > 300 * 1024).length} 頁的中文字型超過 300 KB`);
  if (fallback.length) logger.warn(`${fallback.length} 段含字型沒有的字，整段改用後備字型：${fallback.slice(0, 20).join('；')}`);
}

// 讀字型的 cmap（format 4 與 12），回傳有收錄的字。
export function cmap(ttf) {
  const b = Buffer.from(ttf), set = new Set();
  let t = 0;
  for (let i = 0; i < b.readUInt16BE(4); i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') t = b.readUInt32BE(20 + i * 16);
  if (!t) throw new Error('字型沒有 cmap 表');
  for (let i = 0; i < b.readUInt16BE(t + 2); i++) {
    const s = t + b.readUInt32BE(t + 8 + i * 8), format = b.readUInt16BE(s);
    if (format === 12) {
      for (let g = 0; g < b.readUInt32BE(s + 12); g++) {
        const o = s + 16 + g * 12, end = b.readUInt32BE(o + 4), start = b.readUInt32BE(o), gid = b.readUInt32BE(o + 8);
        for (let c = start; c <= end; c++) if (gid + c - start) set.add(String.fromCodePoint(c));
      }
    } else if (format === 4) {
      const n = b.readUInt16BE(s + 6), ends = s + 14, starts = ends + n + 2, deltas = starts + n, offs = deltas + n;
      for (let k = 0; k < n; k += 2) {
        const end = b.readUInt16BE(ends + k), start = b.readUInt16BE(starts + k), off = b.readUInt16BE(offs + k);
        for (let c = start; c <= end && c < 0xffff; c++) {
          const gid = off ? b.readUInt16BE(offs + k + off + (c - start) * 2) : (c + b.readUInt16BE(deltas + k)) & 0xffff;
          if (gid) set.add(String.fromCharCode(c));
        }
      }
    }
  }
  return set;
}
