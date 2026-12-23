import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, localeDefaults } from '../../lib/i18n/format';
import { parseLocalizedNumber } from '../../lib/i18n/numbers.ts';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALL_UNITS,
  INGREDIENTS,
  buildConversionCsv,
  convertIngredient,
  getIngredient,
  type ConversionResult,
  type IngredientId,
  type Unit,
} from './convert';

const QUICK_AMOUNTS = [
  { label: '1/4', value: '0.25' },
  { label: '1/3', value: '0.333333' },
  { label: '1/2', value: '0.5' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
] as const;

const RESULT_UNITS: readonly { unit: Unit; key: keyof ConversionResult }[] = [
  { unit: 'g', key: 'grams' },
  { unit: 'kg', key: 'kg' },
  { unit: 'oz', key: 'oz' },
  { unit: 'lb', key: 'lb' },
  { unit: 'cup', key: 'cups' },
  { unit: 'tbsp', key: 'tbsp' },
  { unit: 'tsp', key: 'tsp' },
  { unit: 'floz', key: 'floz' },
  { unit: 'ml', key: 'ml' },
];

function formatValue(lang: AppProps['lang'], value: number, unit: Unit): string {
  const smallThreshold = unit === 'kg' || unit === 'lb' ? 0.001 : 0.01;
  if (value > 0 && value < smallThreshold) {
    return formatNumber(lang, value, { maximumSignificantDigits: 2 });
  }
  const maxDigits = unit === 'kg' || unit === 'lb' ? 3 : 2;
  return formatNumber(lang, value, { maximumFractionDigits: maxDigits });
}

export default function App({ lang, ui, common }: AppProps) {
  const [ingredientId, setIngredientId] = useState<IngredientId>('ap-flour');
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<Unit>('cup');

  // Reads "1,5" as 1.5 in Italian or Dutch and "1.5" in English. Text such as "0x10" is rejected.
  const parsedAmount = parseLocalizedNumber(amount, getLocale(lang).code) ?? Number.NaN;
  const result = convertIngredient(parsedAmount, unit, ingredientId);
  const ingredient = getIngredient(ingredientId);
  const ingredientName = ingredient ? ui[ingredient.uiKey] ?? '' : '';

  const rows = result
    ? RESULT_UNITS.map(({ unit: rowUnit, key }) => ({
        unit: rowUnit,
        unitLabel: ui[`unit_${rowUnit}`],
        value: formatValue(lang, result[key], rowUnit),
      }))
    : [];

  const csv = result
    ? buildConversionCsv(
        ingredientName,
        rows.map(({ unitLabel, value }) => ({ unitLabel, value })),
        [ui.colUnit, ui.colValue],
        localeDefaults(lang).csvDelimiter,
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputHeading}</h2>
        <label>
          {ui.ingredientLabel}
          <select
            value={ingredientId}
            onChange={(e) => setIngredientId(e.target.value as IngredientId)}
          >
            {INGREDIENTS.map((item) => (
              <option key={item.id} value={item.id}>
                {ui[item.uiKey]}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            {ui.amountLabel}
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={result ? undefined : true}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            {ui.unitLabel}
            <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
              {ALL_UNITS.map((u) => (
                <option key={u} value={u}>
                  {ui[`unit_${u}`]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="actions" role="group" aria-label={ui.quickAmountsLabel}>
          {QUICK_AMOUNTS.map((item) => (
            <button
              key={item.label}
              type="button"
              className="btn"
              aria-pressed={parsedAmount === Number(item.value)}
              onClick={() =>
                setAmount(
                  formatNumber(lang, Number(item.value), {
                    useGrouping: false,
                    maximumFractionDigits: 6,
                  }),
                )
              }
            >
              {item.label}
            </button>
          ))}
        </div>
        {ingredient && (
          <p className="meta">
            {ui.referenceLabel}: {ui.referenceUnit} = {formatNumber(lang, ingredient.gramsPerCup)}{' '}
            {ui.unitShort_g}
          </p>
        )}
        <p className="meta">{ui.densityNote}</p>
        {!result && <p role="alert">{ui.errorRange}</p>}
      </div>
      <div className="panel stack">
        <h2>{ui.metricGramsHeading}</h2>
        {result && (
          <>
            <div aria-live="polite">
              <span className="stat">
                {formatValue(lang, result.grams, 'g')} {ui.unitShort_g}
              </span>
            </div>
            <h3>{ui.allConversionsHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colUnit}</th>
                    <th>{ui.colValue}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.unit}>
                      <td>{row.unitLabel}</td>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="ingredient-conversion.csv"
                type="text/csv"
              />
              <Copy common={common} text={csv} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
