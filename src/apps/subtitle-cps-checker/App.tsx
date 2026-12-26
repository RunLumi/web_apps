import { useMemo, useState, type ChangeEvent } from 'react';
import { IconAlertTriangle, IconCheck, IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_CHARS_PER_LINE_LIMIT,
  MAX_CPS_LIMIT,
  MAX_DURATION_LIMIT_MS,
  MAX_GAP_LIMIT_MS,
  MAX_INPUT_BYTES,
  MAX_LINES_LIMIT,
  PRESETS,
  SAMPLE_SRT,
  analyzeSubtitles,
  formatTimestamp,
  type CpsErrorCode,
  type CueIssue,
  type IssueCode,
  type ParseWarning,
  type PresetId,
  type Thresholds,
} from './cps';

const PREVIEW_ROW_LIMIT = 200;

type ThresholdInputs = {
  maxCharsPerLine: string;
  maxLines: string;
  maxCps: string;
  minDurationMs: string;
  maxDurationMs: string;
  minGapMs: string;
};

function thresholdsToInputs(t: Thresholds): ThresholdInputs {
  return {
    maxCharsPerLine: String(t.maxCharsPerLine),
    maxLines: String(t.maxLines),
    maxCps: String(t.maxCps),
    minDurationMs: String(t.minDurationMs),
    maxDurationMs: String(t.maxDurationMs),
    minGapMs: String(t.minGapMs),
  };
}

function parseStrictNumber(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function resolveErrorMessage(code: CpsErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_input':
      return ui.errorEmptyInput;
    case 'input_too_large':
      return ui.errorInputTooLarge;
    case 'no_valid_cues':
      return ui.errorNoValidCues;
    case 'invalid_max_chars':
      return ui.errorInvalidMaxChars;
    case 'invalid_max_lines':
      return ui.errorInvalidMaxLines;
    case 'invalid_max_cps':
      return ui.errorInvalidMaxCps;
    case 'invalid_min_duration':
      return ui.errorInvalidMinDuration;
    case 'invalid_max_duration':
      return ui.errorInvalidMaxDuration;
    case 'invalid_duration_order':
      return ui.errorInvalidDurationOrder;
    case 'invalid_min_gap':
      return ui.errorInvalidMinGap;
  }
}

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

function issueLabel(code: IssueCode, ui: Record<string, string>): string {
  switch (code) {
    case 'too_fast':
      return ui.issueTooFast;
    case 'line_too_long':
      return ui.issueLineTooLong;
    case 'too_many_lines':
      return ui.issueTooManyLines;
    case 'too_short':
      return ui.issueTooShort;
    case 'too_long':
      return ui.issueTooLong;
    case 'overlap':
      return ui.issueOverlap;
    case 'gap_too_small':
      return ui.issueGapTooSmall;
  }
}

function formatIssueDetail(issue: CueIssue, lang: AppProps['lang'], ui: Record<string, string>): string {
  const label = issueLabel(issue.code, ui);
  switch (issue.code) {
    case 'too_fast':
      return `${label} (${formatNumber(lang, issue.actual, { maximumFractionDigits: 1 })} > ${formatNumber(lang, issue.limit)})`;
    case 'line_too_long': {
      const lineTag = issue.lineNumber ? ` L${formatNumber(lang, issue.lineNumber)}` : '';
      return `${label}${lineTag} (${formatNumber(lang, issue.actual)}/${formatNumber(lang, issue.limit)})`;
    }
    case 'too_many_lines':
      return `${label} (${formatNumber(lang, issue.actual)}/${formatNumber(lang, issue.limit)})`;
    case 'too_short':
    case 'too_long':
      return `${label} (${formatNumber(lang, issue.actual)} ${ui.unitMs})`;
    case 'overlap':
      return `${label} (${formatNumber(lang, Math.abs(issue.actual))} ${ui.unitMs})`;
    case 'gap_too_small':
      return `${label} (${formatNumber(lang, issue.actual)}/${formatNumber(lang, issue.limit)} ${ui.unitMs})`;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawText, setRawText] = useState(SAMPLE_SRT);
  const [preset, setPreset] = useState<PresetId>('netflix');
  const [inputs, setInputs] = useState<ThresholdInputs>(() => thresholdsToInputs(PRESETS.netflix));
  const [filterMode, setFilterMode] = useState<'all' | 'issues'>('all');
  const [fileError, setFileError] = useState<string | null>(null);

  const hasInput = rawText.trim().length > 0;

  const analysis = useMemo(() => {
    if (!hasInput) return null;
    const parsedThresholds: Thresholds = {
      maxCharsPerLine: parseStrictNumber(inputs.maxCharsPerLine),
      maxLines: parseStrictNumber(inputs.maxLines),
      maxCps: parseStrictNumber(inputs.maxCps),
      minDurationMs: parseStrictNumber(inputs.minDurationMs),
      maxDurationMs: parseStrictNumber(inputs.maxDurationMs),
      minGapMs: parseStrictNumber(inputs.minGapMs),
    };
    return analyzeSubtitles(rawText, parsedThresholds, csvLayoutFor(lang));
  }, [hasInput, rawText, inputs, lang]);

  function handleSelectPreset(nextPreset: PresetId) {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') {
      setInputs(thresholdsToInputs(PRESETS[nextPreset]));
    }
  }

  function handleThresholdChange(field: keyof ThresholdInputs, value: string) {
    setPreset('custom');
    setInputs((prev) => ({ ...prev, [field]: value }));
  }

  async function handleFileLoad(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_BYTES) {
      setFileError(ui.errorInputTooLarge);
      return;
    }

    try {
      const content = await file.text();
      setFileError(null);
      setRawText(content);
    } catch {
      setFileError(ui.errorFileRead);
    }
  }

  function handleLoadSample() {
    setFileError(null);
    setRawText(SAMPLE_SRT);
  }

  function handleClear() {
    setFileError(null);
    setRawText('');
  }

  const presetHint =
    preset === 'netflix'
      ? ui.presetNetflixHint
      : preset === 'bbc'
        ? ui.presetBbcHint
        : preset === 'youtube'
          ? ui.presetYoutubeHint
          : ui.presetCustomHint;

  const activeError = fileError
    ? fileError
    : analysis && !analysis.ok
      ? resolveErrorMessage(analysis.error, ui)
      : null;

  const okResult = !activeError && analysis && analysis.ok ? analysis : null;

  const filteredCues = useMemo(() => {
    if (!okResult) return [];
    return filterMode === 'issues' ? okResult.cues.filter((cue) => !cue.ok) : okResult.cues;
  }, [okResult, filterMode]);

  const previewRows = filteredCues.slice(0, PREVIEW_ROW_LIMIT);
  const csvOutput = okResult ? okResult.csv : '';

  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSample}>
              {ui.loadSample}
            </button>
            <button type="button" className="btn" onClick={handleClear} disabled={!hasInput}>
              {ui.clear}
            </button>
          </div>

          <label className="stack">
            <span className="meta">
              <IconUpload size={15} aria-hidden /> {ui.loadFile}
            </span>
            <input
              type="file"
              accept=".srt,.vtt,.txt"
              aria-label={ui.loadFile}
              onChange={handleFileLoad}
            />
          </label>

          <textarea
            aria-label={ui.inputHeading}
            dir="ltr"
            spellCheck={false}
            rows={11}
            placeholder={ui.inputPlaceholder}
            value={rawText}
            onChange={(e) => {
              setFileError(null);
              setRawText(e.target.value);
            }}
          />
        </section>

        <section className="panel stack">
          <h2>{ui.presetHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className={preset === 'netflix' ? 'btn primary' : 'btn'}
              aria-pressed={preset === 'netflix'}
              onClick={() => handleSelectPreset('netflix')}
            >
              {ui.presetNetflix}
            </button>
            <button
              type="button"
              className={preset === 'bbc' ? 'btn primary' : 'btn'}
              aria-pressed={preset === 'bbc'}
              onClick={() => handleSelectPreset('bbc')}
            >
              {ui.presetBbc}
            </button>
            <button
              type="button"
              className={preset === 'youtube' ? 'btn primary' : 'btn'}
              aria-pressed={preset === 'youtube'}
              onClick={() => handleSelectPreset('youtube')}
            >
              {ui.presetYoutube}
            </button>
            <button
              type="button"
              className={preset === 'custom' ? 'btn primary' : 'btn'}
              aria-pressed={preset === 'custom'}
              onClick={() => handleSelectPreset('custom')}
            >
              {ui.presetCustom}
            </button>
          </div>
          <p className="meta">{presetHint}</p>

          <h3>{ui.thresholdsHeading}</h3>
          <div className="pair">
            <label>
              {`${ui.maxCharsLabel} (${ui.unitChars})`}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={MAX_CHARS_PER_LINE_LIMIT}
                step={1}
                value={inputs.maxCharsPerLine}
                onChange={(e) => handleThresholdChange('maxCharsPerLine', e.target.value)}
              />
            </label>
            <label>
              {ui.maxLinesLabel}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={MAX_LINES_LIMIT}
                step={1}
                value={inputs.maxLines}
                onChange={(e) => handleThresholdChange('maxLines', e.target.value)}
              />
            </label>
            <label>
              {`${ui.maxCpsLabel} (${ui.unitCps})`}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={MAX_CPS_LIMIT}
                step={0.5}
                value={inputs.maxCps}
                onChange={(e) => handleThresholdChange('maxCps', e.target.value)}
              />
            </label>
            <label>
              {`${ui.minGapLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={0}
                max={MAX_GAP_LIMIT_MS}
                step={10}
                value={inputs.minGapMs}
                onChange={(e) => handleThresholdChange('minGapMs', e.target.value)}
              />
            </label>
            <label>
              {`${ui.minDurationLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={0}
                max={MAX_DURATION_LIMIT_MS}
                step={50}
                value={inputs.minDurationMs}
                onChange={(e) => handleThresholdChange('minDurationMs', e.target.value)}
              />
            </label>
            <label>
              {`${ui.maxDurationLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={MAX_DURATION_LIMIT_MS}
                step={100}
                value={inputs.maxDurationMs}
                onChange={(e) => handleThresholdChange('maxDurationMs', e.target.value)}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {okResult && (
            <span className="meta">
              {`${ui.formatDetectedLabel}: ${okResult.format === 'vtt' ? ui.formatVtt : ui.formatSrt}`}
            </span>
          )}
        </div>

        <div aria-live="polite" className="stack">
          {activeError && <p role="alert">{activeError}</p>}

          {!activeError && !hasInput && <p className="meta">{ui.emptyPrompt}</p>}

          {okResult && (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statCompliance}</span>
                  <strong>{`${formatNumber(lang, okResult.summary.complianceScore, { maximumFractionDigits: 1 })}%`}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statTotalCues}</span>
                  <strong>{formatNumber(lang, okResult.summary.totalCues)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statPassing}</span>
                  <strong>{formatNumber(lang, okResult.summary.passingCues)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statIssues}</span>
                  <strong>{formatNumber(lang, okResult.summary.failingCues)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statMaxCps}</span>
                  <strong>{formatNumber(lang, okResult.summary.maxCps, { maximumFractionDigits: 1 })}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statAvgCps}</span>
                  <strong>{formatNumber(lang, okResult.summary.avgCps, { maximumFractionDigits: 1 })}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statLongestLine}</span>
                  <strong>{`${formatNumber(lang, okResult.summary.longestLine)} ${ui.unitChars}`}</strong>
                </div>
              </div>

              {okResult.warnings.length > 0 && (
                <div role="alert" className="stack">
                  <h3>{ui.warningHeading}</h3>
                  <ul>
                    {okResult.warnings.slice(0, 10).map((warning, idx) => (
                      <li key={idx}>
                        {`${ui.warningBlock} ${formatNumber(lang, warning.block)}: ${warningMessage(warning, ui)}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={csvOutput} />
          <Download
            common={common}
            text={csvOutput}
            name="subtitle-qa-report.csv"
            type="text/csv"
          />
        </div>

        {okResult && (
          <div className="stack">
            <div className="row">
              <h3>{ui.tableHeading}</h3>
              <div className="actions">
                <button
                  type="button"
                  className={filterMode === 'all' ? 'btn primary' : 'btn'}
                  aria-pressed={filterMode === 'all'}
                  onClick={() => setFilterMode('all')}
                >
                  {`${ui.filterAll} (${formatNumber(lang, okResult.summary.totalCues)})`}
                </button>
                <button
                  type="button"
                  className={filterMode === 'issues' ? 'btn primary' : 'btn'}
                  aria-pressed={filterMode === 'issues'}
                  onClick={() => setFilterMode('issues')}
                >
                  {`${ui.filterIssues} (${formatNumber(lang, okResult.summary.failingCues)})`}
                </button>
              </div>
            </div>

            {filteredCues.length === 0 ? (
              <p className="meta">
                <IconCheck size={16} aria-hidden /> {ui.noIssuesFiltered}
              </p>
            ) : (
              <>
                {filteredCues.length > PREVIEW_ROW_LIMIT && (
                  <p className="meta">
                    {ui.previewLimitNote
                      .replace('{shown}', formatNumber(lang, PREVIEW_ROW_LIMIT))
                      .replace('{total}', formatNumber(lang, filteredCues.length))}
                  </p>
                )}

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colTime}</th>
                        <th>{ui.colDuration}</th>
                        <th>{ui.colLinesChars}</th>
                        <th>{ui.colCps}</th>
                        <th>{ui.colGap}</th>
                        <th>{ui.colStatus}</th>
                        <th>{ui.colText}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((cue) => (
                        <tr key={cue.index}>
                          <td>{formatNumber(lang, cue.index)}</td>
                          <td dir="ltr">
                            {`${formatTimestamp(cue.startMs, okResult.format)} --> ${formatTimestamp(cue.endMs, okResult.format)}`}
                          </td>
                          <td dir="ltr">
                            {`${formatNumber(lang, cue.durationMs / 1000, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitSec}`}
                          </td>
                          <td dir="ltr">
                            {`${formatNumber(lang, cue.lineCount)} / ${formatNumber(lang, cue.longestLine)}`}
                          </td>
                          <td dir="ltr">
                            {formatNumber(lang, cue.cps, { maximumFractionDigits: 1 })}
                          </td>
                          <td dir="ltr">
                            {cue.gapNextMs === null
                              ? ui.gapNone
                              : `${formatNumber(lang, cue.gapNextMs)} ${ui.unitMs}`}
                          </td>
                          <td>
                            {cue.ok ? (
                              <span>
                                <IconCheck size={15} aria-hidden /> {ui.statusPass}
                              </span>
                            ) : (
                              <span className="stack">
                                <span>
                                  <IconAlertTriangle size={15} aria-hidden /> {ui.statusIssue}
                                </span>
                                {cue.issues.map((issue, idx) => (
                                  <span key={idx} className="meta">
                                    {formatIssueDetail(issue, lang, ui)}
                                  </span>
                                ))}
                              </span>
                            )}
                          </td>
                          <td dir="ltr" style={{ whiteSpace: 'pre-wrap' }}>
                            {cue.cleanLines.join('\n')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
