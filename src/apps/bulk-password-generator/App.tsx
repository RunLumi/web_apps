import { useEffect, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCode,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CAPITALIZE_MODES,
  DEFAULT_BATCH_OPTIONS,
  DEFAULT_SYMBOLS,
  MAX_APPEND_DIGITS,
  MAX_BATCH,
  MAX_CUSTOM_SYMBOLS_LEN,
  MAX_LABEL_PREFIX_LEN,
  MAX_LENGTH,
  MAX_PATTERN_LEN,
  MAX_PREFIX_SUFFIX_LEN,
  MAX_SYLLABLE_COUNT,
  MIN_BATCH,
  MIN_LENGTH,
  MIN_SYLLABLE_COUNT,
  PRESETS,
  PRONOUNCEABLE_SEPARATORS,
  SSR_PREVIEW_SEED,
  createDeterministicRng,
  formatBatchCsv,
  formatBatchForCopy,
  formatBatchTxt,
  formatDurationFromLog10,
  generateBatch,
  type BaselineId,
  type BatchOptions,
  type CapitalizeMode,
  type DurationLabels,
  type GenerateBatchResult,
  type GeneratorErrorCode,
  type GeneratorMode,
  type PresetId,
  type PronounceableSeparator,
  type ScenarioId,
  type StrengthTier,
} from './generator';

const INITIAL_PREVIEW_LIMIT = 50;

const TIER_COLORS: Record<StrengthTier, string> = {
  'very-weak': 'var(--risk, #c62828)',
  weak: '#ea580c',
  fair: '#ca8a04',
  strong: 'var(--green, #15803d)',
  'very-strong': '#047857',
};

const TIER_PERCENT: Record<StrengthTier, number> = {
  'very-weak': 18,
  weak: 38,
  fair: 62,
  strong: 84,
  'very-strong': 100,
};

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : '',
  );
}

function parseStrictInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'vault-24':
      return ui.presetVault24;
    case 'pin-recovery-16':
      return ui.presetPinRecovery16;
    case 'wifi-friendly':
      return ui.presetWifiFriendly;
    case 'db-secret-48':
      return ui.presetDbSecret48;
    case 'api-no-symbols-32':
      return ui.presetApiNoSymbols32;
    case 'pattern-license-key':
      return ui.presetPatternLicense;
    default:
      return ui.presetVault24;
  }
}

function getSeparatorLabel(
  sep: PronounceableSeparator,
  ui: Record<string, string>,
): string {
  switch (sep) {
    case '-':
      return ui.sepHyphen;
    case '.':
      return ui.sepDot;
    case '_':
      return ui.sepUnderscore;
    case ' ':
      return ui.sepSpace;
    case '':
      return ui.sepNone;
    default:
      return ui.sepHyphen;
  }
}

function getCapitalizeLabel(
  cap: CapitalizeMode,
  ui: Record<string, string>,
): string {
  switch (cap) {
    case 'lower':
      return ui.capLower;
    case 'title':
      return ui.capTitle;
    case 'random-title':
      return ui.capRandomTitle;
    default:
      return ui.capTitle;
  }
}

function getTierLabel(tier: StrengthTier, ui: Record<string, string>): string {
  switch (tier) {
    case 'very-weak':
      return ui.tierVeryWeak;
    case 'weak':
      return ui.tierWeak;
    case 'fair':
      return ui.tierFair;
    case 'strong':
      return ui.tierStrong;
    case 'very-strong':
      return ui.tierVeryStrong;
    default:
      return ui.tierFair;
  }
}

function getBaselineLabel(
  id: BaselineId,
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'lower-8':
      return ui.baselineLower8;
    case 'alnum-12':
      return ui.baselineAlnum12;
    case 'full-16':
      return ui.baselineFull16;
    case 'full-24':
      return ui.baselineFull24;
    default:
      return ui.baselineFull16;
  }
}

function getScenarioMeta(
  id: ScenarioId,
  ui: Record<string, string>,
): { label: string; desc: string } {
  switch (id) {
    case 'online-throttled':
      return { label: ui.scenarioOnline, desc: ui.scenarioOnlineDesc };
    case 'fast-api':
      return { label: ui.scenarioFastApi, desc: ui.scenarioFastApiDesc };
    case 'gpu-cluster':
      return { label: ui.scenarioGpu, desc: ui.scenarioGpuDesc };
    case 'nation-state':
      return { label: ui.scenarioNationState, desc: ui.scenarioNationStateDesc };
    default:
      return { label: ui.scenarioGpu, desc: ui.scenarioGpuDesc };
  }
}

function getErrorMessage(
  code: GeneratorErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'invalid-length':
      return fillTemplate(ui.errorInvalidLength, {
        min: formatNumber(lang, MIN_LENGTH),
        max: formatNumber(lang, MAX_LENGTH),
      });
    case 'invalid-batch-count':
      return fillTemplate(ui.errorInvalidBatchCount, {
        min: formatNumber(lang, MIN_BATCH),
        max: formatNumber(lang, MAX_BATCH),
      });
    case 'no-char-class':
      return ui.errorNoCharClass;
    case 'empty-pool':
      return ui.errorEmptyPool;
    case 'min-exceeds-length':
      return ui.errorMinExceedsLength;
    case 'invalid-min-count':
      return ui.errorInvalidMinCount;
    case 'empty-pattern':
      return ui.errorEmptyPattern;
    case 'pattern-too-long':
      return fillTemplate(ui.errorPatternTooLong, {
        max: formatNumber(lang, MAX_PATTERN_LEN),
      });
    case 'trailing-escape':
      return ui.errorTrailingEscape;
    case 'invalid-syllable-count':
      return fillTemplate(ui.errorInvalidSyllableCount, {
        min: formatNumber(lang, MIN_SYLLABLE_COUNT),
        max: formatNumber(lang, MAX_SYLLABLE_COUNT),
      });
    case 'invalid-append-digits':
      return fillTemplate(ui.errorInvalidAppendDigits, {
        max: formatNumber(lang, MAX_APPEND_DIGITS),
      });
    case 'prefix-suffix-too-long':
      return fillTemplate(ui.errorPrefixSuffixTooLong, {
        max: formatNumber(lang, MAX_PREFIX_SUFFIX_LEN),
      });
    case 'label-prefix-too-long':
      return fillTemplate(ui.errorLabelPrefixTooLong, {
        max: formatNumber(lang, MAX_LABEL_PREFIX_LEN),
      });
    case 'custom-symbols-too-long':
      return fillTemplate(ui.errorCustomSymbolsTooLong, {
        max: formatNumber(lang, MAX_CUSTOM_SYMBOLS_LEN),
      });
    case 'insufficient-keyspace':
      return ui.errorInsufficientKeyspace;
    case 'uniqueness-exhausted':
      return ui.errorUniquenessExhausted;
    case 'rng-unavailable':
      return ui.errorRngUnavailable;
    case 'rng-failed':
      return ui.errorRngFailed;
    default:
      return ui.errorRngFailed;
  }
}

function EntropyComparisonChart({
  currentBits,
  tier,
  baselines,
  lang,
  ui,
}: {
  currentBits: number;
  tier: StrengthTier;
  baselines: { id: BaselineId; bits: number }[];
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const rows = [
    ...baselines.map((b) => ({
      id: b.id,
      label: getBaselineLabel(b.id, ui),
      bits: b.bits,
      isCurrent: false,
    })),
    {
      id: 'current',
      label: ui.chartCurrentPolicy,
      bits: currentBits,
      isCurrent: true,
    },
  ];

  const maxBits = Math.max(
    180,
    Math.ceil(Math.max(currentBits, 154.23) / 32) * 32,
  );
  const width = 560;
  const labelWidth = 172;
  const valueWidth = 76;
  const barAreaWidth = width - labelWidth - valueWidth - 16;
  const rowHeight = 32;
  const topPad = 14;
  const height = topPad + rows.length * rowHeight + 18;
  const currentColor = TIER_COLORS[tier];

  const ariaLabel = fillTemplate(ui.chartAriaLabel, {
    current: formatNumber(lang, currentBits, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
  });

  const ticks = [0, Math.round(maxBits / 2), maxBits];

  return (
    <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
      <h3>{ui.chartHeading}</h3>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        {ticks.map((tick) => {
          const x = labelWidth + (tick / maxBits) * barAreaWidth;
          return (
            <g key={tick}>
              <line
                x1={x}
                y1={topPad - 4}
                x2={x}
                y2={topPad + rows.length * rowHeight - 4}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={x}
                y={height - 2}
                textAnchor="middle"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.65}
              >
                {formatNumber(lang, tick)}
              </text>
            </g>
          );
        })}

        {rows.map((row, index) => {
          const y = topPad + index * rowHeight;
          const barW = Math.max(
            row.bits > 0 ? 3 : 0,
            Math.min(barAreaWidth, (row.bits / maxBits) * barAreaWidth),
          );
          const fill = row.isCurrent ? currentColor : 'currentColor';
          const fillOpacity = row.isCurrent ? 0.92 : 0.25;
          const bitText = `${formatNumber(lang, row.bits, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })} ${ui.bitsUnit}`;

          return (
            <g key={row.id}>
              <text
                x={labelWidth - 10}
                y={y + 15}
                textAnchor="end"
                fontSize={12}
                fontWeight={row.isCurrent ? 700 : 500}
                fill="currentColor"
                fillOpacity={row.isCurrent ? 1 : 0.8}
              >
                {row.label}
              </text>
              <rect
                x={labelWidth}
                y={y + 3}
                width={barAreaWidth}
                height={16}
                rx={4}
                fill="currentColor"
                fillOpacity={0.08}
              />
              <rect
                x={labelWidth}
                y={y + 3}
                width={barW}
                height={16}
                rx={4}
                fill={fill}
                fillOpacity={fillOpacity}
              />
              <text
                x={labelWidth + barAreaWidth + 8}
                y={y + 15}
                textAnchor="start"
                fontSize={11.5}
                fontWeight={row.isCurrent ? 700 : 500}
                fill={row.isCurrent ? currentColor : 'currentColor'}
                fillOpacity={row.isCurrent ? 1 : 0.8}
              >
                {bitText}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<GeneratorMode>(DEFAULT_BATCH_OPTIONS.mode);
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);

  const [batchCountInput, setBatchCountInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.batchCount),
  );
  const [prefix, setPrefix] = useState<string>(DEFAULT_BATCH_OPTIONS.prefix);
  const [suffix, setSuffix] = useState<string>(DEFAULT_BATCH_OPTIONS.suffix);
  const [numbered, setNumbered] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.numbered,
  );
  const [labelPrefix, setLabelPrefix] = useState<string>(
    DEFAULT_BATCH_OPTIONS.labelPrefix,
  );
  const [includeLabelsInExport, setIncludeLabelsInExport] =
    useState<boolean>(true);

  const [lengthInput, setLengthInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.random.length),
  );
  const [useUpper, setUseUpper] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.useUpper,
  );
  const [useLower, setUseLower] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.useLower,
  );
  const [useDigits, setUseDigits] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.useDigits,
  );
  const [useSymbols, setUseSymbols] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.useSymbols,
  );
  const [customSymbols, setCustomSymbols] = useState<string>(
    DEFAULT_BATCH_OPTIONS.random.customSymbols,
  );
  const [excludeAmbiguous, setExcludeAmbiguous] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.excludeAmbiguous,
  );
  const [excludeBrackets, setExcludeBrackets] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.random.excludeBrackets,
  );
  const [minUpperInput, setMinUpperInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.random.minUpper),
  );
  const [minLowerInput, setMinLowerInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.random.minLower),
  );
  const [minDigitsInput, setMinDigitsInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.random.minDigits),
  );
  const [minSymbolsInput, setMinSymbolsInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.random.minSymbols),
  );

  const [patternInput, setPatternInput] = useState<string>(
    DEFAULT_BATCH_OPTIONS.pattern.pattern,
  );

  const [syllableCountInput, setSyllableCountInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.pronounceable.syllableCount),
  );
  const [separator, setSeparator] = useState<PronounceableSeparator>(
    DEFAULT_BATCH_OPTIONS.pronounceable.separator,
  );
  const [capitalizeMode, setCapitalizeMode] = useState<CapitalizeMode>(
    DEFAULT_BATCH_OPTIONS.pronounceable.capitalizeMode,
  );
  const [appendDigitsInput, setAppendDigitsInput] = useState<string>(
    String(DEFAULT_BATCH_OPTIONS.pronounceable.appendDigits),
  );
  const [appendSymbol, setAppendSymbol] = useState<boolean>(
    DEFAULT_BATCH_OPTIONS.pronounceable.appendSymbol,
  );

  const [regenTick, setRegenTick] = useState<number>(0);
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [isCryptoLive, setIsCryptoLive] = useState<boolean>(false);

  const [result, setResult] = useState<GenerateBatchResult>(() =>
    generateBatch(
      DEFAULT_BATCH_OPTIONS,
      createDeterministicRng(SSR_PREVIEW_SEED),
    ),
  );

  const batchOptions: BatchOptions = useMemo(
    () => ({
      mode,
      batchCount: parseStrictInt(batchCountInput),
      prefix,
      suffix,
      numbered,
      labelPrefix,
      random: {
        length: parseStrictInt(lengthInput),
        useUpper,
        useLower,
        useDigits,
        useSymbols,
        customSymbols,
        excludeAmbiguous,
        excludeBrackets,
        minUpper: parseStrictInt(minUpperInput),
        minLower: parseStrictInt(minLowerInput),
        minDigits: parseStrictInt(minDigitsInput),
        minSymbols: parseStrictInt(minSymbolsInput),
      },
      pattern: {
        pattern: patternInput,
        customSymbols,
        excludeAmbiguous,
        excludeBrackets,
      },
      pronounceable: {
        syllableCount: parseStrictInt(syllableCountInput),
        separator,
        capitalizeMode,
        appendDigits: parseStrictInt(appendDigitsInput),
        appendSymbol,
        customSymbols,
        excludeAmbiguous,
        excludeBrackets,
      },
    }),
    [
      mode,
      batchCountInput,
      prefix,
      suffix,
      numbered,
      labelPrefix,
      lengthInput,
      useUpper,
      useLower,
      useDigits,
      useSymbols,
      customSymbols,
      excludeAmbiguous,
      excludeBrackets,
      minUpperInput,
      minLowerInput,
      minDigitsInput,
      minSymbolsInput,
      patternInput,
      syllableCountInput,
      separator,
      capitalizeMode,
      appendDigitsInput,
      appendSymbol,
    ],
  );

  useEffect(() => {
    const next = generateBatch(batchOptions);
    setResult(next);
    if (next.ok) {
      setIsCryptoLive(true);
    } else if (next.error === 'rng-unavailable' || next.error === 'rng-failed') {
      setIsCryptoLive(false);
    }
  }, [batchOptions, regenTick]);

  const durationLabels: DurationLabels = useMemo(
    () => ({
      instant: ui.durationInstant,
      seconds: ui.durationSeconds,
      minutes: ui.durationMinutes,
      hours: ui.durationHours,
      days: ui.durationDays,
      years: ui.durationYears,
      thousandYears: ui.durationThousandYears,
      millionYears: ui.durationMillionYears,
      billionYears: ui.durationBillionYears,
      trillionYears: ui.durationTrillionYears,
      powYears: ui.durationPowYears,
    }),
    [ui],
  );

  const applyPreset = (id: PresetId) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    const cfg = found.config;
    setActivePreset(id);
    setMode(cfg.mode);
    setBatchCountInput(String(cfg.batchCount));
    setLengthInput(String(cfg.random.length));
    setUseUpper(cfg.random.useUpper);
    setUseLower(cfg.random.useLower);
    setUseDigits(cfg.random.useDigits);
    setUseSymbols(cfg.random.useSymbols);
    setMinUpperInput(String(cfg.random.minUpper));
    setMinLowerInput(String(cfg.random.minLower));
    setMinDigitsInput(String(cfg.random.minDigits));
    setMinSymbolsInput(String(cfg.random.minSymbols));
    setPatternInput(cfg.pattern.pattern);
    setSyllableCountInput(String(cfg.pronounceable.syllableCount));
    setSeparator(cfg.pronounceable.separator);
    setCapitalizeMode(cfg.pronounceable.capitalizeMode);
    setAppendDigitsInput(String(cfg.pronounceable.appendDigits));
    setAppendSymbol(cfg.pronounceable.appendSymbol);
    if (cfg.mode === 'random') {
      setCustomSymbols(cfg.random.customSymbols);
      setExcludeAmbiguous(cfg.random.excludeAmbiguous);
      setExcludeBrackets(cfg.random.excludeBrackets);
    } else if (cfg.mode === 'pattern') {
      setCustomSymbols(cfg.pattern.customSymbols);
      setExcludeAmbiguous(cfg.pattern.excludeAmbiguous);
      setExcludeBrackets(cfg.pattern.excludeBrackets);
    } else {
      setCustomSymbols(cfg.pronounceable.customSymbols);
      setExcludeAmbiguous(cfg.pronounceable.excludeAmbiguous);
      setExcludeBrackets(cfg.pronounceable.excludeBrackets);
    }
    setShowAllRows(false);
    setRegenTick((t) => t + 1);
  };

  const clearPreset = () => setActivePreset(null);

  const items = result.ok ? result.items : [];
  const visibleItems =
    showAllRows || items.length <= INITIAL_PREVIEW_LIMIT
      ? items
      : items.slice(0, INITIAL_PREVIEW_LIMIT);

  const copyNewlineText = useMemo(
    () => formatBatchForCopy(items, 'newline', includeLabelsInExport),
    [items, includeLabelsInExport],
  );
  const copyCommaText = useMemo(
    () => formatBatchForCopy(items, 'comma', includeLabelsInExport),
    [items, includeLabelsInExport],
  );
  const txtExport = useMemo(
    () => formatBatchTxt(items, includeLabelsInExport),
    [items, includeLabelsInExport],
  );
  const csvExport = useMemo(
    () =>
      formatBatchCsv(items, {
        index: ui.csvColIndex,
        label: ui.csvColLabel,
        password: ui.csvColPassword,
        entropyBits: ui.csvColEntropy,
      }),
    [items, ui.csvColIndex, ui.csvColLabel, ui.csvColPassword, ui.csvColEntropy],
  );

  const activeError = !result.ok ? getErrorMessage(result.error, ui, lang) : '';

  return (
    <div className="stack">
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldLock
          size={20}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.1rem' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      <div className="stack" style={{ gap: '0.45rem' }}>
        <span className="meta">{ui.presetsLabel}</span>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(preset.id)}
            >
              <IconSparkles size={15} aria-hidden />
              {getPresetLabel(preset.id, ui)}
            </button>
          ))}
        </div>
      </div>

      <div className="stack" style={{ gap: '0.45rem' }}>
        <span className="meta" id="bpg-mode-label">
          {ui.modeLabel}
        </span>
        <div
          role="tablist"
          aria-labelledby="bpg-mode-label"
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <button
            type="button"
            role="tab"
            id="bpg-tab-random"
            aria-selected={mode === 'random'}
            aria-controls="bpg-output-panel"
            className={mode === 'random' ? 'btn primary' : 'btn'}
            onClick={() => {
              clearPreset();
              setMode('random');
            }}
          >
            <IconAdjustments size={16} aria-hidden />
            {ui.modeRandom}
          </button>
          <button
            type="button"
            role="tab"
            id="bpg-tab-pattern"
            aria-selected={mode === 'pattern'}
            aria-controls="bpg-output-panel"
            className={mode === 'pattern' ? 'btn primary' : 'btn'}
            onClick={() => {
              clearPreset();
              setMode('pattern');
            }}
          >
            <IconCode size={16} aria-hidden />
            {ui.modePattern}
          </button>
          <button
            type="button"
            role="tab"
            id="bpg-tab-pronounceable"
            aria-selected={mode === 'pronounceable'}
            aria-controls="bpg-output-panel"
            className={mode === 'pronounceable' ? 'btn primary' : 'btn'}
            onClick={() => {
              clearPreset();
              setMode('pronounceable');
            }}
          >
            <IconShieldCheck size={16} aria-hidden />
            {ui.modePronounceable}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="stack" style={{ minWidth: 0 }}>
          <h2>{ui.controlsHeading}</h2>

          {mode === 'random' && (
            <div className="stack" style={{ gap: '0.75rem', minWidth: 0 }}>
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="bpg-length">{ui.lengthLabel}</label>
                <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
                  <input
                    id="bpg-length"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    min={MIN_LENGTH}
                    max={MAX_LENGTH}
                    step={1}
                    value={lengthInput}
                    onChange={(e) => {
                      clearPreset();
                      setLengthInput(e.target.value);
                    }}
                    style={{ maxWidth: '7rem' }}
                  />
                  <input
                    type="range"
                    aria-label={ui.lengthLabel}
                    min={MIN_LENGTH}
                    max={MAX_LENGTH}
                    step={1}
                    value={
                      Number.isFinite(parseStrictInt(lengthInput))
                        ? Math.min(
                            MAX_LENGTH,
                            Math.max(MIN_LENGTH, parseStrictInt(lengthInput)),
                          )
                        : DEFAULT_BATCH_OPTIONS.random.length
                    }
                    onChange={(e) => {
                      clearPreset();
                      setLengthInput(e.target.value);
                    }}
                    style={{ flex: '1 1 8rem', minWidth: 0 }}
                  />
                </div>
                <span className="meta">
                  {fillTemplate(ui.lengthHint, {
                    min: formatNumber(lang, MIN_LENGTH),
                    max: formatNumber(lang, MAX_LENGTH),
                  })}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.55rem', minWidth: 0 }}>
                <span className="meta">{ui.classesHeading}</span>
                {[
                  {
                    id: 'upper',
                    checked: useUpper,
                    setChecked: setUseUpper,
                    label: ui.classUpper,
                    minVal: minUpperInput,
                    setMinVal: setMinUpperInput,
                  },
                  {
                    id: 'lower',
                    checked: useLower,
                    setChecked: setUseLower,
                    label: ui.classLower,
                    minVal: minLowerInput,
                    setMinVal: setMinLowerInput,
                  },
                  {
                    id: 'digits',
                    checked: useDigits,
                    setChecked: setUseDigits,
                    label: ui.classDigits,
                    minVal: minDigitsInput,
                    setMinVal: setMinDigitsInput,
                  },
                  {
                    id: 'symbols',
                    checked: useSymbols,
                    setChecked: setUseSymbols,
                    label: ui.classSymbols,
                    minVal: minSymbolsInput,
                    setMinVal: setMinSymbolsInput,
                  },
                ].map((cls) => (
                  <div
                    key={cls.id}
                    className="row"
                    style={{
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                    }}
                  >
                    <label
                      className="row"
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.45rem',
                        cursor: 'pointer',
                        flex: '1 1 9rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={cls.checked}
                        onChange={(e) => {
                          clearPreset();
                          cls.setChecked(e.target.checked);
                        }}
                      />
                      <span>{cls.label}</span>
                    </label>
                    <label
                      className="row"
                      style={{ gap: '0.35rem', justifyContent: 'flex-end' }}
                    >
                      <span className="meta">{ui.minLabel}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        dir="ltr"
                        aria-label={`${cls.label} ${ui.minLabel}`}
                        min={0}
                        max={MAX_LENGTH}
                        step={1}
                        disabled={!cls.checked}
                        value={cls.minVal}
                        onChange={(e) => {
                          clearPreset();
                          cls.setMinVal(e.target.value);
                        }}
                        style={{ width: '4.5rem' }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'pattern' && (
            <div className="stack" style={{ gap: '0.6rem', minWidth: 0 }}>
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="bpg-pattern">{ui.patternLabel}</label>
                <input
                  id="bpg-pattern"
                  type="text"
                  dir="ltr"
                  maxLength={MAX_PATTERN_LEN + 8}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={ui.patternPlaceholder}
                  value={patternInput}
                  onChange={(e) => {
                    clearPreset();
                    setPatternInput(e.target.value);
                  }}
                />
              </div>
              <div className="panel stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <span className="meta">{ui.patternLegendHeading}</span>
                <div
                  className="meta"
                  dir="ltr"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: '0.25rem 0.6rem',
                  }}
                >
                  <span>{ui.patternLegendA}</span>
                  <span>{ui.patternLegenda}</span>
                  <span>{ui.patternLegend9}</span>
                  <span>{ui.patternLegendBang}</span>
                  <span>{ui.patternLegendX}</span>
                  <span>{ui.patternLegendc}</span>
                  <span>{ui.patternLegendv}</span>
                </div>
                <span className="meta">{ui.patternLegendEscape}</span>
              </div>
            </div>
          )}

          {mode === 'pronounceable' && (
            <div className="stack" style={{ gap: '0.65rem', minWidth: 0 }}>
              <div className="pair">
                <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                  <label htmlFor="bpg-syllables">
                    {ui.syllableCountLabel}
                  </label>
                  <input
                    id="bpg-syllables"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    min={MIN_SYLLABLE_COUNT}
                    max={MAX_SYLLABLE_COUNT}
                    step={1}
                    value={syllableCountInput}
                    onChange={(e) => {
                      clearPreset();
                      setSyllableCountInput(e.target.value);
                    }}
                  />
                  <span className="meta">
                    {fillTemplate(ui.syllableCountHint, {
                      min: formatNumber(lang, MIN_SYLLABLE_COUNT),
                      max: formatNumber(lang, MAX_SYLLABLE_COUNT),
                    })}
                  </span>
                </div>

                <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                  <label htmlFor="bpg-append-digits">
                    {ui.appendDigitsLabel}
                  </label>
                  <input
                    id="bpg-append-digits"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    min={0}
                    max={MAX_APPEND_DIGITS}
                    step={1}
                    value={appendDigitsInput}
                    onChange={(e) => {
                      clearPreset();
                      setAppendDigitsInput(e.target.value);
                    }}
                  />
                  <span className="meta">
                    {fillTemplate(ui.appendDigitsHint, {
                      max: formatNumber(lang, MAX_APPEND_DIGITS),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                  <label htmlFor="bpg-separator">{ui.separatorLabel}</label>
                  <select
                    id="bpg-separator"
                    value={separator}
                    onChange={(e) => {
                      clearPreset();
                      setSeparator(e.target.value as PronounceableSeparator);
                    }}
                  >
                    {PRONOUNCEABLE_SEPARATORS.map((sep) => (
                      <option key={sep || 'none'} value={sep}>
                        {getSeparatorLabel(sep, ui)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                  <label htmlFor="bpg-capitalize">{ui.capitalizeLabel}</label>
                  <select
                    id="bpg-capitalize"
                    value={capitalizeMode}
                    onChange={(e) => {
                      clearPreset();
                      setCapitalizeMode(e.target.value as CapitalizeMode);
                    }}
                  >
                    {CAPITALIZE_MODES.map((cap) => (
                      <option key={cap} value={cap}>
                        {getCapitalizeLabel(cap, ui)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.5rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={appendSymbol}
                  onChange={(e) => {
                    clearPreset();
                    setAppendSymbol(e.target.checked);
                  }}
                />
                <span>{ui.appendSymbolLabel}</span>
              </label>
            </div>
          )}

          <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <label htmlFor="bpg-custom-symbols">{ui.customSymbolsLabel}</label>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clearPreset();
                  setCustomSymbols(DEFAULT_SYMBOLS);
                }}
              >
                {ui.resetSymbols}
              </button>
            </div>
            <input
              id="bpg-custom-symbols"
              type="text"
              dir="ltr"
              maxLength={MAX_CUSTOM_SYMBOLS_LEN + 8}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={customSymbols}
              onChange={(e) => {
                clearPreset();
                setCustomSymbols(e.target.value);
              }}
            />
            <span className="meta">
              {fillTemplate(ui.customSymbolsHint, {
                max: formatNumber(lang, MAX_CUSTOM_SYMBOLS_LEN),
              })}
            </span>
          </div>

          <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
            <span className="meta">{ui.exclusionsHeading}</span>
            <label
              className="row"
              style={{
                justifyContent: 'flex-start',
                gap: '0.5rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={excludeAmbiguous}
                onChange={(e) => {
                  clearPreset();
                  setExcludeAmbiguous(e.target.checked);
                }}
              />
              <span>{ui.excludeAmbiguous}</span>
            </label>
            <label
              className="row"
              style={{
                justifyContent: 'flex-start',
                gap: '0.5rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={excludeBrackets}
                onChange={(e) => {
                  clearPreset();
                  setExcludeBrackets(e.target.checked);
                }}
              />
              <span>{ui.excludeBrackets}</span>
            </label>
          </div>

          <div className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
            <h3>{ui.batchHeading}</h3>
            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <label htmlFor="bpg-batch-count">{ui.batchCountLabel}</label>
              <input
                id="bpg-batch-count"
                type="number"
                inputMode="numeric"
                dir="ltr"
                min={MIN_BATCH}
                max={MAX_BATCH}
                step={1}
                value={batchCountInput}
                onChange={(e) => {
                  clearPreset();
                  setBatchCountInput(e.target.value);
                }}
              />
              <span className="meta">
                {fillTemplate(ui.batchCountHint, {
                  min: formatNumber(lang, MIN_BATCH),
                  max: formatNumber(lang, MAX_BATCH),
                })}
              </span>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label htmlFor="bpg-prefix">{ui.prefixLabel}</label>
                <input
                  id="bpg-prefix"
                  type="text"
                  dir="ltr"
                  maxLength={MAX_PREFIX_SUFFIX_LEN + 4}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ui.prefixSuffixPlaceholder}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                />
              </div>
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label htmlFor="bpg-suffix">{ui.suffixLabel}</label>
                <input
                  id="bpg-suffix"
                  type="text"
                  dir="ltr"
                  maxLength={MAX_PREFIX_SUFFIX_LEN + 4}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ui.prefixSuffixPlaceholder}
                  value={suffix}
                  onChange={(e) => setSuffix(e.target.value)}
                />
              </div>
            </div>

            <label
              className="row"
              style={{
                justifyContent: 'flex-start',
                gap: '0.5rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={numbered}
                onChange={(e) => setNumbered(e.target.checked)}
              />
              <span>{ui.numberedLabel}</span>
            </label>

            {numbered && (
              <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="bpg-label-prefix">
                    {ui.labelPrefixLabel}
                  </label>
                  <input
                    id="bpg-label-prefix"
                    type="text"
                    dir="ltr"
                    maxLength={MAX_LABEL_PREFIX_LEN + 4}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={ui.labelPrefixPlaceholder}
                    value={labelPrefix}
                    onChange={(e) => setLabelPrefix(e.target.value)}
                  />
                </div>
                <label
                  className="row"
                  style={{
                    justifyContent: 'flex-start',
                    gap: '0.5rem',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={includeLabelsInExport}
                    onChange={(e) => setIncludeLabelsInExport(e.target.checked)}
                  />
                  <span>{ui.includeLabelsInExport}</span>
                </label>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => setRegenTick((t) => t + 1)}
              >
                <IconRefresh size={18} aria-hidden />
                {ui.regenerate}
              </button>
            </div>
          </div>
        </div>

        <div
          id="bpg-output-panel"
          role="tabpanel"
          aria-labelledby={`bpg-tab-${mode}`}
          className="panel stack"
          aria-live="polite"
          style={{ minWidth: 0 }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.outputHeading}</h2>
            <span className="meta">
              {isCryptoLive ? ui.cryptoSourceLive : ui.cryptoSourcePreview}
            </span>
          </div>

          {!result.ok ? (
            <div
              role="alert"
              className="panel row"
              style={{
                gap: '0.5rem',
                alignItems: 'flex-start',
                borderInlineStart: '4px solid var(--risk, #c62828)',
              }}
            >
              <IconAlertTriangle
                size={18}
                aria-hidden
                style={{ flexShrink: 0, marginTop: '0.1rem' }}
              />
              <span>{activeError}</span>
            </div>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <span className="meta">
                  {fillTemplate(ui.batchReadyCount, {
                    count: formatNumber(lang, result.items.length),
                  })}
                </span>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <Copy text={copyNewlineText} common={common}>
                  {ui.copyAllLines}
                </Copy>
                <Copy text={copyCommaText} common={common}>
                  {ui.copyAllComma}
                </Copy>
                <Download
                  common={common}
                  text={txtExport}
                  name={ui.downloadTxtName}
                  type="text/plain"
                />
                <Download
                  common={common}
                  text={csvExport}
                  name={ui.downloadCsvName}
                  type="text/csv"
                />
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {ui.csvSafetyNote}
              </p>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      {numbered && <th>{ui.colLabel}</th>}
                      <th>{ui.colPassword}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleItems.map((item) => (
                      <tr key={`${item.index}-${item.raw}`}>
                        <td dir="ltr">{formatNumber(lang, item.index)}</td>
                        {numbered && <td dir="ltr">{item.label}</td>}
                        <td style={{ minWidth: 0 }}>
                          <code
                            className="output"
                            dir="ltr"
                            style={{
                              display: 'block',
                              margin: 0,
                              wordBreak: 'break-all',
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {item.raw}
                          </code>
                        </td>
                        <td>
                          <Copy text={item.raw} common={common}>
                            {ui.copyRow}
                          </Copy>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {items.length > INITIAL_PREVIEW_LIMIT && !showAllRows && (
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span className="meta">
                    {fillTemplate(ui.showFirstRows, {
                      shown: formatNumber(lang, visibleItems.length),
                      total: formatNumber(lang, items.length),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setShowAllRows(true)}
                  >
                    {fillTemplate(ui.showAllRows, {
                      count: formatNumber(lang, items.length),
                    })}
                  </button>
                </div>
              )}

              <hr style={{ width: '100%', opacity: 0.2, margin: '0.25rem 0' }} />

              <h2>{ui.auditHeading}</h2>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span className="meta">{ui.strengthLabel}</span>
                  <strong style={{ color: TIER_COLORS[result.entropy.tier] }}>
                    {getTierLabel(result.entropy.tier, ui)}
                  </strong>
                </div>
                <div
                  role="progressbar"
                  aria-label={ui.strengthLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={TIER_PERCENT[result.entropy.tier]}
                  aria-valuetext={`${getTierLabel(result.entropy.tier, ui)} (${formatNumber(lang, result.entropy.entropyBits, { maximumFractionDigits: 1 })} ${ui.bitsUnit})`}
                  style={{
                    height: '10px',
                    borderRadius: '999px',
                    background: 'rgba(127, 127, 127, 0.22)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${TIER_PERCENT[result.entropy.tier]}%`,
                      height: '100%',
                      background: TIER_COLORS[result.entropy.tier],
                      transition: 'width 160ms ease, background-color 160ms ease',
                    }}
                  />
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.entropyLabel}</span>
                  <strong style={{ color: TIER_COLORS[result.entropy.tier] }}>
                    {formatNumber(lang, result.entropy.entropyBits, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.bitsUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.keyspaceLabel}</span>
                  <strong dir="ltr">{result.entropy.keyspaceLabel}</strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.poolSizeLabel}</span>
                  <strong dir="ltr">
                    {formatNumber(lang, result.entropy.poolSize)}{' '}
                    {ui.charsUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.lengthStatLabel}</span>
                  <strong dir="ltr">
                    {formatNumber(lang, result.entropy.sampleLength)}{' '}
                    {ui.charsUnit}
                  </strong>
                </div>
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {fillTemplate(ui.constrainedNote, {
                  exact: formatNumber(lang, result.entropy.entropyBits, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                  naive: formatNumber(lang, result.entropy.naivePoolEntropyBits, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                })}
              </p>

              <p className="meta" style={{ margin: 0 }}>
                {fillTemplate(ui.rejectionAuditNote, {
                  drawn: formatNumber(lang, result.audit.drawn),
                  rejected: formatNumber(lang, result.audit.rejected),
                  retries: formatNumber(lang, result.audit.duplicateRetries),
                })}
              </p>

              <EntropyComparisonChart
                currentBits={result.entropy.entropyBits}
                tier={result.entropy.tier}
                baselines={result.entropy.baselines}
                lang={lang}
                ui={ui}
              />

              <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
                <h3>{ui.scenariosHeading}</h3>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.scenariosNote}
                </p>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colScenario}</th>
                        <th>{ui.colSpeed}</th>
                        <th>{ui.colCrackTime}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.entropy.scenarios.map((scenario) => {
                        const meta = getScenarioMeta(scenario.id, ui);
                        const durationText = formatDurationFromLog10(
                          scenario.log10Seconds,
                          durationLabels,
                          (value: number, maxDigits: number = 1) =>
                            formatNumber(lang, value, {
                              maximumFractionDigits: maxDigits,
                            }),
                        );
                        return (
                          <tr key={scenario.id}>
                            <td>
                              <strong>{meta.label}</strong>
                              <div className="meta">{meta.desc}</div>
                            </td>
                            <td dir="ltr">
                              {formatNumber(lang, scenario.guessesPerSecond)}
                            </td>
                            <td>
                              <strong>{durationText}</strong>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
