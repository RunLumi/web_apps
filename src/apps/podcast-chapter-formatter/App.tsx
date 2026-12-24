import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_INPUT_CHARS,
  MAX_INPUT_LINES,
  MAX_OFFSET_SECONDS,
  SAMPLE_CHAPTERS,
  formatDuration,
  parseDurationInput,
  prependZeroChapter,
  processChapters,
  shiftChapterLines,
  type ChapterResult,
  type ExportFormat,
  type ValidationWarning,
} from './chapters';

const FORMAT_META: Record<ExportFormat, { ext: string; mime: string }> = {
  youtube: { ext: 'txt', mime: 'text/plain' },
  json: { ext: 'json', mime: 'application/json' },
  podlove: { ext: 'xml', mime: 'application/xml' },
  markdown: { ext: 'md', mime: 'text/markdown' },
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(SAMPLE_CHAPTERS);
  const [durationInput, setDurationInput] = useState('');
  const [offsetInput, setOffsetInput] = useState('0');
  const [autoSort, setAutoSort] = useState(true);
  const [dedupeTimestamps, setDedupeTimestamps] = useState(false);
  const [forceHours, setForceHours] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('youtube');

  const parsedOffset = useMemo<number | 'invalid'>(() => {
    const trimmed = offsetInput.trim();
    if (!trimmed) return 0;
    const value = Number(trimmed);
    if (!Number.isFinite(value) || Math.abs(value) > MAX_OFFSET_SECONDS) return 'invalid';
    return value;
  }, [offsetInput]);

  const parsedDuration = useMemo(() => parseDurationInput(durationInput), [durationInput]);

  const lineCount = useMemo(() => (source ? source.split(/\r?\n/).length : 0), [source]);
  const limitExceeded = source.length > MAX_INPUT_CHARS || lineCount > MAX_INPUT_LINES;

  const errorMessage = useMemo(() => {
    if (limitExceeded) return ui.errorInputLimit;
    if (parsedOffset === 'invalid') return ui.errorOffsetInvalid;
    if (parsedDuration === 'invalid') return ui.errorDurationInvalid;
    return '';
  }, [limitExceeded, parsedOffset, parsedDuration, ui]);

  const result = useMemo<ChapterResult | null>(() => {
    if (!source.trim() || errorMessage || parsedOffset === 'invalid' || parsedDuration === 'invalid') {
      return null;
    }
    try {
      return processChapters(source, {
        offsetSeconds: parsedOffset,
        autoSort,
        dedupeTimestamps,
        forceHours,
        episodeDuration: parsedDuration,
      });
    } catch {
      return null;
    }
  }, [source, errorMessage, parsedOffset, parsedDuration, autoSort, dedupeTimestamps, forceHours]);

  const outputText = result ? result.outputs[format] : '';
  const fileMeta = FORMAT_META[format];
  const hasMissingStart = Boolean(result?.warnings.some((w) => w.code === 'missing-start'));

  const formatWarning = (warning: ValidationWarning): string => {
    switch (warning.code) {
      case 'missing-start':
        return interpolate(ui.warnMissingStart, { ts: warning.timestamp ?? '' });
      case 'too-few-chapters':
        return interpolate(ui.warnTooFew, { count: formatNumber(lang, warning.count ?? 0) });
      case 'short-chapter':
        return interpolate(ui.warnShortChapter, {
          title: warning.title ?? '',
          ts: warning.timestamp ?? '',
          duration: formatNumber(lang, Math.floor(warning.duration ?? 0)),
        });
      case 'duplicate-timestamp':
        return interpolate(ui.warnDuplicateTimestamp, {
          line: formatNumber(lang, warning.lineNumber ?? 0),
          title: warning.title ?? '',
          ts: warning.timestamp ?? '',
        });
      case 'out-of-order':
        return interpolate(ui.warnOutOfOrder, {
          line: formatNumber(lang, warning.lineNumber ?? 0),
          title: warning.title ?? '',
          ts: warning.timestamp ?? '',
        });
      case 'clamped-negative':
        return interpolate(ui.warnClampedNegative, {
          line: formatNumber(lang, warning.lineNumber ?? 0),
          title: warning.title ?? '',
        });
      case 'after-duration':
        return interpolate(ui.warnAfterDuration, {
          line: formatNumber(lang, warning.lineNumber ?? 0),
          title: warning.title ?? '',
          ts: warning.timestamp ?? '',
        });
    }
  };

  const formatOptions: Array<{ id: ExportFormat; label: string }> = [
    { id: 'youtube', label: ui.formatYoutube },
    { id: 'json', label: ui.formatJson },
    { id: 'podlove', label: ui.formatPodlove },
    { id: 'markdown', label: ui.formatMarkdown },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : SAMPLE_CHAPTERS)}
          >
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>

        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={10}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />

        <div className="pair">
          <label>
            {ui.offsetLabel}
            <input
              type="number"
              step="1"
              min={-MAX_OFFSET_SECONDS}
              max={MAX_OFFSET_SECONDS}
              value={offsetInput}
              onChange={(e) => setOffsetInput(e.target.value)}
            />
          </label>
          <label>
            {ui.episodeDurationLabel}
            <input
              type="text"
              dir="ltr"
              placeholder={ui.episodeDurationPlaceholder}
              value={durationInput}
              onChange={(e) => setDurationInput(e.target.value)}
            />
          </label>
        </div>
        <p className="meta">{ui.offsetHint}</p>

        <label className="check">
          <input
            type="checkbox"
            checked={autoSort}
            onChange={(e) => setAutoSort(e.target.checked)}
          />
          {ui.autoSort}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={dedupeTimestamps}
            onChange={(e) => setDedupeTimestamps(e.target.checked)}
          />
          {ui.dedupeTimestamps}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={forceHours}
            onChange={(e) => setForceHours(e.target.checked)}
          />
          {ui.forceHours}
        </label>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div className="actions" role="tablist" aria-label={ui.formatLabel}>
          {formatOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={format === option.id}
              className={format === option.id ? 'btn primary' : 'btn'}
              onClick={() => setFormat(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div aria-live="polite">
          {errorMessage ? (
            <p role="alert">{errorMessage}</p>
          ) : result ? (
            <p className="meta">
              {ui.chaptersCount}: {formatNumber(lang, result.chapters.length)}
              {result.episodeDurationSeconds !== null
                ? ` · ${ui.episodeLengthLabel}: ${formatDuration(result.episodeDurationSeconds)}`
                : ''}
              {result.dedupedCount > 0
                ? ` · ${ui.dedupedLabel}: ${formatNumber(lang, result.dedupedCount)}`
                : ''}
              {result.clampedCount > 0
                ? ` · ${ui.clampedLabel}: ${formatNumber(lang, result.clampedCount)}`
                : ''}
            </p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>

        {result && (
          <div className="stack">
            <pre className="output" dir="ltr">
              {outputText}
            </pre>
            <div className="actions">
              <Copy common={common} text={outputText} />
              <Download
                common={common}
                text={outputText}
                name={`podcast-chapters.${fileMeta.ext}`}
                type={fileMeta.mime}
              />
            </div>
          </div>
        )}

        {result && (
          <div className="stack">
            <div className="row">
              <h3>{ui.warningsHeading}</h3>
              {hasMissingStart && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (typeof parsedOffset === 'number' && parsedOffset !== 0 && result) {
                      const shifted = shiftChapterLines(source, parsedOffset, result.useHours);
                      setSource(prependZeroChapter(shifted, ui.defaultIntroTitle));
                      setOffsetInput('0');
                    } else {
                      setSource(prependZeroChapter(source, ui.defaultIntroTitle));
                    }
                  }}
                >
                  {ui.addZeroChapter}
                </button>
              )}
            </div>
            {result.warnings.length === 0 ? (
              <p className="meta">{ui.warningsAllGood}</p>
            ) : (
              <ul role="alert">
                {result.warnings.map((warning, idx) => (
                  <li key={idx}>{formatWarning(warning)}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {result && result.parseIssues.length > 0 && (
          <div className="stack">
            <h3>{ui.parseIssuesHeading}</h3>
            <ul>
              {result.parseIssues.map((issue, idx) => (
                <li key={idx}>
                  {interpolate(
                    issue.reason === 'missing-title'
                      ? ui.issueMissingTitle
                      : ui.issueUnparseable,
                    {
                      line: formatNumber(lang, issue.lineNumber),
                      raw: issue.raw,
                    },
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {result && result.chapters.length > 0 && (
          <div className="stack">
            <h3>{ui.tableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    <th>{ui.colTimestamp}</th>
                    <th>{ui.colDuration}</th>
                    <th>{ui.colTitle}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.chapters.map((chapter, index) => (
                    <tr key={`${chapter.lineNumber}-${index}`}>
                      <td>{formatNumber(lang, index + 1)}</td>
                      <td dir="ltr">{chapter.timestamp}</td>
                      <td dir="ltr">
                        {chapter.duration !== null
                          ? formatDuration(chapter.duration)
                          : ui.durationUnknown}
                      </td>
                      <td>{chapter.title}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
