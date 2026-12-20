import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCalculator,
  IconCalendar,
  IconCheck,
  IconInfoCircle,
  IconListDetails,
  IconRotate,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DATE_SEPARATORS,
  REFERENCE_SYMBOLS,
  arabicToRoman,
  calculateRoman,
  formatRomanDate,
  operatorSymbol,
  parseArabicInput,
  parseRoman,
  type ArithmeticOp,
  type BreakdownStep,
  type DateOrder,
  type NonCanonicalNote,
  type RomanErrorCode,
  type RomanMode,
  type ValidationMode,
} from './roman';

const DEFAULT_ARABIC = '1994';
const DEFAULT_DATE = '2026-12-20';
const DEFAULT_ARITH_LEFT = 'XIV';
const DEFAULT_ARITH_RIGHT = 'XXIX';

const ARABIC_SAMPLES_STANDARD: readonly number[] = [4, 42, 1994, 2026, 3999];
const ARABIC_SAMPLES_VINCULUM: readonly number[] = [4000, 4520, 42500, 1_000_000];

const ROMAN_SAMPLES_STANDARD: readonly string[] = ['MCMXCIV', 'MMXXVI', 'IIII', 'VIIII', 'IC'];
const ROMAN_SAMPLES_VINCULUM: readonly string[] = ['(IV)DXX', '(M)', 'IIII'];

const ARITH_OPS: readonly ArithmeticOp[] = ['+', '-', '*', '/'];

function formatTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function errorText(code: RomanErrorCode, detail: string | undefined, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'not-integer':
      return ui.errNotInteger;
    case 'zero':
      return ui.errZero;
    case 'negative':
      return ui.errNegative;
    case 'out-of-range-standard':
      return ui.errRangeStandard;
    case 'out-of-range-vinculum':
      return ui.errRangeVinculum;
    case 'invalid-chars':
      return formatTemplate(ui.errInvalidChars, { detail: detail ?? '' });
    case 'non-canonical':
      return formatTemplate(ui.errNonCanonical, { detail: detail ?? '' });
    case 'invalid-syntax':
      return ui.errInvalidSyntax;
    case 'invalid-date':
      return ui.errInvalidDate;
    case 'division-by-zero':
      return ui.errDivZero;
    case 'arithmetic-out-of-range':
      return ui.errArithRange;
  }
}

function noteText(note: NonCanonicalNote, ui: Record<string, string>): string {
  switch (note.code) {
    case 'clock-four':
      return formatTemplate(ui.noteClockFour, { from: note.from, to: note.to });
    case 'repeated-five':
      return formatTemplate(ui.noteRepeatedFive, { from: note.from, to: note.to });
    case 'excessive-repeat':
      return formatTemplate(ui.noteExcessiveRepeat, { from: note.from, to: note.to });
    case 'subtractive-shortcut':
      return formatTemplate(ui.noteSubtractiveShortcut, { from: note.from, to: note.to });
    case 'non-standard-order':
      return formatTemplate(ui.noteNonStandardOrder, { from: note.from, to: note.to });
    case 'lowercase-input':
      return ui.noteLowercase;
    case 'ascii-vinculum':
      return ui.noteAsciiVinculum;
  }
}

function sepLabel(sep: string, ui: Record<string, string>): string {
  switch (sep) {
    case ' · ':
      return ui.dateSepDot;
    case '.':
      return ui.dateSepPeriod;
    case '-':
      return ui.dateSepDash;
    case '/':
      return ui.dateSepSlash;
    case ' ':
      return ui.dateSepSpace;
    default:
      return sep;
  }
}

function opLabel(op: ArithmeticOp, ui: Record<string, string>): string {
  switch (op) {
    case '+':
      return ui.arithOpAdd;
    case '-':
      return ui.arithOpSub;
    case '*':
      return ui.arithOpMul;
    case '/':
      return ui.arithOpDiv;
  }
}

function formatInt(lang: AppProps['lang'], n: number): string {
  return formatNumber(lang, n);
}

function renderBreakdownTiles(
  steps: BreakdownStep[],
  lang: AppProps['lang'],
  ui: Record<string, string>,
) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(6.2rem, 1fr))',
        gap: '0.55rem',
      }}
    >
      {steps.map((step, idx) => {
        const isSub = step.kind === 'subtractive';
        const borderColor = step.vinculum
          ? '#7c3aed'
          : isSub
            ? '#d97706'
            : 'var(--border, rgba(128, 128, 128, 0.35))';
        return (
          <div
            key={`${step.symbolAscii}-${idx}`}
            style={{
              border: `1px solid ${borderColor}`,
              borderRadius: '0.6rem',
              padding: '0.55rem 0.65rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem',
              alignItems: 'center',
              textAlign: 'center',
              background: 'var(--surface, transparent)',
            }}
          >
            <strong dir="ltr" style={{ fontSize: '1.15rem', letterSpacing: '0.04em' }}>
              {step.symbol}
            </strong>
            <span dir="ltr" style={{ fontWeight: 600 }}>
              +{formatInt(lang, step.value)}
            </span>
            <span className="meta" style={{ fontSize: '0.72rem' }}>
              {step.vinculum
                ? `${isSub ? ui.kindSubtractive : ui.kindAdditive} · ${ui.kindVinculum}`
                : isSub
                  ? ui.kindSubtractive
                  : ui.kindAdditive}
            </span>
            <span className="meta" dir="ltr" style={{ fontSize: '0.72rem' }} title={ui.runningTotalLabel} aria-label={`${ui.runningTotalLabel}: ${formatInt(lang, step.runningTotal)}`}>
              ∑ {formatInt(lang, step.runningTotal)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<RomanMode>('standard');
  const [validation, setValidation] = useState<ValidationMode>('strict');
  const [arabicText, setArabicText] = useState<string>(DEFAULT_ARABIC);
  const [romanText, setRomanText] = useState<string>(() => {
    const init = arabicToRoman(Number(DEFAULT_ARABIC), 'standard');
    return init.ok ? init.data.roman : '';
  });
  const [activeSide, setActiveSide] = useState<'arabic' | 'roman'>('arabic');

  // Date converter state
  const [dateInput, setDateInput] = useState<string>(DEFAULT_DATE);
  const [dateOrder, setDateOrder] = useState<DateOrder>('DMY');
  const [dateSep, setDateSep] = useState<string>(' · ');

  // Arithmetic state
  const [arithLeft, setArithLeft] = useState<string>(DEFAULT_ARITH_LEFT);
  const [arithOp, setArithOp] = useState<ArithmeticOp>('+');
  const [arithRight, setArithRight] = useState<string>(DEFAULT_ARITH_RIGHT);

  const activeResult = useMemo(() => {
    if (activeSide === 'arabic') {
      const res = parseArabicInput(arabicText, mode);
      if (!res.ok) {
        return { ok: false as const, error: res.error, detail: res.detail };
      }
      return {
        ok: true as const,
        arabic: res.data.arabic,
        roman: res.data.roman,
        romanAscii: res.data.romanAscii,
        hasVinculum: res.data.hasVinculum,
        isCanonical: true,
        steps: res.data.steps,
        rawSteps: res.data.steps,
        notes: [] as NonCanonicalNote[],
      };
    }

    const res = parseRoman(romanText, validation, mode);
    if (!res.ok) {
      return { ok: false as const, error: res.error, detail: res.detail };
    }
    return {
      ok: true as const,
      arabic: res.data.arabic,
      roman: res.data.canonical,
      romanAscii: res.data.canonicalAscii,
      hasVinculum: res.data.hasVinculum,
      isCanonical: res.data.isCanonical,
      steps: res.data.steps,
      rawSteps: res.data.rawSteps,
      notes: res.data.notes,
    };
  }, [activeSide, arabicText, romanText, mode, validation]);

  const dateResult = useMemo(
    () => formatRomanDate(dateInput, dateOrder, dateSep, mode),
    [dateInput, dateOrder, dateSep, mode],
  );

  const arithResult = useMemo(
    () => calculateRoman(arithLeft, arithOp, arithRight, mode, validation),
    [arithLeft, arithOp, arithRight, mode, validation],
  );

  const handleArabicChange = (value: string): void => {
    setActiveSide('arabic');
    setArabicText(value);
    const res = parseArabicInput(value, mode);
    if (res.ok) {
      setRomanText(res.data.roman);
    }
  };

  const handleRomanChange = (value: string): void => {
    setActiveSide('roman');
    setRomanText(value);
    const res = parseRoman(value, validation, mode);
    if (res.ok) {
      setArabicText(String(res.data.arabic));
    }
  };

  const handleModeChange = (nextMode: RomanMode): void => {
    setMode(nextMode);
    if (activeSide === 'arabic') {
      const res = parseArabicInput(arabicText, nextMode);
      if (res.ok) setRomanText(res.data.roman);
    } else {
      const res = parseRoman(romanText, validation, nextMode);
      if (res.ok) setArabicText(String(res.data.arabic));
    }
  };

  const handleValidationChange = (nextValidation: ValidationMode): void => {
    setValidation(nextValidation);
    if (activeSide === 'roman') {
      const res = parseRoman(romanText, nextValidation, mode);
      if (res.ok) setArabicText(String(res.data.arabic));
    }
  };

  const handleReset = (): void => {
    setMode('standard');
    setValidation('strict');
    setActiveSide('arabic');
    setArabicText(DEFAULT_ARABIC);
    const init = arabicToRoman(Number(DEFAULT_ARABIC), 'standard');
    setRomanText(init.ok ? init.data.roman : '');
    setDateInput(DEFAULT_DATE);
    setDateOrder('DMY');
    setDateSep(' · ');
    setArithLeft(DEFAULT_ARITH_LEFT);
    setArithOp('+');
    setArithRight(DEFAULT_ARITH_RIGHT);
  };

  const arabicSamples =
    mode === 'vinculum'
      ? [...ARABIC_SAMPLES_STANDARD, ...ARABIC_SAMPLES_VINCULUM]
      : ARABIC_SAMPLES_STANDARD;

  const romanSamples =
    mode === 'vinculum'
      ? [...ROMAN_SAMPLES_STANDARD, ...ROMAN_SAMPLES_VINCULUM]
      : ROMAN_SAMPLES_STANDARD;

  const equationLine = activeResult.ok
    ? `${activeResult.steps.map((s) => formatInt(lang, s.value)).join(' + ')} = ${formatInt(lang, activeResult.arabic)}`
    : '';

  return (
    <div className="stack">
      <div className="pair">
        <div className="stat">
          <span>{ui.statRoman}</span>
          <strong dir="ltr">{activeResult.ok ? activeResult.roman : '—'}</strong>
        </div>
        <div className="stat">
          <span>{ui.statArabic}</span>
          <strong dir="ltr">{activeResult.ok ? formatInt(lang, activeResult.arabic) : '—'}</strong>
        </div>
        <div className="stat">
          <span>{ui.statNotation}</span>
          <strong>{mode === 'vinculum' ? ui.notationVinculum : ui.notationStandard}</strong>
        </div>
        <div className="stat">
          <span>{ui.statStatus}</span>
          <strong>
            {!activeResult.ok
              ? ui.statusInvalid
              : activeResult.isCanonical
                ? ui.statusCanonical
                : ui.statusNormalized}
          </strong>
        </div>
      </div>

      <div className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <strong>{ui.modeHeading}</strong>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRotate size={16} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>

        <div className="pair">
          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.modeLabel}</span>
            <div className="chips" role="group" aria-label={ui.modeLabel}>
              <button
                type="button"
                className={mode === 'standard' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'standard'}
                onClick={() => handleModeChange('standard')}
              >
                {ui.modeStandard}
              </button>
              <button
                type="button"
                className={mode === 'vinculum' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'vinculum'}
                onClick={() => handleModeChange('vinculum')}
              >
                {ui.modeVinculum}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.validationLabel}</span>
            <div className="chips" role="group" aria-label={ui.validationLabel}>
              <button
                type="button"
                className={validation === 'strict' ? 'btn primary' : 'btn'}
                aria-pressed={validation === 'strict'}
                onClick={() => handleValidationChange('strict')}
              >
                {ui.validationStrict}
              </button>
              <button
                type="button"
                className={validation === 'lenient' ? 'btn primary' : 'btn'}
                aria-pressed={validation === 'lenient'}
                onClick={() => handleValidationChange('lenient')}
              >
                {ui.validationLenient}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.converterHeading}</h2>
        <div className="pair">
          <div className="stack" style={{ gap: '0.4rem' }}>
            <label htmlFor="roman-arabic-input">{ui.arabicLabel}</label>
            <input
              id="roman-arabic-input"
              type="text"
              inputMode="numeric"
              dir="ltr"
              spellCheck={false}
              maxLength={16}
              value={arabicText}
              placeholder={ui.arabicPlaceholder}
              onChange={(e) => handleArabicChange(e.target.value)}
            />
            {activeSide === 'arabic' && !activeResult.ok && (
              <p role="alert" style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{errorText(activeResult.error, activeResult.detail, ui)}</span>
              </p>
            )}
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.quickArabicSamples}</span>
              <div className="chips">
                {arabicSamples.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="btn"
                    dir="ltr"
                    onClick={() => handleArabicChange(String(n))}
                  >
                    {formatInt(lang, n)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <label htmlFor="roman-numeral-input">{ui.romanLabel}</label>
            <input
              id="roman-numeral-input"
              type="text"
              dir="ltr"
              spellCheck={false}
              maxLength={64}
              value={romanText}
              placeholder={ui.romanPlaceholder}
              onChange={(e) => handleRomanChange(e.target.value)}
            />
            {mode === 'vinculum' && <span className="meta">{ui.romanVinculumHint}</span>}
            {activeSide === 'roman' && !activeResult.ok && (
              <p role="alert" style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{errorText(activeResult.error, activeResult.detail, ui)}</span>
              </p>
            )}
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.quickRomanSamples}</span>
              <div className="chips">
                {romanSamples.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="btn"
                    dir="ltr"
                    onClick={() => {
                      if ((sample === 'IIII' || sample === 'VIIII' || sample === 'IC') && validation === 'strict') {
                        setValidation('lenient');
                        setActiveSide('roman');
                        setRomanText(sample);
                        const res = parseRoman(sample, 'lenient', mode);
                        if (res.ok) setArabicText(String(res.data.arabic));
                        return;
                      }
                      handleRomanChange(sample);
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {activeResult.ok && (
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy common={common} text={activeResult.roman}>
              {ui.copyRoman}
            </Copy>
            {activeResult.hasVinculum && (
              <Copy common={common} text={activeResult.romanAscii}>
                {ui.copyAscii}
              </Copy>
            )}
            <Copy common={common} text={String(activeResult.arabic)}>
              {ui.copyArabic}
            </Copy>
          </div>
        )}

        {activeResult.ok && activeResult.notes.length > 0 && (
          <div
            role="status"
            style={{
              border: '1px solid #d97706',
              borderRadius: '0.6rem',
              padding: '0.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <strong style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              {activeResult.isCanonical ? (
                <IconInfoCircle size={18} aria-hidden />
              ) : (
                <IconCheck size={18} aria-hidden />
              )}
              {ui.normalizedBannerTitle}:{' '}
              <code className="output" dir="ltr" style={{ padding: '0.05rem 0.45rem' }}>
                {romanText.trim()} → {activeResult.roman}
              </code>
            </strong>
            <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
              {activeResult.notes.map((note, idx) => (
                <li key={`${note.code}-${idx}`}>{noteText(note, ui)}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {activeResult.ok && (
        <div className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconListDetails size={18} aria-hidden />
              {ui.breakdownHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.breakdownSubtitle}
            </p>
          </div>

          {renderBreakdownTiles(activeResult.steps, lang, ui)}

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
          >
            <span className="meta">{ui.equationLabel}:</span>
            <code className="output" dir="ltr" style={{ padding: '0.25rem 0.6rem' }}>
              {equationLine}
            </code>
          </div>

          {!activeResult.isCanonical && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.rawBreakdownHeading}</span>
              {renderBreakdownTiles(activeResult.rawSteps, lang, ui)}
            </div>
          )}
        </div>
      )}

      <div className="split">
        <div className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalendar size={18} aria-hidden />
              {ui.dateHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.dateSubtitle}
            </p>
          </div>

          <div className="stack" style={{ gap: '0.55rem' }}>
            <label htmlFor="roman-date-input">{ui.dateInputLabel}</label>
            <input
              id="roman-date-input"
              type="date"
              dir="ltr"
              value={dateInput}
              min="0001-01-01"
              max="3999-12-31"
              onChange={(e) => setDateInput(e.target.value)}
            />
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="roman-date-order">{ui.dateOrderLabel}</label>
              <select
                id="roman-date-order"
                value={dateOrder}
                onChange={(e) => setDateOrder(e.target.value as DateOrder)}
              >
                <option value="DMY">{ui.dateOrderDMY}</option>
                <option value="MDY">{ui.dateOrderMDY}</option>
                <option value="YMD">{ui.dateOrderYMD}</option>
              </select>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="roman-date-sep">{ui.dateSepLabel}</label>
              <select
                id="roman-date-sep"
                value={dateSep}
                onChange={(e) => setDateSep(e.target.value)}
              >
                {DATE_SEPARATORS.map((sep) => (
                  <option key={sep} value={sep}>
                    {sepLabel(sep, ui)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!dateResult.ok ? (
            <p role="alert" style={{ margin: 0 }}>
              {errorText(dateResult.error, dateResult.detail, ui)}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <code
                className="output"
                dir="ltr"
                style={{
                  fontSize: '1.25rem',
                  textAlign: 'center',
                  padding: '0.7rem',
                  letterSpacing: '0.06em',
                }}
              >
                {dateResult.data.formatted}
              </code>
              <div className="pair">
                <div className="stat">
                  <span>{ui.dateDayLabel}</span>
                  <strong dir="ltr">
                    {dateResult.data.parts.day} ({formatInt(lang, dateResult.data.day)})
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.dateMonthLabel}</span>
                  <strong dir="ltr">
                    {dateResult.data.parts.month} ({formatInt(lang, dateResult.data.month)})
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.dateYearLabel}</span>
                  <strong dir="ltr">
                    {dateResult.data.parts.year} ({formatInt(lang, dateResult.data.year)})
                  </strong>
                </div>
              </div>
              <div className="actions">
                <Copy common={common} text={dateResult.data.formatted}>
                  {ui.copyDate}
                </Copy>
              </div>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalculator size={18} aria-hidden />
              {ui.arithHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.arithSubtitle}
            </p>
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="roman-arith-left">{ui.arithLeftLabel}</label>
              <input
                id="roman-arith-left"
                type="text"
                dir="ltr"
                spellCheck={false}
                maxLength={32}
                value={arithLeft}
                onChange={(e) => setArithLeft(e.target.value)}
              />
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="roman-arith-right">{ui.arithRightLabel}</label>
              <input
                id="roman-arith-right"
                type="text"
                dir="ltr"
                spellCheck={false}
                maxLength={32}
                value={arithRight}
                onChange={(e) => setArithRight(e.target.value)}
              />
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.arithOpLabel}</span>
            <div className="chips" role="group" aria-label={ui.arithOpLabel}>
              {ARITH_OPS.map((op) => (
                <button
                  key={op}
                  type="button"
                  className={arithOp === op ? 'btn primary' : 'btn'}
                  aria-pressed={arithOp === op}
                  onClick={() => setArithOp(op)}
                >
                  <span dir="ltr">{operatorSymbol(op)}</span> {opLabel(op, ui)}
                </button>
              ))}
            </div>
          </div>

          {!arithResult.ok ? (
            <p role="alert" style={{ margin: 0 }}>
              {errorText(arithResult.error, arithResult.detail, ui)}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <code
                className="output"
                dir="ltr"
                style={{ fontSize: '1.15rem', textAlign: 'center', padding: '0.7rem' }}
              >
                {arithResult.data.expressionRoman}
              </code>
              <div className="pair">
                <div className="stat">
                  <span>{ui.arithResultLabel}</span>
                  <strong dir="ltr">
                    {arithResult.data.isZeroQuotient
                      ? ui.arithZeroQuotient
                      : arithResult.data.resultRoman}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.arithArabicCheck}</span>
                  <strong dir="ltr">{arithResult.data.expressionArabic}</strong>
                </div>
                {arithResult.data.op === '/' && (
                  <div className="stat">
                    <span>{ui.arithRemainderLabel}</span>
                    <strong dir="ltr">
                      {arithResult.data.remainderRoman
                        ? `${arithResult.data.remainderRoman} (${formatInt(lang, arithResult.data.remainderArabic)})`
                        : '0'}
                    </strong>
                  </div>
                )}
              </div>
              <div className="actions">
                <Copy common={common} text={arithResult.data.expressionRoman}>
                  {ui.copyEquation}
                </Copy>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="panel stack">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTable size={18} aria-hidden />
          {ui.refHeading}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.refColSymbol}</th>
                <th>{ui.refColValue}</th>
                <th>{ui.refColType}</th>
              </tr>
            </thead>
            <tbody>
              {REFERENCE_SYMBOLS.map((entry) => (
                <tr key={entry.symbol}>
                  <td>
                    <code className="output" dir="ltr" style={{ padding: '0.1rem 0.45rem' }}>
                      {entry.symbol}
                    </code>
                  </td>
                  <td dir="ltr">
                    <strong>{formatInt(lang, entry.value)}</strong>
                  </td>
                  <td>{entry.kind === 'base' ? ui.refTypeBase : ui.refTypeSubtractive}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.refVinculumNote}
        </p>
      </div>
    </div>
  );
}
