import { useId, useMemo, useState } from 'react';
import { shift } from './shift';
import { Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';

export default function App({ ui, common }: AppProps) {
  const [source, setSource] = useState(
    '1\n00:00:03,250 --> 00:00:05,000\n' +
      ui.sampleLine1 +
      '\n\n2\n00:00:06,000 --> 00:00:08,500\n' +
      ui.sampleLine2,
  );
  const [offset, setOffset] = useState('-750');
  const [approved, setApproved] = useState(false);
  const [fileError, setFileError] = useState(false);
  const reviewId = useId();
  const errorId = useId();

  const out = useMemo(() => {
    if (!source.trim()) return null;
    try {
      return shift(source, offset === '' ? NaN : +offset);
    } catch (e) {
      return (e as Error).message;
    }
  }, [source, offset]);

  function changeOffset(value: string) {
    setApproved(false);
    setOffset(value);
  }
  const valid = typeof out === 'object' && out;
  const result = !fileError && valid ? valid : null;
  const errors: Record<string, string> = {
    offset: ui.errorOffset,
    size: ui.errorSize,
    format: ui.errorFormat,
  };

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
            <button key={v} className="btn" onClick={() => changeOffset(String(v ? +offset + v : 0))}>
              {v ? (v > 0 ? '+' : '') + v + ' ms' : common.reset}
            </button>
          ))}
        </div>
      </div>
      <div className="panel stack">
        <h2>{ui.shiftedHeading}</h2>
        {/* The live region stays small: only the summary or the error is announced, not the whole preview. */}
        <div aria-live="polite">
          {fileError ? (
            <p role="alert">{ui.errorFile}</p>
          ) : typeof out === 'string' ? (
            <p id={out === 'offset' ? errorId : undefined} role="alert">
              {errors[out] || errors.format}
            </p>
          ) : (
            result && (
              <p className="meta">
                {ui.cues}: {result.count} · {ui.removed}: {result.removed} · {ui.clipped}:{' '}
                {result.clipped}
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
                  <p role="alert">{ui.empty}</p>
                )}
              </div>
            )}
            {result.count > 0 && <pre>{result.preview}</pre>}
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
