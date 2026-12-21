import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowUpRight,
  IconArrowsExchange,
  IconCalculator,
  IconCalendar,
  IconChevronDown,
  IconChevronUp,
  IconFileText,
  IconInfoCircle,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildProjectionCsv,
  buildRateCardSummaryText,
  buildSponsorInputFromCreator,
  buildSponsorSummaryText,
  calculateCreatorRateCard,
  calculateSponsorRoi,
  CREATOR_PRESETS,
  DEFAULT_CREATOR_INPUT,
  DEFAULT_SPONSOR_INPUT,
  NICHE_BENCHMARKS,
  NICHE_ORDER,
  PLACEMENT_ORDER,
  PRESET_ORDER,
  validateCreatorInput,
  validateSponsorInput,
  type CreatorInput,
  type CreatorResult,
  type NicheId,
  type PlacementId,
  type PresetId,
  type ProjectionPoint,
  type RoiVerdict,
  type SponsorInput,
  type SponsorResult,
  type WorkbenchMode,
} from './newsletter';

const NICHE_LABEL_KEYS: Record<NicheId, string> = {
  'b2b-saas': 'nicheB2bSaas',
  finance: 'nicheFinance',
  'tech-dev': 'nicheTechDev',
  marketing: 'nicheMarketing',
  'creator-indie': 'nicheCreatorIndie',
  health: 'nicheHealth',
  lifestyle: 'nicheLifestyle',
};

const PLACEMENT_LABEL_KEYS: Record<PlacementId, string> = {
  primary: 'placementPrimary',
  secondary: 'placementSecondary',
  dedicated: 'placementDedicated',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'b2b-saas-weekly': 'presetB2bSaas',
  'indie-dev-digest': 'presetIndieDev',
  'finance-daily': 'presetFinanceDaily',
  'local-city-guide': 'presetLocalCity',
};

const VERDICT_LABEL_KEYS: Record<RoiVerdict, string> = {
  strong: 'verdictStrong',
  positive: 'verdictPositive',
  'near-even': 'verdictNearEven',
  loss: 'verdictLoss',
};

function fmtUsd(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtUsdCompact(lang: AppProps['lang'], value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return (
      (value < 0 ? '-' : '') +
      '$' +
      formatNumber(lang, abs / 1000, { maximumFractionDigits: abs >= 10000 ? 0 : 1 }) +
      'k'
    );
  }
  return fmtUsd(lang, value, 0);
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtCompact(lang: AppProps['lang'], value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return formatNumber(lang, value / 1_000_000, { maximumFractionDigits: 1 }) + 'M';
  }
  if (Math.abs(value) >= 1_000) {
    return formatNumber(lang, value / 1_000, { maximumFractionDigits: value >= 10_000 ? 0 : 1 }) + 'k';
  }
  return fmtInt(lang, value);
}

function fmtDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPctDec(lang: AppProps['lang'], pctValue: number, digits = 1): string {
  return formatNumber(lang, pctValue / 100, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

type CreatorFormStrings = {
  subscribers: string;
  openRatePct: string;
  mppHaircutPct: string;
  ctrPct: string;
  sendsPerMonth: string;
  fillRatePct: string;
  espCostMonthly: string;
  monthlyGrowthPct: string;
  monthlyChurnPct: string;
};

type SponsorFormStrings = {
  adFee: string;
  impressions: string;
  ctrPct: string;
  conversionPct: string;
  aov: string;
  grossMarginPct: string;
};

function toCreatorStrings(input: CreatorInput): CreatorFormStrings {
  return {
    subscribers: String(input.subscribers),
    openRatePct: String(input.openRatePct),
    mppHaircutPct: String(input.mppHaircutPct),
    ctrPct: String(input.ctrPct),
    sendsPerMonth: String(input.sendsPerMonth),
    fillRatePct: String(input.fillRatePct),
    espCostMonthly: String(input.espCostMonthly),
    monthlyGrowthPct: String(input.monthlyGrowthPct),
    monthlyChurnPct: String(input.monthlyChurnPct),
  };
}

function toSponsorStrings(input: SponsorInput): SponsorFormStrings {
  return {
    adFee: String(input.adFee),
    impressions: String(input.impressions),
    ctrPct: String(input.ctrPct),
    conversionPct: String(input.conversionPct),
    aov: String(input.aov),
    grossMarginPct: String(input.grossMarginPct),
  };
}

function PricingSpectrumSvg({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: CreatorResult;
  ui: Record<string, string>;
}) {
  const width = 560;
  const height = 230;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 30;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  type BarItem = { label: string; value: number; fill: string; sub?: string };
  const bars: BarItem[] = [
    { label: ui.spectrumLow, value: result.lowRate, fill: '#94a3b8' },
    { label: ui.spectrumFair, value: result.fairRate, fill: '#2563eb' },
    { label: ui.spectrumPremium, value: result.premiumRate, fill: '#0f766e' },
    ...result.bundles.map((b) => ({
      label: `${b.issues}x`,
      value: b.perIssue,
      fill: b.discountPct === 0 ? '#64748b' : '#4f46e5',
      sub: b.discountPct > 0 ? `-${formatPercent(lang, b.discountPct / 100)}` : undefined,
    })),
  ];

  const maxVal = Math.max(10, ...bars.map((b) => b.value)) * 1.18;
  const groupGap = 24;
  const barGap = 10;
  const totalGaps = barGap * (bars.length - 1) + groupGap;
  const barW = Math.max(24, (innerW - totalGaps) / bars.length);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);
  const dividerX = padLeft + 3 * barW + 2 * barGap + groupGap / 2;

  return (
    <svg
      role="img"
      aria-label={ui.spectrumChartAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      {ticks.map((tick, idx) => {
        const y = padTop + innerH - (tick / maxVal) * innerH;
        return (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={idx === 0 ? 0.28 : 0.1}
              strokeWidth={1}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.65}
              fontSize={10.5}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, tick)}
            </text>
          </g>
        );
      })}

      <line
        x1={dividerX}
        y1={padTop - 8}
        x2={dividerX}
        y2={padTop + innerH + 18}
        stroke="currentColor"
        strokeOpacity={0.22}
        strokeDasharray="4 4"
      />

      <text
        x={padLeft + (3 * barW + 2 * barGap) / 2}
        y={16}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.78}
        fontSize={11}
        fontWeight={600}
      >
        {ui.spectrumRateGroup}
      </text>
      <text
        x={dividerX + groupGap / 2 + (4 * barW + 3 * barGap) / 2}
        y={16}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.78}
        fontSize={11}
        fontWeight={600}
      >
        {ui.spectrumBundleGroup}
      </text>

      {bars.map((bar, i) => {
        const extraOffset = i >= 3 ? groupGap : 0;
        const x = padLeft + i * (barW + barGap) + extraOffset;
        const h = Math.max(2, (bar.value / maxVal) * innerH);
        const y = padTop + innerH - h;
        return (
          <g key={bar.label}>
            <rect x={x} y={y} width={barW} height={h} rx={5} fill={bar.fill} fillOpacity={0.92} />
            <text
              x={x + barW / 2}
              y={Math.max(padTop + 10, y - 6)}
              textAnchor="middle"
              fill="currentColor"
              fontSize={10.5}
              fontWeight={600}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, bar.value)}
            </text>
            <text
              x={x + barW / 2}
              y={padTop + innerH + 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.82}
              fontSize={11}
              fontWeight={600}
            >
              {bar.label}
            </text>
            {bar.sub && (
              <text
                x={x + barW / 2}
                y={padTop + innerH + 31}
                textAnchor="middle"
                fill="#4f46e5"
                fontSize={10}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {bar.sub}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function GrowthCurveSvg({
  lang,
  projection,
  ui,
}: {
  lang: AppProps['lang'];
  projection: readonly ProjectionPoint[];
  ui: Record<string, string>;
}) {
  const width = 560;
  const height = 240;
  const padLeft = 52;
  const padRight = 56;
  const padTop = 30;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const subsValues = projection.map((p) => p.subscribers);
  const profitValues = projection.map((p) => p.netProfit);

  const minSubs = Math.min(...subsValues) * 0.9;
  const maxSubs = Math.max(minSubs + 100, Math.max(...subsValues) * 1.08);
  const rawMinProfit = Math.min(0, ...profitValues);
  const rawMaxProfit = Math.max(100, ...profitValues) * 1.12;
  const profitSpan = Math.max(1, rawMaxProfit - rawMinProfit);

  const xFor = (idx: number) =>
    projection.length <= 1 ? padLeft : padLeft + (idx / (projection.length - 1)) * innerW;
  const ySubs = (val: number) => padTop + innerH - ((val - minSubs) / (maxSubs - minSubs)) * innerH;
  const yProfit = (val: number) => padTop + innerH - ((val - rawMinProfit) / profitSpan) * innerH;

  const subsLine = projection
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${ySubs(p.subscribers).toFixed(1)}`)
    .join(' ');
  const subsArea = `${subsLine} L ${xFor(projection.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${padLeft.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const profitLine = projection
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yProfit(p.netProfit).toFixed(1)}`)
    .join(' ');

  const gridLevels = [0, 0.33, 0.66, 1];
  const lastPt = projection[projection.length - 1];
  const firstPt = projection[0];

  return (
    <svg
      role="img"
      aria-label={ui.growthChartAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      <g>
        <rect x={padLeft} y={8} width={10} height={10} rx={2} fill="#2563eb" />
        <text x={padLeft + 15} y={17} fill="currentColor" fillOpacity={0.85} fontSize={11} fontWeight={600}>
          {ui.growthLegendSubs}
        </text>
        <rect x={padLeft + 145} y={8} width={10} height={10} rx={2} fill="#0f766e" />
        <text x={padLeft + 160} y={17} fill="currentColor" fillOpacity={0.85} fontSize={11} fontWeight={600}>
          {ui.growthLegendProfit}
        </text>
      </g>

      {gridLevels.map((lvl, idx) => {
        const y = padTop + innerH - lvl * innerH;
        const subTick = minSubs + lvl * (maxSubs - minSubs);
        const profitTick = rawMinProfit + lvl * profitSpan;
        return (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={idx === 0 ? 0.28 : 0.1}
              strokeWidth={1}
            />
            <text
              x={padLeft - 7}
              y={y + 4}
              textAnchor="end"
              fill="#2563eb"
              fontSize={10}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtCompact(lang, subTick)}
            </text>
            <text
              x={width - padRight + 7}
              y={y + 4}
              textAnchor="start"
              fill="#0f766e"
              fontSize={10}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, profitTick)}
            </text>
          </g>
        );
      })}

      <path d={subsArea} fill="#2563eb" fillOpacity={0.11} />
      <path d={subsLine} fill="none" stroke="#2563eb" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <path
        d={profitLine}
        fill="none"
        stroke="#0f766e"
        strokeWidth={2.5}
        strokeDasharray="6 3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {projection.map((p, i) => {
        const showDot = i === 0 || i === 5 || i === projection.length - 1;
        const showLabel = i === 0 || i === 2 || i === 5 || i === 8 || i === projection.length - 1;
        const x = xFor(i);
        return (
          <g key={p.month}>
            {showDot && (
              <>
                <circle cx={x} cy={ySubs(p.subscribers)} r={3.8} fill="#2563eb" />
                <circle cx={x} cy={yProfit(p.netProfit)} r={3.8} fill="#0f766e" />
              </>
            )}
            {showLabel && (
              <text
                x={x}
                y={padTop + innerH + 17}
                textAnchor="middle"
                fill="currentColor"
                fillOpacity={0.72}
                fontSize={10.5}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {`${ui.growthMonthShort}${p.month}`}
              </text>
            )}
          </g>
        );
      })}

      {firstPt && lastPt && (
        <text
          x={width / 2}
          y={height - 6}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity={0.62}
          fontSize={10}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${fmtCompact(lang, firstPt.subscribers)} → ${fmtCompact(lang, lastPt.subscribers)}  |  ${fmtUsdCompact(lang, firstPt.netProfit)} → ${fmtUsdCompact(lang, lastPt.netProfit)}`}
        </text>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();

  const [mode, setMode] = useState<WorkbenchMode>('creator');
  const [activePreset, setActivePreset] = useState<PresetId>('b2b-saas-weekly');
  const [niche, setNiche] = useState<NicheId>(DEFAULT_CREATOR_INPUT.niche);
  const [placement, setPlacement] = useState<PlacementId>(DEFAULT_CREATOR_INPUT.placement);
  const [mppAdjust, setMppAdjust] = useState<boolean>(DEFAULT_CREATOR_INPUT.mppAdjust);
  const [creatorForm, setCreatorForm] = useState<CreatorFormStrings>(() =>
    toCreatorStrings(DEFAULT_CREATOR_INPUT),
  );
  const [sponsorForm, setSponsorForm] = useState<SponsorFormStrings>(() =>
    toSponsorStrings(DEFAULT_SPONSOR_INPUT),
  );
  const [showTable, setShowTable] = useState<boolean>(false);

  const creatorInput: CreatorInput = useMemo(
    () => ({
      subscribers: parseFinite(creatorForm.subscribers),
      openRatePct: parseFinite(creatorForm.openRatePct),
      mppAdjust,
      mppHaircutPct: parseFinite(creatorForm.mppHaircutPct),
      ctrPct: parseFinite(creatorForm.ctrPct),
      niche,
      placement,
      sendsPerMonth: parseFinite(creatorForm.sendsPerMonth),
      fillRatePct: parseFinite(creatorForm.fillRatePct),
      espCostMonthly: parseFinite(creatorForm.espCostMonthly),
      monthlyGrowthPct: parseFinite(creatorForm.monthlyGrowthPct),
      monthlyChurnPct: parseFinite(creatorForm.monthlyChurnPct),
    }),
    [creatorForm, mppAdjust, niche, placement],
  );

  const sponsorInput: SponsorInput = useMemo(
    () => ({
      adFee: parseFinite(sponsorForm.adFee),
      impressions: parseFinite(sponsorForm.impressions),
      ctrPct: parseFinite(sponsorForm.ctrPct),
      conversionPct: parseFinite(sponsorForm.conversionPct),
      aov: parseFinite(sponsorForm.aov),
      grossMarginPct: parseFinite(sponsorForm.grossMarginPct),
    }),
    [sponsorForm],
  );

  const creatorErrors = useMemo(() => validateCreatorInput(creatorInput), [creatorInput]);
  const sponsorErrors = useMemo(() => validateSponsorInput(sponsorInput), [sponsorInput]);

  const creatorResult: CreatorResult | null = useMemo(
    () => (creatorErrors.length === 0 ? calculateCreatorRateCard(creatorInput) : null),
    [creatorErrors, creatorInput],
  );

  const sponsorResult: SponsorResult | null = useMemo(
    () => (sponsorErrors.length === 0 ? calculateSponsorRoi(sponsorInput) : null),
    [sponsorErrors, sponsorInput],
  );

  const activeBench = NICHE_BENCHMARKS[niche];

  function applyPreset(id: PresetId) {
    const preset = CREATOR_PRESETS[id];
    setActivePreset(id);
    setNiche(preset.creator.niche);
    setPlacement(preset.creator.placement);
    setMppAdjust(preset.creator.mppAdjust);
    setCreatorForm(toCreatorStrings(preset.creator));

    const nextCreatorRes = calculateCreatorRateCard(preset.creator);
    const nextSponsor = buildSponsorInputFromCreator(preset.creator, nextCreatorRes, {
      adFee: nextCreatorRes.fairRate,
      impressions: Math.round(nextCreatorRes.verifiedOpens),
      ctrPct: preset.creator.ctrPct,
      conversionPct: preset.sponsorDefaults.conversionPct,
      aov: preset.sponsorDefaults.aov,
      grossMarginPct: preset.sponsorDefaults.grossMarginPct,
    });
    setSponsorForm(toSponsorStrings(nextSponsor));
  }

  function handleEvaluateInSponsor() {
    if (!creatorResult) return;
    const baseSponsor: SponsorInput =
      sponsorErrors.length === 0 ? sponsorInput : DEFAULT_SPONSOR_INPUT;
    const synced = buildSponsorInputFromCreator(creatorInput, creatorResult, baseSponsor);
    setSponsorForm(toSponsorStrings(synced));
    setMode('sponsor');
  }

  function updateCreatorField<K extends keyof CreatorFormStrings>(key: K, value: string) {
    setCreatorForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateSponsorField<K extends keyof SponsorFormStrings>(key: K, value: string) {
    setSponsorForm((prev) => ({ ...prev, [key]: value }));
  }

  const rateCardSummary = useMemo(() => {
    if (!creatorResult) return '';
    return buildRateCardSummaryText(
      creatorInput,
      creatorResult,
      ui[NICHE_LABEL_KEYS[niche]],
      ui[PLACEMENT_LABEL_KEYS[placement]],
      {
        heading: ui.summaryRateHeading,
        nicheLine: ui.summaryNiche,
        placementLine: ui.summaryPlacement,
        audienceLine: ui.summaryAudience,
        verifiedOpensLine: ui.summaryVerifiedOpens,
        estimatedClicksLine: ui.summaryEstimatedClicks,
        mppAdjustedTag: ui.summaryMppTag,
        ratesHeading: ui.summaryRatesHeading,
        lowLabel: ui.statLowRate,
        fairLabel: ui.statFairRate,
        premiumLabel: ui.statPremiumRate,
        ecpmOpensLabel: ui.statEcpmOpens,
        ecpmSubsLabel: ui.statEcpmSubs,
        ecpcLabel: ui.statEcpc,
        bundlesHeading: ui.summaryBundlesHeading,
        bundleItemFormat: (issues, discountPct, perIssue, total) =>
          ui.summaryBundleItem
            .replace('{issues}', String(issues))
            .replace('{discount}', String(discountPct))
            .replace('{perIssue}', perIssue)
            .replace('{total}', total),
        economicsHeading: ui.summaryEconomicsHeading,
        monthlyGrossLabel: ui.statMonthlyGross,
        monthlyNetLabel: ui.statMonthlyNet,
        annualNetLabel: ui.statAnnualNet,
        subscribersUnit: ui.subscribersUnit,
        naValue: ui.naValue,
      },
      (n) => fmtUsd(lang, n, 2),
      (n) => fmtInt(lang, n),
      (pct) => fmtPctDec(lang, pct, 1),
    );
  }, [creatorInput, creatorResult, lang, niche, placement, ui]);

  const sponsorSummary = useMemo(() => {
    if (!sponsorResult) return '';
    return buildSponsorSummaryText(
      sponsorInput,
      sponsorResult,
      {
        heading: ui.summarySponsorHeading,
        feeLabel: ui.summaryFee,
        impressionsLabel: ui.summaryImpressions,
        clicksLabel: ui.statClicks,
        customersLabel: ui.statCustomers,
        revenueLabel: ui.statRevenue,
        grossProfitLabel: ui.statGrossProfit,
        netProfitLabel: ui.statNetProfit,
        roiLabel: ui.statRoi,
        roasLabel: ui.statRoas,
        cpaLabel: ui.statCpa,
        breakEvenHeading: ui.summaryBreakEvenHeading,
        breakEvenCtrLabel: ui.statBreakEvenCtr,
        breakEvenConvLabel: ui.statBreakEvenConv,
        breakEvenCustLabel: ui.statBreakEvenCustomers,
        naValue: ui.naValue,
      },
      (n) => fmtUsd(lang, n, 2),
      (n, d = 2) => fmtDec(lang, n, d),
      (pct) => fmtPctDec(lang, pct, 2),
    );
  }, [lang, sponsorInput, sponsorResult, ui]);

  const projectionCsv = useMemo(() => {
    if (!creatorResult) return '';
    return buildProjectionCsv(creatorResult.projection, {
      month: ui.colMonth,
      subscribers: ui.colSubscribers,
      verifiedOpens: ui.colVerifiedOpens,
      fairRate: ui.colFairRate,
      grossRevenue: ui.colGrossRev,
      espCost: ui.colEspCost,
      netProfit: ui.colNetProfit,
      cumulativeProfit: ui.colCumulativeProfit,
    });
  }, [creatorResult, ui]);

  const activeErrors = mode === 'creator' ? creatorErrors : sponsorErrors;

  return (
    <div className="stack" dir={dir}>
      <section className="panel stack" aria-label={ui.modeTabLabel}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="actions" role="tablist" aria-label={ui.modeTabLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'creator'}
              className={`btn ${mode === 'creator' ? 'primary' : ''}`}
              onClick={() => setMode('creator')}
            >
              <IconCalculator size={18} aria-hidden />
              {ui.modeCreator}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'sponsor'}
              className={`btn ${mode === 'sponsor' ? 'primary' : ''}`}
              onClick={() => setMode('sponsor')}
            >
              <IconArrowsExchange size={18} aria-hidden />
              {ui.modeSponsor}
            </button>
          </div>

          <button type="button" className="btn" onClick={() => applyPreset(activePreset)}>
            <IconRestore size={17} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>

        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconSparkles size={15} aria-hidden />
            {ui.presetsLabel}
          </span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            {PRESET_ORDER.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                aria-pressed={activePreset === presetId}
                onClick={() => applyPreset(presetId)}
              >
                {ui[PRESET_LABEL_KEYS[presetId]]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {activeErrors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {activeErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {mode === 'creator' ? (
        <div className="split">
          <div className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.creatorInputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-subs`}>
                <span>{ui.subscribersLabel}</span>
                <input
                  id={`${uid}-subs`}
                  type="number"
                  min={BOUNDS.minSubscribers}
                  max={BOUNDS.maxSubscribers}
                  step={100}
                  value={creatorForm.subscribers}
                  onChange={(e) => updateCreatorField('subscribers', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-open`}>
                <span>{ui.openRateLabel}</span>
                <input
                  id={`${uid}-open`}
                  type="number"
                  min={BOUNDS.minOpenRatePct}
                  max={BOUNDS.maxOpenRatePct}
                  step={0.5}
                  value={creatorForm.openRatePct}
                  onChange={(e) => updateCreatorField('openRatePct', e.target.value)}
                />
              </label>
            </div>

            <div
              className="stack"
              style={{
                gap: '0.65rem',
                padding: '0.75rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border, rgba(125,125,125,0.22))',
              }}
            >
              <label className="row" style={{ gap: '0.6rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={mppAdjust}
                  onChange={(e) => setMppAdjust(e.target.checked)}
                />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                  <IconShieldCheck size={16} aria-hidden />
                  {ui.mppToggleLabel}
                </span>
              </label>
              {mppAdjust && (
                <Range
                  label={ui.mppHaircutLabel}
                  value={Number.isFinite(creatorInput.mppHaircutPct) ? creatorInput.mppHaircutPct : 20}
                  min={BOUNDS.minMppHaircutPct}
                  max={BOUNDS.maxMppHaircutPct}
                  step={1}
                  unit="%"
                  onChange={(val) => updateCreatorField('mppHaircutPct', String(val))}
                />
              )}
              {creatorResult && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.mppFilteredNote}:{' '}
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtInt(lang, creatorResult.mppInflatedOpens)}
                  </strong>{' '}
                  ({fmtPctDec(lang, creatorResult.effectiveOpenRatePct, 1)})
                </p>
              )}
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-ctr`}>
                <span>{ui.ctrLabel}</span>
                <input
                  id={`${uid}-ctr`}
                  type="number"
                  min={BOUNDS.minCtrPct}
                  max={BOUNDS.maxCtrPct}
                  step={0.1}
                  value={creatorForm.ctrPct}
                  onChange={(e) => updateCreatorField('ctrPct', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-niche`}>
                <span>{ui.nicheLabel}</span>
                <select
                  id={`${uid}-niche`}
                  value={niche}
                  onChange={(e) => setNiche(e.target.value as NicheId)}
                >
                  {NICHE_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {ui[NICHE_LABEL_KEYS[id]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label htmlFor={`${uid}-placement`}>
              <span>{ui.placementLabel}</span>
              <select
                id={`${uid}-placement`}
                value={placement}
                onChange={(e) => setPlacement(e.target.value as PlacementId)}
              >
                {PLACEMENT_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {ui[PLACEMENT_LABEL_KEYS[id]]}
                  </option>
                ))}
              </select>
            </label>

            <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconInfoCircle size={15} aria-hidden />
              {ui.cpmBenchLabel}:{' '}
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtUsd(lang, activeBench.cpmLow, 0)} / {fmtUsd(lang, activeBench.cpmFair, 0)} /{' '}
                {fmtUsd(lang, activeBench.cpmPremium, 0)}
              </strong>
            </p>

            <h3 style={{ margin: '0.5rem 0 0', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconCalendar size={18} aria-hidden />
              {ui.inventoryHeading}
            </h3>

            <div className="pair">
              <label htmlFor={`${uid}-sends`}>
                <span>{ui.sendsPerMonthLabel}</span>
                <input
                  id={`${uid}-sends`}
                  type="number"
                  min={BOUNDS.minSendsPerMonth}
                  max={BOUNDS.maxSendsPerMonth}
                  step={1}
                  value={creatorForm.sendsPerMonth}
                  onChange={(e) => updateCreatorField('sendsPerMonth', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-fill`}>
                <span>{ui.fillRateLabel}</span>
                <input
                  id={`${uid}-fill`}
                  type="number"
                  min={BOUNDS.minFillRatePct}
                  max={BOUNDS.maxFillRatePct}
                  step={1}
                  value={creatorForm.fillRatePct}
                  onChange={(e) => updateCreatorField('fillRatePct', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-esp`}>
                <span>{ui.espCostLabel}</span>
                <input
                  id={`${uid}-esp`}
                  type="number"
                  min={BOUNDS.minEspCost}
                  max={BOUNDS.maxEspCost}
                  step={1}
                  value={creatorForm.espCostMonthly}
                  onChange={(e) => updateCreatorField('espCostMonthly', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-growth`}>
                <span>{ui.growthPctLabel}</span>
                <input
                  id={`${uid}-growth`}
                  type="number"
                  min={BOUNDS.minGrowthPct}
                  max={BOUNDS.maxGrowthPct}
                  step={0.5}
                  value={creatorForm.monthlyGrowthPct}
                  onChange={(e) => updateCreatorField('monthlyGrowthPct', e.target.value)}
                />
              </label>
            </div>

            <label htmlFor={`${uid}-churn`}>
              <span>{ui.churnPctLabel}</span>
              <input
                id={`${uid}-churn`}
                type="number"
                min={BOUNDS.minChurnPct}
                max={BOUNDS.maxChurnPct}
                step={0.25}
                value={creatorForm.monthlyChurnPct}
                onChange={(e) => updateCreatorField('monthlyChurnPct', e.target.value)}
              />
            </label>

            <p className="meta" style={{ margin: 0 }}>
              {ui.localNote}
            </p>
          </div>

          <div className="stack">
            {creatorResult && (
              <>
                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <h2 style={{ margin: 0 }}>{ui.resultsHeading}</h2>
                    <span className="meta">{mppAdjust ? ui.mppBadgeActive : ui.mppBadgeRaw}</span>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statFairRate}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, creatorResult.fairRate, 2)}
                      </strong>
                      <span className="meta">
                        {fmtUsd(lang, creatorResult.lowRate, 2)} – {fmtUsd(lang, creatorResult.premiumRate, 2)}{' '}
                        ({ui.statRateBandHint})
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statMonthlyNet}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, creatorResult.netMonthlyProfit, 2)}
                      </strong>
                      <span className="meta">
                        {fmtPctDec(lang, creatorResult.profitMarginPct, 1)} {ui.statMargin}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statVerifiedOpens}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtInt(lang, creatorResult.verifiedOpens)}
                      </strong>
                      <span className="meta">
                        {fmtPctDec(lang, creatorResult.effectiveOpenRatePct, 1)}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statEstimatedClicks}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtInt(lang, creatorResult.estimatedClicks)}
                      </strong>
                      <span className="meta">
                        {ui.statEcpc}: {creatorResult.eCpc !== null ? fmtUsd(lang, creatorResult.eCpc, 2) : ui.naValue}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statEcpmOpens}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, creatorResult.eCpmOpens, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statEcpmSubs}: {fmtUsd(lang, creatorResult.eCpmSubscribers, 2)}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statAnnualNet}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, creatorResult.annualNetProfit, 2)}
                      </strong>
                      <span className="meta">
                        {fmtDec(lang, creatorResult.filledIssuesPerMonth, 1)} {ui.statFilledIssues}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statMonthlyGross}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, creatorResult.grossMonthlyRevenue, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statRevPerSub}: {fmtUsd(lang, creatorResult.revenuePerSubscriberMonthly, 3)}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statBreakEvenIssues}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {creatorResult.breakEvenIssuesPerMonth !== null
                          ? fmtDec(lang, creatorResult.breakEvenIssuesPerMonth, 2)
                          : ui.naValue}
                      </strong>
                      <span className="meta">
                        {ui.statLowRate}: {fmtUsd(lang, creatorResult.lowRate, 2)} | {ui.statPremiumRate}:{' '}
                        {fmtUsd(lang, creatorResult.premiumRate, 2)}
                      </span>
                    </div>
                  </div>

                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button type="button" className="btn primary" onClick={handleEvaluateInSponsor}>
                      <IconArrowUpRight size={18} aria-hidden />
                      {ui.evaluateInSponsorBtn}
                    </button>
                    <Copy text={rateCardSummary} common={common}>
                      {ui.copyRateCard}
                    </Copy>
                    <Download
                      common={common}
                      text={projectionCsv}
                      name={ui.csvFilename}
                      type="text/csv"
                    />
                  </div>
                </div>

                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.spectrumChartHeading}</h3>
                  <PricingSpectrumSvg lang={lang} result={creatorResult} ui={ui} />
                </div>

                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.growthChartHeading}</h3>
                  <GrowthCurveSvg lang={lang} projection={creatorResult.projection} ui={ui} />
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.growthAssumptionsNote}
                  </p>
                </div>

                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.bundlesHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colPackage}</th>
                          <th>{ui.colDiscount}</th>
                          <th>{ui.colPerIssue}</th>
                          <th>{ui.colTotal}</th>
                          <th>{ui.colSavings}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {creatorResult.bundles.map((pkg) => (
                          <tr key={pkg.issues}>
                            <td>
                              {pkg.issues === 1
                                ? ui.packageSingleIssue
                                : `${pkg.issues} ${ui.packageIssuesSuffix}`}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatPercent(lang, pkg.discountPct / 100)}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, pkg.perIssue, 2)}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, pkg.totalPrice, 2)}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, pkg.savings, 2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconTable size={18} aria-hidden />
                      {ui.growthChartHeading}
                    </h3>
                    <button
                      type="button"
                      className="btn"
                      aria-expanded={showTable}
                      onClick={() => setShowTable((prev) => !prev)}
                    >
                      {showTable ? <IconChevronUp size={17} aria-hidden /> : <IconChevronDown size={17} aria-hidden />}
                      {showTable ? ui.hideProjectionTable : ui.toggleProjectionTable}
                    </button>
                  </div>

                  {showTable && (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>{ui.colMonth}</th>
                            <th>{ui.colSubscribers}</th>
                            <th>{ui.colVerifiedOpens}</th>
                            <th>{ui.colFairRate}</th>
                            <th>{ui.colGrossRev}</th>
                            <th>{ui.colEspCost}</th>
                            <th>{ui.colNetProfit}</th>
                            <th>{ui.colCumulativeProfit}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {creatorResult.projection.map((pt) => (
                            <tr key={pt.month}>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{pt.month}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtInt(lang, pt.subscribers)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtInt(lang, pt.verifiedOpens)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, pt.fairRate, 2)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, pt.grossRevenue, 2)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, pt.espCost, 2)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, pt.netProfit, 2)}</td>
                              <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {fmtUsd(lang, pt.cumulativeNetProfit, 2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconFileText size={18} aria-hidden />
                      {ui.summaryHeading}
                    </h3>
                    <Copy text={rateCardSummary} common={common}>
                      {ui.copyRateCard}
                    </Copy>
                  </div>
                  <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                    {rateCardSummary}
                  </pre>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.sponsorInputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-fee`}>
                <span>{ui.adFeeLabel}</span>
                <input
                  id={`${uid}-fee`}
                  type="number"
                  min={BOUNDS.minAdFee}
                  max={BOUNDS.maxAdFee}
                  step={10}
                  value={sponsorForm.adFee}
                  onChange={(e) => updateSponsorField('adFee', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-imp`}>
                <span>{ui.impressionsLabel}</span>
                <input
                  id={`${uid}-imp`}
                  type="number"
                  min={BOUNDS.minImpressions}
                  max={BOUNDS.maxImpressions}
                  step={100}
                  value={sponsorForm.impressions}
                  onChange={(e) => updateSponsorField('impressions', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-sctr`}>
                <span>{ui.sponsorCtrLabel}</span>
                <input
                  id={`${uid}-sctr`}
                  type="number"
                  min={BOUNDS.minSponsorCtrPct}
                  max={BOUNDS.maxSponsorCtrPct}
                  step={0.1}
                  value={sponsorForm.ctrPct}
                  onChange={(e) => updateSponsorField('ctrPct', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-conv`}>
                <span>{ui.conversionLabel}</span>
                <input
                  id={`${uid}-conv`}
                  type="number"
                  min={BOUNDS.minConversionPct}
                  max={BOUNDS.maxConversionPct}
                  step={0.1}
                  value={sponsorForm.conversionPct}
                  onChange={(e) => updateSponsorField('conversionPct', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-aov`}>
                <span>{ui.aovLabel}</span>
                <input
                  id={`${uid}-aov`}
                  type="number"
                  min={BOUNDS.minAov}
                  max={BOUNDS.maxAov}
                  step={5}
                  value={sponsorForm.aov}
                  onChange={(e) => updateSponsorField('aov', e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-margin`}>
                <span>{ui.grossMarginLabel}</span>
                <input
                  id={`${uid}-margin`}
                  type="number"
                  min={BOUNDS.minGrossMarginPct}
                  max={BOUNDS.maxGrossMarginPct}
                  step={1}
                  value={sponsorForm.grossMarginPct}
                  onChange={(e) => updateSponsorField('grossMarginPct', e.target.value)}
                />
              </label>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.sponsorFunnelNote}
            </p>
            <p className="meta" style={{ margin: 0 }}>
              {ui.localNote}
            </p>
          </div>

          <div className="stack">
            {sponsorResult && (
              <>
                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <h2 style={{ margin: 0 }}>{ui.sponsorResultsHeading}</h2>
                    <span
                      className="meta"
                      style={{
                        fontWeight: 700,
                        color: sponsorResult.isProfitable ? '#0f766e' : '#b91c1c',
                      }}
                    >
                      {ui[VERDICT_LABEL_KEYS[sponsorResult.verdict]]}
                    </span>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statNetProfit}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, sponsorResult.netProfit, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statRoi}: {fmtPctDec(lang, sponsorResult.roiPct, 1)}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statRoas}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtDec(lang, sponsorResult.roas, 2)}×
                      </strong>
                      <span className="meta">
                        {ui.statCpa}: {sponsorResult.cpa !== null ? fmtUsd(lang, sponsorResult.cpa, 2) : ui.naValue}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statClicks}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtDec(lang, sponsorResult.clicks, 1)}
                      </strong>
                      <span className="meta">
                        {ui.statCpc}: {sponsorResult.cpc !== null ? fmtUsd(lang, sponsorResult.cpc, 2) : ui.naValue}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statCustomers}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtDec(lang, sponsorResult.customers, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statCpm}: {fmtUsd(lang, sponsorResult.cpm, 2)}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statRevenue}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, sponsorResult.revenue, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statGrossProfit}: {fmtUsd(lang, sponsorResult.grossProfit, 2)}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.statMarginPerCustomer}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUsd(lang, sponsorResult.marginPerCustomer, 2)}
                      </strong>
                      <span className="meta">
                        {ui.statBreakEvenCustomers}: {fmtDec(lang, sponsorResult.breakEvenCustomers, 2)}
                      </span>
                    </div>
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statBreakEvenCtr}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtPctDec(lang, sponsorResult.breakEvenCtrPct, 2)}
                      </strong>
                    </div>
                    <div className="stat">
                      <span>{ui.statBreakEvenConv}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {sponsorResult.breakEvenConversionPct !== null
                          ? fmtPctDec(lang, sponsorResult.breakEvenConversionPct, 2)
                          : ui.naValue}
                      </strong>
                    </div>
                  </div>

                  <div className="actions">
                    <Copy text={sponsorSummary} common={common}>
                      {ui.copySponsorBrief}
                    </Copy>
                  </div>
                </div>

                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.sponsorFunnelHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.statClicks}</th>
                          <th>{ui.statCustomers}</th>
                          <th>{ui.statRevenue}</th>
                          <th>{ui.statGrossProfit}</th>
                          <th>{ui.statNetProfit}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {fmtDec(lang, sponsorResult.clicks, 1)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {fmtDec(lang, sponsorResult.customers, 2)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {fmtUsd(lang, sponsorResult.revenue, 2)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {fmtUsd(lang, sponsorResult.grossProfit, 2)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {fmtUsd(lang, sponsorResult.netProfit, 2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconFileText size={18} aria-hidden />
                      {ui.summaryHeading}
                    </h3>
                    <Copy text={sponsorSummary} common={common}>
                      {ui.copySponsorBrief}
                    </Copy>
                  </div>
                  <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                    {sponsorSummary}
                  </pre>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
