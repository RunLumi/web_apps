import type { CsvLayout } from '../../lib/i18n/format';

export type FunnelInput = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
};

export type FunnelMetrics = {
  cpm: number | null;
  ctrPct: number | null;
  cpc: number | null;
  cvrPct: number | null;
  cpa: number | null;
  roas: number | null;
  roiPct: number | null;
  profit: number;
  aov: number | null;
  revenuePerClick: number | null;
};

export const MAX_FUNNEL_VALUE = 1e12;

export const DEFAULT_FUNNEL_INPUT: FunnelInput = {
  spend: 2500,
  impressions: 200000,
  clicks: 4000,
  conversions: 120,
  revenue: 9600,
};

function isValidNumber(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_FUNNEL_VALUE;
}

function isValidCount(value: number): boolean {
  return isValidNumber(value) && Number.isInteger(value);
}

/** The fields that are empty, negative, above the limit, or fractional where a count is needed. */
export function invalidFunnelFields(input: FunnelInput): (keyof FunnelInput)[] {
  const checks: Record<keyof FunnelInput, (value: number) => boolean> = {
    spend: isValidNumber,
    impressions: isValidCount,
    clicks: isValidCount,
    conversions: isValidCount,
    revenue: isValidNumber,
  };
  return (Object.keys(checks) as (keyof FunnelInput)[]).filter((field) => !checks[field](input[field]));
}

function isValidFunnelInput(input: FunnelInput): boolean {
  return invalidFunnelFields(input).length === 0;
}

/**
 * True when clicks exceed impressions, so CTR would be above 100%. Only valid inputs are flagged.
 * The metrics are still calculated; the app shows a warning so the user can check the inputs.
 */
export function clicksExceedImpressions(input: FunnelInput): boolean {
  return isValidFunnelInput(input) && input.clicks > input.impressions;
}

/**
 * Calculates full-funnel advertising efficiency and return metrics
 * (CPM, CTR, CPC, CVR, CPA, AOV, EPC, ROAS, Net Profit, ROI).
 */
export function calculateFunnel(input: FunnelInput): FunnelMetrics | null {
  if (!isValidFunnelInput(input)) return null;

  const { spend, impressions, clicks, conversions, revenue } = input;
  const profit = revenue - spend;

  return {
    cpm: impressions > 0 ? (spend / impressions) * 1000 : null,
    ctrPct: impressions > 0 ? (clicks / impressions) * 100 : null,
    cpc: clicks > 0 ? spend / clicks : null,
    cvrPct: clicks > 0 ? (conversions / clicks) * 100 : null,
    cpa: conversions > 0 ? spend / conversions : null,
    roas: spend > 0 ? revenue / spend : null,
    roiPct: spend > 0 ? (profit / spend) * 100 : null,
    profit,
    aov: conversions > 0 ? revenue / conversions : null,
    revenuePerClick: clicks > 0 ? revenue / clicks : null,
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes('"') || value.includes('\r') || value.includes('\n') || value.includes(delimiter)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

/**
 * Builds an RFC-4180 CSV summary of funnel inputs and calculated metrics. The layout sets the field
 * delimiter and the decimal separator, so a spreadsheet in the same locale splits the columns and
 * reads the numbers.
 */
export function buildFunnelCsv(
  input: FunnelInput,
  metrics: FunnelMetrics,
  labels: Record<string, string>,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const label = (key: string, fallback: string) => labels[key] ?? fallback;
  const na = label('notApplicable', 'N/A');
  const fixed = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const metric = (value: number | null, digits: number) => (value === null ? na : fixed(value, digits));
  // Percent rows hold bare numbers, so the row name has to carry the unit.
  const percentLabel = (key: string, fallback: string) => {
    const text = label(key, fallback);
    return /[%％]/.test(text) ? text : `${text} (%)`;
  };

  const rows: [string, string][] = [
    [label('metric', 'Metric'), label('value', 'Value')],
    [label('spend', 'Ad spend'), fixed(input.spend, 2)],
    [label('impressions', 'Impressions'), String(input.impressions)],
    [label('clicks', 'Clicks'), String(input.clicks)],
    [label('conversions', 'Conversions'), String(input.conversions)],
    [label('revenue', 'Revenue'), fixed(input.revenue, 2)],
    [label('cpm', 'CPM (cost per 1,000 impressions)'), metric(metrics.cpm, 2)],
    [percentLabel('ctr', 'CTR (%)'), metric(metrics.ctrPct, 2)],
    [label('cpc', 'CPC (cost per click)'), metric(metrics.cpc, 3)],
    [percentLabel('cvr', 'CVR (%)'), metric(metrics.cvrPct, 2)],
    [label('cpa', 'CPA (cost per acquisition)'), metric(metrics.cpa, 2)],
    [label('aov', 'AOV (average order value)'), metric(metrics.aov, 2)],
    [label('epc', 'EPC (revenue per click)'), metric(metrics.revenuePerClick, 2)],
    [label('roas', 'ROAS (return on ad spend)'), metric(metrics.roas, 2)],
    [label('profit', 'Net profit'), fixed(metrics.profit, 2)],
    [percentLabel('roi', 'ROI (%)'), metric(metrics.roiPct, 2)],
  ];

  return rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter))
    .join('\r\n');
}
