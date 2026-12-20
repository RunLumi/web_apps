import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AMINO_ACID_RESIDUE_MASS_DA,
  analyzeSequence,
  calculateProteinWeightDa,
  CODON_VISUAL_COLORS,
  computeAminoAcidComposition,
  formatTriplets,
  MAX_SEQUENCE_LENGTH,
  parseSequenceInput,
  READING_FRAME_IDS,
  SEQUENCE_PRESETS,
  type AminoAcidProperty,
  type AminoAcidStat,
  type CodonEntry,
  type CodonVisualClass,
  type DnaStrandMode,
  type ParseFailure,
  type ReadingFrameId,
} from './genetics';

function fmtTemplate(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [key, val] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, String(val));
  }
  return out;
}

function getPropertyLabel(ui: Record<string, string>, cls: CodonVisualClass): string {
  switch (cls) {
    case 'start':
      return ui.legendStart;
    case 'stop':
      return ui.legendStop;
    case 'hydrophobic':
      return ui.legendHydrophobic;
    case 'polar':
      return ui.legendPolar;
    case 'positive':
      return ui.legendPositive;
    case 'negative':
      return ui.legendNegative;
  }
}

function getErrorMessage(
  ui: Record<string, string>,
  lang: AppProps['lang'],
  failure: ParseFailure,
): string {
  switch (failure.code) {
    case 'empty':
      return ui.errorEmpty;
    case 'mixed_tu':
      return ui.errorMixedTu;
    case 'invalid_chars':
      return fmtTemplate(ui.errorInvalidChars, {
        chars: failure.invalidChars.join(', '),
      });
    case 'too_long':
      return fmtTemplate(ui.errorTooLong, {
        length: formatNumber(lang, failure.length, { maximumFractionDigits: 0 }),
        max: formatNumber(lang, MAX_SEQUENCE_LENGTH, { maximumFractionDigits: 0 }),
      });
  }
}

function formatOneDecimal(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatThreeDecimals(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

function AminoAcidBarChart({
  lang,
  ui,
  frameId,
  stats,
  totalAa,
  selectedCode1,
  onSelect,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  frameId: ReadingFrameId;
  stats: readonly AminoAcidStat[];
  totalAa: number;
  selectedCode1: string | null;
  onSelect: (code1: string) => void;
}) {
  if (stats.length === 0) {
    return <p className="meta">{ui.chartEmpty}</p>;
  }

  const maxCount = Math.max(...stats.map((s) => s.count), 1);
  const svgWidth = 640;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 26;
  const padBottom = 42;
  const chartHeight = 160;
  const svgHeight = padTop + chartHeight + padBottom;
  const plotWidth = svgWidth - padLeft - padRight;
  const slotWidth = plotWidth / stats.length;
  const barWidth = Math.max(14, Math.min(44, slotWidth * 0.68));
  const yTicks = maxCount <= 5 ? Array.from({ length: maxCount + 1 }, (_, i) => i) : [0, Math.round(maxCount / 2), maxCount];

  const ariaLabel = fmtTemplate(ui.chartAriaTemplate, {
    frame: frameId,
    total: formatNumber(lang, totalAa, { maximumFractionDigits: 0 }),
    unique: formatNumber(lang, stats.length, { maximumFractionDigits: 0 }),
  });

  return (
    <div className="gc-chart-wrap">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        role="img"
        aria-label={ariaLabel}
        className="gc-chart-svg"
      >
        {yTicks.map((tick) => {
          const y = padTop + chartHeight - (tick / maxCount) * chartHeight;
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={padLeft}
                x2={svgWidth - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.35 : 0.12}
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                fillOpacity="0.72"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {stats.map((item, idx) => {
          const barH = Math.max(4, (item.count / maxCount) * chartHeight);
          const xCenter = padLeft + idx * slotWidth + slotWidth / 2;
          const x = xCenter - barWidth / 2;
          const y = padTop + chartHeight - barH;
          const color = CODON_VISUAL_COLORS[item.property];
          const isSelected = selectedCode1 === item.code1;

          return (
            <g
              key={item.code1}
              className="gc-chart-bar-group"
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${ui[item.nameKey]} (${item.code3}): ${item.count}`}
              onClick={() => onSelect(item.code1)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.code1);
                }
              }}
            >
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="4"
                fill={color.bar}
                fillOpacity={isSelected ? 1 : 0.86}
                stroke={isSelected ? '#0f172a' : color.border}
                strokeWidth={isSelected ? 2 : 0.8}
              />
              <text
                x={xCenter}
                y={y - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="currentColor"
              >
                {item.count}
              </text>
              <text
                x={xCenter}
                y={padTop + chartHeight + 16}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="currentColor"
              >
                {item.code1}
              </text>
              <text
                x={xCenter}
                y={padTop + chartHeight + 29}
                textAnchor="middle"
                fontSize="8.5"
                fill="currentColor"
                fillOpacity="0.68"
              >
                {item.code3}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const CODON_CSS = `
.gc-textarea {
  width: 100%;
  min-height: 6.2rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.92rem;
  line-height: 1.45;
  resize: vertical;
}
.gc-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  border: 1px solid rgba(15, 23, 42, 0.16);
}
.gc-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
}
.gc-gc-track {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.28);
  overflow: hidden;
  margin-top: 0.35rem;
}
.gc-gc-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9, #10b981);
}
.gc-seq-list {
  display: grid;
  gap: 0.85rem;
}
.gc-seq-block {
  display: grid;
  gap: 0.35rem;
}
.gc-seq-output {
  display: block;
  width: 100%;
  max-height: 7.5rem;
  overflow: auto;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 0.86rem;
  line-height: 1.5;
}
.gc-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.gc-legend-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  border: 1.5px solid transparent;
}
.gc-codon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(74px, 1fr));
  gap: 0.4rem;
}
.gc-codon-tile {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  padding: 0.42rem 0.28rem;
  border-radius: 8px;
  border: 1.5px solid transparent;
  cursor: pointer;
  font: inherit;
  line-height: 1.15;
  text-align: center;
  transition: transform 110ms ease, box-shadow 110ms ease;
}
.gc-codon-tile:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
}
.gc-codon-tile:focus-visible {
  outline: 2.5px solid currentColor;
  outline-offset: 2px;
}
.gc-codon-tile-orf {
  box-shadow: inset 0 0 0 1.5px rgba(22, 163, 74, 0.75);
}
.gc-codon-tile-selected {
  box-shadow: 0 0 0 2.5px #0f172a, 0 4px 12px rgba(15, 23, 42, 0.2);
}
.gc-codon-pos {
  font-size: 0.62rem;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}
.gc-codon-triplet {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.88rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}
.gc-codon-aa {
  font-size: 0.72rem;
  font-weight: 700;
}
.gc-orf-banner {
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  border: 1.5px solid #16a34a;
  background: #dcfce7;
  color: #14532d;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
}
.gc-orf-banner-empty {
  border-color: rgba(148, 163, 184, 0.5);
  background: transparent;
  color: inherit;
}
.gc-inspector {
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.45);
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem 1.25rem;
  align-items: center;
}
.gc-chart-wrap {
  width: 100%;
  overflow-x: auto;
}
.gc-chart-svg {
  display: block;
  width: 100%;
  min-width: 320px;
  max-width: 720px;
  height: auto;
}
.gc-chart-bar-group {
  cursor: pointer;
}
.gc-chart-bar-group:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
.gc-frame-row-active {
  background: rgba(59, 130, 246, 0.1);
}
.gc-preview-cell {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.82rem;
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (prefers-reduced-motion: reduce) {
  .gc-codon-tile {
    transition: none;
  }
}
`;

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = SEQUENCE_PRESETS[0];
  const [rawInput, setRawInput] = useState<string>(defaultPreset.raw);
  const [strandMode, setStrandMode] = useState<DnaStrandMode>(defaultPreset.strandMode);
  const [activeFrame, setActiveFrame] = useState<ReadingFrameId>('+1');
  const [selectedCodonIdx, setSelectedCodonIdx] = useState<number>(0);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);
  const [chartFilter, setChartFilter] = useState<'all' | Exclude<AminoAcidProperty, 'stop'>>('all');
  const [selectedAaCode, setSelectedAaCode] = useState<string | null>(null);

  const parsed = useMemo(() => parseSequenceInput(rawInput), [rawInput]);
  const analysis = useMemo(
    () => (parsed.ok ? analyzeSequence(parsed, strandMode) : null),
    [parsed, strandMode],
  );

  const frameData = analysis ? analysis.frames[activeFrame] : null;
  const composition = useMemo(
    () => (frameData ? computeAminoAcidComposition(frameData.codons) : null),
    [frameData],
  );

  const filteredChartStats = useMemo(() => {
    if (!composition) return [];
    if (chartFilter === 'all') return composition.stats;
    return composition.stats.filter((item) => item.property === chartFilter);
  }, [composition, chartFilter]);

  const activeSelectedCodon: CodonEntry | null = useMemo(() => {
    if (!frameData || frameData.codons.length === 0) return null;
    if (selectedCodonIdx >= 0 && selectedCodonIdx < frameData.codons.length) {
      return frameData.codons[selectedCodonIdx];
    }
    return frameData.codons[0];
  }, [frameData, selectedCodonIdx]);

  const activeAaStat: AminoAcidStat | null = useMemo(() => {
    if (filteredChartStats.length === 0) return null;
    if (selectedAaCode) {
      const found = filteredChartStats.find((s) => s.code1 === selectedAaCode);
      if (found) return found;
    }
    return filteredChartStats[0];
  }, [filteredChartStats, selectedAaCode]);

  const proteinMwDa = frameData ? calculateProteinWeightDa(frameData.seq1) : 0;
  const proteinMwKda = proteinMwDa / 1000;

  const handlePreset = (presetId: string) => {
    const preset = SEQUENCE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setRawInput(preset.raw);
    setStrandMode(preset.strandMode);
    setActivePresetId(preset.id);
    setSelectedCodonIdx(0);
    setSelectedAaCode(null);
    const parsedPreset = parseSequenceInput(preset.raw);
    if (parsedPreset.ok) {
      const result = analyzeSequence(parsedPreset, preset.strandMode);
      setActiveFrame(result.longestOverallOrf?.frame ?? '+1');
    } else {
      setActiveFrame('+1');
    }
  };

  const handleClear = () => {
    setRawInput('');
    setActivePresetId(null);
    setSelectedCodonIdx(0);
    setSelectedAaCode(null);
  };

  const handleSwitchFrame = (frame: ReadingFrameId) => {
    setActiveFrame(frame);
    setSelectedCodonIdx(0);
    setSelectedAaCode(null);
  };

  const activePreset = activePresetId
    ? SEQUENCE_PRESETS.find((p) => p.id === activePresetId) ?? null
    : null;

  const reportText = useMemo(() => {
    if (!analysis || !frameData) return '';
    const lines = [
      ui.reportTitle,
      analysis.header ? `${ui.headerLabel}: ${analysis.header}` : '',
      `${ui.detectedLabel}: ${analysis.molecule === 'rna' ? ui.moleculeRna : ui.moleculeDna}`,
      `${ui.metricLength}: ${analysis.biometrics.nucleotideLength} ${ui.unitNt}`,
      `${ui.metricGc}: ${formatOneDecimal(lang, analysis.biometrics.gcFraction * 100)}% (${analysis.biometrics.gcCount}/${analysis.biometrics.nucleotideLength})`,
      `${ui.metricTmWallace}: ${analysis.biometrics.tmWallaceC} ${ui.unitC}`,
      analysis.biometrics.tmSaltAdjustedC !== null
        ? `${ui.metricTmSalt}: ${formatOneDecimal(lang, analysis.biometrics.tmSaltAdjustedC)} ${ui.unitC}`
        : ui.metricTmShortNote,
      `${ui.codingDnaLabel}: ${formatTriplets(analysis.codingDna)}`,
      `${ui.templateDnaLabel}: ${formatTriplets(analysis.templateDna)}`,
      `${ui.revCompDnaLabel}: ${formatTriplets(analysis.reverseComplementDna)}`,
      `${ui.mrnaLabel}: ${formatTriplets(analysis.mrna)}`,
      `${ui.reportFrame}: ${frameData.frame}`,
      `${fmtTemplate(ui.seq3Label, { frame: frameData.frame })}: ${frameData.seq3}`,
      `${fmtTemplate(ui.seq1Label, { frame: frameData.frame })}: ${frameData.seq1}`,
      analysis.longestOverallOrf
        ? `${ui.reportOrf}: ${analysis.longestOverallOrf.frame} (${analysis.longestOverallOrf.ntStart}..${analysis.longestOverallOrf.ntEnd}, ${analysis.longestOverallOrf.lengthAa} ${ui.unitAa}, ${formatThreeDecimals(lang, analysis.longestOverallOrf.molecularWeightKda)} ${ui.unitKda}) ${analysis.longestOverallOrf.seq1}`
        : `${ui.reportOrf}: ${ui.noneValue}`,
    ];
    return lines.filter(Boolean).join('\n');
  }, [analysis, frameData, lang, ui]);

  const visualLegendOrder: readonly CodonVisualClass[] = [
    'start',
    'stop',
    'hydrophobic',
    'polar',
    'positive',
    'negative',
  ];

  const propertyFilterKeys: readonly Exclude<AminoAcidProperty, 'stop'>[] = [
    'hydrophobic',
    'polar',
    'positive',
    'negative',
  ];

  return (
    <div className="stack">
      <style>{CODON_CSS}</style>

      {/* Input & Controls Panel */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>{ui.inputHeading}</h2>
          <button type="button" className="btn" onClick={handleClear}>
            {ui.clearButton}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {SEQUENCE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`btn${activePresetId === preset.id ? ' primary' : ''}`}
                aria-pressed={activePresetId === preset.id}
                onClick={() => handlePreset(preset.id)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
          {activePreset && (
            <p className="meta" style={{ margin: 0 }}>
              {`${ui.activePresetPrefix}: ${ui[activePreset.noteKey]}`}
            </p>
          )}
        </div>

        <label>
          {ui.sequenceLabel}
          <textarea
            className="gc-textarea"
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            placeholder={ui.sequencePlaceholder}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setActivePresetId(null);
            }}
          />
        </label>

        {!parsed.ok && <p role="alert">{getErrorMessage(ui, lang, parsed)}</p>}

        <div className="pair">
          <div className="stack">
            <span>{ui.strandModeLabel}</span>
            <div className="actions" role="group" aria-label={ui.strandModeLabel}>
              <button
                type="button"
                className={`btn${strandMode === 'coding' ? ' primary' : ''}`}
                aria-pressed={strandMode === 'coding'}
                disabled={parsed.ok && parsed.molecule === 'rna'}
                onClick={() => setStrandMode('coding')}
              >
                {ui.strandCoding}
              </button>
              <button
                type="button"
                className={`btn${strandMode === 'template' ? ' primary' : ''}`}
                aria-pressed={strandMode === 'template'}
                disabled={parsed.ok && parsed.molecule === 'rna'}
                onClick={() => setStrandMode('template')}
              >
                {ui.strandTemplate}
              </button>
            </div>
            {parsed.ok && parsed.molecule === 'rna' && (
              <span className="meta">{ui.strandRnaAutoNote}</span>
            )}
          </div>

          <div className="stack">
            <span>{ui.frameLabel}</span>
            <div className="actions" role="group" aria-label={ui.frameLabel}>
              {READING_FRAME_IDS.map((fid) => (
                <button
                  key={fid}
                  type="button"
                  className={`btn${activeFrame === fid ? ' primary' : ''}`}
                  aria-pressed={activeFrame === fid}
                  dir="ltr"
                  onClick={() => handleSwitchFrame(fid)}
                >
                  {fid}
                </button>
              ))}
              {analysis?.longestOverallOrf && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSwitchFrame(analysis.longestOverallOrf!.frame)}
                >
                  {ui.jumpToOrf}
                </button>
              )}
            </div>
          </div>
        </div>

        {parsed.ok && (
          <div className="actions" aria-live="polite">
            <span className="gc-badge">
              {`${ui.detectedLabel}: ${parsed.molecule === 'rna' ? ui.moleculeRna : ui.moleculeDna}`}
            </span>
            {parsed.header && (
              <span className="gc-badge" dir="ltr">
                {`${ui.headerLabel}: ${parsed.header}`}
              </span>
            )}
            {parsed.strippedCharsCount > 0 && (
              <span className="meta">
                {fmtTemplate(ui.strippedNote, {
                  count: formatNumber(lang, parsed.strippedCharsCount, { maximumFractionDigits: 0 }),
                })}
              </span>
            )}
          </div>
        )}
      </div>

      {analysis && frameData && composition && (
        <>
          {/* Biometrics */}
          <div className="stack">
            <h2 style={{ margin: 0 }}>{ui.biometricsHeading}</h2>
            <div className="gc-stats-grid">
              <div className="panel stat">
                <span className="meta">{ui.metricLength}</span>
                <strong dir="ltr">
                  {`${formatNumber(lang, analysis.biometrics.nucleotideLength, { maximumFractionDigits: 0 })} ${ui.unitNt}`}
                </strong>
                <span className="meta">
                  {fmtTemplate(ui.metricLengthSub, {
                    codons: formatNumber(lang, frameData.codons.length, { maximumFractionDigits: 0 }),
                    aa: formatNumber(lang, composition.proteinLength, { maximumFractionDigits: 0 }),
                  })}
                </span>
              </div>

              <div className="panel stat">
                <span className="meta">{ui.metricGc}</span>
                <strong dir="ltr">
                  {`${formatOneDecimal(lang, analysis.biometrics.gcFraction * 100)}%`}
                </strong>
                <span className="meta">
                  {fmtTemplate(ui.metricGcSub, {
                    gc: formatNumber(lang, analysis.biometrics.gcCount, { maximumFractionDigits: 0 }),
                    total: formatNumber(lang, analysis.biometrics.nucleotideLength, { maximumFractionDigits: 0 }),
                  })}
                </span>
                <div className="gc-gc-track" aria-hidden="true">
                  <div
                    className="gc-gc-fill"
                    style={{ width: `${Math.min(100, Math.max(0, analysis.biometrics.gcFraction * 100))}%` }}
                  />
                </div>
              </div>

              <div className="panel stat">
                <span className="meta">{ui.metricTm}</span>
                <strong dir="ltr">
                  {`${formatNumber(lang, analysis.biometrics.tmWallaceC, { maximumFractionDigits: 0 })} ${ui.unitC}`}
                </strong>
                <span className="meta">
                  {analysis.biometrics.tmSaltAdjustedC !== null
                    ? `${ui.metricTmWallace} · ${ui.metricTmSalt}: ${formatOneDecimal(lang, analysis.biometrics.tmSaltAdjustedC)} ${ui.unitC}`
                    : `${ui.metricTmWallace} · ${ui.metricTmShortNote}`}
                </span>
              </div>

              <div className="panel stat">
                <span className="meta">{fmtTemplate(ui.metricMw, { frame: activeFrame })}</span>
                <strong dir="ltr">
                  {`${formatThreeDecimals(lang, proteinMwKda)} ${ui.unitKda}`}
                </strong>
                <span className="meta">
                  {fmtTemplate(ui.metricMwSub, {
                    da: formatNumber(lang, proteinMwDa, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Strands & Sequences Output Panel */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.strandsHeading}</h2>
              <Download
                common={common}
                text={reportText}
                name="dna-rna-translation-report.txt"
              />
            </div>

            <div className="gc-seq-list">
              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.codingDnaLabel}</strong>
                  <Copy text={analysis.codingDna} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {formatTriplets(analysis.codingDna)}
                </code>
              </div>

              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.templateDnaLabel}</strong>
                  <Copy text={analysis.templateDna} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {formatTriplets(analysis.templateDna)}
                </code>
              </div>

              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.revCompDnaLabel}</strong>
                  <Copy text={analysis.reverseComplementDna} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {formatTriplets(analysis.reverseComplementDna)}
                </code>
              </div>

              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.mrnaLabel}</strong>
                  <Copy text={analysis.mrna} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {formatTriplets(analysis.mrna)}
                </code>
              </div>

              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{fmtTemplate(ui.seq3Label, { frame: activeFrame })}</strong>
                  <Copy text={frameData.seq3} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {frameData.seq3 || ui.noneValue}
                </code>
              </div>

              <div className="gc-seq-block">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{fmtTemplate(ui.seq1Label, { frame: activeFrame })}</strong>
                  <Copy text={frameData.seq1} common={common} />
                </div>
                <code className="output gc-seq-output" dir="ltr">
                  {frameData.seq1 || ui.noneValue}
                </code>
              </div>
            </div>
          </div>

          {/* Color-Coded Codon Strip */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{fmtTemplate(ui.stripHeading, { frame: activeFrame })}</h2>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.stripHint}</p>

            <div className="gc-legend">
              {visualLegendOrder.map((cls) => {
                const c = CODON_VISUAL_COLORS[cls];
                return (
                  <span
                    key={cls}
                    className="gc-legend-pill"
                    style={{
                      background: c.bg,
                      borderColor: c.border,
                      color: c.text,
                    }}
                  >
                    {getPropertyLabel(ui, cls)}
                  </span>
                );
              })}
              <span
                className="gc-legend-pill"
                style={{
                  borderColor: '#16a34a',
                  boxShadow: 'inset 0 0 0 1.5px rgba(22, 163, 74, 0.75)',
                }}
              >
                {ui.legendOrf}
              </span>
            </div>

            {activeSelectedCodon && (
              <div className="gc-inspector" aria-live="polite">
                <span>
                  <span className="meta">{`${ui.codonInspectorLabel}: `}</span>
                  <strong dir="ltr">{activeSelectedCodon.codon}</strong>
                  {' → '}
                  <strong>{`${ui[activeSelectedCodon.nameKey]} (${activeSelectedCodon.code3} / ${activeSelectedCodon.code1})`}</strong>
                </span>
                <span>
                  <span className="meta">{`${ui.codonPositionLabel}: `}</span>
                  <strong dir="ltr">{`${activeSelectedCodon.ntStart}–${activeSelectedCodon.ntEnd} ${ui.unitNt}`}</strong>
                </span>
                <span>
                  <span className="meta">{`${ui.codonPropertyLabel}: `}</span>
                  <strong>{getPropertyLabel(ui, activeSelectedCodon.visualClass)}</strong>
                </span>
                <span>
                  <span className="meta">{`${ui.codonMassLabel}: `}</span>
                  <strong dir="ltr">
                    {activeSelectedCodon.isStop
                      ? ui.noneValue
                      : `${formatNumber(lang, AMINO_ACID_RESIDUE_MASS_DA[activeSelectedCodon.code1] ?? 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitDa}`}
                  </strong>
                </span>
              </div>
            )}

            {frameData.codons.length === 0 ? (
              <p className="meta">{fmtTemplate(ui.noCodonsNote, { frame: activeFrame })}</p>
            ) : (
              <div className="gc-codon-grid" role="group" aria-label={fmtTemplate(ui.stripHeading, { frame: activeFrame })}>
                {frameData.codons.map((entry) => {
                  const c = CODON_VISUAL_COLORS[entry.visualClass];
                  const isSelected = activeSelectedCodon?.index === entry.index;
                  return (
                    <button
                      key={`${activeFrame}-${entry.index}`}
                      type="button"
                      className={`gc-codon-tile${entry.inLongestOrf ? ' gc-codon-tile-orf' : ''}${isSelected ? ' gc-codon-tile-selected' : ''}`}
                      style={{
                        background: c.bg,
                        borderColor: entry.inLongestOrf ? '#16a34a' : c.border,
                        color: c.text,
                      }}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedCodonIdx(entry.index)}
                    >
                      <span className="gc-codon-pos" dir="ltr">{entry.ntStart}</span>
                      <span className="gc-codon-triplet" dir="ltr">{entry.codon}</span>
                      <span className="gc-codon-aa" dir="ltr">{`${entry.code1} · ${entry.code3}`}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {frameData.trailingBases && (
              <p className="meta" style={{ margin: 0 }}>
                {fmtTemplate(ui.trailingBasesNote, {
                  frame: activeFrame,
                  bases: frameData.trailingBases,
                })}
              </p>
            )}
          </div>

          {/* 6 Reading Frames & ORF Finder */}
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.framesHeading}</h2>

            {analysis.longestOverallOrf ? (
              <div className="gc-orf-banner">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>
                    {fmtTemplate(ui.orfBannerFound, {
                      frame: analysis.longestOverallOrf.frame,
                      start: formatNumber(lang, analysis.longestOverallOrf.ntStart, { maximumFractionDigits: 0 }),
                      end: formatNumber(lang, analysis.longestOverallOrf.ntEnd, { maximumFractionDigits: 0 }),
                      lenNt: formatNumber(lang, analysis.longestOverallOrf.lengthNt, { maximumFractionDigits: 0 }),
                      lenAa: formatNumber(lang, analysis.longestOverallOrf.lengthAa, { maximumFractionDigits: 0 }),
                      mw: formatThreeDecimals(lang, analysis.longestOverallOrf.molecularWeightKda),
                    })}
                  </strong>
                  <code dir="ltr" style={{ fontSize: '0.84rem', overflowWrap: 'anywhere' }}>
                    {fmtTemplate(ui.orfDetails, { seq: analysis.longestOverallOrf.seq1 })}
                  </code>
                </div>
                {activeFrame !== analysis.longestOverallOrf.frame && (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => handleSwitchFrame(analysis.longestOverallOrf!.frame)}
                  >
                    {ui.orfJumpButton}
                  </button>
                )}
              </div>
            ) : (
              <div className="gc-orf-banner gc-orf-banner-empty">
                <span>{ui.orfBannerNone}</span>
              </div>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colFrame}</th>
                    <th>{ui.colStrand}</th>
                    <th>{ui.colOrfs}</th>
                    <th>{ui.colLongestOrf}</th>
                    <th>{ui.colStops}</th>
                    <th>{ui.colPreview}</th>
                    <th>{ui.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.frameList.map((f) => {
                    const isActive = f.frame === activeFrame;
                    return (
                      <tr key={f.frame} className={isActive ? 'gc-frame-row-active' : undefined}>
                        <td>
                          <strong dir="ltr">{f.frame}</strong>
                        </td>
                        <td>{f.strand === 'forward' ? ui.strandForward : ui.strandReverse}</td>
                        <td dir="ltr">{formatNumber(lang, f.completeOrfs.length, { maximumFractionDigits: 0 })}</td>
                        <td dir="ltr">
                          {f.longestOrf
                            ? `${f.longestOrf.ntStart}–${f.longestOrf.ntEnd} (${f.longestOrf.lengthAa} ${ui.unitAa})`
                            : ui.noneValue}
                        </td>
                        <td dir="ltr">{formatNumber(lang, f.stopCount, { maximumFractionDigits: 0 })}</td>
                        <td className="gc-preview-cell" dir="ltr">
                          {f.seq1 || ui.noneValue}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn${isActive ? ' primary' : ''}`}
                            aria-pressed={isActive}
                            onClick={() => handleSwitchFrame(f.frame)}
                          >
                            {isActive ? ui.activeFrameTag : ui.switchFrame}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Amino Acid Frequency Chart */}
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>{fmtTemplate(ui.chartHeading, { frame: activeFrame })}</h2>

            <div className="actions" role="group" aria-label={ui.chartPropertyBreakdown}>
              <button
                type="button"
                className={`btn${chartFilter === 'all' ? ' primary' : ''}`}
                aria-pressed={chartFilter === 'all'}
                onClick={() => {
                  setChartFilter('all');
                  setSelectedAaCode(null);
                }}
              >
                {`${ui.chartFilterAll} (${formatNumber(lang, composition.proteinLength, { maximumFractionDigits: 0 })})`}
              </button>
              {propertyFilterKeys.map((prop) => {
                const c = CODON_VISUAL_COLORS[prop];
                const active = chartFilter === prop;
                return (
                  <button
                    key={prop}
                    type="button"
                    className="btn"
                    aria-pressed={active}
                    style={{
                      background: c.bg,
                      borderColor: active ? '#0f172a' : c.border,
                      color: c.text,
                      boxShadow: active ? 'inset 0 0 0 1.5px #0f172a' : undefined,
                    }}
                    onClick={() => {
                      setChartFilter(active ? 'all' : prop);
                      setSelectedAaCode(null);
                    }}
                  >
                    {`${getPropertyLabel(ui, prop)} (${formatNumber(lang, composition.propertyCounts[prop], { maximumFractionDigits: 0 })})`}
                  </button>
                );
              })}
            </div>

            {activeAaStat && (
              <p className="meta" aria-live="polite" style={{ margin: 0 }}>
                {fmtTemplate(ui.chartSelectedSummary, {
                  name: ui[activeAaStat.nameKey],
                  code3: activeAaStat.code3,
                  code1: activeAaStat.code1,
                  count: formatNumber(lang, activeAaStat.count, { maximumFractionDigits: 0 }),
                  share: formatPercent(lang, activeAaStat.fraction),
                })}
              </p>
            )}

            <AminoAcidBarChart
              lang={lang}
              ui={ui}
              frameId={activeFrame}
              stats={filteredChartStats}
              totalAa={composition.proteinLength}
              selectedCode1={activeAaStat?.code1 ?? null}
              onSelect={(code1) => setSelectedAaCode(code1)}
            />
          </div>
        </>
      )}
    </div>
  );
}
