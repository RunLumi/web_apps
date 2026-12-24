import { useEffect, useRef, useState } from 'react';
import { IconDownload, IconPhotoUp } from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  applyDuotonePixels,
  hexToRgb,
  MAX_CONTRAST,
  MAX_FILE_BYTES,
  MAX_INTENSITY,
  MAX_MEGAPIXELS,
  MIN_CONTRAST,
  MIN_INTENSITY,
  PRESET_IDS,
  PRESETS,
  type DuotonePresetId,
} from './filter';

type SourceImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

type Result = {
  url: string;
  bytes: number;
  width: number;
  height: number;
  /** Format of the encoded bytes, so the download name always matches them. */
  format: 'png' | 'jpeg';
};

const PRESET_LABEL_KEYS: Record<DuotonePresetId, string> = {
  bw: 'presetBw',
  sepia: 'presetSepia',
  cyanotype: 'presetCyanotype',
  emerald: 'presetEmerald',
  sunset: 'presetSunset',
  plum: 'presetPlum',
};

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function App({ lang, ui }: AppProps) {
  const [file, setFile] = useState<File>();
  const [over, setOver] = useState(false);
  const [shadowHex, setShadowHex] = useState(PRESETS.bw.shadow);
  const [highlightHex, setHighlightHex] = useState(PRESETS.bw.highlight);
  const [intensity, setIntensity] = useState(100);
  const [contrast, setContrast] = useState(PRESETS.bw.contrast);
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [source, setSource] = useState<SourceImage>();
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');
  const activeUrlRef = useRef('');

  const revokeActiveUrl = () => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = '';
    }
  };

  useEffect(() => {
    return () => {
      revokeActiveUrl();
    };
  }, []);

  useEffect(() => {
    setSource(undefined);
    setError('');
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_FILE_BYTES) {
      setError(ui.errorFormat);
      return;
    }

    let cancelled = false;
    (async () => {
      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        if (cancelled) return;
        if (bmp.width * bmp.height > MAX_MEGAPIXELS) throw new Error();

        const canvas = document.createElement('canvas');
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error();

        ctx.drawImage(bmp, 0, 0);
        const imageData = ctx.getImageData(0, 0, bmp.width, bmp.height);
        canvas.width = 0;

        if (!cancelled) {
          setSource({
            data: imageData.data,
            width: bmp.width,
            height: bmp.height,
          });
        }
      } catch {
        if (!cancelled) setError(ui.errorEncode);
      } finally {
        bmp?.close();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, ui.errorFormat, ui.errorEncode]);

  useEffect(() => {
    if (!source) {
      revokeActiveUrl();
      setResult(undefined);
      return;
    }

    const shadow = hexToRgb(shadowHex);
    const highlight = hexToRgb(highlightHex);
    if (!shadow || !highlight) return;
    setError('');

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const filtered = applyDuotonePixels(source.data, {
          shadow,
          highlight,
          intensity,
          contrast,
        });
        if (cancelled) return;

        const workCanvas = document.createElement('canvas');
        workCanvas.width = source.width;
        workCanvas.height = source.height;
        const workCtx = workCanvas.getContext('2d');
        if (!workCtx) throw new Error();

        const outImageData = workCtx.createImageData(source.width, source.height);
        outImageData.data.set(filtered);
        workCtx.putImageData(outImageData, 0, 0);

        const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
        let exportCanvas = workCanvas;

        if (format === 'jpeg') {
          exportCanvas = document.createElement('canvas');
          exportCanvas.width = source.width;
          exportCanvas.height = source.height;
          const exportCtx = exportCanvas.getContext('2d');
          if (!exportCtx) throw new Error();
          exportCtx.fillStyle = '#ffffff';
          exportCtx.fillRect(0, 0, source.width, source.height);
          exportCtx.drawImage(workCanvas, 0, 0);
          workCanvas.width = 0;
        }

        const blob = await new Promise<Blob | null>((resolve) =>
          exportCanvas.toBlob(resolve, mime, format === 'jpeg' ? 0.92 : undefined),
        );
        exportCanvas.width = 0;

        if (cancelled) return;
        if (!blob || blob.type !== mime) throw new Error();

        const nextUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(nextUrl);
          return;
        }

        revokeActiveUrl();
        activeUrlRef.current = nextUrl;
        setResult({
          url: nextUrl,
          bytes: blob.size,
          width: source.width,
          height: source.height,
          format,
        });
      } catch {
        if (!cancelled) setError(ui.errorEncode);
      }
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, shadowHex, highlightHex, intensity, contrast, format, ui.errorEncode]);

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
          <span className="meta">{ui.fileLimit}</span>
        </div>

        <div className="stack">
          <span>{ui.presets}</span>
          <div className="actions">
            {PRESET_IDS.map((id) => {
              const preset = PRESETS[id];
              const active =
                shadowHex.toLowerCase() === preset.shadow.toLowerCase() &&
                highlightHex.toLowerCase() === preset.highlight.toLowerCase() &&
                contrast === preset.contrast;
              return (
                <button
                  key={id}
                  type="button"
                  className={'btn' + (active ? ' primary' : '')}
                  aria-pressed={active}
                  onClick={() => {
                    setShadowHex(preset.shadow);
                    setHighlightHex(preset.highlight);
                    setContrast(preset.contrast);
                  }}
                >
                  {ui[PRESET_LABEL_KEYS[id]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.shadowColor}
            <input
              type="color"
              value={shadowHex}
              onChange={(e) => setShadowHex(e.target.value)}
            />
          </label>
          <label>
            {ui.highlightColor}
            <input
              type="color"
              value={highlightHex}
              onChange={(e) => setHighlightHex(e.target.value)}
            />
          </label>
        </div>

        <Range
          label={ui.intensity}
          min={MIN_INTENSITY}
          max={MAX_INTENSITY}
          value={intensity}
          unit="%"
          onChange={setIntensity}
        />

        <Range
          label={ui.contrast}
          min={MIN_CONTRAST}
          max={MAX_CONTRAST}
          value={contrast}
          unit="%"
          onChange={setContrast}
        />

        <label>
          {ui.output}
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value === 'jpeg' ? 'jpeg' : 'png')}
          >
            <option value="png">{ui.formatPng}</option>
            <option value="jpeg">{ui.formatJpeg}</option>
          </select>
        </label>
      </div>

      <div className="stack panel" aria-live="polite">
        <h2>{ui.preview}</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : result && file ? (
          <>
            <div className="preview">
              <img src={result.url} alt={ui.outputAlt} />
            </div>
            <div className="row">
              <span className="meta">
                {result.width} × {result.height} px
              </span>
              <strong>
                {formatBytes(lang, file.size)} → {formatBytes(lang, result.bytes)}
              </strong>
            </div>
            <div className="actions">
              <a
                href={result.url}
                className="btn primary"
                download={
                  file.name.replace(/\.[^.]+$/, '') +
                  '-duotone.' +
                  (result.format === 'jpeg' ? 'jpg' : 'png')
                }
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadImage}
              </a>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFile(undefined);
                  setError('');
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
