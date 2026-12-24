import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaliToken, SuttaFixture, PericopeNote } from '@tipitaka/contracts';
import { getStrings } from '../../i18n';
import { I18nProvider } from '../../i18n/react';
import SuttaText from './SuttaText';
import DpdPopover from './DpdPopover';
import RelatedPanel from './RelatedPanel';
import ChatSidebar from './ChatSidebar';
import type { SuttaContextData } from '../../lib/data';
import './study.css';

interface EntityLink {
  key: string;
  name_pali: string;
  name_zh?: string;
}
interface Props {
  fixture: SuttaFixture;
  prevId: string | null;
  nextId: string | null;
  baseUrl: string;
  context?: SuttaContextData | null;
  entities?: EntityLink[];
  topics?: { slug: string; title: string; question: string }[];
  pericopes?: PericopeNote[];
  l3Api?: string;
  lang?: string;
}

// 與 study.css 的斷點一致：寬於此並排兩欄，窄於此預設只看白話
const WIDE = '(min-width: 900px)';

export default function StudyPage({ fixture, prevId, nextId, baseUrl, context = null, entities = [], topics = [], pericopes = [], l3Api = '', lang }: Props) {
  const t = getStrings(lang);
  const { sutta, segments, passages, summary, study_cards } = fixture;
  const hasAgama = passages.some((p) => p.agama != null);

  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [selectedToken, setSelectedToken] = useState<PaliToken | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  // 巴利層：null＝還沒動過開關，由 CSS 依寬度決定（電腦並排、手機先看白話），首次繪製不會跳動
  const [paliChoice, setPaliChoice] = useState<boolean | null>(null);
  const [glossOn, setGlossOn] = useState(true);
  const [agamaOn, setAgamaOn] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const agamaRef = useRef<HTMLElement>(null);
  const studyRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const paliOn = paliChoice ?? wide;

  // 兩層不能同時關掉
  const togglePali = () => {
    if (paliOn) setGlossOn(true);
    setPaliChoice(!paliOn);
  };
  const toggleGloss = () => {
    if (glossOn) setPaliChoice(true);
    setGlossOn(!glossOn);
  };

  useEffect(() => {
    if (agamaOn) agamaRef.current?.scrollIntoView({ block: 'start' });
  }, [agamaOn]);

  const url = useCallback((p: string) => `${baseUrl}${p}` || '/', [baseUrl]);

  // 段落級跨經連結：anchor segment_id → 註解（此段亦見於…）
  const notesByAnchor = useMemo(() => {
    const m: Record<string, PericopeNote> = {};
    for (const n of pericopes) m[n.anchor] = n;
    return m;
  }, [pericopes]);

  // 深連結：#segmentId → 捲動 + 高亮（SITE_IA §2/§7）
  useEffect(() => {
    const applyHash = () => {
      const raw = decodeURIComponent(window.location.hash.replace(/^#/, ''));
      if (!raw) return;
      if (segments.some((s) => s.segment_id === raw)) {
        setActiveSegmentId(raw);
        requestAnimationFrame(() => {
          document.getElementById(raw)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [segments]);

  const onTokenSelect = useCallback((token: PaliToken, rect: DOMRect) => {
    setSelectedToken((cur) => (cur?.token_id === token.token_id ? null : token));
    setAnchorRect(rect);
  }, []);

  const onActivate = useCallback((id: string) => setActiveSegmentId((cur) => (cur === id ? null : id)), []);
  const closeToken = useCallback(() => setSelectedToken(null), []);

  const agamaPassages = passages.filter((p) => p.agama);
  const hasStudy = study_cards.length > 0 || !summary;

  return (
    <I18nProvider lang={lang}>
      <div className="study-page">
        <header className="study-head frame">
          <h1 className={[...sutta.title_zh].length <= 5 ? 'study-title is-short' : 'study-title'}>
            <span lang="pi" className="title-pali">
              {sutta.title_pali}
            </span>{' '}
            <span className="title-zh">
              {sutta.collection_zh && (
                <span className="title-col">
                  {sutta.collection_zh}
                  <span className="visually-hidden">・</span>
                </span>
              )}
              {sutta.title_zh}
            </span>
          </h1>
          <div className="study-intro">
            {summary && (
              <section className={summaryOpen ? 'fold is-open' : 'fold'}>
                <button type="button" className="fold-btn" aria-expanded={wide || summaryOpen} onClick={() => setSummaryOpen((v) => !v)}>
                  <span>
                    {t.study.summary} <span className="ai-badge">{t.study.aiBadge}</span>
                    {summary.review_status === 'draft' && <span className="draft-mark">{t.study.draftMark}</span>}
                  </span>
                </button>
                <p className="fold-body">{summary.content}</p>
              </section>
            )}
            <RelatedPanel suttaId={sutta.id} context={context} hasAgama={hasAgama} entities={entities} topics={topics} baseUrl={baseUrl} />
          </div>
        </header>

        <div className="study-bar">
          <div className="frame study-bar-row">
            <a className="nav-arrow is-prev" href={prevId ? url(`/read/${prevId}`) : undefined} aria-disabled={!prevId} aria-label={t.study.prevSutta} />
            <div className="layers">
              <button type="button" className="layer layer-pali" aria-pressed={paliOn} onClick={togglePali}>
                {t.study.tabPali}
              </button>
              <button type="button" className="layer" aria-pressed={glossOn} onClick={toggleGloss}>
                {t.study.tabChinese}
              </button>
              <button type="button" className="layer" aria-pressed={agamaOn} onClick={() => setAgamaOn((v) => !v)}>
                {t.study.tabAgama}
              </button>
              {hasStudy && (
                <button type="button" className="layer is-jump" onClick={() => studyRef.current?.scrollIntoView({ block: 'start' })}>
                  {t.study.tabStudy}
                </button>
              )}
            </div>
            <a className="nav-arrow is-next" href={nextId ? url(`/read/${nextId}`) : undefined} aria-disabled={!nextId} aria-label={t.study.nextSutta} />
          </div>
        </div>

        <div className={`frame study-text pali-${paliChoice === null ? 'auto' : paliChoice ? 'on' : 'off'} gloss-${glossOn ? 'on' : 'off'}`}>
          <SuttaText
            segments={segments}
            activeSegmentId={activeSegmentId}
            selectedToken={selectedToken}
            notesByAnchor={notesByAnchor}
            baseUrl={baseUrl}
            onActivate={onActivate}
            onTokenSelect={onTokenSelect}
          />
        </div>

        {/* 阿含對照（正典，段落級）：多數經是整部對整部，接在經文之後 */}
        {agamaOn && (
          <div className="frame">
            <section className="pg-sec agama-block" ref={agamaRef}>
              {agamaPassages.length > 0 ? (
                <>
                  <h2>{t.study.crossAgama}</h2>
                  {agamaPassages.map((p) => (
                    <div key={p.passage_id} className="agama-passage">
                      <p className="agama-tag">
                        {t.study.anotherRecension}・{p.agama!.source}
                      </p>
                      <p className="agama-text">{p.agama!.text}</p>
                    </div>
                  ))}
                  <p className="agama-src">
                    <a href="https://www.cbeta.org/" target="_blank" rel="noopener">
                      {t.study.agamaSrc}
                    </a>
                  </p>
                </>
              ) : (
                <>
                  <h2>{t.study.crossAgama}</h2>
                  <p>
                    {t.study.noAgamaParallel}（{t.study.noAgamaHint}）
                  </p>
                </>
              )}
            </section>
          </div>
        )}

        {hasStudy && (
          <div className="frame">
            <section className="pg-sec study-cards" ref={studyRef}>
              <h2>{t.study.colStudy}</h2>
              {study_cards.map((card) => (
                <section key={card.card_id} className="study-card">
                  <h3>
                    {card.title} <span className="ai-badge">{t.study.aiBadge}</span>
                    {card.review_status === 'draft' && <span className="draft-mark">{t.study.draftMark}</span>}
                  </h3>
                  <p>{card.content}</p>
                  {card.sources.length > 0 && (
                    <p className="card-sources">
                      {t.study.sources}：<span className="data">{card.sources.join('、')}</span>
                    </p>
                  )}
                </section>
              ))}
              {study_cards.length === 0 && <p className="calm-note">此經暫無研經內容。</p>}
            </section>
          </div>
        )}

        {selectedToken && anchorRect && <DpdPopover token={selectedToken} anchorRect={anchorRect} onClose={closeToken} />}
        {l3Api && <ChatSidebar fixture={fixture} apiBase={l3Api} />}
      </div>
    </I18nProvider>
  );
}
