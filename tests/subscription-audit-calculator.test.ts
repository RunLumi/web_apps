import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SETTINGS,
  MAX_IMPORT_BYTES,
  MAX_SUBSCRIPTIONS,
  buildActionListText,
  buildAuditCsv,
  calculateAudit,
  computeFutureValueMonthly,
  csvEscape,
  exportAuditJson,
  filterAndSortItems,
  getPresetItems,
  normalizeToAnnual,
  parseAuditImportJson,
  validateAuditSettings,
  validateSubscriptionDraft,
  type SubscriptionItem,
} from '../src/apps/subscription-audit-calculator/audit.ts';

const approx = (actual: number, expected: number, eps = 0.01) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
};

describe('subscription-audit-calculator pure logic', () => {
  it('normalizes every billing cycle accurately to annual cost', () => {
    assert.equal(normalizeToAnnual(10, 'weekly'), 520);
    assert.equal(normalizeToAnnual(10, 'monthly'), 120);
    assert.equal(normalizeToAnnual(10, 'quarterly'), 40);
    assert.equal(normalizeToAnnual(10, 'semi_annual'), 20);
    assert.equal(normalizeToAnnual(10, 'annual'), 10);
    assert.equal(normalizeToAnnual(10, 'biennial'), 5);
    assert.equal(normalizeToAnnual(-5, 'monthly'), 0);
    assert.equal(normalizeToAnnual(Number.NaN, 'monthly'), 0);
  });

  it('verifies the worked example (Personal Everyday Stack at $30/hr and 7% return)', () => {
    const items = getPresetItems('personal');
    const result = calculateAudit(items, DEFAULT_SETTINGS);

    assert.equal(result.activeCount, 8);
    assert.equal(result.pausedCount, 0);
    assert.equal(result.leakCount, 3);

    approx(result.baseline.daily, 4.95);
    approx(result.baseline.weekly, 34.76);
    approx(result.baseline.monthly, 150.64);
    approx(result.baseline.annual, 1807.64);
    approx(result.baseline.fiveYear, 9038.2);

    approx(result.keep.monthly, 54.47);
    approx(result.keep.annual, 653.64);

    approx(result.leak.monthly, 96.17);
    approx(result.leak.annual, 1154.0);
    approx(result.leak.fiveYear, 5770.0);
    approx(result.leakShare, 1154 / 1807.64, 0.0001);

    assert.ok(result.workHours !== null);
    approx(result.workHours.baselineMonthly, 5.02);
    approx(result.workHours.baselineAnnual, 60.25);
    approx(result.workHours.leakMonthly, 3.21);
    approx(result.workHours.leakAnnual, 38.47);

    assert.equal(result.milestones.length, 3);
    approx(result.milestones[0].contributions, 11540.0);
    approx(result.milestones[0].interestEarned, 5104.99);
    approx(result.milestones[0].futureValue, 16644.99);

    approx(result.milestones[1].contributions, 23080.0);
    approx(result.milestones[1].interestEarned, 27015.78);
    approx(result.milestones[1].futureValue, 50095.78);

    approx(result.milestones[2].contributions, 34620.0);
    approx(result.milestones[2].interestEarned, 82700.54);
    approx(result.milestones[2].futureValue, 117320.54);

    assert.equal(result.yearlyGrowth.length, 11);
    assert.equal(result.yearlyGrowth[0].futureValue, 0);
    approx(result.yearlyGrowth[10].futureValue, result.milestones[0].futureValue);
  });

  it('excludes paused subscriptions and previews leak-free budget when simulating cuts', () => {
    const items: SubscriptionItem[] = [
      {
        id: 'a',
        name: 'Keep App',
        cost: 20,
        cycle: 'monthly',
        category: 'saas',
        status: 'essential',
        renewalDay: 5,
        active: true,
      },
      {
        id: 'b',
        name: 'Leak App',
        cost: 30,
        cycle: 'monthly',
        category: 'streaming',
        status: 'forgot',
        renewalDay: 12,
        active: true,
      },
      {
        id: 'c',
        name: 'Paused Gym',
        cost: 50,
        cycle: 'monthly',
        category: 'fitness',
        status: 'rarely',
        renewalDay: 1,
        active: false,
      },
    ];

    const simulated = calculateAudit(items, {
      currency: 'USD',
      hourlyWage: null,
      annualReturnPct: 7,
      simulateCutLeaks: true,
    });

    assert.equal(simulated.activeCount, 2);
    assert.equal(simulated.pausedCount, 1);
    assert.equal(simulated.leakCount, 1);
    assert.equal(simulated.pausedAnnual, 600);
    assert.equal(simulated.baseline.annual, 600);
    assert.equal(simulated.effective.annual, 240);
    assert.equal(simulated.leak.annual, 360);
    assert.equal(simulated.workHours, null);

    // Category breakdown reflects effective spend when simulation is on
    const saasRow = simulated.categoryBreakdown.find((r) => r.category === 'saas');
    const streamRow = simulated.categoryBreakdown.find((r) => r.category === 'streaming');
    assert.ok(saasRow && streamRow);
    assert.equal(saasRow.effectiveAnnual, 240);
    assert.equal(saasRow.share, 1);
    assert.equal(streamRow.effectiveAnnual, 0);
    assert.equal(streamRow.share, 0);
  });

  it('computes compound growth accurately at 0%, positive rates, and zero input', () => {
    const zeroRate = computeFutureValueMonthly(100, 0, 10);
    assert.equal(zeroRate.contributions, 12000);
    assert.equal(zeroRate.interestEarned, 0);
    assert.equal(zeroRate.futureValue, 12000);

    const zeroAmount = computeFutureValueMonthly(0, 7, 20);
    assert.equal(zeroAmount.futureValue, 0);

    const clampedRate = computeFutureValueMonthly(100, 25, 10);
    const maxRate = computeFutureValueMonthly(100, 12, 10);
    approx(clampedRate.futureValue, maxRate.futureValue, 0.0001);
  });

  it('provides 3 distinct non-empty starter presets', () => {
    for (const preset of ['personal', 'indie_dev', 'family'] as const) {
      const list = getPresetItems(preset);
      assert.ok(list.length >= 6 && list.length <= MAX_SUBSCRIPTIONS);
      const ids = new Set(list.map((i) => i.id));
      assert.equal(ids.size, list.length);
      const audit = calculateAudit(list, DEFAULT_SETTINGS);
      assert.ok(audit.baseline.annual > 0);
      assert.ok(audit.leak.annual > 0);
    }
  });

  it('validates subscription drafts and rejects invalid bounds', () => {
    const valid = validateSubscriptionDraft(
      {
        name: '  Note Pro  ',
        cost: 12.345,
        cycle: 'monthly',
        category: 'saas',
        status: 'essential',
        renewalDay: 15,
        active: true,
      },
      0,
      false,
      'id-1',
    );
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.data.name, 'Note Pro');
      assert.equal(valid.data.cost, 12.35);
    }

    assert.deepEqual(
      validateSubscriptionDraft(
        { name: '   ', cost: 10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'nameRequired' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'a'.repeat(81), cost: 10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'nameTooLong' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: Number.NaN, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'invalidCost' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: -1, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'costOutOfRange' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'daily', category: 'saas', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'invalidCycle' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'monthly', category: 'invalid', status: 'essential', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'invalidCategory' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'monthly', category: 'saas', status: 'maybe', renewalDay: null, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'invalidStatus' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: 32, active: true },
        0,
        false,
        'id-2',
      ),
      { ok: false, error: 'invalidRenewalDay' },
    );
    assert.deepEqual(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        MAX_SUBSCRIPTIONS,
        false,
        'id-2',
      ),
      { ok: false, error: 'maxSubscriptionsReached' },
    );
    // Editing at capacity is allowed
    assert.equal(
      validateSubscriptionDraft(
        { name: 'X', cost: 10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: null, active: true },
        MAX_SUBSCRIPTIONS,
        true,
        'id-2',
      ).ok,
      true,
    );
  });

  it('validates audit settings bounds', () => {
    assert.equal(validateAuditSettings(DEFAULT_SETTINGS).ok, true);
    assert.deepEqual(
      validateAuditSettings({ ...DEFAULT_SETTINGS, currency: 'BTC' as 'USD' }),
      { ok: false, error: 'invalidCurrency' },
    );
    assert.deepEqual(
      validateAuditSettings({ ...DEFAULT_SETTINGS, hourlyWage: -5 }),
      { ok: false, error: 'invalidWage' },
    );
    assert.deepEqual(
      validateAuditSettings({ ...DEFAULT_SETTINGS, annualReturnPct: 15 }),
      { ok: false, error: 'invalidReturnPct' },
    );
  });

  it('filters and sorts subscription ledger properly', () => {
    const items = getPresetItems('personal');
    items[0] = { ...items[0], active: false };
    const audit = calculateAudit(items, DEFAULT_SETTINGS);

    assert.equal(filterAndSortItems(audit.normalizedItems, 'paused', 'annual_desc').length, 1);
    assert.equal(filterAndSortItems(audit.normalizedItems, 'active', 'annual_desc').length, 7);
    assert.equal(filterAndSortItems(audit.normalizedItems, 'leaks', 'annual_desc').length, 3);

    const byAsc = filterAndSortItems(audit.normalizedItems, 'all', 'annual_asc');
    assert.ok(byAsc[0].annual <= byAsc[byAsc.length - 1].annual);

    const byName = filterAndSortItems(audit.normalizedItems, 'all', 'name_asc');
    assert.ok(byName[0].item.name.localeCompare(byName[1].item.name) <= 0);

    const byRenewal = filterAndSortItems(audit.normalizedItems, 'all', 'renewal_asc');
    assert.equal(byRenewal[0].item.renewalDay, 1);
  });

  it('round-trips JSON backup and strictly rejects invalid payloads', () => {
    const items = getPresetItems('indie_dev');
    const json = exportAuditJson(items, {
      currency: 'EUR',
      hourlyWage: 45,
      annualReturnPct: 6,
      simulateCutLeaks: true,
    });

    const parsed = parseAuditImportJson(json);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.items.length, items.length);
      assert.equal(parsed.data.settings.currency, 'EUR');
      assert.equal(parsed.data.settings.hourlyWage, 45);
      assert.equal(parsed.data.settings.annualReturnPct, 6);
      assert.equal(parsed.data.settings.simulateCutLeaks, true);
    }

    assert.deepEqual(parseAuditImportJson('x'.repeat(MAX_IMPORT_BYTES + 1)), {
      ok: false,
      error: 'importTooLarge',
    });
    assert.deepEqual(parseAuditImportJson('{bad json'), {
      ok: false,
      error: 'importInvalidJson',
    });
    assert.deepEqual(parseAuditImportJson('{"app":"other","version":1}'), {
      ok: false,
      error: 'importInvalidSchema',
    });
    assert.deepEqual(
      parseAuditImportJson(
        JSON.stringify({
          app: 'subscription-audit-calculator',
          version: 1,
          settings: DEFAULT_SETTINGS,
          items: [{ id: '1', name: 'Bad', cost: -10, cycle: 'monthly', category: 'saas', status: 'essential', renewalDay: 1, active: true }],
        }),
      ),
      { ok: false, error: 'importInvalidItem' },
    );
  });

  it('prevents CSV formula injection and quotes special characters safely', () => {
    assert.equal(csvEscape('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(csvEscape('+cmd'), "'+cmd");
    assert.equal(csvEscape('-2+3'), "'-2+3");
    assert.equal(csvEscape('@import'), "'@import");
    assert.equal(csvEscape('Plan, "Pro"'), '"Plan, ""Pro"""');
    assert.equal(csvEscape(123.45), '123.45');

    const csv = buildAuditCsv(
      [
        {
          id: '1',
          name: '=HYPERLINK("https://example.com")',
          cost: 1200,
          cycle: 'annual',
          category: 'saas',
          status: 'forgot',
          renewalDay: 5,
          active: true,
        },
      ],
      'VND',
      {
        name: 'Name',
        cost: 'Cost',
        currency: 'Currency',
        cycle: 'Cycle',
        category: 'Category',
        status: 'Status',
        renewalDay: 'Renewal',
        active: 'Active',
        monthly: 'Monthly',
        annual: 'Annual',
        fiveYear: '5Y',
        activeYes: 'Yes',
        activeNo: 'No',
        cycles: {
          weekly: 'Weekly',
          monthly: 'Monthly',
          quarterly: 'Quarterly',
          semi_annual: 'Semi-annual',
          annual: 'Annual',
          biennial: 'Every 2 yrs',
        },
        categories: {
          streaming: 'Streaming',
          saas: 'SaaS',
          cloud_ai: 'Cloud',
          music: 'Music',
          fitness: 'Fitness',
          news: 'News',
          utilities: 'Utilities',
          other: 'Other',
        },
        statuses: {
          essential: 'Essential',
          weekly: 'Weekly',
          rarely: 'Rarely',
          forgot: 'Forgot',
        },
      },
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[1].startsWith('"\'=HYPERLINK'));
    assert.ok(lines[1].includes(',1200,VND,'));
  });

  it('formats cleanup action list with and without leaks', () => {
    const labels = {
      title: 'Cleanup Plan',
      noLeaks: 'No leaks!',
      totalSavingsLabel: 'Savings',
      annualSuffix: '/yr',
      monthlySuffix: '/mo',
      growthLine: '10y FV',
      reviewHeading: 'Review:',
      cancelHeading: 'Cancel:',
      renewalPrefix: 'Day',
      formatMoney: (v: number) => `$${v.toFixed(2)}`,
      years10Value: '$16,644.99',
    };

    const withLeaks = buildActionListText(
      calculateAudit(getPresetItems('personal'), DEFAULT_SETTINGS),
      labels,
    );
    assert.ok(withLeaks.includes('Cancel:'));
    assert.ok(withLeaks.includes('Morning Wire News'));
    assert.ok(withLeaks.includes('Review:'));
    assert.ok(withLeaks.includes('IronPeak Gym'));
    assert.ok(withLeaks.includes('$1154.00/yr'));
    assert.ok(withLeaks.includes('$16,644.99'));

    const noLeaks = buildActionListText(
      calculateAudit(
        [
          {
            id: '1',
            name: 'Essential App',
            cost: 10,
            cycle: 'monthly',
            category: 'saas',
            status: 'essential',
            renewalDay: 1,
            active: true,
          },
        ],
        DEFAULT_SETTINGS,
      ),
      labels,
    );
    assert.equal(noLeaks, 'Cleanup Plan\nNo leaks!');
  });
});
