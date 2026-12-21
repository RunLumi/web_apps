import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildProjectionCsv,
  buildSummaryText,
  calculateRevenue,
  CREATOR_PRESETS,
  GEO_MULTIPLIERS,
  LIMITS,
  NICHE_BENCHMARKS,
  QUICK_GOAL_PRESETS,
  SPONSOR_DEFAULT_CPM,
  type GeoId,
  type NicheId,
  type PresetId,
  type RevenueCalculation,
  type RevenueErrorCode,
  type RevenueInput,
  type SponsorFormat,
} from './revenue';

const NICHE_LABEL_KEYS: Record<NicheId, string> = {
  finance: 'nicheFinance',
  tech: 'nicheTech',
  b2b: 'nicheB2b',
  education: 'nicheEducation',
  realEstate: 'nicheRealEstate',
  fitness: 'nicheFitness',
  travel: 'nicheTravel',
  cooking: 'nicheCooking',
  gaming: 'nicheGaming',
  entertainment: 'nicheEntertainment',
  music: 'nicheMusic',
  kids: 'nicheKids',
};

const GEO_LABEL_KEYS: Record<GeoId, string> = {
  tier1: 'geoTier1',
  westernEurope: 'geoWesternEurope',
  globalMixed: 'geoGlobalMixed',
  latam: 'geoLatam',
  seaIndia: 'geoSeaIndia',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  growingTech: 'presetGrowingTech',
  personalFinance: 'presetPersonalFinance',
  gamingHybrid: 'presetGamingHybrid',
  cozyVlog: 'presetCozyVlog',
};

const ERROR_LABEL_KEYS: Record<RevenueErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  monthlyViewsOutOfRange: 'errorMonthlyViewsOutOfRange',
  shortsViewsOutOfRange: 'errorShortsViewsOutOfRange',
  monetizedPctOutOfRange: 'errorMonetizedPctOutOfRange',
  creatorShareOutOfRange: 'errorCreatorShareOutOfRange',
  seasonalityOutOfRange: 'errorSeasonalityOutOfRange',
  shortsRpmOutOfRange: 'errorShortsRpmOutOfRange',
  sponsorCpmOutOfRange: 'errorSponsorCpmOutOfRange',
  sponsorViewsOutOfRange: 'errorSponsorViewsOutOfRange',
  sponsorVideosOutOfRange: 'errorSponsorVideosOutOfRange',
  sponsorFillOutOfRange: 'errorSponsorFillOutOfRange',
  agencyCutOutOfRange: 'errorAgencyCutOutOfRange',
  subscribersOutOfRange: 'errorSubscribersOutOfRange',
  membershipConversionOutOfRange: 'errorMembershipConversionOutOfRange',
  membershipTierOutOfRange: 'errorMembershipTierOutOfRange',
  platformFeeOutOfRange: 'errorPlatformFeeOutOfRange',
  affiliateOutOfRange: 'errorAffiliateOutOfRange',
  targetIncomeOutOfRange: 'errorTargetIncomeOutOfRange',
  overflow: 'errorOverflow',
};

const STREAM_COLORS = {
  adsense: '#0f766e',
  shorts: '#0ea5e9',
  sponsorships: '#d97706',
  memberships: '#7c3aed',
  affiliates: '#e11d48',
} as const;

type EditableFields = {
  seasonality: string;
  monthlyViews: string;
  monetizedPlaybackPct: string;
  creatorSharePct: string;
  shortsViews: string;
  shortsRpm: string;
  sponsorCpm: string;
  sponsorViewsPerVideo: string;
  sponsoredVideosPerMonth: string;
  sponsorFillRatePct: string;
  agencyCutPct: string;
  subscribers: string;
  membershipConversionPct: string;
  membershipTierPrice: string;
  platformFeePct: string;
  affiliatePer1kViews: string;
  targetMonthlyIncome: string;
};

function toEditable(input: RevenueInput): EditableFields {
  return {
    seasonality: String(input.seasonality),
    monthlyViews: String(input.monthlyViews),
    monetizedPlaybackPct: String(input.monetizedPlaybackPct),
    creatorSharePct: String(input.creatorSharePct),
    shortsViews: String(input.shortsViews),
    shortsRpm: String(input.shortsRpm),
    sponsorCpm: String(input.sponsorCpm),
    sponsorViewsPerVideo: String(input.sponsorViewsPerVideo),
    sponsoredVideosPerMonth: String(input.sponsoredVideosPerMonth),
    sponsorFillRatePct: String(input.sponsorFillRatePct),
    agencyCutPct: String(input.agencyCutPct),
    subscribers: String(input.subscribers),
    membershipConversionPct: String(input.membershipConversionPct),
    membershipTierPrice: String(input.membershipTierPrice),
    platformFeePct: String(input.platformFeePct),
    affiliatePer1kViews: String(input.affiliatePer1kViews),
    targetMonthlyIncome: String(input.targetMonthlyIncome),
  };
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function formatUsd(lang: AppProps['lang'], value: number, digits = 2): string {
  return (
    '$' +
    formatNumber(lang, value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
  );
}

function formatUsdCompact(lang: AppProps['lang'], value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return '$' + formatNumber(lang, value / 1_000_000, { maximumFractionDigits: 1 }) + 'M';
  }
  if (Math.abs(value) >= 1_000) {
    return '$' + formatNumber(lang, value / 1_000, { maximumFractionDigits: 1 }) + 'k';
  }
  return '$' + formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function formatMult(lang: AppProps['lang'], factor: number): string {
  return (
    formatNumber(lang, factor, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + '×'
  );
}

function RevenueStackChart({
  lang,
  ui,
  calc,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  calc: RevenueCalculation;
}) {
  const w = 520;
  const h = 230;
  const padL = 56;
  const padR = 16;
  const padT = 28;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(calc.streams.high.total * 1.14, 100);

  const scenarios = [
    { key: 'low' as const, label: ui.scenarioLow, data: calc.streams.low },
    { key: 'mid' as const, label: ui.scenarioExpected, data: calc.streams.mid },
    { key: 'high' as const, label: ui.scenarioHigh, data: calc.streams.high },
  ];

  const streamOrder = [
    { key: 'adsense' as const, color: STREAM_COLORS.adsense, label: ui.streamAdsense },
    { key: 'shorts' as const, color: STREAM_COLORS.shorts, label: ui.streamShorts },
    {
      key: 'sponsorships' as const,
      color: STREAM_COLORS.sponsorships,
      label: ui.streamSponsorships,
    },
    { key: 'memberships' as const, color: STREAM_COLORS.memberships, label: ui.streamMemberships },
    { key: 'affiliates' as const, color: STREAM_COLORS.affiliates, label: ui.streamAffiliates },
  ];

  const slotW = plotW / scenarios.length;
  const barW = Math.min(88, slotW * 0.62);
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="stack">
      <strong className="meta">{ui.chartStackTitle}</strong>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={ui.chartStackAria}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {ticks.map((t) => {
          const val = maxVal * t;
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="var(--line, #e2e8f0)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted, #64748b)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatUsdCompact(lang, val)}
              </text>
            </g>
          );
        })}

        {scenarios.map((sc, idx) => {
          const x = padL + idx * slotW + (slotW - barW) / 2;
          let yCursor = padT + plotH;
          return (
            <g key={sc.key}>
              {streamOrder.map((st) => {
                const v = sc.data[st.key];
                if (v <= 0) return null;
                const segH = Math.max(0, (v / maxVal) * plotH);
                yCursor -= segH;
                return (
                  <rect
                    key={st.key}
                    x={x}
                    y={yCursor}
                    width={barW}
                    height={segH}
                    fill={st.color}
                    rx={1.5}
                  />
                );
              })}
              <text
                x={x + barW / 2}
                y={Math.max(14, yCursor - 7)}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="var(--fg, #0f172a)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatUsdCompact(lang, sc.data.total)}
              </text>
              <text
                x={x + barW / 2}
                y={h - 14}
                textAnchor="middle"
                fontSize="12"
                fontWeight={sc.key === 'mid' ? '700' : '500'}
                fill={sc.key === 'mid' ? 'var(--fg, #0f172a)' : 'var(--muted, #64748b)'}
              >
                {sc.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem 1rem' }}>
        {streamOrder.map((st) => (
          <span
            key={st.key}
            className="meta"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <span
              aria-hidden
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '3px',
                background: st.color,
                display: 'inline-block',
              }}
            />
            {st.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function SeasonalityProjectionChart({
  lang,
  ui,
  calc,
  monthLabels,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  calc: RevenueCalculation;
  monthLabels: readonly string[];
}) {
  const w = 560;
  const h = 235;
  const padL = 56;
  const padR = 16;
  const padT = 30;
  const padB = 46;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const avgMonthly = calc.annualTotal / 12;
  const maxVal = Math.max(calc.peakMonth.total * 1.18, 100);
  const slotW = plotW / 12;
  const barW = Math.min(30, slotW * 0.68);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const avgY = padT + plotH - (avgMonthly / maxVal) * plotH;

  const quarters = [
    { start: 0, label: ui.quarter1, bg: 'rgba(14, 165, 233, 0.06)' },
    { start: 3, label: ui.quarter2, bg: 'transparent' },
    { start: 6, label: ui.quarter3, bg: 'rgba(100, 116, 139, 0.04)' },
    { start: 9, label: ui.quarter4, bg: 'rgba(217, 119, 6, 0.08)' },
  ];

  return (
    <div className="stack">
      <div className="stack" style={{ gap: '0.2rem' }}>
        <strong className="meta">{ui.chartSeasonTitle}</strong>
        <span className="meta">{ui.chartSeasonSub}</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={ui.chartSeasonAria}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {quarters.map((q) => (
          <g key={q.start}>
            <rect
              x={padL + q.start * slotW}
              y={padT}
              width={slotW * 3}
              height={plotH}
              fill={q.bg}
            />
            <text
              x={padL + (q.start + 1.5) * slotW}
              y={h - 6}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--muted, #64748b)"
            >
              {q.label}
            </text>
          </g>
        ))}

        {ticks.map((t) => {
          const val = maxVal * t;
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="var(--line, #e2e8f0)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted, #64748b)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatUsdCompact(lang, val)}
              </text>
            </g>
          );
        })}

        {calc.monthlyProjection.map((pt) => {
          const x = padL + pt.monthIndex * slotW + (slotW - barW) / 2;
          const adH = ((pt.adsense + pt.shorts) / maxVal) * plotH;
          const nonAd = pt.sponsorships + pt.memberships + pt.affiliates;
          const nonAdH = (nonAd / maxVal) * plotH;
          const base = padT + plotH;
          const adY = base - adH;
          const nonAdY = adY - nonAdH;
          const isPeak = pt.monthIndex === calc.peakMonth.monthIndex;
          const isTrough = pt.monthIndex === calc.troughMonth.monthIndex;

          return (
            <g key={pt.monthIndex}>
              {adH > 0 && (
                <rect x={x} y={adY} width={barW} height={adH} fill={STREAM_COLORS.adsense} rx={1} />
              )}
              {nonAdH > 0 && (
                <rect
                  x={x}
                  y={nonAdY}
                  width={barW}
                  height={nonAdH}
                  fill={STREAM_COLORS.sponsorships}
                  rx={1.5}
                />
              )}
              {(isPeak || isTrough) && (
                <text
                  x={x + barW / 2}
                  y={Math.max(12, nonAdY - 5)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={isPeak ? '#b45309' : '#0369a1'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {isPeak ? ui.chartPeakLabel : ui.chartTroughLabel}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={base + 16}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--fg, #0f172a)"
              >
                {monthLabels[pt.monthIndex]}
              </text>
            </g>
          );
        })}

        {avgMonthly > 0 && (
          <g>
            <line
              x1={padL}
              y1={avgY}
              x2={w - padR}
              y2={avgY}
              stroke="var(--fg, #0f172a)"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              opacity="0.65"
            />
            <text
              x={padL + 6}
              y={Math.max(12, avgY - 4)}
              fontSize="10"
              fontWeight="600"
              fill="var(--fg, #0f172a)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ui.chartAvgLabel}: {formatUsdCompact(lang, avgMonthly)}
            </text>
          </g>
        )}
      </svg>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem 1rem' }}>
        <span
          className="meta"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <span
            aria-hidden
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '3px',
              background: STREAM_COLORS.adsense,
              display: 'inline-block',
            }}
          />
          {ui.streamAdsense} + {ui.streamShorts}
        </span>
        <span
          className="meta"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <span
            aria-hidden
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '3px',
              background: STREAM_COLORS.sponsorships,
              display: 'inline-block',
            }}
          />
          {ui.streamSponsorships} + {ui.streamMemberships} + {ui.streamAffiliates}
        </span>
        <span className="meta">
          {ui.chartTroughLabel}:{' '}
          <strong dir="ltr">
            {monthLabels[calc.troughMonth.monthIndex]} {formatUsd(lang, calc.troughMonth.total)}
          </strong>
        </span>
        <span className="meta">
          {ui.chartPeakLabel}:{' '}
          <strong dir="ltr">
            {monthLabels[calc.peakMonth.monthIndex]} {formatUsd(lang, calc.peakMonth.total)}
          </strong>
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = CREATOR_PRESETS[0];
  const [activePreset, setActivePreset] = useState<PresetId>(initialPreset.id);
  const [niche, setNiche] = useState<NicheId>(initialPreset.input.niche);
  const [geo, setGeo] = useState<GeoId>(initialPreset.input.geo);
  const [sponsorFormat, setSponsorFormat] = useState<SponsorFormat>(
    initialPreset.input.sponsorFormat,
  );
  const [fields, setFields] = useState<EditableFields>(() => toEditable(initialPreset.input));

  const applyPreset = (id: PresetId) => {
    const preset = CREATOR_PRESETS.find((p) => p.id === id) ?? CREATOR_PRESETS[0];
    setActivePreset(preset.id);
    setNiche(preset.input.niche);
    setGeo(preset.input.geo);
    setSponsorFormat(preset.input.sponsorFormat);
    setFields(toEditable(preset.input));
  };

  const updateField = <K extends keyof EditableFields>(key: K, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSponsorFormatChange = (fmt: SponsorFormat) => {
    setSponsorFormat(fmt);
    updateField('sponsorCpm', String(SPONSOR_DEFAULT_CPM[fmt]));
  };

  const numericInput: RevenueInput = useMemo(
    () => ({
      niche,
      geo,
      sponsorFormat,
      seasonality: parseField(fields.seasonality),
      monthlyViews: parseField(fields.monthlyViews),
      monetizedPlaybackPct: parseField(fields.monetizedPlaybackPct),
      creatorSharePct: parseField(fields.creatorSharePct),
      shortsViews: parseField(fields.shortsViews),
      shortsRpm: parseField(fields.shortsRpm),
      sponsorCpm: parseField(fields.sponsorCpm),
      sponsorViewsPerVideo: parseField(fields.sponsorViewsPerVideo),
      sponsoredVideosPerMonth: parseField(fields.sponsoredVideosPerMonth),
      sponsorFillRatePct: parseField(fields.sponsorFillRatePct),
      agencyCutPct: parseField(fields.agencyCutPct),
      subscribers: parseField(fields.subscribers),
      membershipConversionPct: parseField(fields.membershipConversionPct),
      membershipTierPrice: parseField(fields.membershipTierPrice),
      platformFeePct: parseField(fields.platformFeePct),
      affiliatePer1kViews: parseField(fields.affiliatePer1kViews),
      targetMonthlyIncome: parseField(fields.targetMonthlyIncome),
    }),
    [niche, geo, sponsorFormat, fields],
  );

  const result = useMemo(() => calculateRevenue(numericInput), [numericInput]);

  const monthLabels = useMemo(
    () => [
      ui.month0,
      ui.month1,
      ui.month2,
      ui.month3,
      ui.month4,
      ui.month5,
      ui.month6,
      ui.month7,
      ui.month8,
      ui.month9,
      ui.month10,
      ui.month11,
    ],
    [ui],
  );

  const csvText = useMemo(() => {
    if (!result.ok) return '';
    return buildProjectionCsv(
      result.value,
      monthLabels,
      [
        ui.csvHeaderMonth,
        ui.csvHeaderIndex,
        ui.csvHeaderAdsense,
        ui.csvHeaderShorts,
        ui.csvHeaderSponsorships,
        ui.csvHeaderMemberships,
        ui.csvHeaderAffiliates,
        ui.csvHeaderTotal,
      ],
      ui.csvTotalLabel,
    );
  }, [result, monthLabels, ui]);

  const summaryText = useMemo(() => {
    if (!result.ok) return '';
    return buildSummaryText(
      numericInput,
      result.value,
      ui[NICHE_LABEL_KEYS[niche]],
      ui[GEO_LABEL_KEYS[geo]],
      {
        title: ui.summaryTitle,
        disclaimer: ui.disclaimerTitle,
        niche: ui.nicheLabel,
        geo: ui.geoLabel,
        monthlyViews: ui.monthlyViewsLabel,
        shortsViews: ui.shortsViewsLabel,
        effectiveRpm: ui.kpiEffectiveRpm,
        blendedRpm: ui.kpiBlendedRpm,
        low: ui.scenarioLow,
        expected: ui.scenarioExpected,
        high: ui.scenarioHigh,
        annual: ui.kpiAnnualTotal,
        goalHeading: ui.goalHeading,
        adsenseOnly: ui.goalAdsenseOnlyLabel,
        blended: ui.goalBlendedLabel,
        adsense: ui.streamAdsense,
        shorts: ui.streamShorts,
        sponsorships: ui.streamSponsorships,
        memberships: ui.streamMemberships,
        affiliates: ui.streamAffiliates,
      },
    );
  }, [result, numericInput, niche, geo, ui]);

  const seasonalityNum = Number.isFinite(numericInput.seasonality)
    ? numericInput.seasonality
    : 1.0;

  return (
    <div className="stack">
      {/* Transparent Estimate Disclaimer */}
      <div
        className="panel"
        style={{
          display: 'flex',
          gap: '0.75rem',
          alignItems: 'flex-start',
          borderInlineStart: '3px solid var(--accent, #0f766e)',
        }}
      >
        <IconInfoCircle
          size={19}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.15rem', color: 'var(--accent, #0f766e)' }}
        />
        <div className="stack" style={{ gap: '0.2rem' }}>
          <strong>{ui.disclaimerTitle}</strong>
          <span className="meta">{ui.disclaimerBody}</span>
        </div>
      </div>

      {/* Creator Presets Bar */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={17} aria-hidden />
            {ui.presetsLabel}
          </strong>
          <button
            type="button"
            className="btn"
            onClick={() => applyPreset(activePreset)}
          >
            <IconRefresh size={16} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {CREATOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {ui[PRESET_LABEL_KEYS[preset.id]]}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Layout: Inputs | Results */}
      <div className="split">
        {/* Left: Inputs Panel */}
        <section className="panel stack" aria-label={ui.inputsHeading}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={19} aria-hidden />
            {ui.inputsHeading}
          </h2>

          {/* Section 1: Niche, Geography, Seasonality */}
          <div className="stack">
            <strong>{ui.sectionBenchmarks}</strong>
            <label>
              {ui.nicheLabel}
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value as NicheId)}
              >
                {NICHE_BENCHMARKS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {ui[NICHE_LABEL_KEYS[item.id]]}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.geoLabel}
              <select value={geo} onChange={(e) => setGeo(e.target.value as GeoId)}>
                {GEO_MULTIPLIERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {ui[GEO_LABEL_KEYS[item.id]]}
                  </option>
                ))}
              </select>
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label className="range">
                <span className="row">
                  {ui.seasonalityLabel}
                  <strong dir="ltr">{formatMult(lang, seasonalityNum)}</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.seasonalityLabel}
                  min={LIMITS.seasonality.min}
                  max={LIMITS.seasonality.max}
                  step={0.05}
                  value={Math.min(
                    LIMITS.seasonality.max,
                    Math.max(LIMITS.seasonality.min, seasonalityNum),
                  )}
                  onChange={(e) => updateField('seasonality', e.target.value)}
                />
              </label>
              <span className="meta">{ui.seasonalityHint}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateField('seasonality', '0.8')}
                >
                  {ui.seasonQ1}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateField('seasonality', '1')}
                >
                  {ui.seasonNeutral}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateField('seasonality', '1.35')}
                >
                  {ui.seasonQ4}
                </button>
              </div>
            </div>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line, #e2e8f0)', margin: '0.25rem 0' }} />

          {/* Section 2: Long-form AdSense & Shorts */}
          <div className="stack">
            <strong>{ui.sectionAdsense}</strong>
            <div className="pair">
              <label>
                {ui.monthlyViewsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.monthlyViews.min}
                  max={LIMITS.monthlyViews.max}
                  step={1000}
                  value={fields.monthlyViews}
                  onChange={(e) => updateField('monthlyViews', e.target.value)}
                />
              </label>
              <label>
                {ui.shortsViewsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.shortsViews.min}
                  max={LIMITS.shortsViews.max}
                  step={10000}
                  value={fields.shortsViews}
                  onChange={(e) => updateField('shortsViews', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.monetizedPlaybackLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.monetizedPlaybackPct.min}
                  max={LIMITS.monetizedPlaybackPct.max}
                  step={1}
                  value={fields.monetizedPlaybackPct}
                  onChange={(e) => updateField('monetizedPlaybackPct', e.target.value)}
                />
              </label>
              <label>
                {ui.creatorShareLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.creatorSharePct.min}
                  max={LIMITS.creatorSharePct.max}
                  step={1}
                  value={fields.creatorSharePct}
                  onChange={(e) => updateField('creatorSharePct', e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.shortsRpmLabel}
              <input
                type="number"
                inputMode="decimal"
                min={LIMITS.shortsRpm.min}
                max={LIMITS.shortsRpm.max}
                step={0.01}
                value={fields.shortsRpm}
                onChange={(e) => updateField('shortsRpm', e.target.value)}
              />
            </label>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line, #e2e8f0)', margin: '0.25rem 0' }} />

          {/* Section 3: Sponsorship Deal Pricer */}
          <div className="stack">
            <strong>{ui.sectionSponsorships}</strong>
            <label>
              {ui.sponsorFormatLabel}
              <select
                value={sponsorFormat}
                onChange={(e) => handleSponsorFormatChange(e.target.value as SponsorFormat)}
              >
                <option value="midroll">{ui.sponsorMidroll}</option>
                <option value="dedicated">{ui.sponsorDedicated}</option>
              </select>
            </label>
            <div className="pair">
              <label>
                {ui.sponsorCpmLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.sponsorCpm.min}
                  max={LIMITS.sponsorCpm.max}
                  step={1}
                  value={fields.sponsorCpm}
                  onChange={(e) => updateField('sponsorCpm', e.target.value)}
                />
              </label>
              <label>
                {ui.sponsorViewsLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.sponsorViewsPerVideo.min}
                  max={LIMITS.sponsorViewsPerVideo.max}
                  step={1000}
                  value={fields.sponsorViewsPerVideo}
                  onChange={(e) => updateField('sponsorViewsPerVideo', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.sponsorVideosLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.sponsoredVideosPerMonth.min}
                  max={LIMITS.sponsoredVideosPerMonth.max}
                  step={1}
                  value={fields.sponsoredVideosPerMonth}
                  onChange={(e) => updateField('sponsoredVideosPerMonth', e.target.value)}
                />
              </label>
              <label>
                {ui.sponsorFillLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.sponsorFillRatePct.min}
                  max={LIMITS.sponsorFillRatePct.max}
                  step={5}
                  value={fields.sponsorFillRatePct}
                  onChange={(e) => updateField('sponsorFillRatePct', e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.agencyCutLabel}
              <input
                type="number"
                inputMode="decimal"
                min={LIMITS.agencyCutPct.min}
                max={LIMITS.agencyCutPct.max}
                step={1}
                value={fields.agencyCutPct}
                onChange={(e) => updateField('agencyCutPct', e.target.value)}
              />
            </label>
            {result.ok && (
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                <span className="meta">
                  {ui.sponsorMetaGross}:{' '}
                  <strong dir="ltr">{formatUsd(lang, result.value.sponsorGrossPerDeal)}</strong>
                </span>
                <span className="meta">
                  {ui.sponsorMetaDeal}:{' '}
                  <strong dir="ltr">{formatUsd(lang, result.value.sponsorNetPerDeal)}</strong>
                </span>
                <span className="meta">
                  {ui.sponsorMetaDeals}:{' '}
                  <strong dir="ltr">
                    {formatNumber(lang, result.value.expectedSponsorDeals, {
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line, #e2e8f0)', margin: '0.25rem 0' }} />

          {/* Section 4: Memberships & Affiliates */}
          <div className="stack">
            <strong>{ui.sectionMemberships}</strong>
            <div className="pair">
              <label>
                {ui.subscribersLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.subscribers.min}
                  max={LIMITS.subscribers.max}
                  step={1000}
                  value={fields.subscribers}
                  onChange={(e) => updateField('subscribers', e.target.value)}
                />
              </label>
              <label>
                {ui.membershipConversionLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.membershipConversionPct.min}
                  max={LIMITS.membershipConversionPct.max}
                  step={0.05}
                  value={fields.membershipConversionPct}
                  onChange={(e) => updateField('membershipConversionPct', e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.membershipTierLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.membershipTierPrice.min}
                  max={LIMITS.membershipTierPrice.max}
                  step={1}
                  value={fields.membershipTierPrice}
                  onChange={(e) => updateField('membershipTierPrice', e.target.value)}
                />
              </label>
              <label>
                {ui.platformFeeLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={LIMITS.platformFeePct.min}
                  max={LIMITS.platformFeePct.max}
                  step={1}
                  value={fields.platformFeePct}
                  onChange={(e) => updateField('platformFeePct', e.target.value)}
                />
              </label>
            </div>
            <span className="meta">{ui.platformFeeHint}</span>
            <label>
              {ui.affiliatePer1kLabel}
              <input
                type="number"
                inputMode="decimal"
                min={LIMITS.affiliatePer1kViews.min}
                max={LIMITS.affiliatePer1kViews.max}
                step={0.25}
                value={fields.affiliatePer1kViews}
                onChange={(e) => updateField('affiliatePer1kViews', e.target.value)}
              />
            </label>
            {result.ok && (
              <span className="meta">
                {ui.membersMetaPaid}:{' '}
                <strong dir="ltr">
                  {formatNumber(lang, result.value.paidMembers, { maximumFractionDigits: 1 })}
                </strong>
              </span>
            )}
          </div>
        </section>

        {/* Right: Results, Visuals & Solver */}
        <section className="stack" aria-label={ui.resultsHeading}>
          {!result.ok ? (
            <div className="panel" role="alert">
              <strong style={{ color: 'var(--danger, #dc2626)' }}>
                {ui[ERROR_LABEL_KEYS[result.code]]}
              </strong>
            </div>
          ) : (
            <>
              {/* Hero KPIs */}
              <div className="panel stack">
                <div
                  className="row"
                  style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}
                >
                  <h2 style={{ margin: 0 }}>{ui.resultsHeading}</h2>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <Copy text={summaryText} common={common}>
                      {ui.copySummaryBtn}
                    </Copy>
                    <Download
                      common={common}
                      text={csvText}
                      name="youtube-revenue-12-month-forecast.csv"
                      type="text/csv"
                    />
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.kpiExpectedMonthly}</span>
                    <strong dir="ltr" style={{ fontSize: '1.55rem' }}>
                      {formatUsd(lang, result.value.streams.mid.total)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.kpiAnnualTotal}</span>
                    <strong dir="ltr" style={{ fontSize: '1.55rem' }}>
                      {formatUsd(lang, result.value.annualTotal)}
                    </strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.kpiMonthlyRange}</span>
                    <strong dir="ltr">
                      {formatUsdCompact(lang, result.value.streams.low.total)} –{' '}
                      {formatUsdCompact(lang, result.value.streams.high.total)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.kpiBlendedRpm}</span>
                    <strong dir="ltr">{formatUsd(lang, result.value.blendedRpmMid)}</strong>
                  </div>
                </div>

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem 1.25rem' }}>
                  <span className="meta">
                    {ui.kpiEffectiveRpm}:{' '}
                    <strong dir="ltr">
                      {formatUsd(lang, result.value.effectiveRpm.low)} /{' '}
                      {formatUsd(lang, result.value.effectiveRpm.mid)} /{' '}
                      {formatUsd(lang, result.value.effectiveRpm.high)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.kpiImpliedCpm}:{' '}
                    <strong dir="ltr">{formatUsd(lang, result.value.impliedCpmMid)}</strong>
                  </span>
                  <span className="meta">
                    {ui.kpiShortsRpm}:{' '}
                    <strong dir="ltr">{formatUsd(lang, result.value.effectiveShortsRpm.mid, 3)}</strong>
                  </span>
                </div>
              </div>

              {/* Chart 1: Monthly Revenue Stack SVG */}
              <div className="panel">
                <RevenueStackChart lang={lang} ui={ui} calc={result.value} />
              </div>

              {/* Chart 2: 12-Month Seasonality Cashflow Projection SVG */}
              <div className="panel">
                <SeasonalityProjectionChart
                  lang={lang}
                  ui={ui}
                  calc={result.value}
                  monthLabels={monthLabels}
                />
              </div>

              {/* Reverse Income Goal Solver */}
              <div className="panel stack">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.goalHeading}</h2>
                  <span className="meta">{ui.goalSub}</span>
                </div>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <label style={{ flex: '1 1 180px' }}>
                    {ui.goalTargetLabel}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.targetMonthlyIncome.min}
                      max={LIMITS.targetMonthlyIncome.max}
                      step={500}
                      value={fields.targetMonthlyIncome}
                      onChange={(e) => updateField('targetMonthlyIncome', e.target.value)}
                    />
                  </label>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    {QUICK_GOAL_PRESETS.map((goal) => (
                      <button
                        key={goal}
                        type="button"
                        className={
                          numericInput.targetMonthlyIncome === goal ? 'btn primary' : 'btn'
                        }
                        onClick={() => updateField('targetMonthlyIncome', String(goal))}
                      >
                        <span dir="ltr">{formatUsd(lang, goal, 0)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {result.value.goalSolver.coveredByMemberships ? (
                  <p className="meta" style={{ margin: 0 }}>
                    <strong>{ui.goalCoveredNote}</strong>
                  </p>
                ) : (
                  <div className="pair">
                    <div className="stat">
                      <span className="meta">{ui.goalAdsenseOnlyLabel}</span>
                      <strong dir="ltr">
                        {formatInt(lang, result.value.goalSolver.adsenseOnlyViews)}{' '}
                        {ui.goalViewsUnit}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.goalBlendedLabel}</span>
                      <strong dir="ltr">
                        {formatInt(lang, result.value.goalSolver.blendedViews)}{' '}
                        {ui.goalViewsUnit}
                      </strong>
                    </div>
                  </div>
                )}

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem 1.25rem' }}>
                  <span className="meta">
                    {ui.goalSavedLabel}:{' '}
                    <strong dir="ltr">
                      {formatInt(lang, result.value.goalSolver.viewsSaved)}{' '}
                      ({formatPercent(lang, result.value.goalSolver.viewsSavedPct)})
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.goalBlendedRateLabel}:{' '}
                    <strong dir="ltr">
                      {formatUsd(lang, result.value.goalSolver.blendedPer1kLongForm)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Detailed Breakdown Table */}
              <div className="panel stack">
                <strong className="meta">{ui.tableHeading}</strong>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colStream}</th>
                        <th>{ui.scenarioLow}</th>
                        <th>{ui.scenarioExpected}</th>
                        <th>{ui.scenarioHigh}</th>
                        <th>{ui.colShare}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ['adsense', ui.streamAdsense],
                          ['shorts', ui.streamShorts],
                          ['sponsorships', ui.streamSponsorships],
                          ['memberships', ui.streamMemberships],
                          ['affiliates', ui.streamAffiliates],
                        ] as const
                      ).map(([key, label]) => (
                        <tr key={key}>
                          <td>{label}</td>
                          <td dir="ltr">{formatUsd(lang, result.value.streams.low[key])}</td>
                          <td dir="ltr">
                            <strong>{formatUsd(lang, result.value.streams.mid[key])}</strong>
                          </td>
                          <td dir="ltr">{formatUsd(lang, result.value.streams.high[key])}</td>
                          <td dir="ltr">{formatPercent(lang, result.value.sharesMid[key])}</td>
                        </tr>
                      ))}
                      <tr>
                        <td>
                          <strong>{ui.streamTotal}</strong>
                        </td>
                        <td dir="ltr">
                          <strong>{formatUsd(lang, result.value.streams.low.total)}</strong>
                        </td>
                        <td dir="ltr">
                          <strong>{formatUsd(lang, result.value.streams.mid.total)}</strong>
                        </td>
                        <td dir="ltr">
                          <strong>{formatUsd(lang, result.value.streams.high.total)}</strong>
                        </td>
                        <td dir="ltr">
                          <strong>{formatPercent(lang, 1)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
