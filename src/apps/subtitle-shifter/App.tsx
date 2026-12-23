import { useId, useMemo, useState } from 'react';
import { drift, formatSpeedFactor, malformedStamps, shift } from './shift';
import { Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';

type Mode = 'offset' | 'drift';
type ShiftResult = ReturnType<typeof shift>;
type DriftResult = ReturnType<typeof drift>;

function isDriftResult(value: ShiftResult | DriftResult): value is DriftResult {
  return 'scale' in value;
}

function formatSignedMs(ms: number) {
  return (ms > 0 ? '+' : '') + ms + ' ms';
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(
    '1\n00:00:03,250 --> 00:00:05,000\n' +
      ui.sampleLine1 +
      '\n\n2\n00:00:06,000 --> 00:00:08,500\n' +
      ui.sampleLine2,
  );
  const [mode, setMode] = useState<Mode>('offset');
  const [offset, setOffset] = useState('-750');
  const [syncSource1, setSyncSource1] = useState('00:00:03,250');
  const [syncTarget1, setSyncTarget1] = useState('00:00:02,500');
  const [syncSource2, setSyncSource2] = useState('00:00:06,000');
  const [syncTarget2, setSyncTarget2] = useState('00:00:05,500');
  const [approved, setApproved] = useState(false);
  const [fileError, setFileError] = useState(false);
  const reviewId = useId();
  const errorId = useId();
  const driftErrorId = useId();
  const shiftedId = useId();

  const out = useMemo((): ShiftResult | DriftResult | string | null => {
    if (!source.trim()) return null;
    try {
      if (mode === 'drift') {
        return drift(
          source,
          { source: syncSource1, target: syncTarget1 },
          { source: syncSource2, target: syncTarget2 },
        );
      }
      return shift(source, offset === '' ? NaN : +offset);
    } catch (e) {
      return (e as Error).message;
    }
  }, [source, mode, offset, syncSource1, syncTarget1, syncSource2, syncTarget2]);

  function changeMode(next: Mode) {
    if (next === mode) return;
    setApproved(false);
    setMode(next);
  }
  function changeOffset(value: string) {
    setApproved(false);
    setOffset(value);
  }
  function updateSync(setter: (value: string) => void, value: string) {
    setApproved(false);
    setter(value);
  }

  const valid = typeof out === 'object' && out;
  const result = !fileError && valid ? valid : null;
  const errors: Record<string, string> = {
    offset: ui.errorOffset,
    size: ui.errorSize,
    format: ui.errorFormat,
    timestamp: ui.errorTimestamp,
    syncOrder: ui.errorSyncOrder,
    syncRange: ui.errorSyncRange,
  };
  const isDriftInputError = out === 'timestamp' || out === 'syncOrder' || out === 'syncRange';
  // Only a timestamp that fails to parse marks its own field; order and speed errors cover all four.
  const syncValues = [syncSource1, syncTarget1, syncSource2, syncTarget2];
  const badSync =
    out === 'timestamp' ? malformedStamps(syncValues) : syncValues.map(() => isDriftInputError);
  const safeBaseOffset = offset.trim() !== '' && Number.isFinite(+offset) ? Math.trunc(+offset) : 0;

  return (
    <div className="split">
      <div className="stack">
        <label>
          {ui.openSrt}
          <input
            type="file"
            accept=".srt"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = '';
              setApproved(false);
              setSource('');
              try {
                if (file.size > 1e6) throw Error();
                setSource(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()));
                setFileError(false);
              } catch {
                setFileError(true);
              }
            }}
          />
        </label>
        <label>
          {ui.subtitleText}
          <textarea
            rows={8}
            spellCheck={false}
            value={source}
            onChange={(e) => {
              setApproved(false);
              setSource(e.target.value);
              setFileError(false);
            }}
          />
        </label>
        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className={mode === 'offset' ? 'btn primary' : 'btn'}
            aria-pressed={mode === 'offset'}
            onClick={() => changeMode('offset')}
          >
            {ui.modeOffset}
          </button>
          <button
            type="button"
            className={mode === 'drift' ? 'btn primary' : 'btn'}
            aria-pressed={mode === 'drift'}
            onClick={() => changeMode('drift')}
          >
            {ui.modeDrift}
          </button>
        </div>
        {mode === 'offset' ? (
          <>
            <label>
              {ui.offsetLabel}
              <input
                type="number"
                value={offset}
                aria-invalid={out === 'offset'}
                aria-describedby={out === 'offset' ? errorId : undefined}
                onChange={(e) => changeOffset(e.target.value)}
              />
            </label>
            <div className="actions">
              {[-500, 0, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  className="btn"
                  onClick={() => changeOffset(String(v ? safeBaseOffset + v : 0))}
                >
                  {v ? (v > 0 ? '+' : '') + v + ' ms' : common.reset}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="stack">
            <div className="split">
              <label>
                {ui.syncSource1}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder="00:00:03,250"
                  value={syncSource1}
                  aria-invalid={badSync[0]}
                  aria-describedby={badSync[0] ? driftErrorId : undefined}
                  onChange={(e) => updateSync(setSyncSource1, e.target.value)}
                />
              </label>
              <label>
                {ui.syncTarget1}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder="00:00:02,500"
                  value={syncTarget1}
                  aria-invalid={badSync[1]}
                  aria-describedby={badSync[1] ? driftErrorId : undefined}
                  onChange={(e) => updateSync(setSyncTarget1, e.target.value)}
                />
              </label>
            </div>
            <div className="split">
              <label>
                {ui.syncSource2}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder="00:00:06,000"
                  value={syncSource2}
                  aria-invalid={badSync[2]}
                  aria-describedby={badSync[2] ? driftErrorId : undefined}
                  onChange={(e) => updateSync(setSyncSource2, e.target.value)}
                />
              </label>
              <label>
                {ui.syncTarget2}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder="00:00:05,500"
                  value={syncTarget2}
                  aria-invalid={badSync[3]}
                  aria-describedby={badSync[3] ? driftErrorId : undefined}
                  onChange={(e) => updateSync(setSyncTarget2, e.target.value)}
                />
              </label>
            </div>
          </div>
        )}
      </div>
      <div className="panel stack">
        <h2 id={shiftedId}>{ui.shiftedHeading}</h2>
        {/* The live region stays small: only the summary or the error is announced, not the whole preview. */}
        <div aria-live="polite">
          {fileError ? (
            <p role="alert">{ui.errorFile}</p>
          ) : typeof out === 'string' ? (
            <p
              id={out === 'offset' ? errorId : isDriftInputError ? driftErrorId : undefined}
              role="alert"
            >
              {errors[out] || errors.format}
            </p>
          ) : (
            result && (
              <p className="meta">
                {ui.cues}: {formatNumber(lang, result.count)} · {ui.removed}:{' '}
                {formatNumber(lang, result.removed)} · {ui.clipped}: {formatNumber(lang, result.clipped)}
                {isDriftResult(result) && (
                  <>
                    {' '}
                    · {ui.speedLabel}: {formatSpeedFactor(lang, result.scale)} (
                    {formatSignedMs(result.startOffsetMs)} → {formatSignedMs(result.endOffsetMs)})
                  </>
                )}
              </p>
            )
          )}
        </div>
        {result && (
          <>
            {result.changes.length > 0 && (
              <div className="stack">
                <strong id={reviewId}>{ui.review}</strong>
                <pre
                  aria-labelledby={reviewId}
                  role="region"
                  tabIndex={0}
                  dir="ltr"
                  style={{ maxHeight: '12rem', overflow: 'auto' }}
                >
                  {result.changes
                    .map(
                      ({ id, before, after }) =>
                        '#' + id + '  ' + before + '\n→ ' + (after ?? ui.dropped),
                    )
                    .join('\n\n')}
                </pre>
                {result.count ? (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={approved}
                      onChange={(e) => setApproved(e.target.checked)}
                    />
                    {ui.approve}
                  </label>
                ) : (
                  <p role="alert">{mode === 'drift' ? ui.emptyDrift : ui.empty}</p>
                )}
              </div>
            )}
            {result.count > 0 && (
              <pre tabIndex={0} role="region" aria-labelledby={shiftedId}>
                {result.preview}
              </pre>
            )}
          </>
        )}
        <div>
          <Download
            common={common}
            name="shifted.srt"
            text={valid && (!valid.changes.length || approved) ? valid.text : ''}
          />
        </div>
      </div>
    </div>
  );
}
