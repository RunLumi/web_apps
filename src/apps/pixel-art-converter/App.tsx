import { useEffect, useState } from 'react';
import { IconDownload, IconPhotoUp } from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { computePixelGrid, pixelateImageData, type PaletteId } from './pixelate';

type Result = {
  url: string;
  bytes: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
};

const MAX_BYTES = 20_000_000;
const MAX_PIXELS = 24_000_000;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function App({ lang, ui }: AppProps) {
  const [file, setFile] = useState<File>();
  const [over, setOver] = useState(false);
  const [pixelSize, setPixelSize] = useState(8);
  const [palette, setPalette] = useState<PaletteId>('full');
  const [showGrid, setShowGrid] = useState(false);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');

  const paletteLabels: Record<PaletteId, string> = {
    full: ui.paletteFull,
    gameboy: ui.paletteGameboy,
    pico8: ui.palettePico8,
    grayscale4: ui.paletteGrayscale4,
    sunset8: ui.paletteSunset8,
  };

  useEffect(() => {
    setResult(undefined);
    setError('');
    if (!file) return;
    if (!ACCEPTED_TYPES.has(file.type) || file.size > MAX_BYTES) {
      setError(ui.errorFormat);
      return;
    }

    let cancelled = false;
    let outputUrl = '';

    const timer = setTimeout(async () => {
      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        if (cancelled) return;
        const { width, height } = bmp;
        if (width * height > MAX_PIXELS) {
          setError(ui.errorDimensions);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('2D context unavailable');

        ctx.drawImage(bmp, 0, 0, width, height);
        const srcData = ctx.getImageData(0, 0, width, height);
        const pixelated = pixelateImageData(srcData.data, width, height, {
          pixelSize,
          palette,
          showGrid,
        });
        const outData = ctx.createImageData(width, height);
        outData.data.set(pixelated);
        ctx.putImageData(outData, 0, 0);

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png'),
        );
        canvas.width = 0;
        if (cancelled) return;
        if (!blob) throw new Error('PNG encoding failed');

        const { cols, rows } = computePixelGrid(width, height, pixelSize);
        outputUrl = URL.createObjectURL(blob);
        setResult({
          url: outputUrl,
          bytes: blob.size,
          width,
          height,
          cols,
          rows,
        });
      } catch {
        if (!cancelled) setError(ui.errorDecode);
      } finally {
        bmp?.close();
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [file, pixelSize, palette, showGrid, ui.errorFormat, ui.errorDimensions, ui.errorDecode]);

  const baseName = file ? file.name.replace(/\.[^.]+$/, '') : 'pixel-art';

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
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  if (e.target.files?.length) setFile(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </span>
          </label>
          <span className="meta">{ui.formatsHint}</span>
        </div>

        <Range
          label={ui.pixelSize}
          min={2}
          max={48}
          value={pixelSize}
          unit={ui.pxUnit}
          onChange={setPixelSize}
        />

        <label>
          {ui.palette}
          <select value={palette} onChange={(e) => setPalette(e.target.value as PaletteId)}>
            <option value="full">{ui.paletteFull}</option>
            <option value="gameboy">{ui.paletteGameboy}</option>
            <option value="pico8">{ui.palettePico8}</option>
            <option value="grayscale4">{ui.paletteGrayscale4}</option>
            <option value="sunset8">{ui.paletteSunset8}</option>
          </select>
        </label>

        <div className="stack">
          <label className="check">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
            />
            <span>{ui.showGrid}</span>
          </label>
          {showGrid && pixelSize < 6 && <p className="meta">{ui.gridHint}</p>}
        </div>
      </div>

      <div className="stack panel" aria-live="polite">
        <h2>{ui.preview}</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : result && file ? (
          <>
            <div className="preview">
              <img
                src={result.url}
                alt={ui.outputAlt}
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <p className="meta">
              {result.cols} × {result.rows} {ui.blocksLabel} · {result.width} × {result.height}{' '}
              {ui.pxUnit.trim()}
            </p>
            <div className="row">
              <strong>
                {formatBytes(lang, file.size)} → {formatBytes(lang, result.bytes)}
              </strong>
              <span>{paletteLabels[palette]}</span>
            </div>
            <div className="actions">
              <a
                href={result.url}
                className="btn primary"
                download={`${baseName}-pixel-${palette}.png`}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadPng}
              </a>
              <button type="button" className="btn" onClick={() => setFile(undefined)}>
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
