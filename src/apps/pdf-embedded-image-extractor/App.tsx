import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconBraces,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconCopy,
  IconDownload,
  IconEye,
  IconFileTypePdf,
  IconFileUpload,
  IconInfoCircle,
  IconMaximize,
  IconPhoto,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildSamplePdfWithImages,
  buildStoredZip,
  extractImagesFromPdf,
  filterExtractedAssets,
  formatManifestCsv,
  formatManifestJson,
  LARGE_FILE_THRESHOLD_BYTES,
  PdfImageExtractError,
  sanitizeBaseFilename,
  type AssetFilterKind,
  type ExtractedImageAsset,
  type GalleryFilterOptions,
  type PdfImageExtractionResult,
} from './imageExtractor';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  if (bytes < 1024) return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${units.b}`;
  if (bytes < 1024 * 1024) {
    return `${formatNumber(lang, bytes / 1024, { maximumFractionDigits: 1 })} ${units.kb}`;
  }
  return `${formatNumber(lang, bytes / (1024 * 1024), { maximumFractionDigits: 2 })} ${units.mb}`;
}

function isLikelyPdfFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return mime === 'application/pdf' || name.endsWith('.pdf');
}

function mapExtractError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfImageExtractError) {
    if (err.code === 'empty') return ui.errorEmpty;
    if (err.code === 'tooLarge') return ui.errorTooLarge;
    if (err.code === 'notPdf') return ui.errorNotPdf;
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorGeneric;
}

async function runStreamTransform(
  input: Uint8Array,
  stream: TransformStream<Uint8Array, Uint8Array>,
): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const writePromise = writer
    .write(new Uint8Array(input))
    .then(() => writer.close());

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    await writePromise;
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function inflateInBrowser(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream unavailable');
  }
  try {
    const stream = new DecompressionStream('deflate') as unknown as TransformStream<
      Uint8Array,
      Uint8Array
    >;
    return await runStreamTransform(compressed, stream);
  } catch {
    const rawStream = new DecompressionStream('deflate-raw') as unknown as TransformStream<
      Uint8Array,
      Uint8Array
    >;
    return await runStreamTransform(compressed, rawStream);
  }
}

async function deflateInBrowser(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('CompressionStream unavailable');
  }
  const stream = new CompressionStream('deflate') as unknown as TransformStream<
    Uint8Array,
    Uint8Array
  >;
  return await runStreamTransform(raw, stream);
}

function triggerBinaryDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function triggerTextDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

const DEFAULT_FILTERS: GalleryFilterOptions = {
  format: 'all',
  minWidth: 0,
  hideTiny: false,
  hideDuplicates: false,
};

const CHECKERBOARD_BG =
  'repeating-conic-gradient(rgba(148,163,184,0.22) 0% 25%, transparent 0% 50%) 50% / 16px 16px';

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [result, setResult] = useState<PdfImageExtractionResult | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'scanning' | 'sample' | 'zipping'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [filters, setFilters] = useState<GalleryFilterOptions>(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [actualSize, setActualSize] = useState<boolean>(false);
  const [copiedFp, setCopiedFp] = useState<boolean>(false);

  // Build and revoke preview object URLs whenever result changes
  const previewUrls = useMemo(() => {
    const map = new Map<string, string>();
    if (!result) return map;
    for (const asset of result.assets) {
      if (asset.status === 'extracted' && asset.bytes.length > 0) {
        const blob = new Blob([new Uint8Array(asset.bytes)], { type: asset.mimeType });
        map.set(asset.id, URL.createObjectURL(blob));
      }
    }
    return map;
  }, [result]);

  useEffect(() => {
    return () => {
      for (const blobUrl of previewUrls.values()) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [previewUrls]);

  const maxAssetWidth = useMemo(() => {
    if (!result || result.assets.length === 0) return 512;
    const widths: number[] = result.assets.map((a) => a.width);
    const top = Math.max(...widths, 64);
    return Math.ceil(top / 16) * 16;
  }, [result]);

  const visibleAssets: ExtractedImageAsset[] = useMemo(() => {
    if (!result) return [];
    return filterExtractedAssets(result.assets, filters);
  }, [result, filters]);

  const visibleSelectedAssets: ExtractedImageAsset[] = useMemo(() => {
    return visibleAssets.filter((a) => selectedIds.has(a.id) && a.status === 'extracted');
  }, [visibleAssets, selectedIds]);

  const selectedZipBytes = useMemo(() => {
    const sizes: number[] = visibleSelectedAssets.map((a) => a.outputByteSize);
    return sizes.reduce((acc, n) => acc + n, 0);
  }, [visibleSelectedAssets]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxId) return -1;
    return visibleAssets.findIndex((a) => a.id === lightboxId);
  }, [lightboxId, visibleAssets]);

  const lightboxAsset: ExtractedImageAsset | null =
    lightboxIndex >= 0 ? visibleAssets[lightboxIndex] : null;

  useEffect(() => {
    if (!lightboxId) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxId(null);
      } else if (event.key === 'ArrowRight' && visibleAssets.length > 1) {
        const nextIdx = (Math.max(0, lightboxIndex) + 1) % visibleAssets.length;
        setLightboxId(visibleAssets[nextIdx].id);
        setActualSize(false);
        setCopiedFp(false);
      } else if (event.key === 'ArrowLeft' && visibleAssets.length > 1) {
        const prevIdx =
          (Math.max(0, lightboxIndex) - 1 + visibleAssets.length) % visibleAssets.length;
        setLightboxId(visibleAssets[prevIdx].id);
        setActualSize(false);
        setCopiedFp(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxId, lightboxIndex, visibleAssets]);

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const processPdfBytes = useCallback(
    async (bytes: Uint8Array, filename: string, isSample: boolean) => {
      setErrorMessage('');
      setStatusMessage('');
      setLightboxId(null);
      setActualSize(false);
      setCopiedFp(false);
      setBusyMode(isSample ? 'sample' : 'scanning');

      try {
        const extracted = await extractImagesFromPdf(bytes, {
          filename,
          inflate: inflateInBrowser,
          deflate: deflateInBrowser,
        });
        setResult(extracted);
        setFilters(DEFAULT_FILTERS);

        // Pre-select all unique extractable images by default
        const initialSelection = new Set<string>();
        for (const asset of extracted.assets) {
          if (asset.status === 'extracted' && !asset.isDuplicate) {
            initialSelection.add(asset.id);
          }
        }
        setSelectedIds(initialSelection);

        if (extracted.summary.totalFound === 0) {
          setStatusMessage(
            formatTemplate(ui.statusNoImagesFound, {
              filename: extracted.filename,
              pages: formatNumber(lang, extracted.summary.pageCount),
            }),
          );
        } else if (isSample) {
          setStatusMessage(
            formatTemplate(ui.statusSampleLoaded, {
              filename: extracted.filename,
              total: formatNumber(lang, extracted.summary.totalFound),
              unique: formatNumber(lang, extracted.summary.uniqueCount),
              dups: formatNumber(lang, extracted.summary.duplicatesSkipped),
            }),
          );
        } else {
          setStatusMessage(
            formatTemplate(ui.statusUploadLoaded, {
              filename: extracted.filename,
              pages: formatNumber(lang, extracted.summary.pageCount),
              total: formatNumber(lang, extracted.summary.totalFound),
              unique: formatNumber(lang, extracted.summary.uniqueCount),
            }),
          );
        }
      } catch (err) {
        setErrorMessage(mapExtractError(err, ui));
      } finally {
        setBusyMode('idle');
      }
    },
    [lang, ui],
  );

  const handleFileSelected = async (file: File) => {
    setErrorMessage('');
    if (!isLikelyPdfFile(file)) {
      setErrorMessage(ui.errorNotPdf);
      return;
    }
    const buf = await file.arrayBuffer();
    await processPdfBytes(new Uint8Array(buf), file.name, false);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void handleFileSelected(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFileSelected(file);
  };

  const handleLoadSample = async () => {
    setErrorMessage('');
    setBusyMode('sample');
    try {
      const sample = await buildSamplePdfWithImages(deflateInBrowser);
      await processPdfBytes(sample.bytes, sample.filename, true);
    } catch (err) {
      setErrorMessage(mapExtractError(err, ui));
      setBusyMode('idle');
    }
  };

  const handleClear = () => {
    setResult(null);
    setSelectedIds(new Set());
    setFilters(DEFAULT_FILTERS);
    setLightboxId(null);
    setActualSize(false);
    setErrorMessage('');
    setStatusMessage('');
  };

  const toggleAssetSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const asset of visibleAssets) {
        if (asset.status === 'extracted') next.add(asset.id);
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleDownloadSingle = (asset: ExtractedImageAsset) => {
    if (asset.status !== 'extracted' || asset.bytes.length === 0) return;
    triggerBinaryDownload(asset.bytes, asset.filename, asset.mimeType);
    setStatusMessage(formatTemplate(ui.statusExportedSingle, { filename: asset.filename }));
  };

  const handleDownloadZip = () => {
    if (!result) return;
    if (visibleSelectedAssets.length === 0) {
      setErrorMessage(ui.errorNoExtractable);
      return;
    }
    setErrorMessage('');
    setBusyMode('zipping');
    try {
      const zipBytes = buildStoredZip(
        visibleSelectedAssets.map((a) => ({ name: a.filename, data: a.bytes })),
      );
      const zipName = `${sanitizeBaseFilename(result.filename)}-images.zip`;
      triggerBinaryDownload(zipBytes, zipName, 'application/zip');
      setStatusMessage(
        formatTemplate(ui.statusExportedZip, {
          filename: zipName,
          count: formatNumber(lang, visibleSelectedAssets.length),
          size: formatFileSize(zipBytes.length, lang, sizeUnits),
        }),
      );
    } finally {
      setBusyMode('idle');
    }
  };

  const handleExportCsv = () => {
    if (!result) return;
    const csv = formatManifestCsv(result.assets, {
      index: ui.csvColIndex,
      filename: ui.csvColFilename,
      objectId: ui.csvColObjectId,
      format: ui.csvColFormat,
      status: ui.csvColStatus,
      width: ui.csvColWidth,
      height: ui.csvColHeight,
      colorSpace: ui.csvColColorSpace,
      bitsPerComponent: ui.csvColBpc,
      filters: ui.csvColFilters,
      extractionMode: ui.csvColMode,
      embeddedBytes: ui.csvColEmbeddedBytes,
      outputBytes: ui.csvColOutputBytes,
      pages: ui.csvColPages,
      duplicate: ui.csvColDuplicate,
      duplicateOf: ui.csvColDuplicateOf,
      fingerprint: ui.csvColFingerprint,
    });
    const filename = `${sanitizeBaseFilename(result.filename)}-image-manifest.csv`;
    triggerTextDownload(csv, filename, 'text/csv');
    setStatusMessage(formatTemplate(ui.statusExportedManifest, { filename }));
  };

  const handleExportJson = () => {
    if (!result) return;
    const json = formatManifestJson(result);
    const filename = `${sanitizeBaseFilename(result.filename)}-image-manifest.json`;
    triggerTextDownload(json, filename, 'application/json');
    setStatusMessage(formatTemplate(ui.statusExportedManifest, { filename }));
  };

  const formatPills: Array<{ id: AssetFilterKind; label: string; count: number }> = result
    ? [
        { id: 'all', label: ui.filterAll, count: result.summary.totalFound },
        { id: 'jpeg', label: ui.filterJpeg, count: result.summary.formatCounts.jpeg },
        { id: 'png', label: ui.filterPng, count: result.summary.formatCounts.png },
        { id: 'jp2', label: ui.filterJp2, count: result.summary.formatCounts.jp2 },
        {
          id: 'unsupported',
          label: ui.filterUnsupported,
          count: result.summary.formatCounts.unsupported,
        },
      ]
    : [];

  const duplicateFraction =
    result && result.summary.totalFound > 0
      ? result.summary.duplicatesSkipped / result.summary.totalFound
      : 0;

  const isLargeFile = Boolean(result && result.pdfByteSize >= LARGE_FILE_THRESHOLD_BYTES);

  const badgeStyle = (bg: string, color: string): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    padding: '0.16rem 0.45rem',
    borderRadius: '999px',
    fontSize: '0.74rem',
    fontWeight: 600,
    background: bg,
    color,
    whiteSpace: 'nowrap',
  });

  return (
    <div dir={dir} className="stack" style={{ gap: '1.1rem' }}>
      {/* Source Dropzone Panel */}
      <section className="panel stack">
        <div
          className="row"
          style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconFileTypePdf size={20} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.sourceSectionTitle}</h2>
          </div>
          {result && (
            <button type="button" className="btn" onClick={handleClear}>
              <IconTrash size={16} aria-hidden />
              {ui.removeFile}
            </button>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          style={{
            border: isDragging
              ? '2px dashed var(--accent, #0d9488)'
              : '2px dashed rgba(100, 116, 139, 0.38)',
            borderRadius: '0.85rem',
            padding: '1.35rem 1rem',
            textAlign: 'center',
            background: isDragging ? 'rgba(13, 148, 136, 0.08)' : 'transparent',
            transition: 'border-color 150ms ease, background 150ms ease',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            aria-label={ui.uploadLabel}
            onChange={handleInputChange}
            style={{ display: 'none' }}
          />
          <div className="stack" style={{ alignItems: 'center', gap: '0.6rem' }}>
            <IconFileUpload size={28} aria-hidden style={{ opacity: 0.78 }} />
            <strong>{ui.uploadLabel}</strong>
            <span className="meta" style={{ fontSize: '0.88rem' }}>
              {ui.dropHint}
            </span>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={busyMode !== 'idle'}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {busyMode === 'scanning' ? ui.scanningPdf : ui.chooseFile}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busyMode !== 'idle'}
                onClick={() => void handleLoadSample()}
              >
                <IconSparkles size={18} aria-hidden />
                {busyMode === 'sample' ? ui.generatingSample : ui.loadSampleBtn}
              </button>
            </div>
          </div>
        </div>

        {result && (
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <strong dir="ltr" style={{ overflowWrap: 'anywhere', fontSize: '0.94rem' }}>
              {result.filename}
            </strong>
            <span className="meta" style={{ fontSize: '0.85rem' }}>
              {formatTemplate(ui.fileMetaPages, {
                count: formatNumber(lang, result.summary.pageCount),
              })}{' '}
              · {formatFileSize(result.pdfByteSize, lang, sizeUnits)}
            </span>
          </div>
        )}

        {isLargeFile && (
          <div
            role="status"
            className="row"
            style={{
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.65rem 0.75rem',
              borderRadius: '0.6rem',
              background: 'rgba(245, 158, 11, 0.12)',
              fontSize: '0.88rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{ui.largeFileWarning}</span>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="row"
            style={{
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.65rem 0.75rem',
              borderRadius: '0.6rem',
              background: 'rgba(16, 185, 129, 0.1)',
              fontSize: '0.88rem',
            }}
          >
            <IconCircleCheck size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="row"
            style={{
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.7rem 0.8rem',
              borderRadius: '0.6rem',
              background: 'rgba(225, 29, 72, 0.11)',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{errorMessage}</span>
          </div>
        )}
      </section>

      {/* Empty State before any PDF is loaded */}
      {!result && (
        <section
          className="panel stack"
          style={{
            alignItems: 'center',
            textAlign: 'center',
            padding: '2rem 1.25rem',
            gap: '0.65rem',
          }}
        >
          <IconPhoto size={36} aria-hidden style={{ opacity: 0.65 }} />
          <strong style={{ fontSize: '1.05rem' }}>{ui.emptyStateTitle}</strong>
          <span className="meta" style={{ maxWidth: '58ch', fontSize: '0.92rem' }}>
            {ui.emptyStateBody}
          </span>
        </section>
      )}

      {/* Results Area */}
      {result && (
        <>
          {/* KPI Cards */}
          <section className="panel stack" aria-label={ui.kpiSectionTitle}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.kpiTotalImages}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.summary.totalFound)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiUniqueAssets}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.summary.uniqueCount)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiEmbeddedSize}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatFileSize(result.summary.totalEmbeddedBytes, lang, sizeUnits)}
                </strong>
                <span className="meta" style={{ fontSize: '0.76rem' }}>
                  {formatTemplate(ui.kpiUniqueOutputMeta, {
                    size: formatFileSize(result.summary.uniqueOutputBytes, lang, sizeUnits),
                  })}
                </span>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiDuplicatesSkipped}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, result.summary.duplicatesSkipped)}
                </strong>
                <span className="meta" style={{ fontSize: '0.76rem' }}>
                  {formatTemplate(ui.kpiDuplicateShare, {
                    percent: formatPercent(lang, duplicateFraction),
                  })}
                </span>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiFormatBreakdown}</span>
                <strong style={{ fontSize: '0.95rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.kpiFormatSummary, {
                    jpeg: formatNumber(lang, result.summary.formatCounts.jpeg),
                    png: formatNumber(lang, result.summary.formatCounts.png),
                    jp2: formatNumber(lang, result.summary.formatCounts.jp2),
                  })}
                </strong>
                {result.summary.formatCounts.unsupported > 0 && (
                  <span className="meta" style={{ fontSize: '0.76rem' }}>
                    {formatTemplate(ui.kpiFormatUnsupported, {
                      count: formatNumber(lang, result.summary.formatCounts.unsupported),
                    })}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Filter & Batch Export Bar */}
          {result.summary.totalFound > 0 && (
            <section className="panel stack" style={{ gap: '0.9rem' }}>
              <div
                className="row"
                style={{
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
                  <IconAdjustments size={19} aria-hidden />
                  <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.filterSectionTitle}</h2>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.filterResetBtn}
                </button>
              </div>

              {/* Format filter pills */}
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                {formatPills.map((pill) => {
                  const active = filters.format === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => setFilters((prev) => ({ ...prev, format: pill.id }))}
                    >
                      {pill.label}{' '}
                      <span style={{ opacity: 0.8, fontVariantNumeric: 'tabular-nums' }}>
                        ({formatNumber(lang, pill.count)})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Min width slider & toggles */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '0.9rem',
                  alignItems: 'center',
                }}
              >
                <Range
                  label={ui.filterMinWidthLabel}
                  value={filters.minWidth}
                  min={0}
                  max={maxAssetWidth}
                  step={16}
                  unit={` ${ui.unitPx}`}
                  onChange={(val) => setFilters((prev) => ({ ...prev, minWidth: val }))}
                />

                <div className="stack" style={{ gap: '0.45rem' }}>
                  <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={filters.hideTiny}
                      onChange={(e) =>
                        setFilters((prev) => ({ ...prev, hideTiny: e.target.checked }))
                      }
                    />
                    <span style={{ fontSize: '0.92rem' }}>{ui.filterHideTiny}</span>
                  </label>
                  <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={filters.hideDuplicates}
                      onChange={(e) =>
                        setFilters((prev) => ({ ...prev, hideDuplicates: e.target.checked }))
                      }
                    />
                    <span style={{ fontSize: '0.92rem' }}>{ui.filterHideDuplicates}</span>
                  </label>
                </div>
              </div>

              {/* Selection + Export Actions */}
              <div
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.65rem',
                  paddingTop: '0.5rem',
                  borderTop: '1px solid rgba(148, 163, 184, 0.25)',
                }}
              >
                <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                  <button type="button" className="btn" onClick={handleSelectAllVisible}>
                    <IconCheck size={16} aria-hidden />
                    {ui.selectAllBtn}
                  </button>
                  <button type="button" className="btn" onClick={handleClearSelection}>
                    {ui.selectNoneBtn}
                  </button>
                  <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.selectionCount, {
                      selected: formatNumber(lang, visibleSelectedAssets.length),
                      visible: formatNumber(lang, visibleAssets.length),
                    })}
                    {visibleSelectedAssets.length > 0
                      ? ` · ${formatFileSize(selectedZipBytes, lang, sizeUnits)}`
                      : ''}
                  </span>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleExportCsv}
                  >
                    <IconTable size={16} aria-hidden />
                    {ui.exportCsvBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleExportJson}
                  >
                    <IconBraces size={16} aria-hidden />
                    {ui.exportJsonBtn}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={visibleSelectedAssets.length === 0 || busyMode !== 'idle'}
                    onClick={handleDownloadZip}
                  >
                    <IconDownload size={17} aria-hidden />
                    {busyMode === 'zipping' ? ui.downloadZipBusy : ui.downloadZipBtn}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Gallery Grid */}
          <section className="panel stack" style={{ gap: '0.9rem' }}>
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                <IconPhoto size={20} aria-hidden />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.gallerySectionTitle}</h2>
              </div>
              <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.galleryShowingMeta, {
                  shown: formatNumber(lang, visibleAssets.length),
                  total: formatNumber(lang, result.summary.totalFound),
                })}
              </span>
            </div>

            {visibleAssets.length === 0 ? (
              <div
                className="row"
                style={{
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '1.25rem',
                  borderRadius: '0.7rem',
                  background: 'rgba(148, 163, 184, 0.1)',
                }}
              >
                <IconInfoCircle size={18} aria-hidden />
                <span className="meta">
                  {result.summary.totalFound === 0
                    ? formatTemplate(ui.statusNoImagesFound, {
                        filename: result.filename,
                        pages: formatNumber(lang, result.summary.pageCount),
                      })
                    : ui.galleryEmptyFiltered}
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                  gap: '0.9rem',
                }}
              >
                {visibleAssets.map((asset) => {
                  const previewUrl = previewUrls.get(asset.id);
                  const isSelected = selectedIds.has(asset.id);
                  const isExtractable = asset.status === 'extracted';
                  const pagesText =
                    asset.pages.length > 0
                      ? formatTemplate(ui.badgePagePrefix, { pages: asset.pages.join(', ') })
                      : ui.badgeNoPageRef;
                  const groupPagesText = asset.duplicateGroupPages.join(', ');

                  return (
                    <article
                      key={asset.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        borderRadius: '0.8rem',
                        border: isSelected
                          ? '1.5px solid var(--accent, #0d9488)'
                          : '1px solid rgba(148, 163, 184, 0.3)',
                        overflow: 'hidden',
                        background: 'rgba(148, 163, 184, 0.04)',
                      }}
                    >
                      {/* Checkerboard Preview Area */}
                      <div
                        style={{
                          position: 'relative',
                          height: '156px',
                          background: CHECKERBOARD_BG,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.6rem',
                          borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
                        }}
                      >
                        <label
                          style={{
                            position: 'absolute',
                            top: '0.45rem',
                            insetInlineStart: '0.45rem',
                            background: 'rgba(15, 23, 42, 0.72)',
                            borderRadius: '0.4rem',
                            padding: '0.2rem 0.3rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            cursor: isExtractable ? 'pointer' : 'not-allowed',
                          }}
                        >
                          <input
                            type="checkbox"
                            disabled={!isExtractable}
                            checked={isExtractable && isSelected}
                            aria-label={formatTemplate(ui.selectImageAria, {
                              filename: asset.filename,
                            })}
                            onChange={() => toggleAssetSelection(asset.id)}
                          />
                        </label>

                        <span
                          dir="ltr"
                          style={{
                            position: 'absolute',
                            top: '0.45rem',
                            insetInlineEnd: '0.45rem',
                            ...badgeStyle(
                              asset.format === 'jpeg'
                                ? 'rgba(217, 119, 6, 0.9)'
                                : asset.format === 'png'
                                  ? 'rgba(13, 148, 136, 0.9)'
                                  : asset.format === 'jp2'
                                    ? 'rgba(79, 70, 229, 0.9)'
                                    : 'rgba(100, 116, 139, 0.9)',
                              '#ffffff',
                            ),
                          }}
                        >
                          {asset.format === 'unsupported'
                            ? ui.badgeUnsupported
                            : asset.format.toUpperCase()}
                        </span>

                        {previewUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxId(asset.id);
                              setActualSize(false);
                              setCopiedFp(false);
                            }}
                            aria-label={ui.actionInspect}
                            style={{
                              border: 0,
                              padding: 0,
                              margin: 0,
                              background: 'transparent',
                              cursor: 'zoom-in',
                              maxWidth: '100%',
                              maxHeight: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={previewUrl}
                              alt={asset.filename}
                              style={{
                                maxWidth: '100%',
                                maxHeight: '132px',
                                objectFit: 'contain',
                                borderRadius: '0.25rem',
                                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.14)',
                              }}
                            />
                          </button>
                        ) : (
                          <div
                            className="stack"
                            style={{ alignItems: 'center', textAlign: 'center', gap: '0.3rem', padding: '0.5rem' }}
                          >
                            <IconAlertTriangle size={24} aria-hidden style={{ opacity: 0.7 }} />
                            <span className="meta" style={{ fontSize: '0.76rem' }}>
                              {asset.status === 'unsupported'
                                ? ui.previewUnsupportedNote
                                : ui.previewErrorNote}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Metadata Body */}
                      <div className="stack" style={{ padding: '0.7rem', gap: '0.45rem', flex: 1 }}>
                        <strong
                          dir="ltr"
                          style={{
                            fontSize: '0.84rem',
                            overflowWrap: 'anywhere',
                            lineHeight: 1.3,
                          }}
                        >
                          {asset.name}
                        </strong>

                        <div className="row" style={{ flexWrap: 'wrap', gap: '0.3rem' }}>
                          <span dir="ltr" style={badgeStyle('rgba(100, 116, 139, 0.16)', 'inherit')}>
                            {formatNumber(lang, asset.width)} × {formatNumber(lang, asset.height)}{' '}
                            {ui.unitPx}
                          </span>
                          <span dir="ltr" style={badgeStyle('rgba(100, 116, 139, 0.16)', 'inherit')}>
                            {asset.colorSpace}
                          </span>
                          <span dir="ltr" style={badgeStyle('rgba(100, 116, 139, 0.16)', 'inherit')}>
                            {asset.bitsPerComponent} {ui.unitBpc}
                          </span>
                          {asset.filters.length > 0 && (
                            <span dir="ltr" style={badgeStyle('rgba(59, 130, 246, 0.15)', 'inherit')}>
                              {asset.filters.join('→')}
                              {asset.predictor > 1 ? ` · ${formatTemplate(ui.badgePredictor, { predictor: asset.predictor })}` : ''}
                            </span>
                          )}
                        </div>

                        <div className="row" style={{ flexWrap: 'wrap', gap: '0.3rem' }}>
                          {asset.extractionMode === 'lossless-stream' && (
                            <span style={badgeStyle('rgba(16, 185, 129, 0.15)', 'inherit')}>
                              {ui.badgeLosslessRaw}
                            </span>
                          )}
                          {asset.extractionMode === 'decoded-png' && (
                            <span style={badgeStyle('rgba(13, 148, 136, 0.15)', 'inherit')}>
                              {ui.badgeDecodedPng}
                            </span>
                          )}
                          {asset.hasAlpha && (
                            <span style={badgeStyle('rgba(139, 92, 246, 0.16)', 'inherit')}>
                              {ui.badgeAlphaSmask}
                            </span>
                          )}
                          {asset.isDuplicate && (
                            <span style={badgeStyle('rgba(245, 158, 11, 0.2)', 'inherit')}>
                              {ui.badgeDuplicate}
                            </span>
                          )}
                          {!asset.isDuplicate && asset.duplicateGroupCount > 1 && (
                            <span style={badgeStyle('rgba(245, 158, 11, 0.15)', 'inherit')}>
                              {formatTemplate(ui.badgeDuplicateGroup, {
                                count: formatNumber(lang, asset.duplicateGroupCount),
                                pages: groupPagesText,
                              })}
                            </span>
                          )}
                          {asset.status === 'error' && (
                            <span style={badgeStyle('rgba(225, 29, 72, 0.18)', 'inherit')}>
                              {ui.badgeError}
                            </span>
                          )}
                        </div>

                        <div
                          className="row meta"
                          style={{
                            justifyContent: 'space-between',
                            fontSize: '0.78rem',
                            fontVariantNumeric: 'tabular-nums',
                            marginTop: 'auto',
                          }}
                        >
                          <span>{pagesText}</span>
                          <span>
                            {formatFileSize(
                              asset.outputByteSize || asset.rawByteSize,
                              lang,
                              sizeUnits,
                            )}
                          </span>
                        </div>

                        <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn"
                            style={{ flex: 1, justifyContent: 'center', fontSize: '0.82rem' }}
                            onClick={() => {
                              setLightboxId(asset.id);
                              setActualSize(false);
                              setCopiedFp(false);
                            }}
                          >
                            <IconEye size={15} aria-hidden />
                            {ui.actionInspect}
                          </button>
                          <button
                            type="button"
                            className="btn primary"
                            disabled={!isExtractable}
                            style={{ flex: 1, justifyContent: 'center', fontSize: '0.82rem' }}
                            onClick={() => handleDownloadSingle(asset)}
                          >
                            <IconDownload size={15} aria-hidden />
                            {ui.actionDownload}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Lightbox Inspection Modal */}
      {lightboxAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={ui.lightboxTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxId(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(15, 23, 42, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            className="panel stack"
            dir={dir}
            style={{
              width: '100%',
              maxWidth: '880px',
              maxHeight: '92vh',
              overflowY: 'auto',
              gap: '0.85rem',
            }}
          >
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <strong dir="ltr" style={{ overflowWrap: 'anywhere', fontSize: '1rem' }}>
                {lightboxAsset.filename}
              </strong>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                {previewUrls.has(lightboxAsset.id) && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setActualSize((prev) => !prev)}
                  >
                    <IconMaximize size={16} aria-hidden />
                    {actualSize ? ui.lightboxFit : ui.lightboxActual}
                  </button>
                )}
                {visibleAssets.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.lightboxPrev}
                      onClick={() => {
                        const prevIdx =
                          (lightboxIndex - 1 + visibleAssets.length) % visibleAssets.length;
                        setLightboxId(visibleAssets[prevIdx].id);
                        setActualSize(false);
                        setCopiedFp(false);
                      }}
                    >
                      <IconChevronLeft size={17} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.lightboxNext}
                      onClick={() => {
                        const nextIdx = (lightboxIndex + 1) % visibleAssets.length;
                        setLightboxId(visibleAssets[nextIdx].id);
                        setActualSize(false);
                        setCopiedFp(false);
                      }}
                    >
                      <IconChevronRight size={17} aria-hidden />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.lightboxClose}
                  onClick={() => setLightboxId(null)}
                >
                  <IconX size={17} aria-hidden />
                </button>
              </div>
            </div>

            <div
              style={{
                background: CHECKERBOARD_BG,
                borderRadius: '0.7rem',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                padding: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '220px',
                maxHeight: '46vh',
                overflow: 'auto',
              }}
            >
              {previewUrls.get(lightboxAsset.id) ? (
                <img
                  src={previewUrls.get(lightboxAsset.id)}
                  alt={lightboxAsset.filename}
                  style={
                    actualSize
                      ? {
                          width: `${lightboxAsset.width}px`,
                          height: `${lightboxAsset.height}px`,
                          maxWidth: 'none',
                          imageRendering: lightboxAsset.width <= 128 ? 'pixelated' : 'auto',
                        }
                      : {
                          maxWidth: '100%',
                          maxHeight: '40vh',
                          objectFit: 'contain',
                        }
                  }
                />
              ) : (
                <div className="stack" style={{ alignItems: 'center', gap: '0.4rem', textAlign: 'center' }}>
                  <IconAlertTriangle size={28} aria-hidden />
                  <span className="meta">
                    {lightboxAsset.unsupportedReason ??
                      lightboxAsset.errorDetail ??
                      ui.previewUnsupportedNote}
                  </span>
                </div>
              )}
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.lightboxObjectId}</th>
                    <td dir="ltr">{`${lightboxAsset.objNum} ${lightboxAsset.genNum} obj`}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxName}</th>
                    <td dir="ltr">{lightboxAsset.name}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxDimensions}</th>
                    <td dir="ltr">
                      {formatNumber(lang, lightboxAsset.width)} ×{' '}
                      {formatNumber(lang, lightboxAsset.height)} {ui.unitPx}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxColorSpace}</th>
                    <td dir="ltr">{lightboxAsset.colorSpaceDetail}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxBitDepth}</th>
                    <td dir="ltr">
                      {formatNumber(lang, lightboxAsset.bitsPerComponent)} {ui.unitBpc}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxFilter}</th>
                    <td dir="ltr">
                      {lightboxAsset.filters.join(' → ') || 'None'}
                      {lightboxAsset.predictor > 1
                        ? ` (${formatTemplate(ui.badgePredictor, { predictor: lightboxAsset.predictor })})`
                        : ''}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxMode}</th>
                    <td>
                      {lightboxAsset.extractionMode === 'lossless-stream'
                        ? ui.lightboxModeLossless
                        : lightboxAsset.extractionMode === 'decoded-png'
                          ? ui.lightboxModePng
                          : ui.lightboxModeUnsupported}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxEmbeddedSize}</th>
                    <td dir="ltr">
                      {formatFileSize(lightboxAsset.rawByteSize, lang, sizeUnits)} (
                      {formatNumber(lang, lightboxAsset.rawByteSize)} {ui.unitBytes})
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxOutputSize}</th>
                    <td dir="ltr">
                      {lightboxAsset.outputByteSize > 0
                        ? `${formatFileSize(lightboxAsset.outputByteSize, lang, sizeUnits)} (${formatNumber(lang, lightboxAsset.outputByteSize)} ${ui.unitBytes})`
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxPages}</th>
                    <td>
                      {lightboxAsset.pages.length > 0
                        ? lightboxAsset.pages.join(', ')
                        : ui.badgeNoPageRef}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxDedup}</th>
                    <td>
                      {lightboxAsset.isDuplicate
                        ? formatTemplate(ui.lightboxDedupChild, {
                            id: lightboxAsset.duplicateOfId ?? '—',
                          })
                        : lightboxAsset.duplicateGroupCount > 1
                          ? formatTemplate(ui.lightboxDedupGroup, {
                              count: formatNumber(lang, lightboxAsset.duplicateGroupCount),
                              pages: lightboxAsset.duplicateGroupPages.join(', '),
                            })
                          : ui.lightboxDedupUnique}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.lightboxFingerprint}</th>
                    <td>
                      <div className="row" style={{ alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <code className="output" dir="ltr" style={{ fontSize: '0.78rem', padding: '0.15rem 0.4rem' }}>
                          {lightboxAsset.fingerprint}
                        </code>
                        <button
                          type="button"
                          className="btn"
                          style={{ fontSize: '0.78rem', padding: '0.2rem 0.5rem' }}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(lightboxAsset.fingerprint);
                              setCopiedFp(true);
                              setTimeout(() => setCopiedFp(false), 1800);
                            } catch {
                              // ignore clipboard restrictions
                            }
                          }}
                        >
                          {copiedFp ? <IconCheck size={14} aria-hidden /> : <IconCopy size={14} aria-hidden />}
                          {copiedFp ? common.copied : common.copy}
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={() => setLightboxId(null)}>
                {ui.lightboxClose}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={lightboxAsset.status !== 'extracted'}
                onClick={() => handleDownloadSingle(lightboxAsset)}
              >
                <IconDownload size={16} aria-hidden />
                {ui.actionDownload}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
