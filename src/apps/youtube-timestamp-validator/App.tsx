import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_DURATION,
  MAX_SHIFT_SECONDS,
  MIN_CHAPTER_DURATION,
  MIN_SHIFT_SECONDS,
  SAMPLE_WITH_ISSUES,
  buildChaptersCsv,
  deduplicateChapters,
  formatDuration,
  formatTimestamp,
  generateCleanOutput,
  normalizeChapters,
  prependIntroChapter,
  shiftChapters,
  sortChapters,
  validateDescription,
  type ChapterDiagnostic,
  type ChapterInputError,
  type OutputFormat,
} from './chapters';

const SEGMENT_COLORS = [
  '#2563eb',
  '#0d9488',
  '#7c3aed',
  '#d97706',
  '#0284c7',
  '#059669',
  '#4f46e5',
  '#db2777',
];

function formatInputError(error: ChapterInputError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'inputTooLarge':
      return ui.errorInputTooLarge;
    case 'tooManyChapters':
      return ui.errorTooManyChapters;
    case 'invalidDurationFormat':
      return ui.errorInvalidDuration;
    case 'durationOutOfRange':
      return ui.errorDurationOutOfRange;
    default:
      return ui.errorInvalidDuration;
  }
}

function formatDiagnosticMessage(
  diag: ChapterDiagnostic,
  ui: Record<string, string>,
): string {
  switch (diag.code) {
    case 'noTimestampsFound':
      return ui.diagNoTimestamps;
    case 'firstNotZero':
      return diag.timestamp
        ? `${ui.diagFirstNotZero} (${diag.timestamp})`
        : ui.diagFirstNotZero;
    case 'tooFewChapters':
      return diag.count !== undefined
        ? `${ui.diagTooFewChapters} (${diag.count})`
        : ui.diagTooFewChapters;
    case 'outOfOrder':
      return diag.timestamp
        ? `${ui.diagOutOfOrder} (${diag.timestamp})`
        : ui.diagOutOfOrder;
    case 'duplicateTimestamp':
      return diag.timestamp
        ? `${ui.diagDuplicateTimestamp} (${diag.timestamp})`
        : ui.diagDuplicateTimestamp;
    case 'chapterTooShort':
      return diag.durationSeconds !== undefined
        ? `${ui.diagChapterTooShort} (${diag.durationSeconds} ${ui.unitSec})`
        : ui.diagChapterTooShort;
    case 'lastChapterTooShort':
      return diag.durationSeconds !== undefined
        ? `${ui.diagLastChapterTooShort} (${diag.durationSeconds} ${ui.unitSec})`
        : ui.diagLastChapterTooShort;
    case 'exceedsDuration':
      return diag.timestamp
        ? `${ui.diagExceedsDuration} (${diag.timestamp})`
        : ui.diagExceedsDuration;
    case 'invalidTimestampValue':
      return diag.timestamp
        ? `${ui.diagInvalidTimestamp} (${diag.timestamp})`
        : ui.diagInvalidTimestamp;
    case 'missingTitle':
      return ui.diagMissingTitle;
    case 'titleTooLong':
      return diag.titleLength !== undefined
        ? `${ui.diagTitleTooLong} (${diag.titleLength} ${ui.unitChars})`
        : ui.diagTitleTooLong;
    case 'mixedHourFormat':
      return ui.diagMixedHourFormat;
    default:
      return ui.diagInvalidTimestamp;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawText, setRawText] = useState<string>(DEFAULT_DESCRIPTION);
  const [rawDuration, setRawDuration] = useState<string>(DEFAULT_DURATION);
  const [format, setFormat] = useState<OutputFormat>('plain');
  const [includeProse, setIncludeProse] = useState<boolean>(true);
  const [shiftInput, setShiftInput] = useState<string>('15');
  const [preserveZero, setPreserveZero] = useState<boolean>(true);
  const [shiftError, setShiftError] = useState<boolean>(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const validation = useMemo(
    () => validateDescription(rawText, rawDuration),
    [rawText, rawDuration],
  );

  const cleanOutput = useMemo(
    () => generateCleanOutput(rawText, format, includeProse),
    [rawText, format, includeProse],
  );

  const csvOutput = useMemo(() => {
    if (!validation.ok) return '';
    return buildChaptersCsv(
      validation.value,
      {
        index: ui.csvHeaderIndex,
        timestamp: ui.csvHeaderTimestamp,
        seconds: ui.csvHeaderSeconds,
        title: ui.csvHeaderTitle,
        duration: ui.csvHeaderDuration,
        status: ui.csvHeaderStatus,
        statusValid: ui.statusValid,
        statusWarning: ui.statusWarning,
        statusError: ui.statusError,
      },
      format,
    );
  }, [validation, ui, format]);

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });

  const handleSort = () => {
    setShiftError(false);
    setRawText((prev) => sortChapters(prev, format));
  };

  const handleDedupe = () => {
    setShiftError(false);
    setRawText((prev) => deduplicateChapters(prev, format));
  };

  const handlePrependZero = () => {
    setShiftError(false);
    setRawText((prev) => prependIntroChapter(prev, ui.defaultIntroTitle, format));
  };

  const handleNormalize = () => {
    setShiftError(false);
    setRawText((prev) => normalizeChapters(prev, format));
  };

  const handleShift = () => {
    const trimmed = shiftInput.trim();
    const parsed = Number(trimmed);
    if (
      trimmed === '' ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < MIN_SHIFT_SECONDS ||
      parsed > MAX_SHIFT_SECONDS
    ) {
      setShiftError(true);
      return;
    }
    setShiftError(false);
    setRawText((prev) => shiftChapters(prev, parsed, preserveZero, format));
  };

  const handleLoadValid = () => {
    setShiftError(false);
    setSelectedIdx(null);
    setRawText(DEFAULT_DESCRIPTION);
    setRawDuration(DEFAULT_DURATION);
  };

  const handleLoadIssues = () => {
    setShiftError(false);
    setSelectedIdx(null);
    setRawText(SAMPLE_WITH_ISSUES);
    setRawDuration('2:05');
  };

  const handleClear = () => {
    setShiftError(false);
    setSelectedIdx(null);
    setRawText('');
    setRawDuration('');
  };

  const timelineSegments = useMemo(() => {
    if (!validation.ok) return { items: [], total: 0 };
    const items = validation.value.chapters
      .map((ch, idx) => ({
        idx,
        seconds: ch.seconds,
        duration: ch.durationSeconds,
        title: ch.title,
        isShort: ch.durationSeconds !== null && ch.durationSeconds < MIN_CHAPTER_DURATION,
      }))
      .filter((item): item is { idx: number; seconds: number; duration: number; title: string; isShort: boolean } =>
        item.duration !== null && item.duration > 0,
      );
    const total = items.reduce((sum, item) => sum + item.duration, 0);
    return { items, total };
  }, [validation]);

  const activeSegment =
    selectedIdx !== null && validation.ok
      ? validation.value.chapters[selectedIdx] ?? null
      : null;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <label>
          {ui.descriptionLabel}
          <textarea
            dir="ltr"
            rows={10}
            spellCheck={false}
            placeholder={ui.descriptionPlaceholder}
            value={rawText}
            onChange={(e) => {
              setSelectedIdx(null);
              setRawText(e.target.value);
            }}
          />
        </label>
        <p className="meta">{ui.descriptionHint}</p>

        <div className="pair">
          <label>
            {ui.durationLabel}
            <input
              type="text"
              dir="ltr"
              spellCheck={false}
              autoComplete="off"
              placeholder={ui.durationPlaceholder}
              value={rawDuration}
              onChange={(e) => setRawDuration(e.target.value)}
            />
          </label>
          <label>
            {ui.formatLabel}
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as OutputFormat)}
            >
              <option value="plain">{ui.formatPlain}</option>
              <option value="dash">{ui.formatDash}</option>
              <option value="pipe">{ui.formatPipe}</option>
              <option value="bracket">{ui.formatBracket}</option>
            </select>
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={handleLoadValid}>
            {ui.loadValidSample}
          </button>
          <button type="button" className="btn" onClick={handleLoadIssues}>
            {ui.loadIssuesSample}
          </button>
          <button type="button" className="btn" onClick={handleClear}>
            {ui.clearInput}
          </button>
        </div>

        <div className="panel stack">
          <h3>{ui.autoFixHeading}</h3>
          <div className="actions">
            <button type="button" className="btn" onClick={handleSort}>
              {ui.fixSort}
            </button>
            <button type="button" className="btn" onClick={handleDedupe}>
              {ui.fixDedupe}
            </button>
            <button type="button" className="btn" onClick={handlePrependZero}>
              {ui.fixPrependZero}
            </button>
            <button type="button" className="btn" onClick={handleNormalize}>
              {ui.fixNormalize}
            </button>
          </div>

          <div className="stack">
            <label>
              {ui.shiftLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_SHIFT_SECONDS}
                max={MAX_SHIFT_SECONDS}
                step={1}
                placeholder={ui.shiftPlaceholder}
                value={shiftInput}
                onChange={(e) => {
                  setShiftError(false);
                  setShiftInput(e.target.value);
                }}
              />
            </label>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={preserveZero}
                  onChange={(e) => setPreserveZero(e.target.checked)}
                />
                <span>{ui.preserveZeroLabel}</span>
              </label>
              <button type="button" className="btn" onClick={handleShift}>
                {ui.fixShift}
              </button>
            </div>
            {shiftError && <p role="alert">{ui.shiftInvalidError}</p>}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!validation.ok ? (
          <p role="alert">{formatInputError(validation.error, ui)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.statChapters}</span>
                <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(validation.value.chapters.length)}
                </span>
              </div>
              <div className="stack">
                <span>{ui.statStatus}</span>
                <span
                  className="stat"
                  style={{
                    color: validation.value.isValid ? '#059669' : '#dc2626',
                  }}
                >
                  {validation.value.isValid ? ui.statusValid : ui.statusIssues}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stack">
                <span>{ui.statShortest}</span>
                <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {validation.value.shortestChapter !== null
                    ? formatDuration(validation.value.shortestChapter.durationSeconds)
                    : ui.statusUnknown}
                </span>
              </div>
              <div className="stack">
                <span>{ui.statSpan}</span>
                <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {validation.value.totalSpanSeconds > 0
                    ? formatDuration(validation.value.totalSpanSeconds)
                    : ui.statusUnknown}
                </span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.summaryErrorsLabel}</span>
                <strong dir="ltr">{fmtInt(validation.value.errorCount)}</strong>
              </div>
              <div className="row">
                <span>{ui.summaryWarningsLabel}</span>
                <strong dir="ltr">{fmtInt(validation.value.warningCount)}</strong>
              </div>
            </div>

            {validation.value.errorCount === 0 && validation.value.warningCount === 0 && (
              <p className="meta" style={{ color: '#059669' }}>
                {ui.allClearNote}
              </p>
            )}
            {validation.value.errorCount === 0 && validation.value.warningCount > 0 && (
              <p className="meta">{ui.validWithWarningsNote}</p>
            )}

            {timelineSegments.items.length > 0 && timelineSegments.total > 0 && (
              <div className="stack">
                <h3>{ui.timelineHeading}</h3>
                <div
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: '28px',
                    gap: '2px',
                    borderRadius: '6px',
                    overflow: 'hidden',
                  }}
                >
                  {timelineSegments.items.map((seg) => {
                    const pct = (seg.duration / timelineSegments.total) * 100;
                    const color = seg.isShort
                      ? '#dc2626'
                      : SEGMENT_COLORS[seg.idx % SEGMENT_COLORS.length];
                    const label = `${formatTimestamp(seg.seconds, validation.value.requiresHours)} ${seg.title || ui.untitledLabel} (${formatDuration(seg.duration)})`;
                    return (
                      <button
                        key={`seg-${seg.idx}`}
                        type="button"
                        title={label}
                        aria-label={label}
                        onClick={() => setSelectedIdx(seg.idx)}
                        onMouseEnter={() => setSelectedIdx(seg.idx)}
                        onFocus={() => setSelectedIdx(seg.idx)}
                        style={{
                          flexGrow: seg.duration,
                          flexBasis: 0,
                          minWidth: seg.isShort ? '6px' : '4px',
                          width: `${pct}%`,
                          height: '100%',
                          padding: 0,
                          border:
                            selectedIdx === seg.idx
                              ? '2px solid currentColor'
                              : '0',
                          backgroundColor: color,
                          cursor: 'pointer',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="row meta" dir="ltr">
                  <span>{formatTimestamp(0, validation.value.requiresHours)}</span>
                  <span>
                    {formatTimestamp(
                      timelineSegments.total,
                      validation.value.requiresHours,
                    )}
                  </span>
                </div>
                {activeSegment ? (
                  <p className="meta">
                    {`${ui.timelineSelectedPrefix}: `}
                    <strong dir="ltr">
                      {formatTimestamp(
                        activeSegment.seconds,
                        validation.value.requiresHours,
                      )}
                    </strong>
                    {` — ${activeSegment.title || ui.untitledLabel}`}
                    {activeSegment.durationSeconds !== null
                      ? ` (${formatDuration(activeSegment.durationSeconds)})`
                      : ''}
                  </p>
                ) : (
                  <p className="meta">{ui.timelineHint}</p>
                )}
              </div>
            )}

            {validation.value.diagnostics.length > 0 && (
              <div className="stack">
                <h3>{ui.diagnosticsHeading}</h3>
                <ul
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'grid',
                    gap: '0.5rem',
                  }}
                >
                  {validation.value.diagnostics.map((diag, idx) => {
                    const isError = diag.severity === 'error';
                    const prefix =
                      diag.line !== null
                        ? `${ui.lineLabel} ${diag.line}`
                        : ui.globalLabel;
                    return (
                      <li
                        key={`${diag.code}-${diag.line ?? 'g'}-${idx}`}
                        role={isError ? 'alert' : undefined}
                        style={{
                          padding: '0.5rem 0.75rem',
                          borderRadius: '6px',
                          borderInlineStart: `3px solid ${isError ? '#dc2626' : '#d97706'}`,
                          background: isError
                            ? 'rgba(220, 38, 38, 0.08)'
                            : 'rgba(217, 119, 6, 0.08)',
                        }}
                      >
                        <strong>
                          {`${isError ? ui.severityError : ui.severityWarning} · ${prefix}: `}
                        </strong>
                        <span>{formatDiagnosticMessage(diag, ui)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {validation.value.chapters.length > 0 && (
              <div className="stack">
                <h3>{ui.tableHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colLine}</th>
                        <th>{ui.colTimestamp}</th>
                        <th>{ui.colTitle}</th>
                        <th>{ui.colDuration}</th>
                        <th>{ui.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {validation.value.chapters.map((ch, idx) => {
                        const statusLabel = ch.hasError
                          ? ui.statusError
                          : ch.hasWarning
                            ? ui.statusWarning
                            : ui.statusValid;
                        const statusColor = ch.hasError
                          ? '#dc2626'
                          : ch.hasWarning
                            ? '#d97706'
                            : '#059669';
                        return (
                          <tr key={`${ch.lineNumber}-${idx}`}>
                            <td dir="ltr">{idx + 1}</td>
                            <td dir="ltr">{ch.lineNumber}</td>
                            <td dir="ltr">
                              {formatTimestamp(
                                ch.seconds,
                                validation.value.requiresHours,
                                format === 'dash' || format === 'bracket',
                              )}
                            </td>
                            <td
                              style={{
                                maxWidth: '18rem',
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {ch.title || ui.untitledLabel}
                            </td>
                            <td dir="ltr">
                              {ch.durationSeconds !== null
                                ? formatDuration(ch.durationSeconds)
                                : ui.statusUnknown}
                            </td>
                            <td style={{ color: statusColor, fontWeight: 600 }}>
                              {statusLabel}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="stack">
              <h3>{ui.outputHeading}</h3>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={includeProse}
                  onChange={(e) => setIncludeProse(e.target.checked)}
                />
                <span>{ui.includeProseLabel}</span>
              </label>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowX: 'auto',
                  maxHeight: '18rem',
                  fontSize: '0.9rem',
                  textAlign: 'left',
                }}
              >
                {cleanOutput}
              </pre>
              <div className="actions">
                <Copy common={common} text={cleanOutput}>
                  {ui.copyOutput}
                </Copy>
                <Download
                  common={common}
                  text={cleanOutput}
                  name="youtube-chapters.txt"
                  type="text/plain"
                />
                <Download
                  common={common}
                  text={csvOutput}
                  name="youtube-chapters.csv"
                  type="text/csv"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
