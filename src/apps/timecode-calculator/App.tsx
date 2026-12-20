import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_CLIP_LIST,
  DEFAULT_RATE_ID,
  DEFAULT_TC_A,
  DEFAULT_TC_B,
  DEFAULT_TIMECODE,
  FRAME_RATES,
  buildCrossFpsTable,
  calculateBinary,
  convertFromFrames,
  convertFromSeconds,
  convertFromTimecode,
  formatCsvRow,
  getExactFps,
  getFrameRate,
  sumClipList,
  type BinaryOp,
  type CalculatorMode,
  type ConvertSource,
  type FrameRateId,
  type TimecodeError,
} from './timecode';

function getRateLabel(id: FrameRateId, ui: Record<string, string>): string {
  switch (id) {
    case '23.976':
      return ui.rate23976;
    case '24':
      return ui.rate24;
    case '25':
      return ui.rate25;
    case '29.97-ndf':
      return ui.rate2997Ndf;
    case '29.97-df':
      return ui.rate2997Df;
    case '30':
      return ui.rate30;
    case '50':
      return ui.rate50;
    case '59.94-ndf':
      return ui.rate5994Ndf;
    case '59.94-df':
      return ui.rate5994Df;
    case '60':
      return ui.rate60;
    case '120':
      return ui.rate120;
  }
}

function getRateShortLabel(id: FrameRateId, ui: Record<string, string>): string {
  switch (id) {
    case '23.976':
      return ui.rateShort23976;
    case '24':
      return ui.rateShort24;
    case '25':
      return ui.rateShort25;
    case '29.97-ndf':
      return ui.rateShort2997Ndf;
    case '29.97-df':
      return ui.rateShort2997Df;
    case '30':
      return ui.rateShort30;
    case '50':
      return ui.rateShort50;
    case '59.94-ndf':
      return ui.rateShort5994Ndf;
    case '59.94-df':
      return ui.rateShort5994Df;
    case '60':
      return ui.rateShort60;
    case '120':
      return ui.rateShort120;
  }
}

function formatError(error: TimecodeError, ui: Record<string, string>): string {
  let message: string;
  switch (error.code) {
    case 'emptyInput':
      message = ui.errorEmptyInput;
      break;
    case 'invalidFormat':
      message = ui.errorInvalidFormat;
      break;
    case 'negativeNotAllowed':
      message = ui.errorNegativeNotAllowed;
      break;
    case 'invalidHours':
      message = ui.errorInvalidHours;
      break;
    case 'invalidMinutes':
      message = ui.errorInvalidMinutes;
      break;
    case 'invalidSeconds':
      message = ui.errorInvalidSeconds;
      break;
    case 'invalidFrameNumber': {
      const maxFrame =
        error.nominalFps !== undefined ? String(error.nominalFps - 1).padStart(error.nominalFps > 99 ? 3 : 2, '0') : '';
      message = maxFrame
        ? `${ui.errorInvalidFrameNumber} (${ui.errorRangePrefix}: 00–${maxFrame})`
        : ui.errorInvalidFrameNumber;
      break;
    }
    case 'invalidDropFrame': {
      const maxSkipped =
        error.dropFrames !== undefined ? String(error.dropFrames - 1).padStart(2, '0') : '01';
      message = `${ui.errorInvalidDropFrame} (${ui.errorSkippedPrefix}: 00–${maxSkipped})`;
      break;
    }
    case 'invalidNumber':
      message = ui.errorInvalidNumber;
      break;
    case 'overflow':
      message = ui.errorOverflow;
      break;
    case 'emptyList':
      message = ui.errorEmptyList;
      break;
    case 'tooManyClips':
      message = ui.errorTooManyClips;
      break;
    case 'invalidFrameRate':
      message = ui.errorInvalidFrameRate;
      break;
  }

  if (error.line !== undefined) {
    return `${ui.unitLine} ${error.line}: ${message}`;
  }
  return message;
}

function parseStrictNumber(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalculatorMode>('convert');
  const [rateId, setRateId] = useState<FrameRateId>(DEFAULT_RATE_ID);

  // Add / Subtract state
  const [op, setOp] = useState<BinaryOp>('add');
  const [tcA, setTcA] = useState<string>(DEFAULT_TC_A);
  const [tcB, setTcB] = useState<string>(DEFAULT_TC_B);

  // Convert & Frames state
  const [convertSource, setConvertSource] = useState<ConvertSource>('timecode');
  const [tcInput, setTcInput] = useState<string>(DEFAULT_TIMECODE);
  const [framesInput, setFramesInput] = useState<string>('2160');
  const [secondsInput, setSecondsInput] = useState<string>('90');

  // Sum clips state
  const [clipList, setClipList] = useState<string>(DEFAULT_CLIP_LIST);

  const activeRate = getFrameRate(rateId) ?? FRAME_RATES[1];

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtSec = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const fmtFps = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 0, maximumFractionDigits: 3 });

  const formatSignedSec = (value: number) => {
    const abs = fmtSec(Math.abs(value));
    if (Math.abs(value) < 0.0005) return `0.000 ${ui.unitSec}`;
    const sign = value > 0 ? '+' : '\u2212';
    return `${sign}${abs} ${ui.unitSec}`;
  };

  const binaryResult = useMemo(
    () => (mode === 'calc' ? calculateBinary(tcA, tcB, op, rateId) : null),
    [mode, tcA, tcB, op, rateId],
  );

  const conversionResult = useMemo(() => {
    if (mode !== 'convert') return null;
    if (convertSource === 'timecode') {
      return convertFromTimecode(tcInput, rateId);
    }
    if (convertSource === 'frames') {
      return convertFromFrames(parseStrictNumber(framesInput), rateId);
    }
    return convertFromSeconds(parseStrictNumber(secondsInput), rateId);
  }, [mode, convertSource, tcInput, framesInput, secondsInput, rateId]);

  const sumResult = useMemo(
    () => (mode === 'sum' ? sumClipList(clipList, rateId) : null),
    [mode, clipList, rateId],
  );

  let activeError: TimecodeError | null = null;
  let primaryTimecode = '';
  let primaryFrames = 0;
  let primaryWallClock = '';
  let primaryRealSeconds = 0;
  let primaryDriftSeconds: number | null = null;
  let isNegativeDelta = false;
  let crossFpsFrames: number | null = null;

  if (mode === 'calc' && binaryResult) {
    if (binaryResult.ok) {
      primaryTimecode = binaryResult.value.resultTimecode;
      primaryFrames = binaryResult.value.signedFrames;
      primaryWallClock = binaryResult.value.wallClock;
      primaryRealSeconds = binaryResult.value.signedRealSeconds;
      isNegativeDelta = binaryResult.value.isNegative;
      crossFpsFrames = binaryResult.value.absFrames;
    } else {
      activeError = binaryResult.error;
    }
  } else if (mode === 'convert' && conversionResult) {
    if (conversionResult.ok) {
      primaryTimecode = conversionResult.value.canonical;
      primaryFrames = conversionResult.value.totalFrames;
      primaryWallClock = conversionResult.value.wallClock;
      primaryRealSeconds = conversionResult.value.realSeconds;
      primaryDriftSeconds = conversionResult.value.driftSeconds;
      crossFpsFrames = conversionResult.value.totalFrames;
    } else {
      activeError = conversionResult.error;
    }
  } else if (mode === 'sum' && sumResult) {
    if (sumResult.ok) {
      primaryTimecode = sumResult.value.totalTimecode;
      primaryFrames = sumResult.value.totalFrames;
      primaryWallClock = sumResult.value.totalWallClock;
      primaryRealSeconds = sumResult.value.totalRealSeconds;
      crossFpsFrames = sumResult.value.totalFrames;
    } else {
      activeError = sumResult.error;
    }
  }

  const crossFpsRows = useMemo(
    () => (crossFpsFrames !== null ? buildCrossFpsTable(crossFpsFrames, rateId) : []),
    [crossFpsFrames, rateId],
  );

  const summaryText =
    activeError === null && primaryTimecode
      ? [
          ui.summaryTitle,
          `${ui.frameRateLabel}: ${getRateShortLabel(rateId, ui)}`,
          `${ui.resultTimecodeLabel}: ${primaryTimecode}`,
          `${ui.totalFramesLabel}: ${fmtInt(primaryFrames)}`,
          `${ui.wallClockLabel}: ${primaryWallClock}`,
          `${ui.realSecondsLabel}: ${fmtSec(primaryRealSeconds)} ${ui.unitSec}`,
        ].join('\n')
      : '';

  const csvText = useMemo(() => {
    if (crossFpsRows.length === 0) return '';
    const header = formatCsvRow([
      ui.csvHeaderRate,
      ui.csvHeaderSameDurTc,
      ui.csvHeaderSameDurFrames,
      ui.csvHeaderSameFramesTc,
      ui.csvHeaderSameFramesSec,
    ]);
    const rows = crossFpsRows.map((row) =>
      formatCsvRow([
        getRateShortLabel(row.rate.id, ui),
        row.sameDurationTimecode,
        String(row.sameDurationFrames),
        row.sameFramesTimecode,
        row.sameFramesRealSeconds.toFixed(3),
      ]),
    );
    return [header, ...rows].join('\n');
  }, [crossFpsRows, ui]);

  const handleReset = () => {
    setRateId(DEFAULT_RATE_ID);
    setOp('add');
    setTcA(DEFAULT_TC_A);
    setTcB(DEFAULT_TC_B);
    setConvertSource('timecode');
    setTcInput(DEFAULT_TIMECODE);
    setFramesInput('2160');
    setSecondsInput('90');
    setClipList(DEFAULT_CLIP_LIST);
  };

  const handleLoadDfBenchmark = () => {
    setMode('convert');
    setConvertSource('timecode');
    setRateId('29.97-df');
    setTcInput('00:10:00;00');
  };

  const handleSwitchConvertSource = (next: ConvertSource) => {
    if (conversionResult?.ok) {
      setTcInput(conversionResult.value.canonical);
      setFramesInput(String(conversionResult.value.totalFrames));
      setSecondsInput(String(Number(conversionResult.value.realSeconds.toFixed(3))));
    }
    setConvertSource(next);
  };

  const tcPlaceholder = activeRate.dropFrame ? ui.tcDfPlaceholder : ui.tcPlaceholder;
  const exactFpsValue = getExactFps(activeRate);

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'calc'}
              onClick={() => setMode('calc')}
            >
              {ui.modeCalc}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'convert'}
              onClick={() => setMode('convert')}
            >
              {ui.modeConvert}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'sum'}
              onClick={() => setMode('sum')}
            >
              {ui.modeSum}
            </button>
          </div>
        </div>

        <label>
          {ui.frameRateLabel}
          <select
            value={rateId}
            onChange={(e) => setRateId(e.target.value as FrameRateId)}
          >
            {FRAME_RATES.map((rate) => (
              <option key={rate.id} value={rate.id}>
                {getRateLabel(rate.id, ui)}
              </option>
            ))}
          </select>
        </label>

        {activeRate.dropFrame && (
          <p className="meta">
            {activeRate.dropFrames === 2 ? ui.dfRuleNote2997 : ui.dfRuleNote5994}
          </p>
        )}

        {mode === 'calc' && (
          <div className="stack">
            <div className="stack">
              <span>{ui.operationLabel}</span>
              <div className="actions" role="group" aria-label={ui.operationLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={op === 'add'}
                  onClick={() => setOp('add')}
                >
                  {ui.opAdd}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={op === 'subtract'}
                  onClick={() => setOp('subtract')}
                >
                  {ui.opSubtract}
                </button>
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.tcALabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={tcPlaceholder}
                  value={tcA}
                  onChange={(e) => setTcA(e.target.value)}
                />
              </label>
              <label>
                {ui.tcBLabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={tcPlaceholder}
                  value={tcB}
                  onChange={(e) => setTcB(e.target.value)}
                />
              </label>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setTcA(tcB);
                  setTcB(tcA);
                }}
              >
                {ui.swapButton}
              </button>
            </div>
          </div>
        )}

        {mode === 'convert' && (
          <div className="stack">
            <div className="stack">
              <span>{ui.convertSourceLabel}</span>
              <div className="actions" role="group" aria-label={ui.convertSourceLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={convertSource === 'timecode'}
                  onClick={() => handleSwitchConvertSource('timecode')}
                >
                  {ui.sourceTimecode}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={convertSource === 'frames'}
                  onClick={() => handleSwitchConvertSource('frames')}
                >
                  {ui.sourceFrames}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={convertSource === 'seconds'}
                  onClick={() => handleSwitchConvertSource('seconds')}
                >
                  {ui.sourceSeconds}
                </button>
              </div>
            </div>

            {convertSource === 'timecode' && (
              <label>
                {ui.convertTimecodeLabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={tcPlaceholder}
                  value={tcInput}
                  onChange={(e) => setTcInput(e.target.value)}
                />
              </label>
            )}

            {convertSource === 'frames' && (
              <label>
                {ui.convertFramesLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={framesInput}
                  onChange={(e) => setFramesInput(e.target.value)}
                />
              </label>
            )}

            {convertSource === 'seconds' && (
              <label>
                {ui.convertSecondsLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={secondsInput}
                  onChange={(e) => setSecondsInput(e.target.value)}
                />
              </label>
            )}
          </div>
        )}

        {mode === 'sum' && (
          <div className="stack">
            <label>
              {ui.clipListLabel}
              <textarea
                dir="ltr"
                rows={6}
                spellCheck={false}
                placeholder={ui.clipListPlaceholder}
                value={clipList}
                onChange={(e) => setClipList(e.target.value)}
              />
            </label>
            <p className="meta">{ui.clipListHint}</p>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setClipList(DEFAULT_CLIP_LIST)}
              >
                {ui.loadExample}
              </button>
              <button type="button" className="btn" onClick={() => setClipList('')}>
                {ui.clearList}
              </button>
            </div>
          </div>
        )}

        <div className="actions">
          <button type="button" className="btn" onClick={handleLoadDfBenchmark}>
            {ui.loadDfBenchmark}
          </button>
          <button type="button" className="btn" onClick={handleReset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {activeError ? (
          <p role="alert">{formatError(activeError, ui)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.resultTimecodeLabel}</span>
                <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <code className="output" dir="ltr">
                    {primaryTimecode}
                  </code>
                </span>
              </div>
              <div className="stack">
                <span>{ui.totalFramesLabel}</span>
                <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(primaryFrames)}
                </span>
              </div>
            </div>

            {isNegativeDelta && <p className="meta">{ui.negativeDeltaNote}</p>}

            <div className="stack">
              <div className="row">
                <span>{ui.wallClockLabel}</span>
                <strong dir="ltr">{primaryWallClock}</strong>
              </div>
              <div className="row">
                <span>{ui.realSecondsLabel}</span>
                <strong dir="ltr">{`${fmtSec(primaryRealSeconds)} ${ui.unitSec}`}</strong>
              </div>
              <div className="row">
                <span>{ui.exactFpsLabel}</span>
                <strong dir="ltr">
                  {activeRate.rateDen === 1
                    ? `${fmtFps(exactFpsValue)} ${ui.unitFps}`
                    : `${fmtFps(exactFpsValue)} ${ui.unitFps} (${activeRate.rateNum}/${activeRate.rateDen})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.nominalFpsLabel}</span>
                <strong dir="ltr">{`${activeRate.nominalFps} ${ui.unitFps}`}</strong>
              </div>
              <div className="row">
                <span>{ui.separatorLabel}</span>
                <strong>{activeRate.dropFrame ? ui.separatorDrop : ui.separatorNonDrop}</strong>
              </div>
              {primaryDriftSeconds !== null && (
                <div className="row">
                  <span>{ui.driftLabel}</span>
                  <strong dir="ltr">{formatSignedSec(primaryDriftSeconds)}</strong>
                </div>
              )}
              {mode === 'sum' && sumResult?.ok && (
                <>
                  <div className="row">
                    <span>{ui.clipCountLabel}</span>
                    <strong dir="ltr">{fmtInt(sumResult.value.clipCount)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.averageClipLabel}</span>
                    <strong dir="ltr">
                      {`${sumResult.value.averageTimecode} (${fmtInt(sumResult.value.averageFrames)} ${ui.unitFrames})`}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div className="actions">
              <Copy common={common} text={primaryTimecode}>
                {ui.copyTimecode}
              </Copy>
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name="timecode-cross-fps.csv"
                type="text/csv"
              />
            </div>

            {mode === 'sum' && sumResult?.ok && (
              <>
                <h3>{ui.clipsTableHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colInput}</th>
                        <th>{ui.colCanonical}</th>
                        <th>{ui.colFrames}</th>
                        <th>{ui.colWallClock}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sumResult.value.clips.map((clip, idx) => (
                        <tr key={`${clip.line}-${clip.canonical}`}>
                          <td dir="ltr">{idx + 1}</td>
                          <td dir="ltr">{clip.input}</td>
                          <td dir="ltr">{clip.canonical}</td>
                          <td dir="ltr">{fmtInt(clip.frames)}</td>
                          <td dir="ltr">{clip.wallClock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <h3>{ui.crossFpsHeading}</h3>
            <p className="meta">{ui.crossFpsNote}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colRate}</th>
                    <th>{ui.colSameDurationTc}</th>
                    <th>{ui.colSameDurationFrames}</th>
                    <th>{ui.colSameFramesTc}</th>
                    <th>{ui.colSameFramesSec}</th>
                  </tr>
                </thead>
                <tbody>
                  {crossFpsRows.map((row) => (
                    <tr key={row.rate.id}>
                      <td dir="ltr">{getRateShortLabel(row.rate.id, ui)}</td>
                      <td dir="ltr">{row.sameDurationTimecode}</td>
                      <td dir="ltr">{fmtInt(row.sameDurationFrames)}</td>
                      <td dir="ltr">{row.sameFramesTimecode}</td>
                      <td dir="ltr">{`${fmtSec(row.sameFramesRealSeconds)} ${ui.unitSec}`}</td>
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
