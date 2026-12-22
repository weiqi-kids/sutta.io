#!/usr/bin/env node
// 大量加頁分批開放收錄（2026-12-22 站主裁示：一次新增超過現有頁數 10% 或 200 頁，先只讓一小批被收錄，流量正常才放下一批；沒分批的部署擋下）。
// 正本在 seo-ops adapters/page-gate/page-gate.mjs，各站 scripts/page-gate.mjs 是同一份副本，改要改正本再同步。零相依、不叫 AI。
//
// 用法：node scripts/page-gate.mjs <dist> --site https://example.tw     接在 build 最後（部署前）。離開碼 1＝擋下。
//       --state <檔>／--live <檔>  測試用：不連網，從檔案讀線上的狀態與網址清單（一行一個）
//
// 怎麼算：
//   現有頁數＝線上 Google 用的 sitemap（robots.txt 列的；檔名含 retired、bing、indexnow 的不算），同一網址只算一次。
//   基準＝近 14 天內最少的那天（連續幾次小加也算同一次）。這次最多能到：基準 ＋ min(基準×10%, 200)，至少給 20 頁
//     （小站的 10% 只有幾頁，照字面會連正常發文都擋）＋ 這站平常每 14 天的淨增量（近 8 週，活動站、每天發文的站不會被誤擋）。
//   活動站（churn:true）：活動結束就下架、新活動補上，頁數本來就上下跳；基準改用近 8 週最多的那天，回到原本的量不算新增（抓取停擺後一次補回也不擋）。
//     大量下架過的站不能設 churn，否則會准許一次放回舊的量。
//   超過就看 page-gate.json 的 mode：
//     block（預設）   擋下部署，印出超過多少、怎麼分批。
//     batch          不擋，超出的頁自動暫緩收錄：加 <meta name="googlebot" content="noindex,follow">（只擋 Google，Bing 照收）、
//                    從 Google 的 sitemap 移出、改列進 sitemap-bing.xml。每天要更新資料的站用這個，免得資料停更。
//   放下一批：有頁暫緩時上限就凍結，不會自己長大；要等 page-gate.json 的 release 加 1 才多放一批（同樣大小）。release 由 seo-ops
//     bin/page-release.mjs 每天檢查後改：離上一批 ≥14 天、上一批抽樣過半已收錄、近 7 天曝光與點擊都沒有比前 4 週平均少兩成以上。
//     為什麼 14 天：先前幾個站都是大量開放後 Google 先試排名 10–14 天、再整站降權，14 天內看起來正常不算數。
//   狀態寫在 dist/page-gate-state.json 跟著上線（下次建置讀線上那份），不用改 repo、GitHub 與主機建置都一樣。
// 讀不到線上資料：印警告、不擋（網路問題不該讓全站停更）。
//
// page-gate.json（放 repo 根目錄，沒有＝全部預設）：{ "mode":"block|batch", "release":0, "churn":false, "ignore":["檔名片段"], "seed":[{"d":"日期","n":頁數}], "note":"…" }
//   seed＝接上這支之前的每週頁數（seo-ops 日 JSON 算的），線上還沒有狀態檔時當歷史用。

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const RULE = { pct: 0.1, abs: 200, floor: 20, windowDays: 14, weeks: 8 };
const SPECIAL = /(?:retired|(?:^|[-_.])(?:bing|indexnow|noindex|removed|gone|recrawl)(?:[-_.]|$))/i;
const DAY = 86400000;
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const norm = (u) => { try { const x = new URL(u); let p = x.pathname; try { p = decodeURIComponent(p); } catch { /* 原樣 */ } return p.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '').normalize('NFC') || '/'; } catch { return String(u); } };
const locs = (xml) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\s\]]+)/g)].map((m) => m[1].replace(/&amp;/g, '&'));
export const isSpecial = (f, ignore = []) => SPECIAL.test(String(f).split(/[?#]/)[0].split('/').pop()) || ignore.some((x) => x && String(f).includes(x));

/** 平常每 14 天淨增幾頁：history（[{d, n}]）近 8 週每 14 天的變化，取正值的中位數；不到 4 週的資料＝0。 */
export function normalGrowth(history, today) {
  const at = (d) => history.filter((h) => h.d <= d).at(-1)?.n; const xs = [];
  if (!history.length || history[0].d > addDays(today, -28)) return 0;
  for (let k = 0; k < RULE.weeks / 2; k++) { const a = at(addDays(today, -14 * (k + 1))), b = at(addDays(today, -14 * k)); if (a && b) xs.push(Math.max(0, b - a)); }
  xs.sort((a, b) => a - b); return xs.length ? xs[Math.floor((xs.length - 1) / 2)] : 0;
}

/**
 * 判斷（純函式）。built／live：正式 sitemap 的網址（norm 過、不重複）；state：線上的狀態檔（沒有給 null）；release／churn／seed：page-gate.json 的欄位。
 * 回 {ok, base, limit, cap, over, held:[要暫緩的], state:新狀態}。
 */
export function decide({ built, live, state = null, release = 0, churn = false, seed = [], today }) {
  const liveSet = new Set(live); const hist = (state?.history || seed || []).filter((h) => h.d >= addDays(today, -7 * RULE.weeks - 14) && h.d < today);
  const recent = hist.filter((h) => h.d >= addDays(today, -RULE.windowDays)).map((h) => h.n);
  const base = churn ? Math.max(live.length, ...hist.map((h) => h.n)) : Math.min(live.length, ...recent);
  const limit = Math.max(RULE.floor, Math.min(Math.round(base * RULE.pct), RULE.abs)) + normalGrowth([...hist, { d: today, n: live.length }], today);
  const holding = (state?.held || 0) > 0; const used = state?.release || 0;
  // 有頁暫緩中：上限凍結，release 每加 1 多放一批
  const batches = holding ? Math.max(0, release - used) : 0;
  const cap = holding ? state.cap + batches * (state.batch || limit) : base + limit;
  const seen = new Set(); const list = built.filter((u) => !seen.has(u) && seen.add(u));
  const old = list.filter((u) => liveSet.has(u)), fresh = list.filter((u) => !liveSet.has(u));
  const room = Math.max(0, cap - old.length); const held = fresh.slice(room);
  const next = { v: 1, updated: today, cap: held.length ? cap : null, batch: held.length ? (state?.batch || limit) : null, release: Math.max(used, release), held: held.length, open: list.length - held.length, lastBatch: held.length ? (batches || !holding ? today : state.lastBatch || today) : null, history: [...hist, { d: today, n: list.length - held.length }] };
  return { ok: !held.length, base, limit, cap, over: held.length, held, total: list.length, fresh: fresh.length, state: next };
}

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; page-gate/1.0)' };
async function get(u) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); if (r.status === 404) return null; if (r.ok) return await r.text(); } catch { /* 重試 */ } await new Promise((r) => setTimeout(r, 1500)); } throw new Error(`讀不到 ${u}`); }
async function liveUrls(site, ignore) {
  const robots = (await get(`${site}/robots.txt`)) || ''; let q = [...robots.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map((m) => m[1]); if (!q.length) q = [`${site}/sitemap.xml`];
  q = q.filter((u) => !isSpecial(u, ignore)); const out = new Set();
  for (let i = 0; q.length && i < 80; i++) { const x = await get(q.shift()); if (!x) continue; if (/<sitemapindex/i.test(x)) q.push(...locs(x).filter((u) => !isSpecial(u, ignore))); else for (const u of locs(x)) out.add(norm(u)); }
  return [...out];
}

/** dist 裡 Google 用的 sitemap 檔：從 dist/robots.txt 列的開始展開；沒有 robots 就用根目錄的 sitemap*.xml。回 [{file, urls:[原網址]}]。 */
export function distSitemaps(dist, ignore = []) {
  const local = (u) => { const p = (() => { try { return new URL(u).pathname; } catch { return u; } })(); const f = join(dist, decodeURIComponent(p)); return existsSync(f) ? f : null; };
  const robots = existsSync(join(dist, 'robots.txt')) ? readFileSync(join(dist, 'robots.txt'), 'utf8') : '';
  let q = [...robots.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map((m) => m[1]).filter((u) => !isSpecial(u, ignore)).map(local).filter(Boolean);
  if (!q.length) q = readdirSync(dist).filter((f) => /^sitemap.*\.xml$/i.test(f) && !isSpecial(f, ignore)).map((f) => join(dist, f));
  const out = []; const done = new Set();
  while (q.length) { const f = q.shift(); if (done.has(f)) continue; done.add(f); const x = readFileSync(f, 'utf8'); if (/<sitemapindex/i.test(x)) q.push(...locs(x).filter((u) => !isSpecial(u, ignore)).map(local).filter(Boolean)); else out.push({ file: f, urls: locs(x) }); }
  return out;
}

/** 暫緩：HTML 加 googlebot noindex、從 Google sitemap 移出、列進 sitemap-bing.xml。回 {pages, missing}。 */
export function hold(dist, held, maps, site) {
  const set = new Set(held); let pages = 0; const missing = []; const moved = [];
  for (const m of maps) {
    let x = readFileSync(m.file, 'utf8');
    x = x.replace(/[ \t]*<url>[\s\S]*?<\/url>\s*?\n?/g, (b) => { const u = locs(b)[0]; if (u && set.has(norm(u))) { moved.push(u); return ''; } return b; });
    writeFileSync(m.file, x);
  }
  for (const p of held) {
    const f = [`${p}/index.html`, `${p}.html`, p].map((s) => join(dist, s)).find((s) => /\.html$/.test(s) && existsSync(s));
    if (!f) { missing.push(p); continue; }
    let h = readFileSync(f, 'utf8');
    if (!/<meta[^>]+name=["']?googlebot["']?[^>]*noindex/i.test(h)) { h = h.replace(/<head([^>]*)>/i, '<head$1><meta name="googlebot" content="noindex,follow">'); writeFileSync(f, h); }
    pages += 1;
  }
  const b = join(dist, 'sitemap-bing.xml'); const add = [...new Set(moved)].map((u) => `<url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n');
  const old = existsSync(b) ? readFileSync(b, 'utf8') : '';
  if (/<sitemapindex/i.test(old)) { // 已經是索引：另開一個子檔
    writeFileSync(join(dist, 'sitemap-bing-held.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${add}\n</urlset>\n`);
    if (!old.includes('sitemap-bing-held.xml')) writeFileSync(b, old.replace('</sitemapindex>', `<sitemap><loc>${site}/sitemap-bing-held.xml</loc></sitemap></sitemapindex>`));
  } else writeFileSync(b, old.includes('</urlset>') ? old.replace('</urlset>', `${add}\n</urlset>`) : `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${add}\n</urlset>\n`);
  return { pages, missing };
}

const val = (f) => { const i = process.argv.indexOf(f); return i > -1 ? process.argv[i + 1] : null; };
async function main() {
  const dist = process.argv[2]; const site = String(val('--site') || '').replace(/\/+$/, '');
  if (!dist || !existsSync(dist) || !site) { console.error('用法：page-gate.mjs <dist> --site https://…'); process.exit(2); }
  const cfg = existsSync('page-gate.json') ? JSON.parse(readFileSync('page-gate.json', 'utf8')) : {}; const ignore = cfg.ignore || [];
  const today = val('--today') || new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const maps = distSitemaps(dist, ignore); const built = maps.flatMap((m) => m.urls).map(norm);
  if (!built.length) { console.log('[page-gate] 這次建置沒有 sitemap，不檢查'); return; }
  let live, state = null;
  try {
    if (val('--live')) { live = readFileSync(val('--live'), 'utf8').split('\n').filter(Boolean).map(norm); state = val('--state') && existsSync(val('--state')) ? JSON.parse(readFileSync(val('--state'), 'utf8')) : null; }
    else { live = await liveUrls(site, ignore); const s = await get(`${site}/page-gate-state.json`); try { state = s ? JSON.parse(s) : null; } catch { state = null; } }
  } catch (e) { console.log(`[page-gate] ⚠️ ${e.message}，這次不檢查`); return; }
  if (!live.length) { console.log('[page-gate] 線上還沒有 sitemap（新站第一次上線），不檢查'); return; }
  const r = decide({ built, live, state, release: Number(cfg.release) || 0, churn: Boolean(cfg.churn), seed: cfg.seed || [], today });
  const head = `現有 ${live.length} 頁（基準 ${r.base}）、這次 ${r.total} 頁，最多到 ${r.cap}`;
  if (!r.ok && cfg.mode !== 'batch') {
    console.error(`[page-gate] ✗ 擋下：${head}，超過 ${r.over} 頁。
站主 2026-12-22 裁示：一次新增超過現有頁數 10% 或 200 頁，要分批開放收錄（先前有好幾個站都是一次大量加頁後搜尋流量崩跌）。
怎麼做（擇一）：
  1. 分批（建議）：repo 根目錄建 page-gate.json 寫 {"mode":"batch","release":0}，重新建置。先開放 ${Math.max(0, r.fresh - r.over)} 頁，其餘 ${r.over} 頁對 Google 暫緩收錄、Bing 照收；流量正常後每 14 天自動放下一批。
  2. 這次少放一點：把新增頁減到 ${Math.max(0, r.fresh - r.over)} 頁以內。
超出的頁例如：${r.held.slice(0, 5).join('、')}`);
    process.exit(1);
  }
  if (!r.ok) { const h = hold(dist, r.held, maps, site); console.log(`[page-gate] 分批：${head}；開放 ${r.state.open} 頁，暫緩 ${r.over} 頁（只擋 Google，Bing 照收）${h.missing.length ? `；⚠️ ${h.missing.length} 頁找不到 HTML，例如 ${h.missing[0]}` : ''}`); if (h.missing.length) process.exit(1); }
  else console.log(`[page-gate] ✓ ${head}`);
  writeFileSync(join(dist, 'page-gate-state.json'), JSON.stringify(r.state) + '\n');
}
if (process.argv[1]?.endsWith('page-gate.mjs')) await main();
