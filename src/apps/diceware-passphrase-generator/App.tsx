import { useEffect, useMemo, useState } from 'react';
import {
  IconDice5,
  IconRefresh,
  IconShieldLock,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BITS_PER_WORD,
  CAPITALIZATION_OPTIONS,
  DEFAULT_BATCH_COUNT,
  DEFAULT_CAPITALIZATION,
  DEFAULT_SEPARATOR,
  DEFAULT_WORD_COUNT,
  DIGIT_ENTROPY_BITS,
  MAX_BATCH_COUNT,
  MAX_WORD_COUNT,
  MIN_BATCH_COUNT,
  MIN_WORD_COUNT,
  SAMPLE_MANUAL_ROLLS,
  SEPARATOR_OPTIONS,
  SYMBOL_ENTROPY_BITS,
  WORDLIST_SIZE,
  formatDurationFromLog10,
  generatePassphrases,
  parseManualDiceInput,
  type CapitalizationMode,
  type DicewareErrorCode,
  type DurationLabels,
  type GenerateResult,
  type ScenarioId,
  type SeparatorOption,
  type StrengthTier,
} from './diceware';

type AppMode = 'generate' | 'manual';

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
  strong: 82,
  'very-strong': 100,
};

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function parseStrictInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

function getSeparatorLabel(
  sep: SeparatorOption,
  ui: Record<string, string>,
): string {
  switch (sep) {
    case '-':
      return ui.sepHyphen;
    case ' ':
      return ui.sepSpace;
    case '_':
      return ui.sepUnderscore;
    case '.':
      return ui.sepDot;
    case '/':
      return ui.sepSlash;
    case '':
      return ui.sepNone;
    default:
      return ui.sepHyphen;
  }
}

function getCapitalizationLabel(
  cap: CapitalizationMode,
  ui: Record<string, string>,
): string {
  switch (cap) {
    case 'lower':
      return ui.capLower;
    case 'title':
      return ui.capTitle;
    case 'upper':
      return ui.capUpper;
    case 'random-upper':
      return ui.capRandomUpper;
    default:
      return ui.capLower;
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

function getScenarioMeta(
  id: ScenarioId,
  ui: Record<string, string>,
): { title: string; desc: string } {
  switch (id) {
    case 'online-throttled':
      return {
        title: ui.scenarioOnlineThrottled,
        desc: ui.scenarioOnlineThrottledDesc,
      };
    case 'slow-kdf-gpu':
      return {
        title: ui.scenarioSlowKdfGpu,
        desc: ui.scenarioSlowKdfGpuDesc,
      };
    case 'fast-gpu-farm':
      return {
        title: ui.scenarioFastGpuFarm,
        desc: ui.scenarioFastGpuFarmDesc,
      };
    case 'nation-state':
      return {
        title: ui.scenarioNationState,
        desc: ui.scenarioNationStateDesc,
      };
    default:
      return {
        title: ui.scenarioSlowKdfGpu,
        desc: ui.scenarioSlowKdfGpuDesc,
      };
  }
}

function getErrorMessage(
  code: DicewareErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'invalid-word-count':
      return fillTemplate(ui.errorInvalidWordCount, {
        min: formatNumber(lang, MIN_WORD_COUNT),
        max: formatNumber(lang, MAX_WORD_COUNT),
      });
    case 'invalid-batch-count':
      return fillTemplate(ui.errorInvalidBatchCount, {
        min: formatNumber(lang, MIN_BATCH_COUNT),
        max: formatNumber(lang, MAX_BATCH_COUNT),
      });
    case 'invalid-separator':
      return ui.errorInvalidSeparator;
    case 'invalid-capitalization':
      return ui.errorInvalidCapitalization;
    case 'invalid-dice-roll':
      return ui.errorInvalidDiceRoll;
    case 'rng-unavailable':
      return ui.errorRngUnavailable;
    case 'rng-failed':
      return ui.errorRngFailed;
    default:
      return ui.errorRngFailed;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<AppMode>('generate');
  const [wordCountInput, setWordCountInput] = useState<string>(
    String(DEFAULT_WORD_COUNT),
  );
  const [batchCountInput, setBatchCountInput] = useState<string>(
    String(DEFAULT_BATCH_COUNT),
  );
  const [separator, setSeparator] = useState<SeparatorOption>(DEFAULT_SEPARATOR);
  const [capitalization, setCapitalization] = useState<CapitalizationMode>(
    DEFAULT_CAPITALIZATION,
  );
  const [includeDigit, setIncludeDigit] = useState<boolean>(false);
  const [includeSymbol, setIncludeSymbol] = useState<boolean>(false);
  const [regenTick, setRegenTick] = useState<number>(0);
  const [genResult, setGenResult] = useState<GenerateResult | null>(null);
  const [manualInput, setManualInput] = useState<string>('');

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

  useEffect(() => {
    const res = generatePassphrases({
      wordCount: parseStrictInt(wordCountInput),
      batchCount: parseStrictInt(batchCountInput),
      separator,
      capitalization,
      includeDigit,
      includeSymbol,
    });
    setGenResult(res);
  }, [
    wordCountInput,
    batchCountInput,
    separator,
    capitalization,
    includeDigit,
    includeSymbol,
    regenTick,
  ]);

  const manualResult = useMemo(
    () => parseManualDiceInput(manualInput, separator, capitalization),
    [manualInput, separator, capitalization],
  );

  const batchText =
    genResult && genResult.ok
      ? genResult.passphrases.map((item) => item.passphrase).join('\n')
      : '';

  const genErrorText =
    genResult && !genResult.ok
      ? getErrorMessage(genResult.error, ui, lang)
      : '';

  const manualErrorText = !manualResult.ok
    ? getErrorMessage(manualResult.error, ui, lang)
    : '';

  const renderStrengthAndStats = (
    entropyBits: number,
    wordCount: number,
    keyspacePow10Label: string,
    charLengthText: string,
    tier: StrengthTier,
    wordBits: number,
    randomUpperBits: number,
    digitBits: number,
    symbolBits: number,
    effLongWordsEquivalent: number,
    effLongBitsAtSameWordCount: number,
    scenarios: {
      id: ScenarioId;
      guessesPerSecond: number;
      log10Seconds: number;
    }[],
  ) => {
    const tierColor = TIER_COLORS[tier];
    const tierLabel = getTierLabel(tier, ui);
    const pct = TIER_PERCENT[tier];

    return (
      <>
        <div className="stack" style={{ gap: '0.35rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">{ui.strengthLabel}</span>
            <strong style={{ color: tierColor }}>{tierLabel}</strong>
          </div>
          <div
            role="progressbar"
            aria-label={ui.strengthLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-valuetext={`${tierLabel} (${formatNumber(lang, entropyBits, { maximumFractionDigits: 1 })} ${ui.bitsUnit})`}
            style={{
              height: '10px',
              borderRadius: '999px',
              background: 'rgba(127, 127, 127, 0.22)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: tierColor,
                transition: 'width 160ms ease, background-color 160ms ease',
              }}
            />
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <span className="meta">{ui.entropyLabel}</span>
            <strong style={{ color: tierColor }}>
              {formatNumber(lang, entropyBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              {ui.bitsUnit}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.wordlistSizeLabel}</span>
            <strong>
              {fillTemplate(ui.wordlistSizeValue, {
                size: formatNumber(lang, WORDLIST_SIZE),
              })}
            </strong>
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <span className="meta">{ui.keyspaceLabel}</span>
            <strong dir="ltr">{keyspacePow10Label}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.lengthLabel}</span>
            <strong>{charLengthText}</strong>
          </div>
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {fillTemplate(ui.bitsPerWordNote, {
            bitsPerWord: formatNumber(lang, BITS_PER_WORD, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            tier: tierLabel,
          })}
        </p>

        {wordCount > 0 && (
          <p className="meta" style={{ margin: 0 }}>
            {fillTemplate(ui.entropyBreakdownNote, {
              wordBits: formatNumber(lang, wordBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }),
              upperBits: formatNumber(lang, randomUpperBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }),
              digitBits: formatNumber(lang, digitBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }),
              symbolBits: formatNumber(lang, symbolBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }),
              total: formatNumber(lang, entropyBits, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }),
            })}
          </p>
        )}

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
                {scenarios.map((scenario) => {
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
                        <strong>{meta.title}</strong>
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

        {wordCount > 0 && (
          <div
            className="panel stack"
            style={{ gap: '0.35rem', minWidth: 0 }}
          >
            <h3>{ui.comparisonHeading}</h3>
            <p className="meta" style={{ margin: 0 }}>
              {fillTemplate(ui.comparisonBody, {
                wordCount: formatNumber(lang, wordCount),
                totalBits: formatNumber(lang, entropyBits, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }),
                effEq: formatNumber(lang, effLongWordsEquivalent, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }),
                effSameBits: formatNumber(lang, effLongBitsAtSameWordCount, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }),
              })}
            </p>
          </div>
        )}
      </>
    );
  };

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
        <span className="meta" id="dw-mode-label">
          {ui.modeLabel}
        </span>
        <div
          role="tablist"
          aria-labelledby="dw-mode-label"
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <button
            type="button"
            role="tab"
            id="dw-tab-generate"
            aria-selected={mode === 'generate'}
            aria-controls="dw-output-panel"
            className={mode === 'generate' ? 'btn primary' : 'btn'}
            onClick={() => setMode('generate')}
          >
            <IconShieldLock size={17} aria-hidden />
            {ui.modeGenerate}
          </button>
          <button
            type="button"
            role="tab"
            id="dw-tab-manual"
            aria-selected={mode === 'manual'}
            aria-controls="dw-output-panel"
            className={mode === 'manual' ? 'btn primary' : 'btn'}
            onClick={() => setMode('manual')}
          >
            <IconDice5 size={17} aria-hidden />
            {ui.modeManual}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="stack" style={{ minWidth: 0 }}>
          <h2>
            {mode === 'generate' ? ui.controlsHeading : ui.manualHeading}
          </h2>

          {mode === 'generate' ? (
            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="dw-word-count">{ui.wordCountLabel}</label>
                <input
                  id="dw-word-count"
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_WORD_COUNT}
                  max={MAX_WORD_COUNT}
                  step={1}
                  value={wordCountInput}
                  onChange={(e) => setWordCountInput(e.target.value)}
                />
                <span className="meta">
                  {fillTemplate(ui.wordCountHint, {
                    min: formatNumber(lang, MIN_WORD_COUNT),
                    max: formatNumber(lang, MAX_WORD_COUNT),
                  })}
                </span>
              </div>

              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="dw-batch-count">{ui.batchCountLabel}</label>
                <input
                  id="dw-batch-count"
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_BATCH_COUNT}
                  max={MAX_BATCH_COUNT}
                  step={1}
                  value={batchCountInput}
                  onChange={(e) => setBatchCountInput(e.target.value)}
                />
                <span className="meta">
                  {fillTemplate(ui.batchCountHint, {
                    min: formatNumber(lang, MIN_BATCH_COUNT),
                    max: formatNumber(lang, MAX_BATCH_COUNT),
                  })}
                </span>
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
              <label htmlFor="dw-manual-input">{ui.manualInputLabel}</label>
              <textarea
                id="dw-manual-input"
                dir="ltr"
                rows={4}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.manualInputPlaceholder}
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
              />
              <span className="meta">{ui.manualInputHint}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setManualInput(SAMPLE_MANUAL_ROLLS)}
                >
                  <IconDice5 size={17} aria-hidden />
                  {ui.loadSampleRolls}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!manualInput}
                  onClick={() => setManualInput('')}
                >
                  <IconTrash size={17} aria-hidden />
                  {ui.clearRolls}
                </button>
              </div>
            </div>
          )}

          <div className="pair">
            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <label htmlFor="dw-separator">{ui.separatorLabel}</label>
              <select
                id="dw-separator"
                value={separator}
                onChange={(e) =>
                  setSeparator(e.target.value as SeparatorOption)
                }
              >
                {SEPARATOR_OPTIONS.map((sep) => (
                  <option key={sep || 'none'} value={sep}>
                    {getSeparatorLabel(sep, ui)}
                  </option>
                ))}
              </select>
            </div>

            <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <label htmlFor="dw-capitalization">
                {ui.capitalizationLabel}
              </label>
              <select
                id="dw-capitalization"
                value={capitalization}
                onChange={(e) =>
                  setCapitalization(e.target.value as CapitalizationMode)
                }
              >
                {CAPITALIZATION_OPTIONS.filter(
                  (cap) => mode === 'generate' || cap !== 'random-upper',
                ).map((cap) => (
                  <option key={cap} value={cap}>
                    {getCapitalizationLabel(cap, ui)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mode === 'generate' && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.extrasLabel}</span>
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
                  checked={includeDigit}
                  onChange={(e) => setIncludeDigit(e.target.checked)}
                />
                <span>
                  {fillTemplate(ui.includeDigitLabel, {
                    bits: formatNumber(lang, DIGIT_ENTROPY_BITS, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </span>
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
                  checked={includeSymbol}
                  onChange={(e) => setIncludeSymbol(e.target.checked)}
                />
                <span>
                  {fillTemplate(ui.includeSymbolLabel, {
                    bits: formatNumber(lang, SYMBOL_ENTROPY_BITS, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </span>
              </label>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setRegenTick((tick) => tick + 1)}
                >
                  <IconRefresh size={18} aria-hidden />
                  {ui.regenerate}
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          id="dw-output-panel"
          role="tabpanel"
          aria-labelledby={
            mode === 'generate' ? 'dw-tab-generate' : 'dw-tab-manual'
          }
          className="panel stack"
          aria-live="polite"
          style={{ minWidth: 0 }}
        >
          {mode === 'generate' ? (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2>{ui.outputHeading}</h2>
                {genResult && genResult.ok && (
                  <span className="meta">
                    {fillTemplate(ui.passphrasesReady, {
                      count: formatNumber(lang, genResult.passphrases.length),
                    })}
                  </span>
                )}
              </div>

              {!genResult ? (
                <p className="meta">{ui.generatingPlaceholder}</p>
              ) : !genResult.ok ? (
                <p role="alert">{genErrorText}</p>
              ) : (
                <>
                  <div className="stack" style={{ gap: '0.6rem' }}>
                    {genResult.passphrases.map((item, idx) => (
                      <div
                        key={`${idx}-${item.passphrase}`}
                        className="panel stack"
                        style={{ gap: '0.4rem', minWidth: 0 }}
                      >
                        <div
                          className="row"
                          style={{
                            gap: '0.5rem',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                          }}
                        >
                          <code
                            className="output"
                            dir="ltr"
                            style={{
                              flex: '1 1 12rem',
                              minWidth: 0,
                              wordBreak: 'break-word',
                              overflowWrap: 'anywhere',
                              margin: 0,
                            }}
                          >
                            {item.passphrase}
                          </code>
                          <Copy text={item.passphrase} common={common}>
                            {ui.copySingle}
                          </Copy>
                        </div>
                        <div
                          className="meta"
                          dir="ltr"
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '0.35rem 0.65rem',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <span>{ui.diceRollsLabel}</span>
                          {item.words.map((word, wi) => (
                            <span key={`${wi}-${word.rollCode}`}>
                              <strong>{word.rollCode}</strong>:{' '}
                              {word.formattedWord}
                              {word.isRandomUpper
                                ? ` (${ui.randomUpperTag})`
                                : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <Copy text={batchText} common={common}>
                      {fillTemplate(ui.copyBatch, {
                        count: formatNumber(lang, genResult.passphrases.length),
                      })}
                    </Copy>
                    <Download
                      common={common}
                      text={batchText}
                      name={ui.downloadFilename}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setRegenTick((tick) => tick + 1)}
                    >
                      <IconRefresh size={18} aria-hidden />
                      {ui.regenerate}
                    </button>
                  </div>

                  <p className="meta" style={{ margin: 0 }}>
                    {fillTemplate(ui.rejectedBadge, {
                      drawn: formatNumber(lang, genResult.totalSamplesDrawn),
                      rejected: formatNumber(lang, genResult.rejectedSamples),
                    })}
                  </p>

                  {renderStrengthAndStats(
                    genResult.entropy.totalBits,
                    genResult.entropy.wordCount,
                    genResult.entropy.keyspacePow10Label,
                    genResult.minLength === genResult.maxLength
                      ? `${formatNumber(lang, genResult.minLength)} ${ui.charsUnit}`
                      : `${formatNumber(lang, genResult.minLength)}–${formatNumber(lang, genResult.maxLength)} ${ui.charsUnit}`,
                    genResult.entropy.strengthTier,
                    genResult.entropy.wordBits,
                    genResult.entropy.randomUpperBits,
                    genResult.entropy.digitBits,
                    genResult.entropy.symbolBits,
                    genResult.entropy.effLongWordsEquivalent,
                    genResult.entropy.effLongBitsAtSameWordCount,
                    genResult.scenarios,
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <h2>{ui.manualOutputHeading}</h2>

              {!manualResult.ok ? (
                <p role="alert">{manualErrorText}</p>
              ) : (
                <>
                  {manualResult.invalidTokens.length > 0 && (
                    <p role="alert" style={{ margin: 0 }}>
                      {fillTemplate(ui.manualInvalidAlert, {
                        tokens: manualResult.invalidTokens.join(', '),
                      })}
                    </p>
                  )}

                  {manualResult.validCount === 0 ? (
                    <p className="meta">{ui.manualEmptyState}</p>
                  ) : (
                    <>
                      <code
                        className="output"
                        dir="ltr"
                        style={{
                          wordBreak: 'break-word',
                          overflowWrap: 'anywhere',
                          margin: 0,
                        }}
                      >
                        {manualResult.passphrase}
                      </code>

                      <div className="actions" style={{ flexWrap: 'wrap' }}>
                        <Copy text={manualResult.passphrase} common={common} />
                        <Download
                          common={common}
                          text={manualResult.passphrase}
                          name={ui.downloadFilename}
                        />
                      </div>

                      {renderStrengthAndStats(
                        manualResult.entropy.totalBits,
                        manualResult.entropy.wordCount,
                        manualResult.entropy.keyspacePow10Label,
                        `${formatNumber(lang, manualResult.charLength)} ${ui.charsUnit}`,
                        manualResult.entropy.strengthTier,
                        manualResult.entropy.wordBits,
                        manualResult.entropy.randomUpperBits,
                        manualResult.entropy.digitBits,
                        manualResult.entropy.symbolBits,
                        manualResult.entropy.effLongWordsEquivalent,
                        manualResult.entropy.effLongBitsAtSameWordCount,
                        manualResult.scenarios,
                      )}
                    </>
                  )}

                  {manualResult.entries.length > 0 && (
                    <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
                      <h3>{ui.manualTableHeading}</h3>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>{ui.colRollCode}</th>
                              <th>{ui.colWord}</th>
                              <th>{ui.colIndex}</th>
                              <th>{ui.colStatus}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {manualResult.entries.map((entry, idx) => (
                              <tr key={`${idx}-${entry.token}`}>
                                <td dir="ltr">
                                  <strong>{entry.token}</strong>
                                </td>
                                <td dir="ltr">
                                  {entry.formattedWord ?? '—'}
                                </td>
                                <td dir="ltr">
                                  {entry.index !== null
                                    ? formatNumber(lang, entry.index)
                                    : '—'}
                                </td>
                                <td>
                                  {entry.valid ? ui.statusValid : ui.statusInvalid}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
