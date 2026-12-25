import { useEffect, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildBreakdownCsv,
  calculateMolarMass,
  DEFAULT_FORMULA,
  DEFAULT_GRAMS,
  FORMULA_PRESETS,
  gramsToMoles,
  molesToGrams,
  type MolarError,
  type PresetId,
} from './molar';

type ConverterMode = 'grams' | 'moles';

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'water':
      return ui.presetWater;
    case 'glucose':
      return ui.presetGlucose;
    case 'nacl':
      return ui.presetNacl;
    case 'calciumHydroxide':
      return ui.presetCalciumHydroxide;
    case 'copperSulfate':
      return ui.presetCopperSulfate;
    case 'sulfuricAcid':
      return ui.presetSulfuricAcid;
    case 'caffeine':
      return ui.presetCaffeine;
  }
}

function getLocalizedError(ui: Record<string, string>, err: MolarError): string {
  const detail = err.detail ?? '';
  const template = (() => {
    switch (err.code) {
      case 'empty':
        return ui.errEmpty;
      case 'tooLong':
        return ui.errTooLong;
      case 'emptySegment':
        return ui.errEmptySegment;
      case 'unknownElement':
        return ui.errUnknownElement;
      case 'unmatchedParen':
        return ui.errUnmatchedParen;
      case 'mismatchedParen':
        return ui.errMismatchedParen;
      case 'emptyGroup':
        return ui.errEmptyGroup;
      case 'zeroMultiplier':
        return ui.errZeroMultiplier;
      case 'invalidNumber':
        return ui.errInvalidNumber;
      case 'invalidCharacter':
        return ui.errInvalidCharacter;
      case 'maxDepth':
        return ui.errMaxDepth;
      case 'overflow':
        return ui.errOverflow;
    }
  })();
  return template.replace('{detail}', detail);
}

function formatInputNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (value === 0) return '0';
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return String(rounded);
}

export default function App({ lang, ui, common }: AppProps) {
  const [formula, setFormula] = useState(DEFAULT_FORMULA);
  const [gramsInput, setGramsInput] = useState(String(DEFAULT_GRAMS));
  const [molesInput, setMolesInput] = useState('1');
  const [lastEdited, setLastEdited] = useState<ConverterMode>('grams');

  const result = calculateMolarMass(formula);
  const molarMass = result.ok ? result.molarMass : null;

  useEffect(() => {
    if (molarMass === null || molarMass <= 0) return;
    if (lastEdited === 'grams') {
      const g = gramsInput.trim() === '' ? Number.NaN : Number(gramsInput);
      const mol = gramsToMoles(g, molarMass);
      if (mol !== null) {
        setMolesInput(formatInputNumber(mol));
      }
    } else {
      const m = molesInput.trim() === '' ? Number.NaN : Number(molesInput);
      const g = molesToGrams(m, molarMass);
      if (g !== null) {
        setGramsInput(formatInputNumber(g));
      }
    }
    // Keep the inactive field synced whenever the parsed molar mass changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [molarMass]);

  const handleGramsChange = (raw: string) => {
    setGramsInput(raw);
    setLastEdited('grams');
    if (molarMass === null) return;
    const val = raw.trim() === '' ? Number.NaN : Number(raw);
    const mol = gramsToMoles(val, molarMass);
    setMolesInput(mol === null ? '' : formatInputNumber(mol));
  };

  const handleMolesChange = (raw: string) => {
    setMolesInput(raw);
    setLastEdited('moles');
    if (molarMass === null) return;
    const val = raw.trim() === '' ? Number.NaN : Number(raw);
    const g = molesToGrams(val, molarMass);
    setGramsInput(g === null ? '' : formatInputNumber(g));
  };

  const handleReset = () => {
    setFormula(DEFAULT_FORMULA);
    setGramsInput(String(DEFAULT_GRAMS));
    setMolesInput('1');
    setLastEdited('grams');
  };

  const activeRaw = lastEdited === 'grams' ? gramsInput : molesInput;
  const activeNumber = activeRaw.trim() === '' ? Number.NaN : Number(activeRaw);
  const converterInvalid =
    result.ok && activeRaw.trim() !== '' && (!Number.isFinite(activeNumber) || activeNumber < 0);

  const fmtMass = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  const fmtInt = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 0 });
  const fmtPct = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const summaryText = result.ok
    ? [
        ui.summaryTitle,
        `${ui.formulaNormalizedLabel}: ${result.normalizedFormula}`,
        `${ui.molarMassLabel}: ${fmtMass(result.molarMass)} ${ui.unitGPerMol}`,
        `${ui.empiricalLabel}: ${result.empiricalFormula}`,
        `${ui.totalAtomsLabel}: ${fmtInt(result.totalAtoms)}`,
        '',
        ...result.elements.map(
          (el) =>
            `${el.symbol} (${el.name}): ${el.count} × ${fmtMass(el.atomicMass)} = ${fmtMass(el.subtotal)} ${ui.unitGPerMol} (${fmtPct(el.percent)}${ui.unitPercent})`,
        ),
      ].join('\n')
    : '';

  const csvText = result.ok
    ? buildBreakdownCsv(
        result,
        {
          symbol: ui.colSymbol,
          element: ui.colElement,
          count: ui.colCount,
          atomicMass: ui.colAtomicMass,
          subtotal: ui.colSubtotal,
          massPercent: ui.colPercent,
        },
        csvLayoutFor(lang),
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <label>
          {ui.formulaLabel}
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.formulaPlaceholder}
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
          />
        </label>
        <p className="meta">{ui.formulaHint}</p>

        <div className="stack">
          <span>{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {FORMULA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={formula.trim() === preset.formula}
                onClick={() => setFormula(preset.formula)}
              >
                {getPresetLabel(ui, preset.id)}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <h3>{ui.converterHeading}</h3>
          <div className="pair">
            <label>
              {ui.gramsLabel}
              <input
                type="number"
                dir="ltr"
                min={0}
                step="any"
                value={gramsInput}
                disabled={!result.ok}
                onChange={(e) => handleGramsChange(e.target.value)}
              />
            </label>
            <label>
              {ui.molesLabel}
              <input
                type="number"
                dir="ltr"
                min={0}
                step="any"
                value={molesInput}
                disabled={!result.ok}
                onChange={(e) => handleMolesChange(e.target.value)}
              />
            </label>
          </div>
          {converterInvalid ? (
            <p role="alert">{ui.converterError}</p>
          ) : (
            <p className="meta">{ui.converterHint}</p>
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={handleReset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!result.ok ? (
          <p role="alert">{getLocalizedError(ui, result)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.molarMassLabel}</span>
              <span className="stat" dir="ltr">
                {`${fmtMass(result.molarMass)} ${ui.unitGPerMol}`}
              </span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.formulaNormalizedLabel}</span>
                <strong dir="ltr">{result.normalizedFormula}</strong>
              </div>
              <div className="row">
                <span>{ui.empiricalLabel}</span>
                <strong dir="ltr">{result.empiricalFormula}</strong>
              </div>
              <div className="row">
                <span>{ui.totalAtomsLabel}</span>
                <strong dir="ltr">{fmtInt(result.totalAtoms)}</strong>
              </div>
              <div className="row">
                <span>{ui.elementCountLabel}</span>
                <strong dir="ltr">{fmtInt(result.elements.length)}</strong>
              </div>
            </div>

            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colSymbol}</th>
                    <th>{ui.colElement}</th>
                    <th>{ui.colCount}</th>
                    <th>{ui.colAtomicMass}</th>
                    <th>{ui.colSubtotal}</th>
                    <th>{ui.colPercent}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.elements.map((el) => (
                    <tr key={el.symbol}>
                      <td dir="ltr">
                        <strong>{el.symbol}</strong>
                      </td>
                      <td>{el.name}</td>
                      <td dir="ltr">{fmtInt(el.count)}</td>
                      <td dir="ltr">{fmtMass(el.atomicMass)}</td>
                      <td dir="ltr">{fmtMass(el.subtotal)}</td>
                      <td dir="ltr" style={{ minWidth: '6.5rem' }}>
                        <div>{`${fmtPct(el.percent)}${ui.unitPercent}`}</div>
                        <div
                          aria-hidden="true"
                          style={{
                            width: '100%',
                            height: '6px',
                            marginTop: '4px',
                            borderRadius: '999px',
                            background: 'rgba(128, 128, 128, 0.2)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.max(0, Math.min(100, el.percent))}%`,
                              height: '100%',
                              borderRadius: '999px',
                              background: 'var(--accent, #2563eb)',
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download common={common} text={csvText} name={ui.csvFilename} type="text/csv" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
