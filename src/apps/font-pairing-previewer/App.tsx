import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconContrast,
  IconInfoCircle,
  IconLayoutGrid,
  IconMoon,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  CODE_FORMATS,
  computeScaleRatio,
  controlsFromPairing,
  estimateReadingMinutes,
  evaluateWcagContrast,
  filterPairingsByVibe,
  FONT_PAIRINGS,
  FONT_WEIGHT_OPTIONS,
  formatCodeSnippet,
  getPairingById,
  getThemeById,
  PREVIEW_LAYOUTS,
  READING_THEMES,
  resolveActiveFonts,
  sanitizeControls,
  validateSampleText,
  VIBE_FILTERS,
  type CodeFormatId,
  type ContrastResult,
  type FontRoleCategory,
  type PairingVibe,
  type PreviewLayoutId,
  type ReadingTheme,
  type ReadingThemeId,
  type TypographyControls,
  type WcagGrade,
} from './pairings';

function getVibeLabel(ui: Record<string, string>, vibe: PairingVibe | 'all'): string {
  switch (vibe) {
    case 'all':
      return ui.vibeAll;
    case 'editorial':
      return ui.vibeEditorial;
    case 'modern':
      return ui.vibeModern;
    case 'tech':
      return ui.vibeTech;
    case 'classic':
      return ui.vibeClassic;
  }
}

function getCategoryLabel(ui: Record<string, string>, category: FontRoleCategory): string {
  switch (category) {
    case 'serif':
      return ui.catSerif;
    case 'sans':
      return ui.catSans;
    case 'slab':
      return ui.catSlab;
    case 'display':
      return ui.catDisplay;
    case 'mono':
      return ui.catMono;
  }
}

function getLayoutLabel(ui: Record<string, string>, layout: PreviewLayoutId): string {
  switch (layout) {
    case 'article':
      return ui.layoutArticle;
    case 'landing':
      return ui.layoutLanding;
    case 'ui':
      return ui.layoutUi;
  }
}

function getCodeFormatLabel(ui: Record<string, string>, format: CodeFormatId): string {
  switch (format) {
    case 'css-vars':
      return ui.tabCssVars;
    case 'google-link':
      return ui.tabGoogleLink;
    case 'google-import':
      return ui.tabGoogleImport;
    case 'tailwind':
      return ui.tabTailwind;
  }
}

function getGradeLabel(ui: Record<string, string>, grade: WcagGrade): string {
  switch (grade) {
    case 'AAA':
      return ui.gradeAAA;
    case 'AA':
      return ui.gradeAA;
    case 'AA Large':
      return ui.gradeAALarge;
    case 'Fail':
      return ui.gradeFail;
  }
}

function gradeBadgeStyle(grade: WcagGrade): CSSProperties {
  if (grade === 'AAA') {
    return {
      color: '#15803d',
      background: 'rgba(22, 163, 74, 0.14)',
      border: '1px solid rgba(22, 163, 74, 0.35)',
    };
  }
  if (grade === 'AA') {
    return {
      color: '#1d4ed8',
      background: 'rgba(37, 99, 235, 0.12)',
      border: '1px solid rgba(37, 99, 235, 0.3)',
    };
  }
  if (grade === 'AA Large') {
    return {
      color: '#b45309',
      background: 'rgba(217, 119, 6, 0.14)',
      border: '1px solid rgba(217, 119, 6, 0.35)',
    };
  }
  return {
    color: '#b91c1c',
    background: 'rgba(220, 38, 38, 0.12)',
    border: '1px solid rgba(220, 38, 38, 0.32)',
  };
}

function ContrastRow({
  label,
  fgHex,
  bgHex,
  result,
  ui,
}: {
  label: string;
  fgHex: string;
  bgHex: string;
  result: ContrastResult;
  ui: Record<string, string>;
}) {
  return (
    <tr>
      <td>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            flexWrap: 'wrap',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 14,
              height: 14,
              borderRadius: 4,
              background: fgHex,
              border: `1px solid ${bgHex}`,
              boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.35)',
              flexShrink: 0,
            }}
          />
          <span>{label}</span>
        </span>
      </td>
      <td
        style={{
          textAlign: 'end',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        {result.rounded}:1
      </td>
      <td style={{ textAlign: 'end' }}>
        <span
          style={{
            display: 'inline-block',
            padding: '0.12rem 0.48rem',
            borderRadius: 999,
            fontSize: '0.75rem',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            ...gradeBadgeStyle(result.grade),
          }}
        >
          {getGradeLabel(ui, result.grade)}
        </span>
      </td>
    </tr>
  );
}

function PreviewCanvas({
  lang,
  layout,
  theme,
  ui,
  headingFontStack,
  bodyFontStack,
  controls,
  headline,
  bodyCopy,
}: {
  lang: AppProps['lang'];
  layout: PreviewLayoutId;
  theme: ReadingTheme;
  ui: Record<string, string>;
  headingFontStack: string;
  bodyFontStack: string;
  controls: TypographyControls;
  headline: string;
  bodyCopy: string;
}) {
  const dir = getLocale(lang).dir;
  const readingMinutes = estimateReadingMinutes(`${bodyCopy} ${ui.articleBodyTwo}`);

  const headingStyle: CSSProperties = {
    fontFamily: headingFontStack,
    fontSize: `${controls.headingSize}px`,
    fontWeight: controls.headingWeight,
    lineHeight: controls.headingLineHeight,
    letterSpacing: `${controls.headingLetterSpacing}em`,
    color: theme.heading,
    margin: 0,
    overflowWrap: 'anywhere',
  };

  const bodyStyle: CSSProperties = {
    fontFamily: bodyFontStack,
    fontSize: `${controls.bodySize}px`,
    fontWeight: controls.bodyWeight,
    lineHeight: controls.bodyLineHeight,
    letterSpacing: `${controls.bodyLetterSpacing}em`,
    color: theme.body,
    margin: 0,
    overflowWrap: 'anywhere',
  };

  const canvasStyle: CSSProperties = {
    background: theme.bg,
    color: theme.body,
    border: `1px solid ${theme.border}`,
    borderRadius: 12,
    padding: 'clamp(1.1rem, 3.5vw, 2.5rem)',
    direction: dir,
    minWidth: 0,
    transition: 'background 180ms ease, color 180ms ease, border-color 180ms ease',
  };

  if (layout === 'article') {
    return (
      <article style={canvasStyle}>
        <div
          style={{
            maxWidth: `${controls.measureCh}ch`,
            marginInline: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.15rem',
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontFamily: bodyFontStack,
              fontSize: '0.78rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: theme.accent,
            }}
          >
            {ui.articleKicker}
          </span>

          <h2 style={headingStyle}>{headline}</h2>

          <p
            style={{
              ...bodyStyle,
              fontSize: `${Math.min(controls.bodySize + 2, 24)}px`,
              color: theme.muted,
              lineHeight: Math.max(controls.bodyLineHeight - 0.1, 1.35),
            }}
          >
            {ui.articleDeck}
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem 1.2rem',
              paddingBlock: '0.75rem',
              borderTop: `1px solid ${theme.border}`,
              borderBottom: `1px solid ${theme.border}`,
              fontFamily: bodyFontStack,
              fontSize: '0.86rem',
              color: theme.muted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <strong style={{ color: theme.heading }}>{ui.articleByline}</strong>
            <span>{ui.articleDate}</span>
            <span>
              {formatNumber(lang, readingMinutes)} {ui.articleReadTime}
            </span>
          </div>

          <p style={bodyStyle}>{bodyCopy}</p>

          <blockquote
            style={{
              margin: '0.5rem 0',
              paddingInlineStart: '1.15rem',
              borderInlineStart: `3px solid ${theme.accent}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <p
              style={{
                fontFamily: headingFontStack,
                fontSize: `${Math.max(Math.round(controls.headingSize * 0.56), 20)}px`,
                fontWeight: controls.headingWeight,
                fontStyle: 'italic',
                lineHeight: 1.32,
                color: theme.heading,
                margin: 0,
                overflowWrap: 'anywhere',
              }}
            >
              {ui.articleQuote}
            </p>
            <footer
              style={{
                fontFamily: bodyFontStack,
                fontSize: '0.85rem',
                color: theme.muted,
              }}
            >
              {ui.articleQuoteAuthor}
            </footer>
          </blockquote>

          <h3
            style={{
              fontFamily: headingFontStack,
              fontSize: `${Math.max(Math.round(controls.headingSize * 0.62), 20)}px`,
              fontWeight: controls.headingWeight,
              lineHeight: Math.min(controls.headingLineHeight + 0.08, 1.4),
              letterSpacing: `${controls.headingLetterSpacing}em`,
              color: theme.heading,
              margin: '0.35rem 0 0',
              overflowWrap: 'anywhere',
            }}
          >
            {ui.articleSubhead}
          </h3>

          <p style={bodyStyle}>{ui.articleBodyTwo}</p>
        </div>
      </article>
    );
  }

  if (layout === 'landing') {
    const features = [
      { title: ui.featOneTitle, body: ui.featOneBody, icon: IconTypography },
      { title: ui.featTwoTitle, body: ui.featTwoBody, icon: IconContrast },
      { title: ui.featThreeTitle, body: ui.featThreeBody, icon: IconCode },
    ];

    return (
      <div style={canvasStyle}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', minWidth: 0 }}>
          {/* Minimal mock navigation bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              paddingBottom: '0.9rem',
              borderBottom: `1px solid ${theme.border}`,
              fontFamily: bodyFontStack,
            }}
          >
            <strong
              style={{
                fontFamily: headingFontStack,
                fontSize: '1.15rem',
                color: theme.heading,
              }}
            >
              {ui.landingBrand}
            </strong>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.85rem',
                fontSize: '0.9rem',
                color: theme.muted,
              }}
            >
              <span>{ui.landingNavDocs}</span>
              <span>{ui.landingNavPricing}</span>
              <span>{ui.landingNavBlog}</span>
              <span
                style={{
                  padding: '0.35rem 0.85rem',
                  borderRadius: 999,
                  background: theme.accent,
                  color: theme.accentText,
                  fontWeight: 600,
                  fontSize: '0.84rem',
                }}
              >
                {ui.landingNavCta}
              </span>
            </div>
          </div>

          {/* Hero center */}
          <div
            style={{
              maxWidth: `${controls.measureCh}ch`,
              marginInline: 'auto',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1rem',
              minWidth: 0,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.78rem',
                borderRadius: 999,
                background: theme.badgeBg,
                color: theme.accent,
                border: `1px solid ${theme.border}`,
                fontFamily: bodyFontStack,
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              <IconSparkles size={14} aria-hidden="true" />
              {ui.landingBadge}
            </span>

            <h2 style={headingStyle}>{headline}</h2>

            <p style={{ ...bodyStyle, color: theme.muted }}>{bodyCopy}</p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '0.7rem',
                paddingTop: '0.35rem',
                fontFamily: bodyFontStack,
              }}
            >
              <span
                style={{
                  padding: '0.68rem 1.35rem',
                  borderRadius: 8,
                  background: theme.accent,
                  color: theme.accentText,
                  fontWeight: 600,
                  fontSize: '0.95rem',
                }}
              >
                {ui.landingPrimaryCta}
              </span>
              <span
                style={{
                  padding: '0.68rem 1.35rem',
                  borderRadius: 8,
                  background: theme.surface,
                  color: theme.heading,
                  border: `1px solid ${theme.border}`,
                  fontWeight: 600,
                  fontSize: '0.95rem',
                }}
              >
                {ui.landingSecondaryCta}
              </span>
            </div>
          </div>

          {/* 3-column feature grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  style={{
                    background: theme.surface,
                    border: `1px solid ${theme.border}`,
                    borderRadius: 10,
                    padding: '1.15rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    minWidth: 0,
                  }}
                >
                  <span style={{ color: theme.accent, display: 'inline-flex' }}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3
                    style={{
                      fontFamily: headingFontStack,
                      fontSize: `${Math.max(Math.round(controls.headingSize * 0.44), 18)}px`,
                      fontWeight: controls.headingWeight,
                      lineHeight: 1.25,
                      color: theme.heading,
                      margin: 0,
                    }}
                  >
                    {feat.title}
                  </h3>
                  <p
                    style={{
                      ...bodyStyle,
                      fontSize: `${Math.max(controls.bodySize - 1, 13)}px`,
                      color: theme.muted,
                    }}
                  >
                    {feat.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // UI Card & Pricing Specimen
  const kpis = [
    { label: ui.kpiUsersLabel, value: '14,820', delta: '+12.4%' },
    { label: ui.kpiReadLabel, value: '04:38', delta: '+8.1%' },
    { label: ui.kpiBounceLabel, value: '28.5%', delta: '-4.2%' },
  ];

  const plans = [
    {
      name: ui.planStarter,
      price: '$0',
      desc: ui.planStarterDesc,
      cta: ui.planStarterCta,
      featured: false,
      features: [ui.planFeat1, ui.planFeat5],
    },
    {
      name: ui.planStudio,
      price: '$19',
      desc: ui.planStudioDesc,
      cta: ui.planStudioCta,
      featured: true,
      features: [ui.planFeat1, ui.planFeat2, ui.planFeat3, ui.planFeat4],
    },
    {
      name: ui.planTeam,
      price: '$59',
      desc: ui.planTeamDesc,
      cta: ui.planTeamCta,
      featured: false,
      features: [ui.planFeat2, ui.planFeat3, ui.planFeat5, ui.planFeat6],
    },
  ];

  return (
    <div style={canvasStyle}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.6rem', minWidth: 0 }}>
        {/* KPI cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              style={{
                background: theme.surface,
                border: `1px solid ${theme.border}`,
                borderRadius: 10,
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.28rem',
              }}
            >
              <span
                style={{
                  fontFamily: bodyFontStack,
                  fontSize: '0.82rem',
                  color: theme.muted,
                }}
              >
                {kpi.label}
              </span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <strong
                  style={{
                    fontFamily: headingFontStack,
                    fontSize: `${Math.max(Math.round(controls.headingSize * 0.62), 22)}px`,
                    fontWeight: controls.headingWeight,
                    color: theme.heading,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {kpi.value}
                </strong>
                <span
                  style={{
                    fontFamily: bodyFontStack,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: theme.accent,
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {kpi.delta}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Pricing header */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <h2
            style={{
              ...headingStyle,
              fontSize: `${Math.max(Math.round(controls.headingSize * 0.78), 24)}px`,
            }}
          >
            {ui.pricingHeading}
          </h2>
          <p
            style={{
              ...bodyStyle,
              maxWidth: `${controls.measureCh}ch`,
              marginInline: 'auto',
              color: theme.muted,
            }}
          >
            {ui.pricingSubhead}
          </p>
        </div>

        {/* 3-tier pricing cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.9rem',
            alignItems: 'stretch',
          }}
        >
          {plans.map((plan) => (
            <div
              key={plan.name}
              style={{
                background: theme.surface,
                border: plan.featured ? `2px solid ${theme.accent}` : `1px solid ${theme.border}`,
                borderRadius: 12,
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <h3
                  style={{
                    fontFamily: headingFontStack,
                    fontSize: `${Math.max(Math.round(controls.headingSize * 0.5), 19)}px`,
                    fontWeight: controls.headingWeight,
                    color: theme.heading,
                    margin: 0,
                  }}
                >
                  {plan.name}
                </h3>
                {plan.featured && (
                  <span
                    style={{
                      padding: '0.16rem 0.55rem',
                      borderRadius: 999,
                      background: theme.badgeBg,
                      color: theme.accent,
                      fontFamily: bodyFontStack,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                    }}
                  >
                    {ui.planPopularBadge}
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: '0.3rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <strong
                  style={{
                    fontFamily: headingFontStack,
                    fontSize: `${Math.max(Math.round(controls.headingSize * 0.72), 26)}px`,
                    fontWeight: controls.headingWeight,
                    color: theme.heading,
                    direction: 'ltr',
                  }}
                >
                  {plan.price}
                </strong>
                <span style={{ fontFamily: bodyFontStack, fontSize: '0.86rem', color: theme.muted }}>
                  {ui.perMonth}
                </span>
              </div>

              <p
                style={{
                  ...bodyStyle,
                  fontSize: `${Math.max(controls.bodySize - 1, 13)}px`,
                  color: theme.muted,
                }}
              >
                {plan.desc}
              </p>

              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  flex: 1,
                }}
              >
                {plan.features.map((feat) => (
                  <li
                    key={feat}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.45rem',
                      fontFamily: bodyFontStack,
                      fontSize: `${Math.max(controls.bodySize - 2, 13)}px`,
                      lineHeight: 1.45,
                      color: theme.body,
                    }}
                  >
                    <span style={{ color: theme.accent, flexShrink: 0, marginTop: 2 }}>
                      <IconCheck size={15} aria-hidden="true" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <span
                style={{
                  display: 'block',
                  textAlign: 'center',
                  padding: '0.62rem 1rem',
                  borderRadius: 8,
                  fontFamily: bodyFontStack,
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  background: plan.featured ? theme.accent : 'transparent',
                  color: plan.featured ? theme.accentText : theme.heading,
                  border: plan.featured ? `1px solid ${theme.accent}` : `1px solid ${theme.border}`,
                }}
              >
                {plan.cta}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [vibeFilter, setVibeFilter] = useState<PairingVibe | 'all'>('all');
  const [pairingId, setPairingId] = useState<string>(FONT_PAIRINGS[0].id);
  const [controls, setControls] = useState<TypographyControls>(() =>
    controlsFromPairing(FONT_PAIRINGS[0]),
  );
  const [themeId, setThemeId] = useState<ReadingThemeId>('light-paper');
  const [layout, setLayout] = useState<PreviewLayoutId>('article');
  const [codeFormat, setCodeFormat] = useState<CodeFormatId>('css-vars');
  const [sampleHeading, setSampleHeading] = useState<string>(ui.defaultSampleHeading);
  const [sampleBody, setSampleBody] = useState<string>(ui.defaultSampleBody);

  const visiblePairings = useMemo(() => filterPairingsByVibe(vibeFilter), [vibeFilter]);
  const selectedPairing = getPairingById(pairingId) ?? FONT_PAIRINGS[0];
  const safeControls = useMemo(() => sanitizeControls(controls), [controls]);
  const activeFonts = useMemo(
    () => resolveActiveFonts(selectedPairing, safeControls.swapped),
    [selectedPairing, safeControls.swapped],
  );
  const activeTheme = useMemo(() => getThemeById(themeId), [themeId]);

  const headingContrast = useMemo(
    () => evaluateWcagContrast(activeTheme.heading, activeTheme.bg),
    [activeTheme],
  );
  const bodyContrast = useMemo(
    () => evaluateWcagContrast(activeTheme.body, activeTheme.bg),
    [activeTheme],
  );
  const mutedContrast = useMemo(
    () => evaluateWcagContrast(activeTheme.muted, activeTheme.bg),
    [activeTheme],
  );

  const scaleRatio = useMemo(
    () => computeScaleRatio(safeControls.headingSize, safeControls.bodySize),
    [safeControls.headingSize, safeControls.bodySize],
  );

  const snippet = useMemo(
    () => formatCodeSnippet(selectedPairing, safeControls, activeTheme, codeFormat),
    [selectedPairing, safeControls, activeTheme, codeFormat],
  );

  const headingValidation = useMemo(
    () => validateSampleText(sampleHeading, BOUNDS.maxHeadingChars),
    [sampleHeading],
  );
  const bodyValidation = useMemo(
    () => validateSampleText(sampleBody, BOUNDS.maxBodyChars),
    [sampleBody],
  );

  const effectiveHeadline = headingValidation.ok ? headingValidation.value : ui.defaultSampleHeading;
  const effectiveBody = bodyValidation.ok ? bodyValidation.value : ui.defaultSampleBody;

  const hasSingleWeightFont =
    activeFonts.heading.weights.length === 1 || activeFonts.body.weights.length === 1;

  function handleSelectPairing(id: string) {
    const next = getPairingById(id);
    if (!next) return;
    setPairingId(next.id);
    setControls(controlsFromPairing(next, false));
  }

  function handleSwap() {
    setControls((prev) => ({ ...prev, swapped: !prev.swapped }));
  }

  function handleReset() {
    setVibeFilter('all');
    setPairingId(FONT_PAIRINGS[0].id);
    setControls(controlsFromPairing(FONT_PAIRINGS[0], false));
    setThemeId('light-paper');
    setLayout('article');
    setCodeFormat('css-vars');
    setSampleHeading(ui.defaultSampleHeading);
    setSampleBody(ui.defaultSampleBody);
  }

  return (
    <div className="stack" style={{ gap: '1.25rem', minWidth: 0 }}>
      {/* Pairing selector grid */}
      <section className="panel stack" style={{ gap: '1rem', minWidth: 0 }}>
        <div
          className="row"
          style={{
            gap: '0.65rem',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconTypography size={20} aria-hidden="true" />
            <strong style={{ fontSize: '1.05rem' }}>{ui.pairingsHeading}</strong>
          </span>
          <span className="meta" style={{ fontSize: '0.8rem' }}>
            {ui.offlineBadge}
          </span>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
          {VIBE_FILTERS.map((vibe) => (
            <button
              key={vibe}
              type="button"
              className={vibeFilter === vibe ? 'btn primary' : 'btn'}
              aria-pressed={vibeFilter === vibe}
              onClick={() => setVibeFilter(vibe)}
            >
              {getVibeLabel(ui, vibe)}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: '0.65rem',
          }}
        >
          {visiblePairings.map((pairing) => {
            const active = pairing.id === pairingId;
            return (
              <button
                key={pairing.id}
                type="button"
                className="btn"
                aria-pressed={active}
                onClick={() => handleSelectPairing(pairing.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.32rem',
                  padding: '0.8rem',
                  height: 'auto',
                  minWidth: 0,
                  borderColor: active ? 'var(--blue, #2563eb)' : undefined,
                  boxShadow: active ? '0 0 0 2px rgba(37, 99, 235, 0.2)' : undefined,
                }}
              >
                <span
                  className="row"
                  style={{
                    width: '100%',
                    justifyContent: 'space-between',
                    gap: '0.35rem',
                    alignItems: 'center',
                  }}
                >
                  <span className="meta" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                    {ui[pairing.archetypeKey]}
                  </span>
                  <span
                    className="meta"
                    style={{
                      fontSize: '0.68rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {getVibeLabel(ui, pairing.vibe)}
                  </span>
                </span>

                <span
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '0.5rem',
                    width: '100%',
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontFamily: pairing.heading.fallbackStack,
                      fontSize: '1.65rem',
                      fontWeight: pairing.heading.defaultWeight,
                      lineHeight: 1.05,
                      flexShrink: 0,
                    }}
                  >
                    {ui.cardSampleAa}
                  </span>
                  <span
                    style={{
                      fontFamily: pairing.body.fallbackStack,
                      fontSize: '0.78rem',
                      fontWeight: 400,
                      lineHeight: 1.28,
                      opacity: 0.85,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {ui.cardSampleLine}
                  </span>
                </span>

                <strong
                  style={{
                    fontSize: '0.86rem',
                    lineHeight: 1.25,
                    direction: 'ltr',
                    textAlign: 'start',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {pairing.label}
                </strong>
                <span
                  className="meta"
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 400,
                    lineHeight: 1.32,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {ui[pairing.noteKey]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Controls + Contrast & Code Export */}
      <div className="split">
        <section className="panel stack" style={{ gap: '0.9rem', minWidth: 0 }}>
          <div
            className="row"
            style={{
              gap: '0.5rem',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden="true" />
              <strong style={{ fontSize: '1.05rem' }}>{ui.controlsHeading}</strong>
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className={safeControls.swapped ? 'btn primary' : 'btn'}
              aria-pressed={safeControls.swapped}
              onClick={handleSwap}
            >
              <IconArrowsExchange size={18} aria-hidden="true" />
              {ui.swapFonts}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={18} aria-hidden="true" />
              {common.reset}
            </button>
          </div>

          {safeControls.swapped && (
            <p className="meta" role="status" style={{ margin: 0, fontWeight: 600 }}>
              {ui.swappedNotice}
            </p>
          )}

          {/* Heading controls */}
          <div
            className="stack"
            style={{
              gap: '0.55rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.2))',
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.4rem' }}>
              <strong className="meta">{ui.headingRoleLabel}</strong>
              <span className="meta" style={{ direction: 'ltr', fontWeight: 600 }}>
                {activeFonts.heading.family} ({getCategoryLabel(ui, activeFonts.heading.category)})
              </span>
            </div>

            <div className="pair">
              <Range
                label={ui.headingSizeLabel}
                value={safeControls.headingSize}
                min={BOUNDS.headingSize.min}
                max={BOUNDS.headingSize.max}
                step={BOUNDS.headingSize.step}
                unit={ui.unitPx}
                onChange={(v) => setControls((prev) => ({ ...prev, headingSize: v }))}
              />
              <label>
                {ui.headingWeightLabel}
                <select
                  value={safeControls.headingWeight}
                  onChange={(e) =>
                    setControls((prev) => ({ ...prev, headingWeight: Number(e.target.value) }))
                  }
                >
                  {FONT_WEIGHT_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.lineHeightLabel}
                value={safeControls.headingLineHeight}
                min={BOUNDS.headingLineHeight.min}
                max={BOUNDS.headingLineHeight.max}
                step={BOUNDS.headingLineHeight.step}
                onChange={(v) => setControls((prev) => ({ ...prev, headingLineHeight: v }))}
              />
              <Range
                label={ui.letterSpacingLabel}
                value={safeControls.headingLetterSpacing}
                min={BOUNDS.headingLetterSpacing.min}
                max={BOUNDS.headingLetterSpacing.max}
                step={BOUNDS.headingLetterSpacing.step}
                unit={ui.unitEm}
                onChange={(v) => setControls((prev) => ({ ...prev, headingLetterSpacing: v }))}
              />
            </div>
          </div>

          {/* Body controls */}
          <div
            className="stack"
            style={{
              gap: '0.55rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.2))',
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.4rem' }}>
              <strong className="meta">{ui.bodyRoleLabel}</strong>
              <span className="meta" style={{ direction: 'ltr', fontWeight: 600 }}>
                {activeFonts.body.family} ({getCategoryLabel(ui, activeFonts.body.category)})
              </span>
            </div>

            <div className="pair">
              <Range
                label={ui.bodySizeLabel}
                value={safeControls.bodySize}
                min={BOUNDS.bodySize.min}
                max={BOUNDS.bodySize.max}
                step={BOUNDS.bodySize.step}
                unit={ui.unitPx}
                onChange={(v) => setControls((prev) => ({ ...prev, bodySize: v }))}
              />
              <label>
                {ui.bodyWeightLabel}
                <select
                  value={safeControls.bodyWeight}
                  onChange={(e) =>
                    setControls((prev) => ({ ...prev, bodyWeight: Number(e.target.value) }))
                  }
                >
                  {FONT_WEIGHT_OPTIONS.filter((w) => w <= BOUNDS.bodyWeight.max).map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.lineHeightLabel}
                value={safeControls.bodyLineHeight}
                min={BOUNDS.bodyLineHeight.min}
                max={BOUNDS.bodyLineHeight.max}
                step={BOUNDS.bodyLineHeight.step}
                onChange={(v) => setControls((prev) => ({ ...prev, bodyLineHeight: v }))}
              />
              <Range
                label={ui.letterSpacingLabel}
                value={safeControls.bodyLetterSpacing}
                min={BOUNDS.bodyLetterSpacing.min}
                max={BOUNDS.bodyLetterSpacing.max}
                step={BOUNDS.bodyLetterSpacing.step}
                unit={ui.unitEm}
                onChange={(v) => setControls((prev) => ({ ...prev, bodyLetterSpacing: v }))}
              />
            </div>

            <Range
              label={ui.measureLabel}
              value={safeControls.measureCh}
              min={BOUNDS.measureCh.min}
              max={BOUNDS.measureCh.max}
              step={BOUNDS.measureCh.step}
              unit={ui.unitCh}
              onChange={(v) => setControls((prev) => ({ ...prev, measureCh: v }))}
            />
          </div>

          {/* Reading themes */}
          <div
            className="stack"
            style={{
              gap: '0.5rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.2))',
            }}
          >
            <strong className="meta">{ui.themesHeading}</strong>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {READING_THEMES.map((theme) => {
                const active = theme.id === themeId;
                const ThemeIcon = theme.isDark ? IconMoon : IconSun;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => setThemeId(theme.id)}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        background: theme.bg,
                        border: `2px solid ${theme.accent}`,
                        flexShrink: 0,
                      }}
                    />
                    <ThemeIcon size={15} aria-hidden="true" />
                    {ui[theme.labelKey]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable text inputs */}
          <div
            className="stack"
            style={{
              gap: '0.55rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.2))',
            }}
          >
            <label className="stack" style={{ gap: '0.3rem' }}>
              {ui.sampleHeadingLabel}
              <input
                type="text"
                value={sampleHeading}
                placeholder={ui.sampleHeadingPlaceholder}
                onChange={(e) => setSampleHeading(e.target.value)}
              />
            </label>
            {!headingValidation.ok && (
              <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, margin: 0, fontSize: '0.85rem' }}>
                {headingValidation.error === 'empty' ? ui.errHeadingEmpty : ui.errHeadingTooLong}
              </p>
            )}

            <label className="stack" style={{ gap: '0.3rem' }}>
              {ui.sampleBodyLabel}
              <textarea
                rows={3}
                value={sampleBody}
                placeholder={ui.sampleBodyPlaceholder}
                onChange={(e) => setSampleBody(e.target.value)}
              />
            </label>
            {!bodyValidation.ok && (
              <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, margin: 0, fontSize: '0.85rem' }}>
                {bodyValidation.error === 'empty' ? ui.errBodyEmpty : ui.errBodyTooLong}
              </p>
            )}
          </div>
        </section>

        {/* Inspector & Code export */}
        <section className="panel stack" style={{ gap: '0.95rem', minWidth: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconContrast size={19} aria-hidden="true" />
            <strong style={{ fontSize: '1.05rem' }}>{ui.inspectorHeading}</strong>
          </span>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statScaleRatio}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {scaleRatio.toFixed(2)}×
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statMeasure}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {safeControls.measureCh}
                {ui.unitCh}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTheme}</span>
              <strong style={{ fontSize: '0.95rem' }}>{ui[activeTheme.labelKey]}</strong>
            </div>
          </div>

          {/* Contrast table */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <strong className="meta">{ui.contrastHeading}</strong>
            <div className="table-scroll">
              <table style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>{ui.colRole}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colRatio}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colGrade}</th>
                  </tr>
                </thead>
                <tbody>
                  <ContrastRow
                    label={ui.roleHeadingBg}
                    fgHex={activeTheme.heading}
                    bgHex={activeTheme.bg}
                    result={headingContrast}
                    ui={ui}
                  />
                  <ContrastRow
                    label={ui.roleBodyBg}
                    fgHex={activeTheme.body}
                    bgHex={activeTheme.bg}
                    result={bodyContrast}
                    ui={ui}
                  />
                  <ContrastRow
                    label={ui.roleMutedBg}
                    fgHex={activeTheme.muted}
                    bgHex={activeTheme.bg}
                    result={mutedContrast}
                    ui={ui}
                  />
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.45 }}>
              {ui.contrastExplain}
            </p>
          </div>

          {hasSingleWeightFont && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.4rem',
                fontSize: '0.82rem',
                padding: '0.55rem 0.7rem',
                borderRadius: 8,
                border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
              }}
            >
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{ui.singleWeightNote}</span>
            </p>
          )}

          {/* Code export tabs */}
          <div
            className="stack"
            style={{
              gap: '0.55rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.2))',
            }}
          >
            <strong className="meta">{ui.exportHeading}</strong>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {CODE_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={codeFormat === fmt ? 'btn primary' : 'btn'}
                  aria-pressed={codeFormat === fmt}
                  onClick={() => setCodeFormat(fmt)}
                >
                  {getCodeFormatLabel(ui, fmt)}
                </button>
              ))}
            </div>

            <pre
              className="output"
              style={{
                margin: 0,
                direction: 'ltr',
                textAlign: 'left',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                fontSize: '0.82rem',
                lineHeight: 1.5,
              }}
            >
              <code>{snippet}</code>
            </pre>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <Copy common={common} text={snippet}>
                {ui.copySnippet}
              </Copy>
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.embedOfflineNote}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Live Preview Studio */}
      <section className="panel stack" style={{ gap: '0.9rem', minWidth: 0 }}>
        <div
          className="row"
          style={{
            gap: '0.65rem',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconLayoutGrid size={19} aria-hidden="true" />
            <strong style={{ fontSize: '1.05rem' }}>{ui.previewHeading}</strong>
          </span>

          <div
            role="tablist"
            aria-label={ui.previewHeading}
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.4rem' }}
          >
            {PREVIEW_LAYOUTS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={layout === id}
                className={layout === id ? 'btn primary' : 'btn'}
                onClick={() => setLayout(id)}
              >
                {getLayoutLabel(ui, id)}
              </button>
            ))}
          </div>
        </div>

        <PreviewCanvas
          lang={lang}
          layout={layout}
          theme={activeTheme}
          ui={ui}
          headingFontStack={activeFonts.heading.fallbackStack}
          bodyFontStack={activeFonts.body.fallbackStack}
          controls={safeControls}
          headline={effectiveHeadline}
          bodyCopy={effectiveBody}
        />
      </section>
    </div>
  );
}
