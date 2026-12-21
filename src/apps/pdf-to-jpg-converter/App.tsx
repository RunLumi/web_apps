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
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEye,
  IconFileDownload,
  IconFileText,
  IconFileTypePdf,
  IconFileUpload,
  IconMaximize,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconRestore,
  IconRotateClockwise2,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  aggregateBatchMetrics,
  buildStoredZip,
  clampQuality,
  computeRenderDimensions,
  dedupeFilenames,
  DEFAULT_DPI,
  DEFAULT_FILENAME_TEMPLATE,
  DEFAULT_JPEG_QUALITY,
  DEFAULT_MATTE_HEX,
  DEFAULT_PAGE_HEIGHT_PT,
  DEFAULT_PAGE_WIDTH_PT,
  DEFAULT_ROTATION,
  DPI_PRESETS,
  estimateJpgBytes,
  FILENAME_TOKENS,
  formatJpgFilename,
  formatZipFilename,
  isLightHexColor,
  matchMattePreset,
  MATTE_PRESETS,
  MAX_JPEG_QUALITY,
  MAX_PDF_BYTES,
  MIN_JPEG_QUALITY,
  normalizeHexColor,
  parsePageRange,
  ROTATION_OPTIONS,
  type DpiPreset,
  type DpiPresetSpec,
  type MattePresetId,
  type RotationDegrees,
} from './pdfToJpg';
import {
  generateSamplePdfBytes,
  inspectPdfDocument,
  PdfOperationError,
  renderPdfPagesToJpg,
  type ConvertedJpgPage,
  type PdfPageInfo,
} from './pdfOps';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getDpiPresetLabel(id: DpiPresetSpec['id'], ui: Record<string, string>): {
  name: string;
  desc: string;
} {
  switch (id) {
    case 'web':
      return { name: ui.dpiWebName, desc: ui.dpiWebDesc };
    case 'screen':
      return { name: ui.dpiScreenName, desc: ui.dpiScreenDesc };
    case 'standard':
      return { name: ui.dpiStandardName, desc: ui.dpiStandardDesc };
    case 'print':
      return { name: ui.dpiPrintName, desc: ui.dpiPrintDesc };
    case 'archive':
      return { name: ui.dpiArchiveName, desc: ui.dpiArchiveDesc };
  }
}

function getMatteLabel(id: Exclude<MattePresetId, 'custom'>, ui: Record<string, string>): string {
  switch (id) {
    case 'white':
      return ui.matteWhite;
    case 'cream':
      return ui.matteCream;
    case 'slate':
      return ui.matteSlate;
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfOperationError) {
    if (err.code === 'empty') return ui.errorEmpty;
    if (err.code === 'tooLarge') return ui.errorTooLarge;
    if (err.code === 'notPdf') return ui.errorNotPdf;
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'tooManyPages') return ui.errorTooManyPages;
    if (err.code === 'canvas') return ui.errorCanvas;
    if (err.code === 'export') return ui.errorExport;
    if (err.code === 'cancelled') return ui.statusCancelled;
  }
  return ui.errorCorrupt;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfBytesRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const activeUrlsRef = useRef<string[]>([]);
  const cancelFlagRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  const [filename, setFilename] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [docPages, setDocPages] = useState<PdfPageInfo[]>([]);
  const [dpi, setDpi] = useState<DpiPreset>(DEFAULT_DPI);
  const [quality, setQuality] = useState<number>(DEFAULT_JPEG_QUALITY);
  const [rotation, setRotation] = useState<RotationDegrees>(DEFAULT_ROTATION);
  const [matteHex, setMatteHex] = useState<string>(DEFAULT_MATTE_HEX);
  const [matteInput, setMatteInput] = useState<string>(DEFAULT_MATTE_HEX);
  const [pageRangeInput, setPageRangeInput] = useState<string>('');
  const [filenameTemplate, setFilenameTemplate] = useState<string>(DEFAULT_FILENAME_TEMPLATE);

  const [convertedPages, setConvertedPages] = useState<ConvertedJpgPage[]>([]);
  const [convertedSettingsKey, setConvertedSettingsKey] = useState<string>('');
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const [zoomActual, setZoomActual] = useState<boolean>(false);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'sample' | 'inspecting' | 'converting' | 'zipping'>('idle');
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const isBusy = busyMode !== 'idle';
  const totalPages = docPages.length;

  const revokeConvertedUrls = useCallback((urls: readonly string[]) => {
    for (const url of urls) {
      URL.revokeObjectURL(url);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeConvertedUrls(activeUrlsRef.current);
      activeUrlsRef.current = [];
    };
  }, [revokeConvertedUrls]);

  // Close zoom lightbox on Escape and support arrow navigation.
  useEffect(() => {
    if (zoomIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomIndex(null);
      } else if (e.key === 'ArrowRight') {
        setZoomIndex((prev) => {
          if (prev === null || convertedPages.length === 0) return prev;
          const step = isRtl ? -1 : 1;
          return (prev + step + convertedPages.length) % convertedPages.length;
        });
      } else if (e.key === 'ArrowLeft') {
        setZoomIndex((prev) => {
          if (prev === null || convertedPages.length === 0) return prev;
          const step = isRtl ? 1 : -1;
          return (prev + step + convertedPages.length) % convertedPages.length;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomIndex, convertedPages.length, isRtl]);

  const refPageSize = useMemo(() => {
    const first = docPages[0];
    return {
      widthPt: first ? first.widthPt : DEFAULT_PAGE_WIDTH_PT,
      heightPt: first ? first.heightPt : DEFAULT_PAGE_HEIGHT_PT,
    };
  }, [docPages]);

  const parsedRange = useMemo(
    () => (totalPages > 0 ? parsePageRange(pageRangeInput, totalPages) : null),
    [pageRangeInput, totalPages],
  );

  const selectedDpiSpec = useMemo(
    () => DPI_PRESETS.find((p) => p.dpi === dpi) ?? DPI_PRESETS[3],
    [dpi],
  );

  const activeDims = useMemo(
    () =>
      computeRenderDimensions(refPageSize.widthPt, refPageSize.heightPt, dpi, { rotation }),
    [refPageSize.widthPt, refPageSize.heightPt, dpi, rotation],
  );

  const currentSettingsKey = useMemo(
    () => `${dpi}|${quality}|${rotation}|${matteHex}|${pageRangeInput.trim()}|${filenameTemplate.trim()}`,
    [dpi, quality, rotation, matteHex, pageRangeInput, filenameTemplate],
  );

  const isOutputStale = Boolean(
    convertedPages.length > 0 && convertedSettingsKey && convertedSettingsKey !== currentSettingsKey,
  );

  const estimatedBatch = useMemo(() => {
    const pageNums =
      parsedRange && !parsedRange.error && parsedRange.pages.length > 0
        ? parsedRange.pages
        : totalPages > 0
          ? docPages.map((p) => p.pageNumber)
          : [1];

    const perPageMetrics = pageNums.map((pageNum) => {
      const info = docPages.find((p) => p.pageNumber === pageNum);
      const dims = computeRenderDimensions(
        info?.widthPt ?? refPageSize.widthPt,
        info?.heightPt ?? refPageSize.heightPt,
        dpi,
        { rotation },
      );
      const bytes = estimateJpgBytes(
        dims.widthPx,
        dims.heightPx,
        quality,
        selectedDpiSpec.complexityFactor,
      );
      return {
        pageNumber: pageNum,
        widthPx: dims.widthPx,
        heightPx: dims.heightPx,
        bytes,
        capped: dims.capped,
      };
    });

    return aggregateBatchMetrics(perPageMetrics);
  }, [parsedRange, totalPages, docPages, refPageSize, dpi, rotation, quality, selectedDpiSpec]);

  const actualBatch = useMemo(
    () =>
      aggregateBatchMetrics(
        convertedPages.map((item) => ({
          pageNumber: item.pageNumber,
          widthPx: item.widthPx,
          heightPx: item.heightPx,
          bytes: item.byteLength,
          capped: item.capped,
        })),
      ),
    [convertedPages],
  );

  const displayedMetrics = convertedPages.length > 0 ? actualBatch : estimatedBatch;

  const previewFilename = useMemo(() => {
    const sampleName = filename || ui.sampleDocStem;
    const sampleTotal = Math.max(4, totalPages);
    const samplePage = parsedRange && !parsedRange.error && parsedRange.pages[0] ? parsedRange.pages[0] : 1;
    return formatJpgFilename(filenameTemplate, {
      name: sampleName,
      page: samplePage,
      totalPages: sampleTotal,
      dpi: activeDims.effectiveDpi,
      quality,
      width: activeDims.widthPx,
      height: activeDims.heightPx,
    });
  }, [filename, ui.sampleDocStem, totalPages, parsedRange, filenameTemplate, activeDims, quality]);

  const zipFilename = useMemo(
    () => formatZipFilename(filename || ui.sampleDocStem, activeDims.effectiveDpi),
    [filename, ui.sampleDocStem, activeDims.effectiveDpi],
  );

  const runConversion = useCallback(
    async (
      rawBytes: Uint8Array<ArrayBuffer>,
      docName: string,
      pagesToConvert: readonly number[],
      targetDpi: DpiPreset,
      targetQuality: number,
      targetRotation: RotationDegrees,
      targetMatte: string,
      targetTemplate: string,
      settingsKey: string,
      isSample = false,
    ) => {
      cancelFlagRef.current.cancelled = false;
      setErrorMsg('');
      setBusyMode('converting');
      setProgress({
        done: 0,
        total: pagesToConvert.length,
        label: formatTemplate(ui.convertingProgress, {
          done: 0,
          total: pagesToConvert.length,
          page: pagesToConvert[0] ?? 1,
        }),
      });

      try {
        const outputs = await renderPdfPagesToJpg(rawBytes, {
          sourceFilename: docName,
          pageNumbers: pagesToConvert,
          dpi: targetDpi,
          quality: targetQuality,
          matteHex: targetMatte,
          rotation: targetRotation,
          filenameTemplate: targetTemplate,
          shouldCancel: () => cancelFlagRef.current.cancelled,
          onProgress: (done, total, pageNum) => {
            setProgress({
              done,
              total,
              label: formatTemplate(ui.convertingProgress, { done, total, page: pageNum }),
            });
          },
        });

        revokeConvertedUrls(activeUrlsRef.current);
        activeUrlsRef.current = outputs.map((o) => o.previewUrl);
        setConvertedPages(outputs);
        setConvertedSettingsKey(settingsKey);
        setZoomIndex(null);

        const totalBytesList: number[] = outputs.map((o) => o.byteLength);
        const totalSizeBytes = totalBytesList.reduce((acc, v) => acc + v, 0);
        setStatusMsg(
          isSample
            ? formatTemplate(ui.statusSampleReady, {
                count: outputs.length,
                dpi: targetDpi,
                size: formatBytes(lang, totalSizeBytes),
              })
            : formatTemplate(ui.statusConverted, {
                count: outputs.length,
                dpi: targetDpi,
                size: formatBytes(lang, totalSizeBytes),
              }),
        );
      } catch (err) {
        if (err instanceof PdfOperationError && err.code === 'cancelled') {
          setStatusMsg(ui.statusCancelled);
        } else {
          setErrorMsg(mapPdfError(err, ui));
        }
      } finally {
        setBusyMode('idle');
        setProgress(null);
      }
    },
    [lang, revokeConvertedUrls, ui],
  );

  const loadPdfBytes = useCallback(
    async (rawBytes: Uint8Array<ArrayBuffer>, docName: string, isSample = false) => {
      setErrorMsg('');
      setStatusMsg('');
      setBusyMode(isSample ? 'sample' : 'inspecting');
      setProgress({
        done: 0,
        total: 1,
        label: isSample ? ui.loadingSample : ui.inspectingPdf,
      });

      try {
        const meta = await inspectPdfDocument(rawBytes);
        const cloned = new Uint8Array(new ArrayBuffer(rawBytes.byteLength));
        cloned.set(rawBytes);
        pdfBytesRef.current = cloned;

        setFilename(docName);
        setFileSize(rawBytes.byteLength);
        setDocPages(meta.pages);
        setPageRangeInput('');

        const allPageNums = meta.pages.map((p) => p.pageNumber);
        const nextKey = `${dpi}|${quality}|${rotation}|${matteHex}||${filenameTemplate.trim()}`;
        await runConversion(
          cloned,
          docName,
          allPageNums,
          dpi,
          quality,
          rotation,
          matteHex,
          filenameTemplate,
          nextKey,
          isSample,
        );
      } catch (err) {
        setErrorMsg(mapPdfError(err, ui));
        setBusyMode('idle');
        setProgress(null);
      }
    },
    [dpi, filenameTemplate, matteHex, quality, rotation, runConversion, ui],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size === 0) {
        setErrorMsg(ui.errorEmpty);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg(ui.errorTooLarge);
        return;
      }
      const lower = file.name.toLowerCase();
      if (file.type && file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
        setErrorMsg(ui.errorNotPdf);
        return;
      }
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(new ArrayBuffer(buffer.byteLength));
      bytes.set(new Uint8Array(buffer));
      await loadPdfBytes(bytes, file.name, false);
    },
    [loadPdfBytes, ui],
  );

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    setBusyMode('sample');
    setProgress({ done: 0, total: 1, label: ui.loadingSample });
    try {
      const sample = await generateSamplePdfBytes();
      await loadPdfBytes(sample.bytes, sample.filename, true);
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleConvertClick = () => {
    if (!pdfBytesRef.current || !parsedRange || parsedRange.error || parsedRange.pages.length === 0) {
      return;
    }
    void runConversion(
      pdfBytesRef.current,
      filename,
      parsedRange.pages,
      dpi,
      quality,
      rotation,
      matteHex,
      filenameTemplate,
      currentSettingsKey,
      false,
    );
  };

  const handleCancel = () => {
    cancelFlagRef.current.cancelled = true;
  };

  const handleClearFile = () => {
    cancelFlagRef.current.cancelled = true;
    revokeConvertedUrls(activeUrlsRef.current);
    activeUrlsRef.current = [];
    pdfBytesRef.current = null;
    setFilename('');
    setFileSize(0);
    setDocPages([]);
    setConvertedPages([]);
    setConvertedSettingsKey('');
    setPageRangeInput('');
    setZoomIndex(null);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleResetSettings = () => {
    setDpi(DEFAULT_DPI);
    setQuality(DEFAULT_JPEG_QUALITY);
    setRotation(DEFAULT_ROTATION);
    setMatteHex(DEFAULT_MATTE_HEX);
    setMatteInput(DEFAULT_MATTE_HEX);
    setPageRangeInput('');
    setFilenameTemplate(DEFAULT_FILENAME_TEMPLATE);
    setStatusMsg(ui.statusReset);
  };

  const handleDownloadSingle = (item: ConvertedJpgPage) => {
    const outName = formatJpgFilename(filenameTemplate, {
      name: filename || ui.sampleDocStem,
      page: item.pageNumber,
      totalPages: Math.max(totalPages, item.pageNumber),
      dpi: item.effectiveDpi,
      quality,
      width: item.widthPx,
      height: item.heightPx,
    });
    const blob = new Blob([new Uint8Array(item.bytes)], { type: 'image/jpeg' });
    triggerBlobDownload(blob, outName);
    setStatusMsg(formatTemplate(ui.statusPageDownloaded, { name: outName }));
  };

  const handleDownloadZip = () => {
    if (convertedPages.length === 0) return;
    setBusyMode('zipping');
    setErrorMsg('');
    try {
      const draftNames = convertedPages.map((item) =>
        formatJpgFilename(filenameTemplate, {
          name: filename || ui.sampleDocStem,
          page: item.pageNumber,
          totalPages: Math.max(totalPages, item.pageNumber),
          dpi: item.effectiveDpi,
          quality,
          width: item.widthPx,
          height: item.heightPx,
        }),
      );
      const uniqueNames = dedupeFilenames(draftNames);
      const entries = convertedPages.map((item, idx) => ({
        name: uniqueNames[idx],
        data: item.bytes,
      }));
      const zipBytes = buildStoredZip(entries);
      const blob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      const outZipName = formatZipFilename(filename || ui.sampleDocStem, activeDims.effectiveDpi);
      triggerBlobDownload(blob, outZipName);
      setStatusMsg(
        formatTemplate(ui.statusZipDownloaded, {
          name: outZipName,
          count: entries.length,
          size: formatBytes(lang, zipBytes.byteLength),
        }),
      );
    } catch {
      setErrorMsg(ui.errorExport);
    } finally {
      setBusyMode('idle');
    }
  };

  const handleMattePreset = (hex: string) => {
    const norm = normalizeHexColor(hex);
    setMatteHex(norm);
    setMatteInput(norm);
  };

  const handleMatteTextChange = (raw: string) => {
    setMatteInput(raw);
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw.trim())) {
      setMatteHex(normalizeHexColor(raw));
    }
  };

  const handleAppendToken = (token: string) => {
    setFilenameTemplate((prev) => {
      const stem = prev.replace(/\.(jpe?g)$/i, '');
      const hasTrailingSep = /[-_]$/.test(stem) || stem.length === 0;
      const next = `${stem}${hasTrailingSep ? '' : '-'}${token}.jpg`;
      return next;
    });
  };

  const activeMattePreset = matchMattePreset(matteHex);
  const canConvert = Boolean(
    totalPages > 0 && parsedRange && !parsedRange.error && parsedRange.pages.length > 0 && !isBusy,
  );
  const zoomedPage = zoomIndex !== null ? convertedPages[zoomIndex] ?? null : null;

  return (
    <div className="stack" dir={dir}>
      {/* Upload & Sample Dropzone */}
      <div
        className="panel"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: isDragging ? 'var(--blue)' : 'var(--strong)',
          background: isDragging ? 'var(--soft)' : undefined,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <IconFileTypePdf
              size={34}
              aria-hidden
              style={{ color: 'var(--blue)', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                {filename || ui.dropTitle}
              </div>
              <div className="meta">
                {totalPages > 0
                  ? [
                      formatTemplate(ui.fileSummaryPages, { count: totalPages }),
                      formatBytes(lang, fileSize),
                      formatTemplate(ui.fileSummaryPt, {
                        w: Math.round(refPageSize.widthPt),
                        h: Math.round(refPageSize.heightPt),
                      }),
                    ].join(' · ')
                  : ui.dropHint}
              </div>
            </div>
          </div>

          <div className="actions" style={{ margin: 0 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleInputChange}
              style={{ display: 'none' }}
              aria-label={ui.choosePdf}
            />
            <button
              type="button"
              className="file-btn"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconFileUpload size={18} aria-hidden />
              {ui.choosePdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isBusy}
              onClick={handleLoadSample}
            >
              <IconSparkles size={18} aria-hidden />
              {ui.loadSample}
            </button>
            {totalPages > 0 && (
              <button
                type="button"
                className="btn"
                disabled={isBusy}
                onClick={handleClearFile}
              >
                <IconTrash size={18} aria-hidden />
                {ui.clearFile}
              </button>
            )}
          </div>
        </div>

        {progress && (
          <div style={{ marginTop: '14px' }} role="status" aria-live="polite">
            <div className="row" style={{ marginBottom: '6px', fontSize: '13px', gap: '10px' }}>
              <span>{progress.label}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {progress.total > 0
                    ? formatPercent(lang, progress.done / progress.total)
                    : formatPercent(lang, 0)}
                </strong>
                {busyMode === 'converting' && (
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={handleCancel}
                  >
                    {ui.cancelBtn}
                  </button>
                )}
              </span>
            </div>
            <progress
              value={progress.done}
              max={Math.max(1, progress.total)}
              style={{ width: '100%', height: '8px', accentColor: 'var(--blue)' }}
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            borderColor: 'var(--risk)',
            color: 'var(--risk)',
            background: '#fff5f5',
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && !errorMsg && (
        <div
          role="status"
          aria-live="polite"
          className="meta"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--navy)' }}
        >
          <IconCheck size={16} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* High-DPI Preset Cards */}
      <div>
        <div
          className="row"
          style={{ alignItems: 'baseline', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}
        >
          <div className="field-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconMaximize size={18} aria-hidden />
            {ui.dpiHeading}
          </div>
          <span className="meta">
            {totalPages > 0 ? ui.dpiBasisLoaded : ui.dpiBasisDefault}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '10px',
          }}
        >
          {DPI_PRESETS.map((preset) => {
            const label = getDpiPresetLabel(preset.id, ui);
            const dims = computeRenderDimensions(
              refPageSize.widthPt,
              refPageSize.heightPt,
              preset.dpi,
              { rotation },
            );
            const estBytes = estimateJpgBytes(
              dims.widthPx,
              dims.heightPx,
              quality,
              preset.complexityFactor,
            );
            const active = dpi === preset.dpi;
            return (
              <button
                key={preset.dpi}
                type="button"
                aria-pressed={active}
                onClick={() => setDpi(preset.dpi)}
                style={{
                  textAlign: 'start',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: active ? '2px solid var(--blue)' : '1px solid var(--border)',
                  background: active ? 'var(--soft)' : '#ffffff',
                  cursor: 'pointer',
                  display: 'grid',
                  gap: '4px',
                  minWidth: 0,
                }}
              >
                <div className="row" style={{ gap: '6px', alignItems: 'center' }}>
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '15px',
                      color: active ? 'var(--blue)' : 'var(--navy)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatTemplate(ui.dpiBadge, { dpi: preset.dpi })}
                  </span>
                  <span className="meta" style={{ fontSize: '11px' }}>
                    {label.name}
                  </span>
                </div>
                <span
                  dir="ltr"
                  style={{
                    fontWeight: 600,
                    fontSize: '13px',
                    color: 'var(--navy)',
                    fontVariantNumeric: 'tabular-nums',
                    textAlign: isRtl ? 'right' : 'left',
                  }}
                >
                  {formatTemplate(ui.dimsLabel, { w: dims.widthPx, h: dims.heightPx })}
                </span>
                <span className="meta" style={{ fontSize: '11.5px', lineHeight: 1.35 }}>
                  {formatTemplate(ui.presetMeta, {
                    mp: formatNumber(lang, dims.megapixels, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                    size: formatBytes(lang, estBytes),
                  })}
                </span>
                {dims.capped && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--blue)',
                    }}
                  >
                    {formatTemplate(ui.cappedBadge, {
                      dpi: formatNumber(lang, dims.effectiveDpi, { maximumFractionDigits: 1 }),
                    })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Conversion Controls */}
        <div className="panel stack">
          <div className="field-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.settingsHeading}
          </div>

          <Range
            label={ui.qualityLabel}
            value={quality}
            min={MIN_JPEG_QUALITY}
            max={MAX_JPEG_QUALITY}
            step={1}
            unit="%"
            onChange={(v) => setQuality(clampQuality(v))}
          />
          <div className="meta" style={{ marginTop: '-10px', fontSize: '12px' }}>
            {quality >= 90 ? ui.qualityHintHigh : quality >= 70 ? ui.qualityHintMid : ui.qualityHintLow}
          </div>

          {/* Page Range */}
          <label className="stack" style={{ gap: '6px' }}>
            <span className="row" style={{ fontSize: '14px' }}>
              <span style={{ fontWeight: 600 }}>{ui.pageRangeLabel}</span>
              {totalPages > 0 && parsedRange && !parsedRange.error && (
                <span className="meta">
                  {formatTemplate(ui.pageRangeCount, {
                    count: parsedRange.pages.length,
                    total: totalPages,
                  })}
                </span>
              )}
            </span>
            <input
              type="text"
              dir="ltr"
              value={pageRangeInput}
              onChange={(e) => setPageRangeInput(e.target.value)}
              placeholder={ui.pageRangePlaceholder}
              aria-label={ui.pageRangeLabel}
            />
            {parsedRange && parsedRange.error && (
              <span role="alert" style={{ fontSize: '12px', color: 'var(--risk)' }}>
                {parsedRange.error === 'outOfRange'
                  ? formatTemplate(ui.errorRangeBounds, { total: totalPages })
                  : ui.errorRangeSyntax}
              </span>
            )}
          </label>

          {/* Rotation Override */}
          <div className="stack" style={{ gap: '6px' }}>
            <span
              style={{
                fontWeight: 600,
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IconRotateClockwise2 size={16} aria-hidden />
              {ui.rotationLabel}
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px' }}>
              {ROTATION_OPTIONS.map((deg) => {
                const active = rotation === deg;
                return (
                  <button
                    key={deg}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRotation(deg)}
                    className="btn"
                    style={{
                      padding: '8px 6px',
                      justifyContent: 'center',
                      borderColor: active ? 'var(--blue)' : undefined,
                      background: active ? 'var(--soft)' : undefined,
                      color: active ? 'var(--blue)' : undefined,
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {deg}°
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Matte Color */}
          <div className="stack" style={{ gap: '8px' }}>
            <span
              style={{
                fontWeight: 600,
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IconPalette size={16} aria-hidden />
              {ui.matteLabel}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {MATTE_PRESETS.map((preset) => {
                const active = activeMattePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleMattePreset(preset.hex)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '7px 11px',
                      borderRadius: '8px',
                      border: active ? '2px solid var(--blue)' : '1px solid var(--border)',
                      background: active ? 'var(--soft)' : '#ffffff',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: active ? 600 : 500,
                      color: 'var(--navy)',
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '4px',
                        background: preset.hex,
                        border: '1px solid rgba(15, 23, 42, 0.25)',
                        flexShrink: 0,
                      }}
                    />
                    {getMatteLabel(preset.id, ui)}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="color"
                value={matteHex}
                onChange={(e) => handleMattePreset(e.target.value)}
                aria-label={ui.matteCustomAria}
                style={{ width: '42px', height: '36px', padding: '2px', cursor: 'pointer' }}
              />
              <input
                type="text"
                dir="ltr"
                value={matteInput}
                onChange={(e) => handleMatteTextChange(e.target.value)}
                aria-label={ui.matteHexAria}
                placeholder={DEFAULT_MATTE_HEX}
                style={{ maxWidth: '140px', fontFamily: 'var(--mono)' }}
              />
              <span
                className="meta"
                style={{
                  fontSize: '12px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: matteHex,
                  color: isLightHexColor(matteHex) ? '#0f172a' : '#f8fafc',
                  border: '1px solid rgba(15, 23, 42, 0.2)',
                }}
              >
                {ui.mattePreviewChip}
              </span>
            </div>
          </div>

          {/* Filename Template */}
          <div className="stack" style={{ gap: '6px' }}>
            <label style={{ fontWeight: 600, fontSize: '14px' }} htmlFor="jpg-filename-template">
              {ui.templateLabel}
            </label>
            <input
              id="jpg-filename-template"
              type="text"
              dir="ltr"
              value={filenameTemplate}
              onChange={(e) => setFilenameTemplate(e.target.value)}
              placeholder={DEFAULT_FILENAME_TEMPLATE}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {FILENAME_TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => handleAppendToken(token)}
                  dir="ltr"
                  style={{
                    fontSize: '11.5px',
                    fontFamily: 'var(--mono)',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    background: '#f8fafc',
                    color: 'var(--navy)',
                    cursor: 'pointer',
                  }}
                >
                  +{token}
                </button>
              ))}
            </div>
            <div className="meta" style={{ fontSize: '12px' }}>
              {ui.templatePreviewLabel}
            </div>
            <code className="output" dir="ltr" style={{ fontSize: '12.5px', padding: '8px 10px' }}>
              {previewFilename}
            </code>
          </div>

          {/* Primary Actions */}
          <div className="actions" style={{ marginTop: '4px' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!canConvert}
              onClick={handleConvertClick}
            >
              <IconRefresh size={18} aria-hidden />
              {isOutputStale ? ui.reconvertBtn : ui.convertBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isBusy}
              onClick={handleResetSettings}
            >
              <IconRestore size={18} aria-hidden />
              {ui.resetSettings}
            </button>
          </div>
        </div>

        {/* Right: Metrics Summary + Gallery */}
        <div className="stack">
          {/* Batch KPIs */}
          <div className="panel stack">
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div className="field-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconPhoto size={18} aria-hidden />
                {ui.outputHeading}
              </div>
              <button
                type="button"
                className="btn primary"
                disabled={convertedPages.length === 0 || isBusy}
                onClick={handleDownloadZip}
              >
                <IconFileDownload size={18} aria-hidden />
                {formatTemplate(ui.downloadAllZip, { count: convertedPages.length })}
              </button>
            </div>

            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.statPages}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, displayedMetrics.totalPages)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">
                  {convertedPages.length > 0 ? ui.statTotalSize : ui.statEstSize}
                </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatBytes(lang, displayedMetrics.totalBytes)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statDimensions}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '15px' }}>
                  {formatTemplate(ui.dimsShort, {
                    w: displayedMetrics.maxWidthPx || activeDims.widthPx,
                    h: displayedMetrics.maxHeightPx || activeDims.heightPx,
                  })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statEffectiveDpi}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.dpiBadge, {
                    dpi: formatNumber(lang, activeDims.effectiveDpi, { maximumFractionDigits: 1 }),
                  })}
                </strong>
              </div>
            </div>

            {isOutputStale && (
              <div
                role="status"
                style={{
                  fontSize: '12.5px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--soft)',
                  border: '1px solid var(--blue)',
                  color: 'var(--navy)',
                }}
              >
                {ui.staleWarning}
              </div>
            )}

            {convertedPages.length > 0 && (
              <div className="meta" style={{ fontSize: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span>{ui.zipFilenameLabel}</span>
                <code className="output" dir="ltr" style={{ padding: '2px 8px', fontSize: '12px', display: 'inline-block' }}>
                  {zipFilename}
                </code>
              </div>
            )}
          </div>

          {/* Empty State or Thumbnail Gallery */}
          {convertedPages.length === 0 ? (
            <div
              className="panel"
              style={{
                textAlign: 'center',
                padding: '36px 20px',
                display: 'grid',
                justifyItems: 'center',
                gap: '12px',
              }}
            >
              <IconFileText size={38} aria-hidden style={{ color: 'var(--slate)' }} />
              <div style={{ fontWeight: 600, color: 'var(--navy)' }}>{ui.emptyGalleryTitle}</div>
              <div className="meta" style={{ maxWidth: '420px' }}>
                {ui.emptyGalleryBody}
              </div>
              <button
                type="button"
                className="btn primary"
                disabled={isBusy}
                onClick={handleLoadSample}
              >
                <IconSparkles size={18} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
                gap: '12px',
              }}
            >
              {convertedPages.map((item, idx) => {
                const liveName = formatJpgFilename(filenameTemplate, {
                  name: filename || ui.sampleDocStem,
                  page: item.pageNumber,
                  totalPages: Math.max(totalPages, item.pageNumber),
                  dpi: item.effectiveDpi,
                  quality,
                  width: item.widthPx,
                  height: item.heightPx,
                });
                return (
                  <article
                    key={`${item.pageNumber}-${item.widthPx}x${item.heightPx}`}
                    className="panel"
                    style={{
                      padding: '10px',
                      display: 'grid',
                      gap: '8px',
                      minWidth: 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setZoomActual(false);
                        setZoomIndex(idx);
                      }}
                      aria-label={formatTemplate(ui.zoomPageAria, { page: item.pageNumber })}
                      style={{
                        padding: 0,
                        border: '1px solid var(--border)',
                        borderRadius: '6px',
                        overflow: 'hidden',
                        background: matteHex,
                        cursor: 'zoom-in',
                        aspectRatio: `${item.widthPx} / ${item.heightPx}`,
                        maxHeight: '240px',
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <img
                        src={item.thumbDataUrl || item.previewUrl}
                        alt={formatTemplate(ui.pageAlt, {
                          page: item.pageNumber,
                          dpi: item.effectiveDpi,
                        })}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    </button>

                    <div className="row" style={{ gap: '6px', alignItems: 'center' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--navy)' }}>
                        {formatTemplate(ui.pageLabel, { page: item.pageNumber })}
                      </strong>
                      {item.capped && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: '999px',
                            background: 'var(--soft)',
                            color: 'var(--blue)',
                          }}
                        >
                          {ui.cappedShort}
                        </span>
                      )}
                    </div>

                    <div
                      dir="ltr"
                      className="meta"
                      style={{
                        fontSize: '11.5px',
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: isRtl ? 'right' : 'left',
                      }}
                    >
                      {formatTemplate(ui.cardMeta, {
                        w: item.widthPx,
                        h: item.heightPx,
                        size: formatBytes(lang, item.byteLength),
                      })}
                    </div>

                    <div
                      dir="ltr"
                      title={liveName}
                      style={{
                        fontSize: '11px',
                        fontFamily: 'var(--mono)',
                        color: 'var(--slate)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        textAlign: isRtl ? 'right' : 'left',
                      }}
                    >
                      {liveName}
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ flex: 1, padding: '6px 8px', fontSize: '12px', justifyContent: 'center' }}
                        onClick={() => {
                          setZoomActual(false);
                          setZoomIndex(idx);
                        }}
                      >
                        <IconEye size={15} aria-hidden />
                        {ui.zoomBtn}
                      </button>
                      <button
                        type="button"
                        className="btn primary"
                        style={{ flex: 1, padding: '6px 8px', fontSize: '12px', justifyContent: 'center' }}
                        onClick={() => handleDownloadSingle(item)}
                      >
                        <IconDownload size={15} aria-hidden />
                        {common.download}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Zoom Lightbox Modal */}
      {zoomedPage && zoomIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formatTemplate(ui.zoomDialogTitle, { page: zoomedPage.pageNumber })}
          onClick={() => setZoomIndex(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(15, 23, 42, 0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              width: 'min(1080px, 100%)',
              maxHeight: '92vh',
              display: 'grid',
              gridTemplateRows: 'auto 1fr auto',
              overflow: 'hidden',
            }}
          >
            <div
              className="row"
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--border)',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ color: 'var(--navy)' }}>
                  {formatTemplate(ui.zoomDialogTitle, { page: zoomedPage.pageNumber })}
                </strong>
                <div className="meta" dir="ltr" style={{ fontSize: '12px', textAlign: isRtl ? 'right' : 'left' }}>
                  {formatTemplate(ui.zoomMeta, {
                    w: zoomedPage.widthPx,
                    h: zoomedPage.heightPx,
                    dpi: formatNumber(lang, zoomedPage.effectiveDpi, { maximumFractionDigits: 1 }),
                    size: formatBytes(lang, zoomedPage.byteLength),
                  })}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '6px 10px', fontSize: '12.5px' }}
                  onClick={() => setZoomActual((v) => !v)}
                >
                  {zoomActual ? ui.fitScreenBtn : ui.actualSizeBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.closeModal}
                  style={{ padding: '6px 8px' }}
                  onClick={() => setZoomIndex(null)}
                >
                  <IconX size={18} aria-hidden />
                </button>
              </div>
            </div>

            <div
              style={{
                overflow: 'auto',
                background: '#e2e8f0',
                padding: '16px',
                display: 'flex',
                alignItems: zoomActual ? 'flex-start' : 'center',
                justifyContent: zoomActual ? 'flex-start' : 'center',
              }}
            >
              <img
                src={zoomedPage.previewUrl}
                alt={formatTemplate(ui.pageAlt, {
                  page: zoomedPage.pageNumber,
                  dpi: zoomedPage.effectiveDpi,
                })}
                style={
                  zoomActual
                    ? { maxWidth: 'none', maxHeight: 'none', background: matteHex }
                    : {
                        maxWidth: '100%',
                        maxHeight: '68vh',
                        objectFit: 'contain',
                        background: matteHex,
                        boxShadow: '0 8px 30px rgba(15, 23, 42, 0.25)',
                      }
                }
              />
            </div>

            <div
              className="row"
              style={{
                padding: '10px 16px',
                borderTop: '1px solid var(--border)',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={convertedPages.length <= 1}
                  onClick={() =>
                    setZoomIndex(
                      (zoomIndex - 1 + convertedPages.length) % convertedPages.length,
                    )
                  }
                >
                  {isRtl ? <IconChevronRight size={16} aria-hidden /> : <IconChevronLeft size={16} aria-hidden />}
                  {ui.prevPage}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={convertedPages.length <= 1}
                  onClick={() => setZoomIndex((zoomIndex + 1) % convertedPages.length)}
                >
                  {ui.nextPage}
                  {isRtl ? <IconChevronLeft size={16} aria-hidden /> : <IconChevronRight size={16} aria-hidden />}
                </button>
              </div>
              <button
                type="button"
                className="btn primary"
                onClick={() => handleDownloadSingle(zoomedPage)}
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadJpg}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
