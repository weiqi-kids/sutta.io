// 暫時措施：把「目前 noindex、且不在主 sitemap」的頁列進 dist/sitemap-retired.xml，並在 dist/robots.txt 補一行 Sitemap。
//
// 為什麼要有（2026-12-07）：11 月把 /en/ 整區與出現次數不足的中文詞條設成 noindex 並移出 sitemap，
// 但頁面一移出 sitemap，Google 就少了回來爬的理由——最後爬取停在設 noindex 之前，還把這些頁當成已收錄，
// 收窄等於還沒被看到。這份 sitemap 用 lastmod＝設 noindex 的日期，請 Google 回來重爬、讀到 noindex。
// 2026-12-14 站主拍板 /en/ 重新開放收錄（試驗）：/en/ 一般頁不再 noindex、回到主 sitemap，本檔自然不再列；
// 仍會列的 /en/ 只剩本來就 noindex 的 /en/read/*、/en/agama/<經號>、薄詞條 /en/lexicon/*。
// 同款做法見 aeiou.now 的 site/scripts/retired-sitemap.mjs。
//
// 這支不改任何頁的 noindex 狀態，只照 build 產物如實列出；主 sitemap（sitemap-index.xml／sitemap-0.xml）不動，
// IndexNow 只讀 sitemap-index，所以不會把這些頁送出去。
//
// 🔴 何時移除（看條件，不看日期）：GSC「網頁」報表裡「已提交的網址標示為 noindex」／「遭 noindex 標記排除」
// 的數量追上本檔列出的網址數，且抽查這份清單的 URL Inspection，最後爬取日都晚於該頁的 lastmod、
// 判定為「因 noindex 排除」——代表 Google 已重爬完。屆時：
//   1. 從 package.json 的 build 拿掉本支（robots.txt 那行是本支補的，會一起消失）
//   2. 刪掉本檔，並在 GSC 的 Sitemap 頁移除 sitemap-retired.xml
// 留著不拿的代價：GSC 會持續回報「已提交的網址標示為 noindex」，蓋掉真正的不同步警訊。
//
// 必須排在 check-sitemap-noindex.mjs 之後跑：它把 dist 裡所有 sitemap*.xml
// 都當成「請收錄」來檢查，本檔是刻意列 noindex 頁，先產出會被擋。
// 用法：node scripts/retired-sitemap.mjs [dist 目錄，預設 dist]
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = process.argv[2] || 'dist';
const OUT = 'sitemap-retired.xml';
const ORIGIN = 'https://sutta.io'; // 與 astro.config.mjs 的 site 一致

// 設 noindex 的日期（歷史事實，來源＝git 歷史與 astro.config.mjs 註解）
const EN_DATE = '2026-11-20'; // /en/ 整區 noindex 上線日（2026-12-14 已撤回）；現只用於仍 noindex 的 /en/ 頁當 lastmod
const OCC_RAISED_DATE = '2026-11-01'; // 詞條門檻調高那天，新落到門檻下的詞條
const OCC_MIN_BEFORE = 8; // 調高前的門檻；出現次數在此之上、現行門檻之下＝11/01 才變 noindex
const LEX_BASE_DATE = '2026-07-14'; // 現行詞條判準定案日；更早就不可收錄的空殼詞條以此為準

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');
const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const lex = readJson(join(dataDir, 'lexicon.json'));

const isNoindex = (html) =>
  (html.match(/<meta[^>]+name=["']?(?:robots|googlebot)["']?[^>]*>/gi) || []).some((m) => /content=["'][^"']*\b(noindex|none)\b/i.test(m));
const isRedirect = (html) => /<meta[^>]+http-equiv=["']?refresh/i.test(html); // 轉址殼頁不是內容頁，不列

// 主 sitemap 已列的網址（守門保證不含 noindex，這裡再排除一次，確保兩份不重疊）
const inMain = new Set();
for (const f of readdirSync(dist).filter((f) => /^sitemap.*\.xml$/.test(f) && f !== OUT)) {
  const xml = readFileSync(join(dist, f), 'utf8');
  if (/<sitemapindex/i.test(xml)) continue;
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) inMain.add(decodeURI(new URL(m[1].replace(/&amp;/g, '&')).pathname));
}

const lastmodFor = (pathname) => {
  const m = pathname.match(/^(\/en)?\/lexicon\/([^/]+)\/$/);
  if (m) {
    const e = lex[m[2]];
    const occ = e?.occurrences?.length ?? 0;
    const hadDict = Boolean(e?.gloss && String(e.gloss).trim()) && occ >= OCC_MIN_BEFORE;
    if (!hadDict) return LEX_BASE_DATE; // 調門檻前就是空殼（中英兩版皆然）
    return m[1] ? EN_DATE : OCC_RAISED_DATE;
  }
  return pathname.startsWith('/en/') ? EN_DATE : null;
};

const urls = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (name !== 'index.html') continue;
    const html = readFileSync(p, 'utf8');
    if (!isNoindex(html) || isRedirect(html)) continue;
    const pathname = p.slice(dist.length).replace(/index\.html$/, '').replace(/\\/g, '/').replace(/^\/?/, '/');
    if (inMain.has(pathname)) continue;
    urls.push(pathname);
  }
};
walk(dist);
urls.sort();

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const body = urls.map((u) => {
  const d = lastmodFor(u);
  return `  <url><loc>${esc(ORIGIN + encodeURI(u))}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`;
}).join('\n');
writeFileSync(join(dist, OUT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);

// robots.txt 補一行（暫時的；本支從 build 拿掉就一起消失）
const robots = join(dist, 'robots.txt');
const line = `Sitemap: ${ORIGIN}/${OUT}`;
if (existsSync(robots) && !readFileSync(robots, 'utf8').includes(line)) {
  appendFileSync(robots, `# 暫時：請 Google 重爬已設 noindex 的頁（scripts/retired-sitemap.mjs，重爬完移除）\n${line}\n`);
}
const by = urls.reduce((a, u) => { const k = u.startsWith('/en/') ? '/en/' : '/' + u.split('/')[1] + '/'; a[k] = (a[k] || 0) + 1; return a; }, {});
console.log(`[sitemap-retired] ${urls.length} 頁（${Object.entries(by).map(([k, v]) => `${k} ${v}`).join('、')}）`);
