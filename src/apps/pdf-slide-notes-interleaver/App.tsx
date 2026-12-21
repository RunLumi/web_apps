import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconFilePlus,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconLayoutGrid,
  IconRefresh,
  IconStack2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildHandoutPageLayout,
  buildNotePageLayout,
  buildOutputFilename,
  buildPreviewTokens,
  computeInterleavePlan,
  DEFAULT_DEMO_SLIDE_COUNT,
  DEFAULT_INTERLEAVE_CONFIG,
  DEFAULT_SLIDE_HEIGHT_PT,
  DEFAULT_SLIDE_WIDTH_PT,
  INK_THEME_IDS,
  INK_THEMES,
  MAX_COPIES,
  MAX_EVERY_N,
  MAX_MARGIN_MM,
  MAX_PDF_BYTES,
  MAX_SKIP_SLIDES,
  MAX_SLIDE_RATIO_PCT,
  MAX_SPACING_MM,
  MIN_COPIES,
  MIN_EVERY_N,
  MIN_MARGIN_MM,
  MIN_SKIP_SLIDES,
  MIN_SLIDE_RATIO_PCT,
  MIN_SPACING_MM,
  NOTE_STYLE_IDS,
  PAGE_SIZE_MODE_IDS,
  PLACEMENT_IDS,
  resolvePageDimensions,
  SPLIT_ORIENTATION_IDS,
  validateInterleaveConfig,
  WORKFLOW_IDS,
  type InkThemeId,
  type InterleaveConfig,
  type InterleavePlan,
  type NoteAreaGeometry,
  type NoteStyleId,
  type PageSizeModeId,
  type PageSizePt,
  type PlacementId,
  type PreviewToken,
  type Rect,
  type RulingMarks,
  type SplitOrientationId,
  type WorkflowId,
} from './interleave';
import {
  createDemoDeckPdf,
  inspectPdfBytes,
  interleavePdf,
  InterleavePdfError,
} from './pdf';

interface LoadedDeck {
  name: string;
  bytes: Uint8Array;
  byteSize: number;
  pageCount: number;
  pageSizes: PageSizePt[];
  firstPageWidthPt: number;
  firstPageHeightPt: number;
  hasMixedSizes: boolean;
  isDemo: boolean;
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatNumber(lang: AppProps['lang'], value: number, maxDecimals = 0): string {
  return new Intl.NumberFormat(getLocale(lang).code, {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

function formatPercentValue(lang: AppProps['lang'], fraction: number): string {
  return new Intl.NumberFormat(getLocale(lang).code, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(fraction);
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function workflowLabel(id: WorkflowId, ui: Record<string, string>): string {
  return id === 'interleave' ? ui.workflowInterleave : ui.workflowHandout;
}

function placementLabel(id: PlacementId, ui: Record<string, string>): string {
  return id === 'after' ? ui.placementAfter : ui.placementBefore;
}

function pageSizeLabel(id: PageSizeModeId, ui: Record<string, string>): string {
  switch (id) {
    case 'match':
      return ui.sizeMatch;
    case 'letter-portrait':
      return ui.sizeLetterPortrait;
    case 'letter-landscape':
      return ui.sizeLetterLandscape;
    case 'a4-portrait':
      return ui.sizeA4Portrait;
    case 'a4-landscape':
      return ui.sizeA4Landscape;
  }
}

function splitLabel(id: SplitOrientationId, ui: Record<string, string>): string {
  return id === 'stacked' ? ui.splitStacked : ui.splitSideBySide;
}

function noteStyleLabel(id: NoteStyleId, ui: Record<string, string>): string {
  switch (id) {
    case 'lined':
      return ui.styleLined;
    case 'dot':
      return ui.styleDot;
    case 'grid':
      return ui.styleGrid;
    case 'cornell':
      return ui.styleCornell;
    case 'blank':
      return ui.styleBlank;
    case 'checklist':
      return ui.styleChecklist;
  }
}

function inkLabel(id: InkThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'light-gray':
      return ui.inkLightGray;
    case 'slate-blue':
      return ui.inkSlateBlue;
    case 'warm-sepia':
      return ui.inkWarmSepia;
    case 'dark-print':
      return ui.inkDarkPrint;
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof InterleavePdfError) {
    switch (err.code) {
      case 'ENCRYPTED_PDF':
        return ui.errorEncryptedPdf;
      case 'EMPTY_PDF':
        return ui.errorEmptyPdf;
      case 'TOO_MANY_SLIDES':
        return ui.errorTooManySlides;
      case 'TOO_MANY_OUTPUT_PAGES':
        return ui.errorTooManyOutput;
      case 'INVALID_PDF':
      default:
        return ui.errorInvalidPdf;
    }
  }
  return ui.errorBuildFailed;
}

function SvgRuling({
  style,
  ruling,
  box,
  primaryHex,
  ruleHex,
}: {
  style: Exclude<NoteStyleId, 'cornell'>;
  ruling: RulingMarks;
  box: Rect;
  primaryHex: string;
  ruleHex: string;
}) {
  if (style === 'blank') return null;

  if (style === 'lined') {
    return (
      <g>
        {ruling.horizontalYs.map((y, idx) => (
          <line
            key={`l-${idx}`}
            x1={box.x}
            y1={y}
            x2={box.x + box.width}
            y2={y}
            stroke={ruleHex}
            strokeWidth={0.9}
          />
        ))}
      </g>
    );
  }

  if (style === 'grid') {
    return (
      <g>
        {ruling.horizontalYs.map((y, idx) => (
          <line
            key={`gh-${idx}`}
            x1={box.x}
            y1={y}
            x2={box.x + box.width}
            y2={y}
            stroke={ruleHex}
            strokeWidth={0.75}
          />
        ))}
        {ruling.verticalXs.map((x, idx) => (
          <line
            key={`gv-${idx}`}
            x1={x}
            y1={box.y}
            x2={x}
            y2={box.y + box.height}
            stroke={ruleHex}
            strokeWidth={0.75}
          />
        ))}
      </g>
    );
  }

  if (style === 'dot') {
    const dots: { x: number; y: number }[] = [];
    const maxDots = 1800;
    outer: for (let yi = 0; yi < ruling.dotYs.length; yi += 1) {
      for (let xi = 0; xi < ruling.dotXs.length; xi += 1) {
        dots.push({ x: ruling.dotXs[xi], y: ruling.dotYs[yi] });
        if (dots.length >= maxDots) break outer;
      }
    }
    return (
      <g>
        {dots.map((d, idx) => (
          <circle key={`d-${idx}`} cx={d.x} cy={d.y} r={1.05} fill={ruleHex} />
        ))}
      </g>
    );
  }

  return (
    <g>
      {ruling.checkboxes.map((cb, idx) => (
        <g key={`cb-${idx}`}>
          <rect
            x={cb.x}
            y={cb.y}
            width={cb.size}
            height={cb.size}
            fill="none"
            stroke={primaryHex}
            strokeWidth={1.1}
            rx={1}
          />
          <line
            x1={cb.lineStartX}
            y1={cb.lineY}
            x2={cb.lineEndX}
            y2={cb.lineY}
            stroke={ruleHex}
            strokeWidth={0.9}
          />
        </g>
      ))}
    </g>
  );
}

function SvgNoteArea({
  noteArea,
  themeId,
  ui,
}: {
  noteArea: NoteAreaGeometry;
  themeId: InkThemeId;
  ui: Record<string, string>;
}) {
  const theme = INK_THEMES[themeId];
  if (noteArea.style === 'blank') {
    return (
      <rect
        x={noteArea.outerBox.x}
        y={noteArea.outerBox.y}
        width={noteArea.outerBox.width}
        height={noteArea.outerBox.height}
        fill="none"
        stroke={theme.ruleHex}
        strokeWidth={1}
        strokeDasharray="4 4"
      />
    );
  }

  if (noteArea.style === 'cornell' && noteArea.cornell) {
    const c = noteArea.cornell;
    return (
      <g>
        <rect
          x={c.cueLabelBar.x}
          y={c.cueLabelBar.y}
          width={c.cueLabelBar.width}
          height={c.cueLabelBar.height}
          fill={theme.tintHex}
        />
        <rect
          x={c.notesLabelBar.x}
          y={c.notesLabelBar.y}
          width={c.notesLabelBar.width}
          height={c.notesLabelBar.height}
          fill={theme.tintHex}
        />
        <rect
          x={c.summaryLabelBar.x}
          y={c.summaryLabelBar.y}
          width={c.summaryLabelBar.width}
          height={c.summaryLabelBar.height}
          fill={theme.tintHex}
        />
        <text
          x={c.cueLabelBar.x + 6}
          y={c.cueLabelBar.y + c.cueLabelBar.height - 4}
          fontSize={8.5}
          fontWeight={700}
          fill={theme.subtleHex}
        >
          {ui.pdfCueLabel.toUpperCase()}
        </text>
        <text
          x={c.notesLabelBar.x + 6}
          y={c.notesLabelBar.y + c.notesLabelBar.height - 4}
          fontSize={8.5}
          fontWeight={700}
          fill={theme.subtleHex}
        >
          {ui.pdfNotesLabel.toUpperCase()}
        </text>
        <text
          x={c.summaryLabelBar.x + 6}
          y={c.summaryLabelBar.y + c.summaryLabelBar.height - 4}
          fontSize={8.5}
          fontWeight={700}
          fill={theme.subtleHex}
        >
          {ui.pdfSummaryLabel.toUpperCase()}
        </text>
        <SvgRuling
          style="lined"
          ruling={c.cueRuling}
          box={c.cueInner}
          primaryHex={theme.primaryHex}
          ruleHex={theme.ruleHex}
        />
        <SvgRuling
          style="lined"
          ruling={c.notesRuling}
          box={c.notesInner}
          primaryHex={theme.primaryHex}
          ruleHex={theme.ruleHex}
        />
        <SvgRuling
          style="lined"
          ruling={c.summaryRuling}
          box={c.summaryInner}
          primaryHex={theme.primaryHex}
          ruleHex={theme.ruleHex}
        />
        <rect
          x={c.body.x}
          y={c.body.y}
          width={c.body.width}
          height={c.body.height}
          fill="none"
          stroke={theme.primaryHex}
          strokeWidth={1.3}
        />
        <line
          x1={c.notesBox.x}
          y1={c.body.y}
          x2={c.notesBox.x}
          y2={c.summaryBox.y}
          stroke={theme.primaryHex}
          strokeWidth={1.1}
        />
        <line
          x1={c.body.x}
          y1={c.summaryBox.y}
          x2={c.body.x + c.body.width}
          y2={c.summaryBox.y}
          stroke={theme.primaryHex}
          strokeWidth={1.1}
        />
      </g>
    );
  }

  const nonCornellStyle = noteArea.style === 'cornell' ? 'lined' : noteArea.style;
  return (
    <SvgRuling
      style={nonCornellStyle}
      ruling={noteArea.ruling}
      box={noteArea.outerBox}
      primaryHex={theme.primaryHex}
      ruleHex={theme.ruleHex}
    />
  );
}

function SequenceStripSvg({
  tokens,
  plan,
  noteStyle,
  inkTheme,
  ui,
}: {
  tokens: PreviewToken[];
  plan: InterleavePlan;
  noteStyle: NoteStyleId;
  inkTheme: InkThemeId;
  ui: Record<string, string>;
}) {
  const theme = INK_THEMES[inkTheme];
  const cardW = 48;
  const cardH = 38;
  const gap = 14;
  const padX = 10;
  const padY = 10;
  const count = Math.max(1, tokens.length);
  const svgW = padX * 2 + count * cardW + Math.max(0, count - 1) * gap;
  const svgH = padY * 2 + cardH + 14;

  const aria = formatTemplate(ui.sequenceAria, {
    original: plan.originalPages,
    final: plan.finalPages,
  });

  return (
    <svg
      role="img"
      aria-label={aria}
      viewBox={`0 0 ${svgW} ${svgH}`}
      style={{ width: '100%', maxWidth: `${Math.max(320, svgW)}px`, height: 'auto', display: 'block' }}
    >
      {tokens.map((tok, idx) => {
        const x = padX + idx * (cardW + gap);
        const y = padY;
        const showArrow = idx < tokens.length - 1;
        const arrowX1 = x + cardW + 2;
        const arrowX2 = x + cardW + gap - 2;
        const arrowY = y + cardH / 2;

        if (tok.kind === 'ellipsis') {
          return (
            <g key={`ell-${idx}`}>
              <rect
                x={x}
                y={y}
                width={cardW}
                height={cardH}
                rx={5}
                fill="#f8fafc"
                stroke="#cbd5e1"
                strokeWidth={1}
                strokeDasharray="3 2"
              />
              <text
                x={x + cardW / 2}
                y={y + cardH / 2 + 4}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={600}
                fill="#475569"
              >
                {formatTemplate(ui.sequenceMore, { count: tok.hiddenCount })}
              </text>
              {showArrow && (
                <g>
                  <line x1={arrowX1} y1={arrowY} x2={arrowX2} y2={arrowY} stroke="#94a3b8" strokeWidth={1.2} />
                  <polygon points={`${arrowX2},${arrowY} ${arrowX2 - 3.5},${arrowY - 2.5} ${arrowX2 - 3.5},${arrowY + 2.5}`} fill="#94a3b8" />
                </g>
              )}
            </g>
          );
        }

        const item = tok.item;
        const isSlide = item.kind === 'slide';
        const isHandout = item.kind === 'handout';
        const fill = isSlide ? '#1e293b' : isHandout ? '#eff6ff' : '#ffffff';
        const stroke = isSlide ? '#0f172a' : isHandout ? '#2563eb' : theme.primaryHex;
        const labelColor = isSlide ? '#ffffff' : isHandout ? '#1d4ed8' : theme.textHex;

        return (
          <g key={`tok-${item.outputPageNumber}`}>
            <rect
              x={x}
              y={y}
              width={cardW}
              height={cardH}
              rx={4}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.25}
            />
            {isSlide && (
              <>
                <rect x={x + 6} y={y + 8} width={cardW - 12} height={4} rx={1} fill="#60a5fa" />
                <rect x={x + 6} y={y + 16} width={cardW - 18} height={3} rx={1} fill="#94a3b8" />
                <rect x={x + 6} y={y + 22} width={cardW - 14} height={3} rx={1} fill="#64748b" />
              </>
            )}
            {item.kind === 'note' && noteStyle !== 'blank' && (
              <>
                <line x1={x + 7} y1={y + 10} x2={x + cardW - 7} y2={y + 10} stroke={theme.ruleHex} strokeWidth={1} />
                <line x1={x + 7} y1={y + 17} x2={x + cardW - 7} y2={y + 17} stroke={theme.ruleHex} strokeWidth={1} />
                <line x1={x + 7} y1={y + 24} x2={x + cardW - 7} y2={y + 24} stroke={theme.ruleHex} strokeWidth={1} />
                <line x1={x + 7} y1={y + 31} x2={x + cardW - 7} y2={y + 31} stroke={theme.ruleHex} strokeWidth={1} />
                {noteStyle === 'cornell' && (
                  <line x1={x + 17} y1={y + 6} x2={x + 17} y2={y + 27} stroke={theme.primaryHex} strokeWidth={0.9} />
                )}
              </>
            )}
            {isHandout && (
              <>
                <rect x={x + 7} y={y + 6} width={cardW - 14} height={13} rx={1.5} fill="#1e293b" />
                <line x1={x + 7} y1={y + 24} x2={x + cardW - 7} y2={y + 24} stroke={theme.ruleHex} strokeWidth={1} />
                <line x1={x + 7} y1={y + 30} x2={x + cardW - 7} y2={y + 30} stroke={theme.ruleHex} strokeWidth={1} />
              </>
            )}
            <text
              x={x + cardW / 2}
              y={y + cardH + 12}
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              fill={isSlide ? '#0f172a' : labelColor}
            >
              {item.chipLabel}
            </text>
            {showArrow && (
              <g>
                <line x1={arrowX1} y1={arrowY} x2={arrowX2} y2={arrowY} stroke="#94a3b8" strokeWidth={1.2} />
                <polygon points={`${arrowX2},${arrowY} ${arrowX2 - 3.5},${arrowY - 2.5} ${arrowX2 - 3.5},${arrowY + 2.5}`} fill="#94a3b8" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<InterleaveConfig>(DEFAULT_INTERLEAVE_CONFIG);
  const [deck, setDeck] = useState<LoadedDeck | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [loadingDeck, setLoadingDeck] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeConfig = useMemo(() => validateInterleaveConfig(config), [config]);

  const effectiveSlideCount = deck?.pageCount ?? DEFAULT_DEMO_SLIDE_COUNT;
  const effectiveSlideSize: PageSizePt = deck
    ? { width: deck.firstPageWidthPt, height: deck.firstPageHeightPt }
    : { width: DEFAULT_SLIDE_WIDTH_PT, height: DEFAULT_SLIDE_HEIGHT_PT };

  const plan = useMemo(
    () =>
      computeInterleavePlan(
        effectiveSlideCount,
        safeConfig,
        deck ? deck.pageSizes : undefined,
      ),
    [effectiveSlideCount, safeConfig, deck],
  );

  const previewTokens = useMemo(() => buildPreviewTokens(plan, 9), [plan]);

  const previewTargetSize = useMemo(
    () =>
      resolvePageDimensions(
        safeConfig.pageSizeMode,
        effectiveSlideSize,
        safeConfig.workflow,
        safeConfig.splitOrientation,
      ),
    [safeConfig.pageSizeMode, effectiveSlideSize, safeConfig.workflow, safeConfig.splitOrientation],
  );

  const previewNoteLayout = useMemo(
    () => buildNotePageLayout(previewTargetSize.width, previewTargetSize.height, safeConfig),
    [previewTargetSize.width, previewTargetSize.height, safeConfig],
  );

  const previewHandoutLayout = useMemo(
    () =>
      buildHandoutPageLayout(
        previewTargetSize.width,
        previewTargetSize.height,
        effectiveSlideSize.width,
        effectiveSlideSize.height,
        safeConfig,
      ),
    [
      previewTargetSize.width,
      previewTargetSize.height,
      effectiveSlideSize.width,
      effectiveSlideSize.height,
      safeConfig,
    ],
  );

  const activeLayout =
    safeConfig.workflow === 'handout-2up' ? previewHandoutLayout : previewNoteLayout;
  const outputFilename = buildOutputFilename(
    deck?.name ?? 'demo-deck.pdf',
    safeConfig.workflow,
    safeConfig.noteStyle,
  );
  const theme = INK_THEMES[safeConfig.inkTheme];
  const sizeUnits = { b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb };

  const updateConfig = <K extends keyof InterleaveConfig>(key: K, value: InterleaveConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setErrorMsg('');
  };

  const handleLoadFile = async (file: File) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(ui.errorNotPdf);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMsg(ui.errorTooLarge);
      return;
    }
    setLoadingDeck(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const info = await inspectPdfBytes(bytes);
      setDeck({
        name: file.name,
        bytes,
        byteSize: bytes.byteLength,
        pageCount: info.pageCount,
        pageSizes: info.pageSizes,
        firstPageWidthPt: info.firstPageWidthPt,
        firstPageHeightPt: info.firstPageHeightPt,
        hasMixedSizes: info.hasMixedSizes,
        isDemo: false,
      });
      setStatusMsg(
        formatTemplate(ui.statusReadyFile, {
          name: file.name,
          pages: info.pageCount,
          size: formatFileSize(bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setLoadingDeck(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleLoadFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleLoadFile(file);
    }
  };

  const handleLoadDemo = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setLoadingDeck(true);
    try {
      const bytes = await createDemoDeckPdf();
      const info = await inspectPdfBytes(bytes);
      setDeck({
        name: 'demo-deck.pdf',
        bytes,
        byteSize: bytes.byteLength,
        pageCount: info.pageCount,
        pageSizes: info.pageSizes,
        firstPageWidthPt: info.firstPageWidthPt,
        firstPageHeightPt: info.firstPageHeightPt,
        hasMixedSizes: info.hasMixedSizes,
        isDemo: true,
      });
      setStatusMsg(ui.statusReadyDemo);
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setLoadingDeck(false);
    }
  };

  const handleClearDeck = () => {
    setDeck(null);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_INTERLEAVE_CONFIG);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleGeneratePdf = async () => {
    if (!deck) {
      setErrorMsg(ui.noFileLoaded);
      return;
    }
    if (plan.exceedsMaxOutput) {
      setErrorMsg(ui.errorTooManyOutput);
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    setGenerating(true);
    try {
      const result = await interleavePdf(deck.bytes, deck.name, safeConfig, {
        slideNotesHeading: ui.pdfSlideNotesHeading,
        slidesRangeHeading: ui.pdfSlidesRangeHeading,
        dateLabel: ui.pdfDateLabel,
        pageFooter: ui.pdfPageFooter,
        cueLabel: ui.pdfCueLabel,
        notesLabel: ui.pdfNotesLabel,
        summaryLabel: ui.pdfSummaryLabel,
        copySuffix: ui.pdfCopySuffix,
      });
      triggerPdfDownload(result.bytes, result.filename);
      setStatusMsg(
        formatTemplate(ui.statusGenerated, {
          filename: result.filename,
          pages: result.plan.finalPages,
          size: formatFileSize(result.bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setGenerating(false);
    }
  };

  const previewAria = formatTemplate(ui.previewAria, {
    style: noteStyleLabel(safeConfig.noteStyle, ui),
    lines: activeLayout.noteArea.lineCount,
  });

  const maxPreviewW = 460;
  const aspect = activeLayout.pageHeight / Math.max(1, activeLayout.pageWidth);
  const displayHeight = Math.min(440, Math.round(maxPreviewW * aspect));

  return (
    <div className="split">
      {/* LEFT PANEL: Controls */}
      <div className="stack">
        {/* Source PDF Uploader */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <strong className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
              <IconFileTypePdf size={18} aria-hidden />
              {ui.sectionSource}
            </strong>
            {deck && (
              <span className="meta">
                {deck.isDemo ? ui.demoBadge : ui.uploadedBadge}
              </span>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${dragActive ? '#2563eb' : 'var(--line, #cbd5e1)'}`,
              borderRadius: '10px',
              padding: '1rem',
              textAlign: 'center',
              background: dragActive ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              aria-label={ui.browseFile}
            />
            <div className="stack" style={{ gap: '0.5rem', alignItems: 'center' }}>
              <IconUpload size={22} aria-hidden />
              <div>{ui.uploadPrompt}</div>
              <div className="meta">{ui.uploadHint}</div>
              <div className="actions" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={loadingDeck || generating}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconFilePlus size={17} aria-hidden />
                  {ui.browseFile}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={loadingDeck || generating}
                  onClick={() => void handleLoadDemo()}
                >
                  <IconStack2 size={17} aria-hidden />
                  {loadingDeck ? ui.loadingDemo : ui.loadDemoDeck}
                </button>
              </div>
            </div>
          </div>

          {deck ? (
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div className="stack" style={{ gap: '0.15rem', minWidth: 0 }}>
                <strong style={{ wordBreak: 'break-word' }}>{deck.name}</strong>
                <span className="meta">
                  {formatTemplate(ui.sourceSummary, {
                    pages: formatNumber(lang, deck.pageCount),
                    w: formatNumber(lang, deck.firstPageWidthPt, 1),
                    h: formatNumber(lang, deck.firstPageHeightPt, 1),
                  })}
                  {deck.hasMixedSizes ? ` • ${ui.mixedSizesNote}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn"
                disabled={loadingDeck || generating}
                onClick={handleClearDeck}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clearFile}
              </button>
            </div>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.noFileLoaded}
            </p>
          )}
        </section>

        {/* Workflow Mode */}
        <section className="panel stack">
          <strong className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
            <IconLayoutGrid size={18} aria-hidden />
            {ui.sectionWorkflow}
          </strong>
          <div className="actions">
            {WORKFLOW_IDS.map((wf) => (
              <button
                key={wf}
                type="button"
                className={`btn${safeConfig.workflow === wf ? ' primary' : ''}`}
                aria-pressed={safeConfig.workflow === wf}
                onClick={() => updateConfig('workflow', wf)}
              >
                {wf === 'interleave' ? (
                  <IconFileText size={16} aria-hidden />
                ) : (
                  <IconLayoutGrid size={16} aria-hidden />
                )}
                {workflowLabel(wf, ui)}
              </button>
            ))}
          </div>

          {safeConfig.workflow === 'interleave' ? (
            <div className="stack">
              <div className="meta">{ui.sectionInterleaveRules}</div>
              <Range
                label={ui.everyNLabel}
                value={safeConfig.everyN}
                min={MIN_EVERY_N}
                max={MAX_EVERY_N}
                step={1}
                unit={ui.everyNSuffix}
                onChange={(val) => updateConfig('everyN', val)}
              />
              <div className="pair">
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span>{ui.placementLabel}</span>
                  <select
                    value={safeConfig.placement}
                    onChange={(e) => updateConfig('placement', e.target.value as PlacementId)}
                  >
                    {PLACEMENT_IDS.map((p) => (
                      <option key={p} value={p}>
                        {placementLabel(p, ui)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span>{ui.copiesLabel}</span>
                  <select
                    value={safeConfig.copiesPerInsert}
                    onChange={(e) => updateConfig('copiesPerInsert', Number(e.target.value))}
                  >
                    {Array.from({ length: MAX_COPIES - MIN_COPIES + 1 }, (_, i) => MIN_COPIES + i).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                          {ui.copiesSuffix}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <div className="stack">
              <div className="meta">{ui.sectionHandoutRules}</div>
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.splitOrientationLabel}</span>
                <select
                  value={safeConfig.splitOrientation}
                  onChange={(e) =>
                    updateConfig('splitOrientation', e.target.value as SplitOrientationId)
                  }
                >
                  {SPLIT_ORIENTATION_IDS.map((o) => (
                    <option key={o} value={o}>
                      {splitLabel(o, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <Range
                label={ui.slideRatioLabel}
                value={safeConfig.slideRatioPct}
                min={MIN_SLIDE_RATIO_PCT}
                max={MAX_SLIDE_RATIO_PCT}
                step={1}
                unit={ui.unitPct}
                onChange={(val) => updateConfig('slideRatioPct', val)}
              />
            </div>
          )}

          <div className="pair">
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.skipFirstLabel}</span>
              <input
                type="number"
                min={MIN_SKIP_SLIDES}
                max={MAX_SKIP_SLIDES}
                value={safeConfig.skipFirst}
                onChange={(e) => updateConfig('skipFirst', Number(e.target.value))}
              />
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.skipLastLabel}</span>
              <input
                type="number"
                min={MIN_SKIP_SLIDES}
                max={MAX_SKIP_SLIDES}
                value={safeConfig.skipLast}
                onChange={(e) => updateConfig('skipLast', Number(e.target.value))}
              />
            </label>
          </div>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span>{ui.pageSizeLabel}</span>
            <select
              value={safeConfig.pageSizeMode}
              onChange={(e) => updateConfig('pageSizeMode', e.target.value as PageSizeModeId)}
            >
              {PAGE_SIZE_MODE_IDS.map((s) => (
                <option key={s} value={s}>
                  {pageSizeLabel(s, ui)}
                </option>
              ))}
            </select>
          </label>
        </section>

        {/* Note Style & Appearance */}
        <section className="panel stack">
          <strong className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.sectionNoteStyle}
          </strong>

          <div className="pair">
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.noteStyleLabel}</span>
              <select
                value={safeConfig.noteStyle}
                onChange={(e) => updateConfig('noteStyle', e.target.value as NoteStyleId)}
              >
                {NOTE_STYLE_IDS.map((st) => (
                  <option key={st} value={st}>
                    {noteStyleLabel(st, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.inkThemeLabel}</span>
              <select
                value={safeConfig.inkTheme}
                onChange={(e) => updateConfig('inkTheme', e.target.value as InkThemeId)}
              >
                {INK_THEME_IDS.map((th) => (
                  <option key={th} value={th}>
                    {inkLabel(th, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <Range
              label={ui.spacingLabel}
              value={safeConfig.spacingMm}
              min={MIN_SPACING_MM}
              max={MAX_SPACING_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(val) => updateConfig('spacingMm', val)}
            />
            <Range
              label={ui.marginLabel}
              value={safeConfig.marginMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(val) => updateConfig('marginMm', val)}
            />
          </div>

          <label className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={safeConfig.showHeader}
              onChange={(e) => updateConfig('showHeader', e.target.checked)}
            />
            <span>{ui.showHeaderLabel}</span>
          </label>
          <label className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={safeConfig.showFooter}
              onChange={(e) => updateConfig('showFooter', e.target.checked)}
            />
            <span>{ui.showFooterLabel}</span>
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!deck || generating || plan.exceedsMaxOutput}
              onClick={() => void handleGeneratePdf()}
            >
              <IconDownload size={18} aria-hidden />
              {generating ? ui.generatingBtn : ui.generateBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={generating}
              onClick={handleResetDefaults}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults || common.reset}
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="row" style={{ gap: '0.45rem', alignItems: 'center', color: '#b91c1c' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{errorMsg}</span>
            </div>
          )}
          {plan.exceedsMaxOutput && !errorMsg && (
            <div role="alert" className="row" style={{ gap: '0.45rem', alignItems: 'center', color: '#b91c1c' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{ui.errorTooManyOutput}</span>
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div role="status" className="row" style={{ gap: '0.45rem', alignItems: 'center', color: '#15803d' }}>
              <IconCheck size={18} aria-hidden />
              <span>{statusMsg}</span>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT PANEL: Stats, Sequence Strip & Vector Page Preview */}
      <div className="stack">
        {/* Summary Stats */}
        <section className="panel stack">
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statOriginal}</span>
              <strong>{formatNumber(lang, plan.originalPages)}</strong>
            </div>
            <div className="stat">
              <span className="meta">
                {safeConfig.workflow === 'handout-2up' ? ui.statHandout : ui.statInserted}
              </span>
              <strong>
                {formatNumber(
                  lang,
                  safeConfig.workflow === 'handout-2up' ? plan.handoutPages : plan.insertedNotePages,
                )}
              </strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statFinal}</span>
              <strong>{formatNumber(lang, plan.finalPages)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statDoubleSided}</span>
              <strong>{formatNumber(lang, plan.sheetsDoubleSided)}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statRowsPerPage}</span>
              <strong>{formatNumber(lang, activeLayout.noteArea.lineCount)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statOutputFile}</span>
              <code className="output" dir="ltr" style={{ fontSize: '0.82rem', wordBreak: 'break-all' }}>
                {outputFilename}
              </code>
            </div>
          </div>

          <div
            className="row"
            style={{
              gap: '0.5rem',
              alignItems: 'flex-start',
              padding: '0.65rem 0.75rem',
              borderRadius: '8px',
              background: 'rgba(37, 99, 235, 0.06)',
            }}
          >
            <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span style={{ fontSize: '0.9rem' }}>
              {plan.finalPages > 0
                ? formatTemplate(ui.duplexTip, {
                    sheets: formatNumber(lang, plan.sheetsDoubleSided),
                    single: formatNumber(lang, plan.sheetsSingleSided),
                    saved: formatNumber(lang, plan.paperSavedSheets),
                    pct: formatPercentValue(lang, plan.paperSavedRatio),
                  })
                : ui.duplexTipNone}
            </span>
          </div>
        </section>

        {/* Output Sequence Strip */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
              <IconStack2 size={18} aria-hidden />
              {ui.sequenceHeading}
            </strong>
            <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="meta">{ui.sequenceLegendSlide}</span>
              <span className="meta">
                {safeConfig.workflow === 'handout-2up'
                  ? ui.sequenceLegendHandout
                  : ui.sequenceLegendNote}
              </span>
            </div>
          </div>
          <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
            <SequenceStripSvg
              tokens={previewTokens}
              plan={plan}
              noteStyle={safeConfig.noteStyle}
              inkTheme={safeConfig.inkTheme}
              ui={ui}
            />
          </div>
        </section>

        {/* Scaled Vector Note Page Preview */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong className="row" style={{ alignItems: 'center', gap: '0.45rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewHeading}
            </strong>
            <span className="meta">
              {formatNumber(lang, activeLayout.pageWidth, 0)} × {formatNumber(lang, activeLayout.pageHeight, 0)}
              {ui.unitPt}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', width: '100%', overflow: 'hidden' }}>
            <svg
              role="img"
              aria-label={previewAria}
              viewBox={`0 0 ${activeLayout.pageWidth} ${activeLayout.pageHeight}`}
              style={{
                width: '100%',
                maxWidth: `${maxPreviewW}px`,
                maxHeight: `${displayHeight}px`,
                height: 'auto',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.08)',
              }}
            >
              {/* Page Background */}
              <rect x={0} y={0} width={activeLayout.pageWidth} height={activeLayout.pageHeight} fill="#ffffff" />

              {/* Optional Header */}
              {activeLayout.headerBox && (
                <g>
                  <text
                    x={activeLayout.headerBox.x}
                    y={activeLayout.headerBox.y + 18}
                    fontSize={12.5}
                    fontWeight={700}
                    fill={theme.textHex}
                  >
                    {formatTemplate(ui.pdfSlideNotesHeading, { slide: 1 })}
                  </text>
                  <text
                    x={activeLayout.dateLineXStart}
                    y={activeLayout.headerBox.y + 18}
                    fontSize={9.5}
                    fill={theme.subtleHex}
                  >
                    {ui.pdfDateLabel}
                  </text>
                  <line
                    x1={activeLayout.dateLineXStart + 34}
                    y1={activeLayout.headerBox.y + 20}
                    x2={activeLayout.dateLineXEnd}
                    y2={activeLayout.headerBox.y + 20}
                    stroke={theme.ruleHex}
                    strokeWidth={0.9}
                  />
                  <line
                    x1={activeLayout.headerBox.x}
                    y1={activeLayout.headerBox.y + activeLayout.headerBox.height}
                    x2={activeLayout.headerBox.x + activeLayout.headerBox.width}
                    y2={activeLayout.headerBox.y + activeLayout.headerBox.height}
                    stroke={theme.primaryHex}
                    strokeWidth={1.1}
                  />
                </g>
              )}

              {/* Embedded slide thumbnail preview in 2-Up Handout Mode */}
              {safeConfig.workflow === 'handout-2up' && (
                <g>
                  <rect
                    x={previewHandoutLayout.slideSlot.x}
                    y={previewHandoutLayout.slideSlot.y}
                    width={previewHandoutLayout.slideSlot.width}
                    height={previewHandoutLayout.slideSlot.height}
                    fill={theme.tintHex}
                    stroke={theme.ruleHex}
                    strokeWidth={0.9}
                  />
                  <rect
                    x={previewHandoutLayout.embeddedSlideRect.x}
                    y={previewHandoutLayout.embeddedSlideRect.y}
                    width={previewHandoutLayout.embeddedSlideRect.width}
                    height={previewHandoutLayout.embeddedSlideRect.height}
                    fill="#0f172a"
                    stroke={theme.primaryHex}
                    strokeWidth={1.3}
                  />
                  <rect
                    x={previewHandoutLayout.embeddedSlideRect.x + previewHandoutLayout.embeddedSlideRect.width * 0.08}
                    y={previewHandoutLayout.embeddedSlideRect.y + previewHandoutLayout.embeddedSlideRect.height * 0.16}
                    width={previewHandoutLayout.embeddedSlideRect.width * 0.55}
                    height={Math.max(6, previewHandoutLayout.embeddedSlideRect.height * 0.1)}
                    fill="#3b82f6"
                    rx={2}
                  />
                  <text
                    x={previewHandoutLayout.embeddedSlideRect.x + previewHandoutLayout.embeddedSlideRect.width / 2}
                    y={previewHandoutLayout.embeddedSlideRect.y + previewHandoutLayout.embeddedSlideRect.height * 0.62}
                    textAnchor="middle"
                    fontSize={Math.max(12, Math.min(28, previewHandoutLayout.embeddedSlideRect.height * 0.18))}
                    fontWeight={700}
                    fill="#e2e8f0"
                  >
                    {formatTemplate(ui.previewSlidePlaceholder, { slide: 1 })}
                  </text>
                </g>
              )}

              {/* Note Pattern */}
              <SvgNoteArea noteArea={activeLayout.noteArea} themeId={safeConfig.inkTheme} ui={ui} />

              {/* Optional Footer */}
              {activeLayout.footerY !== null && (
                <text
                  x={activeLayout.pageWidth / 2}
                  y={activeLayout.footerY}
                  textAnchor="middle"
                  fontSize={9}
                  fill={theme.subtleHex}
                >
                  {formatTemplate(ui.pdfPageFooter, {
                    page: safeConfig.workflow === 'handout-2up' ? 1 : 2,
                    total: plan.finalPages,
                  })}
                </text>
              )}
            </svg>
          </div>
        </section>
      </div>
    </div>
  );
}
