import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildCsvReport,
  buildSummaryText,
  calculateSaasLtv,
  classifyLtvCac,
  classifyMagicNumber,
  classifyPayback,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  SENSITIVITY_CHURN_RATES,
  validateInput,
  type ReportLabels,
  type SaasLtvInput,
} from '../src/apps/saas-ltv-cac-calculator/saasLtv.ts';

const SAMPLE_LABELS: ReportLabels = {
  title: 'SaaS LTV / CAC & Payback Period Report',
  sectionAssumptions: 'Assumptions',
  sectionKpis: 'Key Unit Economics',
  sectionCohort: '36-Month Cohort Schedule',
  sectionSensitivity: 'Churn Sensitivity Matrix',
  presetName: 'Stage preset: SMB B2B SaaS',
  currency: 'Currency',
  arpu: 'Monthly ARPU',
  grossMargin: 'Gross margin (%)',
  monthlyLogoChurn: 'Monthly logo churn (%)',
  monthlyExpansion: 'Expansion MRR (% / mo)',
  cac: 'Blended CAC',
  ltvBasis: 'Primary LTV basis',
  ltvBasisLabel: 'Classic',
  classicLtv: 'Classic LTV',
  cappedLtv: 'Capped LTV',
  ltvCacRatio: 'LTV : CAC',
  gradeLabel: '3–5x Healthy Target',
  simplePayback: 'Simple payback',
  cohortPayback: 'Cohort payback',
  nrr12: '12-mo NRR',
  avgLifetime: 'Avg life',
  year1NetCash: 'Year-1 net cash / customer',
  year1NetCashTotal: 'Full cohort Year-1 net cash',
  magicNumber: 'SaaS Magic Number',
  magicNumberGrade: '0.75–1.0 Efficient',
  month: 'Month',
  logoSurvival: 'Logo survival %',
  nrrPct: 'NRR %',
  monthlyGp: 'Monthly GP',
  cumulativeGp: 'Cumulative GP',
  netCashVsCac: 'Net cash vs CAC',
  churnRate: 'Logo churn / mo',
  unlimited: 'Unlimited',
  unrecovered: 'Not recovered',
  monthsUnit: 'mo',
};

describe('saas-ltv-cac-calculator', () => {
  it('matches the exact worked example for the default SMB B2B SaaS preset', () => {
    const errors = validateInput(DEFAULT_INPUT);
    assert.deepEqual(errors, []);

    const res = calculateSaasLtv(DEFAULT_INPUT);
    assert.equal(res.monthlyGrossProfit, 160);
    assert.equal(res.cac, 1600);
    assert.equal(res.avgLifetimeMonths, 40);
    assert.equal(res.classicLtv, 6400);
    assert.equal(res.classicLtvCac, 4);
    assert.equal(res.primaryLtv, 6400);
    assert.equal(res.primaryLtvCac, 4);
    assert.equal(res.ltvCacGrade, 'healthy');
    assert.equal(res.simplePaybackMonths, 10);
    assert.equal(res.paybackGrade, 'efficient');
    assert.ok(Math.abs((res.cohortPaybackMonths ?? 0) - 10.26) < 0.02);
    assert.ok(Math.abs(res.cappedLogoLtv - 3413.97) < 0.05);
    assert.ok(Math.abs(res.cappedExpansionLtv - 4595.98) < 0.05);
    assert.ok(Math.abs((res.cappedExpansionLtvCac ?? 0) - 2.87) < 0.01);
    assert.ok(Math.abs(res.nrr12Fraction * 100 - 93.6) < 0.1);
    assert.ok(Math.abs(res.annualizedLogoChurnFraction * 100 - 26.2) < 0.1);
    assert.ok(Math.abs(res.cohortSeries[12].logoSurvivalFraction * 100 - 73.8) < 0.1);
    assert.ok(Math.abs(res.year1GrossProfitPerCustomer - 1862.97) < 0.05);
    assert.ok(Math.abs(res.firstYearNetCashPerCustomer - 262.97) < 0.05);
    assert.ok(Math.abs(res.firstYearNetCashTotalCohort - 13148.59) < 0.1);
    assert.ok(Math.abs((res.magicNumber ?? 0) - 0.9) < 0.001);
    assert.equal(res.magicNumberGrade, 'efficient');
  });

  it('validates and calculates all four stage presets cleanly', () => {
    for (const id of PRESET_ORDER) {
      const preset = PRESETS[id];
      assert.deepEqual(validateInput(preset), [], `preset ${id} should validate`);
      const res = calculateSaasLtv(preset);
      assert.equal(res.cohortSeries.length, 37);
      assert.equal(res.cohortSeries[0].month, 0);
      assert.equal(res.cohortSeries[0].cumulativeGrossProfit, 0);
      assert.equal(res.cohortSeries[0].logoSurvivalFraction, 1);
      assert.equal(res.cohortSeries[0].nrrFraction, 1);
      assert.equal(res.cohortSeries[36].month, 36);
      assert.ok(res.cac > 0);
      assert.ok(res.cappedExpansionLtv > 0);
      assert.equal(res.sensitivity.length, SENSITIVITY_CHURN_RATES.length);
    }
  });

  it('supports direct CAC mode and capped LTV basis', () => {
    const input: SaasLtvInput = {
      ...DEFAULT_INPUT,
      cacMode: 'direct',
      directCac: 1200,
      ltvBasis: 'capped',
      enableMagicNumber: false,
    };
    assert.deepEqual(validateInput(input), []);
    const res = calculateSaasLtv(input);
    assert.equal(res.cac, 1200);
    assert.equal(res.effectiveCustomersForCohort, 1);
    assert.equal(res.primaryLtv, res.cappedExpansionLtv);
    assert.equal(res.primaryLtvCac, res.cappedExpansionLtvCac);
    assert.equal(res.magicNumber, null);
    assert.equal(res.magicNumberGrade, null);
  });

  it('handles zero logo churn gracefully without Infinity or NaN', () => {
    const input: SaasLtvInput = {
      ...DEFAULT_INPUT,
      monthlyLogoChurnPct: 0,
      monthlyExpansionPct: 1,
      ltvBasis: 'classic',
    };
    assert.deepEqual(validateInput(input), []);
    const res = calculateSaasLtv(input);
    assert.equal(res.avgLifetimeMonths, null);
    assert.equal(res.classicLtv, null);
    assert.equal(res.primaryLtv, null);
    assert.equal(res.primaryLtvCac, null);
    assert.equal(res.ltvCacGrade, null);
    assert.ok(Number.isFinite(res.cappedExpansionLtv));
    assert.ok(res.cappedExpansionLtv > 0);
    assert.ok(res.nrr12Fraction > 1);
    assert.equal(res.cohortSeries[12].logoSurvivalFraction, 1);
  });

  it('handles negative net churn (expansion > logo churn, NRR > 100%)', () => {
    const input: SaasLtvInput = {
      ...PRESETS.enterprise,
      ltvBasis: 'capped',
    };
    const res = calculateSaasLtv(input);
    assert.ok(res.nrr12Fraction > 1);
    assert.ok(res.cappedExpansionLtv > res.cappedLogoLtv);
    assert.ok(res.cohortSeries[36].nrrFraction > 1);
  });

  it('handles zero CAC and unrecovered payback edge cases', () => {
    const zeroCac = calculateSaasLtv({
      ...DEFAULT_INPUT,
      cacMode: 'direct',
      directCac: 0,
    });
    assert.equal(zeroCac.simplePaybackMonths, 0);
    assert.equal(zeroCac.cohortPaybackMonths, 0);
    assert.equal(zeroCac.classicLtvCac, null);

    const unrecovered = calculateSaasLtv({
      ...DEFAULT_INPUT,
      arpu: 20,
      grossMarginPct: 50,
      monthlyLogoChurnPct: 15,
      monthlyExpansionPct: 0,
      cacMode: 'direct',
      directCac: 5000,
    });
    assert.equal(unrecovered.cohortPaybackMonths, null);
    assert.equal(unrecovered.breakEvenMonthForChart, null);
    assert.ok((unrecovered.classicLtvCac ?? 0) < 1);
    assert.equal(unrecovered.ltvCacGrade, 'underwater');
  });

  it('classifies LTV:CAC, payback, and Magic Number benchmarks accurately', () => {
    assert.equal(classifyLtvCac(null), null);
    assert.equal(classifyLtvCac(0.8), 'underwater');
    assert.equal(classifyLtvCac(1.0), 'needs-work');
    assert.equal(classifyLtvCac(2.99), 'needs-work');
    assert.equal(classifyLtvCac(3.0), 'healthy');
    assert.equal(classifyLtvCac(5.0), 'healthy');
    assert.equal(classifyLtvCac(5.01), 'under-investing');

    assert.equal(classifyPayback(null), 'unrecovered');
    assert.equal(classifyPayback(12), 'efficient');
    assert.equal(classifyPayback(15), 'acceptable');
    assert.equal(classifyPayback(24), 'long');

    assert.equal(classifyMagicNumber(null), null);
    assert.equal(classifyMagicNumber(0.4), 'inefficient');
    assert.equal(classifyMagicNumber(0.6), 'developing');
    assert.equal(classifyMagicNumber(0.9), 'efficient');
    assert.equal(classifyMagicNumber(1.2), 'high-efficiency');
  });

  it('produces a monotonic churn sensitivity matrix and highlights the current row', () => {
    const res = calculateSaasLtv(DEFAULT_INPUT);
    assert.equal(res.sensitivity.length, 10);
    for (let i = 1; i < res.sensitivity.length; i++) {
      assert.ok(res.sensitivity[i].classicLtv < res.sensitivity[i - 1].classicLtv);
      assert.ok(res.sensitivity[i].cappedLtv < res.sensitivity[i - 1].cappedLtv);
      assert.ok(res.sensitivity[i].nrr12Fraction < res.sensitivity[i - 1].nrr12Fraction);
    }
    const highlighted = res.sensitivity.filter((r) => r.isCurrent);
    assert.equal(highlighted.length, 1);
    assert.equal(highlighted[0].churnPct, 2.5);
  });

  it('rejects out-of-bounds and invalid inputs with specific error keys', () => {
    const bad: SaasLtvInput = {
      ...DEFAULT_INPUT,
      arpu: 0,
      grossMarginPct: 110,
      monthlyLogoChurnPct: -1,
      monthlyExpansionPct: 80,
      smSpend: -50,
      newCustomers: 0,
      lifetimeCapMonths: 2.5,
      annualDiscountRatePct: -5,
      periodNetNewArr: Number.NaN,
      priorPeriodSmSpend: 0,
    };
    const errs = validateInput(bad);
    assert.ok(errs.includes('errArpu'));
    assert.ok(errs.includes('errGrossMarginPct'));
    assert.ok(errs.includes('errMonthlyLogoChurnPct'));
    assert.ok(errs.includes('errMonthlyExpansionPct'));
    assert.ok(errs.includes('errSmSpend'));
    assert.ok(errs.includes('errNewCustomers'));
    assert.ok(errs.includes('errLifetimeCapMonths'));
    assert.ok(errs.includes('errAnnualDiscountRatePct'));
    assert.ok(errs.includes('errPeriodNetNewArr'));
    assert.ok(errs.includes('errPriorPeriodSmSpend'));

    const directErrs = validateInput({
      ...DEFAULT_INPUT,
      cacMode: 'direct',
      directCac: -10,
      newCustomers: 0,
    });
    assert.ok(directErrs.includes('errDirectCac'));
    assert.ok(!directErrs.includes('errNewCustomers'));
  });

  it('builds investor summary text and valid CSV export', () => {
    const res = calculateSaasLtv(DEFAULT_INPUT);
    const summary = buildSummaryText(DEFAULT_INPUT, res, 'USD', SAMPLE_LABELS);
    assert.ok(summary.includes('USD 6400.00'));
    assert.ok(summary.includes('USD 1600.00'));
    assert.ok(summary.includes('4.00x'));
    assert.ok(summary.includes('0.90'));

    const csv = buildCsvReport(DEFAULT_INPUT, res, 'USD', {
      ...SAMPLE_LABELS,
      title: 'Report, "SaaS"',
    });
    assert.ok(csv.startsWith('"Report, ""SaaS"""'));
    assert.ok(csv.includes('36-Month Cohort Schedule'));
    assert.ok(csv.includes('Churn Sensitivity Matrix'));
    const lines = csv.split('\r\n');
    assert.ok(lines.length > 50);
  });

  it('maintains exact 1:1 ui key parity and clean copy between EN and VI locales', () => {
    const en = JSON.parse(
      readFileSync(
        new URL('../src/apps/saas-ltv-cac-calculator/locales/en.json', import.meta.url),
        'utf8',
      ),
    ) as { title: string; description: string; steps: string[]; example: string; faqs: { q: string; a: string }[]; ui: Record<string, string> };
    const vi = JSON.parse(
      readFileSync(
        new URL('../src/apps/saas-ltv-cac-calculator/locales/vi.json', import.meta.url),
        'utf8',
      ),
    ) as { title: string; description: string; steps: string[]; example: string; faqs: { q: string; a: string }[]; ui: Record<string, string> };

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2);
    assert.ok(vi.faqs.length >= 2);

    for (const [k, v] of Object.entries(en.ui)) {
      assert.ok(v.trim().length > 0, `empty EN ui.${k}`);
      assert.ok(!/TODO|FIXME|noindex/i.test(v), `placeholder in EN ui.${k}`);
    }
    for (const [k, v] of Object.entries(vi.ui)) {
      assert.ok(v.trim().length > 0, `empty VI ui.${k}`);
      assert.ok(!/TODO|FIXME|noindex/i.test(v), `placeholder in VI ui.${k}`);
    }
  });
});
