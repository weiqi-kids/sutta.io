import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import config from './fonts.config.mjs';
import { createScanner } from './font-scan.mjs';
import fontSubset, { unicodeRange, withClass } from './font-subset.mjs';

const F = config.families[0], NAME = F.name, FACE = F.faces[0];
const base = new URL('./font-subset.mjs', import.meta.url);
const CSS = `:root{--d:"${NAME}",serif}h1,.t b{font-family:var(--d);font-weight:${FACE.min ?? 400}}.x::before{font-family:var(--d);font-weight:${FACE.min ?? 400};content:attr(data-w)}`;
const page = (body) => `<!doctype html><html><head><meta name="viewport" content="w"><style>${CSS}</style></head><body>${body}</body></html>`;
async function build(body, cfg = config) {
  const dir = mkdtempSync(`${tmpdir()}/fs-`) + '/', warned = [];
  writeFileSync(`${dir}index.html`, page(body));
  await fontSubset({ ...cfg, runtime: undefined }, base).hooks['astro:build:done']({ dir: pathToFileURL(dir), logger: { info() {}, warn: (m) => warned.push(m) } });
  const html = readFileSync(`${dir}index.html`, 'utf8');
  const ranges = [...html.matchAll(/unicode-range:([^}]+)\}/g)].map((m) => m[1]).join(',').toLowerCase();
  return { dir, html, warned, claims: (c) => ranges.split(',').some((r) => { const [a, b] = r.replace('u+', '').split('-').map((x) => parseInt(x, 16)); return c.codePointAt(0) >= a && c.codePointAt(0) <= (b ?? a); }) };
}

test('照 CSS 判斷哪些字用自架字型：選擇器、變數、繼承、attr() 都算，其他元素不算', () => {
  const s = createScanner({ families: config.families });
  s.addCss('a', CSS);
  const runs = s.scan(page('<h1>甲<i>乙</i></h1><p class="t">丙<b>丁</b></p><p class="x" data-w="戊">己</p>'), ['a']);
  const mine = runs.filter((r) => [...r.fam.keys()].some((v) => s.stacks(v).some((x) => x.includes(NAME)))).map((r) => r.text).join('');
  assert.equal(mine, '甲乙丁戊');
});
test('媒體查詢的粗細也算；互動後才成立的標成 later', () => {
  const s = createScanner({ families: config.families });
  s.addCss('a', 'p{font-weight:400}@media (min-width:9px){p{font-weight:900}}@media print{p{font-weight:100}}p:hover{font-weight:700}');
  assert.deepEqual([...s.scan('<p>甲</p>', ['a'])[0].wt].sort(), [[400, true], [700, false], [900, true]]);
});
test('常用字檔沒有的新字自動補進這一頁', async () => {
  const { html, claims, warned } = await build('<h1>龜裂憑證</h1>');
  assert.ok(html.includes('<style data-fonts>') && claims('龜'), '新字要在這一頁的補字宣告裡');
  assert.deepEqual(warned, []);
});
test('母檔沒有的字：整段改用後備字型，其他段不受影響', async () => {
  const { html, warned } = await build('<h1 class="a">行情\u{2A6D6}</h1><h1>行情</h1>');
  assert.ok(html.includes('<h1 class="xf a">') && html.includes('<h1>行情</h1>') && html.includes('.xf *{font-family:'));
  assert.equal(warned.length, 1);
});
test('切字失敗：頁面原封不動（退回系統字型），不丟錯誤', async () => {
  const broken = { ...config, families: [{ ...F, faces: [{ ...FACE, source: '../不存在.woff2' }] }] };
  const { dir, html, warned } = await build('<h1>行情</h1>', broken);
  assert.equal(html, page('<h1>行情</h1>'));
  assert.ok(!existsSync(`${dir}fonts`) || !readdirSync(`${dir}fonts`).length);
  assert.equal(warned.length, 1);
});
test('「——」連成一條：切過的檔保留 ccmp', async () => {
  const { dir, html } = await build('<h1>行情——龜裂</h1>');
  const { default: fontverter } = await import('fontverter');
  const open = async (b) => (await fontverter.convert(b, 'truetype')).includes('ccmp');
  const cut = await Promise.all([...html.matchAll(/url\("([^"]+)"/g)].filter((m) => m[1] !== 'data:font/woff2,')
    .map((m) => open(m[1].startsWith('data:') ? Buffer.from(m[1].split(',')[1], 'base64') : readFileSync(dir + m[1]))));
  assert.equal(cut.includes(true), await open(readFileSync(new URL(FACE.source, base))));
});
test('unicode-range 與 class 加法', () => {
  assert.equal(unicodeRange('一丁七x'), 'U+78,U+4e00-4e01,U+4e03');
  assert.equal(withClass('<p data-class="z">', 'xf'), '<p class="xf" data-class="z">');
});
