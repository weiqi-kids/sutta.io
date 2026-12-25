// 掃 dist 找出「哪一頁的哪個字會用哪一個自架字型、哪個粗細」。
// 照網頁自己的 CSS 判斷（選擇器、媒體查詢、繼承、custom property），不需要另外維護元素清單：
// 改版面、加新元件，字就會跟著收進來。判斷不了的情況一律當成「可能成立」，只會多收、不會漏字：
// 媒體查詢與 :nth-child 之類直接算有用到；互動後才成立的（:hover、:checked、JS 才加的 class、aria-* 等狀態屬性）
// 標成 later，切成另外的檔、真的出現才下載。
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.includes('&') ? s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITY[e] ?? m) : s;
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const INLINE = new Set('a abbr b bdi br cite code data em i kbd label mark q rp rt ruby s samp small span strong sub sup time u var wbr'.split(' '));
export const HAN = /[\u2e80-\u2fdf\u3001-\u30ff\u3400-\u9fff\uf900-\ufaff\uff01-\uffee\u{20000}-\u{323af}]/u;

// ── CSS ──
function splitTop(s, sep) {
  const out = []; let depth = 0, q = '', cur = '';
  for (const c of s) {
    if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--;
    if (c === sep && !depth && !q) { out.push(cur); cur = ''; } else cur += c;
  }
  return out.push(cur), out;
}
function parseSelector(text) {
  const cp = []; let comb = ' ', cond = false, state = false, pseudo = '', spec = [0, 0, 0], m;
  let cur = null; const next = () => cur ??= { comb, tag: '', id: '', cls: [], attr: [] };
  const push = () => { if (cur) cp.push(cur); cur = null; };
  const re = /\s*([>+~])\s*|(\s+)|::([\w-]+)(?:\([^)]*\))?|:([\w-]+)(\((?:[^()]|\([^()]*\))*\))?|\.((?:\\.|[\w-]|[^\0-\x7f])+)|#([\w-]+)|\[([^\]=~|^$*]+)(?:([~|^$*]?=)["']?([^"'\]]*)["']?[^\]]*)?\]|(\*)|([a-zA-Z][\w-]*)/gy;
  text = text.trim();
  while (re.lastIndex < text.length && (m = re.exec(text))) {
    if (m[1] || m[2]) {
      const c = m[1] ?? ' ';
      if (c === '+' || c === '~') { cond = true; comb = cur?.comb ?? ' '; cur = null; } else { push(); comb = c; }
      continue;
    }
    const o = next();
    if (m[3]) { pseudo = m[3]; spec[2]++; }
    else if (m[4]) {
      if (/^(before|after)$/.test(m[4])) pseudo = m[4];
      else if (m[4] === 'root') { o.tag = 'html'; spec[1]++; }
      else { cond = true; if (STATE_PSEUDO.test(m[4]) || /:(hover|focus|checked|active|open)/.test(m[5] ?? '')) state = true; if (m[4] !== 'where') spec[1]++; }
    }
    else if (m[6]) { o.cls.push(m[6].replace(/\\/g, '')); spec[1]++; }
    else if (m[7]) { o.id = m[7]; spec[0]++; }
    else if (m[8]) { o.attr.push([m[8].trim().toLowerCase(), m[9], m[10]]); spec[1]++; }
    else if (m[12]) { o.tag = m[12].toLowerCase(); spec[2]++; }
  }
  if (re.lastIndex === 0 && text) return null; // 看不懂的選擇器
  push();
  return cp.length ? { cp, cond, state, pseudo, spec: spec[0] * 1e4 + spec[1] * 100 + spec[2] } : null;
}
// :is(a,b)／:where(a,b) 展開成多個選擇器
function expand(sel) {
  const m = /:(?:is|where)\(((?:[^()]|\([^()]*\))*)\)/.exec(sel);
  if (!m) return [sel];
  return splitTop(m[1], ',').flatMap((s) => {
    const before = sel.slice(0, m.index), t = s.trim();
    return expand(/[\w)\]]$/.test(before) && /^[a-z]/i.test(t) ? before + sel.slice(m.index + m[0].length) : before + t + sel.slice(m.index + m[0].length));
  });
}
export function parseCss(css, vars = new Map()) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [], bad = [];
  (function block(i, parents, cond) {
    let start = i, q = '', depth = 0; const decls = [];
    const flush = (end) => { const d = css.slice(start, end).trim(); if (d) decls.push(d); };
    for (; i < css.length; i++) {
      const c = css[i];
      if (c === '\\') { i++; continue; }
      if (q) { if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '(') depth++; else if (c === ')') depth--;
      if (depth) continue;
      if (c === ';') { flush(i); start = i + 1; }
      else if (c === '{') {
        const head = css.slice(start, i).trim();
        if (head[0] === '@') {
          const skip = /^@(font-face|keyframes|-webkit-keyframes|page|property|counter-style)/.test(head) || /^@media\s+print\b/.test(head);
          i = block(i + 1, skip ? null : parents, cond || /^@(media|supports|container)/.test(head));
        } else {
          const list = parents === null ? null : splitTop(head, ',').flatMap((s) => {
            const own = expand(s.trim());
            return !parents ? own : parents.flatMap((p) => own.map((o) => o.includes('&') ? o.replaceAll('&', p) : `${p} ${o}`));
          });
          i = block(i + 1, list, cond);
        }
        start = i + 1;
      } else if (c === '}') { flush(i); break; }
    }
    if (Array.isArray(parents) && decls.length) {
      const p = {};
      for (const d of decls) {
        const k = d.indexOf(':'), name = d.slice(0, k).trim(), v = d.slice(k + 1).trim();
        if (name.startsWith('--')) { if (!vars.has(name)) vars.set(name, new Set()); vars.get(name).add(v); }
        else if (/^(font|font-family|font-weight|content)$/.test(name)) {
          const imp = /!important/.test(v), val = v.replace(/\s*!important/, '');
          if (name === 'font') { p.family = val === 'inherit' ? 'inherit' : val; p.weight = val === 'inherit' ? 'inherit' : /\b(bold|[1-9]00)\b/.exec(val)?.[1] ?? '400'; }
          else p[name.replace('font-', '')] = val;
          if (imp) p.imp = 1;
        }
      }
      if (p.family || p.weight || p.content) for (const s of parents) {
        const sel = parseSelector(s);
        if (sel) rules.push({ ...sel, cond: sel.cond || cond, p }); else bad.push(s);
      }
    }
    return i;
  })(0, undefined, false);
  return { rules, bad };
}

// ── 頁面 ──
const STATE_PSEUDO = /^(hover|focus|active|checked|target|disabled|enabled|visited|invalid|valid|placeholder|open|fullscreen|user-)/;
const STATE_ATTR = /^(aria-|data-(?!astro)|open$|hidden$|disabled$|checked$|selected$)/;
export function createScanner({ families, dynamicClasses = new Set() }) {
  const vars = new Map(), sheets = new Map(), indexes = new Map();
  let order = 0;
  const managed = new Map(families.map((f) => [f.name, f]));
  const stackCache = new Map();
  // font-family 的值 → 依序排列的自架字型（var() 有多個可能值就全部展開）
  function stacks(value) {
    if (stackCache.has(value)) return stackCache.get(value);
    const seen = new Set(), out = [];
    (function go(v, n) {
      const m = /var\((--[\w-]+)(?:,([^()]*))?\)/.exec(v);
      if (m && n < 20) { for (const x of vars.get(m[1]) ?? [m[2] ?? '']) go(v.replace(m[0], () => x), n + 1); return; }
      const names = splitTop(v, ',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
      const list = names.filter((x) => managed.has(x));
      const key = list.join('|'); if (!seen.has(key)) { seen.add(key); out.push(list); }
    })(value, 0);
    stackCache.set(value, out);
    return out;
  }
  const addCss = (key, css) => { if (!sheets.has(key)) sheets.set(key, parseCss(css, vars).rules.map((r) => ({ ...r, order: order++ }))); };
  function indexFor(keys) {
    const id = keys.join('|');
    if (indexes.has(id)) return indexes.get(id);
    const ix = { cls: new Map(), tag: new Map(), any: [] };
    for (const r of keys.flatMap((k) => sheets.get(k) ?? [])) {
      const last = r.cp.at(-1), put = (m, k) => (m.get(k) ?? m.set(k, []).get(k)).push(r);
      const c = last.cls.find((x) => !dynamicClasses.has(x) && !x.startsWith('astro-'));
      if (c) put(ix.cls, c); else if (last.tag) put(ix.tag, last.tag); else ix.any.push(r);
    }
    indexes.set(id, ix);
    return ix;
  }
  // 0 不成立、1 互動後可能成立、2 版面條件下成立、3 一定成立
  function compound(o, el) {
    if (o.tag && o.tag !== el.tag) return 0;
    if (o.id && o.id !== el.id) return 0;
    let r = 3;
    for (const c of o.cls) if (!el.cls.has(c)) { if (dynamicClasses.has(c)) r = 1; else return 0; }
    for (const [n, op, v] of o.attr) {
      if (STATE_ATTR.test(n)) { r = 1; continue; }
      const a = el.attrs(n);
      if (a === undefined) return 0;
      if (op === '=' && a !== v || op === '^=' && !a.startsWith(v) || op === '$=' && !a.endsWith(v) || op === '*=' && !a.includes(v)
        || op === '~=' && !a.split(/\s+/).includes(v) || op === '|=' && a !== v && !a.startsWith(v + '-')) return 0;
    }
    return r;
  }
  function matches(r, el) {
    const go = (k, node) => {
      let s = compound(r.cp[k], node);
      if (!s || !k) return s;
      const direct = r.cp[k].comb === '>'; let best = 0;
      for (let p = node.parent; p; p = p.parent) {
        const t = go(k - 1, p); if (t > best) best = t;
        if (best === 3 || direct) break;
      }
      return Math.min(s, best);
    };
    const s = go(r.cp.length - 1, el);
    return s && r.state ? 1 : s === 3 && r.cond ? 2 : s;
  }
  const UA_BOLD = /^(h[1-6]|b|strong|th)$/, UA_FORM = /^(button|input|select|textarea|option)$/, UA_MONO = /^(code|kbd|samp|pre)$/;
  const num = (w, p) => w === 'bold' ? 700 : w === 'normal' ? 400 : w === 'bolder' ? (p < 350 ? 400 : p < 600 ? 700 : 900) : w === 'lighter' ? (p < 600 ? 100 : p < 800 ? 400 : 700) : Number(w) || 400;
  // 可能的值 → 是否載入時就會用到（false＝互動後才可能）
  const each = (from, conv, now) => [...from].map(([v, n]) => [conv(v), n && now]);
  function resolve(prop, hits, inline, inherited, ua, conv) {
    const out = new Map(); let done = false;
    const add = (list) => { for (const [v, n] of list) out.set(v, out.get(v) || n); };
    const val = (v, now) => each(inherited, v === 'inherit' || v === 'unset' ? (p) => p : (p) => conv(v, p), now);
    if (inline !== undefined) { add(val(inline, true)); done = !hits.some((h) => h.r.p.imp && h.r.p[prop]); }
    if (!done || inline === undefined) for (const { r, s } of hits) {
      if (r.p[prop] === undefined) continue;
      add(val(r.p[prop], s > 1));
      if (s === 3) { done = true; break; }
    }
    if (!done) add(ua === undefined ? inherited : val(ua, true));
    return out;
  }
  const style = (el, hits, parent, uaTag) => {
    const inl = el?.attrs('style');
    return {
      fam: resolve('family', hits, inl && /font-family:([^;]+)/.exec(inl)?.[1].trim(), parent.fam, UA_FORM.test(uaTag) || UA_MONO.test(uaTag) ? '' : undefined, (v) => v),
      wt: resolve('weight', hits, inl && /font-weight:([^;]+)/.exec(inl)?.[1].trim(), parent.wt, UA_BOLD.test(uaTag) ? 'bolder' : UA_FORM.test(uaTag) ? '400' : undefined, num),
    };
  };
  const rank = (a, b) => (b.r.p.imp ?? 0) - (a.r.p.imp ?? 0) || b.r.spec - a.r.spec || b.r.order - a.r.order;

  /** 回傳 runs：[{ text, fam: Map(值→載入時就用到), wt: Map, block }]；block 是同一段文字所在的區塊元素（at＝開頭標籤位置）。 */
  function scan(html, cssKeys) {
    const ix = indexFor(cssKeys), runs = [];
    const rootStyle = { fam: new Map([['', true]]), wt: new Map([[400, true]]) };
    let cur = null;
    const re = /<!--[\s\S]*?-->|<(script|style|title)\b[^>]*>[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g;
    for (const m of html.matchAll(re)) {
      if (m[5]) {
        if (cur && /\S/.test(m[5])) runs.push({ text: decode(m[5]), fam: cur.st.fam, wt: cur.st.wt, block: cur.block });
        continue;
      }
      if (!m[3]) continue;
      const tag = m[3].toLowerCase();
      if (m[2]) { let p = cur; while (p && p.tag !== tag) p = p.parent; if (p) cur = p.parent; continue; }
      const raw = m[4]; let map;
      const attrs = (n) => {
        if (!map) { map = new Map(); for (const a of raw.matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) map.set(a[1].toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? '')); }
        return map.get(n);
      };
      const el = { tag, parent: cur, attrs, id: raw.includes('id=') ? attrs('id') : undefined, cls: new Set(raw.includes('class=') ? attrs('class')?.split(/\s+/) : []) };
      const cand = [...ix.any, ...(ix.tag.get(tag) ?? [])];
      for (const c of el.cls) { const l = ix.cls.get(c); if (l) cand.push(...l); }
      const hits = [], ps = { before: [], after: [], marker: [] };
      for (const r of cand) {
        const list = r.pseudo ? ps[r.pseudo] : hits; if (!list) continue;
        const s = matches(r, el); if (s) list.push({ r, s });
      }
      hits.sort(rank);
      el.st = style(el, hits, cur?.st ?? rootStyle, tag);
      el.block = INLINE.has(tag) && cur ? cur.block : { at: m.index, tag: m[0] };
      for (const k of ['before', 'after']) if (ps[k].length) {
        const l = ps[k].sort(rank), st = style(null, l, el.st, '');
        for (const { r } of l) {
          let t = ''; if (!r.p.content) continue;
          for (const c of r.p.content.matchAll(/"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)'|attr\(([\w-]+)[^)]*\)|counters?\(/g))
            t += c[3] ? attrs(c[3]) ?? '' : c[1] !== undefined || c[2] !== undefined ? (c[1] ?? c[2]).replace(/\\([\da-f]{1,6})\s?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))) : '0123456789';
          if (t.trim()) runs.push({ text: t, fam: st.fam, wt: st.wt, block: el.block });
        }
      }
      if (/^(input|textarea)$/.test(tag) && attrs('placeholder')) runs.push({ text: attrs('placeholder'), fam: el.st.fam, wt: el.st.wt, block: el.block });
      if (!VOID.has(tag) && !raw.endsWith('/')) cur = el;
    }
    return runs;
  }
  return { addCss, scan, stacks, vars };
}
