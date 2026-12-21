import { useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildComparisonCsv,
  buildComparisonSummary,
  calculateComparison,
  DEFAULT_INPUT,
  DEFAULT_SETTINGS,
  EBAY_CATEGORY_OPTIONS,
  ETSY_OFFSITE_ADS_OPTIONS,
  LIMITS,
  POSHMARK_DISCOUNT_OPTIONS,
  PRESETS,
  type FeeSettings,
  type PlatformId,
  type PlatformResult,
  type PresetDefinition,
  type SaleInput,
} from './fees';

type NumericInputKey = keyof SaleInput;
type NumericSettingKey =
  | 'ebayCategoryRatePct'
  | 'ebayPromotedPct'
  | 'ebayFixedFeeLow'
  | 'ebayFixedFeeHigh'
  | 'poshShippingDiscount'
  | 'depopSellingFeePct'
  | 'depopProcessingPct'
  | 'depopProcessingFixed'
  | 'depopBoostPct'
  | 'mercariSellingFeePct'
  | 'mercariProcessingPct'
  | 'mercariProcessingFixed'
  | 'grailedCommissionPct'
  | 'grailedProcessingPct'
  | 'grailedProcessingFixed'
  | 'etsyListingFee'
  | 'etsyTransactionPct'
  | 'etsyProcessingPct'
  | 'etsyProcessingFixed'
  | 'etsyOffsiteAdsPct'
  | 'fbSellingFeePct'
  | 'fbMinFee';

type InputForm = Record<NumericInputKey, string>;
type SettingsForm = Record<NumericSettingKey, string> & {
  ebayIncludeTaxInFeeBase: boolean;
  depopMode: FeeSettings['depopMode'];
  depopBoosted: boolean;
  depopIncludeTaxInFeeBase: boolean;
  mercariIncludeTaxInProcessing: boolean;
  grailedIncludeTaxInProcessing: boolean;
  etsyIncludeTaxInProcessing: boolean;
  fbMode: FeeSettings['fbMode'];
};

function toInputForm(input: SaleInput): InputForm {
  return {
    listPrice: String(input.listPrice),
    itemCost: String(input.itemCost),
    buyerShipping: String(input.buyerShipping),
    sellerShippingCost: String(input.sellerShippingCost),
    packagingCost: String(input.packagingCost),
    buyerSalesTaxPct: String(input.buyerSalesTaxPct),
    targetProfit: String(input.targetProfit),
  };
}

function toSettingsForm(settings: FeeSettings): SettingsForm {
  return {
    ebayCategoryRatePct: String(settings.ebayCategoryRatePct),
    ebayPromotedPct: String(settings.ebayPromotedPct),
    ebayFixedFeeLow: String(settings.ebayFixedFeeLow),
    ebayFixedFeeHigh: String(settings.ebayFixedFeeHigh),
    ebayIncludeTaxInFeeBase: settings.ebayIncludeTaxInFeeBase,
    poshShippingDiscount: String(settings.poshShippingDiscount),
    depopMode: settings.depopMode,
    depopSellingFeePct: String(settings.depopSellingFeePct),
    depopProcessingPct: String(settings.depopProcessingPct),
    depopProcessingFixed: String(settings.depopProcessingFixed),
    depopBoosted: settings.depopBoosted,
    depopBoostPct: String(settings.depopBoostPct),
    depopIncludeTaxInFeeBase: settings.depopIncludeTaxInFeeBase,
    mercariSellingFeePct: String(settings.mercariSellingFeePct),
    mercariProcessingPct: String(settings.mercariProcessingPct),
    mercariProcessingFixed: String(settings.mercariProcessingFixed),
    mercariIncludeTaxInProcessing: settings.mercariIncludeTaxInProcessing,
    grailedCommissionPct: String(settings.grailedCommissionPct),
    grailedProcessingPct: String(settings.grailedProcessingPct),
    grailedProcessingFixed: String(settings.grailedProcessingFixed),
    grailedIncludeTaxInProcessing: settings.grailedIncludeTaxInProcessing,
    etsyListingFee: String(settings.etsyListingFee),
    etsyTransactionPct: String(settings.etsyTransactionPct),
    etsyProcessingPct: String(settings.etsyProcessingPct),
    etsyProcessingFixed: String(settings.etsyProcessingFixed),
    etsyOffsiteAdsPct: String(settings.etsyOffsiteAdsPct),
    etsyIncludeTaxInProcessing: settings.etsyIncludeTaxInProcessing,
    fbMode: settings.fbMode,
    fbSellingFeePct: String(settings.fbSellingFeePct),
    fbMinFee: String(settings.fbMinFee),
  };
}

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function parseSaleInput(form: InputForm): SaleInput {
  return {
    listPrice: parseNum(form.listPrice),
    itemCost: parseNum(form.itemCost),
    buyerShipping: parseNum(form.buyerShipping),
    sellerShippingCost: parseNum(form.sellerShippingCost),
    packagingCost: parseNum(form.packagingCost),
    buyerSalesTaxPct: parseNum(form.buyerSalesTaxPct),
    targetProfit: parseNum(form.targetProfit),
  };
}

function parseFeeSettings(form: SettingsForm): FeeSettings {
  return {
    ebayCategoryRatePct: parseNum(form.ebayCategoryRatePct),
    ebayPromotedPct: parseNum(form.ebayPromotedPct),
    ebayFixedFeeLow: parseNum(form.ebayFixedFeeLow),
    ebayFixedFeeHigh: parseNum(form.ebayFixedFeeHigh),
    ebayIncludeTaxInFeeBase: form.ebayIncludeTaxInFeeBase,
    poshShippingDiscount: parseNum(form.poshShippingDiscount),
    depopMode: form.depopMode,
    depopSellingFeePct: parseNum(form.depopSellingFeePct),
    depopProcessingPct: parseNum(form.depopProcessingPct),
    depopProcessingFixed: parseNum(form.depopProcessingFixed),
    depopBoosted: form.depopBoosted,
    depopBoostPct: parseNum(form.depopBoostPct),
    depopIncludeTaxInFeeBase: form.depopIncludeTaxInFeeBase,
    mercariSellingFeePct: parseNum(form.mercariSellingFeePct),
    mercariProcessingPct: parseNum(form.mercariProcessingPct),
    mercariProcessingFixed: parseNum(form.mercariProcessingFixed),
    mercariIncludeTaxInProcessing: form.mercariIncludeTaxInProcessing,
    grailedCommissionPct: parseNum(form.grailedCommissionPct),
    grailedProcessingPct: parseNum(form.grailedProcessingPct),
    grailedProcessingFixed: parseNum(form.grailedProcessingFixed),
    grailedIncludeTaxInProcessing: form.grailedIncludeTaxInProcessing,
    etsyListingFee: parseNum(form.etsyListingFee),
    etsyTransactionPct: parseNum(form.etsyTransactionPct),
    etsyProcessingPct: parseNum(form.etsyProcessingPct),
    etsyProcessingFixed: parseNum(form.etsyProcessingFixed),
    etsyOffsiteAdsPct: parseNum(form.etsyOffsiteAdsPct),
    etsyIncludeTaxInProcessing: form.etsyIncludeTaxInProcessing,
    fbMode: form.fbMode,
    fbSellingFeePct: parseNum(form.fbSellingFeePct),
    fbMinFee: parseNum(form.fbMinFee),
  };
}

function formatMoney(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPct1(lang: AppProps['lang'], pct: number): string {
  return formatNumber(lang, pct / 100, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

const CHART_COLORS = {
  keep: '#16a34a',
  cogs: '#64748b',
  fees: '#2563eb',
  shipping: '#d97706',
  ads: '#9333ea',
  loss: '#dc2626',
} as const;

function RevenueBreakdownChart({
  lang,
  platforms,
  platformNames,
  ui,
}: {
  lang: AppProps['lang'];
  platforms: readonly PlatformResult[];
  platformNames: Record<PlatformId, string>;
  ui: Record<string, string>;
}) {
  const rowHeight = 36;
  const labelWidth = 152;
  const rightPadding = 76;
  const barMaxWidth = 432;
  const svgWidth = labelWidth + barMaxWidth + rightPadding;
  const topPad = 12;
  const bottomPad = 12;
  const svgHeight = topPad + platforms.length * rowHeight + bottomPad;

  const maxCostOrRev = Math.max(
    1,
    ...platforms.map((p) =>
      Math.max(
        p.grossRevenue,
        p.itemCost + p.platformFees + p.totalShippingAndPackaging + p.adBoostFee,
      ),
    ),
  );

  return (
    <div className="stack">
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          style={{ display: 'block', width: '100%', minWidth: '500px', height: 'auto' }}
        >
          {platforms.map((row, index) => {
            const y = topPad + index * rowHeight;
            const barY = y + 7;
            const barH = 20;
            const keepVal = Math.max(0, row.netProfit);
            const segments = [
              { key: 'keep', value: keepVal, color: CHART_COLORS.keep },
              { key: 'cogs', value: row.itemCost, color: CHART_COLORS.cogs },
              { key: 'fees', value: row.platformFees, color: CHART_COLORS.fees },
              {
                key: 'shipping',
                value: row.totalShippingAndPackaging,
                color: CHART_COLORS.shipping,
              },
              { key: 'ads', value: row.adBoostFee, color: CHART_COLORS.ads },
            ];
            let cursorX = labelWidth;

            return (
              <g key={row.id}>
                <text
                  x={labelWidth - 10}
                  y={barY + 14}
                  textAnchor="end"
                  fill="currentColor"
                  fontSize="12"
                  fontWeight={row.isWinner ? 700 : 500}
                >
                  {platformNames[row.id]}
                </text>
                <rect
                  x={labelWidth}
                  y={barY}
                  width={barMaxWidth}
                  height={barH}
                  rx={4}
                  fill="rgba(128, 128, 128, 0.16)"
                />
                {segments.map((seg) => {
                  if (seg.value <= 0) return null;
                  const segW = Math.max(1, (seg.value / maxCostOrRev) * barMaxWidth);
                  const rectX = cursorX;
                  cursorX += segW;
                  return (
                    <rect
                      key={seg.key}
                      x={rectX}
                      y={barY}
                      width={Math.min(segW, labelWidth + barMaxWidth - rectX)}
                      height={barH}
                      fill={seg.color}
                    />
                  );
                })}
                <text
                  x={labelWidth + barMaxWidth + 8}
                  y={barY + 14}
                  textAnchor="start"
                  fill={row.netProfit < 0 ? CHART_COLORS.loss : 'currentColor'}
                  fontSize="12"
                  fontWeight={700}
                >
                  {formatMoney(lang, row.netProfit)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="actions" style={{ gap: '0.85rem' }}>
        {[
          { label: ui.legendKeep, color: CHART_COLORS.keep },
          { label: ui.legendCogs, color: CHART_COLORS.cogs },
          { label: ui.legendFees, color: CHART_COLORS.fees },
          { label: ui.legendShipping, color: CHART_COLORS.shipping },
          { label: ui.legendAds, color: CHART_COLORS.ads },
        ].map((item) => (
          <span
            key={item.label}
            className="row"
            style={{ justifyContent: 'flex-start', gap: '0.35rem', fontSize: '0.85rem' }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                background: item.color,
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [inputForm, setInputForm] = useState<InputForm>(() => toInputForm(DEFAULT_INPUT));
  const [settingsForm, setSettingsForm] = useState<SettingsForm>(() =>
    toSettingsForm(DEFAULT_SETTINGS),
  );
  const [showSettings, setShowSettings] = useState(false);
  const [includeZeroFee, setIncludeZeroFee] = useState(true);
  const [activePreset, setActivePreset] = useState<PresetDefinition['id'] | null>('hoodie');

  const updateInput = (key: NumericInputKey, value: string) => {
    setActivePreset(null);
    setInputForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateSetting = (key: NumericSettingKey, value: string) => {
    setSettingsForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset: PresetDefinition) => {
    setActivePreset(preset.id);
    setInputForm(toInputForm(preset.input));
    if (preset.ebayCategoryRatePct !== undefined) {
      setSettingsForm((prev) => ({
        ...prev,
        ebayCategoryRatePct: String(preset.ebayCategoryRatePct),
      }));
    }
  };

  const resetAll = () => {
    setActivePreset('hoodie');
    setInputForm(toInputForm(DEFAULT_INPUT));
    setSettingsForm(toSettingsForm(DEFAULT_SETTINGS));
    setIncludeZeroFee(true);
  };

  const parsedInput = parseSaleInput(inputForm);
  const parsedSettings = parseFeeSettings(settingsForm);
  const calc = calculateComparison(parsedInput, parsedSettings, {
    includeZeroFeeInRanking: includeZeroFee,
  });

  const platformNames: Record<PlatformId, string> = {
    ebay: ui.platform_ebay,
    poshmark: ui.platform_poshmark,
    depop: ui.platform_depop,
    mercari: ui.platform_mercari,
    grailed: ui.platform_grailed,
    etsy: ui.platform_etsy,
    vinted: ui.platform_vinted,
    facebook: ui.platform_facebook,
  };

  const activeAddons: string[] = [];
  if (Number.isFinite(parsedSettings.ebayPromotedPct) && parsedSettings.ebayPromotedPct > 0) {
    activeAddons.push(`${ui.addonEbayPromoted} ${formatPct1(lang, parsedSettings.ebayPromotedPct)}`);
  }
  if (
    Number.isFinite(parsedSettings.poshShippingDiscount) &&
    parsedSettings.poshShippingDiscount > 0
  ) {
    activeAddons.push(
      `${ui.addonPoshDiscount} ${formatMoney(lang, parsedSettings.poshShippingDiscount)}`,
    );
  }
  if (parsedSettings.depopMode === 'legacy') {
    activeAddons.push(ui.addonDepopLegacy);
  }
  if (parsedSettings.depopBoosted && Number.isFinite(parsedSettings.depopBoostPct)) {
    activeAddons.push(`${ui.addonDepopBoost} ${formatPct1(lang, parsedSettings.depopBoostPct)}`);
  }
  if (Number.isFinite(parsedSettings.etsyOffsiteAdsPct) && parsedSettings.etsyOffsiteAdsPct > 0) {
    activeAddons.push(`${ui.addonEtsyAds} ${formatPct1(lang, parsedSettings.etsyOffsiteAdsPct)}`);
  }
  if (parsedSettings.fbMode === 'local') {
    activeAddons.push(ui.addonFbLocal);
  }

  const csv = calc.ok
    ? buildComparisonCsv(calc.data.platforms, platformNames, {
        platform: ui.csvHeaderPlatform,
        revenue: ui.csvHeaderRevenue,
        platformFees: ui.csvHeaderFees,
        adBoost: ui.csvHeaderAdBoost,
        shippingPack: ui.csvHeaderShipPack,
        itemCost: ui.csvHeaderItemCost,
        netProfit: ui.csvHeaderNetProfit,
        marginPct: ui.csvHeaderMargin,
        roiPct: ui.csvHeaderRoi,
        effectiveFeePct: ui.csvHeaderEffFee,
        breakEven: ui.csvHeaderBreakEven,
        targetPrice: ui.csvHeaderTarget,
      })
    : '';

  const summaryText = calc.ok
    ? buildComparisonSummary(calc.data, platformNames, {
        header: ui.summaryHeader,
        winner: ui.winnerBadge,
        netProfit: ui.netProfitLabel,
        fees: ui.colFees,
        targetLabel: ui.targetProfit,
        targetPrefix: ui.summaryTargetPrefix,
      })
    : '';

  const winnerRow = calc.ok
    ? calc.data.platforms.find((p) => p.id === calc.data.winnerId) ?? calc.data.platforms[0]
    : null;
  const runnerUpRow =
    calc.ok && calc.data.runnerUpId
      ? calc.data.platforms.find((p) => p.id === calc.data.runnerUpId) ?? null
      : null;

  const lowestTargetPrice = calc.ok
    ? calc.data.platforms.reduce<number | null>((min, row) => {
        if (row.targetListPrice === null) return min;
        if (!includeZeroFee && row.isZeroFeePlatform) return min;
        return min === null || row.targetListPrice < min ? row.targetListPrice : min;
      }, null)
    : null;

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.presetsLabel}</strong>
          <button type="button" className="btn" onClick={resetAll}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
        <div className="actions">
          {PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={isActive ? 'btn primary' : 'btn'}
                aria-pressed={isActive}
                onClick={() => applyPreset(preset)}
              >
                {ui[`preset_${preset.id}`]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <h2>{ui.inputsTitle}</h2>

            <div className="pair">
              <label>
                {ui.listPrice}
                <input
                  type="number"
                  min={LIMITS.minListPrice}
                  max={LIMITS.maxListPrice}
                  step="any"
                  value={inputForm.listPrice}
                  onChange={(e) => updateInput('listPrice', e.target.value)}
                />
              </label>
              <label>
                {ui.itemCost}
                <input
                  type="number"
                  min={LIMITS.minItemCost}
                  max={LIMITS.maxItemCost}
                  step="any"
                  value={inputForm.itemCost}
                  onChange={(e) => updateInput('itemCost', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.buyerShipping}
                <input
                  type="number"
                  min={LIMITS.minShipping}
                  max={LIMITS.maxShipping}
                  step="any"
                  value={inputForm.buyerShipping}
                  onChange={(e) => updateInput('buyerShipping', e.target.value)}
                />
              </label>
              <label>
                {ui.sellerShippingCost}
                <input
                  type="number"
                  min={LIMITS.minShipping}
                  max={LIMITS.maxShipping}
                  step="any"
                  value={inputForm.sellerShippingCost}
                  onChange={(e) => updateInput('sellerShippingCost', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.packagingCost}
                <input
                  type="number"
                  min={LIMITS.minPackaging}
                  max={LIMITS.maxPackaging}
                  step="any"
                  value={inputForm.packagingCost}
                  onChange={(e) => updateInput('packagingCost', e.target.value)}
                />
              </label>
              <label>
                {ui.buyerSalesTaxPct}
                <input
                  type="number"
                  min={LIMITS.minSalesTaxPct}
                  max={LIMITS.maxSalesTaxPct}
                  step="any"
                  value={inputForm.buyerSalesTaxPct}
                  onChange={(e) => updateInput('buyerSalesTaxPct', e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.targetProfit}
              <input
                type="number"
                min={LIMITS.minTargetProfit}
                max={LIMITS.maxTargetProfit}
                step="any"
                value={inputForm.targetProfit}
                onChange={(e) => updateInput('targetProfit', e.target.value)}
              />
            </label>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={includeZeroFee}
                onChange={(e) => setIncludeZeroFee(e.target.checked)}
              />
              <span>{ui.includeZeroFeeRanking}</span>
            </label>

            <div className="actions">
              <button
                type="button"
                className="btn"
                aria-expanded={showSettings}
                onClick={() => setShowSettings((prev) => !prev)}
              >
                <IconAdjustments size={17} aria-hidden />
                {showSettings ? ui.feeSettingsToggleHide : ui.feeSettingsToggleShow}
              </button>
            </div>
          </section>

          {showSettings && (
            <section className="panel stack">
              <h3>{ui.feeSettingsTitle}</h3>
              <p className="meta">{ui.feeSettingsHint}</p>

              <div className="stack" style={{ paddingTop: '0.25rem' }}>
                <strong>{ui.ebaySettingsHeading}</strong>
                <div className="actions">
                  {EBAY_CATEGORY_OPTIONS.map((rate) => {
                    const key = `ebayPreset_${String(rate).replace('.', '_')}`;
                    const active = parseNum(settingsForm.ebayCategoryRatePct) === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        aria-pressed={active}
                        onClick={() => updateSetting('ebayCategoryRatePct', String(rate))}
                      >
                        {ui[key]}
                      </button>
                    );
                  })}
                </div>
                <div className="pair">
                  <label>
                    {ui.ebayCategoryRatePct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.ebayCategoryRatePct}
                      onChange={(e) => updateSetting('ebayCategoryRatePct', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.ebayPromotedPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.ebayPromotedPct}
                      onChange={(e) => updateSetting('ebayPromotedPct', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    {ui.ebayFixedFeeLow}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.ebayFixedFeeLow}
                      onChange={(e) => updateSetting('ebayFixedFeeLow', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.ebayFixedFeeHigh}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.ebayFixedFeeHigh}
                      onChange={(e) => updateSetting('ebayFixedFeeHigh', e.target.value)}
                    />
                  </label>
                </div>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.ebayIncludeTaxInFeeBase}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        ebayIncludeTaxInFeeBase: e.target.checked,
                      }))
                    }
                  />
                  <span>{ui.ebayIncludeTax}</span>
                </label>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.poshmarkSettingsHeading}</strong>
                <span className="meta">{ui.poshmarkRuleNote}</span>
                <div className="actions">
                  {POSHMARK_DISCOUNT_OPTIONS.map((discount) => {
                    const key = `poshDiscount_${String(discount).replace('.', '_')}`;
                    const active = parseNum(settingsForm.poshShippingDiscount) === discount;
                    return (
                      <button
                        key={discount}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        aria-pressed={active}
                        onClick={() => updateSetting('poshShippingDiscount', String(discount))}
                      >
                        {ui[key]}
                      </button>
                    );
                  })}
                </div>
                <label>
                  {ui.poshShippingDiscount}
                  <input
                    type="number"
                    min={LIMITS.minShipping}
                    max={LIMITS.maxShipping}
                    step="any"
                    value={settingsForm.poshShippingDiscount}
                    onChange={(e) => updateSetting('poshShippingDiscount', e.target.value)}
                  />
                </label>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.depopSettingsHeading}</strong>
                <div className="actions">
                  <button
                    type="button"
                    className={settingsForm.depopMode === 'us' ? 'btn primary' : 'btn'}
                    aria-pressed={settingsForm.depopMode === 'us'}
                    onClick={() => setSettingsForm((prev) => ({ ...prev, depopMode: 'us' }))}
                  >
                    {ui.depopModeUs}
                  </button>
                  <button
                    type="button"
                    className={settingsForm.depopMode === 'legacy' ? 'btn primary' : 'btn'}
                    aria-pressed={settingsForm.depopMode === 'legacy'}
                    onClick={() => setSettingsForm((prev) => ({ ...prev, depopMode: 'legacy' }))}
                  >
                    {ui.depopModeLegacy}
                  </button>
                </div>
                <div className="pair">
                  {settingsForm.depopMode === 'legacy' && (
                    <label>
                      {ui.depopSellingFeePct}
                      <input
                        type="number"
                        min={LIMITS.minFeePct}
                        max={LIMITS.maxFeePct}
                        step="any"
                        value={settingsForm.depopSellingFeePct}
                        onChange={(e) => updateSetting('depopSellingFeePct', e.target.value)}
                      />
                    </label>
                  )}
                  <label>
                    {ui.depopProcessingPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.depopProcessingPct}
                      onChange={(e) => updateSetting('depopProcessingPct', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.depopProcessingFixed}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.depopProcessingFixed}
                      onChange={(e) => updateSetting('depopProcessingFixed', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={settingsForm.depopBoosted}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, depopBoosted: e.target.checked }))
                      }
                    />
                    <span>{ui.depopBoosted}</span>
                  </label>
                  {settingsForm.depopBoosted && (
                    <label>
                      {ui.depopBoostPct}
                      <input
                        type="number"
                        min={LIMITS.minFeePct}
                        max={LIMITS.maxFeePct}
                        step="any"
                        value={settingsForm.depopBoostPct}
                        onChange={(e) => updateSetting('depopBoostPct', e.target.value)}
                      />
                    </label>
                  )}
                </div>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.depopIncludeTaxInFeeBase}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        depopIncludeTaxInFeeBase: e.target.checked,
                      }))
                    }
                  />
                  <span>{ui.depopIncludeTax}</span>
                </label>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.mercariSettingsHeading}</strong>
                <div className="pair">
                  <label>
                    {ui.mercariSellingFeePct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.mercariSellingFeePct}
                      onChange={(e) => updateSetting('mercariSellingFeePct', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.mercariProcessingPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.mercariProcessingPct}
                      onChange={(e) => updateSetting('mercariProcessingPct', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    {ui.mercariProcessingFixed}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.mercariProcessingFixed}
                      onChange={(e) => updateSetting('mercariProcessingFixed', e.target.value)}
                    />
                  </label>
                  <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={settingsForm.mercariIncludeTaxInProcessing}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          mercariIncludeTaxInProcessing: e.target.checked,
                        }))
                      }
                    />
                    <span>{ui.mercariIncludeTax}</span>
                  </label>
                </div>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.grailedSettingsHeading}</strong>
                <div className="pair">
                  <label>
                    {ui.grailedCommissionPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.grailedCommissionPct}
                      onChange={(e) => updateSetting('grailedCommissionPct', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.grailedProcessingPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.grailedProcessingPct}
                      onChange={(e) => updateSetting('grailedProcessingPct', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    {ui.grailedProcessingFixed}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.grailedProcessingFixed}
                      onChange={(e) => updateSetting('grailedProcessingFixed', e.target.value)}
                    />
                  </label>
                  <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={settingsForm.grailedIncludeTaxInProcessing}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          grailedIncludeTaxInProcessing: e.target.checked,
                        }))
                      }
                    />
                    <span>{ui.grailedIncludeTax}</span>
                  </label>
                </div>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.etsySettingsHeading}</strong>
                <div className="actions">
                  {ETSY_OFFSITE_ADS_OPTIONS.map((rate) => {
                    const active = parseNum(settingsForm.etsyOffsiteAdsPct) === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        aria-pressed={active}
                        onClick={() => updateSetting('etsyOffsiteAdsPct', String(rate))}
                      >
                        {ui[`etsyOffsite_${rate}`]}
                      </button>
                    );
                  })}
                </div>
                <div className="pair">
                  <label>
                    {ui.etsyListingFee}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.etsyListingFee}
                      onChange={(e) => updateSetting('etsyListingFee', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.etsyTransactionPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.etsyTransactionPct}
                      onChange={(e) => updateSetting('etsyTransactionPct', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label>
                    {ui.etsyProcessingPct}
                    <input
                      type="number"
                      min={LIMITS.minFeePct}
                      max={LIMITS.maxFeePct}
                      step="any"
                      value={settingsForm.etsyProcessingPct}
                      onChange={(e) => updateSetting('etsyProcessingPct', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.etsyProcessingFixed}
                    <input
                      type="number"
                      min={LIMITS.minFixedFee}
                      max={LIMITS.maxFixedFee}
                      step="any"
                      value={settingsForm.etsyProcessingFixed}
                      onChange={(e) => updateSetting('etsyProcessingFixed', e.target.value)}
                    />
                  </label>
                </div>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={settingsForm.etsyIncludeTaxInProcessing}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        etsyIncludeTaxInProcessing: e.target.checked,
                      }))
                    }
                  />
                  <span>{ui.etsyIncludeTax}</span>
                </label>
              </div>

              <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                <strong>{ui.fbSettingsHeading}</strong>
                <div className="actions">
                  <button
                    type="button"
                    className={settingsForm.fbMode === 'shipped' ? 'btn primary' : 'btn'}
                    aria-pressed={settingsForm.fbMode === 'shipped'}
                    onClick={() => setSettingsForm((prev) => ({ ...prev, fbMode: 'shipped' }))}
                  >
                    {ui.fbModeShipped}
                  </button>
                  <button
                    type="button"
                    className={settingsForm.fbMode === 'local' ? 'btn primary' : 'btn'}
                    aria-pressed={settingsForm.fbMode === 'local'}
                    onClick={() => setSettingsForm((prev) => ({ ...prev, fbMode: 'local' }))}
                  >
                    {ui.fbModeLocal}
                  </button>
                </div>
                {settingsForm.fbMode === 'shipped' && (
                  <div className="pair">
                    <label>
                      {ui.fbSellingFeePct}
                      <input
                        type="number"
                        min={LIMITS.minFeePct}
                        max={LIMITS.maxFeePct}
                        step="any"
                        value={settingsForm.fbSellingFeePct}
                        onChange={(e) => updateSetting('fbSellingFeePct', e.target.value)}
                      />
                    </label>
                    <label>
                      {ui.fbMinFee}
                      <input
                        type="number"
                        min={LIMITS.minFixedFee}
                        max={LIMITS.maxFixedFee}
                        step="any"
                        value={settingsForm.fbMinFee}
                        onChange={(e) => updateSetting('fbMinFee', e.target.value)}
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.summaryTitle}</h2>
          {calc.ok && winnerRow ? (
            <div className="stack" aria-live="polite">
              <div className="stack">
                <span className="row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                  <IconSparkles size={18} aria-hidden />
                  <strong>
                    {ui.winnerBadge}: {platformNames[winnerRow.id]}
                  </strong>
                </span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{ color: winnerRow.netProfit < 0 ? CHART_COLORS.loss : CHART_COLORS.keep }}
                >
                  {formatMoney(lang, winnerRow.netProfit)}
                </span>
                <span className="meta">
                  {ui.netProfitLabel} · {ui[`tier_${winnerRow.tierKey}`]}
                </span>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.profitMarginLabel}</span>
                  <strong dir="ltr">{formatPct1(lang, winnerRow.profitMarginPct)}</strong>
                </div>
                <div className="row">
                  <span>{ui.roiLabel}</span>
                  <strong dir="ltr">
                    {winnerRow.roiOnCogsPct === null
                      ? ui.roiNoCost
                      : formatPct1(lang, winnerRow.roiOnCogsPct)}
                  </strong>
                </div>
                {runnerUpRow && (
                  <div className="row">
                    <span>{ui.runnerUpLabel}</span>
                    <span>
                      {platformNames[runnerUpRow.id]} (
                      <strong dir="ltr">{formatMoney(lang, runnerUpRow.netProfit)}</strong>)
                    </span>
                  </div>
                )}
                <div className="row">
                  <span>{ui.profitSpreadLabel}</span>
                  <strong dir="ltr">{formatMoney(lang, calc.data.profitSpread)}</strong>
                </div>
                <div className="row">
                  <span>{ui.buyerTaxLabel}</span>
                  <strong dir="ltr">{formatMoney(lang, winnerRow.buyerTax)}</strong>
                </div>
                <div className="row">
                  <span>{ui.orderTotalLabel}</span>
                  <strong dir="ltr">{formatMoney(lang, winnerRow.totalOrderBase)}</strong>
                </div>
                <div className="row">
                  <span>{ui.targetPriceOnWinner}</span>
                  <strong dir="ltr">
                    {winnerRow.targetListPrice === null
                      ? ui.solverUnreachable
                      : formatMoney(lang, winnerRow.targetListPrice)}
                  </strong>
                </div>
              </div>

              <div className="stack">
                <span className="meta">
                  <strong>{ui.activeAddonsLabel}:</strong>{' '}
                  {activeAddons.length > 0 ? activeAddons.join(' · ') : ui.noActiveAddons}
                </span>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="reseller-profit-comparison.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          ) : (
            <div role="alert" className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{calc.ok ? '' : (ui['err_' + calc.error] ?? ui.err_invalidNumber)}</span>
            </div>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          <section className="panel stack">
            <div className="stack">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={19} aria-hidden />
                {ui.comparisonTitle}
              </h3>
              <p className="meta">{ui.comparisonSubtitle}</p>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colRank}</th>
                    <th>{ui.colPlatform}</th>
                    <th>{ui.colRevenue}</th>
                    <th>{ui.colFees}</th>
                    <th>{ui.colAdBoost}</th>
                    <th>{ui.colShippingPack}</th>
                    <th>{ui.colNetProfit}</th>
                    <th>{ui.colMargin}</th>
                    <th>{ui.colRoi}</th>
                    <th>{ui.colBreakEven}</th>
                    <th>{ui.colTargetPrice}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.platforms.map((row) => (
                    <tr
                      key={row.id}
                      aria-current={row.isWinner ? 'true' : undefined}
                      style={
                        row.isWinner
                          ? { fontWeight: 600, background: 'rgba(22, 163, 74, 0.11)' }
                          : undefined
                      }
                    >
                      <td dir="ltr">#{row.rank}</td>
                      <td>
                        <div className="stack" style={{ gap: '0.15rem' }}>
                          <span className="row" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                            {row.isWinner && <IconCheck size={15} aria-hidden />}
                            <span>{platformNames[row.id]}</span>
                          </span>
                          <span className="meta" style={{ fontSize: '0.78rem' }}>
                            {ui[`tier_${row.tierKey}`]}
                          </span>
                        </div>
                      </td>
                      <td dir="ltr">{formatMoney(lang, row.grossRevenue)}</td>
                      <td dir="ltr">
                        {formatMoney(lang, row.platformFees)}{' '}
                        <span className="meta" style={{ fontSize: '0.78rem' }}>
                          ({formatPct1(lang, row.effectiveFeePct)})
                        </span>
                      </td>
                      <td dir="ltr">{formatMoney(lang, row.adBoostFee)}</td>
                      <td dir="ltr">{formatMoney(lang, row.totalShippingAndPackaging)}</td>
                      <td
                        dir="ltr"
                        style={{
                          fontWeight: 700,
                          color: row.netProfit < 0 ? CHART_COLORS.loss : undefined,
                        }}
                      >
                        {formatMoney(lang, row.netProfit)}
                        {row.netProfit < 0 ? ` (${ui.lossLabel})` : ''}
                      </td>
                      <td dir="ltr">{formatPct1(lang, row.profitMarginPct)}</td>
                      <td dir="ltr">
                        {row.roiOnCogsPct === null
                          ? ui.roiNoCost
                          : formatPct1(lang, row.roiOnCogsPct)}
                      </td>
                      <td dir="ltr">
                        {row.breakEvenPrice === null
                          ? ui.solverUnreachable
                          : formatMoney(lang, row.breakEvenPrice)}
                      </td>
                      <td dir="ltr">
                        {row.targetListPrice === null
                          ? ui.solverUnreachable
                          : formatMoney(lang, row.targetListPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <div className="stack">
              <h3>{ui.chartTitle}</h3>
              <p className="meta">{ui.chartSubtitle}</p>
            </div>
            <RevenueBreakdownChart
              lang={lang}
              platforms={calc.data.platforms}
              platformNames={platformNames}
              ui={ui}
            />
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <h3>{ui.solverTitle}</h3>
                <p className="meta">{ui.solverSubtitle}</p>
              </div>
              <label style={{ minWidth: '180px' }}>
                {ui.solverInputLabel}
                <input
                  type="number"
                  min={LIMITS.minTargetProfit}
                  max={LIMITS.maxTargetProfit}
                  step="any"
                  value={inputForm.targetProfit}
                  onChange={(e) => updateInput('targetProfit', e.target.value)}
                />
              </label>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPlatform}</th>
                    <th>{ui.colTargetPrice}</th>
                    <th>{ui.solverVsCurrent}</th>
                    <th>{ui.colBreakEven}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...calc.data.platforms]
                    .sort((a, b) => (a.targetListPrice ?? Infinity) - (b.targetListPrice ?? Infinity))
                    .map((row) => {
                      const isLowest =
                        row.targetListPrice !== null &&
                        lowestTargetPrice !== null &&
                        row.targetListPrice === lowestTargetPrice &&
                        (includeZeroFee || !row.isZeroFeePlatform);
                      const delta =
                        row.targetListPrice !== null
                          ? row.targetListPrice - calc.data.input.listPrice
                          : null;
                      return (
                        <tr
                          key={row.id}
                          style={
                            isLowest
                              ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.09)' }
                              : undefined
                          }
                        >
                          <td>
                            {platformNames[row.id]}
                            {isLowest ? ` · ${ui.solverLowestBadge}` : ''}
                            {row.usesPrepaidBuyerLabel ? ` · ${ui.buyerLabelBadge}` : ''}
                          </td>
                          <td dir="ltr" style={{ fontWeight: 700 }}>
                            {row.targetListPrice === null
                              ? ui.solverUnreachable
                              : formatMoney(lang, row.targetListPrice)}
                          </td>
                          <td dir="ltr">
                            {delta === null
                              ? ui.solverUnreachable
                              : `${delta >= 0 ? '+' : ''}${formatMoney(lang, delta)}`}
                          </td>
                          <td dir="ltr">
                            {row.breakEvenPrice === null
                              ? ui.solverUnreachable
                              : formatMoney(lang, row.breakEvenPrice)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>

          <p className="meta row" style={{ justifyContent: 'flex-start', alignItems: 'flex-start', gap: '0.45rem' }}>
            <IconInfoCircle size={16} aria-hidden style={{ marginTop: '0.15rem', flexShrink: 0 }} />
            <span>
              {ui.formulaNote} {ui.disclaimer}
            </span>
          </p>
        </>
      )}
    </div>
  );
}
