import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconClock,
  IconCode,
  IconCopy,
  IconDownload,
  IconHash,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconSparkles,
  IconTerminal2,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_BULK_COUNT,
  DEFAULT_FORMAT_OPTIONS,
  formatIdentifiers,
  formatUtcDateTimeInput,
  generateBatch,
  generateUuidV4,
  getExportFileMeta,
  inspectIdentifier,
  MAX_AFFIX_LENGTH,
  MAX_BULK_COUNT,
  MAX_SEPARATOR_LENGTH,
  MAX_UUID,
  MIN_BULK_COUNT,
  NIL_UUID,
  parseUtcDateTimeInput,
  validateGenerateParams,
  type FormatOptions,
  type GenerationResult,
  type IdKind,
  type InspectionSuccess,
  type LetterCase,
  type OutputFormat,
  type TimestampMode,
  type WrapperMode,
} from './identifiers';

type WorkbenchTab = 'generator' | 'inspector';
type PreviewMode = 'formatted' | 'table';

const SAMPLE_RFC_V7 = '017f22e2-79b0-7cc3-98c4-dc0c0c07398f';
const SAMPLE_RFC_V1 = 'C232AB00-9414-11EC-B3C8-9F6BDECED846';
const SAMPLE_RFC_V6 = '1EC9414C-232A-6B00-B3C8-9F6BDECED846';
const SAMPLE_ULID = '01FWHE4YDGFK1SHH6W1G60EECF';

const TABLE_PREVIEW_LIMIT = 200;
const RAW_PREVIEW_CHAR_LIMIT = 60_000;
const COUNT_PRESETS = [1, 10, 50, 100, 1000, 5000] as const;

function formatRelativeOffset(lang: AppProps['lang'], offsetMs: number): string {
  const absMs = Math.abs(offsetMs);
  const sign = offsetMs < 0 ? -1 : 1;
  const localeCode = getLocale(lang).code;

  let value: number;
  let unit: Intl.RelativeTimeFormatUnit;
  if (absMs < 1_000) {
    value = sign * Math.round(absMs);
    unit = 'second';
    try {
      return new Intl.RelativeTimeFormat(localeCode, { numeric: 'auto' }).format(0, unit);
    } catch {
      return formatNumber(lang, 0);
    }
  } else if (absMs < 60_000) {
    value = sign * Math.round(absMs / 1_000);
    unit = 'second';
  } else if (absMs < 3_600_000) {
    value = sign * Math.round(absMs / 60_000);
    unit = 'minute';
  } else if (absMs < 86_400_000) {
    value = sign * Math.round(absMs / 3_600_000);
    unit = 'hour';
  } else if (absMs < 2_592_000_000) {
    value = sign * Math.round(absMs / 86_400_000);
    unit = 'day';
  } else if (absMs < 31_536_000_000) {
    value = sign * Math.round(absMs / 2_592_000_000);
    unit = 'month';
  } else {
    value = sign * Math.round(absMs / 31_536_000_000);
    unit = 'year';
  }

  try {
    return new Intl.RelativeTimeFormat(localeCode, { numeric: 'auto' }).format(value, unit);
  } catch {
    return `${formatNumber(lang, value)} ${unit}`;
  }
}

function downloadBlob(text: string, filename: string, mimeType: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

function InlineCopyButton({
  value,
  label,
  copiedLabel,
}: {
  value: string;
  label: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      className="btn"
      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
      aria-label={copied ? copiedLabel : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <IconCheck size={14} aria-hidden /> : <IconCopy size={14} aria-hidden />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

function SegmentDiagramSvg({
  inspection,
  ui,
}: {
  inspection: InspectionSuccess;
  ui: Record<string, string>;
}) {
  const svgWidth = 720;
  const svgHeight = 132;
  const padX = 16;
  const barY = 38;
  const barH = 44;
  const innerW = svgWidth - padX * 2;

  // Give tiny segments (2-bit variant, 4-bit version) enough visual width to remain legible.
  const minWidths: number[] = inspection.segments.map((s) => {
    if (s.bitCount <= 2) return 38;
    if (s.bitCount <= 4) return 46;
    if (s.bitCount <= 12) return 76;
    return 0;
  });
  const fixedSum = minWidths.reduce((a: number, b: number) => a + b, 0);
  const flexBits = inspection.segments.reduce(
    (sum, s, i) => (minWidths[i] > 0 ? sum : sum + s.bitCount),
    0,
  );
  const remainingW = Math.max(0, innerW - fixedSum);

  let cursor = padX;
  const layout = inspection.segments.map((seg, i) => {
    const w =
      minWidths[i] > 0
        ? minWidths[i]
        : flexBits > 0
          ? (seg.bitCount / flexBits) * remainingW
          : innerW / inspection.segments.length;
    const x = cursor;
    cursor += w;
    return { seg, x, w };
  });

  return (
    <svg
      role="img"
      aria-label={ui.diagramAria}
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
      }}
    >
      {layout.map(({ seg, x, w }, idx) => {
        const cx = x + w / 2;
        const showHex = w >= 42;
        const label = ui[seg.labelKey] ?? seg.labelKey;
        const shortLabel = label.length > 14 && w < 100 ? `${label.slice(0, 12)}…` : label;

        return (
          <g key={seg.key}>
            {/* Bit start tick */}
            <text
              x={x + 2}
              y={barY - 10}
              fontSize={10}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
            >
              {seg.bitStart}
            </text>
            {idx === layout.length - 1 && (
              <text
                x={x + w - 2}
                y={barY - 10}
                textAnchor="end"
                fontSize={10}
                fill="currentColor"
                opacity={0.72}
                style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
              >
                {seg.bitEnd}
              </text>
            )}

            {/* Colored segment bar */}
            <rect
              x={x + 1}
              y={barY}
              width={Math.max(2, w - 2)}
              height={barH}
              rx={5}
              fill={seg.color}
              fillOpacity={0.9}
            />

            {/* Bit count inside bar */}
            <text
              x={cx}
              y={barY + (showHex ? 18 : 26)}
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fill="#ffffff"
              style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
            >
              {seg.bitCount}b
            </text>
            {showHex && (
              <text
                x={cx}
                y={barY + 34}
                textAnchor="middle"
                fontSize={9.5}
                fill="#ffffff"
                opacity={0.92}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontVariantNumeric: 'tabular-nums',
                  direction: 'ltr',
                }}
              >
                {seg.hex.length > 10 ? `${seg.hex.slice(0, 8)}…` : seg.hex}
              </text>
            )}

            {/* Segment label underneath */}
            {w >= 38 && (
              <text
                x={cx}
                y={barY + barH + 18}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
                opacity={0.85}
                style={{ direction: 'ltr' }}
              >
                {shortLabel}
              </text>
            )}
          </g>
        );
      })}

      {/* Bottom axis line */}
      <line
        x1={padX}
        x2={svgWidth - padX}
        y1={barY + barH + 30}
        y2={barY + barH + 30}
        stroke="currentColor"
        strokeOpacity={0.2}
      />
      <text
        x={svgWidth / 2}
        y={svgHeight - 4}
        textAnchor="middle"
        fontSize={10}
        fill="currentColor"
        opacity={0.68}
        style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
      >
        {ui.diagramTotalBits}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [tab, setTab] = useState<WorkbenchTab>('generator');
  const [kind, setKind] = useState<IdKind>('uuidv7');
  const [countRaw, setCountRaw] = useState<string>(String(DEFAULT_BULK_COUNT));
  const [timestampMode, setTimestampMode] = useState<TimestampMode>('now');
  const [customDateRaw, setCustomDateRaw] = useState<string>(() =>
    formatUtcDateTimeInput(Date.UTC(2025, 0, 1, 0, 0, 0)),
  );
  const [monotonic, setMonotonic] = useState<boolean>(true);
  const [sortOutput, setSortOutput] = useState<boolean>(false);

  const [formatOpts, setFormatOpts] = useState<FormatOptions>(DEFAULT_FORMAT_OPTIONS);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('formatted');
  const [batch, setBatch] = useState<GenerationResult | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  const [inspectInput, setInspectInput] = useState<string>(SAMPLE_RFC_V7);
  const [nowMs, setNowMs] = useState<number>(0);

  const parsedCount = useMemo(() => {
    const t = countRaw.trim();
    if (!t || !/^-?\d+$/.test(t)) return Number.NaN;
    return Number.parseInt(t, 10);
  }, [countRaw]);

  const parsedCustomTs = useMemo(
    () => (timestampMode === 'custom' ? parseUtcDateTimeInput(customDateRaw) : null),
    [timestampMode, customDateRaw],
  );

  const validationErrors = useMemo(
    () => validateGenerateParams(parsedCount, kind, timestampMode, parsedCustomTs),
    [parsedCount, kind, timestampMode, parsedCustomTs],
  );

  const affixErrors = useMemo(() => {
    const errs: string[] = [];
    if (formatOpts.prefix.length > MAX_AFFIX_LENGTH) errs.push('errPrefixTooLong');
    if (formatOpts.suffix.length > MAX_AFFIX_LENGTH) errs.push('errSuffixTooLong');
    if (formatOpts.customSeparator.length > MAX_SEPARATOR_LENGTH) errs.push('errSeparatorTooLong');
    return errs;
  }, [formatOpts.prefix, formatOpts.suffix, formatOpts.customSeparator]);

  const runGenerate = useCallback(
    (override?: {
      kind?: IdKind;
      count?: number;
      timestampMode?: TimestampMode;
      customTs?: number | null;
      monotonic?: boolean;
      sortOutput?: boolean;
    }) => {
      const targetKind = override?.kind ?? kind;
      const targetCount = override?.count ?? parsedCount;
      const targetTsMode = override?.timestampMode ?? timestampMode;
      const targetCustomTs = override?.customTs !== undefined ? override.customTs : parsedCustomTs;
      const targetMonotonic = override?.monotonic ?? monotonic;
      const targetSort = override?.sortOutput ?? sortOutput;

      const errs = validateGenerateParams(targetCount, targetKind, targetTsMode, targetCustomTs);
      if (errs.length > 0) {
        setGenError(errs[0]);
        return;
      }

      try {
        const next = generateBatch({
          kind: targetKind,
          count: targetCount,
          timestampMs:
            targetKind !== 'uuidv4' && targetTsMode === 'custom' && targetCustomTs !== null
              ? targetCustomTs
              : undefined,
          monotonic: targetMonotonic,
          sortOutput: targetSort,
        });
        setBatch(next);
        setGenError(null);
      } catch {
        setGenError('errGenerateFailed');
      }
    },
    [kind, parsedCount, timestampMode, parsedCustomTs, monotonic, sortOutput],
  );

  // Initial client-side crypto generation avoids SSR/hydration mismatches on random IDs.
  useEffect(() => {
    setNowMs(Date.now());
    runGenerate({ kind: 'uuidv7', count: DEFAULT_BULK_COUNT });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncedFormatOpts = useMemo<FormatOptions>(
    () => ({ ...formatOpts, kind: batch?.kind ?? kind }),
    [formatOpts, batch?.kind, kind],
  );

  const formattedOutput = useMemo(() => {
    if (!batch) return '';
    return formatIdentifiers(
      batch.items.map((item) => item.value),
      syncedFormatOpts,
    );
  }, [batch, syncedFormatOpts]);

  const previewTruncated = formattedOutput.length > RAW_PREVIEW_CHAR_LIMIT;
  const formattedPreview = previewTruncated
    ? `${formattedOutput.slice(0, RAW_PREVIEW_CHAR_LIMIT)}\n…`
    : formattedOutput;

  const exportMeta = useMemo(
    () => getExportFileMeta(syncedFormatOpts.outputFormat, syncedFormatOpts.kind),
    [syncedFormatOpts.outputFormat, syncedFormatOpts.kind],
  );

  const inspection = useMemo(
    () => inspectIdentifier(inspectInput, nowMs > 0 ? nowMs : 1_700_000_000_000),
    [inspectInput, nowMs],
  );

  const switchKind = (nextKind: IdKind) => {
    setKind(nextKind);
    setFormatOpts((prev) => ({ ...prev, kind: nextKind }));
    runGenerate({ kind: nextKind });
  };

  const quickDownload = (fmt: OutputFormat) => {
    if (!batch) return;
    const targetKind = batch.kind;
    const text = formatIdentifiers(
      batch.items.map((item) => item.value),
      { ...syncedFormatOpts, kind: targetKind, outputFormat: fmt },
    );
    const meta = getExportFileMeta(fmt, targetKind);
    downloadBlob(text, meta.filename, meta.mimeType);
  };

  const handleInspectFromRow = (value: string) => {
    setInspectInput(value);
    setNowMs(Date.now());
    setTab('inspector');
  };

  const handleFillRandomV4 = () => {
    try {
      setInspectInput(generateUuidV4());
      setNowMs(Date.now());
    } catch {
      setInspectInput(SAMPLE_RFC_V7);
    }
  };

  const allErrors = [...validationErrors, ...affixErrors, ...(genError ? [genError] : [])];
  const uniqueErrors = Array.from(new Set(allErrors));

  const kindLabel = (k: IdKind): string => {
    if (k === 'uuidv4') return ui.kindUuidV4;
    if (k === 'uuidv7') return ui.kindUuidV7;
    return ui.kindUlid;
  };

  const tableItems = batch ? batch.items.slice(0, TABLE_PREVIEW_LIMIT) : [];

  return (
    <div className="stack" dir={dir}>
      {/* Top mode switcher */}
      <section className="panel">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            role="tablist"
            aria-label={ui.modeTabsAria}
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.45rem' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'generator'}
              className={`btn ${tab === 'generator' ? 'primary' : ''}`}
              onClick={() => setTab('generator')}
            >
              <IconSparkles size={17} aria-hidden />
              {ui.tabGenerator}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inspector'}
              className={`btn ${tab === 'inspector' ? 'primary' : ''}`}
              onClick={() => {
                setNowMs(Date.now());
                setTab('inspector');
              }}
            >
              <IconCode size={17} aria-hidden />
              {ui.tabInspector}
            </button>
          </div>

          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.cryptoBadge}
          </span>
        </div>
      </section>

      {uniqueErrors.length > 0 && tab === 'generator' && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.errorBannerTitle}</strong>
          </div>
          <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.25rem' }}>
            {uniqueErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey] ?? errKey}</li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'generator' && (
        <div className="split">
          {/* Left column: Generator & Format controls */}
          <div className="stack">
            <section className="panel stack">
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconHash size={19} aria-hidden />
                {ui.generatorHeading}
              </h2>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.idTypeLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(['uuidv7', 'uuidv4', 'ulid'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`btn ${kind === k ? 'primary' : ''}`}
                      aria-pressed={kind === k}
                      onClick={() => switchKind(k)}
                    >
                      {kindLabel(k)}
                    </button>
                  ))}
                </div>
                <span className="meta">
                  {kind === 'uuidv7'
                    ? ui.hintUuidV7
                    : kind === 'uuidv4'
                      ? ui.hintUuidV4
                      : ui.hintUlid}
                </span>
              </div>

              <div className="pair">
                <label htmlFor={`${uid}-count`}>
                  <span>{ui.countLabel}</span>
                  <input
                    id={`${uid}-count`}
                    type="number"
                    min={MIN_BULK_COUNT}
                    max={MAX_BULK_COUNT}
                    step={1}
                    value={countRaw}
                    onChange={(e) => setCountRaw(e.target.value)}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>

                <div className="stack" style={{ gap: '0.3rem', justifyContent: 'flex-end' }}>
                  <span className="meta">{ui.countPresetsLabel}</span>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.3rem' }}>
                    {COUNT_PRESETS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`btn ${parsedCount === n ? 'primary' : ''}`}
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                        onClick={() => {
                          setCountRaw(String(n));
                          runGenerate({ count: n });
                        }}
                      >
                        {formatNumber(lang, n)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {kind !== 'uuidv4' && (
                <div
                  className="stack"
                  style={{
                    gap: '0.55rem',
                    padding: '0.75rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.25))',
                  }}
                >
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <IconClock size={15} aria-hidden />
                    {ui.timestampModeLabel}
                  </span>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className={`btn ${timestampMode === 'now' ? 'primary' : ''}`}
                      aria-pressed={timestampMode === 'now'}
                      onClick={() => setTimestampMode('now')}
                    >
                      {ui.tsNow}
                    </button>
                    <button
                      type="button"
                      className={`btn ${timestampMode === 'custom' ? 'primary' : ''}`}
                      aria-pressed={timestampMode === 'custom'}
                      onClick={() => setTimestampMode('custom')}
                    >
                      {ui.tsCustom}
                    </button>
                  </div>

                  {timestampMode === 'custom' && (
                    <div className="stack" style={{ gap: '0.35rem' }}>
                      <label htmlFor={`${uid}-custom-ts`}>
                        <span>{ui.customUtcLabel}</span>
                        <input
                          id={`${uid}-custom-ts`}
                          type="datetime-local"
                          step="0.001"
                          value={customDateRaw}
                          onChange={(e) => setCustomDateRaw(e.target.value)}
                          style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                        />
                      </label>
                      {parsedCustomTs !== null && (
                        <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {ui.unixMsLabel}: <strong>{parsedCustomTs}</strong> ({new Date(parsedCustomTs).toISOString()})
                        </span>
                      )}
                    </div>
                  )}

                  <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={monotonic}
                      onChange={(e) => setMonotonic(e.target.checked)}
                    />
                    <span>{ui.monotonicToggle}</span>
                  </label>
                </div>
              )}

              {(kind === 'uuidv4' || !monotonic) && (
                <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={sortOutput}
                    onChange={(e) => setSortOutput(e.target.checked)}
                  />
                  <span>{ui.sortOutputToggle}</span>
                </label>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={validationErrors.length > 0}
                  onClick={() => runGenerate()}
                >
                  <IconRefresh size={17} aria-hidden />
                  {ui.generateBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setKind('uuidv7');
                    setCountRaw(String(DEFAULT_BULK_COUNT));
                    setTimestampMode('now');
                    setMonotonic(true);
                    setSortOutput(false);
                    setFormatOpts(DEFAULT_FORMAT_OPTIONS);
                    runGenerate({
                      kind: 'uuidv7',
                      count: DEFAULT_BULK_COUNT,
                      timestampMode: 'now',
                      monotonic: true,
                      sortOutput: false,
                    });
                  }}
                >
                  {common.reset}
                </button>
              </div>
            </section>

            {/* Formatting & Transforms */}
            <section className="panel stack">
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {ui.formatHeading}
              </h2>

              <div className="pair">
                <label htmlFor={`${uid}-case`}>
                  <span>{ui.letterCaseLabel}</span>
                  <select
                    id={`${uid}-case`}
                    value={formatOpts.letterCase}
                    onChange={(e) =>
                      setFormatOpts((prev) => ({
                        ...prev,
                        letterCase: e.target.value as LetterCase,
                      }))
                    }
                  >
                    <option value="lower">{ui.caseLower}</option>
                    <option value="upper">{ui.caseUpper}</option>
                  </select>
                </label>

                <label htmlFor={`${uid}-wrapper`}>
                  <span>{ui.wrapperLabel}</span>
                  <select
                    id={`${uid}-wrapper`}
                    value={formatOpts.wrapper}
                    onChange={(e) =>
                      setFormatOpts((prev) => ({
                        ...prev,
                        wrapper: e.target.value as WrapperMode,
                      }))
                    }
                  >
                    <option value="none">{ui.wrapNone}</option>
                    <option value="braces">{ui.wrapBraces}</option>
                    <option value="urn">{ui.wrapUrn}</option>
                    <option value="single">{ui.wrapSingle}</option>
                    <option value="double">{ui.wrapDouble}</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={formatOpts.stripHyphens}
                  onChange={(e) =>
                    setFormatOpts((prev) => ({ ...prev, stripHyphens: e.target.checked }))
                  }
                />
                <span>{ui.stripHyphensLabel}</span>
              </label>

              <div className="pair">
                <label htmlFor={`${uid}-output-fmt`}>
                  <span>{ui.outputFormatLabel}</span>
                  <select
                    id={`${uid}-output-fmt`}
                    value={formatOpts.outputFormat}
                    onChange={(e) =>
                      setFormatOpts((prev) => ({
                        ...prev,
                        outputFormat: e.target.value as OutputFormat,
                      }))
                    }
                  >
                    <option value="lines">{ui.fmtLines}</option>
                    <option value="csv">{ui.fmtCsv}</option>
                    <option value="json">{ui.fmtJson}</option>
                    <option value="sql">{ui.fmtSql}</option>
                    <option value="custom">{ui.fmtCustom}</option>
                  </select>
                </label>

                {formatOpts.outputFormat === 'custom' && (
                  <label htmlFor={`${uid}-sep`}>
                    <span>{ui.customSeparatorLabel}</span>
                    <input
                      id={`${uid}-sep`}
                      type="text"
                      maxLength={MAX_SEPARATOR_LENGTH}
                      value={formatOpts.customSeparator}
                      placeholder={ui.customSeparatorPlaceholder}
                      onChange={(e) =>
                        setFormatOpts((prev) => ({ ...prev, customSeparator: e.target.value }))
                      }
                      style={{ direction: 'ltr' }}
                    />
                  </label>
                )}
              </div>

              <div className="pair">
                <label htmlFor={`${uid}-prefix`}>
                  <span>{ui.prefixLabel}</span>
                  <input
                    id={`${uid}-prefix`}
                    type="text"
                    maxLength={MAX_AFFIX_LENGTH}
                    value={formatOpts.prefix}
                    placeholder={ui.prefixPlaceholder}
                    onChange={(e) =>
                      setFormatOpts((prev) => ({ ...prev, prefix: e.target.value }))
                    }
                    style={{ direction: 'ltr' }}
                  />
                </label>
                <label htmlFor={`${uid}-suffix`}>
                  <span>{ui.suffixLabel}</span>
                  <input
                    id={`${uid}-suffix`}
                    type="text"
                    maxLength={MAX_AFFIX_LENGTH}
                    value={formatOpts.suffix}
                    placeholder={ui.suffixPlaceholder}
                    onChange={(e) =>
                      setFormatOpts((prev) => ({ ...prev, suffix: e.target.value }))
                    }
                    style={{ direction: 'ltr' }}
                  />
                </label>
              </div>
            </section>
          </div>

          {/* Right column: Stats, Output, Quick Downloads */}
          <div className="stack">
            <section className="panel stack">
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconTerminal2 size={19} aria-hidden />
                  {ui.outputHeading}
                </h2>

                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className={`btn ${previewMode === 'formatted' ? 'primary' : ''}`}
                    aria-pressed={previewMode === 'formatted'}
                    onClick={() => setPreviewMode('formatted')}
                  >
                    <IconCode size={15} aria-hidden />
                    {ui.viewFormatted}
                  </button>
                  <button
                    type="button"
                    className={`btn ${previewMode === 'table' ? 'primary' : ''}`}
                    aria-pressed={previewMode === 'table'}
                    onClick={() => setPreviewMode('table')}
                  >
                    <IconListDetails size={15} aria-hidden />
                    {ui.viewTable}
                  </button>
                </div>
              </div>

              {/* Compact Stats Grid */}
              <div className="pair" style={{ gap: '0.55rem' }}>
                <div className="stat">
                  <span className="meta">{ui.statGenerated}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {batch ? formatNumber(lang, batch.items.length) : '—'}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSortStatus}</span>
                  <strong>
                    {batch
                      ? batch.isStrictlySorted
                        ? ui.statusSorted
                        : ui.statusRandom
                      : '—'}
                  </strong>
                </div>
              </div>

              {batch && batch.baseTimestampMs !== null && (
                <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.statTimestampWindow}:{' '}
                  <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                    {new Date(batch.baseTimestampMs).toISOString()}
                  </span>
                  {batch.timestampOverflows > 0 && (
                    <>
                      {' · '}
                      <strong>
                        {ui.statOverflows}: +{formatNumber(lang, batch.timestampOverflows)} ms
                      </strong>
                    </>
                  )}
                </div>
              )}

              {/* Primary Copy / Download Actions */}
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <Copy text={formattedOutput} common={common}>
                  {ui.copyAllBtn}
                </Copy>
                <Download
                  common={common}
                  text={formattedOutput}
                  name={exportMeta.filename}
                  type={exportMeta.mimeType}
                />
              </div>

              {/* One-click Multi-format Export */}
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                <span className="meta">{ui.quickExportLabel}</span>
                {(['lines', 'json', 'csv', 'sql'] as const).map((fmt) => {
                  const ext = fmt === 'lines' ? '.txt' : `.${fmt}`;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      className="btn"
                      disabled={!batch}
                      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                      onClick={() => quickDownload(fmt)}
                    >
                      <IconDownload size={14} aria-hidden />
                      {ext}
                    </button>
                  );
                })}
              </div>

              {previewMode === 'formatted' ? (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{
                      margin: 0,
                      maxHeight: '26rem',
                      overflow: 'auto',
                      whiteSpace: 'pre',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formattedPreview || ui.generatingPlaceholder}
                  </pre>
                  {previewTruncated && (
                    <span className="meta">{ui.previewTruncatedNotice}</span>
                  )}
                </div>
              ) : (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <div className="table-scroll" style={{ maxHeight: '26rem', overflow: 'auto' }}>
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>{ui.colIdentifier}</th>
                          {batch?.kind !== 'uuidv4' && <th>{ui.colTimestamp}</th>}
                          <th>{ui.colActions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableItems.map((item, idx) => (
                          <tr key={`${item.value}-${idx}`}>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, idx + 1)}
                            </td>
                            <td>
                              <code dir="ltr" style={{ fontSize: '0.85em', wordBreak: 'break-all' }}>
                                {item.value}
                              </code>
                            </td>
                            {batch?.kind !== 'uuidv4' && (
                              <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                                <span dir="ltr">
                                  {item.timestampMs !== null
                                    ? new Date(item.timestampMs).toISOString()
                                    : '—'}
                                </span>
                              </td>
                            )}
                            <td>
                              <div className="actions" style={{ gap: '0.3rem', flexWrap: 'nowrap' }}>
                                <InlineCopyButton
                                  value={item.value}
                                  label={common.copy}
                                  copiedLabel={common.copied}
                                />
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                                  onClick={() => handleInspectFromRow(item.value)}
                                >
                                  <IconCode size={14} aria-hidden />
                                  {ui.inspectBtn}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {batch && batch.items.length > TABLE_PREVIEW_LIMIT && (
                    <span className="meta">{ui.tableTruncatedNotice}</span>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'inspector' && (
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCode size={19} aria-hidden />
              {ui.inspectorHeading}
            </h2>

            <label htmlFor={`${uid}-inspect`}>
              <span>{ui.inspectInputLabel}</span>
              <input
                id={`${uid}-inspect`}
                type="text"
                value={inspectInput}
                placeholder={ui.inspectInputPlaceholder}
                onChange={(e) => setInspectInput(e.target.value)}
                style={{
                  direction: 'ltr',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.samplesLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={() => setInspectInput(SAMPLE_RFC_V7)}>
                  {ui.sampleV7}
                </button>
                <button type="button" className="btn" onClick={() => setInspectInput(SAMPLE_RFC_V1)}>
                  {ui.sampleV1}
                </button>
                <button type="button" className="btn" onClick={() => setInspectInput(SAMPLE_RFC_V6)}>
                  {ui.sampleV6}
                </button>
                <button type="button" className="btn" onClick={() => setInspectInput(SAMPLE_ULID)}>
                  {ui.sampleUlid}
                </button>
                <button type="button" className="btn" onClick={handleFillRandomV4}>
                  {ui.sampleRandomV4}
                </button>
                <button type="button" className="btn" onClick={() => setInspectInput(NIL_UUID)}>
                  {ui.sampleNil}
                </button>
                <button type="button" className="btn" onClick={() => setInspectInput(MAX_UUID)}>
                  {ui.sampleMax}
                </button>
              </div>
            </div>
          </section>

          {!inspection.valid ? (
            <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
              <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui[inspection.errorKey]}</span>
              </div>
            </div>
          ) : (
            <>
              {/* Decoded summary stats */}
              <div className="split">
                <section className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.decodedHeading}</h3>
                  <div className="pair" style={{ gap: '0.55rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.fieldDetected}</span>
                      <strong>
                        {inspection.detectedFormat === 'ulid' ? ui.kindUlid : ui.formatUuid}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.fieldVersion}</span>
                      <strong>{ui[inspection.versionLabelKey]}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.fieldVariant}</span>
                      <strong>
                        {ui[inspection.variantKey]}{' '}
                        <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                          ({inspection.variantBits})
                        </span>
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.fieldTimestamp}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {inspection.timestampIso ? (
                          <span dir="ltr">{inspection.timestampIso}</span>
                        ) : (
                          ui.noEmbeddedTimestamp
                        )}
                      </strong>
                    </div>
                  </div>

                  {inspection.timestampMs !== null && (
                    <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {ui.unixMsLabel}: <strong dir="ltr">{inspection.timestampMs}</strong>
                      {nowMs > 0 && inspection.relativeOffsetMs !== null && (
                        <>
                          {' · '}
                          {ui.relativeOffsetLabel}:{' '}
                          <strong>{formatRelativeOffset(lang, inspection.relativeOffsetMs)}</strong>
                        </>
                      )}
                    </div>
                  )}

                  {inspection.extraFields.length > 0 && (
                    <div className="table-scroll">
                      <table>
                        <tbody>
                          {inspection.extraFields.map((f) => (
                            <tr key={f.labelKey}>
                              <th>{ui[f.labelKey]}</th>
                              <td>
                                {f.mono ? (
                                  <code dir="ltr" style={{ wordBreak: 'break-all' }}>
                                    {f.value}
                                  </code>
                                ) : (
                                  ui[f.value] ?? f.value
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Lossless UUID <-> ULID Converter */}
                <section className="panel stack">
                  <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <IconArrowsExchange size={18} aria-hidden />
                    {ui.converterHeading}
                  </h3>
                  <span className="meta">{ui.converterSubtitle}</span>

                  <div className="table-scroll">
                    <table>
                      <tbody>
                        <tr>
                          <th>{ui.convCanonicalUuid}</th>
                          <td>
                            <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                              {inspection.canonicalUuid}
                            </code>
                          </td>
                          <td>
                            <InlineCopyButton
                              value={inspection.canonicalUuid}
                              label={common.copy}
                              copiedLabel={common.copied}
                            />
                          </td>
                        </tr>
                        <tr>
                          <th>{ui.convUlid}</th>
                          <td>
                            <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                              {inspection.canonicalUlid}
                            </code>
                          </td>
                          <td>
                            <InlineCopyButton
                              value={inspection.canonicalUlid}
                              label={common.copy}
                              copiedLabel={common.copied}
                            />
                          </td>
                        </tr>
                        <tr>
                          <th>{ui.convCompactHex}</th>
                          <td>
                            <code dir="ltr" style={{ wordBreak: 'break-all' }}>
                              {inspection.compactHex}
                            </code>
                          </td>
                          <td>
                            <InlineCopyButton
                              value={inspection.compactHex}
                              label={common.copy}
                              copiedLabel={common.copied}
                            />
                          </td>
                        </tr>
                        <tr>
                          <th>{ui.convUrn}</th>
                          <td>
                            <code dir="ltr" style={{ wordBreak: 'break-all' }}>
                              urn:uuid:{inspection.canonicalUuid}
                            </code>
                          </td>
                          <td>
                            <InlineCopyButton
                              value={`urn:uuid:${inspection.canonicalUuid}`}
                              label={common.copy}
                              copiedLabel={common.copied}
                            />
                          </td>
                        </tr>
                        <tr>
                          <th>{ui.convBraces}</th>
                          <td>
                            <code dir="ltr" style={{ wordBreak: 'break-all' }}>
                              {`{${inspection.canonicalUuid}}`}
                            </code>
                          </td>
                          <td>
                            <InlineCopyButton
                              value={`{${inspection.canonicalUuid}}`}
                              label={common.copy}
                              copiedLabel={common.copied}
                            />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* Bit-level segment breakdown SVG + detail table */}
              <section className="panel stack">
                <h3 style={{ margin: 0 }}>{ui.diagramHeading}</h3>
                <SegmentDiagramSvg inspection={inspection} ui={ui} />

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colSegment}</th>
                        <th>{ui.colBits}</th>
                        <th>{ui.colHex}</th>
                        <th>{ui.colBinary}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inspection.segments.map((seg) => (
                        <tr key={seg.key}>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span
                                aria-hidden
                                style={{
                                  width: '0.7rem',
                                  height: '0.7rem',
                                  borderRadius: '0.2rem',
                                  backgroundColor: seg.color,
                                  display: 'inline-block',
                                  flexShrink: 0,
                                }}
                              />
                              {ui[seg.labelKey] ?? seg.labelKey}
                            </span>
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                            <span dir="ltr">
                              {seg.bitStart}..{seg.bitEnd - 1} ({seg.bitCount})
                            </span>
                          </td>
                          <td>
                            <code dir="ltr">0x{seg.hex}</code>
                          </td>
                          <td>
                            <code dir="ltr" style={{ fontSize: '0.78em', wordBreak: 'break-all' }}>
                              {seg.binary}
                            </code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
