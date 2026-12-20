import { useMemo, useState, type ChangeEvent } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconBookmark,
  IconCheck,
  IconRotate,
  IconTrash,
  IconWand,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_BACKDROP,
  DEFAULT_BG,
  DEFAULT_FG,
  DEFAULT_OPACITY,
  MAX_SAVED_PAIRS,
  SAMPLE_PRESETS,
  analyzeContrast,
  buildAuditReport,
  formatHslCss,
  formatOklchCss,
  parseColor,
  rgbToHex,
  type ApcaPolarity,
  type ApcaRating,
  type FixSuggestion,
  type PresetId,
  type SavedPair,
  type ThresholdId,
  type WcagGrade,
} from './contrast';

const CHECKERBOARD_BG =
  'repeating-conic-gradient(rgba(128,128,128,0.16) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px';

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'brand-blue':
      return ui.presetBrandBlue;
    case 'classic-ink':
      return ui.presetClassicInk;
    case 'dark-surface':
      return ui.presetDarkSurface;
    case 'translucent-hint':
      return ui.presetTranslucentHint;
    case 'amber-badge':
      return ui.presetAmberBadge;
  }
}

function gradeLabel(grade: WcagGrade, ui: Record<string, string>): string {
  switch (grade) {
    case 'AAA':
      return ui.gradeAaa;
    case 'AA':
      return ui.gradeAa;
    case 'AA-large':
      return ui.gradeAaLarge;
    case 'FAIL':
      return ui.gradeFail;
  }
}

function thresholdLabel(id: ThresholdId, ui: Record<string, string>): string {
  switch (id) {
    case 'normalAa':
      return ui.thresholdNormalAa;
    case 'normalAaa':
      return ui.thresholdNormalAaa;
    case 'largeAa':
      return ui.thresholdLargeAa;
    case 'largeAaa':
      return ui.thresholdLargeAaa;
    case 'uiAa':
      return ui.thresholdUiAa;
  }
}

function apcaPolarityLabel(polarity: ApcaPolarity, ui: Record<string, string>): string {
  switch (polarity) {
    case 'dark-on-light':
      return ui.apcaPolarityDarkOnLight;
    case 'light-on-dark':
      return ui.apcaPolarityLightOnDark;
    case 'neutral':
      return ui.apcaPolarityNeutral;
  }
}

function apcaRatingLabel(rating: ApcaRating, ui: Record<string, string>): string {
  switch (rating) {
    case 'fluent':
      return ui.apcaRatingFluent;
    case 'body':
      return ui.apcaRatingBody;
    case 'large':
      return ui.apcaRatingLarge;
    case 'spot':
      return ui.apcaRatingSpot;
    case 'fail':
      return ui.apcaRatingFail;
  }
}

function suggestionTitle(id: FixSuggestion['id'], ui: Record<string, string>): string {
  switch (id) {
    case 'aaDarker':
      return ui.fixAaDarker;
    case 'aaLighter':
      return ui.fixAaLighter;
    case 'aaaDarker':
      return ui.fixAaaDarker;
    case 'aaaLighter':
      return ui.fixAaaLighter;
  }
}

function toPickerHex(raw: string, fallback: string): string {
  const parsed = parseColor(raw);
  return parsed.ok ? rgbToHex(parsed.value) : fallback;
}

export default function App({ lang, ui, common }: AppProps) {
  const [fgRaw, setFgRaw] = useState<string>(DEFAULT_FG);
  const [bgRaw, setBgRaw] = useState<string>(DEFAULT_BG);
  const [backdropRaw, setBackdropRaw] = useState<string>(DEFAULT_BACKDROP);
  const [opacity, setOpacity] = useState<number>(DEFAULT_OPACITY);
  const [savedPairs, setSavedPairs] = useState<SavedPair[]>([]);
  const [pairCounter, setPairCounter] = useState<number>(1);

  const fgValid = useMemo(() => parseColor(fgRaw).ok, [fgRaw]);
  const bgValid = useMemo(() => parseColor(bgRaw).ok, [bgRaw]);
  const backdropValid = useMemo(() => parseColor(backdropRaw).ok, [backdropRaw]);

  const fgPickerValue = useMemo(() => toPickerHex(fgRaw, DEFAULT_FG), [fgRaw]);
  const bgPickerValue = useMemo(() => toPickerHex(bgRaw, DEFAULT_BG), [bgRaw]);
  const backdropPickerValue = useMemo(
    () => toPickerHex(backdropRaw, DEFAULT_BACKDROP),
    [backdropRaw],
  );

  const analysisResult = useMemo(
    () => analyzeContrast(fgRaw, bgRaw, opacity, backdropRaw),
    [fgRaw, bgRaw, opacity, backdropRaw],
  );

  const analysis = analysisResult.ok ? analysisResult.value : null;

  const handlePicker = (
    setter: (next: string) => void,
    e: ChangeEvent<HTMLInputElement>,
  ): void => {
    setter(e.target.value.toLowerCase());
  };

  const handleSwap = (): void => {
    setFgRaw(bgRaw);
    setBgRaw(fgRaw);
  };

  const handlePreset = (fg: string, bg: string, nextOpacity: number, backdrop: string): void => {
    setFgRaw(fg);
    setBgRaw(bg);
    setOpacity(nextOpacity);
    setBackdropRaw(backdrop);
  };

  const handleReset = (): void => {
    setFgRaw(DEFAULT_FG);
    setBgRaw(DEFAULT_BG);
    setBackdropRaw(DEFAULT_BACKDROP);
    setOpacity(DEFAULT_OPACITY);
  };

  const handleApplyFix = (hex: string): void => {
    setFgRaw(hex);
    setOpacity(100);
  };

  const handleSavePair = (): void => {
    if (!analysis || savedPairs.length >= MAX_SAVED_PAIRS) return;
    const normalAa = analysis.thresholds.find((t) => t.id === 'normalAa')?.pass ?? false;
    const normalAaa = analysis.thresholds.find((t) => t.id === 'normalAaa')?.pass ?? false;
    const nextPair: SavedPair = {
      id: `pair-${pairCounter}`,
      fgRaw: fgRaw.trim(),
      bgRaw: bgRaw.trim(),
      opacity,
      backdropRaw: backdropRaw.trim(),
      effectiveFgHex: analysis.effectiveFgHex,
      effectiveBgHex: analysis.effectiveBgHex,
      ratio: analysis.ratio,
      grade: analysis.grade,
      apcaLc: analysis.apcaLc,
      normalAa,
      normalAaa,
    };
    setSavedPairs((prev) => [nextPair, ...prev]);
    setPairCounter((c) => c + 1);
  };

  const handleLoadPair = (pair: SavedPair): void => {
    setFgRaw(pair.fgRaw);
    setBgRaw(pair.bgRaw);
    setOpacity(pair.opacity);
    setBackdropRaw(pair.backdropRaw);
  };

  const handleRemovePair = (id: string): void => {
    setSavedPairs((prev) => prev.filter((item) => item.id !== id));
  };

  const reportText = useMemo(() => {
    if (!analysis) return '';
    return buildAuditReport(analysis, fgRaw, bgRaw, {
      title: ui.reportTitle,
      foreground: ui.reportForeground,
      background: ui.reportBackground,
      backdrop: ui.reportBackdrop,
      opacity: ui.reportOpacity,
      effectiveFg: ui.reportEffectiveFg,
      effectiveBg: ui.reportEffectiveBg,
      wcagRatio: ui.reportWcagRatio,
      wcagGrade: ui.reportWcagGrade,
      apcaLabel: ui.reportApca,
      luminance: ui.reportLuminance,
      thresholdsHeading: ui.reportThresholds,
      pass: ui.statusPass,
      fail: ui.statusFail,
      suggestionsHeading: ui.reportSuggestions,
      none: ui.reportNone,
      alreadyPassing: ui.alreadyPassingLabel,
      thresholdNames: {
        normalAa: ui.thresholdNormalAa,
        normalAaa: ui.thresholdNormalAaa,
        largeAa: ui.thresholdLargeAa,
        largeAaa: ui.thresholdLargeAaa,
        uiAa: ui.thresholdUiAa,
      },
      suggestionNames: {
        aaDarker: ui.fixAaDarker,
        aaLighter: ui.fixAaLighter,
        aaaDarker: ui.fixAaaDarker,
        aaaLighter: ui.fixAaaLighter,
      },
    });
  }, [analysis, fgRaw, bgRaw, ui]);

  const suggestionCards: readonly {
    id: FixSuggestion['id'];
    data: FixSuggestion | null;
  }[] = analysis
    ? [
        { id: 'aaDarker', data: analysis.suggestions.aaDarker },
        { id: 'aaLighter', data: analysis.suggestions.aaLighter },
        { id: 'aaaDarker', data: analysis.suggestions.aaaDarker },
        { id: 'aaaLighter', data: analysis.suggestions.aaaLighter },
      ]
    : [];

  const fmtRatio = (val: number): string =>
    `${formatNumber(lang, val, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}:1`;

  const fmtLc = (val: number): string => {
    const sign = val > 0 ? '+' : '';
    return `Lc ${sign}${formatNumber(lang, val, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}`;
  };

  return (
    <div className="stack">
      <div className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}
        >
          <strong>{ui.presetsHeading}</strong>
          <div className="actions">
            <button type="button" className="btn" onClick={handleSwap}>
              <IconArrowsExchange size={16} aria-hidden />
              {ui.swapBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!analysis || savedPairs.length >= MAX_SAVED_PAIRS}
              onClick={handleSavePair}
            >
              <IconBookmark size={16} aria-hidden />
              {savedPairs.length >= MAX_SAVED_PAIRS ? ui.savePairFullBtn : ui.savePairBtn}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRotate size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        <div className="chips">
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              onClick={() => handlePreset(preset.fg, preset.bg, preset.opacity, preset.backdrop)}
            >
              <span
                aria-hidden
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '1.25rem',
                  height: '1.25rem',
                  borderRadius: '4px',
                  background: preset.bg,
                  color: preset.fg,
                  border: '1px solid var(--border)',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                }}
              >
                {ui.previewSampleGlyph}
              </span>
              {presetLabel(preset.id, ui)}
            </button>
          ))}
        </div>

        <div className="split">
          <div className="stack" style={{ gap: '0.45rem' }}>
            <label htmlFor="wcag-fg-input">{ui.fgLabel}</label>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <input
                type="color"
                aria-label={ui.fgLabel}
                value={fgPickerValue}
                onChange={(e) => handlePicker(setFgRaw, e)}
                style={{
                  width: '2.75rem',
                  height: '2.5rem',
                  padding: '0.1rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
              <input
                id="wcag-fg-input"
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.fgPlaceholder}
                value={fgRaw}
                onChange={(e) => setFgRaw(e.target.value)}
                aria-invalid={!fgValid}
                style={{ flex: 1, minWidth: 0, fontFamily: 'var(--mono)' }}
              />
            </div>
            {!fgValid && (
              <span className="meta" role="alert">
                {ui.invalidColorMsg}
              </span>
            )}
            <Range
              label={ui.opacityLabel}
              value={opacity}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={setOpacity}
            />
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <label htmlFor="wcag-bg-input">{ui.bgLabel}</label>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <input
                type="color"
                aria-label={ui.bgLabel}
                value={bgPickerValue}
                onChange={(e) => handlePicker(setBgRaw, e)}
                style={{
                  width: '2.75rem',
                  height: '2.5rem',
                  padding: '0.1rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
              <input
                id="wcag-bg-input"
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.bgPlaceholder}
                value={bgRaw}
                onChange={(e) => setBgRaw(e.target.value)}
                aria-invalid={!bgValid}
                style={{ flex: 1, minWidth: 0, fontFamily: 'var(--mono)' }}
              />
            </div>
            {!bgValid && (
              <span className="meta" role="alert">
                {ui.invalidColorMsg}
              </span>
            )}

            <details style={{ marginTop: '0.25rem' }}>
              <summary className="meta" style={{ cursor: 'pointer' }}>
                {ui.backdropSummary}
              </summary>
              <div className="stack" style={{ gap: '0.35rem', marginTop: '0.5rem' }}>
                <label htmlFor="wcag-backdrop-input">{ui.backdropLabel}</label>
                <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.backdropLabel}
                    value={backdropPickerValue}
                    onChange={(e) => handlePicker(setBackdropRaw, e)}
                    style={{
                      width: '2.5rem',
                      height: '2.25rem',
                      padding: '0.1rem',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />
                  <input
                    id="wcag-backdrop-input"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    value={backdropRaw}
                    onChange={(e) => setBackdropRaw(e.target.value)}
                    aria-invalid={!backdropValid}
                    style={{ flex: 1, minWidth: 0, fontFamily: 'var(--mono)' }}
                  />
                </div>
                {!backdropValid && (
                  <span className="meta" role="alert">
                    {ui.invalidColorMsg}
                  </span>
                )}
              </div>
            </details>
          </div>
        </div>

        {analysis && (analysis.effectiveFgAlpha < 0.999 || analysis.effectiveBgAlpha < 0.999) && (
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <span className="meta">{ui.compositedLabel}:</span>
            <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{
                  display: 'inline-block',
                  width: '1rem',
                  height: '1rem',
                  borderRadius: '3px',
                  background: analysis.effectiveFgHex,
                  border: '1px solid var(--border)',
                }}
              />
              <code dir="ltr">{analysis.effectiveFgHex}</code>
              <span className="meta" dir="ltr">
                ({Math.round(analysis.effectiveFgAlpha * 100)}%)
              </span>
            </span>
            <span className="meta">/</span>
            <span className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{
                  display: 'inline-block',
                  width: '1rem',
                  height: '1rem',
                  borderRadius: '3px',
                  background: analysis.effectiveBgHex,
                  border: '1px solid var(--border)',
                }}
              />
              <code dir="ltr">{analysis.effectiveBgHex}</code>
            </span>
          </div>
        )}
      </div>

      {!analysis ? (
        <div className="panel" role="alert">
          <p>{ui.invalidColorMsg}</p>
        </div>
      ) : (
        <>
          <div className="pair">
            <div className="stat">
              <span>{ui.statWcagLabel}</span>
              <strong dir="ltr">{fmtRatio(analysis.ratio)}</strong>
              <span
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}
              >
                {analysis.grade === 'FAIL' ? (
                  <IconAlertTriangle size={14} aria-hidden />
                ) : (
                  <IconCheck size={14} aria-hidden />
                )}
                {gradeLabel(analysis.grade, ui)}
              </span>
            </div>

            <div className="stat">
              <span>{ui.statApcaLabel}</span>
              <strong dir="ltr">{fmtLc(analysis.apcaLc)}</strong>
              <span className="meta">
                {apcaPolarityLabel(analysis.apcaPolarity, ui)} ·{' '}
                {apcaRatingLabel(analysis.apcaRating, ui)}
              </span>
            </div>

            <div className="stat">
              <span>{ui.statLuminanceLabel}</span>
              <strong dir="ltr">
                {formatNumber(lang, analysis.fgLuminance, {
                  minimumFractionDigits: 3,
                  maximumFractionDigits: 3,
                })}{' '}
                /{' '}
                {formatNumber(lang, analysis.bgLuminance, {
                  minimumFractionDigits: 3,
                  maximumFractionDigits: 3,
                })}
              </strong>
              <span className="meta" dir="ltr">
                {formatHslCss(analysis.fgHsl)}
              </span>
            </div>

            <div className="stat">
              <span>{ui.statEffectivePairLabel}</span>
              <strong dir="ltr">
                {analysis.effectiveFgHex} / {analysis.effectiveBgHex}
              </strong>
              <span className="meta" dir="ltr">
                {formatOklchCss(analysis.fgOklch)}
              </span>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.matrixHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colThreshold}</th>
                    <th>{ui.colRequired}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.thresholds.map((item) => (
                    <tr key={item.id}>
                      <td>{thresholdLabel(item.id, ui)}</td>
                      <td dir="ltr">{item.required.toFixed(1)}:1</td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontWeight: 600,
                          }}
                        >
                          {item.pass ? (
                            <IconCheck size={15} aria-hidden />
                          ) : (
                            <IconX size={15} aria-hidden />
                          )}
                          {item.pass ? ui.statusPass : ui.statusFail}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h2>{ui.suggestionsHeading}</h2>
              <p className="meta">{ui.suggestionsHint}</p>
            </div>
            <div
              className="pair"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.75rem',
              }}
            >
              {suggestionCards.map(({ id, data }) => (
                <div
                  key={id}
                  className="panel stack"
                  style={{ gap: '0.6rem', padding: '0.85rem' }}
                >
                  <strong style={{ fontSize: '0.9rem' }}>{suggestionTitle(id, ui)}</strong>
                  {!data ? (
                    <span className="meta">{ui.unavailableLabel}</span>
                  ) : (
                    <>
                      <div
                        className="row"
                        style={{ gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}
                      >
                        <span
                          aria-hidden
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '2.5rem',
                            height: '2.5rem',
                            borderRadius: '0.45rem',
                            background: analysis.effectiveBgHex,
                            color: data.hex,
                            border: '1px solid var(--border)',
                            fontWeight: 700,
                            fontSize: '1.05rem',
                            flexShrink: 0,
                          }}
                        >
                          {ui.previewSampleGlyph}
                        </span>
                        <div className="stack" style={{ gap: '0.1rem', minWidth: 0 }}>
                          <code dir="ltr" style={{ fontWeight: 700 }}>
                            {data.hex}
                          </code>
                          <span className="meta" dir="ltr">
                            {fmtRatio(data.ratio)} · {fmtLc(data.apcaLc)}
                          </span>
                        </div>
                      </div>
                      {data.changed ? (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => handleApplyFix(data.hex)}
                        >
                          <IconWand size={15} aria-hidden />
                          {ui.applyFixBtn}
                        </button>
                      ) : (
                        <span
                          className="meta"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <IconCheck size={14} aria-hidden />
                          {ui.alreadyPassingLabel}
                        </span>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.previewHeading}</h2>
            <div
              style={{
                borderRadius: 'var(--radius)',
                border: '1px solid var(--border)',
                overflow: 'hidden',
                background: CHECKERBOARD_BG,
              }}
            >
              <div
                style={{
                  background: analysis.effectiveBgHex,
                  color: analysis.effectiveFgHex,
                  padding: '1.25rem',
                  display: 'grid',
                  gap: '0.85rem',
                }}
              >
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <strong style={{ fontSize: '1.5rem', lineHeight: 1.25 }}>
                    {ui.previewHeadingSample}
                  </strong>
                  <span
                    style={{
                      display: 'inline-block',
                      border: `1px solid ${analysis.effectiveFgHex}`,
                      borderRadius: '999px',
                      padding: '0.2rem 0.65rem',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    {ui.previewBadge}
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.6 }}>
                  {ui.previewBodySample}
                </p>

                <div
                  className="row"
                  style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      background: analysis.effectiveFgHex,
                      color: analysis.effectiveBgHex,
                      padding: '0.5rem 1rem',
                      borderRadius: '0.45rem',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                    }}
                  >
                    {ui.previewButtonLabel}
                  </span>

                  <span
                    style={{
                      display: 'inline-block',
                      border: `1.5px solid ${analysis.effectiveFgHex}`,
                      color: analysis.effectiveFgHex,
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.45rem',
                      fontSize: '0.9rem',
                      minWidth: '12rem',
                    }}
                  >
                    {ui.previewInputPlaceholder}
                  </span>
                </div>

                <span style={{ fontSize: '0.75rem', lineHeight: 1.4 }}>
                  {ui.previewCaptionSample}
                </span>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <h2>
                {ui.savedHeading}{' '}
                <span className="meta" dir="ltr">
                  ({savedPairs.length}/{MAX_SAVED_PAIRS})
                </span>
              </h2>
              {savedPairs.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSavedPairs([])}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearSavedBtn}
                </button>
              )}
            </div>

            {savedPairs.length === 0 ? (
              <p className="meta">{ui.savedEmpty}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSwatch}</th>
                      <th>{ui.colTokens}</th>
                      <th>{ui.colOpacity}</th>
                      <th>{ui.colRatio}</th>
                      <th>{ui.colApca}</th>
                      <th>{ui.colGrade}</th>
                      <th>{ui.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedPairs.map((pair) => (
                      <tr key={pair.id}>
                        <td>
                          <span
                            aria-hidden
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '2.2rem',
                              height: '1.8rem',
                              borderRadius: '4px',
                              background: pair.effectiveBgHex,
                              color: pair.effectiveFgHex,
                              border: '1px solid var(--border)',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                            }}
                          >
                            {ui.previewSampleGlyph}
                          </span>
                        </td>
                        <td dir="ltr">
                          <code>
                            {pair.effectiveFgHex} / {pair.effectiveBgHex}
                          </code>
                        </td>
                        <td dir="ltr">{pair.opacity}%</td>
                        <td dir="ltr">{fmtRatio(pair.ratio)}</td>
                        <td dir="ltr">{fmtLc(pair.apcaLc)}</td>
                        <td>{gradeLabel(pair.grade, ui)}</td>
                        <td>
                          <div className="row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => handleLoadPair(pair)}
                            >
                              {ui.loadPairBtn}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={ui.removePairLabel}
                              onClick={() => handleRemovePair(pair.id)}
                            >
                              <IconTrash size={14} aria-hidden />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel stack">
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <h2>{ui.reportHeading}</h2>
              <Copy common={common} text={reportText} />
            </div>
            <pre dir="ltr" style={{ maxHeight: '22rem', overflow: 'auto' }}>
              <code className="output" dir="ltr">
                {reportText}
              </code>
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
