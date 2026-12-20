import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconFlag,
  IconMaximize,
  IconMinimize,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  buildJsonReport,
  buildMarkdownReport,
  byteToHex,
  CMY_BARS,
  CONTRAST_RAMP_BLACK_STEPS,
  CONTRAST_RAMP_FULL_STEPS,
  CONTRAST_RAMP_WHITE_STEPS,
  createDefectEntry,
  DEFECT_SEVERITIES,
  DEFECT_TYPES,
  evaluateQa,
  formatAspectRatio,
  getPatternById,
  getPatternIndex,
  GRAY_UNIFORMITY_STEPS,
  isDefectSeverity,
  isDefectType,
  isPanelZone,
  isPatternId,
  MAX_DEFECTS,
  MAX_MODEL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REFRESH_LENGTH,
  MAX_RESOLUTION_LENGTH,
  PANEL_ZONES,
  PATTERN_COUNT,
  stepPattern,
  TEST_PATTERNS,
  WHITE_BALANCE_STOPS,
  type DefectEntry,
  type DefectErrorCode,
  type DefectSeverity,
  type DefectType,
  type PanelZone,
  type PatternCategory,
  type PatternId,
  type QaGrade,
  type QaReasonCode,
  type QaReportLabels,
  type TestPattern,
} from './patterns';

type CategoryFilter = 'all' | PatternCategory;
type GrayStepChoice = 'all' | '5' | '15' | '25' | '50';
type CheckerSize = 1 | 2 | 4;
type ReportFormat = 'markdown' | 'json';

type ScreenMetrics = {
  width: number;
  height: number;
  dpr: number;
  aspect: string;
};

const ZONE_LABEL_KEYS: Readonly<Record<PanelZone, string>> = {
  TL: 'zoneTL',
  TC: 'zoneTC',
  TR: 'zoneTR',
  ML: 'zoneML',
  C: 'zoneC',
  MR: 'zoneMR',
  BL: 'zoneBL',
  BC: 'zoneBC',
  BR: 'zoneBR',
};

const TYPE_LABEL_KEYS: Readonly<Record<DefectType, string>> = {
  dead: 'typeDead',
  'stuck-red': 'typeStuckRed',
  'stuck-green': 'typeStuckGreen',
  'stuck-blue': 'typeStuckBlue',
  bleed: 'typeBleed',
  tint: 'typeTint',
};

const SEVERITY_LABEL_KEYS: Readonly<Record<DefectSeverity, string>> = {
  minor: 'sevMinor',
  moderate: 'sevModerate',
  severe: 'sevSevere',
};

const REASON_LABEL_KEYS: Readonly<Record<QaReasonCode, string>> = {
  'no-defects': 'reasonNoDefects',
  'severe-defect': 'reasonSevereDefect',
  'dead-pixel-center': 'reasonDeadPixelCenter',
  'dead-pixel-limit': 'reasonDeadPixelLimit',
  'stuck-pixel-limit': 'reasonStuckPixelLimit',
  'minor-stuck-or-bleed': 'reasonMinorStuckOrBleed',
  'dead-pixel-offcenter': 'reasonDeadPixelOffcenter',
  'bleed-or-tint-moderate': 'reasonBleedOrTintModerate',
};

const ERROR_LABEL_KEYS: Readonly<Record<DefectErrorCode, string>> = {
  limit: 'errorLimit',
  type: 'errorType',
  zone: 'errorZone',
  severity: 'errorSeverity',
  pattern: 'errorPattern',
};

function checkerboardStyle(sizePx: CheckerSize): CSSProperties {
  const tile = sizePx * 2;
  return {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    backgroundImage: 'repeating-conic-gradient(#000000 0% 25%, #FFFFFF 0% 50%)',
    backgroundSize: `${tile}px ${tile}px`,
    imageRendering: 'pixelated',
  };
}

function PatternSurface({
  pattern,
  grayStep,
  checkerSize,
  showLabels,
  isFullscreen,
  ui,
}: {
  pattern: TestPattern;
  grayStep: GrayStepChoice;
  checkerSize: CheckerSize;
  showLabels: boolean;
  isFullscreen: boolean;
  ui: Record<string, string>;
}) {
  if (pattern.kind === 'solid') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: pattern.hex ?? '#000000',
        }}
      />
    );
  }

  if (pattern.kind === 'gray-steps') {
    const selectedStep = GRAY_UNIFORMITY_STEPS.find((step) => step.id === grayStep);
    if (selectedStep) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: selectedStep.hex,
            position: 'relative',
          }}
        >
          {showLabels && (
            <span
              dir="ltr"
              style={{
                position: 'absolute',
                top: '0.75rem',
                insetInlineStart: '0.75rem',
                padding: '0.2rem 0.5rem',
                borderRadius: '0.35rem',
                fontSize: isFullscreen ? '0.9rem' : '0.75rem',
                fontFamily: 'monospace',
                backgroundColor: 'rgba(0,0,0,0.55)',
                color: '#F8FAFC',
              }}
            >
              {selectedStep.percent}% · {selectedStep.hex}
            </span>
          )}
        </div>
      );
    }

    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          width: '100%',
          height: '100%',
        }}
      >
        {GRAY_UNIFORMITY_STEPS.map((step) => (
          <div
            key={step.id}
            style={{
              backgroundColor: step.hex,
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              paddingTop: isFullscreen ? '1rem' : '0.4rem',
            }}
          >
            {showLabels && (
              <span
                dir="ltr"
                style={{
                  fontSize: isFullscreen ? '0.88rem' : '0.7rem',
                  fontFamily: 'monospace',
                  color: step.percent <= 15 ? '#CBD5E1' : '#0F172A',
                  backgroundColor:
                    step.percent <= 15 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)',
                  padding: '0.1rem 0.4rem',
                  borderRadius: '0.25rem',
                }}
              >
                {step.percent}%
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (pattern.kind === 'gradient') {
    const bands: { key: string; label: string; bg: string }[] = [
      {
        key: 'gray',
        label: ui.gradientGray,
        bg: 'linear-gradient(to right, #000000 0%, #FFFFFF 100%)',
      },
      {
        key: 'red',
        label: ui.gradientRed,
        bg: 'linear-gradient(to right, #000000 0%, #FF0000 100%)',
      },
      {
        key: 'green',
        label: ui.gradientGreen,
        bg: 'linear-gradient(to right, #000000 0%, #00FF00 100%)',
      },
      {
        key: 'blue',
        label: ui.gradientBlue,
        bg: 'linear-gradient(to right, #000000 0%, #0000FF 100%)',
      },
    ];
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 4fr) minmax(0, 1fr)',
          width: '100%',
          height: '100%',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
            width: '100%',
            height: '100%',
          }}
        >
          {bands.map((band) => (
            <div key={band.key} style={{ backgroundImage: band.bg, position: 'relative' }}>
              {showLabels && (
                <span
                  style={{
                    position: 'absolute',
                    top: '50%',
                    insetInlineStart: '0.6rem',
                    transform: 'translateY(-50%)',
                    fontSize: isFullscreen ? '0.82rem' : '0.68rem',
                    color: '#F8FAFC',
                    textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                    fontWeight: 600,
                  }}
                >
                  {band.label}
                </span>
              )}
            </div>
          ))}
        </div>
        <div
          style={{
            backgroundImage: 'linear-gradient(to bottom, #FFFFFF 0%, #000000 100%)',
            position: 'relative',
          }}
        >
          {showLabels && (
            <span
              style={{
                position: 'absolute',
                top: '0.5rem',
                insetInlineEnd: '0.5rem',
                fontSize: isFullscreen ? '0.78rem' : '0.62rem',
                color: '#0F172A',
                backgroundColor: 'rgba(255,255,255,0.65)',
                padding: '0.1rem 0.35rem',
                borderRadius: '0.25rem',
              }}
            >
              {ui.gradientVertical}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (pattern.kind === 'checkerboard') {
    return <div style={checkerboardStyle(checkerSize)} />;
  }

  if (pattern.kind === 'alignment-grid') {
    const lineColor = 'rgba(226, 232, 240, 0.38)';
    const accentColor = '#38BDF8';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#0B1120',
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box',
          border: '1px solid #FFFFFF',
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 1200 675"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          {/* Minor 12x9 grid */}
          {Array.from({ length: 11 }, (_, idx) => {
            const x = ((idx + 1) * 1200) / 12;
            const isThird = (idx + 1) % 4 === 0;
            return (
              <line
                key={`vx-${idx}`}
                x1={x}
                y1={0}
                x2={x}
                y2={675}
                stroke={isThird ? accentColor : lineColor}
                strokeWidth={isThird ? 1.5 : 1}
              />
            );
          })}
          {Array.from({ length: 8 }, (_, idx) => {
            const y = ((idx + 1) * 675) / 9;
            const isThird = (idx + 1) % 3 === 0;
            return (
              <line
                key={`hy-${idx}`}
                x1={0}
                y1={y}
                x2={1200}
                y2={y}
                stroke={isThird ? accentColor : lineColor}
                strokeWidth={isThird ? 1.5 : 1}
              />
            );
          })}
          {/* Diagonals */}
          <line x1={0} y1={0} x2={1200} y2={675} stroke="rgba(56,189,248,0.3)" strokeWidth={1} />
          <line x1={1200} y1={0} x2={0} y2={675} stroke="rgba(56,189,248,0.3)" strokeWidth={1} />
          {/* Inner 90% safe margin */}
          <rect
            x={60}
            y={34}
            width={1080}
            height={607}
            fill="none"
            stroke="rgba(250,204,21,0.6)"
            strokeWidth={1.5}
            strokeDasharray="8 6"
          />
          {/* Corner targets */}
          <circle cx={42} cy={42} r={22} fill="none" stroke="#FFFFFF" strokeWidth={1.5} />
          <circle cx={1158} cy={42} r={22} fill="none" stroke="#FFFFFF" strokeWidth={1.5} />
          <circle cx={42} cy={633} r={22} fill="none" stroke="#FFFFFF" strokeWidth={1.5} />
          <circle cx={1158} cy={633} r={22} fill="none" stroke="#FFFFFF" strokeWidth={1.5} />
        </svg>
        {/* True-aspect center circle overlay (never stretched by aspect ratio) */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: isFullscreen ? '24vmin' : '4.5rem',
            height: isFullscreen ? '24vmin' : '4.5rem',
            borderRadius: '50%',
            border: '2px solid #FFFFFF',
            boxShadow: 'inset 0 0 0 18% transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: '55%',
              height: '55%',
              borderRadius: '50%',
              border: '1.5px solid #38BDF8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                width: '0.45rem',
                height: '0.45rem',
                borderRadius: '50%',
                backgroundColor: '#FACC15',
              }}
            />
          </div>
        </div>
        {showLabels && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gridTemplateRows: 'repeat(3, 1fr)',
              pointerEvents: 'none',
            }}
          >
            {PANEL_ZONES.map((zone) => (
              <div
                key={zone}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                  padding: isFullscreen ? '0.6rem 0.75rem' : '0.2rem 0.3rem',
                }}
              >
                <span
                  dir="ltr"
                  style={{
                    fontFamily: 'monospace',
                    fontSize: isFullscreen ? '0.82rem' : '0.62rem',
                    color: '#38BDF8',
                    backgroundColor: 'rgba(11,17,32,0.72)',
                    padding: '0.08rem 0.3rem',
                    borderRadius: '0.2rem',
                  }}
                >
                  {zone}
                </span>
              </div>
            ))}
          </div>
        )}
        {showLabels && isFullscreen && (
          <span
            style={{
              position: 'absolute',
              bottom: '4.5rem',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '0.82rem',
              color: '#E2E8F0',
              backgroundColor: 'rgba(11,17,32,0.82)',
              padding: '0.2rem 0.6rem',
              borderRadius: '0.35rem',
              whiteSpace: 'nowrap',
            }}
          >
            {ui.gridEdgeNote}
          </span>
        )}
      </div>
    );
  }

  if (pattern.kind === 'contrast-ramp') {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateRows: '1fr 1.2fr 1fr',
          width: '100%',
          height: '100%',
          backgroundColor: '#000000',
        }}
      >
        {/* Near-black band */}
        <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#000000' }}>
          {showLabels && isFullscreen && (
            <span
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                color: '#CBD5E1',
                backgroundColor: '#050505',
              }}
            >
              {ui.contrastNearBlack}
            </span>
          )}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${CONTRAST_RAMP_BLACK_STEPS.length}, minmax(0, 1fr))`,
            }}
          >
            {CONTRAST_RAMP_BLACK_STEPS.map((val) => (
              <div
                key={`b-${val}`}
                style={{
                  backgroundColor: byteToHex(val),
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  paddingBottom: isFullscreen ? '0.6rem' : '0.15rem',
                }}
              >
                {showLabels && (
                  <span
                    dir="ltr"
                    style={{
                      fontFamily: 'monospace',
                      fontSize: isFullscreen ? '0.78rem' : '0.52rem',
                      color: '#94A3B8',
                    }}
                  >
                    {val}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Full 16-step band */}
        <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#111111' }}>
          {showLabels && isFullscreen && (
            <span
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                color: '#E2E8F0',
                backgroundColor: '#171717',
              }}
            >
              {ui.contrastFullRamp}
            </span>
          )}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${CONTRAST_RAMP_FULL_STEPS.length}, minmax(0, 1fr))`,
            }}
          >
            {CONTRAST_RAMP_FULL_STEPS.map((val) => (
              <div
                key={`f-${val}`}
                style={{
                  backgroundColor: byteToHex(val),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {showLabels && isFullscreen && (
                  <span
                    dir="ltr"
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '0.7rem',
                      color: val < 128 ? '#F8FAFC' : '#0F172A',
                    }}
                  >
                    {val}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Near-white band */}
        <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF' }}>
          {showLabels && isFullscreen && (
            <span
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                color: '#1E293B',
                backgroundColor: '#F8FAFC',
              }}
            >
              {ui.contrastNearWhite}
            </span>
          )}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${CONTRAST_RAMP_WHITE_STEPS.length}, minmax(0, 1fr))`,
            }}
          >
            {CONTRAST_RAMP_WHITE_STEPS.map((val) => (
              <div
                key={`w-${val}`}
                style={{
                  backgroundColor: byteToHex(val),
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                  paddingTop: isFullscreen ? '0.6rem' : '0.15rem',
                }}
              >
                {showLabels && (
                  <span
                    dir="ltr"
                    style={{
                      fontFamily: 'monospace',
                      fontSize: isFullscreen ? '0.78rem' : '0.52rem',
                      color: '#475569',
                    }}
                  >
                    {val}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (pattern.kind === 'white-balance') {
    const labelMap: Readonly<Record<'warm' | 'neutral' | 'cool', string>> = {
      warm: ui.wbWarm,
      neutral: ui.wbNeutral,
      cool: ui.wbCool,
    };
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          width: '100%',
          height: '100%',
        }}
      >
        {WHITE_BALANCE_STOPS.map((stop) => (
          <div
            key={stop.id}
            style={{
              backgroundColor: stop.hex,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: isFullscreen ? '1.25rem 0.75rem' : '0.45rem 0.25rem',
            }}
          >
            {showLabels && (
              <span
                style={{
                  fontSize: isFullscreen ? '0.92rem' : '0.65rem',
                  fontWeight: 600,
                  color: '#1E293B',
                  backgroundColor: 'rgba(255,255,255,0.6)',
                  padding: '0.15rem 0.45rem',
                  borderRadius: '0.25rem',
                  textAlign: 'center',
                }}
              >
                {labelMap[stop.id]}
              </span>
            )}
            {showLabels && (
              <span
                dir="ltr"
                style={{
                  fontFamily: 'monospace',
                  fontSize: isFullscreen ? '0.82rem' : '0.58rem',
                  color: '#334155',
                }}
              >
                {stop.hex}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  // chroma-cmy
  const cmyLabels: Readonly<Record<'cyan' | 'magenta' | 'yellow', string>> = {
    cyan: ui.chromaCyan,
    magenta: ui.chromaMagenta,
    yellow: ui.chromaYellow,
  };
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: '1fr 1fr',
        width: '100%',
        height: '100%',
        backgroundColor: '#000000',
      }}
    >
      {/* CMY sub-pixel pair bars */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          width: '100%',
          height: '100%',
        }}
      >
        {CMY_BARS.map((bar) => (
          <div
            key={bar.id}
            style={{
              backgroundColor: bar.hex,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.25rem',
            }}
          >
            {showLabels && (
              <span
                style={{
                  fontSize: isFullscreen ? '0.9rem' : '0.62rem',
                  fontWeight: 700,
                  color: '#0F172A',
                  backgroundColor: 'rgba(255,255,255,0.68)',
                  padding: '0.12rem 0.45rem',
                  borderRadius: '0.25rem',
                  textAlign: 'center',
                }}
              >
                {cmyLabels[bar.id]}
              </span>
            )}
          </div>
        ))}
      </div>
      {/* Chroma 4:4:4 crisp text & 1px line strips */}
      <div
        style={{
          display: 'grid',
          gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
          width: '100%',
          height: '100%',
        }}
      >
        <div
          style={{
            backgroundColor: '#0000FF',
            color: '#FF0000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isFullscreen ? '0 1.25rem' : '0 0.4rem',
            gap: '0.5rem',
          }}
        >
          <span
            style={{
              fontWeight: 700,
              fontSize: isFullscreen ? '1.25rem' : '0.68rem',
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {ui.chromaSampleText}
          </span>
          {showLabels && isFullscreen && (
            <span style={{ fontSize: '0.82rem', color: '#FFFFFF', whiteSpace: 'nowrap' }}>
              {ui.chromaROnB}
            </span>
          )}
        </div>
        <div
          style={{
            backgroundColor: '#FF00FF',
            color: '#00FF00',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isFullscreen ? '0 1.25rem' : '0 0.4rem',
            gap: '0.5rem',
          }}
        >
          <span
            style={{
              fontWeight: 700,
              fontSize: isFullscreen ? '1.25rem' : '0.68rem',
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {ui.chromaSampleText}
          </span>
          {showLabels && isFullscreen && (
            <span style={{ fontSize: '0.82rem', color: '#0F172A', whiteSpace: 'nowrap' }}>
              {ui.chromaGOnM}
            </span>
          )}
        </div>
        <div
          style={{
            backgroundColor: '#000000',
            display: 'grid',
            gridTemplateColumns: '1.5fr 1fr',
            alignItems: 'center',
            paddingInline: isFullscreen ? '1.25rem' : '0.4rem',
            gap: '0.75rem',
          }}
        >
          <span
            style={{
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: isFullscreen ? '1.2rem' : '0.66rem',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {ui.chromaSampleText}
          </span>
          <div
            aria-hidden="true"
            style={{
              width: '100%',
              height: '62%',
              backgroundImage:
                'repeating-linear-gradient(to right, #FFFFFF 0px, #FFFFFF 1px, #000000 1px, #000000 2px)',
              imageRendering: 'pixelated',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [activeId, setActiveId] = useState<PatternId>('black');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [inspectedIds, setInspectedIds] = useState<ReadonlySet<PatternId>>(
    () => new Set<PatternId>(),
  );
  const [grayStep, setGrayStep] = useState<GrayStepChoice>('all');
  const [checkerSize, setCheckerSize] = useState<CheckerSize>(1);
  const [showLabels, setShowLabels] = useState(true);
  const [autoHideHud, setAutoHideHud] = useState(true);
  const [clickToAdvance, setClickToAdvance] = useState(true);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const defectSectionRef = useRef<HTMLDivElement | null>(null);

  // Detected display metrics (client-side only)
  const [screenMetrics, setScreenMetrics] = useState<ScreenMetrics | null>(null);

  // Defect logging state
  const [defects, setDefects] = useState<DefectEntry[]>([]);
  const [draftType, setDraftType] = useState<DefectType>('dead');
  const [draftZone, setDraftZone] = useState<PanelZone>('C');
  const [draftSeverity, setDraftSeverity] = useState<DefectSeverity>('minor');
  const [draftPatternId, setDraftPatternId] = useState<PatternId>('black');
  const [draftNote, setDraftNote] = useState('');
  const [formError, setFormError] = useState('');
  const nextDefectIdRef = useRef(1);

  // Report state
  const [monitorModel, setMonitorModel] = useState('');
  const [resolutionInput, setResolutionInput] = useState('');
  const [refreshNote, setRefreshNote] = useState('');
  const [reportFormat, setReportFormat] = useState<ReportFormat>('markdown');
  const [reportDateIso, setReportDateIso] = useState('');

  useEffect(() => {
    const updateMetrics = () => {
      const w = window.screen?.width ?? window.innerWidth;
      const h = window.screen?.height ?? window.innerHeight;
      const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
      setScreenMetrics({
        width: w,
        height: h,
        dpr,
        aspect: formatAspectRatio(w, h),
      });
    };
    updateMetrics();
    setReportDateIso(new Date().toISOString().slice(0, 10));
    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, []);

  const activePattern = useMemo(() => getPatternById(activeId), [activeId]);
  const activeIndex = useMemo(() => getPatternIndex(activeId), [activeId]);

  const markInspected = useCallback((id: PatternId) => {
    setInspectedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set<PatternId>(prev);
      next.add(id);
      return next;
    });
  }, []);

  const selectPattern = useCallback(
    (id: PatternId, syncDraftPattern = true) => {
      setActiveId(id);
      if (syncDraftPattern) setDraftPatternId(id);
    },
    [],
  );

  const stepActive = useCallback(
    (delta: number) => {
      setActiveId((prevId) => {
        const next = stepPattern(prevId, delta);
        setDraftPatternId(next.id);
        markInspected(next.id);
        return next.id;
      });
    },
    [markInspected],
  );

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHudHide = useCallback(() => {
    clearHideTimer();
    if (!autoHideHud) return;
    hideTimerRef.current = setTimeout(() => {
      setHudVisible(false);
    }, 2500);
  }, [autoHideHud, clearHideTimer]);

  const wakeHud = useCallback(() => {
    setHudVisible(true);
    scheduleHudHide();
  }, [scheduleHudHide]);

  const exitFullscreen = useCallback(() => {
    clearHideTimer();
    setIsFullscreen(false);
    setHudVisible(true);
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        // Ignore exit rejections
      });
    }
  }, [clearHideTimer]);

  const enterFullscreen = useCallback(
    (targetId?: PatternId) => {
      const idToOpen = targetId ?? activeId;
      selectPattern(idToOpen, true);
      markInspected(idToOpen);
      setIsFullscreen(true);
      setHudVisible(true);
      // Defer requestFullscreen until overlay element renders
      setTimeout(() => {
        const el = overlayRef.current;
        if (!el) return;
        el.focus({ preventScroll: true });
        if (typeof el.requestFullscreen === 'function') {
          void el.requestFullscreen().catch(() => {
            // Pure CSS fixed overlay fallback stays active
          });
        }
        scheduleHudHide();
      }, 20);
    },
    [activeId, markInspected, scheduleHudHide, selectPattern],
  );

  // Listen to browser fullscreen exit (e.g., native Esc key)
  const usedNativeFsRef = useRef(false);
  useEffect(() => {
    if (!isFullscreen) {
      usedNativeFsRef.current = false;
      return;
    }
    const onFsChange = () => {
      if (document.fullscreenElement) {
        usedNativeFsRef.current = true;
      } else if (usedNativeFsRef.current) {
        usedNativeFsRef.current = false;
        clearHideTimer();
        setIsFullscreen(false);
        setHudVisible(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [clearHideTimer, isFullscreen]);

  // Body scroll lock & keyboard controls during fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exitFullscreen();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepActive(1);
        wakeHud();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepActive(-1);
        wakeHud();
        return;
      }
      if (e.key === ' ') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName ?? '';
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        stepActive(1);
        wakeHud();
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        clearHideTimer();
        setHudVisible((prev) => !prev);
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const target = TEST_PATTERNS[idx];
        if (target) {
          e.preventDefault();
          selectPattern(target.id, true);
          markInspected(target.id);
          wakeHud();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      clearHideTimer();
    };
  }, [clearHideTimer, exitFullscreen, isFullscreen, markInspected, selectPattern, stepActive, wakeHud]);

  const filteredPatterns = useMemo(() => {
    if (filter === 'all') return TEST_PATTERNS;
    return TEST_PATTERNS.filter((p) => p.category === filter);
  }, [filter]);

  const evaluation = useMemo(() => evaluateQa(defects), [defects]);

  const zoneLabel = (zone: PanelZone): string => ui[ZONE_LABEL_KEYS[zone]] ?? zone;
  const typeLabel = (type: DefectType): string => ui[TYPE_LABEL_KEYS[type]] ?? type;
  const severityLabel = (sev: DefectSeverity): string => ui[SEVERITY_LABEL_KEYS[sev]] ?? sev;
  const gradeText = (grade: QaGrade): string => {
    if (grade === 'pass') return ui.gradePass;
    if (grade === 'review') return ui.gradeReview;
    return ui.gradeFail;
  };

  const detectedResString = screenMetrics
    ? `${screenMetrics.width} × ${screenMetrics.height}`
    : '';

  const reportLabels = useMemo<QaReportLabels>(() => {
    const patternLabels = {} as Record<PatternId, string>;
    for (const p of TEST_PATTERNS) {
      patternLabels[p.id] = ui[p.nameKey] ?? p.id;
    }
    return {
      title: ui.reportTitle,
      date: ui.reportDate,
      model: ui.reportMetaModel,
      resolution: ui.reportMetaRes,
      refreshNote: ui.reportMetaRefresh,
      patternsTested: ui.reportPatternsTested,
      grade: ui.gradeLabel,
      gradeLabels: {
        pass: ui.gradePass,
        review: ui.gradeReview,
        fail: ui.gradeFail,
      },
      summaryHeading: ui.reportSummaryHeading,
      totalDefects: ui.statTotal,
      deadPixels: ui.statDead,
      stuckPixels: ui.statStuck,
      bleedLabel: ui.reportBleedLabel,
      tintLabel: ui.reportTintLabel,
      zoneMapHeading: ui.reportZoneMapHeading,
      defectTableHeading: ui.reportDefectTableHeading,
      colIndex: ui.colIndex,
      colType: ui.colType,
      colZone: ui.colZone,
      colSeverity: ui.colSeverity,
      colPattern: ui.colPattern,
      colNote: ui.colNote,
      noDefectsLine: ui.reportNoDefectsLine,
      unspecified: ui.reportUnspecified,
      typeLabels: {
        dead: ui.typeDead,
        'stuck-red': ui.typeStuckRed,
        'stuck-green': ui.typeStuckGreen,
        'stuck-blue': ui.typeStuckBlue,
        bleed: ui.typeBleed,
        tint: ui.typeTint,
      },
      zoneLabels: {
        TL: ui.zoneTL,
        TC: ui.zoneTC,
        TR: ui.zoneTR,
        ML: ui.zoneML,
        C: ui.zoneC,
        MR: ui.zoneMR,
        BL: ui.zoneBL,
        BC: ui.zoneBC,
        BR: ui.zoneBR,
      },
      severityLabels: {
        minor: ui.sevMinor,
        moderate: ui.sevModerate,
        severe: ui.sevSevere,
      },
      patternLabels,
      footerNote: ui.reportFooterNote,
    };
  }, [ui]);

  const reportText = useMemo(() => {
    const meta = {
      monitorModel,
      resolution: resolutionInput.trim() || detectedResString,
      refreshNote,
      testedPatternsCount: inspectedIds.size,
      inspectedDateIso: reportDateIso,
    };
    if (reportFormat === 'json') {
      return buildJsonReport(meta, defects, evaluation);
    }
    return buildMarkdownReport(meta, defects, evaluation, reportLabels);
  }, [
    defects,
    detectedResString,
    evaluation,
    inspectedIds.size,
    monitorModel,
    refreshNote,
    reportDateIso,
    reportFormat,
    reportLabels,
    resolutionInput,
  ]);

  const handleAddDefect = () => {
    const result = createDefectEntry({
      id: `d-${nextDefectIdRef.current}`,
      type: draftType,
      zone: draftZone,
      severity: draftSeverity,
      note: draftNote,
      patternId: draftPatternId,
      existingCount: defects.length,
    });
    if (!result.ok) {
      setFormError(ui[ERROR_LABEL_KEYS[result.error]]);
      return;
    }
    nextDefectIdRef.current += 1;
    setFormError('');
    setDefects((prev) => [...prev, result.entry]);
    setDraftNote('');
  };

  const handleRemoveDefect = (id: string) => {
    setDefects((prev) => prev.filter((item) => item.id !== id));
    setFormError('');
  };

  const handleJumpToLogger = () => {
    exitFullscreen();
    setDraftPatternId(activeId);
    setTimeout(() => {
      defectSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const gradeBadgeStyle = (grade: QaGrade): CSSProperties => ({
    display: 'inline-block',
    padding: '0.2rem 0.7rem',
    borderRadius: '999px',
    fontSize: '0.86rem',
    fontWeight: 700,
    letterSpacing: '0.03em',
    whiteSpace: 'nowrap',
    border: '1px solid currentColor',
    color:
      grade === 'pass'
        ? 'var(--green, #15803d)'
        : grade === 'review'
          ? 'var(--amber, #b45309)'
          : 'var(--red, #b91c1c)',
  });

  const severityColor = (sev: DefectSeverity | null): string => {
    if (sev === 'severe') return 'var(--red, #b91c1c)';
    if (sev === 'moderate') return 'var(--amber, #b45309)';
    if (sev === 'minor') return 'var(--blue, #2563eb)';
    return 'var(--border, rgba(127,127,127,0.3))';
  };

  const zoneBgTint = (sev: DefectSeverity | null): string => {
    if (sev === 'severe') return 'rgba(185, 28, 28, 0.14)';
    if (sev === 'moderate') return 'rgba(180, 83, 9, 0.14)';
    if (sev === 'minor') return 'rgba(37, 99, 235, 0.12)';
    return 'transparent';
  };

  const downloadExt = reportFormat === 'json' ? 'json' : 'md';
  const downloadMime = reportFormat === 'json' ? 'application/json' : 'text/markdown';
  const downloadName = `${ui.reportFileStem || 'monitor-qa-report'}.${downloadExt}`;

  const kbdStyle: CSSProperties = {
    display: 'inline-block',
    padding: '0.1rem 0.42rem',
    borderRadius: '0.3rem',
    border: '1px solid var(--border, rgba(127,127,127,0.35))',
    fontFamily: 'monospace',
    fontSize: '0.8rem',
    lineHeight: 1.35,
  };

  return (
    <div className="stack">
      {/* Launch Bar & Display Telemetry */}
      <div className="panel stack">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.detectedResLabel}</span>
            <strong dir="ltr">{screenMetrics ? `${screenMetrics.width} × ${screenMetrics.height}` : '—'}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.dprLabel}</span>
            <strong dir="ltr">{screenMetrics ? `${screenMetrics.dpr}×` : '—'}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.aspectLabel}</span>
            <strong dir="ltr">{screenMetrics ? screenMetrics.aspect : '—'}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.coverageLabel}</span>
            <strong dir="ltr">
              {inspectedIds.size} / {PATTERN_COUNT}
            </strong>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn primary"
            onClick={() => enterFullscreen(activeId)}
          >
            <IconMaximize size={18} aria-hidden />
            {ui.startFullscreen}
          </button>
          <button
            type="button"
            className="btn"
            disabled={inspectedIds.size === 0}
            onClick={() => setInspectedIds(new Set<PatternId>())}
          >
            <IconRestore size={16} aria-hidden />
            {ui.resetCoverage}
          </button>
          <span className="meta" style={{ flex: '1 1 16rem', minWidth: 0 }}>
            {ui.fullscreenHint}
          </span>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <input
              type="checkbox"
              checked={autoHideHud}
              onChange={(e) => setAutoHideHud(e.target.checked)}
              style={{ width: 'auto', minHeight: 'auto' }}
            />
            <span>{ui.autoHideLabel}</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <input
              type="checkbox"
              checked={clickToAdvance}
              onChange={(e) => setClickToAdvance(e.target.checked)}
              style={{ width: 'auto', minHeight: 'auto' }}
            />
            <span>{ui.clickAdvanceLabel}</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              style={{ width: 'auto', minHeight: 'auto' }}
            />
            <span>{ui.showLabelsLabel}</span>
          </label>
        </div>

        <div
          className="meta"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.65rem 1.15rem',
            alignItems: 'center',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <kbd dir="ltr" style={kbdStyle}>←</kbd>
            <kbd dir="ltr" style={kbdStyle}>→</kbd>
            <kbd dir="ltr" style={kbdStyle}>Space</kbd>
            <span>{ui.shortcutStep}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <kbd dir="ltr" style={kbdStyle}>H</kbd>
            <span>{ui.shortcutHud}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <kbd dir="ltr" style={kbdStyle}>1–9</kbd>
            <span>{ui.shortcutJump}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <kbd dir="ltr" style={kbdStyle}>Esc</kbd>
            <span>{ui.shortcutExit}</span>
          </span>
        </div>
      </div>

      {/* Active Pattern Inspector */}
      <div className="panel stack">
        <div className="split" style={{ alignItems: 'start' }}>
          <div className="stack" style={{ gap: '0.5rem' }}>
            <div
              role="button"
              tabIndex={0}
              aria-label={`${ui.openPatternFullscreen}: ${ui[activePattern.nameKey]}`}
              onClick={() => enterFullscreen(activePattern.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  enterFullscreen(activePattern.id);
                }
              }}
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: '0.65rem',
                overflow: 'hidden',
                border: '1px solid var(--border, rgba(127,127,127,0.35))',
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              <PatternSurface
                pattern={activePattern}
                grayStep={grayStep}
                checkerSize={checkerSize}
                showLabels={showLabels}
                isFullscreen={false}
                ui={ui}
              />
            </div>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">{ui.clickPreviewHint}</span>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => stepActive(-1)}
                  aria-label={ui.prevPattern}
                >
                  <IconArrowLeft size={16} aria-hidden />
                  {ui.prevPattern}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => stepActive(1)}
                  aria-label={ui.nextPattern}
                >
                  {ui.nextPattern}
                  <IconArrowRight size={16} aria-hidden />
                </button>
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>
                <span dir="ltr" className="meta" style={{ marginInlineEnd: '0.45rem' }}>
                  {String(activeIndex + 1).padStart(2, '0')}/{PATTERN_COUNT}
                </span>
                {ui[activePattern.nameKey]}
              </h2>
              {inspectedIds.has(activePattern.id) && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: 'var(--green, #15803d)',
                  }}
                >
                  <IconCheck size={14} aria-hidden />
                  {ui.inspectedBadge}
                </span>
              )}
            </div>

            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.purposeLabel}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui[activePattern.purposeKey]}
              </p>
            </div>

            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.tipLabel}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui[activePattern.tipKey]}
              </p>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.checklistLabel}</strong>
              <ul style={{ margin: 0, paddingInlineStart: '1.25rem', fontSize: '0.9rem' }}>
                {activePattern.checklistKeys.map((key) => (
                  <li key={key}>{ui[key]}</li>
                ))}
              </ul>
            </div>

            {/* Pattern-specific inline options */}
            {activePattern.kind === 'gray-steps' && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.grayStepLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className={'btn' + (grayStep === 'all' ? ' primary' : '')}
                    onClick={() => setGrayStep('all')}
                  >
                    {ui.grayStepAll}
                  </button>
                  {GRAY_UNIFORMITY_STEPS.map((step) => (
                    <button
                      key={step.id}
                      type="button"
                      className={'btn' + (grayStep === step.id ? ' primary' : '')}
                      onClick={() => setGrayStep(step.id)}
                    >
                      <span dir="ltr">{step.percent}%</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activePattern.kind === 'checkerboard' && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.checkerSizeLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {([1, 2, 4] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={'btn' + (checkerSize === sz ? ' primary' : '')}
                      onClick={() => setCheckerSize(sz)}
                    >
                      <span dir="ltr">
                        {sz}
                        {ui.checkerPxUnit}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => enterFullscreen(activePattern.id)}
              >
                <IconMaximize size={16} aria-hidden />
                {ui.openPatternFullscreen}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 12-Pattern Selector Grid */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{ui.suiteHeading}</h2>
          <div className="actions" role="group" aria-label={ui.filterLabel} style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
            {(
              [
                ['all', ui.catAll],
                ['dead-pixel', ui.catDeadPixel],
                ['uniformity', ui.catUniformity],
                ['geometry', ui.catGeometry],
                ['color', ui.catColor],
              ] as const
            ).map(([catId, label]) => (
              <button
                key={catId}
                type="button"
                className={'btn' + (filter === catId ? ' primary' : '')}
                aria-pressed={filter === catId}
                onClick={() => setFilter(catId)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(10.5rem, 1fr))',
            gap: '0.65rem',
          }}
        >
          {filteredPatterns.map((pattern) => {
            const isSelected = pattern.id === activeId;
            const isChecked = inspectedIds.has(pattern.id);
            return (
              <button
                key={pattern.id}
                type="button"
                onClick={() => selectPattern(pattern.id, true)}
                aria-pressed={isSelected}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  padding: '0.5rem',
                  borderRadius: '0.6rem',
                  textAlign: 'start',
                  cursor: 'pointer',
                  background: isSelected ? 'var(--bg-soft, rgba(56,189,248,0.08))' : 'transparent',
                  border: isSelected
                    ? '2px solid var(--blue, #2563eb)'
                    : '1px solid var(--border, rgba(127,127,127,0.3))',
                  color: 'inherit',
                  font: 'inherit',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '16 / 9',
                    borderRadius: '0.35rem',
                    overflow: 'hidden',
                    border: '1px solid var(--border, rgba(127,127,127,0.3))',
                  }}
                >
                  <PatternSurface
                    pattern={pattern}
                    grayStep="all"
                    checkerSize={2}
                    showLabels={false}
                    isFullscreen={false}
                    ui={ui}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.3rem',
                    fontSize: '0.82rem',
                    fontWeight: isSelected ? 700 : 600,
                    width: '100%',
                  }}
                >
                  <span dir="ltr" className="meta">
                    {String(pattern.index).padStart(2, '0')}
                  </span>
                  {isChecked && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                        color: 'var(--green, #15803d)',
                        fontSize: '0.75rem',
                      }}
                    >
                      <IconCheck size={13} aria-hidden />
                      {ui.inspectedBadge}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 700 : 500, lineHeight: 1.25 }}>
                  {ui[pattern.nameKey]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Defect Logger & 3x3 Panel Map */}
      <div ref={defectSectionRef} className="split" style={{ alignItems: 'start' }}>
        {/* Log Form */}
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.logHeading}</h2>

          {formError && <p role="alert">{formError}</p>}

          <div className="pair">
            <label>
              {ui.typeLabel}
              <select
                value={draftType}
                onChange={(e) => {
                  if (isDefectType(e.target.value)) setDraftType(e.target.value);
                }}
              >
                {DEFECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {typeLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.severityLabel}
              <select
                value={draftSeverity}
                onChange={(e) => {
                  if (isDefectSeverity(e.target.value)) setDraftSeverity(e.target.value);
                }}
              >
                {DEFECT_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {severityLabel(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.zoneLabel}
              <select
                value={draftZone}
                onChange={(e) => {
                  if (isPanelZone(e.target.value)) setDraftZone(e.target.value);
                }}
              >
                {PANEL_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z} — {zoneLabel(z)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.patternRefLabel}
              <select
                value={draftPatternId}
                onChange={(e) => {
                  if (isPatternId(e.target.value)) setDraftPatternId(e.target.value);
                }}
              >
                {TEST_PATTERNS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {String(p.index).padStart(2, '0')} · {ui[p.nameKey]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {ui.noteLabel}
            <input
              type="text"
              maxLength={MAX_NOTE_LENGTH}
              value={draftNote}
              placeholder={ui.notePlaceholder}
              onChange={(e) => setDraftNote(e.target.value)}
            />
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handleAddDefect}
              disabled={defects.length >= MAX_DEFECTS}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addDefect}
            </button>
            <button
              type="button"
              className="btn"
              disabled={defects.length === 0}
              onClick={() => {
                setDefects([]);
                setFormError('');
              }}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearLog}
            </button>
          </div>
        </div>

        {/* Visual 3x3 Panel Map & QA Grade */}
        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>{ui.mapHeading}</h2>
            <span style={gradeBadgeStyle(evaluation.grade)}>
              {ui.gradeLabel}: {gradeText(evaluation.grade)}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '0.5rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statTotal}</span>
              <strong dir="ltr">{evaluation.counts.total}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statDead}</span>
              <strong dir="ltr">{evaluation.counts.dead}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statStuck}</span>
              <strong dir="ltr">{evaluation.counts.stuck}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statBleedTint}</span>
              <strong dir="ltr">{evaluation.counts.bleed + evaluation.counts.tint}</strong>
            </div>
          </div>

          <div
            role="group"
            aria-label={ui.mapHeading}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.45rem',
            }}
          >
            {evaluation.zoneMap.map((cell) => {
              const isTargeted = draftZone === cell.zone;
              const borderCol = isTargeted
                ? 'var(--blue, #2563eb)'
                : severityColor(cell.maxSeverity);
              return (
                <button
                  key={cell.zone}
                  type="button"
                  aria-pressed={isTargeted}
                  aria-label={`${cell.zone} ${zoneLabel(cell.zone)}: ${cell.count} ${
                    cell.count === 1 ? ui.zoneDefectSingular : ui.zoneDefectPlural
                  }`}
                  onClick={() => setDraftZone(cell.zone)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.2rem',
                    minHeight: '4.1rem',
                    padding: '0.45rem 0.25rem',
                    borderRadius: '0.5rem',
                    border: `${isTargeted ? '2px' : '1px'} solid ${borderCol}`,
                    backgroundColor: zoneBgTint(cell.maxSeverity),
                    color: 'inherit',
                    cursor: 'pointer',
                    font: 'inherit',
                  }}
                >
                  <strong dir="ltr" style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}>
                    {cell.zone}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.72rem', textAlign: 'center', lineHeight: 1.15 }}>
                    {zoneLabel(cell.zone)}
                  </span>
                  <span
                    dir="ltr"
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: cell.count > 0 ? severityColor(cell.maxSeverity) : 'inherit',
                    }}
                  >
                    {cell.count}
                  </span>
                </button>
              );
            })}
          </div>

          <ul style={{ margin: 0, paddingInlineStart: '1.2rem', fontSize: '0.88rem' }}>
            {evaluation.reasons.map((code) => (
              <li key={code}>{ui[REASON_LABEL_KEYS[code]]}</li>
            ))}
          </ul>

          <span className="meta">{ui.mapHint}</span>
        </div>
      </div>

      {/* Logged Defects Table */}
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>{ui.tableHeading}</h2>
        {defects.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyLogMessage}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colIndex}</th>
                  <th>{ui.colType}</th>
                  <th>{ui.colZone}</th>
                  <th>{ui.colSeverity}</th>
                  <th>{ui.colPattern}</th>
                  <th>{ui.colNote}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {defects.map((defect, index) => {
                  const pat = getPatternById(defect.patternId);
                  return (
                    <tr key={defect.id}>
                      <td dir="ltr">{index + 1}</td>
                      <td>{typeLabel(defect.type)}</td>
                      <td>
                        <span dir="ltr" style={{ fontFamily: 'monospace' }}>
                          {defect.zone}
                        </span>{' '}
                        ({zoneLabel(defect.zone)})
                      </td>
                      <td>
                        <span
                          style={{
                            fontWeight: 600,
                            color: severityColor(defect.severity),
                          }}
                        >
                          {severityLabel(defect.severity)}
                        </span>
                      </td>
                      <td>{ui[pat.nameKey]}</td>
                      <td>{defect.note || '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeDefect} #${index + 1}`}
                          onClick={() => handleRemoveDefect(defect.id)}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* QA Inspection Certificate & Export */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{ui.reportHeading}</h2>
          <div className="actions" role="tablist" aria-label={ui.reportFormatLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={reportFormat === 'markdown'}
              className={'btn' + (reportFormat === 'markdown' ? ' primary' : '')}
              onClick={() => setReportFormat('markdown')}
            >
              {ui.formatMarkdown}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportFormat === 'json'}
              className={'btn' + (reportFormat === 'json' ? ' primary' : '')}
              onClick={() => setReportFormat('json')}
            >
              {ui.formatJson}
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
            gap: '0.65rem',
          }}
        >
          <label>
            {ui.reportMetaModel}
            <input
              type="text"
              maxLength={MAX_MODEL_LENGTH}
              value={monitorModel}
              placeholder={ui.reportModelPlaceholder}
              onChange={(e) => setMonitorModel(e.target.value)}
            />
          </label>
          <label>
            {ui.reportMetaRes}
            <input
              type="text"
              dir="ltr"
              maxLength={MAX_RESOLUTION_LENGTH}
              value={resolutionInput}
              placeholder={detectedResString || ui.reportResPlaceholder}
              onChange={(e) => setResolutionInput(e.target.value)}
            />
          </label>
          <label>
            {ui.reportMetaRefresh}
            <input
              type="text"
              maxLength={MAX_REFRESH_LENGTH}
              value={refreshNote}
              placeholder={ui.reportRefreshPlaceholder}
              onChange={(e) => setRefreshNote(e.target.value)}
            />
          </label>
        </div>

        <pre
          className="output"
          dir="ltr"
          style={{ margin: 0, overflowX: 'auto', maxHeight: '22rem' }}
        >
          {reportText}
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={reportText} common={common}>
            {ui.copyReport}
          </Copy>
          <Download
            common={common}
            text={reportText}
            name={downloadName}
            type={downloadMime}
          />
        </div>
      </div>

      {/* Disclaimer */}
      <div className="panel stack" style={{ gap: '0.35rem' }}>
        <strong style={{ fontSize: '0.92rem' }}>{ui.disclaimerTitle}</strong>
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimerBody}
        </p>
      </div>

      {/* True Fullscreen Overlay (requestFullscreen with pure CSS fixed fallback) */}
      {isFullscreen && (
        <div
          ref={overlayRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={ui[activePattern.nameKey]}
          onMouseMove={wakeHud}
          onTouchStart={wakeHud}
          onClick={() => {
            if (clickToAdvance) {
              stepActive(1);
            }
            wakeHud();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            width: '100vw',
            height: '100vh',
            backgroundColor: '#000000',
            cursor: hudVisible ? 'pointer' : 'none',
            outline: 'none',
            userSelect: 'none',
          }}
        >
          <PatternSurface
            pattern={activePattern}
            grayStep={grayStep}
            checkerSize={checkerSize}
            showLabels={showLabels && hudVisible}
            isFullscreen={true}
            ui={ui}
          />

          {/* Floating auto-hide HUD toolbar */}
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={clearHideTimer}
            onMouseLeave={scheduleHudHide}
            style={{
              position: 'fixed',
              bottom: '1rem',
              left: '50%',
              transform: 'translateX(-50%)',
              maxWidth: 'calc(100vw - 1.5rem)',
              padding: '0.5rem 0.7rem',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(15, 23, 42, 0.88)',
              color: '#F8FAFC',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.18)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              opacity: hudVisible ? 1 : 0,
              pointerEvents: hudVisible ? 'auto' : 'none',
              transition: 'opacity 180ms ease',
              zIndex: 10000,
              fontSize: '0.84rem',
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={() => stepActive(-1)}
              style={{
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#F8FAFC',
                borderColor: 'rgba(255,255,255,0.22)',
                padding: '0.35rem 0.55rem',
              }}
            >
              <IconArrowLeft size={15} aria-hidden />
              {ui.hudPrev}
            </button>

            <span
              style={{
                fontWeight: 600,
                padding: '0 0.35rem',
                whiteSpace: 'nowrap',
              }}
            >
              <span dir="ltr" style={{ fontFamily: 'monospace', marginInlineEnd: '0.35rem', opacity: 0.85 }}>
                {String(activeIndex + 1).padStart(2, '0')}/{PATTERN_COUNT}
              </span>
              {ui[activePattern.nameKey]}
            </span>

            <button
              type="button"
              className="btn"
              onClick={() => stepActive(1)}
              style={{
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#F8FAFC',
                borderColor: 'rgba(255,255,255,0.22)',
                padding: '0.35rem 0.55rem',
              }}
            >
              {ui.hudNext}
              <IconArrowRight size={15} aria-hidden />
            </button>

            {activePattern.kind === 'gray-steps' && (
              <div style={{ display: 'inline-flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                {(['all', '5', '15', '25', '50'] as const).map((stepKey) => (
                  <button
                    key={stepKey}
                    type="button"
                    onClick={() => setGrayStep(stepKey)}
                    style={{
                      padding: '0.28rem 0.48rem',
                      borderRadius: '0.35rem',
                      border: '1px solid rgba(255,255,255,0.28)',
                      backgroundColor:
                        grayStep === stepKey ? '#38BDF8' : 'rgba(255,255,255,0.08)',
                      color: grayStep === stepKey ? '#0F172A' : '#F8FAFC',
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    {stepKey === 'all' ? ui.grayStepAll : `${stepKey}%`}
                  </button>
                ))}
              </div>
            )}

            {activePattern.kind === 'checkerboard' && (
              <div style={{ display: 'inline-flex', gap: '0.25rem' }}>
                {([1, 2, 4] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCheckerSize(sz)}
                    style={{
                      padding: '0.28rem 0.48rem',
                      borderRadius: '0.35rem',
                      border: '1px solid rgba(255,255,255,0.28)',
                      backgroundColor:
                        checkerSize === sz ? '#38BDF8' : 'rgba(255,255,255,0.08)',
                      color: checkerSize === sz ? '#0F172A' : '#F8FAFC',
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    <span dir="ltr">
                      {sz}
                      {ui.checkerPxUnit}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn"
              onClick={handleJumpToLogger}
              style={{
                backgroundColor: 'rgba(250,204,21,0.18)',
                color: '#FEF08A',
                borderColor: 'rgba(250,204,21,0.45)',
                padding: '0.35rem 0.55rem',
              }}
            >
              <IconFlag size={15} aria-hidden />
              {ui.hudLogDefect}
            </button>

            <button
              type="button"
              className="btn"
              onClick={() => {
                clearHideTimer();
                setHudVisible(false);
              }}
              aria-label={ui.hudHide}
              style={{
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#F8FAFC',
                borderColor: 'rgba(255,255,255,0.22)',
                padding: '0.35rem 0.55rem',
              }}
            >
              <IconEyeOff size={15} aria-hidden />
              {ui.hudHide}
            </button>

            <button
              type="button"
              className="btn"
              onClick={exitFullscreen}
              style={{
                backgroundColor: '#EF4444',
                color: '#FFFFFF',
                borderColor: '#DC2626',
                padding: '0.35rem 0.65rem',
              }}
            >
              <IconMinimize size={15} aria-hidden />
              {ui.hudExit}
            </button>
          </div>

          {/* Tiny unobtrusive show-HUD corner button when hidden */}
          {!hudVisible && (
            <button
              type="button"
              aria-label={ui.hudShow}
              onClick={(e) => {
                e.stopPropagation();
                wakeHud();
              }}
              style={{
                position: 'fixed',
                bottom: '0.65rem',
                insetInlineEnd: '0.65rem',
                padding: '0.35rem',
                borderRadius: '0.45rem',
                backgroundColor: 'rgba(15, 23, 42, 0.35)',
                color: 'rgba(248, 250, 252, 0.65)',
                border: '1px solid rgba(255,255,255,0.16)',
                cursor: 'pointer',
                zIndex: 10000,
              }}
            >
              <IconEye size={15} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
