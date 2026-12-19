import { useMemo, useState } from 'react';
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
  const [fileError, setFileError] = useState(false);

  const out = useMemo(() => {
    if (!source.trim()) return null;
    try {
      return shift(source, offset === '' ? NaN : +offset);
    } catch (e) {
      return (e as Error).message;
    }
  }, [source, offset]);

  const valid = typeof out === 'object' && out;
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
              setSource(e.target.value);
              setFileError(false);
            }}
          />
        </label>
        <label>
          {ui.offsetLabel}
          <input type="number" value={offset} onChange={(e) => setOffset(e.target.value)} />
        </label>
        <div className="actions">
          {[-500, 0, 500].map((v) => (
            <button key={v} className="btn" onClick={() => setOffset(String(v ? +offset + v : 0))}>
              {v ? (v > 0 ? '+' : '') + v + ' ms' : common.reset}
            </button>
          ))}
        </div>
      </div>
      <div className="panel stack" aria-live="polite">
        <h2>{ui.shiftedHeading}</h2>
        {fileError ? (
          <p role="alert">{ui.errorFile}</p>
        ) : typeof out === 'string' ? (
          <p role="alert">{errors[out] || errors.format}</p>
        ) : (
          out && (
            <>
              <p className="meta">
                {out.count} {ui.cues} · {out.removed} {ui.removed}
              </p>
              <pre>{out.preview}</pre>
            </>
          )
        )}
        <div>
          <Download common={common} name="shifted.srt" text={valid ? valid.text : ''} />
        </div>
      </div>
    </div>
  );
}
