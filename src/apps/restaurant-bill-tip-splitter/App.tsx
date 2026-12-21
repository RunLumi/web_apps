import { useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconCalculator,
  IconCheck,
  IconCircleCheck,
  IconListDetails,
  IconPlus,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildBillCsv,
  buildPaymentSummaryText,
  calculateBill,
  createPresetInput,
  CURRENCIES,
  CURRENCY_CODES,
  fromMinorUnits,
  LIMITS,
  TIP_PRESETS,
  type BillItem,
  type CurrencyCode,
  type Diner,
  type DiscountType,
  type PresetId,
  type PresetLabels,
  type RoundingMode,
  type SplitMode,
  type TipBasis,
} from './bill';

type ItemDraft = {
  id: string;
  name: string;
  price: string;
  dinerIds: string[];
};

type FormState = {
  mode: SplitMode;
  currency: CurrencyCode;
  subtotal: string;
  equalDinersCount: string;
  diners: Diner[];
  items: ItemDraft[];
  taxPct: string;
  servicePct: string;
  discountType: DiscountType;
  discountValue: string;
  tipPct: string;
  tipBasis: TipBasis;
  roundingMode: RoundingMode;
};

const BAR_COLORS = {
  subtotal: '#2563eb',
  service: '#7c3aed',
  tax: '#d97706',
  tip: '#059669',
  rounding: '#64748b',
} as const;

function getPresetLabels(ui: Record<string, string>): PresetLabels {
  return {
    fridayItems: [
      ui.presetFridayItem1,
      ui.presetFridayItem2,
      ui.presetFridayItem3,
      ui.presetFridayItem4,
      ui.presetFridayItem5,
      ui.presetFridayItem6,
      ui.presetFridayItem7,
    ],
    birthdayItems: [
      ui.presetBirthdayItem1,
      ui.presetBirthdayItem2,
      ui.presetBirthdayItem3,
      ui.presetBirthdayItem4,
      ui.presetBirthdayItem5,
    ],
  };
}

function toFormState(preset: PresetId, ui: Record<string, string>): FormState {
  const input = createPresetInput(preset, getPresetLabels(ui));
  return {
    mode: input.mode,
    currency: input.currency,
    subtotal: String(input.subtotal),
    equalDinersCount: String(input.equalDinersCount),
    diners: input.diners.map((d) => ({ ...d })),
    items: input.items.map((it) => ({
      id: it.id,
      name: it.name,
      price: String(it.price),
      dinerIds: [...it.dinerIds],
    })),
    taxPct: String(input.taxPct),
    servicePct: String(input.servicePct),
    discountType: input.discountType,
    discountValue: String(input.discountValue),
    tipPct: String(input.tipPct),
    tipBasis: input.tipBasis,
    roundingMode: input.roundingMode,
  };
}

function parseNum(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function formatMoneyValue(
  lang: AppProps['lang'],
  minor: number,
  currency: CurrencyCode,
): string {
  const spec = CURRENCIES[currency];
  const major = fromMinorUnits(minor, spec.decimals);
  try {
    return formatNumber(lang, major, {
      style: 'currency',
      currency,
      minimumFractionDigits: spec.decimals,
      maximumFractionDigits: spec.decimals,
    });
  } catch {
    return `${spec.symbol}${major.toFixed(spec.decimals)}`;
  }
}

function formatCurrencyIncrement(
  lang: AppProps['lang'],
  minor: number,
  currency: CurrencyCode,
): string {
  const spec = CURRENCIES[currency];
  const major = fromMinorUnits(minor, spec.decimals);
  try {
    return formatNumber(lang, major, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  } catch {
    return `${spec.symbol}${Math.round(major)}`;
  }
}

function interpolate(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + '…';
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef<number>(100);
  const [activePreset, setActivePreset] = useState<PresetId | null>('fridayDinner');
  const [form, setForm] = useState<FormState>(() => toFormState('fridayDinner', ui));

  const allocateId = (prefix: string): string => {
    nextIdRef.current += 1;
    return `${prefix}-${nextIdRef.current}`;
  };

  const applyPreset = (preset: PresetId) => {
    setForm(toFormState(preset, ui));
    setActivePreset(preset);
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addDiner = () => {
    if (form.diners.length >= LIMITS.maxItemizedDiners) return;
    setActivePreset(null);
    const id = allocateId('d');
    const name = interpolate(ui.defaultDinerName, {
      n: String(form.diners.length + 1),
    });
    setForm((prev) => ({
      ...prev,
      diners: [...prev.diners, { id, name }],
    }));
  };

  const renameDiner = (id: string, name: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      diners: prev.diners.map((d) => (d.id === id ? { ...d, name } : d)),
    }));
  };

  const removeDiner = (id: string) => {
    if (form.diners.length <= LIMITS.minItemizedDiners) return;
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      diners: prev.diners.filter((d) => d.id !== id),
      items: prev.items.map((it) => ({
        ...it,
        dinerIds: it.dinerIds.filter((did) => did !== id),
      })),
    }));
  };

  const addItem = () => {
    if (form.items.length >= LIMITS.maxItems) return;
    setActivePreset(null);
    const id = allocateId('i');
    const defaultPrice = CURRENCIES[form.currency].decimals === 0 ? '100000' : '15';
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          name: interpolate(ui.defaultDishName, { n: String(prev.items.length + 1) }),
          price: defaultPrice,
          dinerIds: prev.diners.map((d) => d.id),
        },
      ],
    }));
  };

  const updateItem = (id: string, patch: Partial<Pick<ItemDraft, 'name' | 'price'>>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const toggleItemDiner = (itemId: string, dinerId: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.dinerIds.includes(dinerId);
        return {
          ...it,
          dinerIds: exists
            ? it.dinerIds.filter((id) => id !== dinerId)
            : [...it.dinerIds, dinerId],
        };
      }),
    }));
  };

  const toggleItemAllDiners = (itemId: string) => {
    setActivePreset(null);
    setForm((prev) => {
      const allIds = prev.diners.map((d) => d.id);
      return {
        ...prev,
        items: prev.items.map((it) => {
          if (it.id !== itemId) return it;
          const allSelected = allIds.every((id) => it.dinerIds.includes(id));
          return {
            ...it,
            dinerIds: allSelected ? [] : allIds,
          };
        }),
      };
    });
  };

  const removeItem = (id: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const billItems: BillItem[] = useMemo(
    () =>
      form.items.map((it) => ({
        id: it.id,
        name: it.name,
        price: parseNum(it.price),
        dinerIds: it.dinerIds,
      })),
    [form.items],
  );

  const calc = useMemo(
    () =>
      calculateBill(
        {
          mode: form.mode,
          currency: form.currency,
          subtotal: parseNum(form.subtotal),
          equalDinersCount: parseNum(form.equalDinersCount),
          diners: form.diners,
          items: billItems,
          taxPct: parseNum(form.taxPct),
          servicePct: parseNum(form.servicePct),
          discountType: form.discountType,
          discountValue: parseNum(form.discountValue),
          tipPct: parseNum(form.tipPct),
          tipBasis: form.tipBasis,
          roundingMode: form.roundingMode,
        },
        (index) => interpolate(ui.defaultDinerName, { n: String(index + 1) }),
      ),
    [form, billItems, ui.defaultDinerName],
  );

  const currencySpec = CURRENCIES[form.currency];
  const money = (minor: number) => formatMoneyValue(lang, minor, form.currency);

  const summaryText = calc.ok
    ? buildPaymentSummaryText(calc.data, money, {
        owesTemplate: (name, amount) => interpolate(ui.owesTemplate, { name, amount }),
        totalLabel: ui.grandTotalLabel,
        tipLabel: ui.tipLabel,
        taxLabel: ui.taxLabel,
        serviceLabel: ui.serviceLabel,
        discountLabel: ui.discountLabel,
        roundingLabel: ui.roundingLabel,
      })
    : '';

  const csvText = calc.ok
    ? buildBillCsv(calc.data, {
        person: ui.colPerson,
        subtotal: ui.colSubtotal,
        discount: ui.colDiscount,
        netSubtotal: ui.colNetSubtotal,
        service: ui.colService,
        tax: ui.colTax,
        tip: ui.colTip,
        rounding: ui.colRounding,
        total: ui.colTotal,
        items: ui.colItems,
        grandTotalRow: ui.grandTotalLabel,
      })
    : '';

  const errorMessage = !calc.ok
    ? interpolate(ui[`err_${calc.error}`] ?? ui.err_invalidNumber, {
        item: calc.itemName ?? '',
      })
    : '';

  const presetItems: { id: PresetId; label: string }[] = [
    { id: 'fridayDinner', label: ui.presetFriday },
    { id: 'coffeeBrunch', label: ui.presetBrunch },
    { id: 'birthdayTasting', label: ui.presetBirthday },
  ];

  const roundingOptions: { id: RoundingMode; label: string }[] = [
    { id: 'none', label: ui.roundExact },
    {
      id: 'small',
      label: interpolate(ui.roundUpTemplate, {
        amount: formatCurrencyIncrement(lang, currencySpec.roundSmallMinor, form.currency),
      }),
    },
    {
      id: 'large',
      label: interpolate(ui.roundUpTemplate, {
        amount: formatCurrencyIncrement(lang, currencySpec.roundLargeMinor, form.currency),
      }),
    },
  ];

  const hasDiscount = calc.ok && calc.data.discountMinor > 0;
  const hasService = calc.ok && calc.data.serviceMinor > 0;
  const hasRounding = calc.ok && calc.data.roundingTotalMinor > 0;

  // Chart geometry (SVG stacked horizontal bars)
  const chartPeople = calc.ok
    ? calc.data.people.length <= 12
      ? calc.data.people
      : calc.data.people.slice(0, 1)
    : [];
  const chartTruncated = calc.ok && calc.data.people.length > 12;
  const chartMaxTotal = Math.max(1, ...chartPeople.map((p) => p.totalMinor));
  const chartSvgWidth = 640;
  const chartLabelWidth = 104;
  const chartValueWidth = 98;
  const chartBarAreaWidth = chartSvgWidth - chartLabelWidth - chartValueWidth - 16;
  const chartRowHeight = 32;
  const chartTopPad = 10;
  const chartSvgHeight = Math.max(48, chartTopPad * 2 + chartPeople.length * chartRowHeight);

  const legendEntries: { key: string; label: string; color: string; show: boolean }[] = [
    { key: 'subtotal', label: ui.legendSubtotal, color: BAR_COLORS.subtotal, show: true },
    { key: 'service', label: ui.legendService, color: BAR_COLORS.service, show: hasService },
    { key: 'tax', label: ui.legendTax, color: BAR_COLORS.tax, show: true },
    { key: 'tip', label: ui.legendTip, color: BAR_COLORS.tip, show: true },
    { key: 'rounding', label: ui.legendRounding, color: BAR_COLORS.rounding, show: hasRounding },
  ];
  const visibleLegend = legendEntries.filter((entry) => entry.show);

  return (
    <div className="stack" dir={dir}>
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
            <button
              type="button"
              className={form.mode === 'itemized' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'itemized'}
              onClick={() => updateField('mode', 'itemized')}
            >
              <IconListDetails size={18} aria-hidden />
              {ui.modeItemized}
            </button>
            <button
              type="button"
              className={form.mode === 'equal' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'equal'}
              onClick={() => updateField('mode', 'equal')}
            >
              <IconCalculator size={18} aria-hidden />
              {ui.modeEqual}
            </button>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="meta">{ui.currencyLabel}</span>
            <select
              aria-label={ui.currencyLabel}
              value={form.currency}
              onChange={(e) => {
                const next = e.target.value as CurrencyCode;
                if (CURRENCY_CODES.includes(next)) {
                  updateField('currency', next);
                }
              }}
              style={{ width: 'auto' }}
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code].symbol})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconSparkles size={15} aria-hidden />
            {ui.presetsLabel}
          </span>
          <div className="actions">
            {presetItems.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="split">
        <div className="stack">
          {form.mode === 'equal' ? (
            <section className="panel stack">
              <h2>{ui.equalSectionTitle}</h2>
              <div className="pair">
                <label>
                  {ui.subtotalLabel} ({currencySpec.symbol})
                  <input
                    type="number"
                    min={0}
                    max={currencySpec.maxAmountMajor}
                    step={currencySpec.decimals === 0 ? '1' : '0.01'}
                    value={form.subtotal}
                    onChange={(e) => updateField('subtotal', e.target.value)}
                  />
                </label>
                <label>
                  {ui.dinersCountLabel}
                  <input
                    type="number"
                    min={LIMITS.minEqualDiners}
                    max={LIMITS.maxEqualDiners}
                    step={1}
                    value={form.equalDinersCount}
                    onChange={(e) => updateField('equalDinersCount', e.target.value)}
                  />
                </label>
              </div>
            </section>
          ) : (
            <>
              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2>{ui.dinersTitle}</h2>
                  <button
                    type="button"
                    className="btn"
                    disabled={form.diners.length >= LIMITS.maxItemizedDiners}
                    onClick={addDiner}
                  >
                    <IconPlus size={16} aria-hidden />
                    {ui.addDiner}
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {form.diners.map((diner, idx) => (
                    <div
                      key={diner.id}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <input
                        type="text"
                        aria-label={interpolate(ui.dinerNameAria, { n: String(idx + 1) })}
                        placeholder={ui.dinerPlaceholder}
                        maxLength={LIMITS.maxNameLength}
                        value={diner.name}
                        onChange={(e) => renameDiner(diner.id, e.target.value)}
                        style={{ minWidth: 0, flex: 1 }}
                      />
                      <button
                        type="button"
                        className="btn"
                        aria-label={interpolate(ui.removeDinerAria, { name: diner.name })}
                        disabled={form.diners.length <= LIMITS.minItemizedDiners}
                        onClick={() => removeDiner(diner.id)}
                        style={{ padding: '0.45rem 0.55rem' }}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2>{ui.dishesTitle}</h2>
                  <button
                    type="button"
                    className="btn"
                    disabled={form.items.length >= LIMITS.maxItems}
                    onClick={addItem}
                  >
                    <IconPlus size={16} aria-hidden />
                    {ui.addDish}
                  </button>
                </div>

                {form.items.length === 0 ? (
                  <p className="meta">{ui.noDishesHint}</p>
                ) : (
                  <div className="stack" style={{ gap: '0.75rem' }}>
                    {form.items.map((item, idx) => {
                      const allSelected =
                        form.diners.length > 0 &&
                        form.diners.every((d) => item.dinerIds.includes(d.id));
                      return (
                        <div
                          key={item.id}
                          className="panel stack"
                          style={{ gap: '0.55rem', padding: '0.75rem' }}
                        >
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'minmax(0, 1fr) minmax(92px, 120px) auto',
                              gap: '0.45rem',
                              alignItems: 'end',
                            }}
                          >
                            <label>
                              <span className="meta">{ui.dishNameLabel}</span>
                              <input
                                type="text"
                                aria-label={interpolate(ui.dishNameAria, { n: String(idx + 1) })}
                                placeholder={ui.dishPlaceholder}
                                maxLength={LIMITS.maxNameLength}
                                value={item.name}
                                onChange={(e) => updateItem(item.id, { name: e.target.value })}
                              />
                            </label>
                            <label>
                              <span className="meta">
                                {ui.dishPriceLabel} ({currencySpec.symbol})
                              </span>
                              <input
                                type="number"
                                aria-label={interpolate(ui.dishPriceAria, { n: String(idx + 1) })}
                                min={0}
                                max={currencySpec.maxAmountMajor}
                                step={currencySpec.decimals === 0 ? '1' : '0.01'}
                                value={item.price}
                                onChange={(e) => updateItem(item.id, { price: e.target.value })}
                              />
                            </label>
                            <button
                              type="button"
                              className="btn"
                              aria-label={interpolate(ui.removeDishAria, { name: item.name })}
                              onClick={() => removeItem(item.id)}
                              style={{ padding: '0.5rem 0.6rem' }}
                            >
                              <IconTrash size={16} aria-hidden />
                            </button>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              gap: '0.35rem',
                            }}
                          >
                            <span className="meta">{ui.sharedByLabel}</span>
                            <button
                              type="button"
                              className={allSelected ? 'btn primary' : 'btn'}
                              aria-pressed={allSelected}
                              onClick={() => toggleItemAllDiners(item.id)}
                              style={{ padding: '0.22rem 0.55rem', fontSize: '0.8rem' }}
                            >
                              {ui.allDinersBtn}
                            </button>
                            {form.diners.map((diner) => {
                              const selected = item.dinerIds.includes(diner.id);
                              return (
                                <button
                                  key={diner.id}
                                  type="button"
                                  className={selected ? 'btn primary' : 'btn'}
                                  aria-pressed={selected}
                                  onClick={() => toggleItemDiner(item.id, diner.id)}
                                  style={{ padding: '0.22rem 0.55rem', fontSize: '0.8rem' }}
                                >
                                  {selected && <IconCheck size={13} aria-hidden />}
                                  {diner.name || ui.dinerPlaceholder}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          <section className="panel stack">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.chargesTitle}
            </h2>

            <div className="pair">
              <label>
                {ui.taxPctLabel}
                <input
                  type="number"
                  min={LIMITS.minTaxPct}
                  max={LIMITS.maxTaxPct}
                  step="any"
                  value={form.taxPct}
                  onChange={(e) => updateField('taxPct', e.target.value)}
                />
              </label>
              <label>
                {ui.servicePctLabel}
                <input
                  type="number"
                  min={LIMITS.minServicePct}
                  max={LIMITS.maxServicePct}
                  step="any"
                  value={form.servicePct}
                  onChange={(e) => updateField('servicePct', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.discountTypeLabel}</span>
                <div className="actions">
                  <button
                    type="button"
                    className={form.discountType === 'amount' ? 'btn primary' : 'btn'}
                    aria-pressed={form.discountType === 'amount'}
                    onClick={() => updateField('discountType', 'amount')}
                  >
                    {currencySpec.symbol}
                  </button>
                  <button
                    type="button"
                    className={form.discountType === 'percent' ? 'btn primary' : 'btn'}
                    aria-pressed={form.discountType === 'percent'}
                    onClick={() => updateField('discountType', 'percent')}
                  >
                    {ui.discountPercentSymbol}
                  </button>
                </div>
              </div>
              <label>
                {form.discountType === 'percent'
                  ? ui.discountPctLabel
                  : `${ui.discountAmountLabel} (${currencySpec.symbol})`}
                <input
                  type="number"
                  min={0}
                  max={form.discountType === 'percent' ? 100 : currencySpec.maxAmountMajor}
                  step="any"
                  value={form.discountValue}
                  onChange={(e) => updateField('discountValue', e.target.value)}
                />
              </label>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label>
                {ui.tipPctLabel}
                <input
                  type="number"
                  min={LIMITS.minTipPct}
                  max={LIMITS.maxTipPct}
                  step="any"
                  value={form.tipPct}
                  onChange={(e) => updateField('tipPct', e.target.value)}
                />
              </label>
              <div className="actions">
                {TIP_PRESETS.map((pct) => {
                  const active = parseNum(form.tipPct) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => updateField('tipPct', String(pct))}
                    >
                      {formatPercent(lang, pct / 100)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.tipBasisLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className={form.tipBasis === 'preTax' ? 'btn primary' : 'btn'}
                  aria-pressed={form.tipBasis === 'preTax'}
                  onClick={() => updateField('tipBasis', 'preTax')}
                >
                  {ui.tipBasisPreTax}
                </button>
                <button
                  type="button"
                  className={form.tipBasis === 'postTax' ? 'btn primary' : 'btn'}
                  aria-pressed={form.tipBasis === 'postTax'}
                  onClick={() => updateField('tipBasis', 'postTax')}
                >
                  {ui.tipBasisPostTax}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.roundingLabel}</span>
              <div className="actions">
                {roundingOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={form.roundingMode === opt.id ? 'btn primary' : 'btn'}
                    aria-pressed={form.roundingMode === opt.id}
                    onClick={() => updateField('roundingMode', opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => applyPreset('fridayDinner')}
              >
                <IconRestore size={16} aria-hidden />
                {ui.resetDefaults}
              </button>
            </div>
          </section>
        </div>

        <aside className="panel stack" style={{ alignSelf: 'start' }}>
          <h2>{ui.summaryTitle}</h2>
          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="stack" style={{ gap: '0.2rem' }}>
                <span>
                  {calc.data.mode === 'equal' ? ui.perPersonHeroLabel : ui.grandTotalLabel}
                </span>
                <span className="stat" dir="ltr">
                  {calc.data.mode === 'equal'
                    ? money(calc.data.people[0].totalMinor)
                    : money(calc.data.grandTotalMinor)}
                </span>
                <span className="meta">
                  {interpolate(ui.dinersSummaryMeta, {
                    count: formatNumber(lang, calc.data.people.length, {
                      maximumFractionDigits: 0,
                    }),
                  })}
                  {' · '}
                  {calc.data.mode === 'equal' ? ui.grandTotalLabel : ui.avgPerPersonLabel}:{' '}
                  <strong dir="ltr">
                    {calc.data.mode === 'equal'
                      ? money(calc.data.grandTotalMinor)
                      : money(
                          Math.round(calc.data.grandTotalMinor / calc.data.people.length),
                        )}
                  </strong>
                </span>
              </div>

              <div
                className="meta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  color: '#047857',
                  fontWeight: 600,
                }}
              >
                <IconCircleCheck size={17} aria-hidden />
                {ui.reconciledBadge}
              </div>

              <div className="stack" style={{ gap: '0.45rem' }}>
                <div className="row">
                  <span>{ui.subtotalRowLabel}</span>
                  <strong dir="ltr">{money(calc.data.grossSubtotalMinor)}</strong>
                </div>
                {hasDiscount && (
                  <>
                    <div className="row">
                      <span>{ui.discountLabel}</span>
                      <strong dir="ltr">-{money(calc.data.discountMinor)}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.netSubtotalLabel}</span>
                      <strong dir="ltr">{money(calc.data.netSubtotalMinor)}</strong>
                    </div>
                  </>
                )}
                {hasService && (
                  <div className="row">
                    <span>{ui.serviceLabel}</span>
                    <strong dir="ltr">{money(calc.data.serviceMinor)}</strong>
                  </div>
                )}
                <div className="row">
                  <span>{ui.taxLabel}</span>
                  <strong dir="ltr">{money(calc.data.taxMinor)}</strong>
                </div>
                <div className="row">
                  <span>
                    {ui.tipLabel}{' '}
                    <span className="meta" dir="ltr">
                      ({formatPercent(lang, calc.data.effectiveTipPctOfNet)})
                    </span>
                  </span>
                  <strong dir="ltr">{money(calc.data.tipMinor)}</strong>
                </div>
                {hasRounding && (
                  <div className="row">
                    <span>{ui.roundingRowLabel}</span>
                    <strong dir="ltr">+{money(calc.data.roundingTotalMinor)}</strong>
                  </div>
                )}
                <div
                  className="row"
                  style={{
                    borderTop: '1px solid rgba(128, 128, 128, 0.25)',
                    paddingTop: '0.5rem',
                    fontWeight: 700,
                  }}
                >
                  <span>{ui.grandTotalLabel}</span>
                  <strong dir="ltr">{money(calc.data.grandTotalMinor)}</strong>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.paymentSummaryLabel}</span>
                <pre
                  className="output"
                  dir="ltr"
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 }}
                >
                  {summaryText}
                </pre>
              </div>

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copyPaymentSummary}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csvText}
                  name="restaurant-bill-split.csv"
                  type="text/csv"
                />
              </div>

              <p className="meta">{ui.formulaNote}</p>
            </div>
          ) : (
            <p role="alert">{errorMessage}</p>
          )}
        </aside>
      </div>

      {calc.ok && (
        <>
          <section className="panel stack">
            <h3>{ui.chartTitle}</h3>
            {chartTruncated && (
              <p className="meta">
                {interpolate(ui.chartTruncatedNote, {
                  count: formatNumber(lang, calc.data.people.length, {
                    maximumFractionDigits: 0,
                  }),
                })}
              </p>
            )}
            <svg
              role="img"
              aria-label={ui.chartAriaLabel}
              viewBox={`0 0 ${chartSvgWidth} ${chartSvgHeight}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {chartPeople.map((person, rowIdx) => {
                const y = chartTopPad + rowIdx * chartRowHeight;
                const barY = y + 5;
                const barHeight = 20;
                const segments = [
                  { value: person.netSubtotalMinor, color: BAR_COLORS.subtotal },
                  { value: person.serviceMinor, color: BAR_COLORS.service },
                  { value: person.taxMinor, color: BAR_COLORS.tax },
                  { value: person.tipMinor, color: BAR_COLORS.tip },
                  { value: person.roundingMinor, color: BAR_COLORS.rounding },
                ];
                let cursorX = chartLabelWidth;
                return (
                  <g key={person.id}>
                    <text
                      x={chartLabelWidth - 8}
                      y={y + 19}
                      textAnchor="end"
                      fill="currentColor"
                      fontSize="12"
                      fontWeight="600"
                    >
                      {truncateLabel(person.name, 14)}
                    </text>
                    <rect
                      x={chartLabelWidth}
                      y={barY}
                      width={chartBarAreaWidth}
                      height={barHeight}
                      rx={4}
                      fill="rgba(128,128,128,0.14)"
                    />
                    {segments.map((seg, segIdx) => {
                      if (seg.value <= 0) return null;
                      const w = (seg.value / chartMaxTotal) * chartBarAreaWidth;
                      const x = cursorX;
                      cursorX += w;
                      return (
                        <rect
                          key={segIdx}
                          x={x}
                          y={barY}
                          width={Math.max(1, w)}
                          height={barHeight}
                          fill={seg.color}
                        />
                      );
                    })}
                    <text
                      x={chartSvgWidth - 4}
                      y={y + 19}
                      textAnchor="end"
                      fill="currentColor"
                      fontSize="12"
                      fontWeight="600"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {money(person.totalMinor)}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem 1.25rem',
                fontSize: '0.88rem',
              }}
            >
              {visibleLegend.map((entry) => (
                <span
                  key={entry.key}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '11px',
                      height: '11px',
                      borderRadius: '2px',
                      background: entry.color,
                      display: 'inline-block',
                    }}
                  />
                  {entry.label}
                </span>
              ))}
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.tableTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPerson}</th>
                    <th>{ui.colSubtotal}</th>
                    {hasDiscount && <th>{ui.colDiscount}</th>}
                    {hasService && <th>{ui.colService}</th>}
                    <th>{ui.colTax}</th>
                    <th>{ui.colTip}</th>
                    {hasRounding && <th>{ui.colRounding}</th>}
                    <th>{ui.colTotal}</th>
                    {calc.data.mode === 'itemized' && <th>{ui.colItems}</th>}
                  </tr>
                </thead>
                <tbody>
                  {calc.data.people.map((person) => (
                    <tr key={person.id}>
                      <td>
                        <strong>{person.name}</strong>
                      </td>
                      <td dir="ltr">{money(person.grossSubtotalMinor)}</td>
                      {hasDiscount && <td dir="ltr">-{money(person.discountMinor)}</td>}
                      {hasService && <td dir="ltr">{money(person.serviceMinor)}</td>}
                      <td dir="ltr">{money(person.taxMinor)}</td>
                      <td dir="ltr">{money(person.tipMinor)}</td>
                      {hasRounding && <td dir="ltr">+{money(person.roundingMinor)}</td>}
                      <td dir="ltr">
                        <strong>{money(person.totalMinor)}</strong>
                      </td>
                      {calc.data.mode === 'itemized' && (
                        <td>
                          {person.itemShares.length > 0 ? (
                            <span className="meta">
                              {person.itemShares
                                .map((s) => `${s.itemName} (${money(s.shareMinor)})`)
                                .join(' · ')}
                            </span>
                          ) : (
                            <span className="meta">{ui.noItemsAssigned}</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ fontWeight: 700 }}>
                    <td>{ui.grandTotalLabel}</td>
                    <td dir="ltr">{money(calc.data.grossSubtotalMinor)}</td>
                    {hasDiscount && <td dir="ltr">-{money(calc.data.discountMinor)}</td>}
                    {hasService && <td dir="ltr">{money(calc.data.serviceMinor)}</td>}
                    <td dir="ltr">{money(calc.data.taxMinor)}</td>
                    <td dir="ltr">{money(calc.data.tipMinor)}</td>
                    {hasRounding && <td dir="ltr">+{money(calc.data.roundingTotalMinor)}</td>}
                    <td dir="ltr">{money(calc.data.grandTotalMinor)}</td>
                    {calc.data.mode === 'itemized' && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
