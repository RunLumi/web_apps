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
  IconDownload,
  IconFileText,
  IconFileTypePdf,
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
  buildTiledPdf,
  createDemoBlueprintPosterPdf,
  inspectUploadedPdf,
  PdfLoadError,
  type LoadedPdfDocument,
} from './pdf';
import {
  cmToIn,
  computeTilePlan,
  createDefaultConfig,
  createDemoSourceInfo,
  formatTemplate,
  inToCm,
  inToMm,
  MAX_GRID,
  MAX_MARGIN_IN,
  MAX_OVERLAP_IN,
  MAX_PDF_BYTES,
  MAX_SCALE_PCT,
  MAX_TARGET_WIDTH_IN,
  MIN_GRID,
  MIN_MARGIN_IN,
  MIN_OVERLAP_IN,
  MIN_SCALE_PCT,
  MIN_TARGET_WIDTH_IN,
  ORIENTATION_IDS,
  PAPER_SIZE_IDS,
  ptToCm,
  ptToIn,
  sanitizeOutputBasename,
  SIZING_MODE_IDS,
  UNIT_IDS,
  validateConfig,
  type DisplayUnit,
  type OrientationId,
  type PaperSizeId,
  type ResolvedOrientation,
  type SizingMode,
  type TilerConfig,
  type TilePlan,
  type TileSpec,
  type TileWarningCode,
  type ValidationIssue,
} from './tiler';

const QUICK_GRIDS: ReadonlyArray<[number, number]> = [
  [2, 2],
  [3, 2],
  [3, 3],
  [4, 3],
  [4, 4],
];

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

function getPaperShortName(id: PaperSizeId): string {
  switch (id) {
    case 'letter':
      return 'Letter';
    case 'a4':
      return 'A4';
    case 'tabloid':
      return 'Tabloid';
    case 'a3':
      return 'A3';
  }
}

function getOrientationLabel(id: OrientationId, ui: Record<string, string>): string {
  switch (id) {
    case 'auto':
      return ui.orientAuto;
    case 'portrait':
      return ui.orientPortrait;
    case 'landscape':
      return ui.orientLandscape;
  }
}

function getResolvedOrientationLabel(
  resolved: ResolvedOrientation,
  ui: Record<string, string>,
): string {
  return resolved === 'landscape' ? ui.orientLandscape : ui.orientPortrait;
}

function getSizingModeLabel(mode: SizingMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'grid':
      return ui.modeGrid;
    case 'scale':
      return ui.modeScale;
    case 'width':
      return ui.modeWidth;
  }
}

function formatPtLength(
  lang: AppProps['lang'],
  pt: number,
  unit: DisplayUnit,
): string {
  if (unit === 'cm') {
    return `${formatNumber(lang, ptToCm(pt), { maximumFractionDigits: 1 })} cm`;
  }
  return `${formatNumber(lang, ptToIn(pt), { maximumFractionDigits: 2 })} in`;
}

function formatPtPair(
  lang: AppProps['lang'],
  wPt: number,
  hPt: number,
  unit: DisplayUnit,
): string {
  if (unit === 'cm') {
    return `${formatNumber(lang, ptToCm(wPt), { maximumFractionDigits: 1 })} × ${formatNumber(lang, ptToCm(hPt), { maximumFractionDigits: 1 })} cm`;
  }
  return `${formatNumber(lang, ptToIn(wPt), { maximumFractionDigits: 2 })} × ${formatNumber(lang, ptToIn(hPt), { maximumFractionDigits: 2 })} in`;
}

function formatMarginUnit(unit: DisplayUnit): string {
  return unit === 'cm' ? 'mm' : 'in';
}

function getGlueTabText(tile: TileSpec, ui: Record<string, string>): string {
  if (tile.hasOverlapLeft && tile.hasOverlapTop) return ui.glueLeftTop;
  if (tile.hasOverlapLeft) return ui.glueLeft;
  if (tile.hasOverlapTop) return ui.glueTop;
  return ui.glueNone;
}

function getWarningText(
  code: TileWarningCode,
  count: number,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'many_sheets':
      return formatTemplate(ui.warnManySheets, { count });
    case 'blank_tiles_skipped':
      return formatTemplate(ui.warnBlankSkipped, { count });
    case 'zero_overlap':
      return ui.warnZeroOverlap;
    case 'tiny_margin_cut_marks':
      return ui.warnTinyMargin;
  }
}

function getIssueText(
  issue: ValidationIssue,
  config: TilerConfig,
  pageCount: number,
  ui: Record<string, string>,
): string {
  switch (issue.code) {
    case 'grid_range':
      return formatTemplate(ui.errorGridRange, { min: MIN_GRID, max: MAX_GRID });
    case 'scale_range':
      return formatTemplate(ui.errorScaleRange, { min: MIN_SCALE_PCT, max: MAX_SCALE_PCT });
    case 'target_width_range': {
      const minVal =
        config.displayUnit === 'cm' ? Math.ceil(inToCm(MIN_TARGET_WIDTH_IN)) : MIN_TARGET_WIDTH_IN;
      const maxVal =
        config.displayUnit === 'cm' ? Math.floor(inToCm(MAX_TARGET_WIDTH_IN)) : MAX_TARGET_WIDTH_IN;
      return formatTemplate(ui.errorTargetWidthRange, {
        min: minVal,
        max: maxVal,
        unit: config.displayUnit,
      });
    }
    case 'margin_range':
      return formatTemplate(ui.errorMarginRange, { min: MIN_MARGIN_IN, max: MAX_MARGIN_IN });
    case 'overlap_range':
      return formatTemplate(ui.errorOverlapRange, { min: MIN_OVERLAP_IN, max: MAX_OVERLAP_IN });
    case 'overlap_too_large':
      return ui.errorOverlapTooLarge;
    case 'source_page_range':
      return formatTemplate(ui.errorPageRange, { max: Math.max(1, pageCount) });
    case 'invalid_source_size':
      return ui.errorCorruptPdf;
  }
}

function TileBlueprintSvg({
  plan,
  isDemo,
  filename,
  selectedPage,
  displayUnit,
  showCutMarks,
  showLabels,
  selectedTileIndex,
  onSelectTile,
  lang,
  ui,
}: {
  plan: TilePlan;
  isDemo: boolean;
  filename: string;
  selectedPage: number;
  displayUnit: DisplayUnit;
  showCutMarks: boolean;
  showLabels: boolean;
  selectedTileIndex: number | null;
  onSelectTile: (index: number) => void;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const viewW = 540;
  const viewH = 440;
  const padLeft = 58;
  const padRight = 32;
  const padTop = 46;
  const padBottom = 38;
  const availW = viewW - padLeft - padRight;
  const availH = viewH - padTop - padBottom;

  const scale = Math.min(availW / plan.gridSpanWidthPt, availH / plan.gridSpanHeightPt);
  const drawGridW = plan.gridSpanWidthPt * scale;
  const drawGridH = plan.gridSpanHeightPt * scale;
  const ox = padLeft + (availW - drawGridW) / 2;
  const oy = padTop + (availH - drawGridH) / 2;

  const artX = ox + plan.artworkRect.x * scale;
  const artY = oy + plan.artworkRect.y * scale;
  const artW = plan.artworkRect.w * scale;
  const artH = plan.artworkRect.h * scale;

  const widthText = formatPtLength(lang, plan.artworkRect.w, displayUnit);
  const heightText = formatPtLength(lang, plan.artworkRect.h, displayUnit);

  const ariaLabel = formatTemplate(ui.previewSvgAria, {
    cols: plan.cols,
    rows: plan.rows,
    paper: getPaperShortName(plan.paperSize),
    width: widthText,
    height: heightText,
    sheets: plan.activeTileCount,
  });

  // Mini blueprint vector geometry mapped proportionally inside artX, artY, artW, artH
  const bx = (frac: number) => artX + artW * frac;
  const by = (frac: number) => artY + artH * frac;

  const truncatedName =
    filename.length > 26 ? `${filename.slice(0, 24)}…` : filename;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${viewW} ${viewH}`}
      style={{
        width: '100%',
        maxWidth: '580px',
        height: 'auto',
        display: 'block',
        marginInline: 'auto',
      }}
    >
      {/* Blueprint board backdrop */}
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

      {/* Assembled poster artwork layer */}
      <g>
        {isDemo ? (
          <>
            <rect
              x={artX}
              y={artY}
              width={artW}
              height={artH}
              fill="#113257"
              stroke="#0f2947"
              strokeWidth={1}
            />
            {/* Inner drafting border */}
            <rect
              x={bx(0.05)}
              y={by(0.038)}
              width={artW * 0.9}
              height={artH * 0.924}
              fill="none"
              stroke="#dceaf7"
              strokeWidth={0.9}
              opacity={0.75}
            />
            {/* Header bands */}
            <line
              x1={bx(0.09)}
              y1={by(0.165)}
              x2={bx(0.91)}
              y2={by(0.165)}
              stroke="#e6f2fc"
              strokeWidth={0.8}
              opacity={0.7}
            />
            <rect
              x={bx(0.09)}
              y={by(0.08)}
              width={artW * 0.56}
              height={artH * 0.045}
              rx={1}
              fill="#f1f7fc"
              opacity={0.88}
            />
            <rect
              x={bx(0.09)}
              y={by(0.135)}
              width={artW * 0.36}
              height={artH * 0.016}
              fill="#7fd2f5"
              opacity={0.75}
            />
            {/* Sun path arc */}
            <path
              d={`M ${bx(0.32)} ${by(0.45)} A ${artW * 0.3} ${artW * 0.3} 0 0 1 ${bx(0.86)} ${by(0.45)}`}
              fill="none"
              stroke="#f5c261"
              strokeWidth={0.9}
              strokeDasharray="3 3"
              opacity={0.72}
            />
            <circle cx={bx(0.76)} cy={by(0.28)} r={Math.max(2.5, artW * 0.025)} fill="#f5c261" opacity={0.9} />
            {/* Architectural elevation */}
            <rect
              x={bx(0.16)}
              y={by(0.435)}
              width={artW * 0.68}
              height={artH * 0.024}
              fill="#1c4a7a"
              stroke="#f1f7fc"
              strokeWidth={0.8}
            />
            <rect
              x={bx(0.23)}
              y={by(0.32)}
              width={artW * 0.52}
              height={artH * 0.115}
              fill="#1f548c"
              stroke="#f1f7fc"
              strokeWidth={0.85}
            />
            {[0.32, 0.41, 0.5, 0.59, 0.68].map((fx) => (
              <line
                key={fx}
                x1={bx(fx)}
                y1={by(0.32)}
                x2={bx(fx)}
                y2={by(0.435)}
                stroke="#cfe6f7"
                strokeWidth={0.55}
              />
            ))}
            <rect
              x={bx(0.13)}
              y={by(0.295)}
              width={artW * 0.74}
              height={artH * 0.025}
              fill="#163e69"
              stroke="#f1f7fc"
              strokeWidth={1.1}
            />
            <rect
              x={bx(0.29)}
              y={by(0.26)}
              width={artW * 0.3}
              height={artH * 0.035}
              fill="#1f548c"
              stroke="#f1f7fc"
              strokeWidth={0.85}
            />
            {/* Floor plan */}
            <rect
              x={bx(0.13)}
              y={by(0.56)}
              width={artW * 0.52}
              height={artH * 0.24}
              fill="none"
              stroke="#f1f7fc"
              strokeWidth={1}
            />
            <line x1={bx(0.33)} y1={by(0.56)} x2={bx(0.33)} y2={by(0.69)} stroke="#e6f2fc" strokeWidth={0.75} />
            <line x1={bx(0.13)} y1={by(0.69)} x2={bx(0.51)} y2={by(0.69)} stroke="#e6f2fc" strokeWidth={0.75} />
            <line x1={bx(0.51)} y1={by(0.56)} x2={bx(0.51)} y2={by(0.8)} stroke="#e6f2fc" strokeWidth={0.75} />
            {/* Compass rose */}
            <circle cx={bx(0.8)} cy={by(0.67)} r={Math.max(5, artW * 0.08)} fill="none" stroke="#9ec9ea" strokeWidth={0.8} />
            <line x1={bx(0.8)} y1={by(0.67) - artW * 0.1} x2={bx(0.8)} y2={by(0.67) + artW * 0.1} stroke="#f5c261" strokeWidth={0.9} />
            <line x1={bx(0.8) - artW * 0.1} y1={by(0.67)} x2={bx(0.8) + artW * 0.1} y2={by(0.67)} stroke="#cfe6f7" strokeWidth={0.7} />
            {/* Title block */}
            <rect
              x={bx(0.05)}
              y={by(0.865)}
              width={artW * 0.9}
              height={artH * 0.097}
              fill="#143a63"
              stroke="#f1f7fc"
              strokeWidth={0.85}
            />
            <line x1={bx(0.52)} y1={by(0.865)} x2={bx(0.52)} y2={by(0.962)} stroke="#cfe6f7" strokeWidth={0.6} />
            <line x1={bx(0.74)} y1={by(0.865)} x2={bx(0.74)} y2={by(0.962)} stroke="#cfe6f7" strokeWidth={0.6} />
          </>
        ) : (
          <>
            <rect
              x={artX}
              y={artY}
              width={artW}
              height={artH}
              fill="rgba(37, 99, 235, 0.12)"
              stroke="#2563eb"
              strokeWidth={1.4}
            />
            <line x1={artX} y1={artY} x2={artX + artW} y2={artY + artH} stroke="#2563eb" strokeWidth={0.7} opacity={0.28} />
            <line x1={artX + artW} y1={artY} x2={artX} y2={artY + artH} stroke="#2563eb" strokeWidth={0.7} opacity={0.28} />
            <text
              x={artX + artW / 2}
              y={artY + artH / 2 - 4}
              textAnchor="middle"
              fontSize={Math.max(9, Math.min(13, artW * 0.06))}
              fontWeight={600}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {truncatedName}
            </text>
            <text
              x={artX + artW / 2}
              y={artY + artH / 2 + 12}
              textAnchor="middle"
              fontSize={9.5}
              fill="currentColor"
              opacity={0.75}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`p.${selectedPage} · ${widthText} × ${heightText}`}
            </text>
          </>
        )}
      </g>

      {/* Highlight overlap / glue seam strips */}
      {plan.overlapPt > 0 && (
        <g pointerEvents="none">
          {Array.from({ length: Math.max(0, plan.cols - 1) }, (_, c) => {
            const xOverlap = ox + (c + 1) * plan.stepWidthPt * scale;
            const wOverlap = Math.max(1.5, plan.overlapPt * scale);
            return (
              <rect
                key={`ov-c-${c}`}
                x={xOverlap}
                y={oy}
                width={wOverlap}
                height={drawGridH}
                fill="rgba(245, 158, 11, 0.34)"
                stroke="rgba(217, 119, 6, 0.72)"
                strokeWidth={0.5}
                strokeDasharray="2 2"
              />
            );
          })}
          {Array.from({ length: Math.max(0, plan.rows - 1) }, (_, r) => {
            const yOverlap = oy + (r + 1) * plan.stepHeightPt * scale;
            const hOverlap = Math.max(1.5, plan.overlapPt * scale);
            return (
              <rect
                key={`ov-r-${r}`}
                x={ox}
                y={yOverlap}
                width={drawGridW}
                height={hOverlap}
                fill="rgba(245, 158, 11, 0.34)"
                stroke="rgba(217, 119, 6, 0.72)"
                strokeWidth={0.5}
                strokeDasharray="2 2"
              />
            );
          })}
        </g>
      )}

      {/* Individual interactive tile cells */}
      {plan.tiles.map((tile) => {
        const tx = ox + tile.spanRect.x * scale;
        const ty = oy + tile.spanRect.y * scale;
        const tw = tile.spanRect.w * scale;
        const th = tile.spanRect.h * scale;
        const isSelected = selectedTileIndex === tile.index;
        const tickLen = Math.min(7, Math.min(tw, th) * 0.14);

        const badgeFont = Math.max(8, Math.min(12, Math.min(tw, th) * 0.2));

        return (
          <g
            key={tile.label}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectTile(tile.index)}
          >
            <rect
              x={tx}
              y={ty}
              width={tw}
              height={th}
              fill={
                tile.skipped
                  ? 'rgba(148, 163, 184, 0.28)'
                  : isSelected
                    ? 'rgba(56, 189, 248, 0.18)'
                    : 'transparent'
              }
              stroke={
                isSelected
                  ? '#0ea5e9'
                  : tile.skipped
                    ? 'rgba(100, 116, 139, 0.7)'
                    : 'rgba(248, 250, 252, 0.88)'
              }
              strokeWidth={isSelected ? 2 : 1.05}
              strokeDasharray={tile.skipped ? '4 3' : undefined}
            />
            {!tile.skipped && !isSelected && (
              <rect
                x={tx}
                y={ty}
                width={tw}
                height={th}
                fill="none"
                stroke="rgba(15, 23, 42, 0.45)"
                strokeWidth={0.5}
              />
            )}

            {/* Corner scissor cut marks indicator */}
            {showCutMarks && !tile.skipped && (
              <g stroke="#0f172a" strokeWidth={0.9} opacity={0.65}>
                <line x1={tx + 2} y1={ty + 2} x2={tx + 2 + tickLen} y2={ty + 2} />
                <line x1={tx + 2} y1={ty + 2} x2={tx + 2} y2={ty + 2 + tickLen} />
                <line x1={tx + tw - 2 - tickLen} y1={ty + 2} x2={tx + tw - 2} y2={ty + 2} />
                <line x1={tx + tw - 2} y1={ty + 2} x2={tx + tw - 2} y2={ty + 2 + tickLen} />
                <line x1={tx + 2} y1={ty + th - 2} x2={tx + 2 + tickLen} y2={ty + th - 2} />
                <line x1={tx + 2} y1={ty + th - 2 - tickLen} x2={tx + 2} y2={ty + th - 2} />
                <line x1={tx + tw - 2 - tickLen} y1={ty + th - 2} x2={tx + tw - 2} y2={ty + th - 2} />
                <line x1={tx + tw - 2} y1={ty + th - 2 - tickLen} x2={tx + tw - 2} y2={ty + th - 2} />
              </g>
            )}

            {/* R1-C1 assembly label pill */}
            {showLabels && tw >= 30 && th >= 26 && (
              <g pointerEvents="none">
                <rect
                  x={tx + tw / 2 - (badgeFont * 2.2)}
                  y={ty + th / 2 - badgeFont * 0.85}
                  width={badgeFont * 4.4}
                  height={badgeFont * 1.7}
                  rx={4}
                  fill={tile.skipped ? 'rgba(100, 116, 139, 0.82)' : 'rgba(15, 23, 42, 0.78)'}
                />
                <text
                  x={tx + tw / 2}
                  y={ty + th / 2 + badgeFont * 0.34}
                  textAnchor="middle"
                  fontSize={badgeFont}
                  fontWeight={700}
                  fill="#ffffff"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tile.label}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Outer artwork bounding outline */}
      <rect
        x={artX}
        y={artY}
        width={artW}
        height={artH}
        fill="none"
        stroke="#0284c7"
        strokeWidth={1.6}
        pointerEvents="none"
      />

      {/* Top width dimension line */}
      <g opacity={0.85}>
        <line x1={artX} x2={artX + artW} y1={oy - 14} y2={oy - 14} stroke="currentColor" strokeWidth={0.9} />
        <line x1={artX} x2={artX} y1={oy - 19} y2={oy - 9} stroke="currentColor" strokeWidth={0.9} />
        <line x1={artX + artW} x2={artX + artW} y1={oy - 19} y2={oy - 9} stroke="currentColor" strokeWidth={0.9} />
        <text
          x={artX + artW / 2}
          y={oy - 23}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="currentColor"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {widthText}
        </text>
      </g>

      {/* Left height dimension line */}
      <g opacity={0.85}>
        <line x1={ox - 14} x2={ox - 14} y1={artY} y2={artY + artH} stroke="currentColor" strokeWidth={0.9} />
        <line x1={ox - 19} x2={ox - 9} y1={artY} y2={artY} stroke="currentColor" strokeWidth={0.9} />
        <line x1={ox - 19} x2={ox - 9} y1={artY + artH} y2={artY + artH} stroke="currentColor" strokeWidth={0.9} />
        <text
          x={ox - 24}
          y={artY + artH / 2}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="currentColor"
          transform={`rotate(-90 ${ox - 24} ${artY + artH / 2})`}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {heightText}
        </text>
      </g>

      {/* Bottom grid summary line */}
      <text
        x={viewW / 2}
        y={viewH - 14}
        textAnchor="middle"
        fontSize={10.5}
        fill="currentColor"
        opacity={0.78}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${plan.cols} × ${plan.rows} · ${getPaperShortName(plan.paperSize)} ${getResolvedOrientationLabel(plan.resolvedOrientation, ui)} · ${formatNumber(lang, plan.scalePct, { maximumFractionDigits: 1 })}%`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const [config, setConfig] = useState<TilerConfig>(() => createDefaultConfig());
  const [docState, setDocState] = useState<LoadedPdfDocument | null>(null);
  const [sourceInfo, setSourceInfo] = useState(() => createDemoSourceInfo());
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(0);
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
      const demo = await createDemoBlueprintPosterPdf();
      setDocState(demo);
      setSourceInfo(demo.info);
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
    createDemoBlueprintPosterPdf()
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

  const plan = useMemo(() => computeTilePlan(sourceInfo, config), [sourceInfo, config]);
  const validationIssues = useMemo(
    () => validateConfig(config, sourceInfo),
    [config, sourceInfo],
  );

  useEffect(() => {
    if (selectedTileIndex !== null && selectedTileIndex >= plan.tiles.length) {
      setSelectedTileIndex(0);
    }
  }, [plan.tiles.length, selectedTileIndex]);

  const selectedTile =
    selectedTileIndex !== null ? plan.tiles[selectedTileIndex] ?? null : null;

  const updateConfig = <K extends keyof TilerConfig>(key: K, value: TilerConfig[K]) => {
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
      setSelectedTileIndex(0);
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

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handlePdfFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handlePdfFile(file);
  };

  const handlePageSelect = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || !docState) return;
    const clamped = Math.max(1, Math.min(docState.info.pageCount, parsed));
    const pageMeta = docState.pageSizes[clamped - 1];
    setSourceInfo({
      ...docState.info,
      selectedPage: clamped,
      widthPt: pageMeta.widthPt,
      heightPt: pageMeta.heightPt,
    });
    setLastExportMeta(null);
  };

  const handleReset = () => {
    setConfig(createDefaultConfig());
    setLastExportMeta(null);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleExport = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!docState || validationIssues.length > 0) return;

    setIsExporting(true);
    try {
      const result = await buildTiledPdf(docState.bytes, sourceInfo, config, {
        creatorApp: ui.pdfCreatorName,
        coverTitle: ui.pdfCoverTitle,
        coverSubtitle: ui.pdfCoverSubtitle,
        coverStatsLine: ui.pdfCoverStatsLine,
        coverAssemblyTitle: ui.pdfCoverAssemblyTitle,
        coverStep1: ui.pdfCoverStep1,
        coverStep2: ui.pdfCoverStep2,
        coverStep3: ui.pdfCoverStep3,
        coverSkippedLegend: ui.pdfCoverSkippedLegend,
        coverActiveLegend: ui.pdfCoverActiveLegend,
        glueTabLabel: ui.pdfGlueTabLabel,
        sheetBadgeTemplate: ui.pdfSheetBadgeTemplate,
      });

      const base = sanitizeOutputBasename(sourceInfo.filename, ui.defaultFilenameSuffix);
      const outName = `${base}-${result.plan.cols}x${result.plan.rows}-${ui.defaultFilenameSuffix}.pdf`;
      triggerPdfDownload(result.bytes, outName);
      setLastExportMeta({ pages: result.plan.totalPdfPages, bytes: result.bytes.byteLength });
      setStatusMsg(
        formatTemplate(ui.statusExported, {
          name: outName,
          pages: result.plan.totalPdfPages,
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch {
      setErrorMsg(ui.errorExportFailed);
    } finally {
      setIsExporting(false);
    }
  };

  const altUnit: DisplayUnit = config.displayUnit === 'in' ? 'cm' : 'in';
  const targetWidthDisplayValue =
    config.displayUnit === 'cm'
      ? Number(inToCm(config.targetWidthIn).toFixed(1))
      : Number(config.targetWidthIn.toFixed(1));
  const targetWidthMin =
    config.displayUnit === 'cm' ? Math.ceil(inToCm(MIN_TARGET_WIDTH_IN)) : MIN_TARGET_WIDTH_IN;
  const targetWidthMax =
    config.displayUnit === 'cm' ? Math.floor(inToCm(MAX_TARGET_WIDTH_IN)) : MAX_TARGET_WIDTH_IN;

  const orientSubLabel =
    config.orientation === 'auto'
      ? formatTemplate(ui.orientAutoShort, {
          resolved: getResolvedOrientationLabel(plan.resolvedOrientation, ui),
        })
      : getResolvedOrientationLabel(plan.resolvedOrientation, ui);

  return (
    <div className="stack" dir={dir}>
      {/* Top KPI summary strip */}
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="panel stat">
          <span className="meta">{ui.statSheetsLabel}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, plan.activeTileCount)}
          </strong>
          <span className="meta">
            {config.includeCoverMap
              ? formatTemplate(ui.statSheetsSub, { pages: plan.totalPdfPages })
              : formatTemplate(ui.statSheetsSubNoCover, { grid: `${plan.cols}×${plan.rows}` })}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.statSizeLabel}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.15rem' }}>
            {formatPtPair(lang, plan.artworkRect.w, plan.artworkRect.h, config.displayUnit)}
          </strong>
          <span className="meta">
            {formatTemplate(ui.statSizeUnitSub, {
              altSize: formatPtPair(lang, plan.artworkRect.w, plan.artworkRect.h, altUnit),
            })}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.statScaleLabel}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, plan.scalePct, { maximumFractionDigits: 1 })}%
          </strong>
          <span className="meta">
            {formatTemplate(ui.statScaleSub, {
              paper: getPaperShortName(plan.paperSize),
              orient: orientSubLabel,
            })}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.statFillLabel}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatPercent(lang, plan.paperFillRatio)}
          </strong>
          <span className="meta">
            {plan.skippedTileCount > 0
              ? formatTemplate(ui.statFillSub, { skipped: plan.skippedTileCount })
              : ui.statFillSubAll}
          </span>
        </div>
      </div>

      {/* Main split workbench */}
      <div className="split">
        {/* Left column: Controls */}
        <div className="stack">
          {/* Source PDF Panel */}
          <section className="panel stack">
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ gap: '0.45rem', margin: 0, fontSize: '1rem' }}>
                <IconFileTypePdf size={19} aria-hidden />
                {ui.sourceHeading}
              </h2>
              <span className="row meta" style={{ gap: '0.3rem', fontSize: '0.78rem' }}>
                <IconShieldCheck size={15} aria-hidden />
                {ui.privacyNote}
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              style={{
                border: `1.5px dashed ${isDragging ? 'var(--accent, #2563eb)' : 'var(--border, rgba(100,116,139,0.4))'}`,
                borderRadius: '10px',
                padding: '0.9rem',
                background: isDragging ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                textAlign: 'center',
              }}
            >
              <div className="stack" style={{ gap: '0.45rem', alignItems: 'center' }}>
                <IconUpload size={22} aria-hidden />
                <strong style={{ fontSize: '0.95rem' }}>{ui.dropzoneTitle}</strong>
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  {ui.dropzoneHint}
                </span>
                <div className="actions" style={{ justifyContent: 'center', marginTop: '0.2rem' }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileInput}
                    style={{ display: 'none' }}
                    aria-label={ui.uploadPdfButton}
                  />
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoadingDoc}
                  >
                    <IconUpload size={16} aria-hidden />
                    {ui.uploadPdfButton}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void loadDemo(true)}
                    disabled={isLoadingDoc}
                  >
                    <IconFileText size={16} aria-hidden />
                    {ui.loadDemoButton}
                  </button>
                </div>
              </div>
            </div>

            {/* Active file readout */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                <span className="meta">
                  {ui.activeFileLabel}:{' '}
                  <strong style={{ color: 'inherit' }}>{sourceInfo.filename}</strong>
                </span>
                {sourceInfo.isDemo && (
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.demoBadge}
                  </span>
                )}
              </div>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.sourceDimsReadout, {
                  w: formatNumber(
                    lang,
                    config.displayUnit === 'cm'
                      ? ptToCm(sourceInfo.widthPt)
                      : ptToIn(sourceInfo.widthPt),
                    { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                  ),
                  h: formatNumber(
                    lang,
                    config.displayUnit === 'cm'
                      ? ptToCm(sourceInfo.heightPt)
                      : ptToIn(sourceInfo.heightPt),
                    { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                  ),
                  unit: config.displayUnit,
                  ptW: formatNumber(lang, sourceInfo.widthPt, { maximumFractionDigits: 0 }),
                  ptH: formatNumber(lang, sourceInfo.heightPt, { maximumFractionDigits: 0 }),
                })}
              </span>

              {sourceInfo.pageCount > 1 && (
                <label className="stack" style={{ gap: '0.25rem', marginTop: '0.2rem' }}>
                  <span className="meta">
                    {formatTemplate(ui.pageSelectLabel, { total: sourceInfo.pageCount })}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={sourceInfo.pageCount}
                    step={1}
                    value={sourceInfo.selectedPage}
                    onChange={(e) => handlePageSelect(e.target.value)}
                  />
                </label>
              )}
            </div>
          </section>

          {/* Sizing Mode Panel */}
          <section className="panel stack">
            <h2 className="row" style={{ gap: '0.45rem', margin: 0, fontSize: '1rem' }}>
              <IconLayoutGrid size={19} aria-hidden />
              {ui.sizingHeading}
            </h2>

            <div className="actions" role="group" aria-label={ui.sizingHeading}>
              {SIZING_MODE_IDS.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={config.sizingMode === mode ? 'btn primary' : 'btn'}
                  aria-pressed={config.sizingMode === mode}
                  onClick={() => updateConfig('sizingMode', mode)}
                >
                  {getSizingModeLabel(mode, ui)}
                </button>
              ))}
            </div>

            {config.sizingMode === 'grid' && (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <div className="pair">
                  <Range
                    label={ui.colsLabel}
                    value={config.cols}
                    min={MIN_GRID}
                    max={MAX_GRID}
                    step={1}
                    onChange={(val) => updateConfig('cols', val)}
                  />
                  <Range
                    label={ui.rowsLabel}
                    value={config.rows}
                    min={MIN_GRID}
                    max={MAX_GRID}
                    step={1}
                    onChange={(val) => updateConfig('rows', val)}
                  />
                </div>
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.quickGridLabel}</span>
                  <div className="actions">
                    {QUICK_GRIDS.map(([c, r]) => {
                      const active = config.cols === c && config.rows === r;
                      return (
                        <button
                          key={`${c}x${r}`}
                          type="button"
                          className={active ? 'btn primary' : 'btn'}
                          onClick={() => {
                            setConfig((prev) => ({
                              ...prev,
                              sizingMode: 'grid',
                              cols: c,
                              rows: r,
                            }));
                            setLastExportMeta(null);
                          }}
                        >
                          {`${c}×${r}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {config.sizingMode === 'scale' && (
              <Range
                label={ui.scalePctLabel}
                value={config.scalePct}
                min={MIN_SCALE_PCT}
                max={MAX_SCALE_PCT}
                step={5}
                unit="%"
                onChange={(val) => updateConfig('scalePct', val)}
              />
            )}

            {config.sizingMode === 'width' && (
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>
                  {formatTemplate(ui.targetWidthLabel, { unit: config.displayUnit })}
                </span>
                <input
                  type="number"
                  min={targetWidthMin}
                  max={targetWidthMax}
                  step={config.displayUnit === 'cm' ? 1 : 0.5}
                  value={targetWidthDisplayValue}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    const nextIn = config.displayUnit === 'cm' ? cmToIn(num) : num;
                    updateConfig('targetWidthIn', nextIn);
                  }}
                />
                <span className="meta">
                  {formatTemplate(ui.targetWidthHint, {
                    min: targetWidthMin,
                    max: targetWidthMax,
                    unit: config.displayUnit,
                  })}
                </span>
              </label>
            )}

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.unitToggleLabel}</span>
              <div className="actions">
                {UNIT_IDS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    className={config.displayUnit === u ? 'btn primary' : 'btn'}
                    aria-pressed={config.displayUnit === u}
                    onClick={() => updateConfig('displayUnit', u)}
                  >
                    {u === 'in' ? ui.unitInches : ui.unitCm}
                  </button>
                ))}
              </div>
            </label>
          </section>

          {/* Paper & Print-Shop Assembly Controls */}
          <section className="panel stack">
            <h2 className="row" style={{ gap: '0.45rem', margin: 0, fontSize: '1rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.sheetHeading}
            </h2>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.paperSizeLabel}</span>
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

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.orientationLabel}</span>
                <select
                  value={config.orientation}
                  onChange={(e) => updateConfig('orientation', e.target.value as OrientationId)}
                >
                  {ORIENTATION_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getOrientationLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <Range
                label={formatTemplate(ui.marginLabel, {
                  unit: formatMarginUnit(config.displayUnit),
                })}
                value={
                  config.displayUnit === 'cm'
                    ? Math.min(19, Number(inToMm(config.marginIn).toFixed(1)))
                    : config.marginIn
                }
                min={MIN_MARGIN_IN}
                max={
                  config.displayUnit === 'cm'
                    ? Math.floor(inToMm(MAX_MARGIN_IN) * 2) / 2
                    : MAX_MARGIN_IN
                }
                step={config.displayUnit === 'cm' ? 0.5 : 0.05}
                unit={` ${formatMarginUnit(config.displayUnit)}`}
                onChange={(val) =>
                  updateConfig(
                    'marginIn',
                    Math.min(
                      MAX_MARGIN_IN,
                      Math.max(
                        MIN_MARGIN_IN,
                        Number((config.displayUnit === 'cm' ? val / 25.4 : val).toFixed(3)),
                      ),
                    ),
                  )
                }
              />
              <Range
                label={formatTemplate(ui.overlapLabel, {
                  unit: formatMarginUnit(config.displayUnit),
                })}
                value={
                  config.displayUnit === 'cm'
                    ? Math.min(19, Number(inToMm(config.overlapIn).toFixed(1)))
                    : config.overlapIn
                }
                min={MIN_OVERLAP_IN}
                max={
                  config.displayUnit === 'cm'
                    ? Math.floor(inToMm(MAX_OVERLAP_IN) * 2) / 2
                    : MAX_OVERLAP_IN
                }
                step={config.displayUnit === 'cm' ? 0.5 : 0.05}
                unit={` ${formatMarginUnit(config.displayUnit)}`}
                onChange={(val) =>
                  updateConfig(
                    'overlapIn',
                    Math.min(
                      MAX_OVERLAP_IN,
                      Math.max(
                        MIN_OVERLAP_IN,
                        Number((config.displayUnit === 'cm' ? val / 25.4 : val).toFixed(3)),
                      ),
                    ),
                  )
                }
              />
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showCutMarks}
                  onChange={(e) => updateConfig('showCutMarks', e.target.checked)}
                />
                <IconScissors size={16} aria-hidden />
                <span>{ui.cutMarksLabel}</span>
              </label>

              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showLabels}
                  onChange={(e) => updateConfig('showLabels', e.target.checked)}
                />
                <IconLayoutGrid size={16} aria-hidden />
                <span>{ui.labelsToggleLabel}</span>
              </label>

              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.includeCoverMap}
                  onChange={(e) => updateConfig('includeCoverMap', e.target.checked)}
                />
                <IconFileText size={16} aria-hidden />
                <span>{ui.coverMapLabel}</span>
              </label>

              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.skipBlankTiles}
                  onChange={(e) => updateConfig('skipBlankTiles', e.target.checked)}
                />
                <IconPrinter size={16} aria-hidden />
                <span>{ui.skipBlankLabel}</span>
              </label>
            </div>
          </section>
        </div>

        {/* Right column: Live Blueprint Preview & Export */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="row" style={{ gap: '0.45rem', margin: 0, fontSize: '1rem' }}>
                <IconPrinter size={19} aria-hidden />
                {ui.previewHeading}
              </h2>
              {isLoadingDoc && (
                <span className="meta">
                  {docState ? ui.loadingPdf : ui.loadingDemo}
                </span>
              )}
            </div>

            <TileBlueprintSvg
              plan={plan}
              isDemo={sourceInfo.isDemo}
              filename={sourceInfo.filename}
              selectedPage={sourceInfo.selectedPage}
              displayUnit={config.displayUnit}
              showCutMarks={config.showCutMarks}
              showLabels={config.showLabels}
              selectedTileIndex={selectedTileIndex}
              onSelectTile={setSelectedTileIndex}
              lang={lang}
              ui={ui}
            />

            {/* Legend & Selected tile readout */}
            <div className="row meta" style={{ gap: '0.9rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.8rem' }}>
              <span className="row" style={{ gap: '0.35rem' }}>
                <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid #0284c7', borderRadius: 2 }} />
                {ui.previewLegendArt}
              </span>
              <span className="row" style={{ gap: '0.35rem' }}>
                <span style={{ display: 'inline-block', width: 12, height: 12, background: 'rgba(245, 158, 11, 0.4)', border: '1px dashed #d97706', borderRadius: 2 }} />
                {ui.previewLegendOverlap}
              </span>
              <span className="row" style={{ gap: '0.35rem' }}>
                <span style={{ display: 'inline-block', width: 12, height: 12, background: 'rgba(148, 163, 184, 0.3)', border: '1px dashed #64748b', borderRadius: 2 }} />
                {ui.previewLegendSkipped}
              </span>
            </div>

            <p className="meta" style={{ margin: 0, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.previewSheetSizeReadout, {
                w: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.sheetWidthPt) : ptToIn(plan.sheetWidthPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                h: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.sheetHeightPt) : ptToIn(plan.sheetHeightPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                pw: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.printableWidthPt) : ptToIn(plan.printableWidthPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                ph: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.printableHeightPt) : ptToIn(plan.printableHeightPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                sw: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.stepWidthPt) : ptToIn(plan.stepWidthPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                sh: formatNumber(
                  lang,
                  config.displayUnit === 'cm' ? ptToCm(plan.stepHeightPt) : ptToIn(plan.stepHeightPt),
                  { maximumFractionDigits: config.displayUnit === 'cm' ? 1 : 2 },
                ),
                unit: config.displayUnit,
              })}
            </p>

            {selectedTile && (
              <p className="meta" style={{ margin: 0, textAlign: 'center', fontWeight: 600 }}>
                {formatTemplate(ui.previewSelectedTile, {
                  label: selectedTile.label,
                  status: selectedTile.skipped
                    ? ui.tileStatusSkipped
                    : formatTemplate(ui.tileStatusActive, {
                        page: selectedTile.printPageNumber ?? 1,
                        fill: formatPercent(lang, selectedTile.overlapCoveragePct),
                      }),
                })}
              </p>
            )}

            {/* Validation errors */}
            {validationIssues.length > 0 && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626', background: 'rgba(220, 38, 38, 0.08)' }}>
                <div className="stack" style={{ gap: '0.25rem' }}>
                  {validationIssues.map((issue) => (
                    <span key={issue.code} className="row" style={{ gap: '0.4rem' }}>
                      <IconAlertTriangle size={16} aria-hidden />
                      {getIssueText(issue, config, sourceInfo.pageCount, ui)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Runtime error message */}
            {errorMsg && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626', background: 'rgba(220, 38, 38, 0.08)' }}>
                <span className="row" style={{ gap: '0.4rem' }}>
                  <IconAlertTriangle size={16} aria-hidden />
                  {errorMsg}
                </span>
              </div>
            )}

            {/* Plan warnings */}
            {plan.warnings.length > 0 && validationIssues.length === 0 && (
              <div className="stack" style={{ gap: '0.3rem' }}>
                {plan.warnings.map((w) => (
                  <div key={w.code} className="row meta" style={{ gap: '0.4rem' }}>
                    <IconAlertTriangle size={15} aria-hidden />
                    <span>{getWarningText(w.code, w.count, ui)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Export / Reset Actions */}
            <div className="actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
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
                <span className="row meta" style={{ gap: '0.35rem', fontVariantNumeric: 'tabular-nums' }}>
                  <IconCheck size={16} aria-hidden />
                  {formatTemplate(ui.lastExportReadout, {
                    pages: lastExportMeta.pages,
                    size: formatBytes(lang, lastExportMeta.bytes),
                  })}
                </span>
              )}
            </div>

            {statusMsg && (
              <p role="status" aria-live="polite" className="meta" style={{ margin: 0 }}>
                {statusMsg}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Assembly Specification Table */}
      <section className="panel stack">
        <h2 className="row" style={{ gap: '0.45rem', margin: 0, fontSize: '1rem' }}>
          <IconTable size={19} aria-hidden />
          {ui.tableHeading}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colTile}</th>
                <th>{ui.colPdfPage}</th>
                <th>{ui.colRowCol}</th>
                <th>{ui.colGlueTabs}</th>
                <th>{ui.colFill}</th>
                <th>{ui.colStatus}</th>
              </tr>
            </thead>
            <tbody>
              {plan.tiles.map((tile) => {
                const isSelected = selectedTileIndex === tile.index;
                return (
                  <tr
                    key={tile.label}
                    onClick={() => setSelectedTileIndex(tile.index)}
                    style={{
                      cursor: 'pointer',
                      fontWeight: isSelected ? 600 : undefined,
                      opacity: tile.skipped ? 0.6 : 1,
                    }}
                  >
                    <td>
                      <code className="output" dir="ltr">
                        {tile.label}
                      </code>
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {tile.printPageNumber !== null ? tile.printPageNumber : ui.pageDash}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${tile.row + 1} / ${tile.col + 1}`}
                    </td>
                    <td>{getGlueTabText(tile, ui)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatPercent(lang, tile.overlapCoveragePct)}
                    </td>
                    <td>{tile.skipped ? ui.statusSkip : ui.statusPrint}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
