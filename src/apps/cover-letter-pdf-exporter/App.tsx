import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEdit,
  IconEraser,
  IconEye,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconPalette,
  IconPrinter,
  IconRefresh,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_COLOR_IDS,
  ACCENT_PALETTES,
  analyzeLetter,
  buildMarkdownLetter,
  buildPlainTextLetter,
  buildSenderContactItems,
  createEmptyForm,
  createSampleForm,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_STEP,
  formatTemplate,
  getActiveBullets,
  getKeywordMatchCorpus,
  IDEAL_WORD_MAX,
  IDEAL_WORD_MIN,
  matchJobKeywords,
  MAX_ADDRESS_LENGTH,
  MAX_BULLET_LENGTH,
  MAX_BULLETS,
  MAX_JD_LENGTH,
  MAX_PARAGRAPH_LENGTH,
  MAX_SHORT_LENGTH,
  PAPER_SIZE_IDS,
  PAPER_SPECS,
  SAMPLE_IDS,
  sanitizeOutputBasename,
  splitReadingTime,
  TEMPLATE_IDS,
  validateCoverLetter,
  type AccentColorId,
  type CoverLetterForm,
  type PaperSizeId,
  type SampleId,
  type TemplateId,
  type ValidationIssue,
  type WordRangeStatus,
} from './coverLetter';
import { generateCoverLetterPdf } from './pdf';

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

function formatPct(fraction: number, lang: AppProps['lang']): string {
  return new Intl.NumberFormat(getLocale(lang).code, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(Math.max(0, fraction));
}

function triggerBlobDownload(content: BlobPart, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getTemplateMeta(
  id: TemplateId,
  ui: Record<string, string>,
): { name: string; desc: string } {
  switch (id) {
    case 'modern_sans':
      return { name: ui.templateModernSans, desc: ui.templateModernSansDesc };
    case 'classic_serif':
      return { name: ui.templateClassicSerif, desc: ui.templateClassicSerifDesc };
    case 'executive_split':
      return { name: ui.templateExecutiveSplit, desc: ui.templateExecutiveSplitDesc };
    case 'startup_brief':
      return { name: ui.templateStartupBrief, desc: ui.templateStartupBriefDesc };
  }
}

function getAccentLabel(id: AccentColorId, ui: Record<string, string>): string {
  switch (id) {
    case 'slate':
      return ui.accentSlate;
    case 'navy':
      return ui.accentNavy;
    case 'forest':
      return ui.accentForest;
    case 'burgundy':
      return ui.accentBurgundy;
    case 'charcoal':
      return ui.accentCharcoal;
  }
}

function getSampleLabel(id: SampleId, ui: Record<string, string>): string {
  switch (id) {
    case 'frontend_engineer':
      return ui.sampleFrontend;
    case 'product_designer':
      return ui.sampleDesigner;
    case 'operations_manager':
      return ui.sampleOperations;
  }
}

function getWordStatusLabel(status: WordRangeStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'too_short':
      return ui.wordStatusShort;
    case 'ideal':
      return ui.wordStatusIdeal;
    case 'slightly_long':
      return ui.wordStatusSlightlyLong;
    case 'too_long':
      return ui.wordStatusLong;
  }
}

function getIssueText(
  issue: ValidationIssue,
  ui: Record<string, string>,
  overflowLines: number,
  cliches: string[],
): string {
  switch (issue.code) {
    case 'sender_name_required':
      return ui.errSenderName;
    case 'sender_email_invalid':
      return ui.errSenderEmail;
    case 'letter_date_invalid':
      return ui.errLetterDate;
    case 'company_name_required':
      return ui.errCompanyName;
    case 'body_required':
      return ui.errBodyRequired;
    case 'font_size_out_of_range':
      return ui.errFontSize;
    case 'recipient_name_recommended':
      return ui.warnRecipientName;
    case 'word_count_short':
      return ui.warnWordShort;
    case 'word_count_long':
      return ui.warnWordLong;
    case 'one_page_overflow':
      return formatTemplate(ui.warnOnePageOverflow, { lines: overflowLines });
    case 'cliche_opener_detected':
      return formatTemplate(ui.warnCliche, { phrases: cliches.slice(0, 2).join(', ') });
  }
}

function SignaturePad({
  label,
  value,
  onChange,
  clearLabel,
  capturedLabel,
  emptyLabel,
}: {
  label: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  clearLabel: string;
  capturedLabel: string;
  emptyLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasInkRef = useRef(false);

  const getCtx = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    return { canvas, ctx };
  };

  useEffect(() => {
    if (!value && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      hasInkRef.current = false;
    }
  }, [value]);

  const toCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pack = getCtx();
    if (!pack) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = toCanvasPoint(e);
    pack.ctx.strokeStyle = '#182230';
    pack.ctx.lineWidth = 2.6;
    pack.ctx.lineCap = 'round';
    pack.ctx.lineJoin = 'round';
    pack.ctx.beginPath();
    pack.ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pack = getCtx();
    if (!pack) return;
    const pt = toCanvasPoint(e);
    pack.ctx.lineTo(pt.x, pt.y);
    pack.ctx.stroke();
    hasInkRef.current = true;
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const pack = getCtx();
    if (!pack || !hasInkRef.current) return;
    onChange(pack.canvas.toDataURL('image/png'));
  };

  const handleClear = () => {
    const pack = getCtx();
    if (pack) {
      pack.ctx.clearRect(0, 0, pack.canvas.width, pack.canvas.height);
    }
    hasInkRef.current = false;
    onChange(null);
  };

  return (
    <div className="stack" style={{ gap: '0.45rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{label}</span>
        <button type="button" className="btn" onClick={handleClear} disabled={!value}>
          <IconEraser size={16} aria-hidden />
          {clearLabel}
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={520}
        height={130}
        aria-label={label}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          width: '100%',
          height: '110px',
          display: 'block',
          touchAction: 'none',
          background: '#ffffff',
          border: '1.5px dashed rgba(100,116,139,0.55)',
          borderRadius: '8px',
          cursor: 'crosshair',
        }}
      />
      <span className="meta" style={{ fontSize: '0.8rem' }}>
        {value ? capturedLabel : emptyLabel}
      </span>
    </div>
  );
}

const SCOPED_CSS = `
.cl-wrap { display: grid; gap: 1rem; min-width: 0; }
.cl-samples { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.cl-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); gap: 0.65rem; }
.cl-meter { height: 7px; border-radius: 999px; background: rgba(148,163,184,0.28); overflow: hidden; margin-top: 0.35rem; }
.cl-meter > span { display: block; height: 100%; border-radius: 999px; transition: width 160ms ease; }
.cl-templates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.55rem; }
@media (max-width: 520px) { .cl-templates { grid-template-columns: 1fr; } }
.cl-tpl-btn { text-align: start; padding: 0.65rem 0.75rem; border-radius: 10px; border: 1px solid rgba(148,163,184,0.42); background: transparent; color: inherit; cursor: pointer; display: grid; gap: 0.15rem; transition: border-color 140ms ease, background 140ms ease; }
.cl-tpl-btn:hover { border-color: rgba(100,116,139,0.85); }
.cl-tpl-btn[aria-pressed="true"] { border-width: 2px; border-color: currentColor; background: rgba(59,130,246,0.08); }
.cl-swatches { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.cl-swatch { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.65rem; border-radius: 999px; border: 1px solid rgba(148,163,184,0.48); background: transparent; color: inherit; cursor: pointer; font-size: 0.84rem; }
.cl-swatch[aria-pressed="true"] { border-width: 2px; font-weight: 600; }
.cl-swatch-dot { width: 12px; height: 12px; border-radius: 999px; display: inline-block; flex: none; }
.cl-field { display: grid; gap: 0.25rem; font-size: 0.88rem; min-width: 0; }
.cl-field input, .cl-field select, .cl-field textarea { width: 100%; box-sizing: border-box; min-width: 0; }
.cl-bullet-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem; align-items: start; }
.cl-chips { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.cl-chip { font-size: 0.78rem; padding: 0.2rem 0.55rem; border-radius: 999px; border: 1px solid transparent; line-height: 1.3; }
.cl-chip-hit { background: rgba(16,185,129,0.14); color: #065f46; border-color: rgba(16,185,129,0.35); }
.cl-chip-miss { background: rgba(245,158,11,0.14); color: #92400e; border-color: rgba(245,158,11,0.35); }
.cl-preview-frame { background: #e8edf2; border-radius: 12px; padding: clamp(0.5rem, 2vw, 1rem); overflow: hidden; }
.cl-paper { background: #ffffff; color: #1f2937; width: 100%; box-sizing: border-box; box-shadow: 0 12px 32px rgba(15,23,42,0.14), 0 1px 4px rgba(15,23,42,0.08); border-radius: 3px; overflow: hidden; overflow-wrap: anywhere; position: relative; }
.cl-alert { border-radius: 10px; padding: 0.7rem 0.85rem; font-size: 0.86rem; display: grid; gap: 0.3rem; }
.cl-alert-err { background: rgba(220,38,38,0.1); border: 1px solid rgba(220,38,38,0.35); color: #991b1b; }
.cl-alert-warn { background: rgba(217,119,6,0.1); border: 1px solid rgba(217,119,6,0.35); color: #92400e; }
.cl-alert-ok { background: rgba(16,185,129,0.11); border: 1px solid rgba(16,185,129,0.35); color: #065f46; }
@media (prefers-color-scheme: dark) {
  .cl-chip-hit { color: #6ee7b7; }
  .cl-chip-miss { color: #fcd34d; }
  .cl-alert-err { color: #fca5a5; }
  .cl-alert-warn { color: #fcd34d; }
  .cl-alert-ok { color: #6ee7b7; }
}
@media print {
  body * { visibility: hidden !important; }
  .cl-print-area, .cl-print-area * { visibility: visible !important; }
  .cl-print-area { position: fixed !important; inset: 0 !important; padding: 0 !important; background: #fff !important; box-shadow: none !important; border-radius: 0 !important; width: 100% !important; min-height: auto !important; }
}
`;

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<CoverLetterForm>(() => createSampleForm('frontend_engineer'));
  const [activeSample, setActiveSample] = useState<SampleId | null>('frontend_engineer');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const hasDrawnSig = form.signatureMode === 'drawn' && Boolean(signatureDataUrl);

  const analysis = useMemo(() => analyzeLetter(form, hasDrawnSig), [form, hasDrawnSig]);
  const issues = useMemo(() => validateCoverLetter(form, analysis), [form, analysis]);
  const errors = useMemo(() => issues.filter((i) => i.severity === 'error'), [issues]);
  const warnings = useMemo(() => issues.filter((i) => i.severity === 'warning'), [issues]);

  const keywordResult = useMemo(() => {
    if (!form.jobDescription.trim()) return null;
    return matchJobKeywords(getKeywordMatchCorpus(form), form.jobDescription);
  }, [form]);

  const plainText = useMemo(() => buildPlainTextLetter(form), [form]);
  const markdownText = useMemo(() => buildMarkdownLetter(form), [form]);
  const outputBase = useMemo(() => sanitizeOutputBasename(form), [form]);

  const update = <K extends keyof CoverLetterForm>(key: K, value: CoverLetterForm[K]) => {
    setPdfFeedback(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const loadSample = (sampleId: SampleId) => {
    setPdfFeedback(null);
    setActiveSample(sampleId);
    setForm(createSampleForm(sampleId));
  };

  const clearAll = () => {
    setPdfFeedback(null);
    setActiveSample(null);
    setSignatureDataUrl(null);
    setForm((prev) => ({
      ...createEmptyForm(),
      templateId: prev.templateId,
      paperSize: prev.paperSize,
      accentId: prev.accentId,
      fontSizePt: prev.fontSizePt,
    }));
  };

  const updateBullet = (index: number, value: string) => {
    setPdfFeedback(null);
    setForm((prev) => {
      const next = [...prev.bullets];
      next[index] = value;
      return { ...prev, bullets: next };
    });
  };

  const addBullet = () => {
    if (form.bullets.length >= MAX_BULLETS) return;
    setForm((prev) => ({ ...prev, bullets: [...prev.bullets, ''] }));
  };

  const removeBullet = (index: number) => {
    setForm((prev) => {
      const next = prev.bullets.filter((_, idx) => idx !== index);
      return { ...prev, bullets: next.length > 0 ? next : [''] };
    });
  };

  const handleDownloadPdf = async () => {
    if (errors.length > 0) {
      setPdfFeedback({ kind: 'err', text: ui.fixErrorsNotice });
      return;
    }
    setIsGenerating(true);
    setPdfFeedback(null);
    try {
      const { bytes, pageCount } = await generateCoverLetterPdf(
        form,
        {
          pageIndicator: ui.pdfPageIndicator,
          creatorApp: ui.creatorApp,
          subjectPrefix: ui.subjectPrefix,
        },
        signatureDataUrl,
      );
      const filename = `${outputBase}.pdf`;
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(buffer, 'application/pdf', filename);
      setPdfFeedback({
        kind: 'ok',
        text: formatTemplate(ui.pdfSuccess, {
          filename,
          pages: pageCount,
          size: formatFileSize(bytes.byteLength, lang, {
            b: ui.unitBytes,
            kb: ui.unitKb,
            mb: ui.unitMb,
          }),
        }),
      });
    } catch {
      setPdfFeedback({ kind: 'err', text: ui.pdfError });
    } finally {
      setIsGenerating(false);
    }
  };

  const readingParts = splitReadingTime(analysis.readingTimeSeconds);
  const readingLabel =
    readingParts.minutes === 0
      ? formatTemplate(ui.readingSecondsOnly, { sec: readingParts.seconds })
      : readingParts.seconds === 0
        ? formatTemplate(ui.readingMinutesOnly, { min: readingParts.minutes })
        : formatTemplate(ui.readingMinSec, {
            min: readingParts.minutes,
            sec: readingParts.seconds,
          });

  const accent = ACCENT_PALETTES[form.accentId];
  const paper = PAPER_SPECS[form.paperSize];
  const contactItems = buildSenderContactItems(form);
  const activeBullets = getActiveBullets(form);
  const fillPctText = formatPct(analysis.estimatedFillFraction, lang);
  const fillMeterColor = !analysis.fitsOnePage
    ? '#dc2626'
    : analysis.estimatedFillFraction >= 0.92
      ? '#d97706'
      : analysis.estimatedFillFraction >= 0.6
        ? '#059669'
        : '#64748b';
  const fillMeterWidth = `${Math.min(100, Math.round(analysis.estimatedFillFraction * 100))}%`;

  const wordStatusColor =
    analysis.wordRangeStatus === 'ideal'
      ? '#059669'
      : analysis.wordRangeStatus === 'too_long'
        ? '#dc2626'
        : '#d97706';

  const isSerif = form.templateId === 'classic_serif';
  const fontScalePx = `${(form.fontSizePt * 1.12).toFixed(2)}px`;
  const paperFontFamily = isSerif
    ? 'Georgia, "Times New Roman", Times, serif'
    : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  const paperPaddingStyle: CSSProperties =
    form.templateId === 'executive_split'
      ? { padding: 0 }
      : { padding: 'clamp(1.25rem, 3.6vw, 2.3rem)' };

  const bodyContainerPad: CSSProperties =
    form.templateId === 'executive_split'
      ? { padding: '1.15rem clamp(1.25rem, 3.6vw, 2.3rem) clamp(1.25rem, 3.6vw, 2.3rem)' }
      : {};

  return (
    <div className="cl-wrap">
      <style>{SCOPED_CSS}</style>

      {/* Sample Switcher */}
      <div className="panel">
        <div className="cl-samples" role="group" aria-label={ui.samplesHeading}>
          <span className="meta" style={{ fontWeight: 600, marginInlineEnd: '0.25rem' }}>
            {ui.samplesHeading}:
          </span>
          {SAMPLE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={activeSample === id ? 'btn primary' : 'btn'}
              onClick={() => loadSample(id)}
              aria-pressed={activeSample === id}
            >
              {getSampleLabel(id, ui)}
            </button>
          ))}
          <button type="button" className="btn" onClick={clearAll}>
            <IconRefresh size={16} aria-hidden />
            {ui.clearLetter}
          </button>
        </div>
      </div>

      {/* Live One-Page Fit & Readability Meter */}
      <div className="cl-stats">
        <div className="stat">
          <span>{ui.statWords}</span>
          <strong style={{ color: wordStatusColor }}>{analysis.wordCount}</strong>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {getWordStatusLabel(analysis.wordRangeStatus, ui)} ·{' '}
            {formatTemplate(ui.statWordsSweetSpot, {
              min: IDEAL_WORD_MIN,
              max: IDEAL_WORD_MAX,
            })}
          </span>
        </div>

        <div className="stat">
          <span>{ui.statReadingTime}</span>
          <strong>{readingLabel}</strong>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {formatTemplate(ui.avgSentenceMeta, { avg: analysis.avgWordsPerSentence })}
          </span>
        </div>

        <div className="stat">
          <span>{ui.statParagraphs}</span>
          <strong>{analysis.paragraphCount}</strong>
          <span className="meta" style={{ fontSize: '0.76rem' }}>
            {form.paperSize === 'letter' ? 'US Letter' : 'A4'}
          </span>
        </div>

        <div className="stat">
          <span>{ui.statPageFit}</span>
          <strong
            style={{
              fontSize: '0.96rem',
              color: analysis.fitsOnePage ? '#059669' : '#dc2626',
            }}
          >
            {analysis.fitsOnePage
              ? formatTemplate(ui.fitOnePageOk, { pct: fillPctText })
              : formatTemplate(ui.fitOverflowBadge, {
                  pages: analysis.estimatedPages,
                  lines: analysis.overflowLines,
                })}
          </strong>
          <div
            className="cl-meter"
            role="progressbar"
            aria-label={ui.fitMeterAria}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(analysis.estimatedFillFraction * 100))}
          >
            <span style={{ width: fillMeterWidth, background: fillMeterColor }} />
          </div>
        </div>
      </div>

      {/* Main Studio Split */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left: Structured Editor */}
        <div className="stack">
          {/* 1. Template & Layout */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconPalette size={18} aria-hidden />
              <strong>{ui.sectionDesign}</strong>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                {ui.templateLabel}
              </span>
              <div className="cl-templates">
                {TEMPLATE_IDS.map((id) => {
                  const tpl = getTemplateMeta(id, ui);
                  const selected = form.templateId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="cl-tpl-btn"
                      aria-pressed={selected}
                      onClick={() => update('templateId', id)}
                      style={selected ? { borderColor: accent.hex } : undefined}
                    >
                      <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{tpl.name}</span>
                      <span className="meta" style={{ fontSize: '0.76rem' }}>
                        {tpl.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.paperSizeLabel}</span>
                <select
                  value={form.paperSize}
                  onChange={(e) => update('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_SIZE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {id === 'letter' ? ui.paperLetter : ui.paperA4}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <Range
                  label={ui.fontSizeLabel}
                  value={form.fontSizePt}
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  step={FONT_SIZE_STEP}
                  unit={ui.fontUnitPt}
                  onChange={(v) => update('fontSizePt', v)}
                />
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                {ui.accentColorLabel}
              </span>
              <div className="cl-swatches">
                {ACCENT_COLOR_IDS.map((id) => {
                  const sw = ACCENT_PALETTES[id];
                  const selected = form.accentId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="cl-swatch"
                      aria-pressed={selected}
                      onClick={() => update('accentId', id)}
                      style={selected ? { borderColor: sw.hex } : undefined}
                    >
                      <span className="cl-swatch-dot" style={{ background: sw.hex }} aria-hidden />
                      {getAccentLabel(id, ui)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={form.showSubjectLine}
                  onChange={(e) => update('showSubjectLine', e.target.checked)}
                />
                {ui.toggleSubjectLine}
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={form.showBullets}
                  onChange={(e) => update('showBullets', e.target.checked)}
                />
                {ui.toggleBullets}
              </label>
            </div>
          </section>

          {/* 2. Sender Details */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconEdit size={18} aria-hidden />
              <strong>{ui.sectionSender}</strong>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.senderNameLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderName}
                  placeholder={ui.senderNamePlaceholder}
                  onChange={(e) => update('senderName', e.target.value)}
                />
              </label>
              <label className="cl-field">
                <span>{ui.senderHeadlineLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderHeadline}
                  placeholder={ui.senderHeadlinePlaceholder}
                  onChange={(e) => update('senderHeadline', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.senderEmailLabel}</span>
                <input
                  type="email"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderEmail}
                  placeholder={ui.senderEmailPlaceholder}
                  onChange={(e) => update('senderEmail', e.target.value)}
                />
              </label>
              <label className="cl-field">
                <span>{ui.senderPhoneLabel}</span>
                <input
                  type="tel"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderPhone}
                  placeholder={ui.senderPhonePlaceholder}
                  onChange={(e) => update('senderPhone', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.senderLocationLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderLocation}
                  placeholder={ui.senderLocationPlaceholder}
                  onChange={(e) => update('senderLocation', e.target.value)}
                />
              </label>
              <label className="cl-field">
                <span>{ui.senderLinkLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.senderLink}
                  placeholder={ui.senderLinkPlaceholder}
                  onChange={(e) => update('senderLink', e.target.value)}
                />
              </label>
            </div>
          </section>

          {/* 3. Date & Recipient */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconAdjustments size={18} aria-hidden />
              <strong>{ui.sectionRecipient}</strong>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.letterDateLabel}</span>
                <input
                  type="date"
                  value={form.letterDate}
                  onChange={(e) => update('letterDate', e.target.value)}
                />
              </label>
              <label className="cl-field">
                <span>{ui.companyNameLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.companyName}
                  placeholder={ui.companyNamePlaceholder}
                  onChange={(e) => update('companyName', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label className="cl-field">
                <span>{ui.recipientNameLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.recipientName}
                  placeholder={ui.recipientNamePlaceholder}
                  onChange={(e) => update('recipientName', e.target.value)}
                />
              </label>
              <label className="cl-field">
                <span>{ui.recipientTitleLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.recipientTitle}
                  placeholder={ui.recipientTitlePlaceholder}
                  onChange={(e) => update('recipientTitle', e.target.value)}
                />
              </label>
            </div>

            <label className="cl-field">
              <span>{ui.companyAddressLabel}</span>
              <input
                type="text"
                maxLength={MAX_ADDRESS_LENGTH}
                value={form.companyAddress}
                placeholder={ui.companyAddressPlaceholder}
                onChange={(e) => update('companyAddress', e.target.value)}
              />
            </label>

            {form.showSubjectLine && (
              <label className="cl-field">
                <span>{ui.subjectLineLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_SHORT_LENGTH}
                  value={form.subjectLine}
                  placeholder={ui.subjectLinePlaceholder}
                  onChange={(e) => update('subjectLine', e.target.value)}
                />
              </label>
            )}
          </section>

          {/* 4. Letter Body */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconFileText size={18} aria-hidden />
              <strong>{ui.sectionBody}</strong>
            </div>

            <label className="cl-field">
              <span>{ui.salutationLabel}</span>
              <input
                type="text"
                maxLength={MAX_SHORT_LENGTH}
                value={form.salutation}
                placeholder={ui.salutationPlaceholder}
                onChange={(e) => update('salutation', e.target.value)}
              />
            </label>

            <label className="cl-field">
              <span>{ui.openingLabel}</span>
              <textarea
                rows={4}
                maxLength={MAX_PARAGRAPH_LENGTH}
                value={form.openingParagraph}
                placeholder={ui.openingPlaceholder}
                onChange={(e) => update('openingParagraph', e.target.value)}
              />
            </label>

            <label className="cl-field">
              <span>{ui.middleLabel}</span>
              <textarea
                rows={3}
                maxLength={MAX_PARAGRAPH_LENGTH}
                value={form.middleParagraph}
                placeholder={ui.middlePlaceholder}
                onChange={(e) => update('middleParagraph', e.target.value)}
              />
            </label>

            {form.showBullets && (
              <div className="stack" style={{ gap: '0.45rem' }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.bulletsLabel}</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={addBullet}
                    disabled={form.bullets.length >= MAX_BULLETS}
                  >
                    {ui.addBullet}
                  </button>
                </div>
                {form.bullets.map((bullet, idx) => (
                  <div className="cl-bullet-row" key={idx}>
                    <textarea
                      rows={2}
                      maxLength={MAX_BULLET_LENGTH}
                      value={bullet}
                      aria-label={`${ui.bulletsLabel} ${idx + 1}`}
                      placeholder={ui.bulletPlaceholder}
                      onChange={(e) => updateBullet(idx, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeBullet}
                      onClick={() => removeBullet(idx)}
                      disabled={form.bullets.length <= 1 && !bullet}
                      style={{ paddingInline: '0.6rem' }}
                    >
                      <IconX size={16} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="cl-field">
              <span>{ui.closingLabel}</span>
              <textarea
                rows={4}
                maxLength={MAX_PARAGRAPH_LENGTH}
                value={form.closingParagraph}
                placeholder={ui.closingPlaceholder}
                onChange={(e) => update('closingParagraph', e.target.value)}
              />
            </label>

            <label className="cl-field">
              <span>{ui.signOffLabel}</span>
              <input
                type="text"
                maxLength={MAX_SHORT_LENGTH}
                value={form.signOff}
                placeholder={ui.signOffPlaceholder}
                onChange={(e) => update('signOff', e.target.value)}
              />
            </label>
          </section>

          {/* 5. Signature */}
          <section className="panel stack" style={{ gap: '0.7rem' }}>
            <strong>{ui.sectionSignature}</strong>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }} role="group" aria-label={ui.sigModeLabel}>
              <button
                type="button"
                className={form.signatureMode === 'typed' ? 'btn primary' : 'btn'}
                aria-pressed={form.signatureMode === 'typed'}
                onClick={() => update('signatureMode', 'typed')}
              >
                {ui.sigModeTyped}
              </button>
              <button
                type="button"
                className={form.signatureMode === 'drawn' ? 'btn primary' : 'btn'}
                aria-pressed={form.signatureMode === 'drawn'}
                onClick={() => update('signatureMode', 'drawn')}
              >
                {ui.sigModeDrawn}
              </button>
            </div>
            {form.signatureMode === 'drawn' && (
              <>
                <SignaturePad
                  label={ui.sigPadLabel}
                  value={signatureDataUrl}
                  onChange={setSignatureDataUrl}
                  clearLabel={ui.sigClear}
                  capturedLabel={ui.sigCaptured}
                  emptyLabel={ui.sigEmpty}
                />
                <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
                  {ui.sigPrivacyNote}
                </p>
              </>
            )}
          </section>

          {/* 6. Job Description Keyword Checker */}
          <section className="panel stack" style={{ gap: '0.7rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              <strong>{ui.sectionKeywords}</strong>
              {form.jobDescription.trim() && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => update('jobDescription', '')}
                >
                  <IconEraser size={16} aria-hidden />
                  {ui.jdClear}
                </button>
              )}
            </div>
            <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
              {ui.keywordsHint}
            </p>
            <label className="cl-field">
              <span>{ui.jdLabel}</span>
              <textarea
                rows={4}
                maxLength={MAX_JD_LENGTH}
                value={form.jobDescription}
                placeholder={ui.jdPlaceholder}
                onChange={(e) => update('jobDescription', e.target.value)}
              />
            </label>

            {!keywordResult ? (
              <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
                {ui.jdEmptyPrompt}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{ui.jdMatchScore}</span>
                  <strong>
                    {formatTemplate(ui.jdMatchSummary, {
                      matched: keywordResult.matched.length,
                      total: keywordResult.totalKeywords,
                      pct: formatPct(keywordResult.matchFraction, lang),
                    })}
                  </strong>
                </div>
                <div className="cl-meter">
                  <span
                    style={{
                      width: `${Math.round(keywordResult.matchFraction * 100)}%`,
                      background:
                        keywordResult.matchFraction >= 0.7
                          ? '#059669'
                          : keywordResult.matchFraction >= 0.4
                            ? '#d97706'
                            : '#dc2626',
                    }}
                  />
                </div>

                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    {ui.jdMatchedHeading} ({keywordResult.matched.length})
                  </span>
                  {keywordResult.matched.length === 0 ? (
                    <span className="meta" style={{ fontSize: '0.82rem' }}>{ui.jdNoneMatched}</span>
                  ) : (
                    <div className="cl-chips">
                      {keywordResult.matched.map((item) => (
                        <span key={item.term} className="cl-chip cl-chip-hit">
                          {item.term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    {ui.jdMissingHeading} ({keywordResult.missing.length})
                  </span>
                  {keywordResult.missing.length === 0 ? (
                    <span className="meta" style={{ fontSize: '0.82rem' }}>{ui.jdNoneMissing}</span>
                  ) : (
                    <div className="cl-chips">
                      {keywordResult.missing.map((item) => (
                        <span key={item.term} className="cl-chip cl-chip-miss">
                          {item.term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Actions + Live Paper Preview */}
        <div className="stack">
          <div className="panel stack" style={{ gap: '0.7rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconEye size={18} aria-hidden />
              <strong>{ui.previewHeading}</strong>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={isGenerating}
                onClick={handleDownloadPdf}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {isGenerating ? ui.generatingPdf : ui.downloadPdf}
              </button>

              <Copy text={plainText} common={common}>
                {ui.copyPlainText}
              </Copy>

              <button
                type="button"
                className="btn"
                disabled={!plainText}
                onClick={() =>
                  triggerBlobDownload(plainText, 'text/plain;charset=utf-8', `${outputBase}.txt`)
                }
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadTxt}
              </button>

              <button
                type="button"
                className="btn"
                disabled={!markdownText}
                onClick={() =>
                  triggerBlobDownload(markdownText, 'text/markdown;charset=utf-8', `${outputBase}.md`)
                }
              >
                <IconFileText size={16} aria-hidden />
                {ui.downloadMd}
              </button>

              <button type="button" className="btn" onClick={() => window.print()}>
                <IconPrinter size={16} aria-hidden />
                {ui.printPreview}
              </button>
            </div>

            {pdfFeedback && (
              <div
                className={pdfFeedback.kind === 'ok' ? 'cl-alert cl-alert-ok' : 'cl-alert cl-alert-err'}
                role={pdfFeedback.kind === 'err' ? 'alert' : 'status'}
                aria-live="polite"
              >
                <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                  {pdfFeedback.kind === 'ok' ? (
                    <IconCheck size={16} aria-hidden />
                  ) : (
                    <IconAlertTriangle size={16} aria-hidden />
                  )}
                  <span>{pdfFeedback.text}</span>
                </div>
              </div>
            )}

            {errors.length > 0 && (
              <div className="cl-alert cl-alert-err" role="alert">
                <strong>{ui.validationErrorsHeading}</strong>
                <ul style={{ margin: 0, paddingInlineStart: '1.15rem' }}>
                  {errors.map((issue) => (
                    <li key={issue.code}>
                      {getIssueText(issue, ui, analysis.overflowLines, analysis.clicheMatches)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="cl-alert cl-alert-warn" role="status">
                <strong>{ui.validationWarningsHeading}</strong>
                <ul style={{ margin: 0, paddingInlineStart: '1.15rem' }}>
                  {warnings.map((issue) => (
                    <li key={issue.code}>
                      {getIssueText(issue, ui, analysis.overflowLines, analysis.clicheMatches)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="meta" style={{ margin: 0, fontSize: '0.78rem', display: 'flex', gap: '0.35rem', alignItems: 'start' }}>
              <IconInfoCircle size={15} aria-hidden style={{ flex: 'none', marginTop: '2px' }} />
              <span>{ui.winAnsiNotice}</span>
            </p>
          </div>

          {/* Paper Preview */}
          <div className="cl-preview-frame">
            <article
              className="cl-paper cl-print-area"
              style={{
                aspectRatio: paper.aspectCss,
                fontFamily: paperFontFamily,
                fontSize: fontScalePx,
                lineHeight: form.templateId === 'startup_brief' ? 1.42 : 1.48,
                ...paperPaddingStyle,
              }}
            >
              {/* Header per template */}
              {form.templateId === 'modern_sans' && (
                <header
                  style={{
                    borderBottom: `2.5px solid ${accent.hex}`,
                    paddingBottom: '0.8rem',
                    marginBottom: '1.15rem',
                  }}
                >
                  <div style={{ fontSize: '1.75em', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                    {form.senderName.trim() || ui.previewPlaceholderName}
                  </div>
                  {form.senderHeadline.trim() && (
                    <div style={{ fontSize: '0.96em', color: accent.hex, fontWeight: 500, marginTop: '0.2rem' }}>
                      {form.senderHeadline}
                    </div>
                  )}
                  {contactItems.length > 0 && (
                    <div style={{ fontSize: '0.76em', color: '#475569', marginTop: '0.35rem' }}>
                      {contactItems.join('   |   ')}
                    </div>
                  )}
                </header>
              )}

              {form.templateId === 'classic_serif' && (
                <header
                  style={{
                    textAlign: 'center',
                    borderBottom: `3px double ${accent.hex}`,
                    paddingBottom: '0.8rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div style={{ fontSize: '1.58em', fontWeight: 700, color: '#0f172a', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    {form.senderName.trim() || ui.previewPlaceholderName}
                  </div>
                  {form.senderHeadline.trim() && (
                    <div style={{ fontSize: '0.95em', fontStyle: 'italic', color: accent.hex, marginTop: '0.18rem' }}>
                      {form.senderHeadline}
                    </div>
                  )}
                  {contactItems.length > 0 && (
                    <div style={{ fontSize: '0.75em', color: '#475569', marginTop: '0.32rem' }}>
                      {contactItems.join('   |   ')}
                    </div>
                  )}
                </header>
              )}

              {form.templateId === 'executive_split' && (
                <header>
                  <div
                    style={{
                      background: accent.hex,
                      color: '#ffffff',
                      padding: '1.25rem clamp(1.25rem, 3.6vw, 2.3rem)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '1.68em', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                        {form.senderName.trim() || ui.previewPlaceholderName}
                      </div>
                      {form.senderHeadline.trim() && (
                        <div style={{ fontSize: '0.92em', opacity: 0.9, marginTop: '0.2rem' }}>
                          {form.senderHeadline}
                        </div>
                      )}
                    </div>
                    {contactItems.length > 0 && (
                      <div style={{ fontSize: '0.74em', opacity: 0.92, textAlign: 'end', display: 'grid', gap: '0.14rem' }}>
                        {contactItems.map((item, idx) => (
                          <span key={idx}>{item}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ height: '6px', background: accent.tintHex }} />
                </header>
              )}

              {form.templateId === 'startup_brief' && (
                <header
                  style={{
                    borderBottom: '1px solid #cbd5e1',
                    paddingBottom: '0.7rem',
                    marginBottom: '1rem',
                  }}
                >
                  <div style={{ borderInlineStart: `4px solid ${accent.hex}`, paddingInlineStart: '0.75rem' }}>
                    <div style={{ fontSize: '1.6em', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1.12 }}>
                      {form.senderName.trim() || ui.previewPlaceholderName}
                    </div>
                    {form.senderHeadline.trim() && (
                      <div style={{ fontSize: '0.78em', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: accent.hex, marginTop: '0.22rem' }}>
                        {form.senderHeadline}
                      </div>
                    )}
                  </div>
                  {contactItems.length > 0 && (
                    <div style={{ fontSize: '0.75em', color: '#475569', marginTop: '0.45rem' }}>
                      {contactItems.join('   ·   ')}
                    </div>
                  )}
                </header>
              )}

              {/* Body Area */}
              <div style={{ ...bodyContainerPad, color: '#1f2937' }}>
                {form.letterDate.trim() && (
                  <div style={{ fontSize: '0.84em', color: '#64748b', marginBottom: '0.6rem' }}>
                    {form.letterDate}
                  </div>
                )}

                <div style={{ fontSize: '0.86em', lineHeight: 1.38, marginBottom: '0.95rem' }}>
                  {form.recipientName.trim() && (
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{form.recipientName}</div>
                  )}
                  {form.recipientTitle.trim() && <div>{form.recipientTitle}</div>}
                  {form.companyName.trim() && (
                    <div style={{ fontWeight: form.recipientName.trim() ? 400 : 700, color: '#0f172a' }}>
                      {form.companyName}
                    </div>
                  )}
                  {form.companyAddress.trim() && (
                    <div style={{ color: '#64748b' }}>{form.companyAddress}</div>
                  )}
                </div>

                {form.showSubjectLine && form.subjectLine.trim() && (
                  <div
                    style={
                      form.templateId === 'startup_brief'
                        ? {
                            background: accent.tintHex,
                            borderInlineStart: `3px solid ${accent.hex}`,
                            padding: '0.42rem 0.65rem',
                            fontWeight: 700,
                            fontSize: '0.9em',
                            color: '#0f172a',
                            marginBottom: '0.9rem',
                          }
                        : {
                            fontWeight: 700,
                            fontSize: '0.9em',
                            color: accent.hex,
                            marginBottom: '0.85rem',
                          }
                    }
                  >
                    {ui.subjectPrefix} {form.subjectLine}
                  </div>
                )}

                {form.salutation.trim() && (
                  <p style={{ fontWeight: 700, color: '#0f172a', margin: '0 0 0.7rem' }}>
                    {form.salutation}
                  </p>
                )}

                {analysis.wordCount === 0 ? (
                  <p style={{ color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>
                    {ui.previewPlaceholderBody}
                  </p>
                ) : (
                  <>
                    {form.openingParagraph.trim() && (
                      <p style={{ margin: '0 0 0.75rem' }}>{form.openingParagraph}</p>
                    )}

                    {form.middleParagraph.trim() && (
                      <p style={{ margin: '0 0 0.65rem' }}>{form.middleParagraph}</p>
                    )}

                    {activeBullets.length > 0 && (
                      <ul
                        style={{
                          margin: '0 0 0.8rem',
                          paddingInlineStart: '1.15rem',
                          display: 'grid',
                          gap: '0.35rem',
                          listStyleType: form.templateId === 'startup_brief' ? 'square' : 'disc',
                        }}
                      >
                        {activeBullets.map((b, idx) => (
                          <li key={idx} style={{ color: '#1f2937' }}>
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}

                    {form.closingParagraph.trim() && (
                      <p style={{ margin: '0 0 0.9rem' }}>{form.closingParagraph}</p>
                    )}
                  </>
                )}

                <div style={{ marginTop: '0.9rem' }}>
                  {form.signOff.trim() && <div>{form.signOff}</div>}
                  {hasDrawnSig && signatureDataUrl ? (
                    <img
                      src={signatureDataUrl}
                      alt={ui.sigPadLabel}
                      style={{
                        maxHeight: '42px',
                        maxWidth: '170px',
                        display: 'block',
                        margin: '0.35rem 0',
                        objectFit: 'contain',
                      }}
                    />
                  ) : (
                    <div style={{ height: '1.15rem' }} />
                  )}
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                    {form.senderName.trim() || ui.previewPlaceholderName}
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
