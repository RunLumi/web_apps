import { useMemo, useState } from 'react';
import { shift } from './shift';
import { Download } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';

export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [source, setSource] = useState(
    '1\n00:00:03,250 --> 00:00:05,000\n' +
      tr('Good morning.', 'Chào buổi sáng.') +
      '\n\n2\n00:00:06,000 --> 00:00:08,500\n' +
      tr('Shall we go?', 'Mình đi nhé?'),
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
    offset: tr(
      'Enter a whole number of milliseconds within ±24 hours.',
      'Nhập số mili giây nguyên trong khoảng ±24 giờ.',
    ),
    size: tr('The 1 MB limit was exceeded.', 'Nội dung lớn hơn 1 MB.'),
    format: tr(
      'Check the SRT timestamps, cue order and blank lines.',
      'Kiểm tra mốc giờ, thứ tự và dòng trống trong tệp SRT.',
    ),
  };
  return (
    <div className="split">
      <div className="stack">
        <label>
          {tr('Open SRT', 'Mở tệp SRT')}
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
          {tr('Subtitle text', 'Nội dung phụ đề')}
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
          {tr('Offset (ms)', 'Độ lệch (ms)')}
          <input type="number" value={offset} onChange={(e) => setOffset(e.target.value)} />
        </label>
        <div className="actions">
          {[-500, 0, 500].map((v) => (
            <button key={v} className="btn" onClick={() => setOffset(String(v ? +offset + v : 0))}>
              {v ? (v > 0 ? '+' : '') + v + ' ms' : tr('Reset', 'Đặt lại')}
            </button>
          ))}
        </div>
      </div>
      <div className="panel stack" aria-live="polite">
        <h2>{tr('Shifted subtitles', 'Phụ đề đã chỉnh')}</h2>
        {fileError ? (
          <p role="alert">{tr('Choose a UTF-8 file up to 1 MB.', 'Chọn tệp UTF-8 tối đa 1 MB.')}</p>
        ) : typeof out === 'string' ? (
          <p role="alert">{errors[out] || errors.format}</p>
        ) : (
          out && (
            <>
              <p className="meta">
                {out.count} {tr('cues', 'dòng')} · {out.removed} {tr('removed', 'dòng bị bỏ')}
              </p>
              <pre>{out.preview}</pre>
            </>
          )
        )}
        <div>
          <Download lang={lang} name="shifted.srt" text={valid ? valid.text : ''} />
        </div>
      </div>
    </div>
  );
}
