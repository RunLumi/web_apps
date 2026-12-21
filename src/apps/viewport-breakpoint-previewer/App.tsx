import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconCode,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconEye,
  IconInfoCircle,
  IconLayoutColumns,
  IconLayoutGrid,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconRotateClockwise2,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  clamp,
  computeAspectRatio,
  computeFitScale,
  computePhysicalResolution,
  computeRulerPercent,
  CUSTOM_BP_MAX,
  CUSTOM_BP_MIN,
  DEFAULT_CUSTOM_BREAKPOINTS,
  DEFAULT_DPR,
  DEFAULT_FRAMEWORK,
  DEFAULT_HEIGHT,
  DEFAULT_SNIPPET,
  DEFAULT_TEMPLATE,
  DEFAULT_WIDTH,
  DEVICE_PRESETS,
  DPR_OPTIONS,
  findMatchingPreset,
  FRAMEWORK_ORDER,
  generateSnippet,
  getFrameworkTiers,
  getOrientation,
  getTemplateLayout,
  hasCustomBreakpointErrors,
  hasDimensionErrors,
  HEIGHT_MAX,
  HEIGHT_MIN,
  matchActiveBreakpoint,
  rotateDimensions,
  RULER_MAX,
  rulerPositionToWidth,
  SNIPPET_ORDER,
  TEMPLATE_ORDER,
  validateCustomBreakpoints,
  validateDimensions,
  WIDTH_MAX,
  WIDTH_MIN,
  type BreakpointTier,
  type CustomBreakpointDraft,
  type DprValue,
  type FrameworkId,
  type SnippetFormat,
  type TemplateId,
  type TemplateLayout,
} from './breakpoints';

const FRAMEWORK_LABEL_KEYS: Record<FrameworkId, string> = {
  tailwind: 'fwTailwind',
  bootstrap: 'fwBootstrap',
  material: 'fwMaterial',
  custom: 'fwCustom',
};

const TEMPLATE_LABEL_KEYS: Record<TemplateId, string> = {
  dashboard: 'tplDashboard',
  editorial: 'tplEditorial',
  catalog: 'tplCatalog',
  pricing: 'tplPricing',
};

const SNIPPET_LABEL_KEYS: Record<SnippetFormat, string> = {
  media: 'snippetMedia',
  container: 'snippetContainer',
  tailwind: 'snippetTailwind',
};

const PRESET_LABEL_KEYS: Record<string, string> = {
  'compact-phone': 'presetCompactPhone',
  'iphone-se': 'presetIphoneSe',
  'modern-phone': 'presetModernPhone',
  'large-phone': 'presetLargePhone',
  'tablet-portrait': 'presetTabletPortrait',
  'tablet-landscape': 'presetTabletLandscape',
  laptop: 'presetLaptop',
  desktop: 'presetDesktop',
  ultrawide: 'presetUltrawide',
};

const CHART_BAR_HEIGHTS: readonly number[] = [38, 62, 49, 78, 66, 92, 74];
const CATALOG_CARD_COUNT = 8;

const LTR_NUM_STYLE: CSSProperties = {
  direction: 'ltr',
  fontVariantNumeric: 'tabular-nums',
};

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtMp(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function cloneCustomDefaults(): CustomBreakpointDraft[] {
  return DEFAULT_CUSTOM_BREAKPOINTS.map((d) => ({ ...d }));
}

function getSidebarLabel(ui: Record<string, string>, mode: TemplateLayout['sidebarMode']): string {
  if (mode === 'inline') return ui.sidebarInline;
  if (mode === 'collapsed') return ui.sidebarCollapsed;
  return ui.sidebarHidden;
}

function getDensityLabel(ui: Record<string, string>, density: TemplateLayout['density']): string {
  if (density === 'spacious') return ui.densitySpacious;
  if (density === 'comfortable') return ui.densityComfortable;
  return ui.densityCompact;
}

function getOrientationLabel(
  ui: Record<string, string>,
  orientation: 'portrait' | 'landscape' | 'square',
): string {
  if (orientation === 'portrait') return ui.orientationPortrait;
  if (orientation === 'landscape') return ui.orientationLandscape;
  return ui.orientationSquare;
}

function DashboardPreview({
  ui,
  layout,
  accentColor,
}: {
  ui: Record<string, string>;
  layout: TemplateLayout;
  accentColor: string;
}) {
  const kpiItems = [
    { label: ui.wfKpiUsers, value: '12.4k', delta: '+14%' },
    { label: ui.wfKpiConv, value: '4.8%', delta: '+0.6%' },
    { label: ui.wfKpiRevenue, value: '$84k', delta: '+19%' },
    { label: ui.wfKpiLatency, value: '42ms', delta: '-8%' },
  ];

  const events = [
    { name: ui.wfEventDeploy, state: ui.wfStateLive, bg: '#dcfce7', fg: '#166534' },
    { name: ui.wfEventAudit, state: ui.wfStateQueued, bg: '#fef3c7', fg: '#92400e' },
    { name: ui.wfEventSync, state: ui.wfStateDone, bg: '#e0f2fe', fg: '#075985' },
  ];

  const navItems = [
    ui.wfNavOverview,
    ui.wfNavProjects,
    ui.wfNavAnalytics,
    ui.wfNavBilling,
  ];

  const sidebarWidth =
    layout.sidebarMode === 'inline' ? 176 : layout.sidebarMode === 'collapsed' ? 52 : 0;

  return (
    <div style={{ display: 'flex', minHeight: 420, background: '#f8fafc', color: '#0f172a' }}>
      {layout.sidebarMode !== 'hidden' && (
        <aside
          style={{
            width: sidebarWidth,
            flexShrink: 0,
            background: '#0f172a',
            color: '#e2e8f0',
            padding: layout.sidebarMode === 'inline' ? '16px 12px' : '16px 8px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: layout.sidebarMode === 'inline' ? 'flex-start' : 'center',
              gap: 8,
              marginBottom: 10,
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                background: accentColor,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              <IconSparkles size={14} aria-hidden="true" />
            </span>
            {layout.sidebarMode === 'inline' && <span>{ui.wfBrand}</span>}
          </div>
          {navItems.map((label, idx) => (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: layout.sidebarMode === 'inline' ? 'flex-start' : 'center',
                gap: 8,
                padding: layout.sidebarMode === 'inline' ? '8px 10px' : '8px 0',
                borderRadius: 8,
                background: idx === 0 ? 'rgba(255,255,255,0.12)' : 'transparent',
                fontSize: 12,
                fontWeight: idx === 0 ? 600 : 400,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: idx === 0 ? accentColor : '#64748b',
                  flexShrink: 0,
                }}
              />
              {layout.sidebarMode === 'inline' && <span>{label}</span>}
            </div>
          ))}
        </aside>
      )}

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: `12px ${layout.paddingPx}px`,
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {layout.sidebarMode !== 'inline' && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '4px 8px',
                  borderRadius: 6,
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  whiteSpace: 'nowrap',
                }}
              >
                {ui.wfMenuBtn}
              </span>
            )}
            <span style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ui.wfDashTitle}
            </span>
          </div>
          {layout.navInline && (
            <div
              style={{
                padding: '5px 10px',
                borderRadius: 6,
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                fontSize: 11,
                color: '#64748b',
                minWidth: 140,
              }}
            >
              {ui.wfSearch}
            </div>
          )}
        </header>

        <div
          style={{
            padding: layout.paddingPx,
            display: 'flex',
            flexDirection: 'column',
            gap: layout.gapPx,
          }}
        >
          <div style={{ fontSize: 12, color: '#475569' }}>{ui.wfDashSubtitle}</div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${layout.kpiColumns}, minmax(0, 1fr))`,
              gap: layout.gapPx,
            }}
          >
            {kpiItems.map((item) => (
              <div
                key={item.label}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 11, color: '#64748b' }}>{item.label}</span>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
                  <strong style={{ fontSize: 18, ...LTR_NUM_STYLE }}>{item.value}</strong>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: item.delta.startsWith('-') ? '#0369a1' : '#15803d',
                      ...LTR_NUM_STYLE,
                    }}
                  >
                    {item.delta}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: layout.splitAnalytics
                ? 'minmax(0, 1.35fr) minmax(0, 1fr)'
                : 'minmax(0, 1fr)',
              gap: layout.gapPx,
            }}
          >
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 12 }}>{ui.wfChartTitle}</strong>
              <div
                aria-hidden="true"
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 8,
                  height: 116,
                  paddingTop: 8,
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                {CHART_BAR_HEIGHTS.map((pct, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${pct}%`,
                      background: i === 5 ? accentColor : '#cbd5e1',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                ))}
              </div>
            </div>

            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 12 }}>{ui.wfActivityTitle}</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto',
                  gap: '6px 10px',
                  fontSize: 11,
                  color: '#64748b',
                  borderBottom: '1px solid #e2e8f0',
                  paddingBottom: 6,
                }}
              >
                <span>{ui.wfColItem}</span>
                <span>{ui.wfColStatus}</span>
              </div>
              {events.map((ev) => (
                <div
                  key={ev.name}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto',
                    alignItems: 'center',
                    gap: '4px 10px',
                    fontSize: 12,
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ev.name}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: ev.bg,
                      color: ev.fg,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ev.state}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditorialPreview({
  ui,
  layout,
  accentColor,
}: {
  ui: Record<string, string>;
  layout: TemplateLayout;
  accentColor: string;
}) {
  const tocItems = [ui.wfEdToc1, ui.wfEdToc2, ui.wfEdToc3];
  const heroRatio = layout.heroAspect.replace(':', ' / ');

  return (
    <div style={{ minHeight: 420, background: '#ffffff', color: '#0f172a' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `14px ${layout.paddingPx}px`,
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <strong style={{ fontSize: 14, color: accentColor }}>{ui.wfEdCategory}</strong>
        {layout.navInline ? (
          <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#475569' }}>
            <span>{ui.wfNavOverview}</span>
            <span>{ui.wfNavProjects}</span>
            <span>{ui.wfNavAnalytics}</span>
          </div>
        ) : (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 8px',
              borderRadius: 6,
              background: '#f1f5f9',
            }}
          >
            {ui.wfMenuBtn}
          </span>
        )}
      </header>

      <div
        style={{
          padding: layout.paddingPx,
          display: 'grid',
          gridTemplateColumns:
            layout.sidebarMode === 'inline' ? 'minmax(0, 1fr) 200px' : 'minmax(0, 1fr)',
          gap: layout.gapPx,
          alignItems: 'start',
        }}
      >
        <article
          style={{
            maxWidth: layout.readingMeasurePx,
            width: '100%',
            marginInline: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h3 style={{ margin: 0, fontSize: layout.width >= 768 ? 24 : 19, lineHeight: 1.25 }}>
              {ui.wfEdTitle}
            </h3>
            <span style={{ fontSize: 12, color: '#64748b' }}>{ui.wfEdByline}</span>
          </div>

          <div
            aria-hidden="true"
            style={{
              width: '100%',
              aspectRatio: heroRatio,
              maxHeight: 210,
              borderRadius: 12,
              background: `linear-gradient(135deg, ${accentColor}28 0%, #e2e8f0 55%, ${accentColor}14 100%)`,
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#475569',
              fontSize: 12,
              fontWeight: 600,
              ...LTR_NUM_STYLE,
            }}
          >
            {layout.heroAspect}
          </div>

          {layout.sidebarMode !== 'inline' && (
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: 11, marginInlineEnd: 4 }}>{ui.wfEdTocTitle}:</strong>
              {tocItems.map((item) => (
                <span
                  key={item}
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                  }}
                >
                  {item}
                </span>
              ))}
            </div>
          )}

          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: '#1e293b', fontWeight: 500 }}>
            {ui.wfEdLead}
          </p>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: '#475569' }}>
            {ui.wfEdBody1}
          </p>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: '#475569' }}>
            {ui.wfEdBody2}
          </p>
        </article>

        {layout.sidebarMode === 'inline' && (
          <aside
            style={{
              padding: 14,
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 12 }}>{ui.wfEdTocTitle}</strong>
            {tocItems.map((item, idx) => (
              <div
                key={item}
                style={{
                  fontSize: 12,
                  color: idx === 0 ? accentColor : '#475569',
                  fontWeight: idx === 0 ? 600 : 400,
                  borderInlineStart: `2px solid ${idx === 0 ? accentColor : 'transparent'}`,
                  paddingInlineStart: 8,
                }}
              >
                {item}
              </div>
            ))}
          </aside>
        )}
      </div>
    </div>
  );
}

function CatalogPreview({
  ui,
  layout,
  accentColor,
}: {
  ui: Record<string, string>;
  layout: TemplateLayout;
  accentColor: string;
}) {
  const filters = [
    ui.wfCatFilterAll,
    ui.wfCatFilterUi,
    ui.wfCatFilterIcons,
    ui.wfCatFilterTemplates,
  ];
  const prices = ['$19', '$24', '$29', '$15', '$39', '$49', '$22', '$34'];
  const items = Array.from({ length: CATALOG_CARD_COUNT }, (_, idx) => idx);

  return (
    <div style={{ minHeight: 420, background: '#f8fafc', color: '#0f172a', padding: layout.paddingPx }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: layout.gapPx,
        }}
      >
        <strong style={{ fontSize: 16 }}>{ui.wfCatTitle}</strong>
        {layout.inlineFilters ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {filters.map((filter, idx) => (
              <span
                key={filter}
                style={{
                  fontSize: 11,
                  fontWeight: idx === 0 ? 600 : 500,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: idx === 0 ? accentColor : '#ffffff',
                  color: idx === 0 ? '#ffffff' : '#334155',
                  border: `1px solid ${idx === 0 ? accentColor : '#cbd5e1'}`,
                }}
              >
                {filter}
              </span>
            ))}
          </div>
        ) : (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '5px 10px',
              borderRadius: 8,
              background: '#ffffff',
              border: '1px solid #cbd5e1',
            }}
          >
            {ui.wfCatFiltersBtn}
          </span>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
          gap: layout.gapPx,
        }}
      >
        {items.map((idx) => (
          <div
            key={idx}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                aspectRatio: '4 / 3',
                background:
                  idx % 3 === 0
                    ? `linear-gradient(135deg, ${accentColor}30, #e2e8f0)`
                    : idx % 3 === 1
                      ? 'linear-gradient(135deg, #cbd5e1, #f1f5f9)'
                      : 'linear-gradient(135deg, #bae6fd, #e0f2fe)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 14,
                color: '#334155',
                ...LTR_NUM_STYLE,
              }}
            >
              0{idx + 1}
            </div>
            <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: 12 }}>
                  {ui.wfCatItemPrefix} #{idx + 1}
                </strong>
                <span style={{ fontSize: 12, fontWeight: 600, color: accentColor, ...LTR_NUM_STYLE }}>
                  {prices[idx % prices.length]}
                </span>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textAlign: 'center',
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: '#f1f5f9',
                  color: '#0f172a',
                }}
              >
                {ui.wfCatAction}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PricingPreview({
  ui,
  layout,
  accentColor,
}: {
  ui: Record<string, string>;
  layout: TemplateLayout;
  accentColor: string;
}) {
  const plans = [
    { name: ui.wfPlanStarter, price: '$19', featured: false },
    { name: ui.wfPlanPro, price: '$49', featured: true },
    { name: ui.wfPlanEnterprise, price: '$129', featured: false },
  ];
  const features = [ui.wfPlanFeat1, ui.wfPlanFeat2, ui.wfPlanFeat3];

  return (
    <div style={{ minHeight: 420, background: '#f8fafc', color: '#0f172a', padding: layout.paddingPx }}>
      <div style={{ textAlign: 'center', marginBottom: layout.gapPx + 4 }}>
        <strong style={{ display: 'block', fontSize: layout.width >= 768 ? 22 : 18, marginBottom: 4 }}>
          {ui.wfPriceHeading}
        </strong>
        <span style={{ fontSize: 12, color: '#475569' }}>{ui.wfPriceSub}</span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
          gap: layout.gapPx,
          maxWidth: layout.readingMeasurePx,
          marginInline: 'auto',
          alignItems: 'stretch',
        }}
      >
        {plans.map((plan) => (
          <div
            key={plan.name}
            style={{
              background: '#ffffff',
              border: plan.featured ? `2px solid ${accentColor}` : '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <strong style={{ fontSize: 14 }}>{plan.name}</strong>
              {plan.featured && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: accentColor,
                    color: '#ffffff',
                  }}
                >
                  {ui.wfPlanPopular}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
              <strong style={{ fontSize: 28, ...LTR_NUM_STYLE }}>{plan.price}</strong>
              <span style={{ fontSize: 12, color: '#64748b' }}>{ui.wfPlanPerMonth}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#334155', flex: 1 }}>
              {features.map((feat) => (
                <div key={feat} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: plan.featured ? accentColor : '#94a3b8',
                      flexShrink: 0,
                    }}
                  />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                textAlign: 'center',
                padding: '8px 10px',
                borderRadius: 8,
                background: plan.featured ? accentColor : '#0f172a',
                color: '#ffffff',
              }}
            >
              {ui.wfPlanCta}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const widthInputId = useId();
  const heightInputId = useId();
  const rulerSvgRef = useRef<SVGSVGElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRulerRef = useRef(false);

  const [framework, setFramework] = useState<FrameworkId>(DEFAULT_FRAMEWORK);
  const [customDrafts, setCustomDrafts] = useState<CustomBreakpointDraft[]>(cloneCustomDefaults);
  const [width, setWidth] = useState<number>(DEFAULT_WIDTH);
  const [height, setHeight] = useState<number>(DEFAULT_HEIGHT);
  const [widthText, setWidthText] = useState<string>(String(DEFAULT_WIDTH));
  const [heightText, setHeightText] = useState<string>(String(DEFAULT_HEIGHT));
  const [dpr, setDpr] = useState<DprValue>(DEFAULT_DPR);
  const [template, setTemplate] = useState<TemplateId>(DEFAULT_TEMPLATE);
  const [snippetFormat, setSnippetFormat] = useState<SnippetFormat>(DEFAULT_SNIPPET);
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [availableStageWidth, setAvailableStageWidth] = useState<number>(DEFAULT_WIDTH);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const nextWidth = Math.floor(el.clientWidth - 16);
      if (nextWidth > 0) setAvailableStageWidth(nextWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const parsedWidth = Number(widthText.trim());
  const parsedHeight = Number(heightText.trim());
  const dimErrors = useMemo(
    () =>
      validateDimensions(
        widthText.trim() ? parsedWidth : Number.NaN,
        heightText.trim() ? parsedHeight : Number.NaN,
      ),
    [widthText, heightText, parsedWidth, parsedHeight],
  );
  const hasDimErr = hasDimensionErrors(dimErrors);

  const customErrors = useMemo(() => validateCustomBreakpoints(customDrafts), [customDrafts]);
  const hasCustomErr = framework === 'custom' && hasCustomBreakpointErrors(customErrors);

  const tiers: BreakpointTier[] = useMemo(
    () => getFrameworkTiers(framework, customDrafts),
    [framework, customDrafts],
  );

  const summary = useMemo(() => matchActiveBreakpoint(width, tiers), [width, tiers]);
  const aspect = useMemo(() => computeAspectRatio(width, height), [width, height]);
  const orientation = useMemo(() => getOrientation(width, height), [width, height]);
  const physical = useMemo(() => computePhysicalResolution(width, height, dpr), [width, height, dpr]);
  const matchedPreset = useMemo(() => findMatchingPreset(width, height), [width, height]);
  const layout = useMemo(() => getTemplateLayout(template, width), [template, width]);
  const fitScale = useMemo(
    () => computeFitScale(width, availableStageWidth, zoomMode),
    [width, availableStageWidth, zoomMode],
  );
  const snippet = useMemo(
    () => generateSnippet(snippetFormat, framework, width, tiers, template),
    [snippetFormat, framework, width, tiers, template],
  );

  const applyWidth = useCallback((nextWidth: number) => {
    const clamped = Math.round(clamp(nextWidth, WIDTH_MIN, WIDTH_MAX));
    setWidth(clamped);
    setWidthText(String(clamped));
  }, []);

  const applyDimensions = useCallback((nextW: number, nextH: number, nextDpr?: DprValue) => {
    const cw = Math.round(clamp(nextW, WIDTH_MIN, WIDTH_MAX));
    const ch = Math.round(clamp(nextH, HEIGHT_MIN, HEIGHT_MAX));
    setWidth(cw);
    setHeight(ch);
    setWidthText(String(cw));
    setHeightText(String(ch));
    if (nextDpr) setDpr(nextDpr);
  }, []);

  const handleWidthInput = (raw: string) => {
    setWidthText(raw);
    const val = Number(raw.trim());
    if (raw.trim() && Number.isFinite(val) && val >= WIDTH_MIN && val <= WIDTH_MAX) {
      setWidth(Math.round(val));
    }
  };

  const handleHeightInput = (raw: string) => {
    setHeightText(raw);
    const val = Number(raw.trim());
    if (raw.trim() && Number.isFinite(val) && val >= HEIGHT_MIN && val <= HEIGHT_MAX) {
      setHeight(Math.round(val));
    }
  };

  const handleRotate = () => {
    const rotated = rotateDimensions(width, height);
    applyDimensions(rotated.width, rotated.height);
  };

  const handleReset = () => {
    setFramework(DEFAULT_FRAMEWORK);
    setCustomDrafts(cloneCustomDefaults());
    applyDimensions(DEFAULT_WIDTH, DEFAULT_HEIGHT, DEFAULT_DPR);
    setTemplate(DEFAULT_TEMPLATE);
    setSnippetFormat(DEFAULT_SNIPPET);
    setZoomMode('fit');
  };

  const handleCustomDraftChange = (
    id: string,
    field: 'label' | 'minWidth',
    value: string,
  ) => {
    setCustomDrafts((prev) =>
      prev.map((draft) => {
        if (draft.id !== id) return draft;
        if (field === 'label') return { ...draft, label: value };
        const parsed = value.trim() ? Number(value.trim()) : Number.NaN;
        return { ...draft, minWidth: parsed };
      }),
    );
  };

  const updateWidthFromRulerEvent = useCallback(
    (clientX: number) => {
      const svg = rulerSvgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0) return;
      const padLeft = (28 / 960) * rect.width;
      const usableWidth = (904 / 960) * rect.width;
      const ratio = (clientX - (rect.left + padLeft)) / usableWidth;
      const nextWidth = rulerPositionToWidth(ratio, RULER_MAX);
      applyWidth(nextWidth);
    },
    [applyWidth],
  );

  const handleRulerPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    draggingRulerRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateWidthFromRulerEvent(e.clientX);
  };

  const handleRulerPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRulerRef.current) return;
    updateWidthFromRulerEvent(e.clientX);
  };

  const handleRulerPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRulerRef.current) return;
    draggingRulerRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const rulerX = (px: number) => 28 + (computeRulerPercent(px, RULER_MAX) / 100) * 904;
  const needleX = rulerX(width);
  const needlePillX = clamp(needleX - 34, 4, 888);
  const rulerTicks: number[] = [0, 640, 768, 1024, 1280, 1536, 1920];
  const matchedCount = summary.tiers.filter((t) => t.isMatched).length;

  const estimatedFrameHeight = clamp(Math.min(height, 640), 420, 640);
  const scaledHeight = Math.round(estimatedFrameHeight * fitScale) + 38;

  const activePresetLabel = matchedPreset
    ? `${ui[PRESET_LABEL_KEYS[matchedPreset.preset.id]]}${matchedPreset.rotated ? ` · ${ui.wfRotatedTag}` : ''}`
    : `${fmtInt(lang, width)} × ${fmtInt(lang, height)} ${ui.wfPixelsSuffix}`;

  const downloadName = `breakpoints-${framework}-${width}px.css`;

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="stack" style={{ gap: 10 }}>
          <div className="row" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.frameworkHeading}
            </strong>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {FRAMEWORK_ORDER.map((fw) => (
                <button
                  key={fw}
                  type="button"
                  className={framework === fw ? 'btn primary' : 'btn'}
                  aria-pressed={framework === fw}
                  onClick={() => setFramework(fw)}
                >
                  {ui[FRAMEWORK_LABEL_KEYS[fw]]}
                </button>
              ))}
            </div>
          </div>

          {framework === 'custom' && (
            <div
              className="stack"
              style={{
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--border, #e2e8f0)',
                background: 'var(--surface-2, rgba(148,163,184,0.08))',
                gap: 10,
              }}
            >
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong>{ui.customEditorHeading}</strong>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCustomDrafts(cloneCustomDefaults())}
                >
                  <IconRefresh size={16} aria-hidden="true" />
                  {ui.resetCustomBtn}
                </button>
              </div>
              <p className="meta" style={{ margin: 0 }}>{ui.customEditorHint}</p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 10,
                }}
              >
                {customDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="stack"
                    style={{ gap: 6 }}
                  >
                    <input
                      type="text"
                      aria-label={`${ui.customLabelAria} ${draft.id}`}
                      value={draft.label}
                      maxLength={16}
                      onChange={(e) => handleCustomDraftChange(draft.id, 'label', e.target.value)}
                      style={LTR_NUM_STYLE}
                    />
                    <input
                      type="number"
                      aria-label={`${ui.customWidthAria} ${draft.label || draft.id}`}
                      min={CUSTOM_BP_MIN}
                      max={CUSTOM_BP_MAX}
                      step={1}
                      value={Number.isFinite(draft.minWidth) ? draft.minWidth : ''}
                      onChange={(e) => handleCustomDraftChange(draft.id, 'minWidth', e.target.value)}
                      style={LTR_NUM_STYLE}
                    />
                  </div>
                ))}
              </div>
              {hasCustomErr && (
                <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
                  {customErrors.invalidLabels.length > 0 && <div>{ui.errCustomLabel}</div>}
                  {customErrors.outOfRangeIds.length > 0 && <div>{ui.errCustomRange}</div>}
                  {customErrors.duplicateLabels.length > 0 && <div>{ui.errCustomDupLabel}</div>}
                  {customErrors.duplicateWidths.length > 0 && <div>{ui.errCustomDupWidth}</div>}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: 8 }}>
          <strong>{ui.devicePresetsHeading}</strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
              gap: 8,
            }}
          >
            {DEVICE_PRESETS.map((preset) => {
              const isSelected = matchedPreset?.preset.id === preset.id;
              const Icon = preset.kind === 'mobile' ? IconDeviceMobile : IconDeviceDesktop;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  onClick={() => applyDimensions(preset.width, preset.height, preset.dpr)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                    padding: '8px 10px',
                    textAlign: isRtl ? 'right' : 'left',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600 }}>
                    <Icon size={15} aria-hidden="true" />
                    {ui[PRESET_LABEL_KEYS[preset.id]]}
                  </span>
                  <span style={{ fontSize: 11, opacity: 0.82, ...LTR_NUM_STYLE }}>
                    {preset.width}×{preset.height}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <strong>{ui.dimensionsHeading}</strong>
          <Range
            label={ui.widthSliderLabel}
            value={width}
            min={WIDTH_MIN}
            max={WIDTH_MAX}
            step={1}
            unit={ui.wfPixelsSuffix}
            onChange={applyWidth}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10,
              alignItems: 'end',
            }}
          >
            <label htmlFor={widthInputId} className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.widthLabel}</span>
              <input
                id={widthInputId}
                type="number"
                min={WIDTH_MIN}
                max={WIDTH_MAX}
                step={1}
                value={widthText}
                aria-invalid={dimErrors.width}
                onChange={(e) => handleWidthInput(e.target.value)}
                style={LTR_NUM_STYLE}
              />
            </label>

            <label htmlFor={heightInputId} className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.heightLabel}</span>
              <input
                id={heightInputId}
                type="number"
                min={HEIGHT_MIN}
                max={HEIGHT_MAX}
                step={1}
                value={heightText}
                aria-invalid={dimErrors.height}
                onChange={(e) => handleHeightInput(e.target.value)}
                style={LTR_NUM_STYLE}
              />
            </label>

            <div className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.dprLabel}</span>
              <div className="actions" style={{ gap: 6 }}>
                {DPR_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={dpr === option ? 'btn primary' : 'btn'}
                    aria-pressed={dpr === option}
                    onClick={() => setDpr(option)}
                    style={LTR_NUM_STYLE}
                  >
                    {option}×
                  </button>
                ))}
              </div>
            </div>

            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={handleRotate}>
                <IconRotateClockwise2 size={16} aria-hidden="true" />
                {ui.rotateBtn}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>
          </div>

          {hasDimErr && (
            <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
              {dimErrors.width && <div>{ui.errWidthBounds}</div>}
              {dimErrors.height && <div>{ui.errHeightBounds}</div>}
            </div>
          )}
        </div>
      </section>

      <section className="panel stack" style={{ gap: 10 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <strong>{ui.rulerHeading}</strong>
            <span className="meta">{ui.rulerHint}</span>
          </div>
          <span
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              ...LTR_NUM_STYLE,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: summary.active.color,
              }}
            />
            {summary.active.label} · {fmtInt(lang, width)} {ui.wfPixelsSuffix}
          </span>
        </div>

        <svg
          ref={rulerSvgRef}
          viewBox="0 0 960 118"
          role="img"
          aria-label={ui.rulerSvgAria}
          onPointerDown={handleRulerPointerDown}
          onPointerMove={handleRulerPointerMove}
          onPointerUp={handleRulerPointerUp}
          onPointerCancel={handleRulerPointerUp}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            cursor: 'ew-resize',
            touchAction: 'none',
            userSelect: 'none',
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <rect x="28" y="34" width="904" height="42" rx="8" fill="#e2e8f0" opacity="0.55" />

          {summary.tiers.map((info) => {
            const bandStartPx = Math.min(info.minWidth, RULER_MAX);
            const bandEndPx =
              info.maxWidth !== null ? Math.min(info.maxWidth + 1, RULER_MAX) : RULER_MAX;
            if (bandEndPx <= bandStartPx) return null;
            const x1 = rulerX(bandStartPx);
            const x2 = rulerX(bandEndPx);
            const segWidth = Math.max(0, x2 - x1);
            return (
              <g key={info.tier.id}>
                <rect
                  x={x1}
                  y="34"
                  width={segWidth}
                  height="42"
                  fill={info.tier.color}
                  opacity={info.isActive ? 0.92 : 0.28}
                />
                {segWidth >= 42 && (
                  <text
                    x={x1 + segWidth / 2}
                    y="60"
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill={info.isActive ? '#ffffff' : '#0f172a'}
                  >
                    {info.tier.label}
                  </text>
                )}
              </g>
            );
          })}

          {summary.tiers.map((info) => {
            if (info.minWidth <= 0 || info.minWidth > RULER_MAX) return null;
            const tx = rulerX(info.minWidth);
            return (
              <g key={`tick-${info.tier.id}`}>
                <line x1={tx} y1="28" x2={tx} y2="84" stroke="#0f172a" strokeWidth="1.5" strokeDasharray="3 2" opacity="0.65" />
                <text x={tx} y="98" textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">
                  {info.minWidth}
                </text>
              </g>
            );
          })}

          {rulerTicks.map((tick) => {
            const hasTierTick = summary.tiers.some((t) => t.minWidth === tick && tick > 0);
            if (hasTierTick) return null;
            const tx = rulerX(tick);
            return (
              <g key={`base-tick-${tick}`}>
                <line x1={tx} y1="76" x2={tx} y2="83" stroke="#64748b" strokeWidth="1" />
                <text x={tx} y="112" textAnchor="middle" fontSize="10" fill="#64748b">
                  {tick}
                </text>
              </g>
            );
          })}

          <line x1={needleX} y1="22" x2={needleX} y2="86" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx={needleX} cy="86" r="4.5" fill={summary.active.color} stroke="#ffffff" strokeWidth="1.5" />
          <rect x={needlePillX} y="3" width="68" height="20" rx="10" fill="#0f172a" />
          <text
            x={needlePillX + 34}
            y="16.5"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#ffffff"
          >
            {width}px
          </text>
        </svg>

        {width > RULER_MAX && (
          <div className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconInfoCircle size={15} aria-hidden="true" />
            {ui.rulerClampedNote}
          </div>
        )}
      </section>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: 12,
        }}
      >
        <div className="stat">
          <span className="meta">{ui.statActiveTier}</span>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...LTR_NUM_STYLE }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: summary.active.color,
              }}
            />
            {summary.active.label}
          </strong>
          <span className="meta" style={LTR_NUM_STYLE}>
            {summary.active.minWidth}px
            {summary.activeMaxWidth !== null ? ` – ${summary.activeMaxWidth}px` : '+'}
          </span>
        </div>

        <div className="stat">
          <span className="meta">{ui.statNextTier}</span>
          <strong style={LTR_NUM_STYLE}>
            {summary.next ? `${summary.next.label} (${summary.next.minWidth}px)` : ui.statMaxTierReached}
          </strong>
          <span className="meta">
            {summary.next && summary.distanceToNextPx !== null
              ? `${fmtInt(lang, summary.distanceToNextPx)}${ui.wfPixelsSuffix} ${ui.statAway}`
              : `${matchedCount}/${summary.tiers.length} ${ui.statMatchedCount}`}
          </span>
        </div>

        <div className="stat">
          <span className="meta">{ui.statPrevTier}</span>
          <strong style={LTR_NUM_STYLE}>
            {summary.active.label} ({summary.active.minWidth}px)
          </strong>
          <span className="meta">
            {width - summary.active.minWidth === 0
              ? ui.statAtThreshold
              : `+${fmtInt(lang, width - summary.active.minWidth)}${ui.wfPixelsSuffix} ${ui.statAboveStart}`}
          </span>
        </div>

        <div className="stat">
          <span className="meta">{ui.statAspectRatio}</span>
          <strong style={LTR_NUM_STYLE}>{aspect.displayLabel}</strong>
          <span className="meta" style={LTR_NUM_STYLE}>
            {aspect.isApproximate
              ? `${ui.statExactRatioPrefix}: ${aspect.exactLabel}`
              : `${getOrientationLabel(ui, orientation)} · ${formatNumber(lang, aspect.decimal, { maximumFractionDigits: 2 })}:1`}
          </span>
        </div>

        <div className="stat">
          <span className="meta">{ui.statPhysicalPx}</span>
          <strong style={LTR_NUM_STYLE}>
            {physical.width}×{physical.height}
          </strong>
          <span className="meta" style={LTR_NUM_STYLE}>
            {fmtMp(lang, physical.megapixels)} {ui.wfMegapixelsSuffix} · @{dpr}×
          </span>
        </div>

        <div className="stat">
          <span className="meta">{ui.statOrientation}</span>
          <strong>{getOrientationLabel(ui, orientation)}</strong>
          <span className="meta" style={LTR_NUM_STYLE}>
            {matchedCount}/{summary.tiers.length} {ui.statMatchedCount}
          </span>
        </div>
      </section>

      <section className="panel stack" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="stack" style={{ gap: 2 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconEye size={18} aria-hidden="true" />
              {ui.previewHeading}
            </strong>
            <span className="meta">{ui.previewOfflineBadge}</span>
          </div>

          <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={zoomMode === 'fit' ? 'btn primary' : 'btn'}
              aria-pressed={zoomMode === 'fit'}
              onClick={() => setZoomMode('fit')}
            >
              <IconMinimize size={16} aria-hidden="true" />
              {ui.zoomFit}
            </button>
            <button
              type="button"
              className={zoomMode === 'actual' ? 'btn primary' : 'btn'}
              aria-pressed={zoomMode === 'actual'}
              onClick={() => setZoomMode('actual')}
            >
              <IconMaximize size={16} aria-hidden="true" />
              {ui.zoomActual}
            </button>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
            {TEMPLATE_ORDER.map((tpl) => (
              <button
                key={tpl}
                type="button"
                className={template === tpl ? 'btn primary' : 'btn'}
                aria-pressed={template === tpl}
                onClick={() => setTemplate(tpl)}
              >
                {tpl === 'dashboard' || tpl === 'catalog' ? (
                  <IconLayoutGrid size={16} aria-hidden="true" />
                ) : (
                  <IconLayoutColumns size={16} aria-hidden="true" />
                )}
                {ui[TEMPLATE_LABEL_KEYS[tpl]]}
              </button>
            ))}
          </div>

          <div className="actions" style={{ gap: 10, flexWrap: 'wrap', fontSize: 12 }}>
            <span className="meta">
              {ui.metaColumns}: <strong style={LTR_NUM_STYLE}>{layout.columns}</strong>
            </span>
            <span className="meta">
              {ui.metaSidebar}: <strong>{getSidebarLabel(ui, layout.sidebarMode)}</strong>
            </span>
            <span className="meta">
              {ui.metaPadding}: <strong style={LTR_NUM_STYLE}>{layout.paddingPx}px</strong>
            </span>
            <span className="meta">
              {ui.metaDensity}: <strong>{getDensityLabel(ui, layout.density)}</strong>
            </span>
            <span className="meta">
              {ui.wfScaleUnit}: <strong style={LTR_NUM_STYLE}>{formatPercent(lang, fitScale)}</strong>
            </span>
          </div>
        </div>

        <div
          ref={stageRef}
          style={{
            width: '100%',
            overflowX: zoomMode === 'actual' ? 'auto' : 'hidden',
            overflowY: 'hidden',
            padding: 8,
            borderRadius: 12,
            background: 'repeating-linear-gradient(45deg, rgba(148,163,184,0.08) 0 10px, transparent 10px 20px)',
            border: '1px solid var(--border, #cbd5e1)',
          }}
        >
          <div
            style={{
              width: zoomMode === 'fit' ? Math.round(width * fitScale) : width,
              height: scaledHeight,
              marginInline: 'auto',
              position: 'relative',
              direction: 'ltr',
            }}
          >
            <div
              style={{
                width,
                transform: `scale(${fitScale})`,
                transformOrigin: 'top left',
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid #94a3b8',
                background: '#ffffff',
                boxShadow: '0 10px 28px rgba(15, 23, 42, 0.12)',
              }}
            >
              <div
                style={{
                  height: 36,
                  paddingInline: 12,
                  background: '#0f172a',
                  color: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ef4444' }} aria-hidden="true" />
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }} aria-hidden="true" />
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#22c55e' }} aria-hidden="true" />
                  <span
                    style={{
                      marginInlineStart: 6,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {activePresetLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, ...LTR_NUM_STYLE }}>
                  <span style={{ opacity: 0.85 }}>
                    {width}×{height} @{dpr}×
                  </span>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: summary.active.color,
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: 11,
                    }}
                  >
                    {summary.active.label}
                  </span>
                </div>
              </div>

              <div
                style={{
                  height: estimatedFrameHeight,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                }}
              >
                {template === 'dashboard' && (
                  <DashboardPreview ui={ui} layout={layout} accentColor={summary.active.color} />
                )}
                {template === 'editorial' && (
                  <EditorialPreview ui={ui} layout={layout} accentColor={summary.active.color} />
                )}
                {template === 'catalog' && (
                  <CatalogPreview ui={ui} layout={layout} accentColor={summary.active.color} />
                )}
                {template === 'pricing' && (
                  <PricingPreview ui={ui} layout={layout} accentColor={summary.active.color} />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="split">
        <section className="panel stack" style={{ gap: 12 }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconInfoCircle size={18} aria-hidden="true" />
            {ui.inspectorHeading}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.activeRangeLabel}</span>
            <code className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, display: 'block', padding: '10px 12px' }}>
              @media {summary.activeRangeCss}
            </code>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.matchedTiersLabel}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {summary.tiers.map((info) => (
                <div
                  key={info.tier.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 10px',
                    borderRadius: 999,
                    border: info.isActive
                      ? `2px solid ${info.tier.color}`
                      : info.isMatched
                        ? `1px solid ${info.tier.color}`
                        : '1px dashed var(--border, #94a3b8)',
                    background: info.isMatched ? `${info.tier.color}18` : 'transparent',
                    opacity: info.isMatched ? 1 : 0.6,
                    fontSize: 12,
                    fontWeight: info.isActive ? 700 : 500,
                    ...LTR_NUM_STYLE,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: info.isMatched ? info.tier.color : '#94a3b8',
                    }}
                  />
                  <span>{info.tier.label}</span>
                  <span style={{ opacity: 0.78 }}>{info.minWidth}px</span>
                  {info.isActive && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: info.tier.color,
                        color: '#ffffff',
                      }}
                    >
                      {ui.activeBadge}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel stack" style={{ gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconCode size={18} aria-hidden="true" />
              {ui.snippetHeading}
            </strong>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {SNIPPET_ORDER.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={snippetFormat === fmt ? 'btn primary' : 'btn'}
                  aria-pressed={snippetFormat === fmt}
                  onClick={() => setSnippetFormat(fmt)}
                >
                  {ui[SNIPPET_LABEL_KEYS[fmt]]}
                </button>
              ))}
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              padding: 12,
              overflowX: 'auto',
              maxHeight: 280,
              fontSize: 12,
              lineHeight: 1.5,
              ...LTR_NUM_STYLE,
            }}
          >
            <code>{snippet}</code>
          </pre>

          <div className="actions" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Copy text={snippet} common={common} />
            <Download text={snippet} name={downloadName} type="text/css" common={common} />
          </div>
        </section>
      </div>

      <section className="panel stack" style={{ gap: 10 }}>
        <div className="stack" style={{ gap: 2 }}>
          <strong>{ui.tableHeading}</strong>
          <span className="meta">{ui.tableHint}</span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colTier}</th>
                <th>{ui.colMinWidth}</th>
                <th>{ui.colMaxWidth}</th>
                <th>{ui.colCssRange}</th>
                <th>{ui.colColumns}</th>
                <th>{ui.colStatus}</th>
                <th>{ui.colDelta}</th>
              </tr>
            </thead>
            <tbody>
              {summary.tiers.map((info) => {
                const targetWidth = info.minWidth === 0 ? 320 : clamp(info.minWidth, WIDTH_MIN, WIDTH_MAX);
                const tierCols = getTemplateLayout(template, targetWidth).columns;
                const deltaText = info.isActive
                  ? ui.activeBadge
                  : info.minWidth > width
                    ? `+${fmtInt(lang, info.minWidth - width)}px`
                    : `${fmtInt(lang, (info.maxWidth ?? info.minWidth) - width)}px`;

                return (
                  <tr
                    key={info.tier.id}
                    onClick={() => applyWidth(targetWidth)}
                    tabIndex={0}
                    role="button"
                    aria-label={`${ui.jumpAriaPrefix} ${info.tier.label} (${targetWidth}px)`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        applyWidth(targetWidth);
                      }
                    }}
                    style={{
                      cursor: 'pointer',
                      background: info.isActive ? `${info.tier.color}16` : undefined,
                      fontWeight: info.isActive ? 600 : 400,
                    }}
                  >
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...LTR_NUM_STYLE }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: info.tier.color,
                          }}
                        />
                        {info.tier.label}
                      </span>
                    </td>
                    <td style={LTR_NUM_STYLE}>{info.minWidth}px</td>
                    <td style={LTR_NUM_STYLE}>
                      {info.maxWidth !== null ? `${info.maxWidth}px` : ui.noMaxLabel}
                    </td>
                    <td style={LTR_NUM_STYLE}>
                      <code style={{ fontSize: 12 }}>{info.rangeQuery}</code>
                    </td>
                    <td style={LTR_NUM_STYLE}>{tierCols}</td>
                    <td>
                      {info.isActive
                        ? ui.activeBadge
                        : info.isMatched
                          ? ui.matchedStatus
                          : ui.upcomingStatus}
                    </td>
                    <td style={LTR_NUM_STYLE}>{deltaText}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
