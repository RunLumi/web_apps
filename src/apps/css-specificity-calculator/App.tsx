import { useMemo, useState } from 'react';
import {
  IconCode,
  IconEye,
  IconPlus,
  IconRotate,
  IconTrash,
  IconCheck,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SINGLE_SELECTOR,
  MAX_SELECTORS,
  MAX_SELECTOR_LENGTH,
  PRESETS,
  buildComparisonReport,
  compareSelectors,
  formatSpecificity,
  parseSelector,
  type EvaluatedEntry,
  type PresetId,
  type SelectorEntry,
  type SelectorErrorCode,
  type SelectorToken,
  type TokenNote,
} from './specificity';

type TokenPalette = {
  bg: string;
  border: string;
  color: string;
  solid: string;
};

const WEIGHT_PALETTES: Record<'a' | 'b' | 'c' | 'zero', TokenPalette> = {
  a: {
    bg: 'rgba(220, 38, 38, 0.14)',
    border: 'rgba(220, 38, 38, 0.5)',
    color: '#b91c1c',
    solid: '#dc2626',
  },
  b: {
    bg: 'rgba(37, 99, 235, 0.14)',
    border: 'rgba(37, 99, 235, 0.5)',
    color: '#1d4ed8',
    solid: '#2563eb',
  },
  c: {
    bg: 'rgba(5, 150, 105, 0.14)',
    border: 'rgba(5, 150, 105, 0.5)',
    color: '#047857',
    solid: '#059669',
  },
  zero: {
    bg: 'rgba(100, 116, 139, 0.12)',
    border: 'rgba(100, 116, 139, 0.42)',
    color: '#475569',
    solid: '#64748b',
  },
};

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'bem-vs-utility':
      return ui.presetBemVsUtility;
    case 'where-reset':
      return ui.presetWhereReset;
    case 'has-battle':
      return ui.presetHasBattle;
  }
}

function errorText(code: SelectorErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errorEmpty;
    case 'too-long':
      return ui.errorTooLong;
    case 'unbalanced-bracket':
      return ui.errorUnbalancedBracket;
    case 'unbalanced-paren':
      return ui.errorUnbalancedParen;
    case 'unclosed-string':
      return ui.errorUnclosedString;
    case 'unclosed-comment':
      return ui.errorUnclosedComment;
    case 'empty-branch':
      return ui.errorEmptyBranch;
    case 'invalid-pseudo':
      return ui.errorInvalidPseudo;
    case 'invalid-selector':
      return ui.errorInvalidSelector;
  }
}

function tokenNoteText(note: TokenNote, ui: Record<string, string>): string {
  switch (note) {
    case 'where-zero':
      return ui.noteWhereZero;
    case 'is-max':
      return ui.noteIsMax;
    case 'not-max':
      return ui.noteNotMax;
    case 'has-max':
      return ui.noteHasMax;
    case 'nth-of':
      return ui.noteNthOf;
    case 'universal':
      return ui.noteUniversal;
    case 'comment':
      return ui.noteComment;
    case 'legacy-pe':
      return ui.noteLegacyPe;
  }
}

function makePresetEntries(presetId: PresetId, startCounter: number): {
  entries: SelectorEntry[];
  nextCounter: number;
} {
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  let counter = startCounter;
  const entries: SelectorEntry[] = preset.entries.map((item) => {
    const id = `sel-${counter}`;
    counter += 1;
    return {
      id,
      raw: item.raw,
      important: item.important,
      inline: item.inline,
    };
  });
  return { entries, nextCounter: counter };
}

function fmtInt(lang: AppProps['lang'], val: number): string {
  return formatNumber(lang, val, { maximumFractionDigits: 0 });
}

function truncateLabel(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function TokenChip({
  token,
  ui,
}: {
  token: SelectorToken;
  ui: Record<string, string>;
}) {
  if (token.kind === 'combinator' || token.kind === 'syntax') {
    return (
      <span
        dir="ltr"
        style={{
          fontFamily: 'var(--mono)',
          fontSize: '0.9rem',
          padding: token.text.trim() ? '0.15rem 0.2rem' : '0 0.1rem',
          opacity: 0.72,
          whiteSpace: 'pre',
        }}
      >
        {token.text}
      </span>
    );
  }

  const palette =
    token.weight === 'a'
      ? WEIGHT_PALETTES.a
      : token.weight === 'b'
        ? WEIGHT_PALETTES.b
        : token.weight === 'c'
          ? WEIGHT_PALETTES.c
          : WEIGHT_PALETTES.zero;

  const badgeWeight =
    token.suppressed || token.weight === 'zero' || token.weight === 'none'
      ? '0'
      : token.weight.toUpperCase();

  const note = token.note
    ? tokenNoteText(token.note, ui)
    : token.suppressed
      ? ui.noteSuppressed
      : undefined;

  return (
    <span
      dir="ltr"
      title={note}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        padding: '0.2rem 0.45rem',
        borderRadius: '0.35rem',
        background: palette.bg,
        border: `1px ${token.suppressed ? 'dashed' : 'solid'} ${palette.border}`,
        fontFamily: 'var(--mono)',
        fontSize: '0.88rem',
        lineHeight: 1.35,
        opacity: token.suppressed ? 0.62 : 1,
        textDecoration: token.suppressed && token.note !== 'where-zero' ? 'line-through' : 'none',
        boxShadow: token.winningBranch ? `0 0 0 1px ${palette.border}` : 'none',
      }}
    >
      <span>{token.text}</span>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '1.15rem',
          height: '1.15rem',
          padding: '0 0.2rem',
          borderRadius: '0.25rem',
          background: palette.solid,
          color: '#ffffff',
          fontSize: '0.68rem',
          fontWeight: 700,
          lineHeight: 1,
          textDecoration: 'none',
        }}
      >
        {badgeWeight}
      </span>
    </span>
  );
}

function SpecificityBarChart({
  lang,
  ranked,
  ui,
}: {
  lang: AppProps['lang'];
  ranked: readonly EvaluatedEntry[];
  ui: Record<string, string>;
}) {
  const validItems = ranked.filter((item) => item.ok);
  if (validItems.length === 0) {
    return <p className="meta">{ui.chartEmptyMsg}</p>;
  }

  const maxA = Math.max(1, ...validItems.map((i) => i.specificity[0]));
  const maxB = Math.max(1, ...validItems.map((i) => i.specificity[1]));
  const maxC = Math.max(1, ...validItems.map((i) => i.specificity[2]));
  const maxTotal = Math.max(
    1,
    ...validItems.map((i) => i.specificity[0] + i.specificity[1] + i.specificity[2]),
  );

  // Use proportional stacked segments normalized cleanly so IDs read prominently yet B/C remain clearly visible
  const segmentScale = (item: EvaluatedEntry): { a: number; b: number; c: number } => {
    if (item.inline) {
      return { a: 0, b: 0, c: 0 };
    }
    const [a, b, c] = item.specificity;
    const sum = a + b + c;
    if (sum === 0) return { a: 0, b: 0, c: 0 };
    // Weighted visual bar proportional to total count when no IDs dominate, scaled gently with maxA/B/C
    const denom = Math.max(maxTotal, maxA + maxB + maxC * 0.5, 1);
    return {
      a: a / denom,
      b: b / denom,
      c: c / denom,
    };
  };

  const viewWidth = 640;
  const labelWidth = 225;
  const rightMargin = 95;
  const barAreaWidth = viewWidth - labelWidth - rightMargin;
  const rowHeight = 36;
  const topPad = 14;
  const bottomPad = 18;
  const viewHeight = topPad + validItems.length * rowHeight + bottomPad;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          width="100%"
          style={{ display: 'block', minWidth: '300px', maxWidth: `${viewWidth}px`, height: 'auto' }}
        >
          {validItems.map((item, idx) => {
            const y = topPad + idx * rowHeight;
            const barY = y + 6;
            const barH = 18;
            const seg = segmentScale(item);
            const rawTotal = item.specificity[0] + item.specificity[1] + item.specificity[2];
            const barW = item.inline
              ? barAreaWidth
              : Math.min(barAreaWidth, (seg.a + seg.b + seg.c) * barAreaWidth);
            const wA = item.inline ? 0 : seg.a * barAreaWidth;
            const wB = item.inline ? 0 : seg.b * barAreaWidth;
            const wC = item.inline ? 0 : seg.c * barAreaWidth;

            const flags: string[] = [];
            if (item.inline) flags.push(ui.rowInlineLabel);
            if (item.effectiveImportant) flags.push('!');
            const tupleText = `${formatSpecificity(item.specificity, item.inline)}${flags.length ? ` ${flags.join(' ')}` : ''}`;

            return (
              <g key={item.id}>
                <text
                  x={labelWidth - 10}
                  y={barY + 13}
                  textAnchor="end"
                  fill="currentColor"
                  fontSize="11.5"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {`#${fmtInt(lang, item.rank)} ${truncateLabel(item.raw, 24)}`}
                </text>

                <rect
                  x={labelWidth}
                  y={barY}
                  width={barAreaWidth}
                  height={barH}
                  rx="4"
                  fill="currentColor"
                  fillOpacity="0.08"
                />

                {item.inline ? (
                  <rect
                    x={labelWidth}
                    y={barY}
                    width={barAreaWidth}
                    height={barH}
                    rx="4"
                    fill="#7c3aed"
                    fillOpacity="0.88"
                  />
                ) : rawTotal > 0 ? (
                  <>
                    {wA > 0 && (
                      <rect
                        x={labelWidth}
                        y={barY}
                        width={Math.max(4, wA)}
                        height={barH}
                        rx="3"
                        fill={WEIGHT_PALETTES.a.solid}
                      />
                    )}
                    {wB > 0 && (
                      <rect
                        x={labelWidth + wA}
                        y={barY}
                        width={Math.max(4, wB)}
                        height={barH}
                        rx="3"
                        fill={WEIGHT_PALETTES.b.solid}
                      />
                    )}
                    {wC > 0 && (
                      <rect
                        x={labelWidth + wA + wB}
                        y={barY}
                        width={Math.max(4, wC)}
                        height={barH}
                        rx="3"
                        fill={WEIGHT_PALETTES.c.solid}
                      />
                    )}
                  </>
                ) : (
                  <rect
                    x={labelWidth}
                    y={barY}
                    width={6}
                    height={barH}
                    rx="3"
                    fill={WEIGHT_PALETTES.zero.solid}
                  />
                )}

                {item.effectiveImportant && !item.inline && (
                  <rect
                    x={labelWidth}
                    y={barY}
                    width={Math.max(6, barW)}
                    height={barH}
                    rx="4"
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="2"
                  />
                )}

                <text
                  x={labelWidth + barAreaWidth + 8}
                  y={barY + 13}
                  textAnchor="start"
                  fill="currentColor"
                  fontSize="11.5"
                  fontWeight={item.isWinner ? '700' : '500'}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {tupleText}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="meta" style={{ margin: 0 }}>
        {ui.chartAxisNote}
      </p>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = useMemo(() => makePresetEntries('bem-vs-utility', 1), []);
  const [singleInput, setSingleInput] = useState<string>(DEFAULT_SINGLE_SELECTOR);
  const [activePreset, setActivePreset] = useState<PresetId>('bem-vs-utility');
  const [entries, setEntries] = useState<SelectorEntry[]>(initialPreset.entries);
  const [counter, setCounter] = useState<number>(initialPreset.nextCounter);

  const singleResult = useMemo(() => parseSelector(singleInput), [singleInput]);
  const singleParsed = singleResult.ok ? singleResult.value : null;

  const ranked = useMemo(() => compareSelectors(entries), [entries]);

  const handleLoadPreset = (presetId: PresetId): void => {
    const next = makePresetEntries(presetId, counter);
    setActivePreset(presetId);
    setEntries(next.entries);
    setCounter(next.nextCounter);
  };

  const handleAddRow = (raw = '', important = false, inline = false): void => {
    if (entries.length >= MAX_SELECTORS) return;
    setEntries((prev) => [
      ...prev,
      { id: `sel-${counter}`, raw, important, inline },
    ]);
    setCounter((c) => c + 1);
  };

  const handleUpdateRow = (id: string, patch: Partial<SelectorEntry>): void => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleRemoveRow = (id: string): void => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleInspectRow = (raw: string): void => {
    setSingleInput(raw);
  };

  const reportText = useMemo(
    () =>
      buildComparisonReport(ranked, {
        title: ui.reportTitle,
        rank: ui.reportRank,
        selector: ui.reportSelector,
        specificity: ui.reportSpecificity,
        flags: ui.reportFlags,
        sourceOrder: ui.reportSourceOrder,
        importantFlag: ui.importantOverrideBadge,
        inlineFlag: ui.inlineOverrideBadge,
        tieNote: ui.reportTieNote,
        invalid: ui.reportInvalid,
      }),
    [ranked, ui],
  );

  return (
    <div className="stack">
      {/* Quick single-selector inspector */}
      <div className="panel stack">
        <div className="stack" style={{ gap: '0.25rem' }}>
          <h2>{ui.inspectorHeading}</h2>
          <p className="meta" style={{ margin: 0 }}>
            {ui.inspectorHint}
          </p>
        </div>

        <div className="stack" style={{ gap: '0.45rem' }}>
          <label htmlFor="css-spec-single-input">{ui.inspectorLabel}</label>
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              id="css-spec-single-input"
              type="text"
              dir="ltr"
              spellCheck={false}
              maxLength={MAX_SELECTOR_LENGTH + 20}
              placeholder={ui.inspectorPlaceholder}
              value={singleInput}
              onChange={(e) => setSingleInput(e.target.value)}
              aria-invalid={!singleResult.ok}
              style={{ flex: '1 1 16rem', minWidth: 0, fontFamily: 'var(--mono)' }}
            />
            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!singleParsed || entries.length >= MAX_SELECTORS}
                onClick={() => {
                  if (!singleParsed) return;
                  handleAddRow(singleParsed.normalized, singleParsed.important, false);
                }}
              >
                <IconPlus size={16} aria-hidden />
                {entries.length >= MAX_SELECTORS ? ui.arenaFullBtn : ui.addToArenaBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setSingleInput('')}
              >
                {ui.clearBtn}
              </button>
            </div>
          </div>
          {!singleResult.ok && (
            <span className="meta" role="alert">
              {errorText(singleResult.error, ui)}
            </span>
          )}
        </div>

        {singleParsed && (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.statSpecificityLabel}</span>
                <strong dir="ltr">{formatSpecificity(singleParsed.specificity, false)}</strong>
                {singleParsed.important && (
                  <span className="meta" dir="ltr" style={{ fontWeight: 700 }}>
                    {ui.importantOverrideBadge}
                  </span>
                )}
              </div>
              <div className="stat">
                <span>{ui.statIdLabel}</span>
                <strong dir="ltr" style={{ color: WEIGHT_PALETTES.a.solid }}>
                  {fmtInt(lang, singleParsed.specificity[0])}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statClassLabel}</span>
                <strong dir="ltr" style={{ color: WEIGHT_PALETTES.b.solid }}>
                  {fmtInt(lang, singleParsed.specificity[1])}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statTypeLabel}</span>
                <strong dir="ltr" style={{ color: WEIGHT_PALETTES.c.solid }}>
                  {fmtInt(lang, singleParsed.specificity[2])}
                </strong>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <div
                className="row"
                style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
              >
                <strong style={{ fontSize: '0.92rem' }}>{ui.tokensHeading}</strong>
                <div
                  className="row"
                  aria-label={ui.legendHeading}
                  style={{ gap: '0.5rem', flexWrap: 'wrap' }}
                >
                  {(
                    [
                      ['a', ui.legendId],
                      ['b', ui.legendClass],
                      ['c', ui.legendType],
                      ['zero', ui.legendZero],
                    ] as const
                  ).map(([key, label]) => (
                    <span
                      key={key}
                      className="meta"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '0.7rem',
                          height: '0.7rem',
                          borderRadius: '2px',
                          background: WEIGHT_PALETTES[key].solid,
                          display: 'inline-block',
                        }}
                      />
                      {label}
                    </span>
                  ))}
                  <span className="meta">{ui.legendSuppressed}</span>
                </div>
              </div>

              <div
                dir="ltr"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.85rem',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                }}
              >
                {singleParsed.tokens.map((tok, idx) => (
                  <TokenChip key={`${idx}-${tok.text}`} token={tok} ui={ui} />
                ))}
              </div>

              {singleParsed.branches.length > 1 && (
                <div className="stack" style={{ gap: '0.35rem' }}>
                  <strong style={{ fontSize: '0.88rem' }}>{ui.branchListHeading}</strong>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    {singleParsed.branches.map((branch, idx) => {
                      const isBest = idx === singleParsed.winningBranchIndex;
                      return (
                        <span
                          key={`${idx}-${branch.raw}`}
                          className="meta"
                          dir="ltr"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.55rem',
                            borderRadius: '0.35rem',
                            border: `1px ${isBest ? 'solid' : 'dashed'} var(--border)`,
                            fontFamily: 'var(--mono)',
                            fontWeight: isBest ? 700 : 400,
                          }}
                        >
                          <span>{branch.raw}</span>
                          <span>{formatSpecificity(branch.specificity, false)}</span>
                          {isBest && <span>({ui.winningBranchBadge})</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Multi-selector comparator arena */}
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2>
              {ui.arenaHeading}{' '}
              <span className="meta" dir="ltr">
                ({entries.length}/{MAX_SELECTORS})
              </span>
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.arenaHint}
            </p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={entries.length >= MAX_SELECTORS}
              onClick={() => handleAddRow('', false, false)}
            >
              <IconPlus size={16} aria-hidden />
              {entries.length >= MAX_SELECTORS ? ui.arenaFullBtn : ui.addRowBtn}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => handleLoadPreset(activePreset)}
            >
              <IconRotate size={16} aria-hidden />
              {ui.resetArenaBtn}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <strong style={{ fontSize: '0.9rem' }}>{ui.presetsHeading}</strong>
          <div className="chips">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handleLoadPreset(preset.id)}
              >
                <IconCode size={15} aria-hidden />
                {presetLabel(preset.id, ui)}
              </button>
            ))}
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="meta">{ui.emptyArenaMsg}</p>
        ) : (
          <div className="stack" style={{ gap: '0.6rem' }}>
            {entries.map((entry, idx) => {
              const evalItem = ranked.find((r) => r.id === entry.id);
              const isValid = evalItem ? evalItem.ok : false;
              const error = evalItem && !evalItem.ok && evalItem.error ? errorText(evalItem.error, ui) : null;
              return (
                <div
                  key={entry.id}
                  className="stack"
                  style={{
                    gap: '0.35rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg)',
                  }}
                >
                  <div
                    className="row"
                    style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <span
                      className="meta"
                      dir="ltr"
                      title={ui.rowOrderLabel}
                      style={{
                        fontFamily: 'var(--mono)',
                        fontWeight: 700,
                        minWidth: '2rem',
                      }}
                    >
                      #{fmtInt(lang, idx + 1)}
                    </span>

                    <input
                      type="text"
                      dir="ltr"
                      spellCheck={false}
                      aria-label={`${ui.colSelector} ${idx + 1}`}
                      maxLength={MAX_SELECTOR_LENGTH + 20}
                      placeholder={ui.rowSelectorPlaceholder}
                      value={entry.raw}
                      onChange={(e) => handleUpdateRow(entry.id, { raw: e.target.value })}
                      aria-invalid={!isValid}
                      style={{ flex: '1 1 14rem', minWidth: 0, fontFamily: 'var(--mono)' }}
                    />

                    <label
                      className="row"
                      style={{ gap: '0.3rem', alignItems: 'center', fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        checked={entry.inline}
                        onChange={(e) => handleUpdateRow(entry.id, { inline: e.target.checked })}
                      />
                      <span>{ui.rowInlineLabel}</span>
                    </label>

                    <label
                      className="row"
                      style={{ gap: '0.3rem', alignItems: 'center', fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        checked={entry.important || Boolean(evalItem?.inlineImportantFromText)}
                        disabled={Boolean(evalItem?.inlineImportantFromText)}
                        onChange={(e) => handleUpdateRow(entry.id, { important: e.target.checked })}
                      />
                      <span dir="ltr">{ui.rowImportantLabel}</span>
                    </label>

                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.rowInspectLabel}
                      title={ui.rowInspectLabel}
                      disabled={!isValid}
                      onClick={() => handleInspectRow(entry.raw)}
                    >
                      <IconEye size={15} aria-hidden />
                    </button>

                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.rowRemoveLabel}
                      title={ui.rowRemoveLabel}
                      onClick={() => handleRemoveRow(entry.id)}
                    >
                      <IconTrash size={15} aria-hidden />
                    </button>
                  </div>
                  {error && (
                    <span className="meta" role="alert">
                      {error}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Visual SVG Comparison Chart */}
      <div className="panel stack">
        <h2>{ui.chartHeading}</h2>
        <SpecificityBarChart lang={lang} ranked={ranked} ui={ui} />
      </div>

      {/* Ranked cascade table */}
      <div className="panel stack">
        <h2>{ui.rankingHeading}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colRank}</th>
                <th>{ui.colSelector}</th>
                <th>{ui.colSpecificity}</th>
                <th>{ui.colBreakdown}</th>
                <th>{ui.colFlags}</th>
                <th>{ui.colSource}</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((item) => {
                if (!item.ok) {
                  return (
                    <tr key={item.id}>
                      <td>—</td>
                      <td>
                        <code dir="ltr">{item.raw || '—'}</code>
                      </td>
                      <td colSpan={4}>
                        <span className="meta" role="alert">
                          {item.error ? errorText(item.error, ui) : ui.reportInvalid}
                        </span>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={item.id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontWeight: item.isWinner ? 700 : 500,
                        }}
                      >
                        {item.isWinner && <IconCheck size={15} aria-hidden />}
                        <span dir="ltr">#{fmtInt(lang, item.rank)}</span>
                        {item.isWinner && (
                          <span className="meta" style={{ fontWeight: 700 }}>
                            {ui.winnerBadge}
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {item.raw.trim()}
                      </code>
                    </td>
                    <td dir="ltr" style={{ fontFamily: 'var(--mono)', fontWeight: 700 }}>
                      {formatSpecificity(item.specificity, item.inline)}
                    </td>
                    <td dir="ltr" style={{ fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>
                      {item.inline ? (
                        <span>{ui.inlineOverrideBadge}</span>
                      ) : (
                        <>
                          <span style={{ color: WEIGHT_PALETTES.a.solid, fontWeight: 700 }}>
                            {fmtInt(lang, item.specificity[0])}
                          </span>
                          {' / '}
                          <span style={{ color: WEIGHT_PALETTES.b.solid, fontWeight: 700 }}>
                            {fmtInt(lang, item.specificity[1])}
                          </span>
                          {' / '}
                          <span style={{ color: WEIGHT_PALETTES.c.solid, fontWeight: 700 }}>
                            {fmtInt(lang, item.specificity[2])}
                          </span>
                        </>
                      )}
                    </td>
                    <td>
                      <div className="row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                        {item.inline && (
                          <span className="meta" style={{ fontWeight: 700 }}>
                            {ui.inlineOverrideBadge}
                          </span>
                        )}
                        {item.effectiveImportant && (
                          <span className="meta" dir="ltr" style={{ fontWeight: 700 }}>
                            {ui.importantOverrideBadge}
                          </span>
                        )}
                        {!item.inline && !item.effectiveImportant && (
                          <span className="meta">{ui.normalFlag}</span>
                        )}
                        {item.tiedBySourceOrder && (
                          <span className="meta">({ui.tieOrderBadge})</span>
                        )}
                      </div>
                    </td>
                    <td dir="ltr" style={{ fontFamily: 'var(--mono)' }}>
                      #{fmtInt(lang, item.order)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exportable plain-text report */}
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <h2>{ui.reportHeading}</h2>
          <Copy text={reportText} common={common} />
        </div>
        <pre className="output" dir="ltr" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
          {reportText}
        </pre>
      </div>
    </div>
  );
}
