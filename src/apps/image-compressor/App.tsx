import { useEffect, useState } from 'react';
import { IconDownload, IconPhotoUp } from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';

type Result = { url: string; bytes: number; width: number; height: number; original: string };
function size(n: number) {
  return n >= 1000000 ? (n / 1000000).toFixed(2) + ' MB' : (n / 1000).toFixed(1) + ' kB';
}

export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [file, setFile] = useState<File>();
  const [over, setOver] = useState(false);
  const [format, setFormat] = useState('jpeg');
  const [quality, setQuality] = useState(80);
  const [edge, setEdge] = useState('1600');
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');
  const valid = Number.isInteger(+edge) && +edge >= 1 && +edge <= 8192;

  useEffect(() => {
    setResult(undefined);
    setError('');
    if (!file || !valid) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20000000) {
      setError(
        local(lang)('Choose a JPEG, PNG or WebP up to 20 MB.', 'Chọn JPEG, PNG hoặc WebP tối đa 20 MB.'),
      );
      return;
    }
    let cancelled = false;
    let output = '';
    const timer = setTimeout(async () => {
      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        if (cancelled) return;
        const original = bmp.width + ' × ' + bmp.height;
        if (bmp.width * bmp.height > 24000000) throw new Error();
        const scale = Math.min(1, +edge / Math.max(bmp.width, bmp.height));
        const canvas = document.createElement('canvas');
        const width = (canvas.width = Math.max(1, Math.round(bmp.width * scale)));
        const height = (canvas.height = Math.max(1, Math.round(bmp.height * scale)));
        const ctx = canvas.getContext('2d')!;
        if (format === 'jpeg') {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bmp, 0, 0, width, height);
        const mime = 'image/' + format;
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, quality / 100),
        );
        canvas.width = 0;
        if (cancelled) return;
        if (!blob || blob.type !== mime) throw new Error();
        output = URL.createObjectURL(blob);
        setResult({ url: output, bytes: blob.size, width, height, original });
      } catch {
        if (!cancelled)
          setError(
            local(lang)(
              'Cannot encode this image. Try JPEG output or a photo under 24 megapixels.',
              'Không xử lý được ảnh. Thử xuất JPEG hoặc chọn ảnh dưới 24 triệu điểm ảnh.',
            ),
          );
      } finally {
        bmp?.close();
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (output) URL.revokeObjectURL(output);
    };
  }, [file, format, quality, edge, lang, valid]);

  return (
    <div className="split">
      <div className="stack">
        <div
          className={'drop' + (over ? ' over' : '')}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (e.dataTransfer.files.length) setFile(e.dataTransfer.files[0]);
          }}
        >
          <IconPhotoUp size={34} color="var(--blue)" aria-hidden />
          <p>{file?.name || tr('Drop a photo here', 'Thả ảnh vào đây')}</p>
          <label>
            <span className="file-btn">
              {file ? tr('Replace image', 'Đổi ảnh') : tr('Choose image', 'Chọn ảnh')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  if (e.target.files?.length) setFile(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </span>
          </label>
          <span className="meta">JPEG · PNG · WebP · 20 MB · 24 MP</span>
        </div>
        <div className="pair">
          <label>
            {tr('Longest side (px)', 'Cạnh dài (px)')}
            <input
              type="number"
              min={1}
              max={8192}
              value={edge}
              onChange={(e) => setEdge(e.target.value)}
            />
          </label>
          <label>
            {tr('Output', 'Định dạng')}
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
          </label>
        </div>
        <Range
          label={tr('Quality', 'Chất lượng')}
          min={1}
          max={100}
          value={quality}
          unit="%"
          onChange={setQuality}
        />
      </div>
      <div className="stack panel" aria-live="polite">
        <h2>{tr('Preview', 'Xem trước')}</h2>
        {!valid || error ? (
          <p role="alert">
            {!valid ? tr('Use a whole number from 1 to 8192.', 'Nhập số nguyên từ 1 đến 8192.') : error}
          </p>
        ) : result && file ? (
          <>
            <div className="preview">
              <img src={result.url} alt={tr('Output preview', 'Ảnh sau khi nén')} />
            </div>
            <p className="meta">
              {result.original} → {result.width} × {result.height} px
            </p>
            <div className="row">
              <strong>
                {size(file.size)} → {size(result.bytes)}
              </strong>
              <span>
                {result.bytes >= file.size
                  ? tr('No size saving', 'Dung lượng không giảm')
                  : '−' + Math.round(100 * (1 - result.bytes / file.size)) + '%'}
              </span>
            </div>
            <div className="actions">
              <a
                href={result.url}
                className="btn primary"
                download={
                  file.name.replace(/\.[^.]+$/, '') + '-small.' + (format === 'jpeg' ? 'jpg' : 'webp')
                }
              >
                <IconDownload size={18} />
                {tr('Download image', 'Tải ảnh')}
              </a>
              <button className="btn" onClick={() => setFile(undefined)}>
                {tr('Clear', 'Xóa')}
              </button>
            </div>
          </>
        ) : (
          <div className="preview">
            <p>
              {file
                ? tr('Processing…', 'Đang xử lý…')
                : tr('Choose a photo to begin', 'Chọn ảnh để bắt đầu')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
