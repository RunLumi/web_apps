import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  FORMAT_IDS,
  LENGTH_IDS,
  MAX_SEED,
  THEME_IDS,
  UNIT_BOUNDS,
  UNIT_IDS,
  generateLorem,
  parseSeedInput,
  randomSeed,
  type LengthPreset,
  type LoremError,
  type LoremResult,
  type OutputFormat,
  type ThemeId,
  type Unit,
} from './lorem';

function getThemeLabel(ui: Record<string, string>, theme: ThemeId): string {
  switch (theme) {
    case 'latin':
      return ui.themeLatin;
    case 'saas':
      return ui.themeSaas;
    case 'coffee':
      return ui.themeCoffee;
    case 'startup':
      return ui.themeStartup;
    case 'editorial':
      return ui.themeEditorial;
    case 'vietnamese':
      return ui.themeVietnamese;
    default:
      return ui.themeLatin;
  }
}

function getUnitLabel(ui: Record<string, string>, unit: Unit): string {
  switch (unit) {
    case 'paragraphs':
      return ui.unitParagraphs;
    case 'sentences':
      return ui.unitSentences;
    case 'words':
      return ui.unitWords;
    case 'list':
      return ui.unitList;
    default:
      return ui.unitParagraphs;
  }
}

function getLengthLabel(ui: Record<string, string>, length: LengthPreset): string {
  switch (length) {
    case 'short':
      return ui.lengthShort;
    case 'medium':
      return ui.lengthMedium;
    case 'long':
      return ui.lengthLong;
    default:
      return ui.lengthMedium;
  }
}

function getFormatLabel(ui: Record<string, string>, format: OutputFormat): string {
  switch (format) {
    case 'plain':
      return ui.formatPlain;
    case 'html':
      return ui.formatHtml;
    case 'markdown':
      return ui.formatMarkdown;
    default:
      return ui.formatPlain;
  }
}

function getErrorMessage(
  ui: Record<string, string>,
  error: LoremError,
  unit: Unit,
  lang: AppProps['lang'],
): string {
  if (error === 'invalid-amount') {
    const bounds = UNIT_BOUNDS[unit];
    return ui.errorAmount
      .replace('{min}', formatNumber(lang, bounds.min))
      .replace('{max}', formatNumber(lang, bounds.max));
  }
  if (error === 'invalid-seed') {
    return ui.errorSeed.replace('{max}', formatNumber(lang, MAX_SEED));
  }
  return ui.errorGeneric;
}

function formatReadingTime(
  ui: Record<string, string>,
  lang: AppProps['lang'],
  seconds: number,
): string {
  if (seconds < 60) {
    return ui.readingSeconds.replace('{s}', formatNumber(lang, seconds));
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) {
    return ui.readingMinutes.replace('{m}', formatNumber(lang, mins));
  }
  return ui.readingMinutesSeconds
    .replace('{m}', formatNumber(lang, mins))
    .replace('{s}', formatNumber(lang, rem));
}

export default function App({ lang, ui, common }: AppProps) {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_OPTIONS.theme);
  const [unit, setUnit] = useState<Unit>(DEFAULT_OPTIONS.unit);
  const [amountInput, setAmountInput] = useState<string>(String(DEFAULT_OPTIONS.amount));
  const [length, setLength] = useState<LengthPreset>(DEFAULT_OPTIONS.length);
  const [format, setFormat] = useState<OutputFormat>(DEFAULT_OPTIONS.format);
  const [startWithClassic, setStartWithClassic] = useState<boolean>(DEFAULT_OPTIONS.startWithClassic);
  const [includeSubheadings, setIncludeSubheadings] = useState<boolean>(
    DEFAULT_OPTIONS.includeSubheadings,
  );
  const [seedInput, setSeedInput] = useState<string>(String(DEFAULT_OPTIONS.seed));

  const bounds = UNIT_BOUNDS[unit];
  const parsedAmountNumber = Number(amountInput);
  const clampedSliderValue = Number.isFinite(parsedAmountNumber)
    ? Math.min(bounds.max, Math.max(bounds.min, Math.round(parsedAmountNumber)))
    : bounds.defaultAmount;

  const result = useMemo<LoremResult>(() => {
    const trimmedAmount = amountInput.trim();
    const amount = /^\d+$/u.test(trimmedAmount) ? Number(trimmedAmount) : Number.NaN;
    const parsedSeed = parseSeedInput(seedInput);
    if (!parsedSeed.ok) {
      return { ok: false, error: 'invalid-seed' };
    }
    return generateLorem({
      theme,
      unit,
      amount,
      length,
      format,
      startWithClassic,
      includeSubheadings,
      seed: parsedSeed.seed,
    });
  }, [theme, unit, amountInput, length, format, startWithClassic, includeSubheadings, seedInput]);

  const handleUnitChange = (nextUnit: Unit) => {
    setUnit(nextUnit);
    const nextBounds = UNIT_BOUNDS[nextUnit];
    const current = Number(amountInput);
    if (!Number.isInteger(current) || current < nextBounds.min || current > nextBounds.max) {
      setAmountInput(String(nextBounds.defaultAmount));
    }
  };

  const handleRegenerate = () => {
    setSeedInput(String(randomSeed()));
  };

  const handleReset = () => {
    setTheme(DEFAULT_OPTIONS.theme);
    setUnit(DEFAULT_OPTIONS.unit);
    setAmountInput(String(DEFAULT_OPTIONS.amount));
    setLength(DEFAULT_OPTIONS.length);
    setFormat(DEFAULT_OPTIONS.format);
    setStartWithClassic(DEFAULT_OPTIONS.startWithClassic);
    setIncludeSubheadings(DEFAULT_OPTIONS.includeSubheadings);
    setSeedInput(String(DEFAULT_OPTIONS.seed));
  };

  const activeText = result.ok ? result.text : '';
  const plainDownload = result.ok ? result.plainText : '';
  const htmlDownload = result.ok ? result.htmlText : '';
  const markdownDownload = result.ok ? result.markdownText : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.settingsHeading}</h2>
          <button type="button" className="btn" onClick={handleReset}>
            {common.reset}
          </button>
        </div>

        <label>
          {ui.themeLabel}
          <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)}>
            {THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {getThemeLabel(ui, id)}
              </option>
            ))}
          </select>
        </label>

        <div className="pair">
          <label>
            {ui.unitLabel}
            <select value={unit} onChange={(e) => handleUnitChange(e.target.value as Unit)}>
              {UNIT_IDS.map((id) => (
                <option key={id} value={id}>
                  {getUnitLabel(ui, id)}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.amountLabel}
            <input
              type="number"
              inputMode="numeric"
              min={bounds.min}
              max={bounds.max}
              step={1}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </label>
        </div>

        <label className="range">
          <span className="row">
            {getUnitLabel(ui, unit)}
            <strong>
              {formatNumber(lang, bounds.min)}–{formatNumber(lang, bounds.max)}
            </strong>
          </span>
          <input
            type="range"
            aria-label={ui.amountSliderLabel}
            min={bounds.min}
            max={bounds.max}
            step={1}
            value={clampedSliderValue}
            onChange={(e) => setAmountInput(e.target.value)}
          />
        </label>

        <div className="stack">
          <span className="meta">{ui.lengthLabel}</span>
          <div className="actions" role="group" aria-label={ui.lengthLabel}>
            {LENGTH_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={length === id ? 'btn primary' : 'btn'}
                aria-pressed={length === id}
                onClick={() => setLength(id)}
              >
                {getLengthLabel(ui, id)}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.formatLabel}</span>
          <div className="actions" role="group" aria-label={ui.formatLabel}>
            {FORMAT_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={format === id ? 'btn primary' : 'btn'}
                aria-pressed={format === id}
                onClick={() => setFormat(id)}
              >
                {getFormatLabel(ui, id)}
              </button>
            ))}
          </div>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={startWithClassic}
            disabled={theme !== 'latin'}
            onChange={(e) => setStartWithClassic(e.target.checked)}
          />
          {ui.startWithClassic}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={includeSubheadings}
            onChange={(e) => setIncludeSubheadings(e.target.checked)}
          />
          {ui.includeSubheadings}
        </label>

        <div className="row">
          <label style={{ flex: 1 }}>
            {ui.seedLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              spellCheck={false}
              placeholder={ui.seedPlaceholder}
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn"
            style={{ alignSelf: 'flex-end' }}
            onClick={handleRegenerate}
          >
            {ui.regenerateButton}
          </button>
        </div>
        <p className="meta">{ui.seedHint}</p>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {result.ok && (
            <span className="meta" dir="ltr">
              {ui.seedBadge.replace('{seed}', String(result.seed))}
            </span>
          )}
        </div>

        <div aria-live="polite" className="stack">
          {!result.ok ? (
            <p role="alert">{getErrorMessage(ui, result.error, unit, lang)}</p>
          ) : (
            <div className="pair">
              <div className="stat">
                <span>{ui.statWords}</span>
                <strong>{formatNumber(lang, result.stats.words)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statCharacters}</span>
                <strong>{formatNumber(lang, result.stats.characters)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSentences}</span>
                <strong>{formatNumber(lang, result.stats.sentences)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statReadingTime}</span>
                <strong>{formatReadingTime(ui, lang, result.stats.readingSeconds)}</strong>
              </div>
            </div>
          )}
        </div>

        <pre className="output" dir="ltr">
          {activeText}
        </pre>

        <div className="actions">
          <Copy common={common} text={activeText} />
          <Download common={common} text={plainDownload} name="placeholder-text.txt" type="text/plain" />
          <Download common={common} text={htmlDownload} name="placeholder-text.html" type="text/html" />
          <Download
            common={common}
            text={markdownDownload}
            name="placeholder-text.md"
            type="text/markdown"
          />
        </div>
      </div>
    </div>
  );
}
