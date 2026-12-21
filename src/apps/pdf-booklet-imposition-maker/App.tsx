import {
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
  IconFileText,
  IconFileTypePdf,
  IconFlipHorizontal,
  IconLayoutColumns,
  IconLayoutGrid,
  IconPrinter,
  IconRestore,
  IconScissors,
  IconShieldCheck,
  IconTable,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BINDING_DIR_IDS,
  computeImpositionPlan,
  createDefaultConfig,
  createDemoSourceInfo,
  FLOW_ORDER_IDS,
  formatSpreadLabel,
  formatTemplate,
  IMPOSITION_MODE_IDS,
  MAX_CREEP_MM,
  MAX_GUTTER_MM,
  MAX_MARGIN_MM,
  MAX_PDF_BYTES,
  MIN_CREEP_MM,
  MIN_GUTTER_MM,
  MIN_MARGIN_MM,
  NUP_OPTIONS,
  PAD_POSITION_IDS,
  PAPER_SIZE_IDS,
  ptToMm,
  sanitizeOutputBasename,
  SIGNATURE_SIZE_OPTIONS,
  validateConfig,
  type BindingDirection,
  type FlowOrder,
  type ImpositionConfig,
  type ImpositionMode,
  type ImpositionPlan,
  type NupCount,
  type PadPosition,
  type PaperSizeId,
  type PhysicalSheetPair,
  type SheetSidePlan,
  type SignatureSizeOption,
  type ValidationIssue,
} from './imposition';
import {
  buildImposedPdf,
  createDemoZinePdf,
  inspectUploadedPdf,
  PdfLoadError,
  type LoadedPdfDocument,
} from './pdf';

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getDemoPageSwatch(pageNum: number): { bg: string; fg: string; accent: string } {
  switch (pageNum) {
    case 1:
    case 8:
      return { bg: '#172554', fg: '#f8f5ef', accent: '#f5b847' };
    case 2:
      return { bg: '#f5f1e8', fg: '#172554', accent: '#c2410c' };
    case 3:
      return { bg: '#0f766e', fg: '#f8fafc', accent: '#f5b847' };
    case 4:
    case 5:
      return { bg: '#c2410c', fg: '#fff7ed', accent: '#f5b847' };
    case 6:
      return { bg: '#15803d', fg: '#f0fdf4', accent: '#f5b847' };
    case 7:
      return { bg: '#334155', fg: '#f8fafc', accent: '#f5b847' };
    default:
      return { bg: '#e2e8f0', fg: '#0f172a', accent: '#2563eb' };
  }
}

function getPaperLabel(id: PaperSizeId, ui: Record<string, string>): string {
  switch (id) {
    case 'letter':
      return ui.paperLetter;
    case 'a4':
      return ui.paperA4;
    case 'tabloid':
      return ui.paperTabloid;
    case 'a3':
      return ui.paperA3;
  }
}

function getModeLabel(id: ImpositionMode, ui: Record<string, string>): string {
  return id === 'booklet' ? ui.modeBooklet : ui.modeNup;
}

function getBindingLabel(id: BindingDirection, ui: Record<string, string>): string {
  return id === 'ltr' ? ui.bindingLtr : ui.bindingRtl;
}

function getPadLabel(id: PadPosition, ui: Record<string, string>): string {
  return id === 'back' ? ui.padBack : ui.padBeforeBackCover;
}

function getFlowLabel(id: FlowOrder, ui: Record<string, string>): string {
  return id === 'row-major' ? ui.flowRowMajor : ui.flowColMajor;
}

function getSignatureLabel(sig: SignatureSizeOption, ui: Record<string, string>): string {
  return sig === 0 ? ui.sigSingle : formatTemplate(ui.sigMultiOption, { count: sig });
}

function getIssueMessage(issue: ValidationIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'margin_range':
      return formatTemplate(ui.errorMarginRange, { min: MIN_MARGIN_MM, max: MAX_MARGIN_MM });
    case 'gutter_range':
      return formatTemplate(ui.errorGutterRange, { min: MIN_GUTTER_MM, max: MAX_GUTTER_MM });
    case 'creep_range':
      return formatTemplate(ui.errorCreepRange, { min: MIN_CREEP_MM, max: MAX_CREEP_MM });
    case 'margins_exceed_sheet':
      return ui.errorMarginsTooLarge;
    case 'page_count_range':
      return ui.errorPageCountRange;
    case 'invalid_source_size':
      return ui.errorCorruptPdf;
  }
}

function formatSideSummary(side: SheetSidePlan, blankMark: string): string {
  if (side.slots.length === 2 && side.slots[0].row === side.slots[1].row) {
    const left = side.slots.find((s) => s.col === 0)?.pageNumber ?? null;
    const right = side.slots.find((s) => s.col === 1)?.pageNumber ?? null;
    return formatSpreadLabel(left, right, blankMark);
  }
  const ordered = [...side.slots].sort((a, b) => a.row - b.row || a.col - b.col);
  return ordered.map((s) => (s.pageNumber === null ? blankMark : String(s.pageNumber))).join(', ');
}

function SheetPairPreviewSvg({
  pair,
  plan,
  config,
  isDemo,
  lang,
  ui,
}: {
  pair: PhysicalSheetPair;
  plan: ImpositionPlan;
  config: ImpositionConfig;
  isDemo: boolean;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const viewW = 640;
  const isLandscape = plan.sheetOrientation === 'landscape';
  const cardW = isLandscape ? 276 : 216;
  const cardH = Math.round(cardW * (plan.sheetHeightPt / plan.sheetWidthPt));
  const gapX = isLandscape ? 44 : 88;
  const startX = (viewW - (cardW * 2 + gapX)) / 2;
  const topPad = 42;
  const bottomPad = 38;
  const viewH = topPad + cardH + bottomPad;

  const scaleX = cardW / plan.sheetWidthPt;
  const scaleY = cardH / plan.sheetHeightPt;

  const frontSummary = formatSideSummary(pair.front, ui.blankMark);
  const backSummary = pair.back ? formatSideSummary(pair.back, ui.blankMark) : ui.sideUnprinted;

  const ariaLabel = formatTemplate(ui.previewSvgAria, {
    sheet: pair.sheetNumber,
    total: plan.physicalSheetCount,
    front: frontSummary,
    back: backSummary,
  });

  const renderSide = (side: SheetSidePlan | null, ox: number, sideTitle: string) => {
    return (
      <g>
        <text
          x={ox + cardW / 2}
          y={topPad - 14}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          fill="currentColor"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {sideTitle}
        </text>

        {/* Sheet paper base */}
        <rect
          x={ox}
          y={topPad}
          width={cardW}
          height={cardH}
          rx={4}
          fill={side ? '#ffffff' : 'rgba(148, 163, 184, 0.14)'}
          stroke={side ? 'rgba(15, 23, 42, 0.45)' : 'rgba(100, 116, 139, 0.5)'}
          strokeWidth={1.2}
          strokeDasharray={side ? undefined : '5 4'}
        />

        {!side ? (
          <text
            x={ox + cardW / 2}
            y={topPad + cardH / 2 + 4}
            textAnchor="middle"
            fontSize={11.5}
            fill="currentColor"
            opacity={0.62}
          >
            {ui.sideUnprinted}
          </text>
        ) : (
          <>
            {side.slots.map((slot, idx) => {
              const cx = ox + slot.cellX * scaleX;
              const cy = topPad + slot.cellY * scaleY;
              const cw = slot.cellW * scaleX;
              const ch = slot.cellH * scaleY;
              const shiftPx = slot.creepShiftPt * scaleX;
              const isBlank = slot.pageNumber === null;
              const swatch =
                !isBlank && isDemo
                  ? getDemoPageSwatch(slot.pageNumber!)
                  : { bg: '#eff6ff', fg: '#1e3a8a', accent: '#2563eb' };
              const fontSize = Math.max(11, Math.min(28, Math.min(cw, ch) * 0.28));
              const tickLen = Math.min(7, Math.max(3.5, Math.min(cw, ch) * 0.08));

              return (
                <g key={`${side.side}-${idx}`}>
                  {/* Outer cell slot outline */}
                  <rect
                    x={cx}
                    y={cy}
                    width={cw}
                    height={ch}
                    fill={isBlank ? 'rgba(148, 163, 184, 0.12)' : 'transparent'}
                    stroke={
                      isBlank
                        ? 'rgba(100, 116, 139, 0.45)'
                        : config.mode === 'nup' && config.showCellBorders
                          ? 'rgba(100, 116, 139, 0.48)'
                          : 'rgba(15, 23, 42, 0.16)'
                    }
                    strokeWidth={0.8}
                    strokeDasharray={isBlank ? '3 3' : undefined}
                  />

                  {/* Placed page shifted by creep inside slot */}
                  {!isBlank && (
                    <g>
                      <rect
                        x={Math.max(cx, Math.min(cx + cw - cw * 0.96, cx + cw * 0.02 + shiftPx))}
                        y={cy + ch * 0.02}
                        width={cw * 0.96}
                        height={ch * 0.96}
                        rx={2}
                        fill={swatch.bg}
                        stroke={swatch.accent}
                        strokeWidth={isDemo ? 1.1 : 0.8}
                      />
                      <text
                        x={cx + cw / 2 + shiftPx}
                        y={cy + ch / 2 + fontSize * 0.34}
                        textAnchor="middle"
                        fontSize={fontSize}
                        fontWeight={800}
                        fill={swatch.fg}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {slot.pageNumber}
                      </text>
                      {cw >= 58 && ch >= 58 && (
                        <text
                          x={cx + cw / 2 + shiftPx}
                          y={cy + ch - 10}
                          textAnchor="middle"
                          fontSize={8.5}
                          fill={swatch.fg}
                          opacity={0.78}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatTemplate(ui.slotPageShort, { page: slot.pageNumber! })}
                        </text>
                      )}
                    </g>
                  )}

                  {isBlank && (
                    <text
                      x={cx + cw / 2}
                      y={cy + ch / 2 + 4}
                      textAnchor="middle"
                      fontSize={Math.max(9, Math.min(12, Math.min(cw, ch) * 0.16))}
                      fontWeight={600}
                      fill="currentColor"
                      opacity={0.55}
                    >
                      {ui.blankCellLabel}
                    </text>
                  )}

                  {/* Crop mark ticks */}
                  {config.showCropMarks && (
                    <g stroke="#0f172a" strokeWidth={0.9} opacity={0.75}>
                      <line x1={cx - tickLen} y1={cy} x2={cx - 1} y2={cy} />
                      <line x1={cx} y1={cy - tickLen} x2={cx} y2={cy - 1} />
                      <line x1={cx + cw + 1} y1={cy} x2={cx + cw + tickLen} y2={cy} />
                      <line x1={cx + cw} y1={cy - tickLen} x2={cx + cw} y2={cy - 1} />
                      <line x1={cx - tickLen} y1={cy + ch} x2={cx - 1} y2={cy + ch} />
                      <line x1={cx} y1={cy + ch + 1} x2={cx} y2={cy + ch + tickLen} />
                      <line x1={cx + cw + 1} y1={cy + ch} x2={cx + cw + tickLen} y2={cy + ch} />
                      <line x1={cx + cw} y1={cy + ch + 1} x2={cx + cw} y2={cy + ch + tickLen} />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Center dashed fold line */}
            {config.showFoldLine && (config.mode === 'booklet' || config.nupCount === 2) && (
              <g pointerEvents="none">
                <line
                  x1={ox + cardW / 2}
                  y1={topPad - 4}
                  x2={ox + cardW / 2}
                  y2={topPad + cardH + 4}
                  stroke="#dc2626"
                  strokeWidth={1.3}
                  strokeDasharray="5 4"
                />
              </g>
            )}

            {/* Creep shift visual badge on bottom of sheet */}
            {config.mode === 'booklet' && side.creepMm > 0 && (
              <text
                x={ox + cardW / 2}
                y={topPad + cardH + 18}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={600}
                fill="#c2410c"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatTemplate(ui.previewCreepNote, {
                  mm: formatNumber(lang, side.creepMm, { maximumFractionDigits: 2 }),
                })}
              </text>
            )}
          </>
        )}
      </g>
    );
  };

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${viewW} ${viewH}`}
      style={{
        width: '100%',
        maxWidth: '680px',
        height: 'auto',
        display: 'block',
        marginInline: 'auto',
      }}
    >
      <rect
        x={1}
        y={1}
        width={viewW - 2}
        height={viewH - 2}
        rx={10}
        fill="var(--surface, rgba(15, 23, 42, 0.03))"
        stroke="var(--border, rgba(100, 116, 139, 0.25))"
        strokeWidth={1}
      />

      {renderSide(
        pair.front,
        startX,
        formatTemplate(ui.previewFrontLabel, {
          sheet: pair.sheetNumber,
          page: pair.front.outputPageIndex,
        }),
      )}

      {/* Center duplex flip arrow indicator between Front and Back */}
      <g opacity={0.7}>
        <line
          x1={startX + cardW + 8}
          y1={topPad + cardH / 2}
          x2={startX + cardW + gapX - 8}
          y2={topPad + cardH / 2}
          stroke="currentColor"
          strokeWidth={1.2}
          strokeDasharray="3 2"
        />
        <text
          x={startX + cardW + gapX / 2}
          y={topPad + cardH / 2 - 8}
          textAnchor="middle"
          fontSize={9}
          fontWeight={600}
          fill="currentColor"
        >
          {plan.duplexFlipEdge === 'short' ? ui.flipShortBadge : ui.flipLongBadge}
        </text>
      </g>

      {renderSide(
        pair.back,
        startX + cardW + gapX,
        pair.back
          ? formatTemplate(ui.previewBackLabel, {
              sheet: pair.sheetNumber,
              page: pair.back.outputPageIndex,
            })
          : formatTemplate(ui.previewBackEmptyLabel, { sheet: pair.sheetNumber }),
      )}

      {/* Footer dimension readout */}
      <text
        x={viewW / 2}
        y={viewH - 10}
        textAnchor="middle"
        fontSize={10}
        fill="currentColor"
        opacity={0.72}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${formatNumber(lang, ptToMm(plan.sheetWidthPt), { maximumFractionDigits: 1 })} × ${formatNumber(lang, ptToMm(plan.sheetHeightPt), { maximumFractionDigits: 1 })} mm · ${plan.sheetOrientation === 'landscape' ? ui.orientLandscape : ui.orientPortrait} · ${formatPercent(lang, plan.maxScalePct / 100)}`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const [config, setConfig] = useState<ImpositionConfig>(() => createDefaultConfig());
  const [docState, setDocState] = useState<LoadedPdfDocument | null>(null);
  const [sourceInfo, setSourceInfo] = useState(() => createDemoSourceInfo());
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [lastExportMeta, setLastExportMeta] = useState<{ pages: number; bytes: number } | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDemo = async (announce = false) => {
    setErrorMsg('');
    setIsLoadingDoc(true);
    try {
      const demo = await createDemoZinePdf();
      setDocState(demo);
      setSourceInfo(demo.info);
      setActiveSheetIdx(0);
      setLastExportMeta(null);
      if (announce) setStatusMsg(ui.statusDemoLoaded);
    } catch {
      setErrorMsg(ui.errorDemoInit);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  useEffect(() => {
    let active = true;
    createDemoZinePdf()
      .then((demo) => {
        if (!active) return;
        setDocState(demo);
        setSourceInfo(demo.info);
        setIsLoadingDoc(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(ui.errorDemoInit);
        setIsLoadingDoc(false);
      });
    return () => {
      active = false;
    };
  }, [ui.errorDemoInit]);

  const plan = useMemo(() => computeImpositionPlan(sourceInfo, config), [sourceInfo, config]);
  const validationIssues = useMemo(
    () => validateConfig(config, sourceInfo),
    [config, sourceInfo],
  );

  useEffect(() => {
    if (activeSheetIdx >= plan.sheetPairs.length) {
      setActiveSheetIdx(Math.max(0, plan.sheetPairs.length - 1));
    }
  }, [activeSheetIdx, plan.sheetPairs.length]);

  const activePair = plan.sheetPairs[activeSheetIdx] ?? plan.sheetPairs[0] ?? null;

  const updateConfig = <K extends keyof ImpositionConfig>(key: K, value: ImpositionConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setLastExportMeta(null);
  };

  const handlePdfFile = async (file: File) => {
    setErrorMsg('');
    setStatusMsg('');

    const isPdfMime = file.type === 'application/pdf';
    const isPdfName = /\.pdf$/i.test(file.name);
    if (!isPdfMime && !isPdfName) {
      setErrorMsg(ui.errorNotPdf);
      return;
    }

    if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
      setErrorMsg(ui.errorTooLarge);
      return;
    }

    setIsLoadingDoc(true);
    try {
      const buffer = await file.arrayBuffer();
      const loaded = await inspectUploadedPdf(new Uint8Array(buffer), file.name);
      setDocState(loaded);
      setSourceInfo(loaded.info);
      setActiveSheetIdx(0);
      setLastExportMeta(null);
      setStatusMsg(
        formatTemplate(ui.statusPdfLoaded, {
          name: loaded.info.filename,
          pages: loaded.info.pageCount,
        }),
      );
    } catch (err) {
      if (err instanceof PdfLoadError) {
        if (err.code === 'encrypted') setErrorMsg(ui.errorEncrypted);
        else if (err.code === 'empty') setErrorMsg(ui.errorEmptyPdf);
        else setErrorMsg(ui.errorCorruptPdf);
      } else {
        setErrorMsg(ui.errorCorruptPdf);
      }
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void handlePdfFile(file);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handlePdfFile(file);
  };

  const handleExport = async () => {
    if (!docState || validationIssues.length > 0 || isExporting) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);
    try {
      const result = await buildImposedPdf(docState.bytes, sourceInfo, config, {
        creatorApp: ui.pdfCreatorName,
      });
      const base = sanitizeOutputBasename(sourceInfo.filename);
      const suffix =
        config.mode === 'booklet'
          ? `${ui.suffixBooklet}-${config.bindingDirection}`
          : `${config.nupCount}up`;
      const outName = `${base}-${suffix}.pdf`;
      triggerPdfDownload(result.bytes, outName);
      setLastExportMeta({
        pages: result.plan.outputPdfPageCount,
        bytes: result.bytes.byteLength,
      });
      setStatusMsg(
        formatTemplate(ui.statusExported, {
          name: outName,
          pages: result.plan.outputPdfPageCount,
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch {
      setErrorMsg(ui.errorExportFailed);
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    setConfig(createDefaultConfig());
    setActiveSheetIdx(0);
    setErrorMsg('');
    setStatusMsg('');
    setLastExportMeta(null);
  };

  const warnings: string[] = [];
  if (config.mode === 'booklet' && plan.blankPagesAdded > 0) {
    warnings.push(
      formatTemplate(ui.warnBlankPadding, {
        count: plan.blankPagesAdded,
        padded: plan.paddedPageCount,
      }),
    );
  }
  if (config.mode === 'booklet' && plan.totalCreepMm > 0) {
    warnings.push(
      formatTemplate(ui.warnCreepActive, {
        mm: formatNumber(lang, plan.totalCreepMm, { maximumFractionDigits: 2 }),
      }),
    );
  }

  return (
    <div dir={dir} className="stack">
      {/* Top KPI summary bar */}
      <div className="panel">
        <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <div className="stat">
            <span className="meta">{ui.statSheetsLabel}</span>
            <strong>{formatNumber(lang, plan.physicalSheetCount)}</strong>
            <span className="meta">
              {formatTemplate(ui.statSheetsSub, { pages: plan.outputPdfPageCount })}
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statPagesLabel}</span>
            <strong>
              {formatNumber(lang, plan.sourcePageCount)}
              {plan.blankPagesAdded > 0 ? ` + ${formatNumber(lang, plan.blankPagesAdded)}` : ''}
            </strong>
            <span className="meta">
              {plan.blankPagesAdded > 0
                ? formatTemplate(ui.statPagesSubPadded, { padded: plan.paddedPageCount })
                : ui.statPagesSubExact}
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statFitScaleLabel}</span>
            <strong>{formatPercent(lang, plan.maxScalePct / 100)}</strong>
            <span className="meta">
              {`${plan.cols} × ${plan.rows} · ${plan.sheetOrientation === 'landscape' ? ui.orientLandscape : ui.orientPortrait}`}
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statDuplexLabel}</span>
            <strong>
              {plan.duplexFlipEdge === 'short' ? ui.duplexShortShort : ui.duplexLongShort}
            </strong>
            <span className="meta">
              {config.mode === 'booklet' && plan.signatureCount > 1
                ? formatTemplate(ui.statSigSub, { count: plan.signatureCount })
                : getPaperLabel(plan.paperSize, ui)}
            </span>
          </div>
        </div>
      </div>

      {/* Duplex Flip Instruction Banner */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          borderInlineStart: '4px solid #2563eb',
        }}
      >
        <IconFlipHorizontal size={22} aria-hidden />
        <div style={{ flex: 1, minWidth: '200px' }}>
          <strong>
            {plan.duplexFlipEdge === 'short' ? ui.bannerShortTitle : ui.bannerLongTitle}
          </strong>
          <p className="meta" style={{ margin: '0.15rem 0 0' }}>
            {plan.duplexFlipEdge === 'short' ? ui.bannerShortBody : ui.bannerLongBody}
          </p>
        </div>
      </div>

      {/* Main split layout: Controls | Preview & Map */}
      <div className="split">
        {/* Left: Upload + Imposition Controls */}
        <div className="stack">
          {/* Source PDF Panel */}
          <div className="panel stack">
            <div className="row">
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconFileTypePdf size={19} aria-hidden />
                {ui.sourceHeading}
              </strong>
              {sourceInfo.isDemo && <span className="meta">{ui.demoBadge}</span>}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              style={{
                border: isDragging ? '2px dashed #2563eb' : '1.5px dashed var(--border, #94a3b8)',
                borderRadius: '10px',
                padding: '1rem',
                textAlign: 'center',
                background: isDragging ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
              }}
            >
              <IconUpload size={22} aria-hidden />
              <p style={{ margin: '0.35rem 0 0.15rem', fontWeight: 600 }}>{ui.dropzoneTitle}</p>
              <p className="meta" style={{ margin: '0 0 0.75rem' }}>
                {ui.dropzoneHint}
              </p>
              <div className="actions" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoadingDoc}
                >
                  <IconUpload size={17} aria-hidden />
                  {ui.uploadPdfButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void loadDemo(true)}
                  disabled={isLoadingDoc}
                >
                  <IconFileText size={17} aria-hidden />
                  {ui.loadDemoButton}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                aria-label={ui.uploadPdfButton}
                style={{ display: 'none' }}
                onChange={onFileInputChange}
              />
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <div className="row">
                <span className="meta">{ui.activeFileLabel}</span>
                <strong style={{ wordBreak: 'break-all' }}>{sourceInfo.filename}</strong>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.sourceDimsReadout, {
                  pages: sourceInfo.pageCount,
                  w: formatNumber(lang, ptToMm(sourceInfo.widthPt), { maximumFractionDigits: 1 }),
                  h: formatNumber(lang, ptToMm(sourceInfo.heightPt), { maximumFractionDigits: 1 }),
                })}
              </p>
              <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconShieldCheck size={15} aria-hidden />
                {ui.privacyNote}
              </p>
            </div>
          </div>

          {/* Imposition Mode & Controls */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.controlsHeading}
            </strong>

            {/* Mode Switcher */}
            <div className="actions">
              {IMPOSITION_MODE_IDS.map((modeId) => {
                const active = config.mode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateConfig('mode', modeId)}
                  >
                    {modeId === 'booklet' ? (
                      <IconLayoutColumns size={17} aria-hidden />
                    ) : (
                      <IconLayoutGrid size={17} aria-hidden />
                    )}
                    {getModeLabel(modeId, ui)}
                  </button>
                );
              })}
            </div>

            {/* Paper Size */}
            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.paperSizeLabel}</span>
              <select
                value={config.paperSize}
                onChange={(e) => updateConfig('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {getPaperLabel(id, ui)}
                  </option>
                ))}
              </select>
            </label>

            {/* Binding / Reading Direction */}
            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.bindingDirLabel}</span>
              <select
                value={config.bindingDirection}
                onChange={(e) => updateConfig('bindingDirection', e.target.value as BindingDirection)}
              >
                {BINDING_DIR_IDS.map((id) => (
                  <option key={id} value={id}>
                    {getBindingLabel(id, ui)}
                  </option>
                ))}
              </select>
            </label>

            {/* Booklet-specific controls */}
            {config.mode === 'booklet' ? (
              <>
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.padPositionLabel}</span>
                  <select
                    value={config.padPosition}
                    onChange={(e) => updateConfig('padPosition', e.target.value as PadPosition)}
                  >
                    {PAD_POSITION_IDS.map((id) => (
                      <option key={id} value={id}>
                        {getPadLabel(id, ui)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.signatureSizeLabel}</span>
                  <select
                    value={String(config.signatureSize)}
                    onChange={(e) =>
                      updateConfig('signatureSize', Number(e.target.value) as SignatureSizeOption)
                    }
                  >
                    {SIGNATURE_SIZE_OPTIONS.map((sig) => (
                      <option key={sig} value={String(sig)}>
                        {getSignatureLabel(sig, ui)}
                      </option>
                    ))}
                  </select>
                </label>

                <Range
                  label={ui.creepLabel}
                  value={config.creepPerSheetMm}
                  min={MIN_CREEP_MM}
                  max={MAX_CREEP_MM}
                  step={0.05}
                  unit=" mm"
                  onChange={(val) => updateConfig('creepPerSheetMm', val)}
                />
              </>
            ) : (
              <>
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.nupCountLabel}</span>
                  <select
                    value={String(config.nupCount)}
                    onChange={(e) => updateConfig('nupCount', Number(e.target.value) as NupCount)}
                  >
                    {NUP_OPTIONS.map((n) => (
                      <option key={n} value={String(n)}>
                        {formatTemplate(ui.nupOptionLabel, { count: n })}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.flowOrderLabel}</span>
                  <select
                    value={config.flowOrder}
                    onChange={(e) => updateConfig('flowOrder', e.target.value as FlowOrder)}
                  >
                    {FLOW_ORDER_IDS.map((id) => (
                      <option key={id} value={id}>
                        {getFlowLabel(id, ui)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {/* Shared Margins & Gutter */}
            <Range
              label={ui.marginLabel}
              value={config.marginMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit=" mm"
              onChange={(val) => updateConfig('marginMm', val)}
            />
            <Range
              label={ui.gutterLabel}
              value={config.gutterMm}
              min={MIN_GUTTER_MM}
              max={MAX_GUTTER_MM}
              step={1}
              unit=" mm"
              onChange={(val) => updateConfig('gutterMm', val)}
            />

            {/* Print Marks Toggles */}
            <div className="stack" style={{ gap: '0.45rem' }}>
              {(config.mode === 'booklet' || config.nupCount === 2) && (
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.showFoldLine}
                    onChange={(e) => updateConfig('showFoldLine', e.target.checked)}
                  />
                  <span>{ui.showFoldLineLabel}</span>
                </label>
              )}
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={config.showCropMarks}
                  onChange={(e) => updateConfig('showCropMarks', e.target.checked)}
                />
                <span>
                  <IconScissors size={14} aria-hidden style={{ verticalAlign: '-2px', marginInlineEnd: '0.25rem' }} />
                  {ui.showCropMarksLabel}
                </span>
              </label>
              {config.mode === 'nup' && (
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.showCellBorders}
                    onChange={(e) => updateConfig('showCellBorders', e.target.checked)}
                  />
                  <span>{ui.showCellBordersLabel}</span>
                </label>
              )}
            </div>

            {/* Validation Errors */}
            {validationIssues.length > 0 && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626' }}>
                {validationIssues.map((issue) => (
                  <p key={issue.code} style={{ margin: '0.15rem 0', color: '#b91c1c' }}>
                    {getIssueMessage(issue, ui)}
                  </p>
                ))}
              </div>
            )}

            {/* Warnings */}
            {warnings.length > 0 && (
              <div className="stack" style={{ gap: '0.25rem' }}>
                {warnings.map((msg) => (
                  <p
                    key={msg}
                    className="meta"
                    style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <IconAlertTriangle size={15} aria-hidden />
                    {msg}
                  </p>
                ))}
              </div>
            )}

            {/* Export & Reset Actions */}
            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!docState || isLoadingDoc || isExporting || validationIssues.length > 0}
                onClick={() => void handleExport()}
              >
                <IconDownload size={18} aria-hidden />
                {isExporting ? ui.exportingButton : ui.exportButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={17} aria-hidden />
                {ui.resetButton}
              </button>
            </div>

            {lastExportMeta && (
              <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconCheck size={15} aria-hidden />
                {formatTemplate(ui.lastExportReadout, {
                  pages: lastExportMeta.pages,
                  size: formatBytes(lang, lastExportMeta.bytes),
                })}
              </p>
            )}

            {errorMsg && (
              <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
                {errorMsg}
              </p>
            )}
            {statusMsg && (
              <p role="status" className="meta" style={{ margin: 0 }}>
                {statusMsg}
              </p>
            )}
            {isLoadingDoc && (
              <p role="status" className="meta" style={{ margin: 0 }}>
                {sourceInfo.isDemo ? ui.loadingDemo : ui.loadingPdf}
              </p>
            )}
          </div>
        </div>

        {/* Right: Interactive Front & Back Sheet Pair Preview + Table */}
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconPrinter size={19} aria-hidden />
                {ui.previewHeading}
              </strong>
              {plan.sheetPairs.length > 1 && (
                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.prevSheetAria}
                    disabled={activeSheetIdx <= 0}
                    onClick={() => setActiveSheetIdx((idx) => Math.max(0, idx - 1))}
                  >
                    <IconChevronLeft size={16} aria-hidden />
                  </button>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.sheetCounterLabel, {
                      current: activeSheetIdx + 1,
                      total: plan.sheetPairs.length,
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.nextSheetAria}
                    disabled={activeSheetIdx >= plan.sheetPairs.length - 1}
                    onClick={() =>
                      setActiveSheetIdx((idx) => Math.min(plan.sheetPairs.length - 1, idx + 1))
                    }
                  >
                    <IconChevronRight size={16} aria-hidden />
                  </button>
                </div>
              )}
            </div>

            {activePair && (
              <SheetPairPreviewSvg
                pair={activePair}
                plan={plan}
                config={config}
                isDemo={sourceInfo.isDemo}
                lang={lang}
                ui={ui}
              />
            )}

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {config.mode === 'booklet'
                  ? formatTemplate(ui.previewOrderReadout, {
                      dir: getBindingLabel(config.bindingDirection, ui),
                      front: activePair ? formatSideSummary(activePair.front, ui.blankMark) : ui.blankMark,
                      back:
                        activePair && activePair.back
                          ? formatSideSummary(activePair.back, ui.blankMark)
                          : ui.blankMark,
                    })
                  : formatTemplate(ui.previewNupReadout, {
                      count: config.nupCount,
                      flow: getFlowLabel(config.flowOrder, ui),
                    })}
              </span>
            </div>
          </div>

          {/* Sheet-by-Sheet Imposition Map Table */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconTable size={19} aria-hidden />
              {ui.tableHeading}
            </strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colSheet}</th>
                    {config.mode === 'booklet' && plan.signatureCount > 1 && (
                      <th>{ui.colSignature}</th>
                    )}
                    <th>{ui.colFront}</th>
                    <th>{ui.colBack}</th>
                    {config.mode === 'booklet' && <th>{ui.colCreep}</th>}
                    <th>{ui.colFlip}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.sheetPairs.map((pair, idx) => {
                    const selected = idx === activeSheetIdx;
                    return (
                      <tr
                        key={pair.sheetNumber}
                        onClick={() => setActiveSheetIdx(idx)}
                        style={{
                          cursor: 'pointer',
                          fontWeight: selected ? 600 : 400,
                          background: selected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                        }}
                      >
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatTemplate(ui.sheetRowLabel, { sheet: pair.sheetNumber })}
                        </td>
                        {config.mode === 'booklet' && plan.signatureCount > 1 && (
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatTemplate(ui.sigRowLabel, { sig: pair.signatureNumber })}
                          </td>
                        )}
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          <code className="output" dir="ltr">
                            {formatSideSummary(pair.front, ui.blankMark)}
                          </code>
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          <code className="output" dir="ltr">
                            {pair.back ? formatSideSummary(pair.back, ui.blankMark) : ui.sideUnprinted}
                          </code>
                        </td>
                        {config.mode === 'booklet' && (
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {`${formatNumber(lang, pair.creepMm, { maximumFractionDigits: 2 })} mm`}
                          </td>
                        )}
                        <td>
                          {plan.duplexFlipEdge === 'short' ? ui.duplexShortShort : ui.duplexLongShort}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
