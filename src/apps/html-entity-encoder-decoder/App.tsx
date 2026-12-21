import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCopy,
  IconPlus,
  IconRefresh,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_INSPECTOR_LIMIT,
  DEFAULT_PRESET,
  ENTITY_CATEGORIES,
  ENTITY_REFERENCE,
  PRESETS,
  decodeHtmlEntities,
  encodeHtmlEntities,
  filterReferenceEntities,
  formatDecimalEntity,
  formatHexEntity,
  formatUnicodeHex,
  getDisplayGlyph,
  getEntityCount,
  inspectCharacters,
  type CodecDirection,
  type DistributionStats,
  type EncodeMode,
  type EntityCategory,
  type PresetDef,
} from './entities';

type WorkspaceTab = 'codec' | 'reference';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function getPresetLabel(id: PresetDef['id'], ui: Record<string, string>): string {
  switch (id) {
    case 'typography':
      return ui.presetTypography;
    case 'xss':
      return ui.presetXss;
    case 'double':
      return ui.presetDouble;
    case 'email':
      return ui.presetEmail;
    case 'math':
      return ui.presetMath;
  }
}

function getCategoryLabel(
  cat: EntityCategory | 'all',
  ui: Record<string, string>,
): string {
  switch (cat) {
    case 'all':
      return ui.refCatAll;
    case 'xml':
      return ui.refCatXml;
    case 'punctuation':
      return ui.refCatPunctuation;
    case 'currency':
      return ui.refCatCurrency;
    case 'math':
      return ui.refCatMath;
    case 'arrows':
      return ui.refCatArrows;
    case 'greek':
      return ui.refCatGreek;
    case 'latin':
      return ui.refCatLatin;
  }
}

function CopyCell({
  value,
  display,
  ui,
  mono = true,
}: {
  value: string;
  display?: string;
  ui: Record<string, string>;
  mono?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className="btn"
      onClick={handleCopy}
      aria-label={fillTemplate(ui.copyCellAria, { value })}
      style={{
        padding: '0.2rem 0.45rem',
        fontSize: '0.82rem',
        minHeight: 'auto',
        gap: '0.25rem',
        whiteSpace: 'nowrap',
      }}
    >
      {mono ? <code dir="ltr">{display ?? value}</code> : <span>{display ?? value}</span>}
      {copied ? (
        <IconCheck size={14} aria-hidden />
      ) : (
        <IconCopy size={14} aria-hidden style={{ opacity: 0.65 }} />
      )}
    </button>
  );
}

function DistributionChart({
  lang,
  ui,
  distribution,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  distribution: DistributionStats;
}) {
  const bars = [
    {
      key: 'ascii',
      label: ui.chartAsciiSafe,
      value: distribution.asciiSafe,
      color: 'var(--muted, #64748b)',
    },
    {
      key: 'reserved',
      label: ui.chartReservedHtml,
      value: distribution.reservedHtml,
      color: '#d97706',
    },
    {
      key: 'nonAscii',
      label: ui.chartNonAscii,
      value: distribution.nonAscii,
      color: '#0891b2',
    },
    {
      key: 'entities',
      label: ui.chartEntities,
      value: distribution.entities,
      color: 'var(--accent, #2563eb)',
    },
  ];

  const charTotal =
    distribution.asciiSafe + distribution.reservedHtml + distribution.nonAscii;
  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  const ariaLabel = fillTemplate(ui.chartAriaLabel, {
    ascii: formatNumber(lang, distribution.asciiSafe),
    reserved: formatNumber(lang, distribution.reservedHtml),
    nonAscii: formatNumber(lang, distribution.nonAscii),
    entities: formatNumber(lang, distribution.entities),
  });

  const width = 420;
  const rowHeight = 40;
  const height = bars.length * rowHeight + 8;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {bars.map((bar, idx) => {
        const yTop = idx * rowHeight + 4;
        const barWidth = Math.max(
          bar.value > 0 ? 4 : 0,
          Math.round((bar.value / maxVal) * width),
        );
        const shareText =
          bar.key !== 'entities' && charTotal > 0
            ? ` (${formatPercent(lang, bar.value / charTotal)})`
            : '';
        return (
          <g key={bar.key} transform={`translate(0, ${yTop})`}>
            <text
              x={0}
              y={13}
              fill="currentColor"
              fontSize="12"
              fontWeight="600"
            >
              {bar.label}
            </text>
            <text
              x={width}
              y={13}
              textAnchor="end"
              fill="currentColor"
              fontSize="12"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, bar.value)}
              {shareText}
            </text>
            <rect
              x={0}
              y={20}
              width={width}
              height={10}
              rx={5}
              fill="var(--line, #e2e8f0)"
              opacity={0.65}
            />
            {barWidth > 0 && (
              <rect
                x={0}
                y={20}
                width={barWidth}
                height={10}
                rx={5}
                fill={bar.color}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [workspace, setWorkspace] = useState<WorkspaceTab>('codec');
  const [direction, setDirection] = useState<CodecDirection>(DEFAULT_PRESET.direction);
  const [encodeMode, setEncodeMode] = useState<EncodeMode>(DEFAULT_PRESET.encodeMode);
  const [useAposEntity, setUseAposEntity] = useState(false);
  const [multiPass, setMultiPass] = useState(true);
  const [allowLegacy, setAllowLegacy] = useState(false);
  const [mapWin1252, setMapWin1252] = useState(true);

  const [input, setInput] = useState(DEFAULT_PRESET.sample);
  const [activePreset, setActivePreset] = useState<PresetDef['id'] | ''>(
    DEFAULT_PRESET.id,
  );

  const [refQuery, setRefQuery] = useState('');
  const [refCategory, setRefCategory] = useState<EntityCategory | 'all'>('all');

  const encodeResult = useMemo(() => {
    if (direction !== 'encode') return null;
    return encodeHtmlEntities(input, { mode: encodeMode, useAposEntity });
  }, [direction, input, encodeMode, useAposEntity]);

  const decodeResult = useMemo(() => {
    if (direction !== 'decode') return null;
    return decodeHtmlEntities(input, { allowLegacy, multiPass, mapWin1252 });
  }, [direction, input, allowLegacy, multiPass, mapWin1252]);

  const activeOk =
    direction === 'encode'
      ? Boolean(encodeResult && encodeResult.ok)
      : Boolean(decodeResult && decodeResult.ok);

  const outputText =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.value
        : ''
      : decodeResult?.ok
        ? decodeResult.value
        : '';

  const inspectionSource =
    direction === 'encode'
      ? input
      : decodeResult?.ok
        ? decodeResult.value
        : '';

  const inspector = useMemo(
    () => inspectCharacters(inspectionSource, DEFAULT_INSPECTOR_LIMIT),
    [inspectionSource],
  );

  const hasInterestingChars = useMemo(
    () => inspector.rows.some((r) => r.isReserved || r.isNonAscii || r.codePoint < 0x20),
    [inspector.rows],
  );

  const filteredRef = useMemo(
    () => filterReferenceEntities(refQuery, refCategory),
    [refQuery, refCategory],
  );

  const totalRefCount = useMemo(() => getEntityCount(), []);

  const applyPreset = (preset: PresetDef) => {
    setDirection(preset.direction);
    setEncodeMode(preset.encodeMode);
    setMultiPass(preset.multiPass);
    setInput(preset.sample);
    setActivePreset(preset.id);
    setWorkspace('codec');
  };

  const handleSwap = () => {
    if (!outputText) return;
    setInput(outputText);
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
    setActivePreset('');
  };

  const handleInsertFromRef = (text: string) => {
    setInput((prev) => prev + text);
    setActivePreset('');
    setWorkspace('codec');
  };

  const statsInputChars =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.inputChars
        : 0
      : decodeResult?.ok
        ? decodeResult.inputChars
        : 0;

  const statsOutputChars =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.outputChars
        : 0
      : decodeResult?.ok
        ? decodeResult.outputChars
        : 0;

  const statsEntities =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.encodedCount
        : 0
      : decodeResult?.ok
        ? decodeResult.entitiesDecoded
        : 0;

  const statsRatio =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.ratio
        : 0
      : decodeResult?.ok
        ? decodeResult.ratio
        : 0;

  const activeDistribution: DistributionStats =
    direction === 'encode'
      ? encodeResult?.ok
        ? encodeResult.distribution
        : { asciiSafe: 0, reservedHtml: 0, nonAscii: 0, entities: 0 }
      : decodeResult?.ok
        ? decodeResult.distribution
        : { asciiSafe: 0, reservedHtml: 0, nonAscii: 0, entities: 0 };

  return (
    <div className="stack">
      <div className="actions" role="tablist" aria-label={ui.workspaceGroupLabel}>
        <button
          type="button"
          role="tab"
          className={workspace === 'codec' ? 'btn primary' : 'btn'}
          aria-selected={workspace === 'codec'}
          onClick={() => setWorkspace('codec')}
        >
          {ui.tabCodec}
        </button>
        <button
          type="button"
          role="tab"
          className={workspace === 'reference' ? 'btn primary' : 'btn'}
          aria-selected={workspace === 'reference'}
          onClick={() => setWorkspace('reference')}
        >
          {ui.tabReference} ({formatNumber(lang, totalRefCount)})
        </button>
      </div>

      {workspace === 'codec' && (
        <div className="split">
          <div className="stack">
            <div className="actions" role="tablist" aria-label={ui.directionGroupLabel}>
              <button
                type="button"
                role="tab"
                className={direction === 'encode' ? 'btn primary' : 'btn'}
                aria-selected={direction === 'encode'}
                onClick={() => setDirection('encode')}
              >
                {ui.tabEncode}
              </button>
              <button
                type="button"
                role="tab"
                className={direction === 'decode' ? 'btn primary' : 'btn'}
                aria-selected={direction === 'decode'}
                onClick={() => setDirection('decode')}
              >
                {ui.tabDecode}
              </button>
            </div>

            <div className="stack">
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={activePreset === preset.id ? 'btn primary' : 'btn'}
                    onClick={() => applyPreset(preset)}
                    style={{ fontSize: '0.85rem', padding: '0.35rem 0.65rem' }}
                  >
                    {getPresetLabel(preset.id, ui)}
                  </button>
                ))}
              </div>
            </div>

            {direction === 'encode' && (
              <div className="stack">
                <label htmlFor="html-entity-mode">
                  {ui.encodeModeLabel}
                  <select
                    id="html-entity-mode"
                    value={encodeMode}
                    onChange={(e) => setEncodeMode(e.target.value as EncodeMode)}
                  >
                    <option value="minimal">{ui.modeMinimal}</option>
                    <option value="named">{ui.modeNamed}</option>
                    <option value="decimal">{ui.modeDecimal}</option>
                    <option value="hex">{ui.modeHex}</option>
                    <option value="non-ascii">{ui.modeNonAscii}</option>
                    <option value="all">{ui.modeAll}</option>
                  </select>
                </label>

                {encodeMode === 'minimal' && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={useAposEntity}
                      onChange={(e) => setUseAposEntity(e.target.checked)}
                    />
                    {ui.useAposLabel}
                  </label>
                )}
              </div>
            )}

            {direction === 'decode' && (
              <div className="stack">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={multiPass}
                    onChange={(e) => setMultiPass(e.target.checked)}
                  />
                  {ui.multiPassLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={allowLegacy}
                    onChange={(e) => setAllowLegacy(e.target.checked)}
                  />
                  {ui.allowLegacyLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={mapWin1252}
                    onChange={(e) => setMapWin1252(e.target.checked)}
                  />
                  {ui.mapWin1252Label}
                </label>
              </div>
            )}

            <div className="stack">
              <div className="row">
                <label htmlFor="html-entity-input">
                  {direction === 'encode' ? ui.inputEncodeLabel : ui.inputDecodeLabel}
                </label>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (input) {
                      setInput('');
                      setActivePreset('');
                    } else {
                      applyPreset(DEFAULT_PRESET);
                    }
                  }}
                >
                  <IconRefresh size={16} aria-hidden />
                  {input ? ui.clear : ui.loadSample}
                </button>
              </div>
              <textarea
                id="html-entity-input"
                dir="ltr"
                rows={6}
                spellCheck={false}
                placeholder={
                  direction === 'encode'
                    ? ui.inputEncodePlaceholder
                    : ui.inputDecodePlaceholder
                }
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setActivePreset('');
                }}
              />
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={!outputText}
                onClick={handleSwap}
              >
                <IconArrowsExchange size={18} aria-hidden />
                {ui.swapLabel}
              </button>
            </div>

            <p className="meta">{ui.privacyNote}</p>
          </div>

          <div className="panel stack" aria-live="polite">
            <div className="pair">
              <div className="stat">
                <span>{ui.statInputChars}</span>
                <strong>{activeOk ? formatNumber(lang, statsInputChars) : '—'}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputChars}</span>
                <strong>{activeOk ? formatNumber(lang, statsOutputChars) : '—'}</strong>
              </div>
              <div className="stat">
                <span>
                  {direction === 'encode'
                    ? ui.statEntitiesEncoded
                    : ui.statEntitiesDecoded}
                </span>
                <strong>{activeOk ? formatNumber(lang, statsEntities) : '—'}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSizeChange}</span>
                <strong dir="ltr">
                  {activeOk && statsInputChars > 0
                    ? formatNumber(lang, statsRatio, {
                        style: 'percent',
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                        signDisplay: 'exceptZero',
                      })
                    : '—'}
                </strong>
              </div>
            </div>

            {direction === 'encode' && encodeResult?.ok && encodeResult.encodedCount > 0 && (
              <p className="meta">
                {fillTemplate(ui.breakdownSummary, {
                  named: formatNumber(lang, encodeResult.namedCount),
                  numeric: formatNumber(lang, encodeResult.numericCount),
                })}
              </p>
            )}

            {direction === 'decode' && decodeResult?.ok && (
              <div className="stack">
                {decodeResult.entitiesDecoded > 0 && (
                  <p className="meta">
                    {fillTemplate(ui.decodeBreakdownSummary, {
                      named: formatNumber(lang, decodeResult.namedDecoded),
                      decimal: formatNumber(lang, decodeResult.decimalDecoded),
                      hex: formatNumber(lang, decodeResult.hexDecoded),
                    })}
                    {decodeResult.legacyDecoded > 0
                      ? ` · ${fillTemplate(ui.legacyDecodedNote, {
                          count: formatNumber(lang, decodeResult.legacyDecoded),
                        })}`
                      : ''}
                  </p>
                )}

                {decodeResult.doubleEncodedDetected && (
                  <p
                    role="status"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.55rem 0.75rem',
                      borderRadius: 'var(--radius)',
                      border: '1px solid #d97706',
                      margin: 0,
                    }}
                  >
                    <IconAlertTriangle size={18} aria-hidden />
                    <span>
                      {multiPass
                        ? fillTemplate(ui.alertDoubleEncoded, {
                            count: formatNumber(lang, decodeResult.entitiesDecoded),
                            passes: formatNumber(lang, decodeResult.passesUsed),
                          })
                        : ui.alertDoubleEncodedHint}
                    </span>
                  </p>
                )}

                {decodeResult.stillEncoded && multiPass && (
                  <p role="alert">{ui.alertStillEncoded}</p>
                )}

                {decodeResult.win1252Remapped > 0 && (
                  <p className="meta">
                    {fillTemplate(ui.noteWin1252, {
                      count: formatNumber(lang, decodeResult.win1252Remapped),
                    })}
                  </p>
                )}

                {decodeResult.invalidNumericReplaced > 0 && (
                  <p className="meta">
                    {fillTemplate(ui.noteInvalidReplaced, {
                      count: formatNumber(lang, decodeResult.invalidNumericReplaced),
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="stack">
              <h2>
                {direction === 'encode'
                  ? ui.outputEncodedHeading
                  : ui.outputDecodedHeading}
              </h2>
              {!activeOk ? (
                <p role="alert">{ui.errorLimit}</p>
              ) : !input ? (
                <p className="meta">{ui.emptyPrompt}</p>
              ) : (
                <code
                  className="output"
                  dir="ltr"
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                  {outputText}
                </code>
              )}

              <div className="actions">
                <Copy common={common} text={outputText} />
                <Download
                  common={common}
                  text={outputText}
                  name={
                    direction === 'encode'
                      ? 'html-entities.txt'
                      : 'decoded-text.txt'
                  }
                />
                <Download
                  common={common}
                  text={outputText}
                  name={
                    direction === 'encode'
                      ? 'html-entities.html'
                      : 'decoded-text.html'
                  }
                  type="text/html"
                />
              </div>
            </div>

            <div className="stack">
              <h3>{ui.chartHeading}</h3>
              <DistributionChart
                lang={lang}
                ui={ui}
                distribution={activeDistribution}
              />
            </div>

            <div className="stack">
              <h3>{ui.inspectorHeading}</h3>
              {inspector.rows.length === 0 ? (
                <p className="meta">{ui.inspectorEmpty}</p>
              ) : (
                <>
                  <p className="meta">
                    {!hasInterestingChars
                      ? ui.inspectorFallbackNote
                      : ui.inspectorSubtitle}
                  </p>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colGlyph}</th>
                          <th scope="col">{ui.colUnicode}</th>
                          <th scope="col">{ui.colUtf8}</th>
                          <th scope="col">{ui.colNamed}</th>
                          <th scope="col">{ui.colDecimal}</th>
                          <th scope="col">{ui.colHex}</th>
                          <th scope="col">{ui.colCount}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inspector.rows.map((row) => (
                          <tr key={row.codePoint}>
                            <td>
                              <strong dir="ltr">{row.displayChar}</strong>
                            </td>
                            <td>
                              <CopyCell value={row.unicodeHex} ui={ui} />
                            </td>
                            <td>
                              <CopyCell value={row.utf8Hex} ui={ui} />
                            </td>
                            <td>
                              {row.namedEntity ? (
                                <CopyCell value={row.namedEntity} ui={ui} />
                              ) : (
                                <span className="meta">{ui.noNamedEntity}</span>
                              )}
                            </td>
                            <td>
                              <CopyCell value={row.decimalEntity} ui={ui} />
                            </td>
                            <td>
                              <CopyCell value={row.hexEntity} ui={ui} />
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, row.count)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {inspector.truncatedCount > 0 && (
                    <p className="meta">
                      {fillTemplate(ui.inspectorTruncated, {
                        shown: formatNumber(lang, inspector.rows.length),
                        total: formatNumber(lang, inspector.totalUniqueInteresting),
                      })}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {workspace === 'reference' && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.refHeading}</h2>
            <span className="meta">
              {fillTemplate(ui.refCountLabel, {
                shown: formatNumber(lang, filteredRef.length),
                total: formatNumber(lang, ENTITY_REFERENCE.length),
              })}
            </span>
          </div>

          <label htmlFor="html-entity-ref-search">
            {ui.refSearchLabel}
            <input
              id="html-entity-ref-search"
              type="search"
              placeholder={ui.refSearchPlaceholder}
              value={refQuery}
              onChange={(e) => setRefQuery(e.target.value)}
            />
          </label>

          <div className="actions">
            {(['all', ...ENTITY_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={refCategory === cat ? 'btn primary' : 'btn'}
                onClick={() => setRefCategory(cat)}
                style={{ fontSize: '0.85rem', padding: '0.35rem 0.65rem' }}
              >
                {getCategoryLabel(cat, ui)}
              </button>
            ))}
          </div>

          {filteredRef.length === 0 ? (
            <p className="meta">{ui.refEmpty}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colGlyph}</th>
                    <th scope="col">{ui.colDescription}</th>
                    <th scope="col">{ui.colNamed}</th>
                    <th scope="col">{ui.colDecimal}</th>
                    <th scope="col">{ui.colHex}</th>
                    <th scope="col">{ui.colUnicode}</th>
                    <th scope="col">{ui.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRef.map((entry) => {
                    const named = `&${entry.name};`;
                    const dec = formatDecimalEntity(entry.codePoint);
                    const hex = formatHexEntity(entry.codePoint);
                    const uni = formatUnicodeHex(entry.codePoint);
                    return (
                      <tr key={entry.name}>
                        <td>
                          <CopyCell
                            value={entry.char}
                            display={getDisplayGlyph(entry.codePoint)}
                            ui={ui}
                            mono={false}
                          />
                        </td>
                        <td>{entry.label}</td>
                        <td>
                          <CopyCell value={named} ui={ui} />
                        </td>
                        <td>
                          <CopyCell value={dec} ui={ui} />
                        </td>
                        <td>
                          <CopyCell value={hex} ui={ui} />
                        </td>
                        <td>
                          <CopyCell value={uni} ui={ui} />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={fillTemplate(ui.insertAria, {
                              value: direction === 'decode' ? named : entry.char,
                            })}
                            onClick={() =>
                              handleInsertFromRef(
                                direction === 'decode' ? named : entry.char,
                              )
                            }
                            style={{
                              padding: '0.2rem 0.5rem',
                              fontSize: '0.82rem',
                              minHeight: 'auto',
                              gap: '0.25rem',
                            }}
                          >
                            <IconPlus size={14} aria-hidden />
                            {ui.insertBtn}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
