import { useMemo, useState, type ChangeEvent } from 'react';
import { IconArrowsExchange, IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_MERGE_OPTIONS,
  DEFAULT_SECONDARY_COLOR,
  MAX_INPUT_BYTES,
  MAX_OFFSET_MS,
  MAX_OVERLAP_THRESHOLD_MS,
  MergeError,
  SAMPLE_PRIMARY_SRT,
  SAMPLE_SECONDARY_SRT,
  decodeSubtitleBytes,
  formatTimestamp,
  mergeSubtitles,
  type ExportFormat,
  type LineSeparator,
  type MergeResult,
  type MergeStrategy,
  type ParseWarning,
  type TrackOrder,
} from './merge';

const PREVIEW_ROW_LIMIT = 100;

function warningMessage(warning: ParseWarning, ui: Record<string, string>): string {
  switch (warning.code) {
    case 'missing_timing':
      return ui.warningMissingTiming;
    case 'malformed_timestamp':
      return ui.warningMalformedTimestamp;
    case 'invalid_range':
      return ui.warningInvalidRange;
    case 'empty_cue':
      return ui.warningEmptyCue;
  }
}

function resolveErrorMessage(err: unknown, ui: Record<string, string>): string {
  if (err instanceof MergeError) {
    if (err.code === 'input_too_large') {
      return err.side === 'secondary'
        ? ui.errorInputTooLargeSecondary
        : ui.errorInputTooLargePrimary;
    }
    if (err.code === 'invalid_color') return ui.errorInvalidColor;
    if (err.code === 'invalid_offset') return ui.errorInvalidOffset;
    if (err.code === 'invalid_overlap') return ui.errorInvalidOverlap;
  }
  return ui.errorGeneric;
}

export default function App({ lang, ui, common }: AppProps) {
  const [primaryText, setPrimaryText] = useState(SAMPLE_PRIMARY_SRT);
  const [secondaryText, setSecondaryText] = useState(SAMPLE_SECONDARY_SRT);
  const [fileError, setFileError] = useState<string | null>(null);

  const [strategy, setStrategy] = useState<MergeStrategy>(DEFAULT_MERGE_OPTIONS.strategy);
  const [minOverlapInput, setMinOverlapInput] = useState(String(DEFAULT_MERGE_OPTIONS.minOverlapMs));
  const [keepUnmatched, setKeepUnmatched] = useState(DEFAULT_MERGE_OPTIONS.keepUnmatched);
  const [offsetInput, setOffsetInput] = useState(String(DEFAULT_MERGE_OPTIONS.secondaryOffsetMs));
  const [trackOrder, setTrackOrder] = useState<TrackOrder>(DEFAULT_MERGE_OPTIONS.trackOrder);
  const [separator, setSeparator] = useState<LineSeparator>(DEFAULT_MERGE_OPTIONS.separator);
  const [secondaryItalic, setSecondaryItalic] = useState(DEFAULT_MERGE_OPTIONS.secondaryItalic);
  const [secondaryColorEnabled, setSecondaryColorEnabled] = useState(
    DEFAULT_MERGE_OPTIONS.secondaryColorEnabled,
  );
  const [secondaryColor, setSecondaryColor] = useState(DEFAULT_SECONDARY_COLOR);
  const [format, setFormat] = useState<ExportFormat>(DEFAULT_MERGE_OPTIONS.format);

  const hasAnyInput = primaryText.trim().length > 0 || secondaryText.trim().length > 0;

  const { result, error } = useMemo<{ result?: MergeResult; error: string | null }>(() => {
    if (!hasAnyInput) return { error: null };

    const parsedOverlap = Number(minOverlapInput.trim() === '' ? 0 : minOverlapInput);
    const parsedOffset = Number(offsetInput.trim() === '' ? 0 : offsetInput);

    try {
      return {
        result: mergeSubtitles(primaryText, secondaryText, {
          strategy,
          minOverlapMs: parsedOverlap,
          keepUnmatched,
          secondaryOffsetMs: parsedOffset,
          trackOrder,
          separator,
          secondaryItalic,
          secondaryColorEnabled,
          secondaryColor,
          format,
        }),
        error: null,
      };
    } catch (err) {
      return { error: resolveErrorMessage(err, ui) };
    }
  }, [
    hasAnyInput,
    primaryText,
    secondaryText,
    strategy,
    minOverlapInput,
    keepUnmatched,
    offsetInput,
    trackOrder,
    separator,
    secondaryItalic,
    secondaryColorEnabled,
    secondaryColor,
    format,
    ui,
  ]);

  async function handleFileLoad(
    event: ChangeEvent<HTMLInputElement>,
    side: 'primary' | 'secondary',
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_BYTES) {
      setFileError(
        side === 'primary' ? ui.errorInputTooLargePrimary : ui.errorInputTooLargeSecondary,
      );
      return;
    }

    try {
      const content = decodeSubtitleBytes(await file.arrayBuffer());
      setFileError(null);
      if (side === 'primary') {
        setPrimaryText(content);
      } else {
        setSecondaryText(content);
      }
    } catch {
      setFileError(ui.errorFileRead);
    }
  }

  function handleSwap() {
    const nextPrimary = secondaryText;
    const nextSecondary = primaryText;
    setPrimaryText(nextPrimary);
    setSecondaryText(nextSecondary);
    setFileError(null);
  }

  function handleLoadSample() {
    setPrimaryText(SAMPLE_PRIMARY_SRT);
    setSecondaryText(SAMPLE_SECONDARY_SRT);
    setOffsetInput('0');
    setFileError(null);
  }

  function handleClear() {
    setPrimaryText('');
    setSecondaryText('');
    setFileError(null);
  }

  const allWarnings = useMemo(() => {
    if (!result) return [];
    return [
      ...result.primaryWarnings.map((warning) => ({ side: ui.warningPrimary, warning })),
      ...result.secondaryWarnings.map((warning) => ({ side: ui.warningSecondary, warning })),
    ];
  }, [result, ui.warningPrimary, ui.warningSecondary]);

  const previewRows = result ? result.cues.slice(0, PREVIEW_ROW_LIMIT) : [];
  const unmatchedTotal = result
    ? result.stats.unmatchedPrimaryCount + result.stats.unmatchedSecondaryCount
    : 0;
  const activeError = fileError || error;
  const downloadName = format === 'vtt' ? 'dual-subtitles.vtt' : 'dual-subtitles.srt';
  const downloadMime = format === 'vtt' ? 'text/vtt' : 'application/x-subrip';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions">
          <button type="button" className="btn" onClick={handleSwap}>
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapTracks}
          </button>
          <button
            type="button"
            className="btn"
            onClick={hasAnyInput ? handleClear : handleLoadSample}
          >
            {hasAnyInput ? ui.clear : ui.loadSample}
          </button>
        </div>

        <section className="panel stack">
          <div className="row">
            <h2>{ui.primaryHeading}</h2>
          </div>
          <label className="stack">
            <span className="meta">
              <IconUpload size={15} aria-hidden /> {ui.loadFile}
            </span>
            <input
              type="file"
              accept=".srt,.vtt,.txt"
              aria-label={`${ui.primaryHeading} — ${ui.loadFile}`}
              onChange={(e) => handleFileLoad(e, 'primary')}
            />
          </label>
          <textarea
            aria-label={ui.primaryHeading}
            dir="ltr"
            spellCheck={false}
            rows={8}
            placeholder={ui.primaryPlaceholder}
            value={primaryText}
            onChange={(e) => {
              setFileError(null);
              setPrimaryText(e.target.value);
            }}
          />
        </section>

        <section className="panel stack">
          <div className="row">
            <h2>{ui.secondaryHeading}</h2>
          </div>
          <label className="stack">
            <span className="meta">
              <IconUpload size={15} aria-hidden /> {ui.loadFile}
            </span>
            <input
              type="file"
              accept=".srt,.vtt,.txt"
              aria-label={`${ui.secondaryHeading} — ${ui.loadFile}`}
              onChange={(e) => handleFileLoad(e, 'secondary')}
            />
          </label>
          <textarea
            aria-label={ui.secondaryHeading}
            dir="ltr"
            spellCheck={false}
            rows={8}
            placeholder={ui.secondaryPlaceholder}
            value={secondaryText}
            onChange={(e) => {
              setFileError(null);
              setSecondaryText(e.target.value);
            }}
          />
        </section>

        <section className="panel stack">
          <h2>{ui.optionsHeading}</h2>

          <label>
            {ui.strategyLabel}
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as MergeStrategy)}
            >
              <option value="overlap">{ui.strategyOverlap}</option>
              <option value="timeline">{ui.strategyTimeline}</option>
            </select>
          </label>

          <div className="pair">
            {strategy === 'overlap' && (
              <label>
                {`${ui.minOverlapLabel} (${ui.unitMs})`}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={MAX_OVERLAP_THRESHOLD_MS}
                  step={50}
                  value={minOverlapInput}
                  onChange={(e) => setMinOverlapInput(e.target.value)}
                />
              </label>
            )}
            <label>
              {`${ui.offsetLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={-MAX_OFFSET_MS}
                max={MAX_OFFSET_MS}
                step={50}
                value={offsetInput}
                onChange={(e) => setOffsetInput(e.target.value)}
              />
            </label>
          </div>
          <p className="meta">{ui.offsetHint}</p>

          <div className="pair">
            <label>
              {ui.trackOrderLabel}
              <select
                value={trackOrder}
                onChange={(e) => setTrackOrder(e.target.value as TrackOrder)}
              >
                <option value="primary-top">{ui.orderPrimaryTop}</option>
                <option value="secondary-top">{ui.orderSecondaryTop}</option>
              </select>
            </label>
            <label>
              {ui.separatorLabel}
              <select
                value={separator}
                onChange={(e) => setSeparator(e.target.value as LineSeparator)}
              >
                <option value="newline">{ui.separatorNewline}</option>
                <option value="blank-line">{ui.separatorBlankLine}</option>
              </select>
            </label>
          </div>

          <label>
            {ui.formatLabel}
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              <option value="srt">{ui.formatSrt}</option>
              <option value="vtt">{ui.formatVtt}</option>
            </select>
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={keepUnmatched}
              onChange={(e) => setKeepUnmatched(e.target.checked)}
            />
            {ui.keepUnmatched}
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={secondaryItalic}
              onChange={(e) => setSecondaryItalic(e.target.checked)}
            />
            {ui.secondaryItalic}
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={secondaryColorEnabled}
              onChange={(e) => setSecondaryColorEnabled(e.target.checked)}
            />
            {ui.secondaryColorEnabled}
          </label>

          {secondaryColorEnabled && (
            <div className="pair">
              <label>
                {ui.secondaryColorLabel}
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : DEFAULT_SECONDARY_COLOR}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                />
              </label>
              <label>
                {ui.secondaryColorHexLabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  maxLength={7}
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                />
              </label>
            </div>
          )}
        </section>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div aria-live="polite" className="stack">
          {activeError && <p role="alert">{activeError}</p>}

          {!activeError && !hasAnyInput && <p className="meta">{ui.emptyPrompt}</p>}

          {!activeError && result && (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statPrimary}</span>
                  <strong>{formatNumber(lang, result.stats.primaryCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statSecondary}</span>
                  <strong>{formatNumber(lang, result.stats.secondaryCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statMerged}</span>
                  <strong>{formatNumber(lang, result.stats.mergedCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statUnmatched}</span>
                  <strong>{formatNumber(lang, unmatchedTotal)}</strong>
                </div>
              </div>

              {allWarnings.length > 0 && (
                <div role="alert" className="stack">
                  <h3>{ui.warningHeading}</h3>
                  <ul>
                    {allWarnings.slice(0, 10).map((item, idx) => (
                      <li key={idx}>
                        {`${item.side} · ${ui.warningBlock} ${formatNumber(lang, item.warning.block)}: ${warningMessage(item.warning, ui)}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={activeError ? '' : (result?.output ?? '')} />
          <Download
            common={common}
            text={activeError ? '' : (result?.output ?? '')}
            name={downloadName}
            type={downloadMime}
          />
        </div>

        {!activeError && result && result.cues.length > 0 && (
          <>
            <div className="stack">
              <h3>{ui.previewHeading}</h3>
              {result.cues.length > PREVIEW_ROW_LIMIT && (
                <p className="meta">
                  {ui.previewLimitNote
                    .replace('{shown}', formatNumber(lang, PREVIEW_ROW_LIMIT))
                    .replace('{total}', formatNumber(lang, result.cues.length))}
                </p>
              )}
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colTime}</th>
                      <th>{ui.colLines}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((cue) => (
                      <tr key={cue.index}>
                        <td>{formatNumber(lang, cue.index)}</td>
                        <td dir="ltr">
                          {`${formatTimestamp(cue.startMs, format)} --> ${formatTimestamp(cue.endMs, format)}`}
                        </td>
                        <td dir="ltr" style={{ whiteSpace: 'pre-wrap' }}>
                          {cue.mergedText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.rawOutputHeading}</h3>
              <pre className="output" dir="ltr">
                {result.output}
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
