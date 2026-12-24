// glossaryLink.ts — 教義要詞 → 站內連結的唯一規則。
// 詞條網址用「去掉變音符號」的鍵，會撞字：sati（念）撞到比丘名 sāti，vedanā（受）的詞條原形被標成形容詞 vedana。
// 所以只有詞條原形與要詞完全相同才連字典；不同就連到解釋同一個詞的主題頁；都沒有就不連。
import { getLexicon, getTopic } from './data';
import { glossary, type GlossTerm } from '../content-data/glossary.zh-Hant';

/** 回傳站內路徑（中文頁）；沒有正確對象時回傳 null。 */
export function glossaryPath(g: GlossTerm): string | null {
  if (getLexicon()[g.key]?.lemma === g.pali) return `/lexicon/${g.key}/`;
  if (!g.topic) return null;
  const topic = getTopic(g.topic.slug);
  if (!topic) throw new Error(`教義要詞 ${g.pali}：找不到主題頁 ${g.topic.slug}`);
  const page = `/topics/${g.topic.slug}/`;
  if (!g.topic.section) return page;
  const i = topic.zh.sections.findIndex((s) => s.heading.startsWith(g.topic!.section!));
  if (i < 0) throw new Error(`教義要詞 ${g.pali}：主題頁 ${g.topic.slug} 沒有「${g.topic.section}」這一段`);
  return `${page}#s${i}`;
}

/** 只有詞條鍵時（主題資料的 related_lexicon）用同一規則換成正確路徑。 */
export function lexiconKeyPath(key: string): string | null {
  const g = glossary.find((x) => x.key === key);
  return g ? glossaryPath(g) : getLexicon()[key] ? `/lexicon/${key}/` : null;
}
