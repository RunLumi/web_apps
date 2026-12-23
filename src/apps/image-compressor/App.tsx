import { useEffect, useId, useRef, useState } from 'react';
import { IconDownload, IconPhotoUp } from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { imageDimensions, isLongestSide, savingLabel } from './logic';

type Result = { url: string; bytes: number; width: number; height: number; original: string };

// Photos above this many pixels are refused before their pixels are decoded when the header
// states the size, and before any canvas is allocated otherwise.
const maxPixels = 24000000;

export default function App({ lang, ui }: AppProps) {
  const [file, setFile] = useState<File>();
  const [over, setOver] = useState(false);
  const [format, setFormat] = useState('jpeg');
  const [quality, setQuality] = useState(80);
  const [edge, setEdge] = useState('1600');
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const valid = isLongestSide(edge);
  const edgeErrorId = useId();

  useEffect(() => {
    setResult(undefined);
    setError('');
    if (!file || !valid) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20000000) {
      setError(ui.errorFormat);
      return;
    }
    let cancelled = false;
    let output = '';
    const timer = setTimeout(async () => {
      let bmp: ImageBitmap | undefined;
      let decoded = false;
      let tooLarge = false;
      try {
        // A header that already declares too many pixels is refused before anything is decoded.
        const head = new Uint8Array(await file.slice(0, 524288).arrayBuffer());
        if (cancelled) return;
        const declared = imageDimensions(head);
        if (declared && declared.width * declared.height > maxPixels) {
          tooLarge = true;
          throw new Error();
        }
        bmp = await createImageBitmap(file);
        decoded = true;
        if (cancelled) return;
        const original = bmp.width + ' × ' + bmp.height;
        tooLarge = bmp.width * bmp.height > maxPixels;
        if (tooLarge) throw new Error();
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
        // A file the browser cannot decode is a format problem, not an encoding one.
        if (!cancelled) {
          setError(tooLarge ? ui.errorMegapixels : decoded ? ui.errorEncode : ui.errorFormat);
        }
      } finally {
        bmp?.close();
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (output) URL.revokeObjectURL(output);
    };
  }, [file, format, quality, edge, valid, ui.errorFormat, ui.errorEncode, ui.errorMegapixels]);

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
          <p>{file?.name || ui.dropPrompt}</p>
          <label>
            <span className="file-btn">
              {file ? ui.replaceImage : ui.chooseImage}
              <input
                ref={fileInput}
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
            {ui.longestSide}
            <input
              type="number"
              min={1}
              max={8192}
              value={edge}
              aria-invalid={!valid}
              aria-describedby={valid ? undefined : edgeErrorId}
              onChange={(e) => setEdge(e.target.value)}
            />
          </label>
          <label>
            {ui.output}
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
          </label>
        </div>
        <Range label={ui.quality} min={1} max={100} value={quality} unit="%" onChange={setQuality} />
      </div>
      <div className="stack panel" aria-live="polite">
        <h2>{ui.preview}</h2>
        {!valid || error ? (
          <p role="alert" id={!valid ? edgeErrorId : undefined}>
            {!valid ? ui.errorEdge : error}
          </p>
        ) : result && file ? (
          <>
            <div className="preview">
              <img src={result.url} alt={ui.outputAlt} />
            </div>
            <p className="meta">
              {result.original} → {result.width} × {result.height} px
            </p>
            <div className="row">
              <strong>
                {formatBytes(lang, file.size)} → {formatBytes(lang, result.bytes)}
              </strong>
              <span>{savingLabel(file.size, result.bytes, ui.noSaving)}</span>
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
                {ui.downloadImage}
              </a>
              <button
                className="btn"
                onClick={() => {
                  setFile(undefined);
                  // The button leaves the page with the result, so keep keyboard focus on the file control.
                  fileInput.current?.focus();
                }}
              >
                {ui.clear}
              </button>
            </div>
          </>
        ) : (
          <div className="preview">
            <p>{file ? ui.processing : ui.emptyPrompt}</p>
          </div>
        )}
      </div>
    </div>
  );
}
