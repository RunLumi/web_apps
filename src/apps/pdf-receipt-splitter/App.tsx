import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  assignUniqueReceiptFilenames,
  buildExpenseCsv,
  buildExpenseJson,
  buildStoredZip,
  COMMON_CURRENCIES,
  DEFAULT_MAX_REGIONS_PER_PAGE,
  DEFAULT_SAMPLE_FILENAME,
  detectReceiptRegions,
  EXPENSE_CATEGORIES,
  formatPageRangeLabel,
  formatTemplate,
  isBlankPage,
  MAX_PAGES_PROCESS,
  parsePageRangeGroups,
  sanitizeSlug,
  sanitizeZipName,
  summarizeExpenses,
  type CategoryTotal,
  type ExpenseCategory,
  type ReceiptMeta,
  type SplitWorkflow,
  type ZipEntry,
} from './receiptSplit';
import {
  exportReceiptPdfBytes,
  generateSampleReceiptsPdfBytes,
  PdfReceiptError,
  renderPdfPagesForAnalysis,
  SAMPLE_RECEIPT_PRESETS,
  type RenderedScannedPage,
} from './pdfOps';

const REGION_COLORS = [
  '#2563eb', // cobalt
  '#0d9488', // teal
  '#d97706', // amber
  '#7c3aed', // violet
  '#e11d48', // rose
  '#16a34a', // emerald
  '#0284c7', // sky
  '#ea580c', // orange
] as const;

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Meals: '#0d9488',
  Travel: '#2563eb',
  Supplies: '#d97706',
  Software: '#7c3aed',
  Lodging: '#0284c7',
  Other: '#64748b',
};

function isLikelyPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

function getCategoryLabel(category: ExpenseCategory, ui: Record<string, string>): string {
  switch (category) {
    case 'Meals':
      return ui.catMeals;
    case 'Travel':
      return ui.catTravel;
    case 'Supplies':
      return ui.catSupplies;
    case 'Software':
      return ui.catSoftware;
    case 'Lodging':
      return ui.catLodging;
    case 'Other':
    default:
      return ui.catOther;
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfReceiptError) {
    switch (err.code) {
      case 'empty':
        return ui.errorEmpty;
      case 'tooLarge':
        return ui.errorTooLarge;
      case 'notPdf':
        return ui.errorNotPdf;
      case 'encrypted':
        return ui.errorEncrypted;
      case 'tooManyPages':
        return formatTemplate(ui.errorTooManyPages, { max: MAX_PAGES_PROCESS });
      case 'canvas':
        return ui.errorCanvas;
      case 'export':
        return ui.errorExport;
      case 'corrupt':
      default:
        return ui.errorCorrupt;
    }
  }
  return ui.errorCorrupt;
}

function triggerDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function triggerTextDownload(content: string, filename: string, mimeType: string): void {
  const encoded = new TextEncoder().encode(content);
  triggerDownload(new Uint8Array(encoded), filename, `${mimeType};charset=utf-8`);
}

function formatMoney(lang: AppProps['lang'], amount: number, currency: string): string {
  const safeCurrency = (currency || 'USD').trim().toUpperCase();
  try {
    return new Intl.NumberFormat(getLocale(lang).code, {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: safeCurrency === 'JPY' || safeCurrency === 'VND' ? 0 : 2,
      maximumFractionDigits: safeCurrency === 'JPY' || safeCurrency === 'VND' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${formatNumber(lang, amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${safeCurrency}`;
  }
}

function CropPreviewCanvas({
  page,
  receipts,
  receiptIndexMap,
  activeReceiptId,
  onSelectReceipt,
  ariaLabel,
}: {
  page: RenderedScannedPage;
  receipts: readonly ReceiptMeta[];
  receiptIndexMap: ReadonlyMap<string, number>;
  activeReceiptId: string | null;
  onSelectReceipt: (id: string) => void;
  ariaLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      imageRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = page.widthPx;
      canvas.height = page.heightPx;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Subtle dim veil outside crops when cropped sub-regions exist
      const hasCropped = receipts.some((r) => !r.isFullPage && r.include);
      if (hasCropped) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      for (const r of receipts) {
        const displayNum = (receiptIndexMap.get(r.id) ?? 0) + 1;
        const color = REGION_COLORS[(displayNum - 1) % REGION_COLORS.length];
        const x = Math.round(r.box.x * canvas.width);
        const y = Math.round(r.box.y * canvas.height);
        const w = Math.max(4, Math.round(r.box.w * canvas.width));
        const h = Math.max(4, Math.round(r.box.h * canvas.height));

        // Redraw crisp un-dimmed receipt inside box when included
        if (hasCropped && r.include) {
          ctx.drawImage(img, x, y, w, h, x, y, w, h);
        }

        const isActive = r.id === activeReceiptId;
        ctx.save();
        ctx.globalAlpha = r.include ? 1 : 0.45;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2.5, Math.round(canvas.width / (isActive ? 210 : 300)));
        if (!r.include) {
          ctx.setLineDash([8, 6]);
        }
        ctx.strokeRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(2, h - 2));

        // Corner pill badge with receipt number
        const badgeH = Math.max(22, Math.round(canvas.width / 32));
        const badgeLabel = `#${displayNum}`;
        ctx.font = `700 ${Math.round(badgeH * 0.6)}px system-ui, -apple-system, sans-serif`;
        const textW = ctx.measureText(badgeLabel).width;
        const badgeW = Math.max(badgeH + 6, textW + 14);
        const bx = Math.min(Math.max(4, x + 4), canvas.width - badgeW - 4);
        const by = Math.min(Math.max(4, y + 4), canvas.height - badgeH - 4);

        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, badgeH, 5);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeLabel, bx + badgeW / 2, by + badgeH / 2 + 0.5);
        ctx.restore();
      }
    };
    img.src = page.previewDataUrl;

    return () => {
      cancelled = true;
    };
  }, [page, receipts, receiptIndexMap, activeReceiptId]);

  function handleCanvasClick(event: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;

    const hit = receipts.find(
      (r) => nx >= r.box.x && nx <= r.box.x + r.box.w && ny >= r.box.y && ny <= r.box.y + r.box.h,
    );
    if (hit) onSelectReceipt(hit.id);
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      onClick={handleCanvasClick}
      style={{
        width: '100%',
        height: 'auto',
        maxHeight: '560px',
        objectFit: 'contain',
        display: 'block',
        cursor: receipts.length > 0 ? 'pointer' : 'default',
        borderRadius: '8px',
        border: '1px solid var(--border, rgba(148,163,184,0.35))',
        background: '#ffffff',
      }}
    />
  );
}

function CategoryTotalsChart({
  lang,
  totals,
  currency,
  ui,
}: {
  lang: AppProps['lang'];
  totals: readonly CategoryTotal[];
  currency: string;
  ui: Record<string, string>;
}) {
  const nonZero = totals.filter((item) => item.amount > 0);
  if (nonZero.length === 0) {
    return (
      <p className="meta" style={{ margin: 0 }}>
        {ui.chartEmpty}
      </p>
    );
  }

  const amounts: number[] = nonZero.map((item) => item.amount);
  const maxVal = amounts.reduce((a, b) => (b > a ? b : a), 0) || 1;

  const width = 560;
  const rowH = 34;
  const padX = 10;
  const padY = 8;
  const labelW = 128;
  const valueW = 132;
  const barAreaW = width - padX * 2 - labelW - valueW;
  const height = padY * 2 + nonZero.length * rowH;

  return (
    <svg
      role="img"
      aria-label={ui.chartAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {nonZero.map((item, idx) => {
        const y = padY + idx * rowH;
        const barW = Math.max(4, (item.amount / maxVal) * barAreaW);
        const color = CATEGORY_COLORS[item.category];
        const catLabel = getCategoryLabel(item.category, ui);
        const formatted = `${formatMoney(lang, item.amount, currency)} (${formatPercent(lang, item.fraction)})`;
        return (
          <g key={item.category} aria-label={`${catLabel}: ${formatted}`}>
            <text
              x={padX}
              y={y + rowH / 2 + 4}
              fontSize={12}
              fontWeight={600}
              fill="currentColor"
            >
              {catLabel}
            </text>
            <rect
              x={padX + labelW}
              y={y + 8}
              width={barAreaW}
              height={rowH - 16}
              rx={5}
              fill="#94a3b8"
              fillOpacity={0.18}
            />
            <rect
              x={padX + labelW}
              y={y + 8}
              width={barW}
              height={rowH - 16}
              rx={5}
              fill={color}
            />
            <text
              x={width - padX}
              y={y + rowH / 2 + 4}
              textAnchor="end"
              fontSize={11.5}
              fontWeight={600}
              fill="currentColor"
            >
              {formatted}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [renderedPages, setRenderedPages] = useState<RenderedScannedPage[]>([]);
  const [isSampleDoc, setIsSampleDoc] = useState(false);

  const [workflow, setWorkflow] = useState<SplitWorkflow>('autoCrop');
  const [whiteThreshold, setWhiteThreshold] = useState(236);
  const [paddingPct, setPaddingPct] = useState(2);
  const [minAreaPct, setMinAreaPct] = useState(3);
  const [skipBlankPages, setSkipBlankPages] = useState(true);
  const [rangeInput, setRangeInput] = useState('');
  const [includeCsvInZip, setIncludeCsvInZip] = useState(true);

  const [receipts, setReceipts] = useState<ReceiptMeta[]>([]);
  const [activePageNum, setActivePageNum] = useState(1);
  const [activeReceiptId, setActiveReceiptId] = useState<string | null>(null);

  const [dragging, setDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [analyzingProgress, setAnalyzingProgress] = useState<{ done: number; total: number } | null>(null);
  const [exportProgress, setExportProgress] = useState<{ done: number; total: number } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const buildReceiptsFromAnalysis = (
    pages: readonly RenderedScannedPage[],
    nextWorkflow: SplitWorkflow,
    opts: {
      whiteThreshold: number;
      paddingPct: number;
      minAreaPct: number;
      skipBlank: boolean;
      rangeText: string;
      applySamplePresets: boolean;
    },
  ): { ok: true; items: ReceiptMeta[] } | { ok: false; error: string } => {
    const items: ReceiptMeta[] = [];
    const presetMap = new Map<string, (typeof SAMPLE_RECEIPT_PRESETS)[number]>();
    if (opts.applySamplePresets) {
      for (const p of SAMPLE_RECEIPT_PRESETS) {
        presetMap.set(`${p.pageNumber}:${p.regionIndex}`, p);
      }
    }

    if (nextWorkflow === 'autoCrop') {
      for (const page of pages) {
        const blank = isBlankPage(page.inkRatio);
        if (blank && opts.skipBlank) {
          continue;
        }
        const detected = detectReceiptRegions(
          { width: page.widthPx, height: page.heightPx, data: page.rgba },
          {
            whiteThreshold: opts.whiteThreshold,
            paddingPct: opts.paddingPct,
            minAreaRatio: opts.minAreaPct / 100,
            maxRegions: DEFAULT_MAX_REGIONS_PER_PAGE,
          },
        );

        const regions =
          detected.length > 0
            ? detected
            : [{ box: { x: 0, y: 0, w: 1, h: 1 }, inkRatio: page.inkRatio, source: 'full' as const }];

        regions.forEach((region, idx) => {
          const isSingleFull = regions.length === 1 && region.source === 'full';
          const preset = presetMap.get(`${page.pageNumber}:${idx}`);
          items.push({
            id: `p${page.pageNumber}-r${idx + 1}`,
            pageNumber: page.pageNumber,
            pages: [page.pageNumber],
            box: region.box,
            isFullPage: isSingleFull || (regions.length === 1 && region.box.w > 0.9 && region.box.h > 0.9),
            vendor: preset?.vendor ?? '',
            date: preset?.date ?? '',
            amount: preset?.amount ?? '',
            currency: preset?.currency ?? 'USD',
            category: preset?.category ?? 'Other',
            include: !blank,
            inkRatio: region.inkRatio,
            isBlank: blank,
          });
        });
      }
      return { ok: true, items };
    }

    // Page / Range workflow
    const parsed = parsePageRangeGroups(opts.rangeText, pages.length);
    if (!parsed.ok) {
      if (parsed.error.code === 'invalidSyntax') {
        return {
          ok: false,
          error: formatTemplate(ui.errorRangeSyntax, { token: parsed.error.token ?? '' }),
        };
      }
      if (parsed.error.code === 'outOfRange') {
        return {
          ok: false,
          error: formatTemplate(ui.errorRangeBounds, {
            page: parsed.error.page ?? 1,
            total: parsed.error.totalPages ?? pages.length,
          }),
        };
      }
      return {
        ok: false,
        error: formatTemplate(ui.errorRangeTooMany, { max: parsed.error.max ?? 160 }),
      };
    }

    parsed.groups.forEach((group, idx) => {
      const groupPages = group.pages
        .map((pNum) => pages.find((pg) => pg.pageNumber === pNum))
        .filter((pg): pg is RenderedScannedPage => Boolean(pg));
      const allBlank = groupPages.length > 0 && groupPages.every((pg) => isBlankPage(pg.inkRatio));
      if (allBlank && opts.skipBlank) {
        return;
      }
      const inkVals: number[] = groupPages.map((pg) => pg.inkRatio);
      const avgInk =
        inkVals.length > 0 ? inkVals.reduce((a, b) => a + b, 0) / inkVals.length : 0;
      const firstPage = group.pages[0] ?? 1;
      const preset = presetMap.get(`${firstPage}:0`);

      items.push({
        id: `g${idx + 1}-${group.rangeLabel}`,
        pageNumber: firstPage,
        pages: group.pages,
        box: { x: 0, y: 0, w: 1, h: 1 },
        isFullPage: true,
        vendor: preset?.vendor ?? '',
        date: preset?.date ?? '',
        amount: preset?.amount ?? '',
        currency: preset?.currency ?? 'USD',
        category: preset?.category ?? 'Other',
        include: !allBlank,
        inkRatio: avgInk,
        isBlank: allBlank,
      });
    });

    return { ok: true, items };
  };

  function runDetection(
    pages: readonly RenderedScannedPage[],
    nextWorkflow: SplitWorkflow,
    nextWhite: number,
    nextPad: number,
    nextMinArea: number,
    nextSkipBlank: boolean,
    nextRangeText: string,
    applySamplePresets: boolean,
  ) {
    const result = buildReceiptsFromAnalysis(pages, nextWorkflow, {
      whiteThreshold: nextWhite,
      paddingPct: nextPad,
      minAreaPct: nextMinArea,
      skipBlank: nextSkipBlank,
      rangeText: nextRangeText,
      applySamplePresets,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
      return false;
    }
    setErrorMsg('');
    setReceipts(result.items);
    setActiveReceiptId(result.items[0]?.id ?? null);
    return true;
  }

  async function processLoadedBytes(name: string, size: number, bytes: Uint8Array, isSample: boolean) {
    setErrorMsg('');
    setStatusMsg('');
    setAnalyzingProgress({ done: 0, total: 1 });
    try {
      const pages = await renderPdfPagesForAnalysis(bytes, whiteThreshold, 1100, (done, total) => {
        setAnalyzingProgress({ done, total });
      });
      setFileName(name);
      setFileSize(size);
      setPdfBytes(new Uint8Array(bytes));
      setRenderedPages(pages);
      setIsSampleDoc(isSample);
      setActivePageNum(1);
      setRangeInput('');

      const built = buildReceiptsFromAnalysis(pages, workflow, {
        whiteThreshold,
        paddingPct,
        minAreaPct,
        skipBlank: skipBlankPages,
        rangeText: '',
        applySamplePresets: isSample,
      });
      if (built.ok) {
        setReceipts(built.items);
        setActiveReceiptId(built.items[0]?.id ?? null);
      } else {
        setErrorMsg(built.error);
      }
      if (isSample) {
        setStatusMsg(ui.sampleLoadedStatus);
      }
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setRenderedPages([]);
      setReceipts([]);
      setIsSampleDoc(false);
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setAnalyzingProgress(null);
    }
  }

  async function handleFileSelect(file: File) {
    if (!isLikelyPdfFile(file)) {
      setErrorMsg(ui.errorNotPdf);
      return;
    }
    const buf = await file.arrayBuffer();
    await processLoadedBytes(file.name, file.size, new Uint8Array(buf), false);
  }

  async function handleLoadSample() {
    if (busy) return;
    setErrorMsg('');
    setStatusMsg('');
    setLoadingSample(true);
    try {
      const sampleBytes = await generateSampleReceiptsPdfBytes();
      await processLoadedBytes(
        DEFAULT_SAMPLE_FILENAME,
        sampleBytes.byteLength,
        sampleBytes,
        true,
      );
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setLoadingSample(false);
    }
  }

  function handleClear() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setRenderedPages([]);
    setReceipts([]);
    setIsSampleDoc(false);
    setActivePageNum(1);
    setActiveReceiptId(null);
    setRangeInput('');
    setErrorMsg('');
    setStatusMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleWorkflowSwitch(next: SplitWorkflow) {
    setWorkflow(next);
    setStatusMsg('');
    if (renderedPages.length > 0) {
      runDetection(
        renderedPages,
        next,
        whiteThreshold,
        paddingPct,
        minAreaPct,
        skipBlankPages,
        rangeInput,
        isSampleDoc,
      );
    }
  }

  function handleRedetect() {
    if (renderedPages.length === 0) return;
    setStatusMsg('');
    runDetection(
      renderedPages,
      workflow,
      whiteThreshold,
      paddingPct,
      minAreaPct,
      skipBlankPages,
      rangeInput,
      isSampleDoc,
    );
  }

  function handleSkipBlankChange(checked: boolean) {
    setSkipBlankPages(checked);
    setStatusMsg('');
    if (renderedPages.length > 0) {
      runDetection(
        renderedPages,
        workflow,
        whiteThreshold,
        paddingPct,
        minAreaPct,
        checked,
        rangeInput,
        isSampleDoc,
      );
    }
  }

  function handleApplyRanges() {
    if (renderedPages.length === 0) return;
    setStatusMsg('');
    runDetection(
      renderedPages,
      'pageRange',
      whiteThreshold,
      paddingPct,
      minAreaPct,
      skipBlankPages,
      rangeInput,
      isSampleDoc,
    );
  }

  function handleResetRanges() {
    setRangeInput('');
    if (renderedPages.length === 0) return;
    setStatusMsg('');
    runDetection(
      renderedPages,
      'pageRange',
      whiteThreshold,
      paddingPct,
      minAreaPct,
      skipBlankPages,
      '',
      isSampleDoc,
    );
  }

  function updateReceiptField<K extends keyof ReceiptMeta>(
    id: string,
    field: K,
    value: ReceiptMeta[K],
  ) {
    setReceipts((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }

  function setAllIncluded(include: boolean) {
    setReceipts((prev) => prev.map((r) => ({ ...r, include })));
  }

  const filenameMap = useMemo(() => assignUniqueReceiptFilenames(receipts), [receipts]);
  const receiptIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    receipts.forEach((r, idx) => map.set(r.id, idx));
    return map;
  }, [receipts]);

  const expenseSummary = useMemo(() => summarizeExpenses(receipts), [receipts]);
  const csvText = useMemo(() => buildExpenseCsv(receipts, filenameMap), [receipts, filenameMap]);
  const jsonText = useMemo(() => buildExpenseJson(receipts, filenameMap), [receipts, filenameMap]);

  const blankPageCount = useMemo(
    () => renderedPages.filter((p) => isBlankPage(p.inkRatio)).length,
    [renderedPages],
  );

  const activePage = renderedPages.find((p) => p.pageNumber === activePageNum) ?? renderedPages[0] ?? null;
  const activePageReceipts = useMemo(
    () => (activePage ? receipts.filter((r) => r.pages.includes(activePage.pageNumber)) : []),
    [activePage, receipts],
  );

  const baseStem = useMemo(() => sanitizeSlug(fileName.replace(/\.pdf$/i, ''), 'receipts'), [fileName]);
  const includedReceipts = useMemo(() => receipts.filter((r) => r.include), [receipts]);

  async function handleDownloadSingle(receipt: ReceiptMeta) {
    if (!pdfBytes || busy) return;
    setErrorMsg('');
    setStatusMsg('');
    setDownloadingId(receipt.id);
    try {
      const outBytes = await exportReceiptPdfBytes(pdfBytes, receipt);
      const outName = filenameMap.get(receipt.id) ?? 'receipt.pdf';
      triggerDownload(outBytes, outName, 'application/pdf');
      setStatusMsg(formatTemplate(ui.singleSuccess, { filename: outName }));
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDownloadZip() {
    if (!pdfBytes || busy) return;
    if (includedReceipts.length === 0) {
      setErrorMsg(ui.errorNoIncluded);
      return;
    }

    setErrorMsg('');
    setStatusMsg('');
    setExportProgress({ done: 0, total: includedReceipts.length });

    try {
      const entries: ZipEntry[] = [];
      for (let i = 0; i < includedReceipts.length; i += 1) {
        const receipt = includedReceipts[i];
        const outBytes = await exportReceiptPdfBytes(pdfBytes, receipt);
        const outName = filenameMap.get(receipt.id) ?? `receipt-${i + 1}.pdf`;
        entries.push({ name: outName, data: outBytes });
        setExportProgress({ done: i + 1, total: includedReceipts.length });
      }

      if (includeCsvInZip) {
        const encoder = new TextEncoder();
        entries.push({
          name: `${baseStem}-expenses.csv`,
          data: new Uint8Array(encoder.encode(csvText)),
        });
        entries.push({
          name: `${baseStem}-expenses.json`,
          data: new Uint8Array(encoder.encode(jsonText)),
        });
      }

      const zipBytes = buildStoredZip(entries);
      const zipName = sanitizeZipName(fileName || DEFAULT_SAMPLE_FILENAME, includedReceipts.length);
      triggerDownload(zipBytes, zipName, 'application/zip');
      setStatusMsg(
        formatTemplate(ui.zipSuccess, {
          count: formatNumber(lang, includedReceipts.length),
          filename: zipName,
        }),
      );
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setExportProgress(null);
    }
  }

  function handleExportCsv() {
    const csvName = `${baseStem}-expenses.csv`;
    triggerTextDownload(csvText, csvName, 'text/csv');
    setStatusMsg(
      formatTemplate(ui.csvSuccess, {
        filename: csvName,
        count: formatNumber(lang, receipts.length),
      }),
    );
  }

  function handleExportJson() {
    const jsonName = `${baseStem}-expenses.json`;
    triggerTextDownload(jsonText, jsonName, 'application/json');
    setStatusMsg(formatTemplate(ui.jsonSuccess, { filename: jsonName }));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void handleFileSelect(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFileSelect(file);
  }

  const busy =
    loadingSample ||
    analyzingProgress !== null ||
    exportProgress !== null ||
    downloadingId !== null;

  return (
    <div className="split" dir={dir}>
      {/* Left column: Upload & Workflow controls */}
      <div className="stack">
        <section
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, #2563eb)' : undefined,
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              {ui.sourceSectionTitle}
            </h2>
            {pdfBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClear}>
                <IconTrash size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            )}
          </div>

          <label htmlFor="receipt-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="receipt-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden="true" />
              {ui.chooseFile}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadSample()}
            >
              <IconSparkles size={18} aria-hidden="true" />
              {loadingSample ? ui.loadingSample : ui.loadSampleBtn}
            </button>
          </div>

          {analyzingProgress && (
            <p className="meta" role="status" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.analyzingPdf, {
                done: analyzingProgress.done,
                total: analyzingProgress.total,
              })}
            </p>
          )}

          {fileName && renderedPages.length > 0 && (
            <div
              className="stack"
              style={{
                gap: '0.35rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border, rgba(148,163,184,0.3))',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ wordBreak: 'break-word' }}>
                  <span dir="ltr">{fileName}</span>
                </strong>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.fileMetaPages, {
                    count: formatNumber(lang, renderedPages.length),
                  })}
                </span>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-start' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatBytes(lang, fileSize)}
                </span>
                {blankPageCount > 0 && (
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontWeight: 600,
                    }}
                  >
                    <IconInfoCircle size={15} aria-hidden="true" />
                    {formatTemplate(ui.blankSkippedBadge, {
                      count: formatNumber(lang, skipBlankPages ? blankPageCount : 0),
                    })}
                  </span>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Workflow Controls */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconScissors size={20} aria-hidden="true" />
            {ui.workflowTitle}
          </h2>

          <div
            role="group"
            aria-label={ui.workflowTitle}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '0.45rem',
            }}
          >
            <button
              type="button"
              className={workflow === 'autoCrop' ? 'btn primary' : 'btn'}
              aria-pressed={workflow === 'autoCrop'}
              disabled={busy}
              onClick={() => handleWorkflowSwitch('autoCrop')}
              style={{ justifyContent: 'center' }}
            >
              {ui.modeAutoCrop}
            </button>
            <button
              type="button"
              className={workflow === 'pageRange' ? 'btn primary' : 'btn'}
              aria-pressed={workflow === 'pageRange'}
              disabled={busy}
              onClick={() => handleWorkflowSwitch('pageRange')}
              style={{ justifyContent: 'center' }}
            >
              {ui.modePageRange}
            </button>
          </div>

          {workflow === 'autoCrop' ? (
            <div className="stack" style={{ gap: '0.7rem' }}>
              <p className="meta" style={{ margin: 0 }}>
                {ui.autoCropHint}
              </p>

              <Range
                label={ui.whiteThresholdLabel}
                value={whiteThreshold}
                min={180}
                max={252}
                step={2}
                onChange={setWhiteThreshold}
              />

              <Range
                label={ui.paddingLabel}
                value={paddingPct}
                min={0}
                max={6}
                step={0.5}
                unit="%"
                onChange={setPaddingPct}
              />

              <Range
                label={ui.minAreaLabel}
                value={minAreaPct}
                min={1}
                max={12}
                step={0.5}
                unit="%"
                onChange={setMinAreaPct}
              />

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || renderedPages.length === 0}
                  onClick={handleRedetect}
                >
                  <IconRefresh size={17} aria-hidden="true" />
                  {ui.redetectBtn}
                </button>
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <label htmlFor="receipt-range-input">
                {ui.rangeLabel}
                <input
                  id="receipt-range-input"
                  type="text"
                  dir="ltr"
                  value={rangeInput}
                  placeholder={ui.rangePlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setRangeInput(e.target.value)}
                />
              </label>
              <p className="meta" style={{ margin: 0 }}>
                {ui.rangeHint}
              </p>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || renderedPages.length === 0}
                  onClick={handleApplyRanges}
                >
                  <IconAdjustments size={17} aria-hidden="true" />
                  {ui.applyRangesBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy || renderedPages.length === 0}
                  onClick={handleResetRanges}
                >
                  {ui.resetRangesBtn}
                </button>
              </div>
            </div>
          )}

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={skipBlankPages}
              disabled={busy}
              onChange={(e) => handleSkipBlankChange(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.skipBlankLabel}</span>
          </label>
        </section>

        {/* Export actions */}
        {receipts.length > 0 && (
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileDownload size={20} aria-hidden="true" />
              {ui.exportSectionTitle}
            </h2>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeCsvInZip}
                disabled={busy}
                onChange={(e) => setIncludeCsvInZip(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.includeCsvInZip}</span>
            </label>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={busy || includedReceipts.length === 0}
                onClick={() => void handleDownloadZip()}
              >
                <IconDownload size={18} aria-hidden="true" />
                {exportProgress
                  ? formatTemplate(ui.buildingZipProgress, {
                      done: exportProgress.done,
                      total: exportProgress.total,
                    })
                  : ui.downloadZipBtn}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={handleExportCsv}>
                {ui.exportCsvBtn}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={handleExportJson}>
                {ui.exportJsonBtn}
              </button>
              <Copy text={csvText} common={common}>
                {ui.copyCsvLabel}
              </Copy>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </section>
        )}

        {errorMsg && (
          <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
            <p className="row" style={{ margin: 0, justifyContent: 'flex-start', gap: '0.45rem', color: '#dc2626' }}>
              <IconAlertTriangle size={18} aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div className="panel" role="status">
            <p className="row" style={{ margin: 0, justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconCheck size={18} aria-hidden="true" />
              <span>{statusMsg}</span>
            </p>
          </div>
        )}
      </div>

      {/* Right column: Interactive crop preview, summary chart, editable ledger */}
      <div className="stack">
        {renderedPages.length === 0 ? (
          <section className="panel stack" style={{ justifyContent: 'center', minHeight: '260px' }}>
            <h2 style={{ margin: 0 }}>{ui.emptyTitle}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyDescription}
            </p>
          </section>
        ) : (
          <>
            {/* Interactive crop preview */}
            {activePage && (
              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.previewSectionTitle}</h2>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageInkMeta, {
                        pct: formatPercent(lang, activePage.inkRatio),
                      })}
                    </span>
                    {isBlankPage(activePage.inkRatio) ? (
                      <span className="meta" style={{ fontWeight: 700, color: '#d97706' }}>
                        {ui.pageBlankBadge}
                      </span>
                    ) : (
                      <span className="meta" style={{ fontWeight: 600 }}>
                        {formatTemplate(ui.pageRegionCount, {
                          count: formatNumber(lang, activePageReceipts.length),
                        })}
                      </span>
                    )}
                  </div>
                </div>

                {renderedPages.length > 1 && (
                  <div
                    role="tablist"
                    aria-label={ui.pageNavLabel}
                    className="actions"
                    style={{ flexWrap: 'wrap', gap: '0.4rem' }}
                  >
                    {renderedPages.map((pg) => {
                      const blank = isBlankPage(pg.inkRatio);
                      return (
                        <button
                          key={pg.pageNumber}
                          type="button"
                          role="tab"
                          aria-selected={pg.pageNumber === activePage.pageNumber}
                          className={pg.pageNumber === activePage.pageNumber ? 'btn primary' : 'btn'}
                          onClick={() => setActivePageNum(pg.pageNumber)}
                        >
                          {formatTemplate(ui.pageOption, { n: pg.pageNumber })}
                          {blank ? ` · ${ui.pageBlankBadge}` : ''}
                        </button>
                      );
                    })}
                  </div>
                )}

                <CropPreviewCanvas
                  page={activePage}
                  receipts={activePageReceipts}
                  receiptIndexMap={receiptIndexMap}
                  activeReceiptId={activeReceiptId}
                  onSelectReceipt={(id) => setActiveReceiptId(id)}
                  ariaLabel={formatTemplate(ui.previewCanvasAria, {
                    page: activePage.pageNumber,
                    count: activePageReceipts.length,
                  })}
                />
              </section>
            )}

            {/* Summary KPIs & Category SVG chart */}
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.summaryTitle}</h2>
                {isSampleDoc && (
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.sampleHintBadge}
                  </span>
                )}
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statReceipts}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, expenseSummary.includedCount)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statTotal}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                    {formatMoney(lang, expenseSummary.totalAmount, expenseSummary.primaryCurrency)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statBlank}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, skipBlankPages ? blankPageCount : 0)}
                  </strong>
                </div>
              </div>

              {expenseSummary.hasMixedCurrencies && (
                <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <IconInfoCircle size={15} aria-hidden="true" />
                  <span>
                    {ui.statMixedCurrency}:{' '}
                    {expenseSummary.currencyTotals
                      .map((ct) => formatMoney(lang, ct.amount, ct.currency))
                      .join(' · ')}
                  </span>
                </p>
              )}

              <div className="stack" style={{ gap: '0.4rem' }}>
                <strong style={{ fontSize: '0.95rem' }}>{ui.chartTitle}</strong>
                <CategoryTotalsChart
                  lang={lang}
                  totals={expenseSummary.categoryTotals}
                  currency={expenseSummary.primaryCurrency}
                  ui={ui}
                />
              </div>
            </section>

            {/* Editable receipt ledger table */}
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>
                  {formatTemplate(ui.ledgerTitle, {
                    count: formatNumber(lang, receipts.length),
                  })}
                </h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <button type="button" className="btn" disabled={busy} onClick={() => setAllIncluded(true)}>
                    {ui.selectAllBtn}
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={() => setAllIncluded(false)}>
                    {ui.excludeAllBtn}
                  </button>
                </div>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.ledgerHint}
              </p>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colInclude}</th>
                      <th>{ui.colReceipt}</th>
                      <th>{ui.colFilename}</th>
                      <th>{ui.colVendor}</th>
                      <th>{ui.colDate}</th>
                      <th>{ui.colAmount}</th>
                      <th>{ui.colCurrency}</th>
                      <th>{ui.colCategory}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((r, idx) => {
                      const outName = filenameMap.get(r.id) ?? '';
                      const isActive = r.id === activeReceiptId;
                      const badgeColor = REGION_COLORS[idx % REGION_COLORS.length];
                      const pagesStr = formatPageRangeLabel(r.pages);
                      return (
                        <tr
                          key={r.id}
                          onClick={() => {
                            setActiveReceiptId(r.id);
                            setActivePageNum(r.pageNumber);
                          }}
                          style={{
                            outline: isActive ? `2px solid ${badgeColor}` : undefined,
                            outlineOffset: '-2px',
                          }}
                        >
                          <td>
                            <input
                              type="checkbox"
                              checked={r.include}
                              aria-label={`${ui.colInclude} ${outName}`}
                              onChange={(e) => updateReceiptField(r.id, 'include', e.target.checked)}
                              style={{ width: 'auto' }}
                            />
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                width: '0.65rem',
                                height: '0.65rem',
                                borderRadius: '999px',
                                backgroundColor: badgeColor,
                                marginInlineEnd: '0.35rem',
                              }}
                              aria-hidden="true"
                            />
                            <strong>{formatTemplate(ui.receiptTag, { n: idx + 1 })}</strong>
                            <div className="meta" style={{ fontSize: '0.78rem' }}>
                              {formatTemplate(ui.pageLabelShort, { pages: pagesStr })} ·{' '}
                              {r.isFullPage ? ui.badgeFullPage : ui.badgeCropped}
                            </div>
                          </td>
                          <td>
                            <code className="output" dir="ltr" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                              {outName}
                            </code>
                          </td>
                          <td>
                            <input
                              type="text"
                              value={r.vendor}
                              placeholder={ui.vendorPlaceholder}
                              aria-label={`${ui.colVendor} ${idx + 1}`}
                              onChange={(e) => updateReceiptField(r.id, 'vendor', e.target.value)}
                              style={{ minWidth: '140px' }}
                            />
                          </td>
                          <td>
                            <input
                              type="date"
                              dir="ltr"
                              value={r.date}
                              placeholder={ui.datePlaceholder}
                              aria-label={`${ui.colDate} ${idx + 1}`}
                              onChange={(e) => updateReceiptField(r.id, 'date', e.target.value)}
                              style={{ minWidth: '132px' }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              value={r.amount}
                              placeholder={ui.amountPlaceholder}
                              aria-label={`${ui.colAmount} ${idx + 1}`}
                              onChange={(e) => updateReceiptField(r.id, 'amount', e.target.value)}
                              style={{ minWidth: '84px', fontVariantNumeric: 'tabular-nums' }}
                            />
                          </td>
                          <td>
                            <select
                              value={r.currency}
                              aria-label={`${ui.colCurrency} ${idx + 1}`}
                              onChange={(e) => updateReceiptField(r.id, 'currency', e.target.value)}
                              style={{ minWidth: '74px' }}
                            >
                              {COMMON_CURRENCIES.map((cur) => (
                                <option key={cur} value={cur}>
                                  {cur}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              value={r.category}
                              aria-label={`${ui.colCategory} ${idx + 1}`}
                              onChange={(e) =>
                                updateReceiptField(r.id, 'category', e.target.value as ExpenseCategory)
                              }
                              style={{ minWidth: '116px' }}
                            >
                              {EXPENSE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {getCategoryLabel(cat, ui)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn"
                              disabled={busy}
                              aria-label={formatTemplate(ui.downloadOneAria, { filename: outName })}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDownloadSingle(r);
                              }}
                            >
                              <IconDownload size={15} aria-hidden="true" />
                              {downloadingId === r.id ? '…' : ui.downloadOneBtn}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
