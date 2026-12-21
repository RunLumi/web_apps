import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCode,
  IconLayoutGrid,
  IconMoon,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconTable,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  FONT_PAIRINGS,
  PALETTES,
  PALETTE_IDS,
  PRESET_IDS,
  PRESET_SEEDS,
  SVG_HEIGHT,
  SVG_WIDTH,
  activeRegionIds,
  applyPreset,
  buildVennSvg,
  computeSetMetrics,
  computeVennScene,
  slugifyFilename,
  validateConfig,
  type ExportScale,
  type FontPairing,
  type PaletteId,
  type PresetCopy,
  type PresetId,
  type RegionId,
  type VennConfig,
} from './venn';

const PALETTE_LABEL_KEYS: Record<PaletteId, string> = {
  'editorial-sage': 'paletteEditorialSage',
  'ocean-coral': 'paletteOceanCoral',
  'indigo-trio': 'paletteIndigoTrio',
  'sunset-warm': 'paletteSunsetWarm',
  'monochrome-print': 'paletteMonochromePrint',
  'high-contrast': 'paletteHighContrast',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'ikigai-product': 'presetIkigai',
  'design-engineering': 'presetDesignEng',
  'sql-joins': 'presetSqlJoins',
  'user-overlap': 'presetUserOverlap',
};

const FONT_LABEL_KEYS: Record<FontPairing, string> = {
  sans: 'fontSans',
  serif: 'fontSerif',
  mono: 'fontMono',
};

const REGION_LABEL_KEYS: Record<RegionId, string> = {
  a: 'regionA',
  b: 'regionB',
  c: 'regionC',
  ab: 'regionAB',
  ac: 'regionAC',
  bc: 'regionBC',
  abc: 'regionABC',
};

function getPresetCopy(presetId: PresetId, ui: Record<string, string>): PresetCopy {
  switch (presetId) {
    case 'ikigai-product':
      return {
        title: ui.presetIkigaiTitle,
        subtitle: ui.presetIkigaiSubtitle,
        setTitles: {
          a: ui.presetIkigaiSetA,
          b: ui.presetIkigaiSetB,
          c: ui.presetIkigaiSetC,
        },
        notes: {
          a: ui.presetIkigaiA,
          b: ui.presetIkigaiB,
          c: ui.presetIkigaiC,
          ab: ui.presetIkigaiAB,
          ac: ui.presetIkigaiAC,
          bc: ui.presetIkigaiBC,
          abc: ui.presetIkigaiABC,
        },
      };
    case 'design-engineering':
      return {
        title: ui.presetDesignTitle,
        subtitle: ui.presetDesignSubtitle,
        setTitles: {
          a: ui.presetDesignSetA,
          b: ui.presetDesignSetB,
          c: ui.presetIkigaiSetC,
        },
        notes: {
          a: ui.presetDesignA,
          b: ui.presetDesignB,
          c: '',
          ab: ui.presetDesignAB,
          ac: '',
          bc: '',
          abc: '',
        },
      };
    case 'sql-joins':
      return {
        title: ui.presetSqlTitle,
        subtitle: ui.presetSqlSubtitle,
        setTitles: {
          a: ui.presetSqlSetA,
          b: ui.presetSqlSetB,
          c: ui.presetIkigaiSetC,
        },
        notes: {
          a: ui.presetSqlA,
          b: ui.presetSqlB,
          c: '',
          ab: ui.presetSqlAB,
          ac: '',
          bc: '',
          abc: '',
        },
      };
    case 'user-overlap':
      return {
        title: ui.presetOverlapTitle,
        subtitle: ui.presetOverlapSubtitle,
        setTitles: {
          a: ui.presetOverlapSetA,
          b: ui.presetOverlapSetB,
          c: ui.presetIkigaiSetC,
        },
        notes: {
          a: ui.presetOverlapA,
          b: ui.presetOverlapB,
          c: '',
          ab: ui.presetOverlapAB,
          ac: '',
          bc: '',
          abc: '',
        },
      };
  }
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return formatPercent(lang, ratio);
}

function formatPrecisePercent(lang: AppProps['lang'], ratio: number): string {
  return formatNumber(lang, ratio * 100, {
    minimumFractionDigits: ratio === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  }) + '%';
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function pillStyle(active: boolean): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    paddingBlock: 3,
    paddingInline: 9,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: active ? 'rgba(16, 185, 129, 0.14)' : 'rgba(100, 116, 139, 0.14)',
    color: active ? '#047857' : 'inherit',
    border: active ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(100, 116, 139, 0.35)',
  };
}

function renderSvgToPng(svgMarkup: string, scale: ExportScale, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SVG_WIDTH * scale;
        canvas.height = SVG_HEIGHT * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('blob'));
              return;
            }
            const pngUrl = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = pngUrl;
            anchor.download = filename;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(pngUrl), 30000);
            resolve();
          },
          'image/png',
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('image'));
    };

    img.src = objectUrl;
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [activePreset, setActivePreset] = useState<PresetId>('ikigai-product');
  const [config, setConfig] = useState<VennConfig>(() =>
    applyPreset(PRESET_SEEDS['ikigai-product'], getPresetCopy('ikigai-product', ui)),
  );
  const [countInputs, setCountInputs] = useState<Record<RegionId, string>>(() => {
    const seed = PRESET_SEEDS['ikigai-product'].counts;
    return {
      a: String(seed.a),
      b: String(seed.b),
      c: String(seed.c),
      ab: String(seed.ab),
      ac: String(seed.ac),
      bc: String(seed.bc),
      abc: String(seed.abc),
    };
  });
  const [exportStatus, setExportStatus] = useState<'idle' | 'done' | 'error'>('idle');
  const [showMarkup, setShowMarkup] = useState<boolean>(false);

  const visibleRegions = useMemo(() => activeRegionIds(config.mode), [config.mode]);
  const metrics = useMemo(() => computeSetMetrics(config), [config]);
  const scene = useMemo(() => computeVennScene(config), [config]);
  const issues = useMemo(() => validateConfig(config), [config]);
  const hasInvalidCountInput = useMemo(() => {
    return visibleRegions.some((id) => {
      const raw = countInputs[id].trim();
      if (raw === '') return true;
      if (!/^\d+$/.test(raw)) return true;
      const num = Number(raw);
      return !Number.isFinite(num) || num < BOUNDS.countMin || num > BOUNDS.countMax;
    });
  }, [countInputs, visibleRegions]);

  const hasErrors = issues.length > 0 || hasInvalidCountInput;
  const svgMarkup = useMemo(
    () => (hasErrors ? '' : buildVennSvg(config, { ariaLabel: ui.previewAria })),
    [config, hasErrors, ui.previewAria],
  );
  const fileBase = slugifyFilename(config.title);

  function loadPreset(presetId: PresetId) {
    const seed = PRESET_SEEDS[presetId];
    const next = applyPreset(seed, getPresetCopy(presetId, ui));
    setActivePreset(presetId);
    setConfig(next);
    setCountInputs({
      a: String(seed.counts.a),
      b: String(seed.counts.b),
      c: String(seed.counts.c),
      ab: String(seed.counts.ab),
      ac: String(seed.counts.ac),
      bc: String(seed.counts.bc),
      abc: String(seed.counts.abc),
    });
    setExportStatus('idle');
  }

  function updateConfig(patch: Partial<VennConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
    setExportStatus('idle');
  }

  function updateSetTitle(key: 'a' | 'b' | 'c', value: string) {
    setConfig((prev) => ({
      ...prev,
      setTitles: { ...prev.setTitles, [key]: value },
    }));
    setExportStatus('idle');
  }

  function updateNote(id: RegionId, value: string) {
    setConfig((prev) => ({
      ...prev,
      notes: { ...prev.notes, [id]: value },
    }));
    setExportStatus('idle');
  }

  function updateCount(id: RegionId, raw: string) {
    setCountInputs((prev) => ({ ...prev, [id]: raw }));
    setExportStatus('idle');
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed) && parsed >= BOUNDS.countMin && parsed <= BOUNDS.countMax) {
        setConfig((prev) => ({
          ...prev,
          counts: { ...prev.counts, [id]: parsed },
        }));
      }
    }
  }

  async function handlePngDownload(scale: ExportScale) {
    if (!svgMarkup) return;
    setExportStatus('idle');
    const w = SVG_WIDTH * scale;
    const h = SVG_HEIGHT * scale;
    try {
      await renderSvgToPng(svgMarkup, scale, `${fileBase}-${w}x${h}.png`);
      setExportStatus('done');
    } catch {
      setExportStatus('error');
    }
  }

  const titleTooLong = config.title.length > BOUNDS.titleMaxLen;
  const subtitleTooLong = config.subtitle.length > BOUNDS.subtitleMaxLen;
  const setTitleTooLong =
    config.setTitles.a.length > BOUNDS.setTitleMaxLen ||
    config.setTitles.b.length > BOUNDS.setTitleMaxLen ||
    (config.mode === '3set' && config.setTitles.c.length > BOUNDS.setTitleMaxLen);

  return (
    <div className="split" dir={dir}>
      {/* Left column: Editor controls */}
      <div className="stack">
        {/* Presets */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconSparkles size={18} aria-hidden />
              {ui.sectionPresets}
            </strong>
            <button type="button" className="btn" onClick={() => loadPreset('ikigai-product')}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 8,
            }}
          >
            {PRESET_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={`btn${activePreset === id ? ' primary' : ''}`}
                onClick={() => loadPreset(id)}
              >
                {ui[PRESET_LABEL_KEYS[id]]}
              </button>
            ))}
          </div>
        </section>

        {/* Structure & Layout */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconLayoutGrid size={18} aria-hidden />
            {ui.sectionStructure}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.modeLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={`btn${config.mode === '2set' ? ' primary' : ''}`}
                onClick={() => updateConfig({ mode: '2set' })}
              >
                {ui.mode2Set}
              </button>
              <button
                type="button"
                className={`btn${config.mode === '3set' ? ' primary' : ''}`}
                onClick={() => updateConfig({ mode: '3set', layoutMode: 'symmetric' })}
              >
                {ui.mode3Set}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.layoutLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={`btn${config.layoutMode === 'symmetric' ? ' primary' : ''}`}
                onClick={() => updateConfig({ layoutMode: 'symmetric' })}
              >
                {ui.layoutSymmetric}
              </button>
              <button
                type="button"
                className={`btn${config.layoutMode === 'proportional' && config.mode === '2set' ? ' primary' : ''}`}
                disabled={config.mode !== '2set'}
                onClick={() => updateConfig({ layoutMode: 'proportional' })}
              >
                {ui.layoutProportional}
              </button>
            </div>
            <span className="meta">
              {config.mode === '3set'
                ? ui.proportionalOnly2Set
                : config.layoutMode === 'proportional'
                  ? ui.proportionalHint
                  : ''}
            </span>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.contentLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={`btn${config.contentMode === 'notes' ? ' primary' : ''}`}
                onClick={() => updateConfig({ contentMode: 'notes' })}
              >
                {ui.contentNotes}
              </button>
              <button
                type="button"
                className={`btn${config.contentMode === 'counts' ? ' primary' : ''}`}
                onClick={() => updateConfig({ contentMode: 'counts' })}
              >
                {ui.contentCounts}
              </button>
            </div>
            {config.contentMode === 'counts' && (
              <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showPercent}
                  onChange={(e) => updateConfig({ showPercent: e.target.checked })}
                />
                <span>{ui.showPercentLabel}</span>
              </label>
            )}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.labelPlacementLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={`btn${config.labelPlacement === 'inside' ? ' primary' : ''}`}
                onClick={() => updateConfig({ labelPlacement: 'inside' })}
              >
                {ui.placementInside}
              </button>
              <button
                type="button"
                className={`btn${config.labelPlacement === 'outside' ? ' primary' : ''}`}
                onClick={() => updateConfig({ labelPlacement: 'outside' })}
              >
                {ui.placementOutside}
              </button>
            </div>
          </div>
        </section>

        {/* Title & Set Names */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconTypography size={18} aria-hidden />
            {ui.sectionHeader}
          </strong>

          <label className="stack" style={{ gap: 4 }}>
            <span>{ui.diagramTitleLabel}</span>
            <input
              type="text"
              value={config.title}
              placeholder={ui.diagramTitlePlaceholder}
              onChange={(e) => updateConfig({ title: e.target.value })}
            />
          </label>
          {titleTooLong && (
            <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
              {ui.errorTitleTooLong}
            </p>
          )}

          <label className="stack" style={{ gap: 4 }}>
            <span>{ui.diagramSubtitleLabel}</span>
            <input
              type="text"
              value={config.subtitle}
              placeholder={ui.diagramSubtitlePlaceholder}
              onChange={(e) => updateConfig({ subtitle: e.target.value })}
            />
          </label>
          {subtitleTooLong && (
            <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
              {ui.errorSubtitleTooLong}
            </p>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 8,
            }}
          >
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.setALabel}</span>
              <input
                type="text"
                value={config.setTitles.a}
                onChange={(e) => updateSetTitle('a', e.target.value)}
              />
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.setBLabel}</span>
              <input
                type="text"
                value={config.setTitles.b}
                onChange={(e) => updateSetTitle('b', e.target.value)}
              />
            </label>
            {config.mode === '3set' && (
              <label className="stack" style={{ gap: 4 }}>
                <span>{ui.setCLabel}</span>
                <input
                  type="text"
                  value={config.setTitles.c}
                  onChange={(e) => updateSetTitle('c', e.target.value)}
                />
              </label>
            )}
          </div>
          {setTitleTooLong && (
            <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
              {ui.errorSetTitleTooLong}
            </p>
          )}
        </section>

        {/* Region Content */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.sectionRegions}
          </strong>
          {config.contentMode === 'notes' && (
            <span className="meta">{ui.regionNotesHint}</span>
          )}

          <div className="stack" style={{ gap: 10 }}>
            {visibleRegions.map((id) => (
              <div
                key={id}
                className="stack"
                style={{
                  gap: 6,
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid rgba(100, 116, 139, 0.25)',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>{ui[REGION_LABEL_KEYS[id]]}</strong>
                  <label className="row" style={{ gap: 6, alignItems: 'center', fontSize: 12 }}>
                    <span className="meta">{ui.regionCountLabel}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`${ui[REGION_LABEL_KEYS[id]]} ${ui.regionCountLabel}`}
                      value={countInputs[id]}
                      onChange={(e) => updateCount(id, e.target.value)}
                      style={{ width: 96, textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                </div>
                {config.contentMode === 'notes' && (
                  <textarea
                    rows={2}
                    maxLength={BOUNDS.noteMaxLen}
                    aria-label={`${ui[REGION_LABEL_KEYS[id]]} ${ui.regionNotesLabel}`}
                    value={config.notes[id]}
                    onChange={(e) => updateNote(id, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>

          {hasInvalidCountInput && (
            <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
              {ui.errorCountInvalid}
            </p>
          )}
        </section>

        {/* Visual Style */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconPalette size={18} aria-hidden />
            {ui.sectionStyle}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.paletteLabel}</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: 8,
              }}
            >
              {PALETTE_IDS.map((pid) => {
                const spec = PALETTES[pid];
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`btn${config.palette === pid ? ' primary' : ''}`}
                    style={{ justifyContent: 'flex-start', gap: 8 }}
                    onClick={() => updateConfig({ palette: pid })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }} aria-hidden>
                      {spec.sets.slice(0, config.mode === '2set' ? 2 : 3).map((hex, idx) => (
                        <span
                          key={hex}
                          style={{
                            width: 11,
                            height: 11,
                            borderRadius: '50%',
                            background: hex,
                            border: '1px solid rgba(255,255,255,0.75)',
                            marginInlineStart: idx === 0 ? 0 : -4,
                          }}
                        />
                      ))}
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {ui[PALETTE_LABEL_KEYS[pid]]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.themeLabel}</span>
              <div className="pair">
                <button
                  type="button"
                  className={`btn${config.theme === 'light' ? ' primary' : ''}`}
                  onClick={() => updateConfig({ theme: 'light' })}
                >
                  <IconSun size={16} aria-hidden />
                  {ui.themeLight}
                </button>
                <button
                  type="button"
                  className={`btn${config.theme === 'dark' ? ' primary' : ''}`}
                  onClick={() => updateConfig({ theme: 'dark' })}
                >
                  <IconMoon size={16} aria-hidden />
                  {ui.themeDark}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.fontLabel}</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
                {FONT_PAIRINGS.map((fp) => (
                  <button
                    key={fp}
                    type="button"
                    className={`btn${config.fontPairing === fp ? ' primary' : ''}`}
                    onClick={() => updateConfig({ fontPairing: fp })}
                  >
                    {ui[FONT_LABEL_KEYS[fp]]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Range
            label={ui.opacityLabel}
            value={Math.round(config.opacity * 100)}
            min={Math.round(BOUNDS.opacityMin * 100)}
            max={Math.round(BOUNDS.opacityMax * 100)}
            step={Math.round(BOUNDS.opacityStep * 100)}
            unit="%"
            onChange={(val) => updateConfig({ opacity: val / 100 })}
          />

          <Range
            label={ui.strokeWidthLabel}
            value={config.strokeWidth}
            min={BOUNDS.strokeMin}
            max={BOUNDS.strokeMax}
            step={BOUNDS.strokeStep}
            unit="px"
            onChange={(val) => updateConfig({ strokeWidth: val })}
          />
        </section>
      </div>

      {/* Right column: Preview, Export, Metrics, SVG Source */}
      <div className="stack">
        {/* Live SVG Preview */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.previewHeading}</strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {scene.isProportionalActive && !scene.isZeroData && (
                <span style={pillStyle(true)}>
                  {ui.badgeProportional} · {ui.badgeError}:{' '}
                  {formatPrecisePercent(lang, scene.proportionalError)}
                </span>
              )}
              <span style={pillStyle(false)}>
                {SVG_WIDTH}×{SVG_HEIGHT}
              </span>
            </div>
          </div>

          {scene.isProportionalActive && scene.isZeroData && (
            <p role="alert" className="row meta" style={{ gap: 6, alignItems: 'center', color: '#b45309' }}>
              <IconAlertTriangle size={16} aria-hidden />
              {ui.proportionalZeroWarning}
            </p>
          )}
          {scene.isProportionalActive && scene.isDegenerate && (
            <p className="meta">{ui.proportionalDegenerateHint}</p>
          )}

          <div
            style={{
              width: '100%',
              overflow: 'hidden',
              borderRadius: 14,
              border: '1px solid rgba(100, 116, 139, 0.25)',
              background: scene.theme.bg,
            }}
          >
            <svg
              viewBox={`0 0 ${scene.width} ${scene.height}`}
              role="img"
              aria-label={ui.previewAria}
              style={{ display: 'block', width: '100%', height: 'auto' }}
            >
              <rect x={0} y={0} width={scene.width} height={scene.height} rx={18} fill={scene.theme.bg} />
              <rect
                x={1}
                y={1}
                width={scene.width - 2}
                height={scene.height - 2}
                rx={17}
                fill="none"
                stroke={scene.theme.border}
                strokeWidth={1.5}
              />

              {scene.title && (
                <text
                  x={scene.width / 2}
                  y={scene.titleY}
                  textAnchor="middle"
                  fill={scene.theme.ink}
                  fontFamily={scene.fonts.heading}
                  fontSize={26}
                  fontWeight={700}
                >
                  {scene.title}
                </text>
              )}
              {scene.subtitle && (
                <text
                  x={scene.width / 2}
                  y={scene.subtitleY}
                  textAnchor="middle"
                  fill={scene.theme.muted}
                  fontFamily={scene.fonts.body}
                  fontSize={14}
                  fontWeight={400}
                >
                  {scene.subtitle}
                </text>
              )}

              {scene.circles.map((circle) =>
                circle.r > 0 ? (
                  <circle
                    key={`fill-${circle.id}`}
                    cx={circle.cx}
                    cy={circle.cy}
                    r={circle.r}
                    fill={circle.color}
                    fillOpacity={scene.opacity}
                  />
                ) : null,
              )}

              {scene.strokeWidth > 0 &&
                scene.circles.map((circle) =>
                  circle.r > 0 ? (
                    <circle
                      key={`stroke-${circle.id}`}
                      cx={circle.cx}
                      cy={circle.cy}
                      r={circle.r}
                      fill="none"
                      stroke={circle.color}
                      strokeWidth={scene.strokeWidth}
                      strokeOpacity={0.9}
                    />
                  ) : null,
                )}

              {scene.circles.map((circle) =>
                circle.title ? (
                  <text
                    key={`title-${circle.id}`}
                    x={circle.labelX}
                    y={circle.labelY}
                    textAnchor={circle.labelAnchor}
                    fill={scene.theme.ink}
                    fontFamily={scene.fonts.heading}
                    fontSize={15}
                    fontWeight={700}
                  >
                    {circle.title}
                  </text>
                ) : null,
              )}

              {scene.regions.map((region) => {
                if (region.lines.length === 0) return null;
                const isCount = config.contentMode === 'counts';
                const fontSize = isCount
                  ? region.isTight
                    ? 14
                    : region.id === 'abc'
                      ? 16
                      : 20
                  : region.id === 'abc' || region.id === 'ab' || region.id === 'ac' || region.id === 'bc'
                    ? 11.5
                    : 12.5;
                const lineHeight = isCount ? fontSize * 1.18 : fontSize * 1.32;
                const totalH = (region.lines.length - 1) * lineHeight;

                if (scene.labelPlacement === 'outside') {
                  const startX =
                    region.calloutAlign === 'start'
                      ? region.calloutX + 10
                      : region.calloutAlign === 'end'
                        ? region.calloutX - 10
                        : region.calloutX;
                  const baseY = region.calloutY - totalH / 2 + fontSize * 0.35;
                  return (
                    <g key={`region-${region.id}`}>
                      <line
                        x1={region.anchorX}
                        y1={region.anchorY}
                        x2={startX}
                        y2={region.calloutY}
                        stroke={scene.theme.leader}
                        strokeWidth={1.25}
                        strokeDasharray="3 3"
                      />
                      <circle cx={region.anchorX} cy={region.anchorY} r={3.2} fill={scene.theme.ink} />
                      {region.lines.map((line, idx) => (
                        <text
                          key={idx}
                          x={region.calloutX}
                          y={baseY + idx * lineHeight}
                          textAnchor={region.calloutAlign}
                          fill={isCount && idx === 1 ? scene.theme.muted : scene.theme.ink}
                          fontFamily={scene.fonts.body}
                          fontSize={isCount && idx === 1 ? 12 : Math.min(fontSize, 13.5)}
                          fontWeight={isCount && idx === 0 ? 700 : idx === 0 && !isCount ? 600 : 500}
                          style={isCount ? { fontVariantNumeric: 'tabular-nums' } : undefined}
                        >
                          {line}
                        </text>
                      ))}
                    </g>
                  );
                }

                const baseY = region.y - totalH / 2 + fontSize * 0.35;
                return (
                  <g key={`region-${region.id}`}>
                    {region.lines.map((line, idx) => (
                      <text
                        key={idx}
                        x={region.x}
                        y={baseY + idx * lineHeight}
                        textAnchor={region.align}
                        fill={isCount && idx === 1 ? scene.theme.muted : scene.theme.ink}
                        fontFamily={scene.fonts.body}
                        fontSize={isCount && idx === 1 ? 12.5 : fontSize}
                        fontWeight={isCount && idx === 0 ? 700 : region.id === 'abc' ? 700 : 600}
                        style={isCount ? { fontVariantNumeric: 'tabular-nums' } : undefined}
                      >
                        {line}
                      </text>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Export actions */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconPhoto size={18} aria-hidden />
              {ui.exportHeading}
            </strong>
            <span className="meta" aria-live="polite">
              {hasErrors
                ? ui.errorSvgEmpty
                : exportStatus === 'done'
                  ? ui.exportPngDone
                  : exportStatus === 'error'
                    ? ui.exportPngError
                    : ui.exportReady}
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={svgMarkup} common={common}>
              {ui.copySvg}
            </Copy>
            <Download
              common={common}
              text={svgMarkup}
              name={`${fileBase}.svg`}
              type="image/svg+xml"
            />
            <button
              type="button"
              className="btn"
              disabled={!svgMarkup}
              onClick={() => handlePngDownload(2)}
            >
              <IconPhoto size={17} aria-hidden />
              {ui.downloadPng1600}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!svgMarkup}
              onClick={() => handlePngDownload(3)}
            >
              <IconPhoto size={17} aria-hidden />
              {ui.downloadPng2400}
            </button>
          </div>
        </section>

        {/* Set-Theory Summary */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconTable size={18} aria-hidden />
            {ui.metricsHeading}
          </strong>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
              gap: 8,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.metricCardA}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInt(lang, metrics.sizeA)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.metricCardB}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInt(lang, metrics.sizeB)}</strong>
            </div>
            {config.mode === '3set' && (
              <div className="stat">
                <span className="meta">{ui.metricCardC}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInt(lang, metrics.sizeC)}</strong>
              </div>
            )}
            <div className="stat">
              <span className="meta">
                {config.mode === '3set' ? ui.metricCardUnion3 : ui.metricCardUnion}
              </span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInt(lang, metrics.union)}</strong>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.metricTableMetric}</th>
                  <th>{ui.metricTableValue}</th>
                  <th>{ui.metricTableDetail}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{ui.metricExclusive}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatInt(lang, metrics.exclusiveTotal)} ({formatRatio(lang, metrics.exclusiveRatio)})
                  </td>
                  <td className="meta">{ui.metricExclusiveFormula}</td>
                </tr>
                <tr>
                  <td>{ui.metricShared}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatInt(lang, metrics.sharedTotal)} ({formatRatio(lang, metrics.sharedRatio)})
                  </td>
                  <td className="meta">{ui.metricSharedFormula}</td>
                </tr>
                <tr>
                  <td>{ui.metricJaccardAB}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatPrecisePercent(lang, metrics.jaccardAB)}
                  </td>
                  <td className="meta">{ui.metricJaccardABFormula}</td>
                </tr>
                {config.mode === '3set' && (
                  <>
                    <tr>
                      <td>{ui.metricJaccardAC}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatPrecisePercent(lang, metrics.jaccardAC)}
                      </td>
                      <td className="meta">{ui.metricJaccardACFormula}</td>
                    </tr>
                    <tr>
                      <td>{ui.metricJaccardBC}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatPrecisePercent(lang, metrics.jaccardBC)}
                      </td>
                      <td className="meta">{ui.metricJaccardBCFormula}</td>
                    </tr>
                    <tr>
                      <td>{ui.metricJaccardAll}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatPrecisePercent(lang, metrics.jaccardAll)}
                      </td>
                      <td className="meta">{ui.metricJaccardAllFormula}</td>
                    </tr>
                  </>
                )}
                <tr>
                  <td>{ui.metricOverlapCoeff}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatPrecisePercent(lang, metrics.overlapCoeffAB)}
                  </td>
                  <td className="meta">{ui.metricOverlapFormula}</td>
                </tr>
                {scene.isProportionalActive && (
                  <tr>
                    <td>{ui.metricAreaError}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {formatPrecisePercent(lang, scene.proportionalError)}
                    </td>
                    <td className="meta">{ui.metricAreaErrorFormula}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Optional SVG Source Inspection */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconCode size={18} aria-hidden />
              {ui.svgCodeHeading}
            </strong>
            <button type="button" className="btn" onClick={() => setShowMarkup((prev) => !prev)}>
              <IconCode size={16} aria-hidden />
              {showMarkup ? ui.hideMarkup : ui.showMarkup}
            </button>
          </div>
          {showMarkup && (
            <pre
              dir="ltr"
              className="output"
              style={{
                maxHeight: 260,
                overflow: 'auto',
                fontSize: 12,
                whiteSpace: 'pre',
              }}
            >
              {svgMarkup}
            </pre>
          )}
        </section>
      </div>
    </div>
  );
}
