import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeText,
  DEFAULT_SAMPLE_TEXT,
  splitDuration,
  type PlatformId,
  type TextStats,
} from './counter';

const PLATFORM_LABEL_KEYS: Record<PlatformId, string> = {
  metaTitle: 'platformMetaTitle',
  metaDescription: 'platformMetaDescription',
  sms: 'platformSms',
  x: 'platformX',
  linkedin: 'platformLinkedin',
};

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(DEFAULT_SAMPLE_TEXT);
  const [ignoreStopWords, setIgnoreStopWords] = useState<boolean>(true);

  const { stats, error } = useMemo<{ stats?: TextStats; error: boolean }>(() => {
    try {
      return {
        stats: analyzeText(source, { ignoreStopWords }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, ignoreStopWords]);

  const formatDuration = (totalSeconds: number): string => {
    if (totalSeconds <= 0) {
      return `0 ${ui.secShort}`;
    }
    const { minutes, seconds } = splitDuration(totalSeconds);
    if (minutes === 0) {
      return `${formatNumber(lang, seconds)} ${ui.secShort}`;
    }
    if (seconds === 0) {
      return `${formatNumber(lang, minutes)} ${ui.minShort}`;
    }
    return `${formatNumber(lang, minutes)} ${ui.minShort} ${formatNumber(lang, seconds)} ${ui.secShort}`;
  };

  const statsSummary = useMemo<string>(() => {
    if (!stats || !source) return '';
    return [
      `${ui.words}: ${formatNumber(lang, stats.words)}`,
      `${ui.charsWithSpaces}: ${formatNumber(lang, stats.charsWithSpaces)}`,
      `${ui.charsWithoutSpaces}: ${formatNumber(lang, stats.charsWithoutSpaces)}`,
      `${ui.bytesUtf8}: ${formatNumber(lang, stats.bytesUtf8)}`,
      `${ui.sentences}: ${formatNumber(lang, stats.sentences)}`,
      `${ui.paragraphs}: ${formatNumber(lang, stats.paragraphs)}`,
      `${ui.lines}: ${formatNumber(lang, stats.linesNonEmpty)} / ${formatNumber(lang, stats.linesTotal)}`,
      `${ui.uniqueWords}: ${formatNumber(lang, stats.uniqueWords)}`,
      `${ui.avgWordLength}: ${formatNumber(lang, stats.avgWordLength, { maximumFractionDigits: 1 })}`,
      `${ui.avgWordsPerSentence}: ${formatNumber(lang, stats.avgWordsPerSentence, { maximumFractionDigits: 1 })}`,
      `${ui.longestWord}: ${stats.longestWord || '—'}`,
      `${ui.readingTime}: ${formatDuration(stats.readingTimeSec)}`,
      `${ui.speakingTime}: ${formatDuration(stats.speakingTimeSec)}`,
    ].join('\n');
  }, [lang, source, stats, ui]);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <span className="meta">
              {stats ? `${formatNumber(lang, stats.words)} ${ui.wordsUnit}` : ''}
            </span>
          </div>
          <textarea
            aria-label={ui.inputHeading}
            rows={12}
            placeholder={ui.placeholder}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setSource(DEFAULT_SAMPLE_TEXT)}
            >
              {ui.loadSample}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!source}
              onClick={() => setSource('')}
            >
              {ui.clear}
            </button>
            <Copy common={common} text={statsSummary}>
              {ui.copyStats}
            </Copy>
          </div>
          {error && (
            <p role="alert">{ui.errorLimit}</p>
          )}
        </div>

        <div className="panel stack" aria-live="polite">
          <h2>{ui.overviewHeading}</h2>
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : stats ? (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.words}</span>
                  <strong>{formatNumber(lang, stats.words)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.characters}</span>
                  <strong>{formatNumber(lang, stats.charsWithSpaces)}</strong>
                </div>
              </div>
              <div className="pair">
                <div className="stat">
                  <span>{ui.sentences}</span>
                  <strong>{formatNumber(lang, stats.sentences)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.paragraphs}</span>
                  <strong>{formatNumber(lang, stats.paragraphs)}</strong>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <td>{ui.charsWithoutSpaces}</td>
                      <td>{formatNumber(lang, stats.charsWithoutSpaces)}</td>
                    </tr>
                    <tr>
                      <td>{ui.bytesUtf8}</td>
                      <td>{formatNumber(lang, stats.bytesUtf8)}</td>
                    </tr>
                    <tr>
                      <td>{ui.lines}</td>
                      <td>
                        {formatNumber(lang, stats.linesNonEmpty)} /{' '}
                        {formatNumber(lang, stats.linesTotal)}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.uniqueWords}</td>
                      <td>{formatNumber(lang, stats.uniqueWords)}</td>
                    </tr>
                    <tr>
                      <td>{ui.avgWordLength}</td>
                      <td>
                        {formatNumber(lang, stats.avgWordLength, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.avgWordsPerSentence}</td>
                      <td>
                        {formatNumber(lang, stats.avgWordsPerSentence, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.longestWord}</td>
                      <td>
                        {stats.longestWord ? (
                          <code className="output" dir="ltr">
                            {stats.longestWord}
                          </code>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.readingTime}</td>
                      <td>{formatDuration(stats.readingTimeSec)}</td>
                    </tr>
                    <tr>
                      <td>{ui.speakingTime}</td>
                      <td>{formatDuration(stats.speakingTimeSec)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {stats && !error && (
        <div className="split">
          <div className="panel stack">
            <h2>{ui.limitsHeading}</h2>
            <div className="stack">
              {stats.platforms.map((item) => {
                const labelKey = PLATFORM_LABEL_KEYS[item.id];
                const label = ui[labelKey] ?? item.id;
                const clampedPct = Math.min(100, Math.round(item.ratio * 100));
                const barColor = item.over
                  ? 'var(--danger, #dc2626)'
                  : item.ratio >= 0.9
                    ? 'var(--warning, #d97706)'
                    : 'var(--accent, #2563eb)';
                const usageText = `${formatNumber(lang, item.used)} / ${formatNumber(lang, item.limit)} (${formatPercent(lang, item.ratio)})`;
                const statusText = item.over
                  ? `${formatNumber(lang, Math.abs(item.remaining))} ${ui.charsOver}`
                  : `${formatNumber(lang, item.remaining)} ${ui.charsLeft}`;

                return (
                  <div key={item.id} className="stack" style={{ gap: '0.3rem' }}>
                    <div className="row">
                      <span>{label}</span>
                      <span className="meta">{usageText}</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={label}
                      aria-valuemin={0}
                      aria-valuemax={item.limit}
                      aria-valuenow={Math.min(item.used, item.limit)}
                      aria-valuetext={`${usageText}, ${statusText}`}
                      style={{
                        width: '100%',
                        height: '0.5rem',
                        borderRadius: '999px',
                        backgroundColor: 'var(--border, rgba(128, 128, 128, 0.25))',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${clampedPct}%`,
                          height: '100%',
                          backgroundColor: barColor,
                          transition: 'width 120ms ease',
                        }}
                      />
                    </div>
                    <span
                      className="meta"
                      style={item.over ? { color: 'var(--danger, #dc2626)' } : undefined}
                    >
                      {statusText}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>{ui.keywordsHeading}</h2>
              <label className="check">
                <input
                  type="checkbox"
                  checked={ignoreStopWords}
                  onChange={(e) => setIgnoreStopWords(e.target.checked)}
                />
                {ui.ignoreStopWords}
              </label>
            </div>
            {stats.keywords.length === 0 ? (
              <p className="meta">{ui.noKeywords}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{ui.colWord}</th>
                      <th>{ui.colCount}</th>
                      <th>{ui.colDensity}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.keywords.map((entry, idx) => (
                      <tr key={entry.word}>
                        <td>{formatNumber(lang, idx + 1)}</td>
                        <td>
                          <code className="output" dir="ltr">
                            {entry.word}
                          </code>
                        </td>
                        <td>{formatNumber(lang, entry.count)}</td>
                        <td>
                          {formatNumber(lang, entry.share, {
                            style: 'percent',
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
