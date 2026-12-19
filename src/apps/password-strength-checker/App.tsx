import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconShieldLock,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_PASSWORD_LENGTH,
  analyzePassword,
  formatDuration,
  type DurationLabels,
  type PatternPenalty,
  type ScenarioId,
  type StrengthTier,
} from './entropy';

const DEMO_COMMON = 'password123';
const DEMO_LEET = 'Tr0ub4dor&3';
const DEMO_PASSPHRASE = 'amber-velvet-orbit-cedar';
const DEMO_MIXED_16 = 'K7#mP2$vL9@xQ4!n';

const TIER_COLORS: Record<StrengthTier, string> = {
  'very-weak': 'var(--risk, #c62828)',
  weak: '#ea580c',
  fair: '#ca8a04',
  strong: 'var(--green, #15803d)',
  'very-strong': '#047857',
};

function getTierLabel(tier: StrengthTier, ui: Record<string, string>): string {
  switch (tier) {
    case 'very-weak':
      return ui.tierVeryWeak;
    case 'weak':
      return ui.tierWeak;
    case 'fair':
      return ui.tierFair;
    case 'strong':
      return ui.tierStrong;
    case 'very-strong':
      return ui.tierVeryStrong;
  }
}

function getPenaltyMessage(penalty: PatternPenalty, ui: Record<string, string>): string {
  const detail = penalty.detail ?? '';
  switch (penalty.code) {
    case 'common-password':
      return ui.penaltyCommonPassword;
    case 'common-base-word':
      return ui.penaltyCommonBaseWord.replace('{detail}', detail);
    case 'repeated-chars':
      return ui.penaltyRepeatedChars;
    case 'repeated-pattern':
      return ui.penaltyRepeatedPattern.replace('{detail}', detail);
    case 'sequence':
      return ui.penaltySequence.replace('{detail}', detail);
    case 'year':
      return ui.penaltyYear.replace('{detail}', detail);
    case 'leet-substitution':
      return ui.penaltyLeetSubstitution;
    case 'short-length':
      return ui.penaltyShortLength;
  }
}

function getScenarioMeta(id: ScenarioId, ui: Record<string, string>): { title: string; desc: string } {
  switch (id) {
    case 'online-throttled':
      return { title: ui.scenarioOnlineThrottled, desc: ui.scenarioOnlineThrottledDesc };
    case 'online-unthrottled':
      return { title: ui.scenarioOnlineUnthrottled, desc: ui.scenarioOnlineUnthrottledDesc };
    case 'offline-slow':
      return { title: ui.scenarioOfflineSlow, desc: ui.scenarioOfflineSlowDesc };
    case 'offline-fast':
      return { title: ui.scenarioOfflineFast, desc: ui.scenarioOfflineFastDesc };
  }
}

export default function App({ lang, ui }: AppProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const isTooLong = password.length > MAX_PASSWORD_LENGTH;

  const analysis = useMemo(() => {
    if (isTooLong) return null;
    try {
      return analyzePassword(password);
    } catch {
      return null;
    }
  }, [password, isTooLong]);

  const durationLabels: DurationLabels = useMemo(
    () => ({
      instant: ui.durationInstant,
      seconds: ui.durationSeconds,
      minutes: ui.durationMinutes,
      hours: ui.durationHours,
      days: ui.durationDays,
      years: ui.durationYears,
      centuries: ui.durationCenturies,
      millionYears: ui.durationMillionYears,
      billionYears: ui.durationBillionYears,
      trillionYears: ui.durationTrillionYears,
      beyondTrillion: ui.durationBeyondTrillion,
    }),
    [ui],
  );

  const demos = [
    { key: 'common', label: ui.demoCommon, value: DEMO_COMMON },
    { key: 'leet', label: ui.demoLeet, value: DEMO_LEET },
    { key: 'passphrase', label: ui.demoPassphrase, value: DEMO_PASSPHRASE },
    { key: 'mixed16', label: ui.demoMixed16, value: DEMO_MIXED_16 },
  ];

  const tierColor = analysis ? TIER_COLORS[analysis.tier] : 'var(--risk, #c62828)';
  const tierLabel = analysis ? getTierLabel(analysis.tier, ui) : '';

  const checklistItems = analysis
    ? [
        { key: 'len', ok: analysis.checklist.minLength12, label: ui.checkLength12 },
        { key: 'lower', ok: analysis.checklist.hasLower, label: ui.checkLower },
        { key: 'upper', ok: analysis.checklist.hasUpper, label: ui.checkUpper },
        { key: 'digit', ok: analysis.checklist.hasDigit, label: ui.checkDigit },
        { key: 'symbol', ok: analysis.checklist.hasSymbol, label: ui.checkSymbol },
        { key: 'pattern', ok: analysis.checklist.noCommonPattern, label: ui.checkNoPattern },
      ]
    : [];

  const detectedClasses = analysis
    ? [
        analysis.pool.hasLower && ui.classLower,
        analysis.pool.hasUpper && ui.classUpper,
        analysis.pool.hasDigit && ui.classDigit,
        analysis.pool.hasSymbol && ui.classSymbol,
        analysis.pool.hasUnicode && ui.classUnicode,
      ].filter((item): item is string => Boolean(item))
    : [];

  return (
    <div className="stack">
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldLock size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      <div className="split">
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inputHeading}</h2>
            <button
              type="button"
              className="btn"
              disabled={!password}
              onClick={() => setPassword('')}
            >
              <IconTrash size={17} aria-hidden />
              {ui.clear}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <label htmlFor="pw-entropy-input">{ui.passwordLabel}</label>
              <button
                type="button"
                className="plain"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                {showPassword ? <IconEyeOff size={16} aria-hidden /> : <IconEye size={16} aria-hidden />}
                {showPassword ? ui.hidePassword : ui.showPassword}
              </button>
            </div>
            <input
              id="pw-entropy-input"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={ui.passwordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {isTooLong && <p role="alert">{ui.errorTooLong}</p>}

          <div className="stack" style={{ gap: '0.45rem' }}>
            <p className="meta" style={{ margin: 0 }}>
              {ui.demosLabel}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {demos.map((demo) => (
                <button
                  key={demo.key}
                  type="button"
                  className="btn"
                  onClick={() => setPassword(demo.value)}
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>

          {analysis && !analysis.empty && (
            <div className="panel stack" style={{ minWidth: 0 }}>
              <h3>{ui.checklistHeading}</h3>
              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'grid',
                  gap: '0.4rem',
                }}
              >
                {checklistItems.map((item) => (
                  <li
                    key={item.key}
                    className="row"
                    style={{
                      justifyContent: 'flex-start',
                      gap: '0.5rem',
                      color: item.ok ? 'var(--green, #15803d)' : 'inherit',
                    }}
                  >
                    {item.ok ? (
                      <IconCheck size={17} aria-hidden style={{ flexShrink: 0 }} />
                    ) : (
                      <IconX size={17} aria-hidden style={{ flexShrink: 0, color: 'var(--risk, #c62828)' }} />
                    )}
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
              <p className="meta" style={{ margin: 0 }}>
                {ui.tipPassphrase}
              </p>
            </div>
          )}
        </div>

        <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
          <h2>{ui.outputHeading}</h2>

          {isTooLong ? (
            <p role="alert">{ui.errorTooLong}</p>
          ) : !analysis || analysis.empty ? (
            <>
              <div
                role="progressbar"
                aria-label={ui.meterLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                style={{
                  height: '10px',
                  borderRadius: '999px',
                  background: 'rgba(127, 127, 127, 0.2)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ width: '0%', height: '100%' }} />
              </div>
              <p className="meta">{ui.emptyState}</p>
            </>
          ) : (
            <>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span className="meta">{ui.meterLabel}</span>
                  <strong style={{ color: tierColor }}>{tierLabel}</strong>
                </div>
                <div
                  role="progressbar"
                  aria-label={ui.meterLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={analysis.scorePercent}
                  aria-valuetext={`${tierLabel} (${formatNumber(lang, analysis.effectiveEntropyBits, { maximumFractionDigits: 1 })} ${ui.bitsUnit})`}
                  style={{
                    height: '12px',
                    borderRadius: '999px',
                    background: 'rgba(127, 127, 127, 0.22)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${analysis.scorePercent}%`,
                      height: '100%',
                      background: tierColor,
                      transition: 'width 160ms ease, background-color 160ms ease',
                    }}
                  />
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.effectiveEntropyLabel}</span>
                  <strong style={{ color: tierColor }}>
                    {formatNumber(lang, analysis.effectiveEntropyBits, { maximumFractionDigits: 1 })}{' '}
                    {ui.bitsUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.rawEntropyLabel}</span>
                  <strong>
                    {formatNumber(lang, analysis.rawEntropyBits, { maximumFractionDigits: 1 })}{' '}
                    {ui.bitsUnit}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.strengthTierLabel}</span>
                  <strong style={{ color: tierColor }}>{tierLabel}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.poolAndLengthLabel}</span>
                  <strong>
                    {formatNumber(lang, analysis.length)} {ui.charsUnit} · {ui.poolLabel}{' '}
                    {formatNumber(lang, analysis.poolSize)}
                  </strong>
                </div>
              </div>

              {detectedClasses.length > 0 && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.poolBreakdownLabel}: {detectedClasses.join(', ')}
                </p>
              )}

              <p className="meta" style={{ margin: 0 }}>
                {ui.dicewareNote
                  .replace(
                    '{bits}',
                    formatNumber(lang, analysis.effectiveEntropyBits, { maximumFractionDigits: 1 }),
                  )
                  .replace(
                    '{words}',
                    formatNumber(lang, analysis.dicewareEquivalentWords, { maximumFractionDigits: 1 }),
                  )}
              </p>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <h3>{ui.penaltiesHeading}</h3>
                {analysis.penalties.length === 0 ? (
                  <p className="meta" style={{ margin: 0, color: 'var(--green, #15803d)' }}>
                    {ui.noPenalties}
                  </p>
                ) : (
                  <ul
                    style={{
                      listStyle: 'none',
                      padding: 0,
                      margin: 0,
                      display: 'grid',
                      gap: '0.4rem',
                    }}
                  >
                    {analysis.penalties.map((penalty, idx) => (
                      <li
                        key={`${penalty.code}-${idx}`}
                        className="row"
                        style={{
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'flex-start',
                            gap: '0.4rem',
                            minWidth: 0,
                            flex: '1 1 12rem',
                          }}
                        >
                          <IconAlertTriangle
                            size={16}
                            aria-hidden
                            style={{ flexShrink: 0, marginTop: '0.15rem', color: '#ca8a04' }}
                          />
                          <span>{getPenaltyMessage(penalty, ui)}</span>
                        </span>
                        <code className="output" dir="ltr" style={{ padding: '0.1rem 0.35rem', fontSize: '0.85em' }}>
                          {ui.penaltyBits.replace(
                            '{n}',
                            formatNumber(lang, penalty.bitsLost, { maximumFractionDigits: 1 }),
                          )}
                        </code>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
                <h3>{ui.scenariosHeading}</h3>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.scenariosNote}
                </p>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colScenario}</th>
                        <th>{ui.colSpeed}</th>
                        <th>{ui.colCrackTime}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.scenarios.map((scenario) => {
                        const meta = getScenarioMeta(scenario.id, ui);
                        const durationText = formatDuration(
                          scenario.seconds,
                          durationLabels,
                          (value, maxDigits) =>
                            formatNumber(lang, value, {
                              maximumFractionDigits: maxDigits,
                            }),
                          scenario.isInfinite,
                        );
                        return (
                          <tr key={scenario.id}>
                            <td>
                              <strong>{meta.title}</strong>
                              <div className="meta">{meta.desc}</div>
                            </td>
                            <td dir="ltr">{formatNumber(lang, scenario.guessesPerSecond)}</td>
                            <td>
                              <strong>{durationText}</strong>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          <p className="meta" style={{ margin: 0 }}>
            {ui.estimateDisclaimer}
          </p>
        </div>
      </div>
    </div>
  );
}
