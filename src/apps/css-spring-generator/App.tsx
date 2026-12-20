import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconPlayerPlay, IconSparkles } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DAMPING_MAX,
  DAMPING_MIN,
  DEFAULT_PARAMS,
  DEFAULT_PROPERTY,
  DEFAULT_SAMPLES,
  MASS_MAX,
  MASS_MIN,
  PRESETS,
  SAMPLES_MAX,
  SAMPLES_MIN,
  STIFFNESS_MAX,
  STIFFNESS_MIN,
  VELOCITY_MAX,
  VELOCITY_MIN,
  analyzeSpring,
  buildCurveGeometry,
  buildOutputCode,
  clamp,
  evaluateSpring,
  paramsMatch,
  type AnimationProperty,
  type OutputTab,
  type PresetId,
  type SpringErrorCode,
  type SpringParams,
  type SpringRegime,
} from './spring';

const PRESET_UI_KEYS: Record<PresetId, string> = {
  'snappy-ui': 'presetSnappyUi',
  'playful-bounce': 'presetPlayfulBounce',
  'silky-critical': 'presetSilkyCritical',
  'gentle-drawer': 'presetGentleDrawer',
  'heavy-elastic': 'presetHeavyElastic',
  'tactile-button': 'presetTactileButton',
  'wobbly-badge': 'presetWobblyBadge',
  'overdamped-calm': 'presetOverdampedCalm',
};

const PROPERTY_OPTIONS: readonly { id: AnimationProperty; uiKey: string }[] = [
  { id: 'translateX', uiKey: 'propTranslateX' },
  { id: 'scalePop', uiKey: 'propScalePop' },
  { id: 'rotateSwing', uiKey: 'propRotateSwing' },
  { id: 'modalLiftY', uiKey: 'propModalLiftY' },
];

const OUTPUT_TABS: readonly { id: OutputTab; uiKey: string }[] = [
  { id: 'linear', uiKey: 'tabLinear' },
  { id: 'keyframes', uiKey: 'tabKeyframes' },
  { id: 'framer', uiKey: 'tabFramer' },
  { id: 'swiftui', uiKey: 'tabSwiftui' },
];

const REGIME_UI_KEYS: Record<SpringRegime, string> = {
  underdamped: 'regimeUnderdamped',
  critical: 'regimeCritical',
  overdamped: 'regimeOverdamped',
};

const ERROR_UI_KEYS: Record<SpringErrorCode, string> = {
  INVALID_NUMBER: 'errInvalidNumber',
  STIFFNESS_OUT_OF_RANGE: 'errStiffnessOutOfRange',
  DAMPING_OUT_OF_RANGE: 'errDampingOutOfRange',
  MASS_OUT_OF_RANGE: 'errMassOutOfRange',
  VELOCITY_OUT_OF_RANGE: 'errVelocityOutOfRange',
  SAMPLES_OUT_OF_RANGE: 'errSamplesOutOfRange',
};

function downloadMetaForTab(tab: OutputTab): { name: string; type: string } {
  if (tab === 'keyframes') {
    return { name: 'spring-keyframes.css', type: 'text/css' };
  }
  if (tab === 'framer') {
    return { name: 'spring-transition.ts', type: 'text/typescript' };
  }
  if (tab === 'swiftui') {
    return { name: 'SpringAnimation.swift', type: 'text/plain' };
  }
  return { name: 'spring-linear.css', type: 'text/css' };
}

function previewTransform(property: AnimationProperty, progress: number): string {
  if (property === 'scalePop') {
    const scale = 0.45 + 0.55 * progress;
    return `scale(${scale.toFixed(4)})`;
  }
  if (property === 'rotateSwing') {
    const deg = -28 + 28 * progress;
    return `rotate(${deg.toFixed(2)}deg)`;
  }
  if (property === 'modalLiftY') {
    const y = 34 * (1 - progress);
    const scale = 0.92 + 0.08 * progress;
    return `translateY(${y.toFixed(2)}px) scale(${scale.toFixed(4)})`;
  }
  // Translate X across a percentage-based track so it works at 320px to 1440px
  return `translateX(${(progress * 100).toFixed(2)}%)`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [params, setParams] = useState<SpringParams>(DEFAULT_PARAMS);
  const [samples, setSamples] = useState<number>(DEFAULT_SAMPLES);
  const [property, setProperty] = useState<AnimationProperty>(DEFAULT_PROPERTY);
  const [activeTab, setActiveTab] = useState<OutputTab>('linear');

  const [replayCount, setReplayCount] = useState<number>(0);
  const [springProgress, setSpringProgress] = useState<number>(1);
  const [linearProgress, setLinearProgress] = useState<number>(1);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const analysisResult = useMemo(() => analyzeSpring(params), [params]);
  const curveResult = useMemo(() => buildCurveGeometry(params, 420, 240), [params]);
  const outputResult = useMemo(
    () => buildOutputCode(activeTab, { ...params, samples, property }),
    [activeTab, params, samples, property],
  );

  const errorCode: SpringErrorCode | null = !analysisResult.ok
    ? analysisResult.error
    : !curveResult.ok
      ? curveResult.error
      : !outputResult.ok
        ? outputResult.error
        : null;

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stopAnimation, [stopAnimation]);

  const settlingSec = analysisResult.ok ? analysisResult.value.settlingSec : 0.6;

  useEffect(() => {
    stopAnimation();
    if (replayCount === 0 || reducedMotion || !analysisResult.ok) {
      setSpringProgress(1);
      setLinearProgress(1);
      return;
    }

    const startTime = performance.now();
    const totalMs = Math.max(80, settlingSec * 1000);
    setSpringProgress(0);
    setLinearProgress(0);

    const tick = (now: number) => {
      const elapsedMs = now - startTime;
      const elapsedSec = elapsedMs / 1000;
      const linearVal = clamp(elapsedMs / totalMs, 0, 1);

      if (elapsedMs >= totalMs) {
        setSpringProgress(1);
        setLinearProgress(1);
        rafRef.current = null;
        return;
      }

      const evalRes = evaluateSpring(params, elapsedSec);
      const nextSpring = evalRes.ok ? evalRes.value.position : linearVal;
      setSpringProgress(nextSpring);
      setLinearProgress(linearVal);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return stopAnimation;
  }, [replayCount, reducedMotion, analysisResult.ok, params, settlingSec, stopAnimation]);

  const triggerReplay = useCallback(() => {
    setReplayCount((c) => c + 1);
  }, []);

  const handleSetCritical = useCallback(() => {
    if (!analysisResult.ok) return;
    const crit = clamp(
      Math.round(analysisResult.value.criticalDamping * 10) / 10,
      DAMPING_MIN,
      DAMPING_MAX,
    );
    setParams((prev) => ({ ...prev, damping: crit }));
    setReplayCount((c) => c + 1);
  }, [analysisResult]);

  const outputCode = outputResult.ok ? outputResult.value : '';
  const downloadMeta = downloadMetaForTab(activeTab);
  const zetaDisplay = analysisResult.ok
    ? formatNumber(lang, analysisResult.value.zeta, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })
    : '—';
  const overshootDisplay = analysisResult.ok
    ? formatNumber(lang, analysisResult.value.overshootFraction, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : '—';
  const criticalDisplay = analysisResult.ok
    ? formatNumber(lang, analysisResult.value.criticalDamping, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : '—';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="meta">{ui.presetsLabel}</div>
          <div className="actions">
            {PRESETS.map((preset) => {
              const active = paramsMatch(params, preset.params);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => {
                    setParams(preset.params);
                    setReplayCount((c) => c + 1);
                  }}
                >
                  {ui[PRESET_UI_KEYS[preset.id]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <div className="meta">{ui.controlsLabel}</div>
          <Range
            label={ui.stiffnessLabel}
            min={STIFFNESS_MIN}
            max={STIFFNESS_MAX}
            step={5}
            value={params.stiffness}
            onChange={(value) => setParams((prev) => ({ ...prev, stiffness: value }))}
          />
          <Range
            label={ui.dampingLabel}
            min={DAMPING_MIN}
            max={DAMPING_MAX}
            step={0.5}
            value={params.damping}
            onChange={(value) => setParams((prev) => ({ ...prev, damping: value }))}
          />
          <Range
            label={ui.massLabel}
            min={MASS_MIN}
            max={MASS_MAX}
            step={0.1}
            value={params.mass}
            onChange={(value) => setParams((prev) => ({ ...prev, mass: value }))}
          />
          <Range
            label={ui.velocityLabel}
            min={VELOCITY_MIN}
            max={VELOCITY_MAX}
            step={0.5}
            value={params.velocity}
            onChange={(value) => setParams((prev) => ({ ...prev, velocity: value }))}
          />

          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">
              {ui.criticalHint} <strong dir="ltr">{criticalDisplay}</strong>
            </span>
            <button type="button" className="btn" onClick={handleSetCritical}>
              <IconSparkles size={16} aria-hidden />
              {ui.matchCriticalBtn}
            </button>
          </div>

          <Range
            label={ui.samplesLabel}
            min={SAMPLES_MIN}
            max={SAMPLES_MAX}
            step={1}
            value={samples}
            onChange={setSamples}
          />

          <div className="stack">
            <span className="meta">{ui.propertyLabel}</span>
            <div className="actions">
              {PROPERTY_OPTIONS.map((opt) => {
                const selected = property === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => {
                      setProperty(opt.id);
                      setReplayCount((c) => c + 1);
                    }}
                  >
                    {ui[opt.uiKey]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {errorCode && <p role="alert">{ui[ERROR_UI_KEYS[errorCode]]}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.graphLabel}</span>
            <div className="row" style={{ gap: 12, fontSize: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  aria-hidden
                  style={{
                    width: 12,
                    height: 3,
                    borderRadius: 2,
                    background: 'var(--blue, #2563eb)',
                    display: 'inline-block',
                  }}
                />
                {ui.legendSpring}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  aria-hidden
                  style={{
                    width: 12,
                    borderTop: '2px dashed currentColor',
                    opacity: 0.45,
                    display: 'inline-block',
                  }}
                />
                {ui.legendLinear}
              </span>
            </div>
          </div>

          {curveResult.ok && (
            <div dir="ltr" style={{ width: '100%' }}>
              <svg
                viewBox={`0 0 ${curveResult.value.width} ${curveResult.value.height}`}
                role="img"
                aria-label={ui.graphLabel}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                }}
              >
                {/* Horizontal grid lines */}
                {curveResult.value.yTicks.map((tick) => (
                  <g key={tick.label}>
                    <line
                      x1={curveResult.value.plotLeft}
                      y1={tick.pos}
                      x2={curveResult.value.plotRight}
                      y2={tick.pos}
                      stroke="currentColor"
                      strokeOpacity={tick.label === '1' ? 0.42 : 0.12}
                      strokeDasharray={tick.label === '1' ? '4 4' : undefined}
                      strokeWidth={tick.label === '1' ? 1.25 : 1}
                    />
                    <text
                      x={curveResult.value.plotLeft - 7}
                      y={tick.pos + 3.5}
                      fontSize={10}
                      textAnchor="end"
                      fill="currentColor"
                      fillOpacity={tick.label === '1' || tick.label === '0' ? 0.78 : 0.55}
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}

                {/* Axes border */}
                <line
                  x1={curveResult.value.plotLeft}
                  y1={curveResult.value.plotTop}
                  x2={curveResult.value.plotLeft}
                  y2={curveResult.value.plotBottom}
                  stroke="currentColor"
                  strokeOpacity={0.28}
                  strokeWidth={1.25}
                />
                <line
                  x1={curveResult.value.plotLeft}
                  y1={curveResult.value.plotBottom}
                  x2={curveResult.value.plotRight}
                  y2={curveResult.value.plotBottom}
                  stroke="currentColor"
                  strokeOpacity={0.28}
                  strokeWidth={1.25}
                />

                {/* Linear reference diagonal */}
                <path
                  d={curveResult.value.linearPath}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.32}
                  strokeWidth={1.75}
                  strokeDasharray="5 5"
                />

                {/* Settling time vertical marker */}
                <line
                  x1={curveResult.value.settlePoint.x}
                  y1={curveResult.value.plotTop}
                  x2={curveResult.value.settlePoint.x}
                  y2={curveResult.value.plotBottom}
                  stroke="#0d9488"
                  strokeOpacity={0.6}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />

                {/* Target label */}
                <text
                  x={curveResult.value.plotRight}
                  y={curveResult.value.targetY - 5}
                  fontSize={9.5}
                  textAnchor="end"
                  fill="currentColor"
                  fillOpacity={0.62}
                >
                  {ui.axisTarget}
                </text>

                {/* Exact analytical spring displacement curve */}
                <path
                  d={curveResult.value.curvePath}
                  fill="none"
                  stroke="var(--blue, #2563eb)"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Overshoot peak marker */}
                {curveResult.value.peakPoint && (
                  <g>
                    <circle
                      cx={curveResult.value.peakPoint.x}
                      cy={curveResult.value.peakPoint.y}
                      r={7}
                      fill="#e11d48"
                      fillOpacity={0.18}
                    />
                    <circle
                      cx={curveResult.value.peakPoint.x}
                      cy={curveResult.value.peakPoint.y}
                      r={4}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <text
                      x={Math.min(
                        curveResult.value.plotRight - 4,
                        Math.max(curveResult.value.plotLeft + 4, curveResult.value.peakPoint.x),
                      )}
                      y={Math.max(12, curveResult.value.peakPoint.y - 10)}
                      fontSize={9.5}
                      fontWeight={600}
                      textAnchor="middle"
                      fill="#e11d48"
                    >
                      {`${ui.legendPeak} ${overshootDisplay}`}
                    </text>
                  </g>
                )}

                {/* Settling point marker */}
                <circle
                  cx={curveResult.value.settlePoint.x}
                  cy={curveResult.value.settlePoint.y}
                  r={4.2}
                  fill="#0d9488"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />

                {/* X-axis tick labels */}
                {curveResult.value.xTicks.map((tick, idx) => (
                  <text
                    key={`${idx}-${tick.label}`}
                    x={tick.pos}
                    y={curveResult.value.plotBottom + 13}
                    fontSize={9.5}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity={0.62}
                  >
                    {tick.label}
                  </text>
                ))}

                {/* X-axis title */}
                <text
                  x={curveResult.value.plotLeft + curveResult.value.plotWidth / 2}
                  y={curveResult.value.height - 4}
                  fontSize={10}
                  textAnchor="middle"
                  fill="currentColor"
                  fillOpacity={0.68}
                >
                  {ui.axisTime}
                </text>
              </svg>
            </div>
          )}

          {analysisResult.ok && (
            <div className="pair">
              <div className="stat">
                <span>{ui.statZeta}</span>
                <strong dir="ltr">{zetaDisplay}</strong>
              </div>
              <div className="stat">
                <span>{ui.statRegime}</span>
                <strong>{ui[REGIME_UI_KEYS[analysisResult.value.regime]]}</strong>
              </div>
              <div className="stat">
                <span>{ui.statDuration}</span>
                <strong dir="ltr">
                  {analysisResult.value.settlingMs} {ui.msUnit}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statOvershoot}</span>
                <strong dir="ltr">{overshootDisplay}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.stageLabel}</span>
            <button type="button" className="btn primary" onClick={triggerReplay}>
              <IconPlayerPlay size={18} aria-hidden />
              {ui.replayBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={triggerReplay}
            aria-label={ui.stageHint}
            dir="ltr"
            style={{
              width: '100%',
              border: '1px solid rgba(128, 128, 128, 0.22)',
              borderRadius: 12,
              background: 'rgba(128, 128, 128, 0.08)',
              padding: property === 'translateX' ? '18px 20px' : '24px 20px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              textAlign: 'left',
              color: 'inherit',
            }}
          >
            {property === 'translateX' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
                <div className="row">
                  <span className="meta">{ui.springTrackLabel}</span>
                  <span className="meta">
                    {analysisResult.ok ? `${analysisResult.value.settlingMs} ${ui.msUnit}` : ''}
                  </span>
                </div>
                <div
                  style={{
                    position: 'relative',
                    height: 36,
                    paddingInline: 32,
                    borderRadius: 10,
                    background: 'rgba(128, 128, 128, 0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: 2,
                      background: 'rgba(128, 128, 128, 0.28)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: -11,
                        left: 0,
                        right: 24,
                        height: 24,
                        transform: previewTransform(property, springProgress),
                        willChange: 'transform',
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: 'var(--blue, #2563eb)',
                          boxShadow: '0 3px 10px rgba(37, 99, 235, 0.35)',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="row">
                  <span className="meta">{ui.linearTrackLabel}</span>
                </div>
                <div
                  style={{
                    position: 'relative',
                    height: 30,
                    paddingInline: 32,
                    borderRadius: 10,
                    background: 'rgba(128, 128, 128, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: 2,
                      background: 'rgba(128, 128, 128, 0.24)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: -9,
                        left: 0,
                        right: 20,
                        height: 20,
                        transform: previewTransform(property, linearProgress),
                        willChange: 'transform',
                      }}
                    >
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          border: '2px dashed currentColor',
                          opacity: 0.5,
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  minHeight: 112,
                  width: '100%',
                  gap: 28,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 16,
                      background: 'var(--blue, #2563eb)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: 13,
                      boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)',
                      transform: previewTransform(property, springProgress),
                      willChange: 'transform',
                    }}
                  >
                    x(t)
                  </div>
                  <span className="meta">{ui.springTrackLabel}</span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 16,
                      border: '2px dashed currentColor',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      opacity: 0.5,
                      transform: previewTransform(property, linearProgress),
                      willChange: 'transform',
                    }}
                  >
                    t
                  </div>
                  <span className="meta">{ui.linearTrackLabel}</span>
                </div>
              </div>
            )}
            <span className="meta" style={{ textAlign: 'center' }}>
              {ui.stageHint}
            </span>
          </button>

          {reducedMotion && <p className="meta">{ui.reducedMotionNotice}</p>}
        </div>

        <div className="panel stack">
          <span className="meta">{ui.outputLabel}</span>
          <div className="actions" role="tablist" aria-label={ui.outputLabel}>
            {OUTPUT_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={selected ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {ui[tab.uiKey]}
                </button>
              );
            })}
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 280,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{outputCode}</code>
          </pre>

          <div className="actions">
            <Copy common={common} text={outputCode}>
              {ui.copyCodeBtn}
            </Copy>
            <Download
              common={common}
              text={outputCode}
              name={downloadMeta.name}
              type={downloadMeta.type}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
