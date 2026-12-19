import { useEffect, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';
import type { convert } from './convert';

const sample = JSON.stringify(
  [
    { city: 'Huế', orders: 12, owner: { name: 'Mai' } },
    { city: 'Hà Nội', orders: 8, owner: { name: 'An' } },
  ],
  null,
  2,
);
export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [source, setSource] = useState(sample);
  const [sep, setSep] = useState(',');
  const [safe, setSafe] = useState(true);
  const [out, setOut] = useState<ReturnType<typeof convert>>();
  const [error, setError] = useState('');
  useEffect(() => {
    setOut(undefined);
    setError('');
    if (!source.trim()) return;
    let worker: Worker | undefined;
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('./convert.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          if (data.error) setError(data.error);
          else setOut(data);
          worker?.terminate();
        };
        worker.onerror = () => setError('worker');
        worker.postMessage({ source, sep, safe });
      } catch {
        setError('worker');
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [source, sep, safe]);
  const errors: Record<string, string> = {
    limit: tr(
      'Limit: 2 MB, 20,000 rows, 200 columns, 250,000 cells and 32 nested levels.',
      'Tối đa 2 MB, 20.000 dòng, 200 cột, 250.000 ô và 32 cấp lồng nhau.',
    ),
    shape: tr(
      'Use records with at least one column and finite numbers.',
      'Dùng các đối tượng có ít nhất một cột và số hữu hạn.',
    ),
    worker: tr(
      'The browser could not start the converter. Reload and try again.',
      'Trình duyệt không khởi động được bộ chuyển đổi. Hãy tải lại trang.',
    ),
  };
  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>JSON</h2>
          <button className="btn" onClick={() => setSource(source ? '' : sample)}>
            {source ? tr('Clear', 'Xóa') : tr('Load example', 'Dùng ví dụ')}
          </button>
        </div>
        <textarea
          aria-label="JSON"
          spellCheck={false}
          rows={10}
          placeholder='[{"id": 1}]'
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <label>
          {tr('Delimiter', 'Dấu phân cách')}
          <select value={sep} onChange={(e) => setSep(e.target.value)}>
            <option value=",">{tr('Comma', 'Dấu phẩy')} (,)</option>
            <option value=";">{tr('Semicolon', 'Dấu chấm phẩy')} (;)</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} />
          {tr('Guard against spreadsheet formulas', 'Chặn văn bản giống công thức')}
        </label>
      </div>
      <div className="panel stack">
        <h2>{tr('CSV preview', 'Xem trước CSV')}</h2>
        <div aria-live="polite">
          {error ? (
            <p role="alert">
              {errors[error] ??
                tr(
                  'Invalid JSON. Check quotes, commas and brackets.',
                  'JSON không hợp lệ. Kiểm tra dấu nháy, dấu phẩy và dấu ngoặc.',
                )}
            </p>
          ) : out ? (
            <p className="meta">
              {out.rows} {tr('rows', 'dòng')} × {out.columns} {tr('columns', 'cột')} ·{' '}
              {tr('First 5 rows', '5 dòng đầu')}
            </p>
          ) : (
            <p>
              {source.trim()
                ? tr('Converting…', 'Đang chuyển…')
                : tr('Paste JSON to begin.', 'Dán JSON để bắt đầu.')}
            </p>
          )}
        </div>
        <pre>{out?.preview}</pre>
        <div className="actions">
          <Download lang={lang} text={out ? '\ufeff' + out.csv : ''} name="data.csv" type="text/csv" />
          <Copy lang={lang} text={out?.csv || ''} />
        </div>
      </div>
    </div>
  );
}
