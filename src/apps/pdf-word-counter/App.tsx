import { useMemo, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconDownload,
  IconFileText,
  IconFileTypePdf,
  IconFileUpload,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  analyzePageTexts,
  buildExtractedTxt,
  buildPerPageCsv,
  buildStatsSummaryText,
  computeTopKeywords,
  DEFAULT_DEMO_FILENAME,
  LARGE_FILE_THRESHOLD_BYTES,
  PdfParseError,
  SAMPLE_REPORT_TEXTS,
  sanitizeBaseFilename,
  splitDuration,
  TOP_KEYWORDS_LIMIT,
  type PageTextResult,
  type PdfWordCountReport,
} from './pdfWordCount';
import { generateSampleFourPagePdf, parseAndCountPdfFile } from './pdf';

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

function formatDurationLabel(minutes: number, ui: Record<string, string>): string {
  const parts = splitDuration(minutes);
  if (parts.totalSeconds === 0) return formatTemplate(ui.durationSecOnly, { sec: 0 });
  if (parts.minutes > 0 && parts.seconds > 0) {
    return formatTemplate(ui.durationMinSec, { min: parts.minutes, sec: parts.seconds });
  }
  if (parts.minutes > 0) return formatTemplate(ui.durationMinOnly, { min: parts.minutes });
  return formatTemplate(ui.durationSecOnly, { sec: parts.seconds });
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

function PerPageBarChart({
  pages,
  selectedPage,
  onSelectPage,
  lang,
  ui,
}: {
  pages: readonly PageTextResult[];
  selectedPage: number;
  onSelectPage: (pageNumber: number) => void;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const counts: number[] = pages.map((p) => p.words);
  const maxWords = counts.reduce((acc, n) => (n > acc ? n : acc), 0);
  const scaleMax = Math.max(10, Math.ceil(maxWords / 10) * 10);

  const chartHeight = 220;
  const padTop = 26;
  const padBottom = 34;
  const padLeft = 42;
  const padRight = 18;
  const plotHeight = chartHeight - padTop - padBottom;

  const minBarSlot = pages.length > 20 ? 32 : pages.length > 10 ? 48 : 74;
  const vbWidth = Math.max(520, padLeft + padRight + pages.length * minBarSlot);
  const plotWidth = vbWidth - padLeft - padRight;
  const slotWidth = pages.length > 0 ? plotWidth / pages.length : plotWidth;
  const barWidth = Math.max(14, Math.min(58, slotWidth * 0.62));
  const showValueLabels = pages.length <= 24;

  const yTicks: number[] = [0, Math.round(scaleMax / 2), scaleMax];
  const ariaLabel = formatTemplate(ui.chartAriaLabel, {
    pages: pages.length,
    max: formatNumber(lang, maxWords),
  });

  const handleBarKeyDown = (event: KeyboardEvent<SVGGElement>, pageNumber: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectPage(pageNumber);
    }
  };

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${vbWidth} ${chartHeight}`}
        style={{
          width: '100%',
          minWidth: pages.length > 16 ? `${vbWidth}px` : undefined,
          height: 'auto',
          display: 'block',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {yTicks.map((tick) => {
          const ratio = tick / scaleMax;
          const y = padTop + plotHeight - ratio * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={vbWidth - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.28 : 0.12}
                strokeDasharray={tick === 0 ? undefined : '4 4'}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.62}
              >
                {formatNumber(lang, tick)}
              </text>
            </g>
          );
        })}

        {pages.map((page, index) => {
          const isSelected = page.pageNumber === selectedPage;
          const xCenter = padLeft + index * slotWidth + slotWidth / 2;
          const x = xCenter - barWidth / 2;
          const ratio = scaleMax > 0 ? page.words / scaleMax : 0;
          const barHeight = page.words > 0 ? Math.max(4, ratio * plotHeight) : 2;
          const y = padTop + plotHeight - barHeight;
          const barFill = isSelected
            ? 'var(--accent, #0d9488)'
            : page.words === 0
              ? 'rgba(148, 163, 184, 0.35)'
              : 'rgba(13, 148, 136, 0.48)';
          const barAria = formatTemplate(ui.chartBarAria, {
            page: page.pageNumber,
            words: formatNumber(lang, page.words),
          });

          return (
            <g
              key={page.pageNumber}
              role="button"
              tabIndex={0}
              aria-label={barAria}
              aria-pressed={isSelected}
              onClick={() => onSelectPage(page.pageNumber)}
              onKeyDown={(event) => handleBarKeyDown(event, page.pageNumber)}
              style={{ cursor: 'pointer', outline: 'none' }}
            >
              <rect
                x={padLeft + index * slotWidth}
                y={padTop}
                width={slotWidth}
                height={plotHeight + padBottom}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={4}
                fill={barFill}
                stroke={isSelected ? 'var(--ink, #0f172a)' : 'none'}
                strokeWidth={isSelected ? 1.5 : 0}
              />
              {showValueLabels && (
                <text
                  x={xCenter}
                  y={Math.max(12, y - 6)}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={isSelected ? 700 : 500}
                  fill="currentColor"
                  fillOpacity={isSelected ? 0.95 : 0.72}
                >
                  {formatNumber(lang, page.words)}
                </text>
              )}
              <text
                x={xCenter}
                y={chartHeight - 12}
                textAnchor="middle"
                fontSize={11}
                fontWeight={isSelected ? 700 : 500}
                fill="currentColor"
                fillOpacity={isSelected ? 1 : 0.68}
              >
                {formatTemplate(ui.chartPagePrefix, { page: page.pageNumber })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialSampleReport = useMemo<PdfWordCountReport>(
    () =>
      analyzePageTexts(DEFAULT_DEMO_FILENAME, SAMPLE_REPORT_TEXTS, {
        filterStopwords: true,
        hasCompressedStreams: false,
      }),
    [],
  );

  const [report, setReport] = useState<PdfWordCountReport>(initialSampleReport);
  const [sourceMode, setSourceMode] = useState<'preview' | 'sample' | 'upload'>('preview');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isBusy, setIsBusy] = useState<'idle' | 'parsing' | 'generating'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<string>('');
  const [selectedPage, setSelectedPage] = useState<number>(1);
  const [showAllText, setShowAllText] = useState<boolean>(false);
  const [filterStopwords, setFilterStopwords] = useState<boolean>(true);

  const keywords = useMemo(
    () =>
      computeTopKeywords(report.fullText, {
        filterStopwords,
        limit: TOP_KEYWORDS_LIMIT,
      }),
    [report.fullText, filterStopwords],
  );

  const activePage: PageTextResult | undefined = useMemo(
    () => report.pages.find((p) => p.pageNumber === selectedPage) ?? report.pages[0],
    [report.pages, selectedPage],
  );

  const readingDurationText = useMemo(
    () => formatDurationLabel(report.metrics.readingMinutes, ui),
    [report.metrics.readingMinutes, ui],
  );

  const speakingDurationText = useMemo(
    () => formatDurationLabel(report.metrics.speakingMinutes, ui),
    [report.metrics.speakingMinutes, ui],
  );

  const summaryText = useMemo(
    () =>
      buildStatsSummaryText(report, {
        title: ui.summaryTitle,
        file: ui.summaryFileLabel,
        pages: ui.statPages,
        words: ui.statWords,
        charsWithSpaces: ui.statCharsWithSpaces,
        charsNoSpaces: ui.statCharsNoSpaces,
        uniqueWords: ui.statUniqueWords,
        sentences: ui.statSentences,
        paragraphs: ui.statParagraphs,
        avgWordsPerPage: ui.statAvgWordsPerPage,
        avgWordLength: ui.avgWordLengthLabel,
        readingTime: ui.readingTimeLabel,
        speakingTime: ui.speakingTimeLabel,
        readingDuration: readingDurationText,
        speakingDuration: speakingDurationText,
      }),
    [report, ui, readingDurationText, speakingDurationText],
  );

  const isLargeFile = sourceMode === 'upload' && fileSizeBytes >= LARGE_FILE_THRESHOLD_BYTES;

  const processPdfBytes = async (
    bytes: Uint8Array,
    filename: string,
    mode: 'sample' | 'upload',
  ) => {
    setErrorMessage('');
    setExportMessage('');
    setIsBusy('parsing');
    try {
      const parsed = await parseAndCountPdfFile(bytes, filename, filterStopwords);
      setReport(parsed);
      setSourceMode(mode);
      setFileSizeBytes(bytes.byteLength);
      setSelectedPage(1);
      setShowAllText(false);
      if (mode === 'sample') {
        setStatusMessage(formatTemplate(ui.sampleLoadedStatus, { filename }));
      } else {
        setStatusMessage('');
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
      const demo = await generateSampleFourPagePdf();
      await processPdfBytes(demo.bytes, demo.filename, 'sample');
    } catch (err) {
      setErrorMessage(mapParseError(err, ui));
      setIsBusy('idle');
    }
  };

  const handleResetToPreview = () => {
    setReport(initialSampleReport);
    setSourceMode('preview');
    setFileSizeBytes(0);
    setSelectedPage(1);
    setShowAllText(false);
    setErrorMessage('');
    setStatusMessage('');
    setExportMessage('');
  };

  const handleDownloadCsv = () => {
    const baseName = sanitizeBaseFilename(report.filename);
    const filename = `${baseName}-word-count.csv`;
    const csv = buildPerPageCsv(report, {
      page: ui.csvColPage,
      words: ui.csvColWords,
      charsWithSpaces: ui.csvColCharsWithSpaces,
      charsNoSpaces: ui.csvColCharsNoSpaces,
      sentences: ui.csvColSentences,
      paragraphs: ui.csvColParagraphs,
    });
    triggerTextDownload(csv, filename, 'text/csv');
    setExportMessage(formatTemplate(ui.exportSuccessCsv, { filename }));
  };

  const handleDownloadTxt = () => {
    const baseName = sanitizeBaseFilename(report.filename);
    const filename = `${baseName}-extracted.txt`;
    const txt = buildExtractedTxt(report, ui.pageHeaderTemplate);
    triggerTextDownload(txt, filename, 'text/plain');
    setExportMessage(formatTemplate(ui.exportSuccessTxt, { filename }));
  };

  const statItems: { label: string; value: string }[] = [
    { label: ui.statWords, value: formatNumber(lang, report.metrics.words) },
    { label: ui.statCharsWithSpaces, value: formatNumber(lang, report.metrics.charsWithSpaces) },
    { label: ui.statCharsNoSpaces, value: formatNumber(lang, report.metrics.charsNoSpaces) },
    { label: ui.statUniqueWords, value: formatNumber(lang, report.metrics.uniqueWords) },
    { label: ui.statSentences, value: formatNumber(lang, report.metrics.sentences) },
    { label: ui.statParagraphs, value: formatNumber(lang, report.metrics.paragraphs) },
    { label: ui.statPages, value: formatNumber(lang, report.pageCount) },
    {
      label: ui.statAvgWordsPerPage,
      value: formatNumber(lang, report.avgWordsPerPage, { maximumFractionDigits: 1 }),
    },
  ];

  const hasScannedAdvisory = report.advisories.includes('scannedOrEmpty');
  const hasCidAdvisory = report.advisories.includes('cidOrComplexFont');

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
                  {isBusy === 'parsing' ? ui.analyzingPdf : ui.chooseFile}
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
                {report.filename}
              </strong>
              <span className="meta" style={{ fontSize: '0.84rem' }}>
                {formatTemplate(ui.fileMetaPages, {
                  count: formatNumber(lang, report.pageCount),
                })}
                {fileSizeBytes > 0
                  ? ` · ${formatFileSize(fileSizeBytes, lang, {
                      b: ui.unitBytes,
                      kb: ui.unitKb,
                      mb: ui.unitMb,
                    })}`
                  : ''}
                {report.hasCompressedStreams ? ` · ${ui.fileMetaCompressed}` : ''}
              </span>
            </div>
            {sourceMode !== 'preview' && (
              <button type="button" className="btn" onClick={handleResetToPreview}>
                <IconRefresh size={16} aria-hidden />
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
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconClock size={20} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.paceSectionTitle}</h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.readingTimeLabel}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{readingDurationText}</strong>
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.readingWpmNote}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.speakingTimeLabel}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{speakingDurationText}</strong>
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.speakingWpmNote}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.avgWordLengthLabel}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.avgWordLengthUnit, {
                  value: formatNumber(lang, report.metrics.avgWordLength, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }),
                })}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconAdjustments size={20} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportSectionTitle}</h2>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={report.fullText} common={common}>
              {ui.copyTextLabel}
            </Copy>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryLabel}
            </Copy>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={report.pages.length === 0}
              onClick={handleDownloadCsv}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadCsvBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!report.fullText}
              onClick={handleDownloadTxt}
            >
              <IconFileText size={18} aria-hidden />
              {ui.downloadTxtBtn}
            </button>
          </div>

          {exportMessage && (
            <span className="meta" aria-live="polite" style={{ fontSize: '0.86rem' }}>
              {exportMessage}
            </span>
          )}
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

        {report.skippedStreams > 0 && (
          <div
            role="status"
            className="panel row"
            style={{ alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}
          >
            <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0 }} />
            <span>
              {formatTemplate(ui.advisorySkippedStreams, {
                count: formatNumber(lang, report.skippedStreams),
              })}
            </span>
          </div>
        )}

        <section className="panel">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {statItems.map((item) => (
              <div key={item.label} className="stat">
                <span className="meta">{item.label}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{item.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartSectionTitle}</h2>
            <span className="meta" style={{ fontSize: '0.88rem' }}>
              {ui.chartHint}
            </span>
          </div>
          <PerPageBarChart
            pages={report.pages}
            selectedPage={activePage?.pageNumber ?? 1}
            onSelectPage={(pageNum) => {
              setSelectedPage(pageNum);
              setShowAllText(false);
            }}
            lang={lang}
            ui={ui}
          />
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
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                {showAllText
                  ? formatTemplate(ui.previewAllTitle, {
                      count: formatNumber(lang, report.pageCount),
                    })
                  : formatTemplate(ui.previewSectionTitle, {
                      page: formatNumber(lang, activePage?.pageNumber ?? 1),
                    })}
              </h2>
              {!showAllText && activePage && (
                <span className="meta" style={{ fontSize: '0.86rem', fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.previewMeta, {
                    words: formatNumber(lang, activePage.words),
                    chars: formatNumber(lang, activePage.charsWithSpaces),
                    sentences: formatNumber(lang, activePage.sentences),
                  })}
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => setShowAllText((prev) => !prev)}
            >
              <IconFileText size={16} aria-hidden />
              {showAllText
                ? formatTemplate(ui.previewBackToPage, {
                    page: formatNumber(lang, activePage?.pageNumber ?? 1),
                  })
                : ui.previewAllPagesBtn}
            </button>
          </div>

          <pre
            className="output"
            dir="auto"
            style={{
              margin: 0,
              maxHeight: '280px',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'inherit',
              fontSize: '0.92rem',
              lineHeight: 1.55,
            }}
          >
            {showAllText
              ? report.fullText || ui.previewEmptyPage
              : activePage?.text || ui.previewEmptyPage}
          </pre>
        </section>

        <section className="panel stack">
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <IconTable size={20} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.keywordsSectionTitle}</h2>
            </div>

            <label
              className="row"
              style={{
                alignItems: 'center',
                gap: '0.45rem',
                cursor: 'pointer',
                fontSize: '0.9rem',
              }}
            >
              <input
                type="checkbox"
                checked={filterStopwords}
                onChange={(event) => setFilterStopwords(event.target.checked)}
              />
              <span>{ui.stopwordFilterLabel}</span>
            </label>
          </div>

          <span className="meta" style={{ fontSize: '0.84rem' }}>
            {ui.stopwordFilterHint}
          </span>

          {keywords.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.keywordsEmpty}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '3rem' }}>{ui.colRank}</th>
                    <th>{ui.colKeyword}</th>
                    <th style={{ width: '5.5rem' }}>{ui.colCount}</th>
                    <th style={{ width: '9rem' }}>{ui.colShare}</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {keywords.map((entry, idx) => {
                    const maxShare = keywords[0]?.share || 1;
                    const barPct = Math.max(4, Math.min(100, Math.round((entry.share / maxShare) * 100)));
                    return (
                      <tr key={entry.word}>
                        <td>{formatNumber(lang, idx + 1)}</td>
                        <td style={{ fontWeight: 600 }}>{entry.word}</td>
                        <td>{formatNumber(lang, entry.count)}</td>
                        <td>
                          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ minWidth: '2.6rem' }}>
                              {formatPercent(lang, entry.share)}
                            </span>
                            <span
                              aria-hidden="true"
                              style={{
                                display: 'inline-block',
                                height: '6px',
                                width: '4.5rem',
                                borderRadius: '999px',
                                background: 'rgba(148, 163, 184, 0.25)',
                                overflow: 'hidden',
                              }}
                            >
                              <span
                                style={{
                                  display: 'block',
                                  height: '100%',
                                  width: `${barPct}%`,
                                  background: 'var(--accent, #0d9488)',
                                }}
                              />
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
