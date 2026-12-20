import { useMemo, useRef, useState } from 'react';
import {
  IconArrowDown,
  IconArrowUp,
  IconPlus,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_ROWS,
  DEFAULT_SEED,
  DEFAULT_TABLE_NAME,
  MAX_DECIMALS,
  MAX_FIELDS,
  MAX_NULL_PERCENT,
  MAX_ROWS,
  MAX_SEED,
  MIN_DECIMALS,
  MIN_NULL_PERCENT,
  MIN_ROWS,
  OUTPUT_FORMAT_IDS,
  PRESET_IDS,
  defaultFieldDefaults,
  generateMockData,
  getPresetFields,
  getPresetTableName,
  parseSeedInput,
  randomSeed,
  type FieldConfig,
  type FieldTypeId,
  type GeneratorError,
  type GeneratorResult,
  type JsonIndent,
  type OutputFormatId,
  type PresetId,
} from './mock';

const TYPE_GROUPS: readonly { labelKey: string; types: readonly FieldTypeId[] }[] = [
  {
    labelKey: 'groupIdentity',
    types: ['id', 'uuid', 'fullName', 'firstName', 'lastName', 'username', 'email', 'phone'],
  },
  {
    labelKey: 'groupBusiness',
    types: ['company', 'jobTitle', 'domain', 'url', 'ipv4'],
  },
  {
    labelKey: 'groupLocation',
    types: ['city', 'country', 'postalCode'],
  },
  {
    labelKey: 'groupData',
    types: ['integer', 'float', 'currency', 'boolean', 'enum', 'date', 'timestamp', 'sentence'],
  },
];

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function getPresetLabel(ui: Record<string, string>, preset: PresetId): string {
  switch (preset) {
    case 'users':
      return ui.presetUsers;
    case 'orders':
      return ui.presetOrders;
    case 'invoices':
      return ui.presetInvoices;
    case 'products':
      return ui.presetProducts;
    case 'iot':
      return ui.presetIot;
    default:
      return ui.presetUsers;
  }
}

function getFormatLabel(ui: Record<string, string>, format: OutputFormatId): string {
  switch (format) {
    case 'json':
      return ui.formatJson;
    case 'csv':
      return ui.formatCsv;
    case 'tsv':
      return ui.formatTsv;
    case 'sql':
      return ui.formatSql;
    case 'table':
      return ui.formatTable;
    default:
      return ui.formatJson;
  }
}

function getFieldTypeLabel(ui: Record<string, string>, type: FieldTypeId): string {
  return ui[`type_${type}`] ?? type;
}

function getErrorMessage(
  ui: Record<string, string>,
  lang: AppProps['lang'],
  error: GeneratorError,
  fieldName?: string,
  fieldIndex?: number,
): string {
  const safeName = fieldName ?? '';
  const displayIndex = formatNumber(lang, (fieldIndex ?? 0) + 1);
  switch (error) {
    case 'no-fields':
      return ui.errorNoFields;
    case 'too-many-fields':
      return interpolate(ui.errorTooManyFields, { max: formatNumber(lang, MAX_FIELDS) });
    case 'empty-field-name':
      return interpolate(ui.errorEmptyFieldName, { index: displayIndex });
    case 'duplicate-field-name':
      return interpolate(ui.errorDuplicateFieldName, { name: safeName });
    case 'invalid-rows':
      return interpolate(ui.errorInvalidRows, {
        min: formatNumber(lang, MIN_ROWS),
        max: formatNumber(lang, MAX_ROWS),
      });
    case 'invalid-seed':
      return interpolate(ui.errorInvalidSeed, { max: formatNumber(lang, MAX_SEED) });
    case 'invalid-null-percent':
      return interpolate(ui.errorInvalidNullPercent, { name: safeName });
    case 'invalid-range':
      return interpolate(ui.errorInvalidRange, { name: safeName });
    case 'invalid-decimals':
      return interpolate(ui.errorInvalidDecimals, { name: safeName });
    case 'empty-enum':
      return interpolate(ui.errorEmptyEnum, { name: safeName });
    case 'invalid-table-name':
      return ui.errorInvalidTableName;
    default:
      return ui.errorGeneric;
  }
}

function parseOptionalNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export default function App({ lang, ui, common }: AppProps) {
  const nextIdRef = useRef(100);
  const [activePreset, setActivePreset] = useState<PresetId | null>('users');
  const [fields, setFields] = useState<FieldConfig[]>(() => getPresetFields('users'));
  const [rowsInput, setRowsInput] = useState<string>(String(DEFAULT_ROWS));
  const [seedInput, setSeedInput] = useState<string>(String(DEFAULT_SEED));
  const [format, setFormat] = useState<OutputFormatId>('json');
  const [jsonIndent, setJsonIndent] = useState<JsonIndent>(2);
  const [tableName, setTableName] = useState<string>(getPresetTableName('users'));

  const result = useMemo<GeneratorResult>(() => {
    const trimmedRows = rowsInput.trim();
    const rows = /^\d+$/u.test(trimmedRows) ? Number(trimmedRows) : Number.NaN;
    const parsedSeed = parseSeedInput(seedInput);
    if (!parsedSeed.ok) {
      return { ok: false, error: 'invalid-seed' };
    }
    return generateMockData({
      fields,
      rows,
      seed: parsedSeed.seed,
      format,
      jsonIndent,
      tableName,
    });
  }, [fields, rowsInput, seedInput, format, jsonIndent, tableName]);

  const handleApplyPreset = (preset: PresetId) => {
    setActivePreset(preset);
    setFields(getPresetFields(preset));
    setTableName(getPresetTableName(preset));
  };

  const handleReset = () => {
    setActivePreset('users');
    setFields(getPresetFields('users'));
    setRowsInput(String(DEFAULT_ROWS));
    setSeedInput(String(DEFAULT_SEED));
    setFormat('json');
    setJsonIndent(2);
    setTableName(getPresetTableName('users'));
  };

  const handleRandomizeSeed = () => {
    setSeedInput(String(randomSeed()));
  };

  const handleAddField = () => {
    if (fields.length >= MAX_FIELDS) return;
    setActivePreset(null);
    const existingNames = new Set(fields.map((f) => f.name.trim()));
    let suffix = fields.length + 1;
    let candidate = `field_${suffix}`;
    while (existingNames.has(candidate)) {
      suffix++;
      candidate = `field_${suffix}`;
    }
    const id = `f_${nextIdRef.current++}`;
    setFields([...fields, { id, name: candidate, type: 'fullName', nullPercent: 0 }]);
  };

  const handleUpdateField = (id: string, patch: Partial<FieldConfig>) => {
    setActivePreset(null);
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleTypeChange = (id: string, nextType: FieldTypeId) => {
    setActivePreset(null);
    const defaults = defaultFieldDefaults(nextType);
    setFields((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        return {
          id: f.id,
          name: f.name,
          type: nextType,
          nullPercent: f.nullPercent,
          ...defaults,
        };
      }),
    );
  };

  const handleMoveField = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    setActivePreset(null);
    setFields((prev) => {
      const next = [...prev];
      const temp = next[index]!;
      next[index] = next[target]!;
      next[target] = temp;
      return next;
    });
  };

  const handleRemoveField = (id: string) => {
    setActivePreset(null);
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const safeFileBase = tableName.trim().replace(/[^\w-]+/g, '_') || DEFAULT_TABLE_NAME;
  const activeText = result.ok ? result.activeText : '';
  const jsonText = result.ok ? result.jsonText : '';
  const csvText = result.ok ? result.csvText : '';
  const tsvText = result.ok ? result.tsvText : '';
  const sqlText = result.ok ? result.sqlText : '';

  const nullPercentFormatted =
    result.ok && result.stats.totalCells > 0
      ? formatNumber(lang, result.stats.nullCells / result.stats.totalCells, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : formatNumber(lang, 0, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row">
          <span className="meta">{ui.presetsLabel}</span>
          <button type="button" className="btn" onClick={handleReset}>
            {common.reset}
          </button>
        </div>
        <div className="actions" role="group" aria-label={ui.presetsLabel}>
          {PRESET_IDS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={activePreset === preset ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset}
              onClick={() => handleApplyPreset(preset)}
            >
              {getPresetLabel(ui, preset)}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <h2>{ui.generationOptionsHeading}</h2>
            <div className="pair">
              <label>
                {ui.rowsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  min={MIN_ROWS}
                  max={MAX_ROWS}
                  step={1}
                  value={rowsInput}
                  onChange={(e) => setRowsInput(e.target.value)}
                />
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
                  aria-label={ui.randomizeSeed}
                  title={ui.randomizeSeed}
                  onClick={handleRandomizeSeed}
                >
                  <IconRefresh size={18} aria-hidden />
                  {ui.randomizeSeed}
                </button>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>{ui.schemaHeading}</h2>
              <span className="meta" dir="ltr">
                {interpolate(ui.fieldCountBadge, {
                  count: formatNumber(lang, fields.length),
                  max: formatNumber(lang, MAX_FIELDS),
                })}
              </span>
            </div>

            <div className="stack">
              {fields.map((field, index) => (
                <div key={field.id} className="panel stack">
                  <div className="pair">
                    <label>
                      {ui.fieldNameLabel}
                      <input
                        type="text"
                        dir="ltr"
                        spellCheck={false}
                        placeholder={ui.fieldNamePlaceholder}
                        value={field.name}
                        onChange={(e) => handleUpdateField(field.id, { name: e.target.value })}
                      />
                    </label>

                    <label>
                      {ui.fieldTypeLabel}
                      <select
                        value={field.type}
                        onChange={(e) => handleTypeChange(field.id, e.target.value as FieldTypeId)}
                      >
                        {TYPE_GROUPS.map((group) => (
                          <optgroup key={group.labelKey} label={ui[group.labelKey]}>
                            {group.types.map((typeId) => (
                              <option key={typeId} value={typeId}>
                                {getFieldTypeLabel(ui, typeId)}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="pair">
                    <label>
                      {ui.nullPercentLabel}
                      <input
                        type="number"
                        inputMode="numeric"
                        dir="ltr"
                        min={MIN_NULL_PERCENT}
                        max={MAX_NULL_PERCENT}
                        step={5}
                        value={Number.isFinite(field.nullPercent) ? field.nullPercent : ''}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            nullPercent: parseOptionalNumber(e.target.value),
                          })
                        }
                      />
                    </label>

                    {(field.type === 'integer' ||
                      field.type === 'float' ||
                      field.type === 'currency') && (
                      <>
                        <label>
                          {ui.minLabel}
                          <input
                            type="number"
                            dir="ltr"
                            step={field.type === 'integer' ? 1 : 'any'}
                            value={
                              field.min !== undefined && Number.isFinite(field.min)
                                ? field.min
                                : ''
                            }
                            onChange={(e) =>
                              handleUpdateField(field.id, {
                                min: parseOptionalNumber(e.target.value),
                              })
                            }
                          />
                        </label>
                        <label>
                          {ui.maxLabel}
                          <input
                            type="number"
                            dir="ltr"
                            step={field.type === 'integer' ? 1 : 'any'}
                            value={
                              field.max !== undefined && Number.isFinite(field.max)
                                ? field.max
                                : ''
                            }
                            onChange={(e) =>
                              handleUpdateField(field.id, {
                                max: parseOptionalNumber(e.target.value),
                              })
                            }
                          />
                        </label>
                      </>
                    )}

                    {field.type === 'float' && (
                      <label>
                        {ui.decimalsLabel}
                        <input
                          type="number"
                          dir="ltr"
                          min={MIN_DECIMALS}
                          max={MAX_DECIMALS}
                          step={1}
                          value={
                            field.decimals !== undefined && Number.isFinite(field.decimals)
                              ? field.decimals
                              : ''
                          }
                          onChange={(e) =>
                            handleUpdateField(field.id, {
                              decimals: parseOptionalNumber(e.target.value),
                            })
                          }
                        />
                      </label>
                    )}
                  </div>

                  {field.type === 'enum' && (
                    <label>
                      {ui.enumChoicesLabel}
                      <input
                        type="text"
                        dir="ltr"
                        spellCheck={false}
                        placeholder={ui.enumChoicesPlaceholder}
                        value={field.choices ?? ''}
                        onChange={(e) => handleUpdateField(field.id, { choices: e.target.value })}
                      />
                    </label>
                  )}

                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      disabled={index === 0}
                      aria-label={ui.moveUp}
                      title={ui.moveUp}
                      onClick={() => handleMoveField(index, -1)}
                    >
                      <IconArrowUp size={16} aria-hidden />
                      {ui.moveUp}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={index === fields.length - 1}
                      aria-label={ui.moveDown}
                      title={ui.moveDown}
                      onClick={() => handleMoveField(index, 1)}
                    >
                      <IconArrowDown size={16} aria-hidden />
                      {ui.moveDown}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeField}
                      title={ui.removeField}
                      onClick={() => handleRemoveField(field.id)}
                    >
                      <IconTrash size={16} aria-hidden />
                      {ui.removeField}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={fields.length >= MAX_FIELDS}
                onClick={handleAddField}
              >
                <IconPlus size={18} aria-hidden />
                {ui.addField}
              </button>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <p className="meta">{ui.safeDataNotice}</p>

          <div className="actions" role="tablist" aria-label={ui.formatTabsLabel}>
            {OUTPUT_FORMAT_IDS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                className={format === tab ? 'btn primary' : 'btn'}
                aria-selected={format === tab}
                onClick={() => setFormat(tab)}
              >
                {getFormatLabel(ui, tab)}
              </button>
            ))}
          </div>

          {format === 'json' && (
            <label>
              {ui.jsonIndentLabel}
              <select
                value={String(jsonIndent)}
                onChange={(e) => setJsonIndent(Number(e.target.value) as JsonIndent)}
              >
                <option value="2">{ui.jsonPretty}</option>
                <option value="0">{ui.jsonMinified}</option>
              </select>
            </label>
          )}

          {format === 'sql' && (
            <label>
              {ui.sqlTableNameLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.sqlTableNamePlaceholder}
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
              />
            </label>
          )}

          <div aria-live="polite" className="stack">
            {!result.ok ? (
              <p role="alert">
                {getErrorMessage(ui, lang, result.error, result.fieldName, result.fieldIndex)}
              </p>
            ) : (
              <>
                <div className="pair">
                  <div className="stat">
                    <span>{ui.statRows}</span>
                    <strong>{formatNumber(lang, result.stats.rows)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statFields}</span>
                    <strong>{formatNumber(lang, result.stats.fields)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statSize}</span>
                    <strong>
                      {formatNumber(lang, result.stats.outputBytes)} {ui.bytesUnit}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statSeed}</span>
                    <strong dir="ltr">{result.stats.seed}</strong>
                  </div>
                </div>

                <p className="meta">
                  {interpolate(ui.nullSummary, {
                    nulls: formatNumber(lang, result.stats.nullCells),
                    total: formatNumber(lang, result.stats.totalCells),
                    pct: nullPercentFormatted,
                  })}
                </p>

                {format === 'table' ? (
                  <div className="stack">
                    <div className="row">
                      <h3>{ui.previewHeading}</h3>
                      <span className="meta">
                        {interpolate(ui.previewHint, {
                          shown: formatNumber(lang, result.previewRows.length),
                          total: formatNumber(lang, result.stats.rows),
                        })}
                      </span>
                    </div>
                    <div className="table-scroll">
                      <table dir="ltr">
                        <thead>
                          <tr>
                            <th>{ui.rowNumber}</th>
                            {result.headers.map((header) => (
                              <th key={header}>{header}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {result.previewRows.map((row, rowIdx) => (
                            <tr key={rowIdx}>
                              <td>{formatNumber(lang, rowIdx + 1)}</td>
                              {row.map((cell, colIdx) => {
                                const colName = result.headers[colIdx]!;
                                const isNull = result.records[rowIdx]?.[colName] === null;
                                return (
                                  <td key={colIdx}>
                                    {isNull ? <span className="meta">{ui.nullBadge}</span> : cell}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <pre className="output" dir="ltr">
                    {activeText}
                  </pre>
                )}
              </>
            )}
          </div>

          <div className="actions">
            <Copy common={common} text={activeText} />
            <Download
              common={common}
              text={jsonText}
              name={`${safeFileBase}.json`}
              type="application/json"
            />
            <Download
              common={common}
              text={csvText}
              name={`${safeFileBase}.csv`}
              type="text/csv"
            />
            <Download
              common={common}
              text={tsvText}
              name={`${safeFileBase}.tsv`}
              type="text/tab-separated-values"
            />
            <Download
              common={common}
              text={sqlText}
              name={`${safeFileBase}.sql`}
              type="text/sql"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
