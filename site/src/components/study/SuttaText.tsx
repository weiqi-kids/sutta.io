import { memo } from 'react';
import type { Segment, PaliToken, PericopeNote } from '@tipitaka/contracts';
import { useI18n } from '../../i18n/react';

interface RowProps {
  seg: Segment;
  active: boolean;
  /** 新的一節（經段編號的節號變了）：前面多留一段距離 */
  breakBefore: boolean;
  selectedTokenId: string | null;
  note?: PericopeNote;
  baseUrl: string;
  onActivate: (id: string) => void;
  onTokenSelect: (token: PaliToken, rect: DOMRect) => void;
}

// 一句一列：巴利原文（正典）與白話（AI，欄首標示）並列。電腦左右對位，手機上下排。
const Row = memo(function Row({ seg, active, breakBefore, selectedTokenId, note, baseUrl, onActivate, onTokenSelect }: RowProps) {
  const t = useI18n();
  const g = seg.vernacular_gloss;
  const pick = (tok: PaliToken, el: HTMLElement) => onTokenSelect(tok, el.getBoundingClientRect());
  return (
    <div
      id={seg.segment_id}
      className={`seg-row${active ? ' is-active' : ''}${breakBefore ? ' is-break' : ''}${g ? '' : ' no-gloss'}`}
      onClick={() => onActivate(seg.segment_id)}
    >
      <p className="seg-pali" lang="pi">
        {seg.pali_tokens.map((tok) => (
          <span
            key={tok.token_id}
            className={`pali-token${tok.token_id === selectedTokenId ? ' is-selected' : ''}`}
            tabIndex={0}
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              pick(tok, e.currentTarget);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pick(tok, e.currentTarget);
              }
            }}
          >
            {tok.surface}
          </span>
        ))}
      </p>
      {g && (
        <div className="seg-gloss">
          <p>
            {g.review_status === 'draft' && <span className="draft-mark">{t.study.draftMark}</span>}
            <span className="gloss-text">{g.content}</span>
          </p>
          {note && (
            // 段落級跨經連結（同一段巴利公式逐字亦見於他經）；點連結不算選段
            <div className="xref-note" onClick={(e) => e.stopPropagation()}>
              {t.study.alsoAppearsIn}
              {note.segCount > 1 && (
                <span>
                  （{note.segCount} {t.study.passagesLabel}）
                </span>
              )}{' '}
              {note.targets.map((tg, i) => (
                <span key={tg.sutta}>
                  {i > 0 && '、'}
                  <a href={`${baseUrl}/read/${tg.sutta}/#${tg.seg}`}>{tg.title_zh}</a>
                </span>
              ))}
              {note.overflow > 0 && <span> 等</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

interface Props {
  segments: Segment[];
  activeSegmentId: string | null;
  selectedToken: PaliToken | null;
  notesByAnchor: Record<string, PericopeNote>;
  baseUrl: string;
  onActivate: (id: string) => void;
  onTokenSelect: (token: PaliToken, rect: DOMRect) => void;
}

const sectionOf = (id: string) => id.split(':')[1]?.split('.')[0];

export default function SuttaText({ segments, activeSegmentId, selectedToken, notesByAnchor, baseUrl, onActivate, onTokenSelect }: Props) {
  const t = useI18n();
  return (
    <div className="seg-table">
      <div className="seg-heads">
        <h2 className="seg-head head-pali">{t.study.colPali}</h2>
        <h2 className="seg-head head-gloss">
          {t.study.colChinese} <span className="ai-badge">{t.study.aiBadge}</span>
        </h2>
      </div>
      {segments.map((seg, i) => (
        <Row
          key={seg.segment_id}
          seg={seg}
          active={seg.segment_id === activeSegmentId}
          breakBefore={i > 0 && sectionOf(seg.segment_id) !== sectionOf(segments[i - 1].segment_id)}
          selectedTokenId={selectedToken && seg.pali_tokens.some((x) => x.token_id === selectedToken.token_id) ? selectedToken.token_id : null}
          note={notesByAnchor[seg.segment_id]}
          baseUrl={baseUrl}
          onActivate={onActivate}
          onTokenSelect={onTokenSelect}
        />
      ))}
    </div>
  );
}
