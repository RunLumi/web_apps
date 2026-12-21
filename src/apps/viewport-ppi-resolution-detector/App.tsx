import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCheck,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconEye,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DISPLAY_SNAPSHOT,
  DEVICE_PRESETS,
  buildComparisonFrames,
  buildQaReport,
  calculateEstimatedPhysicalPixels,
  classifyBreakpoints,
  formatQaReportText,
  formatTrimmed,
  getDevicePresetById,
  getOrientation,
  parseAndCalculatePpi,
  simplifyAspectRatio,
  type ColorGamut,
  type ColorSchemePref,
  type ComparisonFrame,
  type ContrastPref,
  type DensityClass,
  type DeviceCategory,
  type DevicePreset,
  type DisplaySnapshot,
  type ForcedColorsPref,
  type HoverType,
  type PointerType,
  type PpiErrorCode,
  type PpiField,
  type QaReportLabels,
  type ReducedMotionPref,
} from './display';

const DEFAULT_PRESET_ID = 'uhd-27';

function safeMatchMedia(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function readDisplaySnapshot(): DisplaySnapshot {
  if (typeof window === 'undefined') return DEFAULT_DISPLAY_SNAPSHOT;

  const viewportWidth = Math.max(0, Math.round(window.innerWidth || 0));
  const viewportHeight = Math.max(0, Math.round(window.innerHeight || 0));
  const clientWidth = Math.max(
    0,
    Math.round(document.documentElement?.clientWidth || viewportWidth),
  );
  const clientHeight = Math.max(
    0,
    Math.round(document.documentElement?.clientHeight || viewportHeight),
  );
  const outerWidth = Math.max(0, Math.round(window.outerWidth || viewportWidth));
  const outerHeight = Math.max(0, Math.round(window.outerHeight || viewportHeight));
  const screenWidth = Math.max(0, Math.round(window.screen?.width || viewportWidth));
  const screenHeight = Math.max(0, Math.round(window.screen?.height || viewportHeight));
  const availWidth = Math.max(0, Math.round(window.screen?.availWidth || screenWidth));
  const availHeight = Math.max(0, Math.round(window.screen?.availHeight || screenHeight));
  const rawDpr = Number(window.devicePixelRatio || 1);
  const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const colorDepth = Math.max(0, Math.round(window.screen?.colorDepth || 24));
  const pixelDepth = Math.max(0, Math.round(window.screen?.pixelDepth || colorDepth));

  let gamut: ColorGamut = 'srgb';
  if (safeMatchMedia('(color-gamut: rec2020)')) gamut = 'rec2020';
  else if (safeMatchMedia('(color-gamut: p3)')) gamut = 'p3';

  let pointer: PointerType = 'none';
  if (safeMatchMedia('(pointer: fine)')) pointer = 'fine';
  else if (safeMatchMedia('(pointer: coarse)')) pointer = 'coarse';

  const hover: HoverType = safeMatchMedia('(hover: hover)') ? 'hover' : 'none';
  const touchPoints = Math.max(0, Math.round(navigator?.maxTouchPoints || 0));

  let colorScheme: ColorSchemePref = 'no-preference';
  if (safeMatchMedia('(prefers-color-scheme: dark)')) colorScheme = 'dark';
  else if (safeMatchMedia('(prefers-color-scheme: light)')) colorScheme = 'light';

  const reducedMotion: ReducedMotionPref = safeMatchMedia('(prefers-reduced-motion: reduce)')
    ? 'reduce'
    : 'no-preference';

  let contrast: ContrastPref = 'no-preference';
  if (safeMatchMedia('(prefers-contrast: more)')) contrast = 'more';
  else if (safeMatchMedia('(prefers-contrast: less)')) contrast = 'less';
  else if (safeMatchMedia('(prefers-contrast: custom)')) contrast = 'custom';

  const forcedColors: ForcedColorsPref = safeMatchMedia('(forced-colors: active)')
    ? 'active'
    : 'none';

  return {
    viewportWidth,
    viewportHeight,
    clientWidth,
    clientHeight,
    outerWidth,
    outerHeight,
    screenWidth,
    screenHeight,
    availWidth,
    availHeight,
    dpr,
    colorDepth,
    pixelDepth,
    gamut,
    orientation: getOrientation(viewportWidth, viewportHeight),
    pointer,
    hover,
    touchPoints,
    colorScheme,
    reducedMotion,
    contrast,
    forcedColors,
  };
}

function formatNumber(lang: AppProps['lang'], value: number, maxDecimals = 2): string {
  try {
    return new Intl.NumberFormat(lang, {
      maximumFractionDigits: maxDecimals,
      minimumFractionDigits: 0,
    }).format(value);
  } catch {
    return formatTrimmed(value, maxDecimals);
  }
}

function formatFixed(lang: AppProps['lang'], value: number, decimals = 2): string {
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return value.toFixed(decimals);
  }
}

function ppiErrorMessage(
  ui: Record<string, string>,
  error: PpiErrorCode,
  field: PpiField,
): string {
  const prefixMap: Record<PpiField, string> = {
    width: ui.errFieldWidth,
    height: ui.errFieldHeight,
    diagonal: ui.errFieldDiagonal,
    dpr: ui.errFieldDpr,
  };
  const bodyMap: Record<PpiErrorCode, string> = {
    empty: ui.errEmpty,
    invalid_number: ui.errInvalidNumber,
    non_positive: ui.errNonPositive,
    too_small: ui.errTooSmall,
    too_large: ui.errTooLarge,
  };
  return `${prefixMap[field]} ${bodyMap[error]}`;
}

function densityLabel(ui: Record<string, string>, tier: DensityClass): string {
  switch (tier) {
    case 'ultra-hidpi':
      return ui.densityUltra;
    case 'hidpi':
      return ui.densityHidpi;
    case 'crisp':
      return ui.densityCrisp;
    case 'standard':
      return ui.densityStandard;
  }
}

function categoryLabel(ui: Record<string, string>, category: DeviceCategory): string {
  switch (category) {
    case 'mobile':
      return ui.presetMobile;
    case 'tablet':
      return ui.presetTablet;
    case 'laptop':
      return ui.presetLaptop;
    case 'desktop':
      return ui.presetDesktop;
    case 'ultrawide':
      return ui.presetUltrawide;
  }
}

function frameLabel(ui: Record<string, string>, id: ComparisonFrame['id']): string {
  switch (id) {
    case 'live':
      return ui.frameLive;
    case 'uhd-4k':
      return ui.frame4k;
    case 'qhd-1440p':
      return ui.frame1440p;
    case 'fhd-1080p':
      return ui.frame1080p;
    case 'mobile':
      return ui.frameMobile;
  }
}

const FRAME_STYLES: Record<
  ComparisonFrame['id'],
  { fill: string; stroke: string; dash?: string; strokeWidth: number }
> = {
  'uhd-4k': {
    fill: 'rgba(100, 116, 139, 0.08)',
    stroke: 'rgba(100, 116, 139, 0.55)',
    dash: '4 3',
    strokeWidth: 1.25,
  },
  'qhd-1440p': {
    fill: 'rgba(14, 165, 233, 0.08)',
    stroke: 'rgba(14, 165, 233, 0.65)',
    dash: '5 3',
    strokeWidth: 1.25,
  },
  'fhd-1080p': {
    fill: 'rgba(16, 185, 129, 0.1)',
    stroke: 'rgba(16, 185, 129, 0.75)',
    strokeWidth: 1.5,
  },
  live: {
    fill: 'rgba(37, 99, 235, 0.24)',
    stroke: '#2563eb',
    strokeWidth: 2.25,
  },
  mobile: {
    fill: 'rgba(245, 158, 11, 0.25)',
    stroke: '#d97706',
    strokeWidth: 1.75,
  },
};

export default function App({ lang, ui, common }: AppProps) {
  const [snapshot, setSnapshot] = useState<DisplaySnapshot>(DEFAULT_DISPLAY_SNAPSHOT);
  const [isLive, setIsLive] = useState(false);
  const [capturedAt, setCapturedAt] = useState('2026-01-01T00:00:00.000Z');

  const defaultPreset = getDevicePresetById(DEFAULT_PRESET_ID) ?? DEVICE_PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(defaultPreset.id);
  const [widthInput, setWidthInput] = useState(String(defaultPreset.widthPx));
  const [heightInput, setHeightInput] = useState(String(defaultPreset.heightPx));
  const [diagonalInput, setDiagonalInput] = useState(String(defaultPreset.diagonalIn));
  const [dprInput, setDprInput] = useState(String(defaultPreset.dpr));
  const [reportTab, setReportTab] = useState<'text' | 'json'>('text');

  const syncTelemetry = useCallback(() => {
    setSnapshot(readDisplaySnapshot());
    setIsLive(true);
    setCapturedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    syncTelemetry();

    const handleResize = () => syncTelemetry();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    const mediaQueries: MediaQueryList[] = [];
    const registerQuery = (query: string) => {
      if (typeof window.matchMedia !== 'function') return;
      try {
        const mql = window.matchMedia(query);
        mql.addEventListener('change', handleResize);
        mediaQueries.push(mql);
      } catch {
        // Ignore unsupported media queries gracefully.
      }
    };

    registerQuery('(prefers-color-scheme: dark)');
    registerQuery('(prefers-reduced-motion: reduce)');
    registerQuery('(prefers-contrast: more)');
    registerQuery('(prefers-contrast: less)');
    registerQuery('(forced-colors: active)');
    registerQuery('(color-gamut: p3)');
    registerQuery('(color-gamut: rec2020)');
    registerQuery('(pointer: coarse)');
    registerQuery('(hover: hover)');

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      for (const mql of mediaQueries) {
        mql.removeEventListener('change', handleResize);
      }
    };
  }, [syncTelemetry]);

  useEffect(() => {
    if (!isLive || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    let mql: MediaQueryList | null = null;
    const onDprChange = () => syncTelemetry();
    try {
      mql = window.matchMedia(`(resolution: ${snapshot.dpr}dppx)`);
      mql.addEventListener('change', onDprChange);
    } catch {
      mql = null;
    }
    return () => {
      if (mql) mql.removeEventListener('change', onDprChange);
    };
  }, [isLive, snapshot.dpr, syncTelemetry]);

  const viewportRatio = useMemo(
    () => simplifyAspectRatio(snapshot.viewportWidth, snapshot.viewportHeight),
    [snapshot.viewportWidth, snapshot.viewportHeight],
  );

  const physicalScreen = useMemo(
    () =>
      calculateEstimatedPhysicalPixels(
        snapshot.screenWidth,
        snapshot.screenHeight,
        snapshot.dpr,
      ),
    [snapshot.screenWidth, snapshot.screenHeight, snapshot.dpr],
  );

  const breakpoints = useMemo(
    () => classifyBreakpoints(snapshot.viewportWidth),
    [snapshot.viewportWidth],
  );

  const ppiResult = useMemo(
    () => parseAndCalculatePpi(widthInput, heightInput, diagonalInput, dprInput),
    [widthInput, heightInput, diagonalInput, dprInput],
  );

  const activePpi = ppiResult.ok ? ppiResult.value : null;

  const comparisonFrames = useMemo(
    () => buildComparisonFrames(snapshot.viewportWidth, snapshot.viewportHeight, 440, 240, 16),
    [snapshot.viewportWidth, snapshot.viewportHeight],
  );

  const selectedPresetName = useMemo(() => {
    if (!selectedPresetId) return null;
    return getDevicePresetById(selectedPresetId)?.name ?? null;
  }, [selectedPresetId]);

  const reportPayload = useMemo(
    () => buildQaReport(snapshot, activePpi, selectedPresetName, capturedAt),
    [snapshot, activePpi, selectedPresetName, capturedAt],
  );

  const reportLabels: QaReportLabels = useMemo(
    () => ({
      title: ui.reportHeader,
      viewport: ui.reportViewportLabel,
      client: ui.reportClientLabel,
      outer: ui.reportOuterLabel,
      aspectRatio: ui.reportAspectLabel,
      orientation: ui.reportOrientationLabel,
      screenCss: ui.reportScreenCssLabel,
      physicalEst: ui.reportPhysicalEstLabel,
      dpr: ui.reportDprLabel,
      colorGamut: ui.reportGamutLabel,
      colorDepth: ui.reportDepthLabel,
      tailwind: ui.reportTailwindLabel,
      bootstrap: ui.reportBootstrapLabel,
      pointer: ui.reportPointerLabel,
      hover: ui.reportHoverLabel,
      touchPoints: ui.reportTouchLabel,
      colorScheme: ui.reportSchemeLabel,
      reducedMotion: ui.reportMotionLabel,
      contrast: ui.reportContrastLabel,
      forcedColors: ui.reportForcedLabel,
      ppiSection: ui.reportPpiHeader,
      preset: ui.reportPresetLabel,
      resolution: ui.reportResolutionLabel,
      diagonal: ui.reportDiagonalLabel,
      truePpi: ui.truePpiLabel,
      logicalPpi: ui.logicalPpiLabel,
      dotPitch: ui.dotPitchLabel,
      physicalSize: ui.physicalSizeLabel,
      megapixels: ui.megapixelsLabel,
      retinaDistance: ui.retinaDistLabel,
      optimalScale: ui.optimalScaleLabel,
    }),
    [ui],
  );

  const reportText = useMemo(
    () => formatQaReportText(reportPayload, reportLabels),
    [reportPayload, reportLabels],
  );

  const reportJson = useMemo(() => JSON.stringify(reportPayload, null, 2), [reportPayload]);

  function applyPreset(preset: DevicePreset) {
    setSelectedPresetId(preset.id);
    setWidthInput(String(preset.widthPx));
    setHeightInput(String(preset.heightPx));
    setDiagonalInput(String(preset.diagonalIn));
    setDprInput(String(preset.dpr));
  }

  function loadCurrentScreen() {
    setSelectedPresetId(null);
    setWidthInput(String(physicalScreen.width));
    setHeightInput(String(physicalScreen.height));
    setDprInput(formatTrimmed(snapshot.dpr, 2));
  }

  const orientationText =
    viewportRatio.orientation === 'landscape'
      ? ui.orientationLandscape
      : viewportRatio.orientation === 'portrait'
        ? ui.orientationPortrait
        : ui.orientationSquare;

  const gamutText =
    snapshot.gamut === 'rec2020'
      ? ui.gamutRec2020
      : snapshot.gamut === 'p3'
        ? ui.gamutP3
        : ui.gamutSrgb;

  const pointerText =
    snapshot.pointer === 'fine'
      ? ui.pointerFine
      : snapshot.pointer === 'coarse'
        ? ui.pointerCoarse
        : ui.pointerNone;

  const schemeText =
    snapshot.colorScheme === 'dark'
      ? ui.schemeDark
      : snapshot.colorScheme === 'light'
        ? ui.schemeLight
        : ui.schemeNoPref;

  const contrastText =
    snapshot.contrast === 'more'
      ? ui.contrastMore
      : snapshot.contrast === 'less'
        ? ui.contrastLess
        : snapshot.contrast === 'custom'
          ? ui.contrastCustom
          : ui.contrastNoPref;

  const svgDrawOrder: ComparisonFrame['id'][] = [
    'uhd-4k',
    'qhd-1440p',
    'fhd-1080p',
    'live',
    'mobile',
  ];

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <section className="panel stack" style={{ gap: '1rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <IconEye size={20} aria-hidden />
            <strong>{ui.liveSectionTitle}</strong>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                fontSize: '0.78rem',
                background: isLive ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.2)',
                color: isLive ? '#047857' : 'inherit',
                fontWeight: 600,
              }}
            >
              {isLive ? <IconCheck size={14} aria-hidden /> : <IconInfoCircle size={14} aria-hidden />}
              {isLive ? ui.liveStatusBadge : ui.waitingHydration}
            </span>
          </div>
          <button type="button" className="btn" onClick={syncTelemetry}>
            <IconRefresh size={16} aria-hidden />
            {ui.refreshBtn}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.viewportCardLabel}</span>
            <strong dir="ltr">
              {snapshot.viewportWidth} {ui.timesUnit} {snapshot.viewportHeight} {ui.pxUnit}
            </strong>
            <span className="meta" dir="ltr">
              {ui.clientCardLabel}: {snapshot.clientWidth}
              {ui.timesUnit}
              {snapshot.clientHeight}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.outerCardLabel}</span>
            <strong dir="ltr">
              {snapshot.outerWidth} {ui.timesUnit} {snapshot.outerHeight} {ui.pxUnit}
            </strong>
            <span className="meta">{orientationText}</span>
          </div>

          <div className="stat">
            <span className="meta">{ui.screenCssCardLabel}</span>
            <strong dir="ltr">
              {snapshot.screenWidth} {ui.timesUnit} {snapshot.screenHeight} {ui.pxUnit}
            </strong>
            <span className="meta" dir="ltr">
              {ui.physicalEstCardLabel}: {physicalScreen.width}
              {ui.timesUnit}
              {physicalScreen.height} {ui.pxUnit}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.dprCardLabel}</span>
            <strong dir="ltr">
              {formatNumber(lang, snapshot.dpr, 2)}
              {ui.timesUnit}
            </strong>
            <span className="meta" dir="ltr">
              {ui.colorDepthLabel}: {snapshot.colorDepth}-{ui.bitUnit}{' '}
              {ui.separatorDot}{' '}
              {snapshot.colorDepth >= 30 ? ui.hdrDepthNote : ui.sdrDepthNote}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.aspectRatioCardLabel}</span>
            <strong dir="ltr">{viewportRatio.ratioLabel}</strong>
            <span className="meta" dir="ltr">
              {viewportRatio.isExactStandard ? ui.exactMatchLabel : ui.nearestRatioLabel}:{' '}
              {viewportRatio.nearestStandard} ({formatFixed(lang, viewportRatio.decimalRatio, 2)}:1)
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.colorGamutLabel}</span>
            <strong dir="ltr">{gamutText}</strong>
            <span className="meta" dir="ltr">
              {ui.orientationLabel}: {orientationText}
            </span>
          </div>
        </div>

        <div className="split">
          <div className="stack" style={{ gap: '0.6rem' }}>
            <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <IconSparkles size={17} aria-hidden />
              <strong>{ui.breakpointsTitle}</strong>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">
                {ui.tailwindLabel} — <strong dir="ltr">{breakpoints.tailwind}</strong>
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {breakpoints.tailwindTiers.map((tier) => (
                  <span
                    key={tier.id}
                    dir="ltr"
                    style={{
                      padding: '0.28rem 0.58rem',
                      borderRadius: '0.4rem',
                      fontSize: '0.82rem',
                      fontWeight: tier.active ? 700 : 500,
                      border: tier.active
                        ? '1.5px solid var(--blue, #2563eb)'
                        : '1px solid var(--line, #cbd5e1)',
                      background: tier.active ? 'var(--blue, #2563eb)' : 'transparent',
                      color: tier.active ? '#ffffff' : 'inherit',
                    }}
                  >
                    {tier.id} ({tier.minWidth}
                    {tier.maxWidth === null ? ui.plusLabel : ''})
                  </span>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">
                {ui.bootstrapLabel} — <strong dir="ltr">{breakpoints.bootstrap}</strong>
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {breakpoints.bootstrapTiers.map((tier) => (
                  <span
                    key={tier.id}
                    dir="ltr"
                    style={{
                      padding: '0.28rem 0.58rem',
                      borderRadius: '0.4rem',
                      fontSize: '0.82rem',
                      fontWeight: tier.active ? 700 : 500,
                      border: tier.active
                        ? '1.5px solid #0f766e'
                        : '1px solid var(--line, #cbd5e1)',
                      background: tier.active ? '#0f766e' : 'transparent',
                      color: tier.active ? '#ffffff' : 'inherit',
                    }}
                  >
                    {tier.id} ({tier.minWidth}
                    {tier.maxWidth === null ? ui.plusLabel : ''})
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <IconAdjustments size={17} aria-hidden />
              <strong>{ui.capabilitiesTitle}</strong>
            </div>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.pointerLabel}</th>
                    <td>{pointerText}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.hoverLabel}</th>
                    <td>{snapshot.hover === 'hover' ? ui.hoverAvailable : ui.hoverNone}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.touchPointsLabel}</th>
                    <td dir="ltr">{snapshot.touchPoints}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.colorSchemeLabel}</th>
                    <td>{schemeText}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.reducedMotionLabel}</th>
                    <td>{snapshot.reducedMotion === 'reduce' ? ui.motionReduce : ui.motionNoPref}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.contrastLabel}</th>
                    <td>{contrastText}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.forcedColorsLabel}</th>
                    <td>{snapshot.forcedColors === 'active' ? ui.forcedActive : ui.forcedNone}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="panel stack" style={{ gap: '1rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconCalculator size={20} aria-hidden />
            <strong>{ui.ppiSectionTitle}</strong>
          </div>
          <button type="button" className="btn" onClick={loadCurrentScreen}>
            <IconDeviceDesktop size={16} aria-hidden />
            {ui.useCurrentScreenBtn}
          </button>
        </div>

        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta">{ui.presetHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            {DEVICE_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              const isCompact = preset.category === 'mobile' || preset.category === 'tablet';
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  onClick={() => applyPreset(preset)}
                  style={{ fontSize: '0.84rem', padding: '0.42rem 0.65rem' }}
                >
                  {isCompact ? (
                    <IconDeviceMobile size={15} aria-hidden />
                  ) : (
                    <IconDeviceDesktop size={15} aria-hidden />
                  )}
                  <span dir="ltr">{preset.name}</span>
                  <span className="meta" style={{ opacity: isSelected ? 0.9 : 0.72 }}>
                    {categoryLabel(ui, preset.category)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label>
            {ui.widthInputLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={widthInput}
              placeholder={ui.widthPlaceholder}
              onChange={(e) => {
                setSelectedPresetId(null);
                setWidthInput(e.target.value);
              }}
            />
          </label>
          <label>
            {ui.heightInputLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={heightInput}
              placeholder={ui.heightPlaceholder}
              onChange={(e) => {
                setSelectedPresetId(null);
                setHeightInput(e.target.value);
              }}
            />
          </label>
          <label>
            {ui.diagonalInputLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={diagonalInput}
              placeholder={ui.diagonalPlaceholder}
              onChange={(e) => {
                setSelectedPresetId(null);
                setDiagonalInput(e.target.value);
              }}
            />
          </label>
          <label>
            {ui.dprInputLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={dprInput}
              placeholder={ui.dprPlaceholder}
              onChange={(e) => {
                setSelectedPresetId(null);
                setDprInput(e.target.value);
              }}
            />
          </label>
        </div>

        {!ppiResult.ok && (
          <p
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              color: '#b91c1c',
              margin: 0,
            }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            {ppiErrorMessage(ui, ppiResult.error, ppiResult.field)}
          </p>
        )}

        {activePpi && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.truePpiLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.truePpi, 2)} {ui.ppiUnit}
              </strong>
              <span className="meta">{densityLabel(ui, activePpi.densityClass)}</span>
            </div>

            <div className="stat">
              <span className="meta">{ui.logicalPpiLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.logicalPpi, 2)} {ui.ppiUnit}
              </strong>
              <span className="meta" dir="ltr">
                @{formatNumber(lang, activePpi.dpr, 2)}
                {ui.timesUnit}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.dotPitchLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.dotPitchMm, 3)} {ui.mmUnit}
              </strong>
              <span className="meta" dir="ltr">
                {ui.diagonalPxLabel}: {formatNumber(lang, Math.round(activePpi.diagonalPx), 0)}{' '}
                {ui.pxUnit}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.physicalSizeLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.widthIn, 2)} {ui.timesUnit}{' '}
                {formatFixed(lang, activePpi.heightIn, 2)} {ui.inchUnit}
              </strong>
              <span className="meta" dir="ltr">
                {formatFixed(lang, activePpi.widthCm, 2)} {ui.timesUnit}{' '}
                {formatFixed(lang, activePpi.heightCm, 2)} {ui.cmUnit}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.megapixelsLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.megapixels, 2)} {ui.mpUnit}
              </strong>
              <span className="meta" dir="ltr">
                {formatNumber(lang, activePpi.totalPixels, 0)} {ui.pxUnit} {ui.separatorDot}{' '}
                {activePpi.aspectRatio.ratioLabel}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.retinaDistLabel}</span>
              <strong dir="ltr">
                {formatFixed(lang, activePpi.retinaDistanceIn, 2)} {ui.inchUnit}
              </strong>
              <span className="meta" dir="ltr">
                {formatFixed(lang, activePpi.retinaDistanceCm, 2)} {ui.cmUnit} {ui.separatorDot}{' '}
                {ui.retinaDistNote}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.optimalScaleLabel}</span>
              <strong dir="ltr">
                {formatNumber(lang, activePpi.optimalScale, 2)}
                {ui.timesUnit} ({Math.round(activePpi.optimalScale * 100)}
                {ui.percentUnit})
              </strong>
              <span className="meta" dir="ltr">
                {ui.areaLabel}: {formatFixed(lang, activePpi.areaSqIn, 1)} {ui.inchUnit}²
              </span>
            </div>
          </div>
        )}
      </section>

      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <IconTable size={19} aria-hidden />
          <strong>{ui.comparisonTitle}</strong>
          <span className="meta">{ui.comparisonSubtitle}</span>
        </div>

        <div className="split" style={{ alignItems: 'start' }}>
          <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              viewBox="0 0 440 240"
              role="img"
              aria-label={ui.comparisonSvgAria}
              style={{
                width: '100%',
                maxWidth: '100%',
                height: 'auto',
                display: 'block',
                border: '1px solid var(--line, #cbd5e1)',
                borderRadius: '0.5rem',
                background: 'rgba(148, 163, 184, 0.05)',
              }}
            >
              {svgDrawOrder.map((id) => {
                const frame = comparisonFrames.find((f) => f.id === id);
                if (!frame) return null;
                const style = FRAME_STYLES[id];
                return (
                  <g key={frame.id}>
                    <rect
                      x={frame.scaledX}
                      y={frame.scaledY}
                      width={frame.scaledWidth}
                      height={frame.scaledHeight}
                      rx={frame.id === 'mobile' ? 4 : 2}
                      fill={style.fill}
                      stroke={style.stroke}
                      strokeWidth={style.strokeWidth}
                      strokeDasharray={style.dash}
                    />
                  </g>
                );
              })}
              {svgDrawOrder.map((id) => {
                const frame = comparisonFrames.find((f) => f.id === id);
                if (!frame || frame.id === 'mobile') return null;
                const style = FRAME_STYLES[id];
                return (
                  <text
                    key={`label-${frame.id}`}
                    x={frame.scaledX + 6}
                    y={frame.scaledY + 14}
                    fontSize="10"
                    fontWeight={frame.isLive ? '700' : '600'}
                    fill={style.stroke}
                  >
                    {frame.width}×{frame.height}
                  </text>
                );
              })}
            </svg>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colFrame}</th>
                  <th>{ui.colResolution}</th>
                  <th>{ui.colAreaRatio}</th>
                </tr>
              </thead>
              <tbody>
                {comparisonFrames.map((frame) => {
                  const style = FRAME_STYLES[frame.id];
                  return (
                    <tr key={frame.id}>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontWeight: frame.isLive ? 700 : 400,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 2,
                              background: style.fill,
                              border: `1.5px solid ${style.stroke}`,
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                          {frameLabel(ui, frame.id)}
                        </span>
                      </td>
                      <td dir="ltr">
                        {frame.width} {ui.timesUnit} {frame.height}
                      </td>
                      <td dir="ltr">
                        {formatFixed(lang, frame.areaRatioVsLive, 2)}
                        {ui.timesUnit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel stack" style={{ gap: '0.8rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <strong>{ui.reportTitle}</strong>
          <div className="actions" style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className={reportTab === 'text' ? 'btn primary' : 'btn'}
              onClick={() => setReportTab('text')}
            >
              {ui.reportFormatText}
            </button>
            <button
              type="button"
              className={reportTab === 'json' ? 'btn primary' : 'btn'}
              onClick={() => setReportTab('json')}
            >
              {ui.reportFormatJson}
            </button>
          </div>
        </div>

        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            maxHeight: 280,
            overflow: 'auto',
            whiteSpace: 'pre',
            fontSize: '0.82rem',
            lineHeight: 1.45,
          }}
        >
          {reportTab === 'text' ? reportText : reportJson}
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Copy text={reportText} common={common}>
            {ui.copyReportText}
          </Copy>
          <Copy text={reportJson} common={common}>
            {ui.copyReportJson}
          </Copy>
          <Download
            common={common}
            text={reportText}
            name="viewport-ppi-report.txt"
            type="text/plain"
          />
          <Download
            common={common}
            text={reportJson}
            name="viewport-ppi-report.json"
            type="application/json"
          />
        </div>

        <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconInfoCircle size={15} aria-hidden />
          {ui.privacyNote}
        </p>
      </section>
    </div>
  );
}
