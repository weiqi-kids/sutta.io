// 自架中文字型設定（流程見 font-subset.mjs）。標題＝源雲明體、經文與內文＝思源宋體（都是本站識別的一部分，保留）；
// 選單、按鈕等 chrome 用系統黑體，不下載。
// 母檔都是 OFL 1.1（授權全文 public/fonts/）：
// GenWanMin2 TW L 取自 ButTaiwan/genwan-font v2.100（留 Big5 範圍約 1.4 萬字）；Noto Serif TC 取自 google/fonts 的可變字型，固定粗細 400 與 600（全部約 2 萬字，阿含經文異體字多）。
import { readFileSync } from 'node:fs';

let searchText;
export default {
  families: [
    {
      // 拉丁字母與變音一律由 Gentium 出，這裡只收中文字與標點
      name: 'GenWanMin2 TW', range: /[‐-‧　-〿・一-鿿＀-￯]/, cssRange: 'U+2010-2027,U+3000-303F,U+30FB,U+4E00-9FFF,U+FF00-FFEF',
      faces: [{ id: 'genwanmin2-tw-light', weight: '400 600', source: '../assets/fonts/genwanmin2-tw-light.woff2', preload: true, coreSize: 60 }],
    },
    {
      name: 'Noto Serif TC',
      faces: [
        { id: 'noto-serif-tc-400', weight: '100 599', max: 599, source: '../assets/fonts/noto-serif-tc-400.woff2', coreSize: 400 },
        { id: 'noto-serif-tc-600', weight: '600 900', min: 600, source: '../assets/fonts/noto-serif-tc-600.woff2', coreSize: 80 },
      ],
    },
  ],
  fallback: '"Source Han Serif TC","Noto Serif CJK TC",serif',
  // 搜尋結果是瀏覽器端才組出來的經文片段：把索引裡的字切成 lazy 檔，搜到才下載
  runtime: (page, root) => /(^|\/)search\//.test(page)
    ? (searchText ??= ['snippets', 'suttas'].map((f) => [...new Set(readFileSync(`${root}/data/${f}.json`, 'utf8'))].join('')).join('')) : '',
};
