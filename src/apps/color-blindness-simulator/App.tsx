import { useEffect, useMemo, useRef, useState } from 'react';
import { IconDownload, IconPhotoUp, IconPlus, IconRestore, IconTrash } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatBytes } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzePalettePairs,
  CVD_MAP,
  CVD_TYPES,
  DEFAULT_PALETTE,
  formatCssPalette,
  isCvdType,
  isInvalidDraft,
  isValidHex,
  MAX_FILE_BYTES,
  MAX_MEGAPIXELS,
  MAX_PALETTE_COLORS,
  MIN_PALETTE_COLORS,
  nameFieldValue,
  normalizeHex,
  resultForType,
  simulateColorHex,
  simulateImageBuffer,
  type CvdType,
  type DistinctionStatus,
  type PaletteItem,
} from './cvd';

type TabId = 'palette' | 'photo';

type SourceImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  originalUrl: string;
};

type SimulatedResult = {
  url: string;
  type: CvdType;
  bytes: number;
  width: number;
  height: number;
};

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const NEW_COLOR_PRESETS = ['#9333ea', '#0d9488', '#db2777', '#4f46e5', '#65a30d', '#ea580c'];

function cloneDefaultPalette(): PaletteItem[] {
  return DEFAULT_PALETTE.map((item) => ({ ...item }));
}

export default function App({ lang, ui, common }: AppProps) {
  const [tab, setTab] = useState<TabId>('palette');
  const [cvdType, setCvdType] = useState<CvdType>('deuteranopia');

  // Palette state
  const [palette, setPalette] = useState<PaletteItem[]>(() => cloneDefaultPalette());
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});
  const [hexError, setHexError] = useState('');
  const nextIdRef = useRef(1);

  // Photo state
  const [file, setFile] = useState<File>();
  const [over, setOver] = useState(false);
  const [source, setSource] = useState<SourceImage>();
  const [storedResult, setSimResult] = useState<SimulatedResult>();
  // After a type change the old PNG must not be shown or saved under the new name.
  const simResult = resultForType(storedResult, cvdType);
  const [photoError, setPhotoError] = useState('');
  const [processing, setProcessing] = useState(false);
  const originalUrlRef = useRef('');
  const simulatedUrlRef = useRef('');

  const revokeOriginalUrl = () => {
    if (originalUrlRef.current) {
      URL.revokeObjectURL(originalUrlRef.current);
      originalUrlRef.current = '';
    }
  };

  const revokeSimulatedUrl = () => {
    if (simulatedUrlRef.current) {
      URL.revokeObjectURL(simulatedUrlRef.current);
      simulatedUrlRef.current = '';
    }
  };

  useEffect(() => {
    return () => {
      revokeOriginalUrl();
      revokeSimulatedUrl();
    };
  }, []);

  const fmt1 = useMemo(
    () => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [lang],
  );
  const fmtInt = useMemo(
    () => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }),
    [lang],
  );

  const activeCvd = CVD_MAP[cvdType];

  const resolveItemLabel = (item: PaletteItem): string => {
    if (item.name && item.name.trim().length > 0) return item.name.trim();
    if (item.labelKey && ui[item.labelKey]) return ui[item.labelKey];
    return ui.swatchCustom;
  };

  const statusLabel = (status: DistinctionStatus): string => {
    if (status === 'good') return ui.statusGood;
    if (status === 'caution') return ui.statusCaution;
    return ui.statusPoor;
  };

  const pairs = useMemo(() => analyzePalettePairs(palette, cvdType), [palette, cvdType]);

  const pairCounts = useMemo(() => {
    let caution = 0;
    let poor = 0;
    for (const pair of pairs) {
      if (pair.status === 'caution') caution++;
      else if (pair.status === 'poor') poor++;
    }
    return { caution, poor };
  }, [pairs]);

  const cssOutput = useMemo(
    () => formatCssPalette(palette, cvdType, resolveItemLabel),
    [palette, cvdType, ui],
  );

  // Decode uploaded image locally
  useEffect(() => {
    revokeOriginalUrl();
    revokeSimulatedUrl();
    setSource(undefined);
    setSimResult(undefined);
    setPhotoError('');
    setProcessing(false);
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_FILE_BYTES) {
      setPhotoError(ui.errorFormat);
      return;
    }

    let cancelled = false;
    setProcessing(true);

    (async () => {
      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        if (cancelled) return;
        if (bmp.width * bmp.height > MAX_MEGAPIXELS) throw new Error('megapixels');

        const canvas = document.createElement('canvas');
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('context');

        ctx.drawImage(bmp, 0, 0);
        const imageData = ctx.getImageData(0, 0, bmp.width, bmp.height);
        canvas.width = 0;

        const origUrl = URL.createObjectURL(file);
        if (cancelled) {
          URL.revokeObjectURL(origUrl);
          return;
        }
        originalUrlRef.current = origUrl;

        setSource({
          data: imageData.data,
          width: bmp.width,
          height: bmp.height,
          originalUrl: origUrl,
        });
      } catch {
        if (!cancelled) {
          setProcessing(false);
          setPhotoError(ui.errorEncode);
        }
      } finally {
        bmp?.close();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, ui.errorFormat, ui.errorEncode]);

  // Run CVD simulation on decoded photo
  useEffect(() => {
    if (!source) {
      revokeSimulatedUrl();
      setSimResult(undefined);
      return;
    }

    let cancelled = false;
    setProcessing(true);

    const timer = setTimeout(async () => {
      try {
        const simulated = simulateImageBuffer(source.data, cvdType, false);
        if (cancelled) return;

        const canvas = document.createElement('canvas');
        canvas.width = source.width;
        canvas.height = source.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('context');

        const outData = ctx.createImageData(source.width, source.height);
        outData.data.set(simulated);
        ctx.putImageData(outData, 0, 0);

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png'),
        );
        canvas.width = 0;

        if (cancelled) return;
        if (!blob) throw new Error('blob');

        const nextUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(nextUrl);
          return;
        }

        revokeSimulatedUrl();
        simulatedUrlRef.current = nextUrl;
        setSimResult({
          url: nextUrl,
          type: cvdType,
          bytes: blob.size,
          width: source.width,
          height: source.height,
        });
        setProcessing(false);
      } catch {
        if (!cancelled) {
          setProcessing(false);
          setPhotoError(ui.errorEncode);
        }
      }
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, cvdType, ui.errorEncode]);

  const handleHexChange = (id: string, value: string) => {
    setHexDrafts((prev) => ({ ...prev, [id]: value }));
    if (isValidHex(value)) {
      const normalized = normalizeHex(value)!;
      setHexError('');
      setPalette((prev) => prev.map((item) => (item.id === id ? { ...item, hex: normalized } : item)));
    } else {
      setHexError(ui.errorHex);
    }
  };

  const handlePickerChange = (id: string, value: string) => {
    const normalized = normalizeHex(value) ?? value;
    setHexError('');
    setHexDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setPalette((prev) => prev.map((item) => (item.id === id ? { ...item, hex: normalized } : item)));
  };

  const handleNameChange = (id: string, value: string) => {
    setPalette((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name: value, labelKey: undefined } : item)),
    );
  };

  const handleAddColor = () => {
    if (palette.length >= MAX_PALETTE_COLORS) return;
    const idx = nextIdRef.current++;
    const hex = NEW_COLOR_PRESETS[(palette.length + idx) % NEW_COLOR_PRESETS.length];
    setPalette((prev) => [
      ...prev,
      { id: `custom-${idx}`, hex, labelKey: 'swatchCustom', name: `${ui.swatchCustom} ${prev.length + 1}` },
    ]);
  };

  const handleRemoveColor = (id: string) => {
    if (palette.length <= MIN_PALETTE_COLORS) return;
    setPalette((prev) => prev.filter((item) => item.id !== id));
    setHexDrafts((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setHexError('');
  };

  const handleResetPalette = () => {
    setPalette(cloneDefaultPalette());
    setHexDrafts({});
    setHexError('');
  };

  const badgeStyle = (status: DistinctionStatus) => ({
    display: 'inline-block',
    padding: '0.15rem 0.55rem',
    borderRadius: '999px',
    fontSize: '0.82rem',
    fontWeight: 600,
    whiteSpace: 'nowrap' as const,
    border: '1px solid currentColor',
    color:
      status === 'good'
        ? 'var(--green, #15803d)'
        : status === 'caution'
          ? 'var(--amber, #b45309)'
          : 'var(--red, #b91c1c)',
  });

  const swatchBoxStyle = (hex: string) => ({
    width: '100%',
    minHeight: '3.25rem',
    borderRadius: '0.5rem',
    border: '1px solid var(--border, rgba(127,127,127,0.3))',
    backgroundColor: hex,
  });

  const miniSwatchStyle = (hex: string) => ({
    display: 'inline-block',
    width: '1.15rem',
    height: '1.15rem',
    borderRadius: '0.25rem',
    border: '1px solid var(--border, rgba(127,127,127,0.35))',
    backgroundColor: hex,
    verticalAlign: 'middle',
    flexShrink: 0,
  });

  return (
    <div className="stack">
      {/* Mode Tabs + Vision Selector */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" role="tablist" aria-label={ui.tabsLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'palette'}
              className={'btn' + (tab === 'palette' ? ' primary' : '')}
              onClick={() => setTab('palette')}
            >
              {ui.tabPalette}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'photo'}
              className={'btn' + (tab === 'photo' ? ' primary' : '')}
              onClick={() => setTab('photo')}
            >
              {ui.tabPhoto}
            </button>
          </div>

          <span className="meta">
            {ui.prevalenceLabel}: <strong>{ui[activeCvd.prevalenceKey]}</strong>
          </span>
        </div>

        <label>
          {ui.visionLabel}
          <select
            value={cvdType}
            onChange={(e) => {
              const v = e.target.value;
              if (isCvdType(v)) setCvdType(v);
            }}
          >
            {CVD_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {ui[item.labelKey]}
              </option>
            ))}
          </select>
        </label>

        <p className="meta" style={{ margin: 0 }}>
          {ui[activeCvd.descKey]}
        </p>
      </div>

      {/* Tab 1: Palette Checker */}
      {tab === 'palette' && (
        <div className="stack" role="tabpanel">
          <div className="split">
            {/* Palette editor */}
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.paletteHeading}</h2>
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={handleAddColor}
                    disabled={palette.length >= MAX_PALETTE_COLORS}
                  >
                    <IconPlus size={16} aria-hidden />
                    {ui.addColor}
                  </button>
                  <button type="button" className="btn" onClick={handleResetPalette}>
                    <IconRestore size={16} aria-hidden />
                    {ui.resetPalette}
                  </button>
                </div>
              </div>

              {hexError && <p role="alert">{hexError}</p>}

              <div className="stack">
                {palette.map((item) => {
                  const label = resolveItemLabel(item);
                  const draftValue = hexDrafts[item.id] ?? item.hex;
                  return (
                    <div
                      key={item.id}
                      className="row"
                      style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'flex-end' }}
                    >
                      <label style={{ width: '3.2rem', flexShrink: 0 }}>
                        <span className="meta">{ui.pickerLabel}</span>
                        <input
                          type="color"
                          aria-label={`${ui.pickerLabel}: ${label}`}
                          value={item.hex}
                          onChange={(e) => handlePickerChange(item.id, e.target.value)}
                          style={{ width: '100%', minHeight: '2.35rem', padding: '0.15rem' }}
                        />
                      </label>
                      <label style={{ flex: '1 1 7rem', minWidth: 0 }}>
                        <span className="meta">{ui.colorNameLabel}</span>
                        <input
                          type="text"
                          value={nameFieldValue(item, label)}
                          maxLength={24}
                          onChange={(e) => handleNameChange(item.id, e.target.value)}
                        />
                      </label>
                      <label style={{ flex: '0 1 6.5rem', minWidth: 0 }}>
                        <span className="meta">{ui.hexLabel}</span>
                        <input
                          type="text"
                          dir="ltr"
                          value={draftValue}
                          maxLength={7}
                          aria-invalid={isInvalidDraft(hexDrafts[item.id])}
                          onChange={(e) => handleHexChange(item.id, e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeColor}: ${label}`}
                        disabled={palette.length <= MIN_PALETTE_COLORS}
                        onClick={() => handleRemoveColor(item.id)}
                      >
                        <IconTrash size={16} aria-hidden />
                      </button>
                    </div>
                  );
                })}
              </div>

              <span className="meta">{ui.maxColorsNote}</span>
            </div>

            {/* Side-by-side Swatch Preview */}
            <div className="panel stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <h2 style={{ margin: 0 }}>{ui.originalLabel}</h2>
                  <div className="stack">
                    {palette.map((item) => {
                      const label = resolveItemLabel(item);
                      return (
                        <div key={`orig-${item.id}`} className="stack" style={{ gap: '0.25rem' }}>
                          <div
                            role="img"
                            aria-label={`${ui.originalLabel} ${ui.swatchAlt} ${label} ${item.hex}`}
                            style={swatchBoxStyle(item.hex)}
                          />
                          <div className="row" style={{ fontSize: '0.88rem' }}>
                            <span>{label}</span>
                            <code dir="ltr">{item.hex}</code>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="stack">
                  <h2 style={{ margin: 0 }}>{ui.simulatedLabel}</h2>
                  <div className="stack">
                    {palette.map((item) => {
                      const label = resolveItemLabel(item);
                      const simHex = simulateColorHex(item.hex, cvdType);
                      return (
                        <div key={`sim-${item.id}`} className="stack" style={{ gap: '0.25rem' }}>
                          <div
                            role="img"
                            aria-label={`${ui.simulatedLabel} ${ui.swatchAlt} ${label} ${simHex}`}
                            style={swatchBoxStyle(simHex)}
                          />
                          <div className="row" style={{ fontSize: '0.88rem' }}>
                            <span>{label}</span>
                            <code dir="ltr">{simHex}</code>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pair Distinction Table */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h2 style={{ margin: 0 }}>{ui.pairsHeading}</h2>
              <div className="actions" style={{ gap: '0.75rem' }}>
                {pairCounts.poor === 0 && pairCounts.caution === 0 ? (
                  <span style={badgeStyle('good')}>{ui.summaryDistinct}</span>
                ) : (
                  <>
                    {pairCounts.poor > 0 && (
                      <span style={badgeStyle('poor')}>
                        {ui.summaryLow}: {fmtInt.format(pairCounts.poor)}
                      </span>
                    )}
                    {pairCounts.caution > 0 && (
                      <span style={badgeStyle('caution')}>
                        {ui.summaryCaution}: {fmtInt.format(pairCounts.caution)}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPair}</th>
                    <th>{ui.colOriginal}</th>
                    <th>{ui.colSimulated}</th>
                    <th>{ui.colDeltaE}</th>
                    <th>{ui.colRetained}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((pair) => {
                    const labelA = resolveItemLabel(pair.a);
                    const labelB = resolveItemLabel(pair.b);
                    return (
                      <tr key={pair.id}>
                        <td>
                          {labelA} / {labelB}
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                            <span
                              role="img"
                              aria-label={`${ui.originalLabel} ${labelA} ${pair.a.hex}`}
                              style={miniSwatchStyle(pair.a.hex)}
                            />
                            <span
                              role="img"
                              aria-label={`${ui.originalLabel} ${labelB} ${pair.b.hex}`}
                              style={miniSwatchStyle(pair.b.hex)}
                            />
                          </span>
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                            <span
                              role="img"
                              aria-label={`${ui.simulatedLabel} ${labelA} ${pair.simulatedHexA}`}
                              style={miniSwatchStyle(pair.simulatedHexA)}
                            />
                            <span
                              role="img"
                              aria-label={`${ui.simulatedLabel} ${labelB} ${pair.simulatedHexB}`}
                              style={miniSwatchStyle(pair.simulatedHexB)}
                            />
                          </span>
                        </td>
                        <td dir="ltr">
                          {fmt1.format(pair.originalDeltaE)} → {fmt1.format(pair.simulatedDeltaE)}
                        </td>
                        <td dir="ltr">{fmtInt.format(pair.retentionPct)}%</td>
                        <td>
                          <span style={badgeStyle(pair.status)}>{statusLabel(pair.status)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.distinctionNote}
            </p>
          </div>

          {/* Copyable CSS custom properties */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0 }}>{ui.cssOutputLabel}</h3>
              <Copy text={cssOutput} common={common}>
                {ui.copyCss}
              </Copy>
            </div>
            <pre className="output" dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
              {cssOutput}
            </pre>
          </div>
        </div>
      )}

      {/* Tab 2: Local Photo Simulator */}
      {tab === 'photo' && (
        <div className="stack" role="tabpanel">
          <div className="panel stack">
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
              <span className="meta">{ui.privacyBadge}</span>
            </div>

            {photoError && <p role="alert">{photoError}</p>}

            {!photoError && source && (
              <div className="stack" aria-live="polite">
                <div className="pair">
                  <div className="stack">
                    <h3 style={{ margin: 0 }}>{ui.originalLabel}</h3>
                    <div className="preview">
                      <img src={source.originalUrl} alt={ui.originalAlt} />
                    </div>
                  </div>
                  <div className="stack">
                    <h3 style={{ margin: 0 }}>
                      {ui.simulatedLabel}: {ui[activeCvd.labelKey]}
                    </h3>
                    <div className="preview">
                      {simResult ? (
                        <img src={simResult.url} alt={ui.simulatedAlt} />
                      ) : (
                        <p>{ui.processing}</p>
                      )}
                    </div>
                  </div>
                </div>

                {simResult && file && (
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                    <span className="meta">
                      {ui.dimensionsLabel}: {simResult.width} × {simResult.height} ·{' '}
                      {formatBytes(lang, simResult.bytes)}
                    </span>
                    <div className="actions">
                      <a
                        href={simResult.url}
                        className="btn primary"
                        download={
                          file.name.replace(/\.[^.]+$/, '') + '-' + cvdType + '.png'
                        }
                      >
                        <IconDownload size={18} aria-hidden />
                        {ui.downloadPng}
                      </a>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setFile(undefined);
                          setPhotoError('');
                        }}
                      >
                        {ui.clearPhoto}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {!photoError && !source && !processing && (
              <p className="meta" style={{ margin: 0, textAlign: 'center' }}>
                {ui.emptyPhotoPrompt}
              </p>
            )}

            {!photoError && !source && processing && (
              <p className="meta" style={{ margin: 0, textAlign: 'center' }}>
                {ui.processing}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Educational non-diagnostic disclaimer */}
      <div className="panel stack" style={{ gap: '0.35rem' }}>
        <strong style={{ fontSize: '0.92rem' }}>{ui.disclaimerTitle}</strong>
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimerBody}
        </p>
      </div>
    </div>
  );
}
