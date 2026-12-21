import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconFileText,
  IconFileTypePdf,
  IconFileUpload,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import { generateSampleGuidePdf, parsePdfFile } from './pdf';
import {
  buildPageRecords,
  DEFAULT_CLEANUP_OPTIONS,
  DEFAULT_DEMO_FILENAME,
  formatCsvOutput,
  formatJsonOutput,
  formatMarkdownOutput,
  formatPlainTextOutput,
  LARGE_FILE_THRESHOLD_BYTES,
  parsePageRange,
  PdfParseError,
  SAMPLE_GUIDE_RAW_TEXTS,
  sanitizeBaseFilename,
  type CleanupOptions,
  type ExtractedPage,
  type OutputFormat,
  type PdfAdvisory,
} from './textExtract';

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

function mapParseError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfParseError) {
    if (err.code === 'empty') return ui.errorEmpty;
    if (err.code === 'tooLarge') return ui.errorTooLarge;
    if (err.code === 'notPdf') return ui.errorNotPdf;
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorPdfFailed;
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

type SourceDocumentState = {
  filename: string;
  rawPages: string[];
  advisories: PdfAdvisory[];
  hasCompressedStreams: boolean;
  hasCidFonts: boolean;
  skippedStreams: number;
};

const INITIAL_SOURCE: SourceDocumentState = {
  filename: DEFAULT_DEMO_FILENAME,
  rawPages: [...SAMPLE_GUIDE_RAW_TEXTS],
  advisories: [],
  hasCompressedStreams: false,
  hasCidFonts: false,
  skippedStreams: 0,
};

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [source, setSource] = useState<SourceDocumentState>(INITIAL_SOURCE);
  const [sourceMode, setSourceMode] = useState<'preview' | 'sample' | 'upload'>('preview');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<'idle' | 'parsing' | 'generating'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<string>('');

  const [format, setFormat] = useState<OutputFormat>('txt');
  const [pageRangeInput, setPageRangeInput] = useState<string>('');
  const [selectedPageNum, setSelectedPageNum] = useState<number>(1);
  const [cleanup, setCleanup] = useState<CleanupOptions>(DEFAULT_CLEANUP_OPTIONS);

  const allPages: ExtractedPage[] = useMemo(
    () => buildPageRecords(source.rawPages, cleanup),
    [source.rawPages, cleanup],
  );

  const rangeResult = useMemo(
    () => parsePageRange(pageRangeInput, allPages.length),
    [pageRangeInput, allPages.length],
  );

  const selectedPages: ExtractedPage[] = useMemo(() => {
    const allowed = new Set<number>(rangeResult.pages);
    const filtered: ExtractedPage[] = allPages.filter((page) => allowed.has(page.page));
    return filtered;
  }, [allPages, rangeResult.pages]);

  const activePage: ExtractedPage | undefined = useMemo(
    () => selectedPages.find((p) => p.page === selectedPageNum) ?? selectedPages[0],
    [selectedPages, selectedPageNum],
  );

  const totalWordList: number[] = allPages.map((p) => p.words);
  const totalDocWords = totalWordList.reduce((acc, n) => acc + n, 0);

  const selectedWordList: number[] = selectedPages.map((p) => p.words);
  const selectedCharList: number[] = selectedPages.map((p) => p.chars);
  const selectedLineList: number[] = selectedPages.map((p) => p.lines);

  const selectedWords = selectedWordList.reduce((acc, n) => acc + n, 0);
  const selectedChars = selectedCharList.reduce((acc, n) => acc + n, 0);
  const selectedLines = selectedLineList.reduce((acc, n) => acc + n, 0);

  const txtOutput = useMemo(
    () =>
      formatPlainTextOutput(selectedPages, {
        includePageSeparators: cleanup.includePageSeparators,
        separatorTemplate: ui.pageSeparatorTemplate,
      }),
    [selectedPages, cleanup.includePageSeparators, ui.pageSeparatorTemplate],
  );

  const mdOutput = useMemo(
    () => formatMarkdownOutput(selectedPages, ui.pageHeadingTemplate),
    [selectedPages, ui.pageHeadingTemplate],
  );

  const jsonOutput = useMemo(() => formatJsonOutput(selectedPages), [selectedPages]);

  const csvOutput = useMemo(
    () =>
      formatCsvOutput(selectedPages, {
        page: ui.csvColPage,
        words: ui.csvColWords,
        chars: ui.csvColChars,
        lines: ui.csvColLines,
        text: ui.csvColText,
      }),
    [selectedPages, ui],
  );

  const activeOutput = useMemo(() => {
    if (format === 'md') return mdOutput;
    if (format === 'json') return jsonOutput;
    if (format === 'csv') return csvOutput;
    return txtOutput;
  }, [format, txtOutput, mdOutput, jsonOutput, csvOutput]);

  const hasScannedAdvisory =
    source.advisories.includes('scannedOrEmpty') ||
    (allPages.length > 0 && totalDocWords === 0);
  const hasCidAdvisory = source.hasCidFonts || source.advisories.includes('cidOrComplexFont');
  const isLargeFile = sourceMode === 'upload' && fileSizeBytes >= LARGE_FILE_THRESHOLD_BYTES;

  const pageMatchFraction = allPages.length > 0 ? selectedPages.length / allPages.length : 0;

  const updateCleanup = (key: keyof CleanupOptions, value: boolean) => {
    setCleanup((prev) => ({ ...prev, [key]: value }));
  };

  const processPdfBytes = async (
    bytes: Uint8Array,
    filename: string,
    mode: 'sample' | 'upload',
  ) => {
    setErrorMessage('');
    setExportMessage('');
    setIsBusy('parsing');
    try {
      const result = await parsePdfFile(bytes, filename, cleanup);
      setSource({
        filename: result.filename,
        rawPages: result.pages.map((p) => p.rawText),
        advisories: result.advisories,
        hasCompressedStreams: result.hasCompressedStreams,
        hasCidFonts: result.hasCidFonts,
        skippedStreams: result.skippedStreams,
      });
      setSourceMode(mode);
      setFileSizeBytes(bytes.byteLength);
      setPageRangeInput('');
      setSelectedPageNum(1);
      if (mode === 'sample') {
        setStatusMessage(formatTemplate(ui.sampleLoadedStatus, { filename }));
      } else {
        setStatusMessage(
          formatTemplate(ui.uploadSuccessStatus, {
            pages: formatNumber(lang, result.pageCount),
            filename,
          }),
        );
      }
    } catch (err) {
      setErrorMessage(mapParseError(err, ui));
      setStatusMessage('');
    } finally {
      setIsBusy('idle');
    }
  };

  const handleFileSelected = async (file: File) => {
    setErrorMessage('');
    setExportMessage('');
    if (!isLikelyPdfFile(file)) {
      setErrorMessage(ui.errorNotPdf);
      return;
    }
    const buffer = await file.arrayBuffer();
    await processPdfBytes(new Uint8Array(buffer), file.name, 'upload');
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleLoadSample = async () => {
    setErrorMessage('');
    setExportMessage('');
    setStatusMessage('');
    setIsBusy('generating');
    try {
      const demo = await generateSampleGuidePdf();
      await processPdfBytes(demo.bytes, demo.filename, 'sample');
    } catch (err) {
      setErrorMessage(mapParseError(err, ui));
      setIsBusy('idle');
    }
  };

  const handleResetToPreview = () => {
    setSource(INITIAL_SOURCE);
    setSourceMode('preview');
    setFileSizeBytes(0);
    setPageRangeInput('');
    setSelectedPageNum(1);
    setErrorMessage('');
    setStatusMessage('');
    setExportMessage('');
  };

  const handleDownloadFormat = (target: OutputFormat) => {
    const baseName = sanitizeBaseFilename(source.filename);
    if (target === 'txt') {
      const filename = `${baseName}-extracted.txt`;
      triggerTextDownload(txtOutput, filename, 'text/plain');
      setExportMessage(formatTemplate(ui.exportSuccess, { filename }));
      return;
    }
    if (target === 'md') {
      const filename = `${baseName}-extracted.md`;
      triggerTextDownload(mdOutput, filename, 'text/markdown');
      setExportMessage(formatTemplate(ui.exportSuccess, { filename }));
      return;
    }
    if (target === 'json') {
      const filename = `${baseName}-extracted.json`;
      triggerTextDownload(jsonOutput, filename, 'application/json');
      setExportMessage(formatTemplate(ui.exportSuccess, { filename }));
      return;
    }
    const filename = `${baseName}-extracted.csv`;
    triggerTextDownload(csvOutput, filename, 'text/csv');
    setExportMessage(formatTemplate(ui.exportSuccess, { filename }));
  };

  const formatTabs: { id: OutputFormat; label: string; ext: string }[] = [
    { id: 'txt', label: ui.tabTxt, ext: '.txt' },
    { id: 'md', label: ui.tabMd, ext: '.md' },
    { id: 'json', label: ui.tabJson, ext: '.json' },
    { id: 'csv', label: ui.tabCsv, ext: '.csv' },
  ];

  const activeTabExt = formatTabs.find((t) => t.id === format)?.ext ?? '.txt';

  const rangeErrorText = useMemo(() => {
    if (rangeResult.error === 'none') return '';
    if (rangeResult.error === 'empty') return ui.pageRangeErrorEmpty;
    const parts: string[] = [];
    if (rangeResult.invalidTokens.length > 0) {
      parts.push(
        formatTemplate(ui.pageRangeErrorInvalid, {
          tokens: rangeResult.invalidTokens.join(', '),
        }),
      );
    }
    if (rangeResult.outOfRangeTokens.length > 0) {
      parts.push(
        formatTemplate(ui.pageRangeErrorBounds, {
          tokens: rangeResult.outOfRangeTokens.join(', '),
          max: formatNumber(lang, allPages.length),
        }),
      );
    }
    return parts.join(' ');
  }, [rangeResult, ui, lang, allPages.length]);

  const cleanupToggles: {
    key: keyof CleanupOptions;
    label: string;
    hint: string;
  }[] = [
    {
      key: 'includePageSeparators',
      label: ui.optPageSeparators,
      hint: ui.optPageSeparatorsHint,
    },
    {
      key: 'dehyphenate',
      label: ui.optDehyphenate,
      hint: ui.optDehyphenateHint,
    },
    {
      key: 'unwrapLines',
      label: ui.optUnwrapLines,
      hint: ui.optUnwrapLinesHint,
    },
    {
      key: 'collapseBlankLines',
      label: ui.optCollapseBlankLines,
      hint: ui.optCollapseBlankLinesHint,
    },
    {
      key: 'trimTrailingWhitespace',
      label: ui.optTrimTrailing,
      hint: ui.optTrimTrailingHint,
    },
  ];

  return (
    <div dir={dir} className="split" style={{ alignItems: 'start' }}>
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconFileTypePdf size={20} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.sourceSectionTitle}</h2>
          </div>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            style={{
              border: isDragging
                ? '2px dashed var(--accent, #0d9488)'
                : '2px dashed rgba(100, 116, 139, 0.38)',
              borderRadius: '0.75rem',
              padding: '1.25rem 1rem',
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
                  disabled={isBusy !== 'idle'}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={18} aria-hidden />
                  {isBusy === 'parsing' ? ui.extractingPdf : ui.chooseFile}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy !== 'idle'}
                  onClick={() => void handleLoadSample()}
                >
                  <IconSparkles size={18} aria-hidden />
                  {isBusy === 'generating' ? ui.generatingSample : ui.loadSampleBtn}
                </button>
              </div>
            </div>
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
              <strong
                style={{
                  direction: 'ltr',
                  overflowWrap: 'anywhere',
                  fontSize: '0.94rem',
                }}
              >
                {source.filename}
              </strong>
              <span className="meta" style={{ fontSize: '0.84rem' }}>
                {formatTemplate(ui.fileMetaPages, {
                  count: formatNumber(lang, allPages.length),
                })}
                {fileSizeBytes > 0
                  ? ` · ${formatFileSize(fileSizeBytes, lang, {
                      b: ui.unitBytes,
                      kb: ui.unitKb,
                      mb: ui.unitMb,
                    })}`
                  : ''}
                {source.hasCompressedStreams ? ` · ${ui.fileMetaCompressed}` : ''}
              </span>
            </div>
            {sourceMode !== 'preview' && (
              <button type="button" className="btn" onClick={handleResetToPreview}>
                <IconTrash size={16} aria-hidden />
                {ui.removeFile}
              </button>
            )}
          </div>

          {sourceMode === 'preview' && (
            <div
              role="status"
              className="row"
              style={{
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.65rem 0.75rem',
                borderRadius: '0.6rem',
                background: 'rgba(13, 148, 136, 0.08)',
                fontSize: '0.88rem',
              }}
            >
              <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{ui.samplePreviewBanner}</span>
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

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <IconFileText size={20} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.pageRangeSectionTitle}</h2>
            </div>
            <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.pageRangeMatchedSummary, {
                selected: formatNumber(lang, selectedPages.length),
                total: formatNumber(lang, allPages.length),
                percent: formatPercent(lang, pageMatchFraction),
              })}
            </span>
          </div>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{ui.pageRangeLabel}</span>
            <input
              type="text"
              value={pageRangeInput}
              placeholder={ui.pageRangePlaceholder}
              aria-label={ui.pageRangeLabel}
              aria-invalid={rangeResult.error !== 'none'}
              onChange={(event) => setPageRangeInput(event.target.value)}
              style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
            />
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {ui.pageRangeHint}
            </span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPageRangeInput('');
                setSelectedPageNum(1);
              }}
            >
              {ui.pageRangePresetAll}
            </button>
            <button
              type="button"
              className="btn"
              disabled={allPages.length < 1}
              onClick={() => {
                setPageRangeInput('1');
                setSelectedPageNum(1);
              }}
            >
              {ui.pageRangePresetFirst}
            </button>
            {allPages.length >= 2 && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const sampleEnd = Math.min(2, allPages.length);
                  setPageRangeInput(
                    allPages.length >= 4 ? `1-${sampleEnd}, 4` : `1-${sampleEnd}`,
                  );
                  setSelectedPageNum(1);
                }}
              >
                {allPages.length >= 4 ? ui.pageRangePresetSample : ui.pageRangePresetFirstTwo}
              </button>
            )}
          </div>

          {rangeErrorText && (
            <div
              role="alert"
              className="row"
              style={{
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.6rem',
                background: 'rgba(225, 29, 72, 0.11)',
                fontSize: '0.86rem',
              }}
            >
              <IconAlertTriangle size={17} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{rangeErrorText}</span>
            </div>
          )}
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <IconAdjustments size={20} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.cleanupSectionTitle}</h2>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => setCleanup(DEFAULT_CLEANUP_OPTIONS)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetCleanupBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.6rem' }}>
            {cleanupToggles.map((item) => (
              <label
                key={item.key}
                className="row"
                style={{
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  cursor: 'pointer',
                  fontSize: '0.92rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={cleanup[item.key]}
                  onChange={(event) => updateCleanup(item.key, event.target.checked)}
                  style={{ marginTop: '0.2rem' }}
                />
                <span className="stack" style={{ gap: '0.1rem' }}>
                  <span style={{ fontWeight: 600 }}>{item.label}</span>
                  <span className="meta" style={{ fontSize: '0.82rem' }}>
                    {item.hint}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <div className="stack">
        {hasScannedAdvisory && (
          <div
            role="alert"
            className="panel row"
            style={{
              alignItems: 'flex-start',
              gap: '0.6rem',
              background: 'rgba(245, 158, 11, 0.12)',
            }}
          >
            <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong>{ui.advisoryScannedTitle}</strong>
              <span className="meta">{ui.advisoryScannedBody}</span>
            </div>
          </div>
        )}

        {hasCidAdvisory && (
          <div
            role="status"
            className="panel row"
            style={{
              alignItems: 'flex-start',
              gap: '0.6rem',
              background: 'rgba(59, 130, 246, 0.09)',
            }}
          >
            <IconInfoCircle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong>{ui.advisoryCidTitle}</strong>
              <span className="meta">{ui.advisoryCidBody}</span>
            </div>
          </div>
        )}

        {source.skippedStreams > 0 && (
          <div
            role="status"
            className="panel row"
            style={{ alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}
          >
            <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0 }} />
            <span>
              {formatTemplate(ui.advisorySkippedStreams, {
                count: formatNumber(lang, source.skippedStreams),
              })}
            </span>
          </div>
        )}

        <section className="panel">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statSelectedPages}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, selectedPages.length)} / {formatNumber(lang, allPages.length)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statWords}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, selectedWords)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statChars}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, selectedChars)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statLines}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, selectedLines)}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel stack">
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.outputSectionTitle}</h2>
            <span className="meta" style={{ fontSize: '0.82rem', fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.outputCharsMeta, {
                chars: formatNumber(lang, activeOutput.length),
              })}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={ui.outputTabsAria}
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.45rem' }}
          >
            {formatTabs.map((tab) => {
              const isSelected = format === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={isSelected ? 'btn primary' : 'btn'}
                  onClick={() => setFormat(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={activeOutput} common={common}>
              {ui.copyAllBtn}
            </Copy>
            <Copy text={activePage?.text ?? ''} common={common}>
              {activePage
                ? formatTemplate(ui.copyActivePageBtn, { page: activePage.page })
                : ui.copyActivePageFallback}
            </Copy>
            <button
              type="button"
              className="btn primary"
              disabled={!activeOutput}
              onClick={() => handleDownloadFormat(format)}
            >
              <IconDownload size={18} aria-hidden />
              {formatTemplate(ui.downloadActiveBtn, { ext: activeTabExt })}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn"
              disabled={!txtOutput}
              onClick={() => handleDownloadFormat('txt')}
            >
              <IconDownload size={15} aria-hidden />
              {ui.downloadTxtBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!mdOutput}
              onClick={() => handleDownloadFormat('md')}
            >
              <IconDownload size={15} aria-hidden />
              {ui.downloadMdBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!jsonOutput}
              onClick={() => handleDownloadFormat('json')}
            >
              <IconDownload size={15} aria-hidden />
              {ui.downloadJsonBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!csvOutput}
              onClick={() => handleDownloadFormat('csv')}
            >
              <IconDownload size={15} aria-hidden />
              {ui.downloadCsvBtn}
            </button>
          </div>

          {exportMessage && (
            <span className="meta" aria-live="polite" style={{ fontSize: '0.86rem' }}>
              {exportMessage}
            </span>
          )}

          {selectedPages.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.noPagesSelected}
            </p>
          ) : (
            <pre
              className="output"
              style={{
                direction: 'ltr',
                textAlign: 'left',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxHeight: '24rem',
                overflowY: 'auto',
                margin: 0,
                fontSize: '0.88rem',
                lineHeight: 1.55,
              }}
            >
              {activeOutput || ui.emptyOutputPlaceholder}
            </pre>
          )}
        </section>

        {selectedPages.length > 0 && (
          <section className="panel stack">
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.inspectorSectionTitle}</h2>
              {activePage && (
                <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.activePageMeta, {
                    words: formatNumber(lang, activePage.words),
                    chars: formatNumber(lang, activePage.chars),
                    lines: formatNumber(lang, activePage.lines),
                  })}
                </span>
              )}
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {selectedPages.map((page) => {
                const isActive = activePage?.page === page.page;
                return (
                  <button
                    key={page.page}
                    type="button"
                    aria-pressed={isActive}
                    className={isActive ? 'btn primary' : 'btn'}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                    onClick={() => setSelectedPageNum(page.page)}
                  >
                    {formatTemplate(ui.pageChipLabel, { page: page.page })}
                  </button>
                );
              })}
            </div>

            {activePage && (
              <pre
                className="output"
                style={{
                  direction: 'ltr',
                  textAlign: 'left',
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  maxHeight: '14rem',
                  overflowY: 'auto',
                  margin: 0,
                  fontSize: '0.88rem',
                  lineHeight: 1.55,
                }}
              >
                {activePage.text || ui.previewEmptyPage}
              </pre>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPage}</th>
                    <th>{ui.colWords}</th>
                    <th>{ui.colChars}</th>
                    <th>{ui.colLines}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedPages.map((page) => (
                    <tr
                      key={page.page}
                      style={{
                        background:
                          activePage?.page === page.page ? 'rgba(13, 148, 136, 0.08)' : undefined,
                      }}
                    >
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.2rem 0.55rem', fontSize: '0.84rem' }}
                          onClick={() => setSelectedPageNum(page.page)}
                        >
                          {formatTemplate(ui.pageChipLabel, { page: page.page })}
                        </button>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, page.words)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, page.chars)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, page.lines)}
                      </td>
                      <td>
                        {page.isLikelyEmpty ? ui.statusEmptyPage : ui.statusTextExtracted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
