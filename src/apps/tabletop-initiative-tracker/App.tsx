import { useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconDice5,
  IconInfoCircle,
  IconPlayerPlay,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addCombatant,
  applyHpDelta,
  BOUNDS,
  CONDITION_ORDER,
  createPresetEncounter,
  duplicateCombatant,
  exportEncounterJson,
  formatTurnLogText,
  getEncounterSummary,
  getHpFraction,
  importEncounterJson,
  isBloodied,
  isDefeated,
  nextTurn,
  PRESET_ORDER,
  prevTurn,
  removeCombatant,
  resetRound,
  ROLE_ORDER,
  rollD20,
  rollInitiativeForCombatant,
  rollInitiativeForRoles,
  setActiveCombatant,
  setAutoSkipDefeated,
  setCombatantTempHp,
  toggleCondition,
  undoLastHpChange,
  updateCombatantInitiative,
  updateCombatantNotes,
  validateNewCombatant,
  type Combatant,
  type CombatantRole,
  type CombatErrorKey,
  type ConditionId,
  type EncounterState,
  type LogEntry,
  type LogLabels,
  type NewCombatantInput,
  type PresetId,
} from './combat';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'goblin-ambush': 'presetGoblinAmbush',
  'crypt-skeletons': 'presetCryptSkeletons',
  'young-dragon-lair': 'presetYoungDragonLair',
};

const ROLE_LABEL_KEYS: Record<CombatantRole, string> = {
  pc: 'rolePc',
  monster: 'roleMonster',
  npc: 'roleNpc',
  lair: 'roleLair',
};

const ROLE_ACCENT: Record<CombatantRole, { bg: string; fg: string; border: string }> = {
  pc: { bg: 'rgba(37, 99, 235, 0.14)', fg: '#2563eb', border: '#2563eb' },
  monster: { bg: 'rgba(220, 38, 38, 0.13)', fg: '#dc2626', border: '#dc2626' },
  npc: { bg: 'rgba(13, 148, 136, 0.14)', fg: '#0f766e', border: '#0d9488' },
  lair: { bg: 'rgba(147, 51, 234, 0.14)', fg: '#7e22ce', border: '#9333ea' },
};

const CONDITION_COLORS: Record<ConditionId, { bg: string; fg: string; border: string }> = {
  concentrating: { bg: 'rgba(37, 99, 235, 0.16)', fg: '#1d4ed8', border: '#3b82f6' },
  prone: { bg: 'rgba(217, 119, 6, 0.16)', fg: '#b45309', border: '#f59e0b' },
  poisoned: { bg: 'rgba(22, 163, 74, 0.16)', fg: '#15803d', border: '#22c55e' },
  stunned: { bg: 'rgba(234, 179, 8, 0.18)', fg: '#a16207', border: '#eab308' },
  blinded: { bg: 'rgba(71, 85, 105, 0.18)', fg: '#334155', border: '#64748b' },
  deafened: { bg: 'rgba(100, 116, 139, 0.16)', fg: '#475569', border: '#94a3b8' },
  restrained: { bg: 'rgba(194, 65, 12, 0.15)', fg: '#c2410c', border: '#f97316' },
  invisible: { bg: 'rgba(14, 165, 233, 0.16)', fg: '#0369a1', border: '#38bdf8' },
  frightened: { bg: 'rgba(147, 51, 234, 0.16)', fg: '#7e22ce', border: '#a855f7' },
  charmed: { bg: 'rgba(219, 39, 119, 0.15)', fg: '#be185d', border: '#ec4899' },
  paralyzed: { bg: 'rgba(220, 38, 38, 0.16)', fg: '#b91c1c', border: '#ef4444' },
  blessed: { bg: 'rgba(202, 138, 4, 0.16)', fg: '#854d0e', border: '#facc15' },
};

const QUICK_DELTAS: readonly number[] = [-10, -5, -1, 1, 5, 10];

function conditionUiKey(id: ConditionId): string {
  return `cond_${id}`;
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : '',
  );
}

function formatLogEntry(entry: LogEntry, ui: Record<string, string>): string {
  const condName = entry.detail && `cond_${entry.detail}` in ui
    ? ui[`cond_${entry.detail}`]
    : entry.detail ?? '';
  switch (entry.kind) {
    case 'start':
      return interpolate(ui.logStart, { name: entry.combatantName });
    case 'turn':
      return interpolate(ui.logTurn, { name: entry.combatantName });
    case 'damage':
      if (entry.tempAbsorbed && entry.tempAbsorbed > 0) {
        return interpolate(ui.logDamageTemp, {
          name: entry.combatantName,
          amount: entry.amount ?? 0,
          temp: entry.tempAbsorbed,
          detail: entry.detail ?? '',
        });
      }
      return interpolate(ui.logDamage, {
        name: entry.combatantName,
        amount: entry.amount ?? 0,
        detail: entry.detail ?? '',
      });
    case 'heal':
      return interpolate(ui.logHeal, {
        name: entry.combatantName,
        amount: entry.amount ?? 0,
        detail: entry.detail ?? '',
      });
    case 'temp':
      return interpolate(ui.logTemp, {
        name: entry.combatantName,
        amount: entry.amount ?? 0,
      });
    case 'undo':
      return interpolate(ui.logUndo, {
        name: entry.combatantName,
        detail: entry.detail ?? '',
      });
    case 'roll':
      return interpolate(ui.logRoll, {
        name: entry.combatantName,
        detail: entry.detail ?? '',
      });
    case 'condition_on':
      return interpolate(ui.logCondOn, {
        name: entry.combatantName,
        detail: condName,
      });
    case 'condition_off':
      return interpolate(ui.logCondOff, {
        name: entry.combatantName,
        detail: condName,
      });
    case 'add':
      return interpolate(ui.logAdd, {
        name: entry.combatantName,
        amount: entry.amount ?? 0,
      });
    case 'duplicate':
      return interpolate(ui.logDuplicate, {
        name: entry.combatantName,
        detail: entry.detail ?? '',
      });
    case 'remove':
      return interpolate(ui.logRemove, { name: entry.combatantName });
    case 'reset':
      return interpolate(ui.logReset, { name: entry.combatantName });
  }
}

type DraftForm = {
  name: string;
  role: CombatantRole;
  initiative: string;
  dexMod: string;
  hp: string;
  maxHp: string;
  tempHp: string;
  ac: string;
  notes: string;
};

const EMPTY_DRAFT: DraftForm = {
  name: '',
  role: 'monster',
  initiative: '12',
  dexMod: '2',
  hp: '15',
  maxHp: '15',
  tempHp: '0',
  ac: '14',
  notes: '',
};

function parseIntStrict(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

function toNewInput(draft: DraftForm): NewCombatantInput {
  return {
    name: draft.name,
    role: draft.role,
    initiative: parseIntStrict(draft.initiative),
    dexMod: parseIntStrict(draft.dexMod),
    hp: draft.role === 'lair' ? 0 : parseIntStrict(draft.hp),
    maxHp: draft.role === 'lair' ? 0 : parseIntStrict(draft.maxHp),
    tempHp: draft.role === 'lair' ? 0 : parseIntStrict(draft.tempHp),
    ac: draft.role === 'lair' ? 0 : parseIntStrict(draft.ac),
    notes: draft.notes,
  };
}

function CombatantCard({
  combatant,
  isActive,
  lang,
  ui,
  onSetActive,
  onRollInit,
  onInitChange,
  onHpDelta,
  onSetTempHp,
  onToggleCondition,
  onNotesChange,
  onDuplicate,
  onRemove,
}: {
  combatant: Combatant;
  isActive: boolean;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  onSetActive: () => void;
  onRollInit: () => void;
  onInitChange: (val: number) => void;
  onHpDelta: (delta: number) => void;
  onSetTempHp: (val: number) => void;
  onToggleCondition: (cond: ConditionId) => void;
  onNotesChange: (notes: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const uid = useId();
  const [customAmt, setCustomAmt] = useState('');
  const [tempDraft, setTempDraft] = useState('');
  const [showAllConds, setShowAllConds] = useState(false);

  const defeated = isDefeated(combatant);
  const bloodied = isBloodied(combatant);
  const isLair = combatant.role === 'lair';
  const hpFraction = getHpFraction(combatant);
  const accent = ROLE_ACCENT[combatant.role];

  const barColor = defeated ? '#94a3b8' : bloodied ? '#f59e0b' : '#16a34a';
  const dexStr = combatant.dexMod >= 0 ? `+${combatant.dexMod}` : String(combatant.dexMod);

  const applyCustom = (sign: 1 | -1) => {
    const parsed = parseIntStrict(customAmt);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onHpDelta(sign * Math.round(parsed));
    setCustomAmt('');
  };

  const applyTempDraft = () => {
    const parsed = parseIntStrict(tempDraft);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    onSetTempHp(Math.round(parsed));
    setTempDraft('');
  };

  const activeConditions: ConditionId[] = combatant.conditions;
  const displayConditions: readonly ConditionId[] = showAllConds
    ? CONDITION_ORDER
    : activeConditions;

  return (
    <article
      className="panel stack"
      data-combatant-id={combatant.id}
      style={{
        gap: '0.65rem',
        padding: '0.85rem',
        borderInlineStart: `4px solid ${isActive ? '#f59e0b' : accent.border}`,
        boxShadow: isActive ? '0 0 0 2px rgba(245, 158, 11, 0.35)' : undefined,
        opacity: defeated ? 0.72 : 1,
        background: isActive ? 'rgba(245, 158, 11, 0.06)' : undefined,
      }}
    >
      {/* Header row */}
      <div
        className="row"
        style={{
          flexWrap: 'wrap',
          gap: '0.5rem',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div
          className="row"
          style={{
            gap: '0.6rem',
            alignItems: 'center',
            flexWrap: 'wrap',
            minWidth: 0,
            flex: '1 1 200px',
          }}
        >
          {/* Initiative badge + roll */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.2rem 0.4rem',
              borderRadius: '0.5rem',
              border: '1px solid var(--border, rgba(125,125,125,0.3))',
              background: 'rgba(125,125,125,0.06)',
            }}
          >
            <label
              htmlFor={`${uid}-init`}
              className="meta"
              style={{ fontSize: '0.7rem', fontWeight: 700, margin: 0 }}
            >
              {ui.initShort}
            </label>
            <input
              id={`${uid}-init`}
              type="number"
              min={BOUNDS.minInit}
              max={BOUNDS.maxInit}
              step={1}
              value={combatant.initiative}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) onInitChange(v);
              }}
              style={{
                width: '3.4rem',
                padding: '0.15rem 0.25rem',
                textAlign: 'center',
                fontWeight: 700,
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            />
            <button
              type="button"
              className="btn"
              title={ui.rollOneTitle}
              aria-label={`${ui.rollOneTitle}: ${combatant.name}`}
              onClick={onRollInit}
              style={{ padding: '0.22rem 0.35rem', minHeight: 'auto' }}
            >
              <IconDice5 size={16} aria-hidden />
            </button>
          </div>

          {/* Name + badges */}
          <div style={{ minWidth: 0, flex: '1 1 130px' }}>
            <div
              className="row"
              style={{ gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}
            >
              <strong
                style={{
                  fontSize: '1.02rem',
                  textDecoration: defeated ? 'line-through' : 'none',
                  overflowWrap: 'anywhere',
                }}
              >
                {combatant.name}
              </strong>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '999px',
                  background: accent.bg,
                  color: accent.fg,
                  border: `1px solid ${accent.border}`,
                }}
              >
                {ui[ROLE_LABEL_KEYS[combatant.role]]}
              </span>
              {isActive && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.5rem',
                    borderRadius: '999px',
                    background: '#f59e0b',
                    color: '#111827',
                  }}
                >
                  <IconPlayerPlay size={12} aria-hidden />
                  {ui.badgeActiveTurn}
                </span>
              )}
              {defeated && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '999px',
                    background: 'rgba(100,116,139,0.2)',
                    color: 'inherit',
                    border: '1px solid rgba(100,116,139,0.5)',
                  }}
                >
                  {ui.badgeDefeated}
                </span>
              )}
              {!defeated && bloodied && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '999px',
                    background: 'rgba(245,158,11,0.18)',
                    color: '#b45309',
                    border: '1px solid #f59e0b',
                  }}
                >
                  {ui.badgeBloodied}
                </span>
              )}
            </div>
            <div
              className="meta"
              style={{
                fontSize: '0.78rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.65rem',
                flexWrap: 'wrap',
                marginTop: '0.15rem',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>
                {ui.dexShort} {dexStr}
              </span>
              {!isLair && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <IconShieldCheck size={14} aria-hidden />
                  {ui.acShort} {formatNumber(lang, combatant.ac)}
                </span>
              )}
              {isLair && <span>{ui.badgeLair}</span>}
            </div>
          </div>
        </div>

        {/* Right card actions */}
        <div className="actions" style={{ gap: '0.3rem', flexWrap: 'wrap' }}>
          {!isActive && (
            <button
              type="button"
              className="btn"
              onClick={onSetActive}
              style={{ padding: '0.25rem 0.5rem', fontSize: '0.78rem', minHeight: 'auto' }}
            >
              <IconPlayerPlay size={14} aria-hidden />
              {ui.setActiveBtn}
            </button>
          )}
          <button
            type="button"
            className="btn"
            title={ui.duplicateTitle}
            aria-label={`${ui.duplicateTitle}: ${combatant.name}`}
            onClick={onDuplicate}
            style={{ padding: '0.25rem 0.5rem', fontSize: '0.78rem', minHeight: 'auto' }}
          >
            <IconCopy size={14} aria-hidden />
            {ui.duplicateBtn}
          </button>
          <button
            type="button"
            className="btn"
            title={ui.removeTitle}
            aria-label={`${ui.removeTitle}: ${combatant.name}`}
            onClick={onRemove}
            style={{ padding: '0.25rem 0.45rem', fontSize: '0.78rem', minHeight: 'auto' }}
          >
            <IconTrash size={14} aria-hidden />
          </button>
        </div>
      </div>

      {/* HP section (hidden for Lair Actions) */}
      {!isLair && (
        <div className="stack" style={{ gap: '0.45rem' }}>
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                {ui.hpShort} {formatNumber(lang, combatant.hp)} / {formatNumber(lang, combatant.maxHp)}
              </span>
              <span className="meta" style={{ fontSize: '0.8rem' }} aria-label={ui.hpPctAria}>
                ({formatPercent(lang, hpFraction)})
              </span>
              {combatant.tempHp > 0 && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '999px',
                    background: 'rgba(14, 165, 233, 0.16)',
                    color: '#0369a1',
                    border: '1px solid #38bdf8',
                  }}
                >
                  +{formatNumber(lang, combatant.tempHp)} {ui.tempShort}
                </span>
              )}
            </div>
          </div>

          {/* HP progress bar */}
          <div
            role="progressbar"
            aria-label={`${ui.hpBarAria}: ${combatant.name}`}
            aria-valuemin={0}
            aria-valuemax={combatant.maxHp}
            aria-valuenow={combatant.hp}
            style={{
              width: '100%',
              height: '0.55rem',
              borderRadius: '999px',
              background: 'rgba(125,125,125,0.2)',
              overflow: 'hidden',
              direction: 'ltr',
            }}
          >
            <div
              style={{
                width: `${Math.round(hpFraction * 100)}%`,
                height: '100%',
                background: barColor,
                transition: 'width 160ms ease',
              }}
            />
          </div>

          {/* Quick HP delta buttons & custom damage/heal */}
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.35rem',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              className="actions"
              role="group"
              aria-label={`${ui.quickHpAria}: ${combatant.name}`}
              style={{ gap: '0.25rem', flexWrap: 'wrap' }}
            >
              {QUICK_DELTAS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  className="btn"
                  onClick={() => onHpDelta(delta)}
                  style={{
                    padding: '0.2rem 0.45rem',
                    fontSize: '0.78rem',
                    minHeight: 'auto',
                    fontWeight: 600,
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    color: delta < 0 ? '#dc2626' : '#15803d',
                    borderColor: delta < 0 ? 'rgba(220,38,38,0.35)' : 'rgba(22,163,74,0.35)',
                  }}
                >
                  {delta > 0 ? `+${delta}` : String(delta)}
                </button>
              ))}
            </div>

            <div className="actions" style={{ gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="number"
                min={1}
                max={BOUNDS.maxDeltaAmount}
                step={1}
                placeholder={ui.customHpPlaceholder}
                aria-label={`${ui.customHpPlaceholder}: ${combatant.name}`}
                value={customAmt}
                onChange={(e) => setCustomAmt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyCustom(-1);
                  }
                }}
                style={{
                  width: '4.6rem',
                  padding: '0.2rem 0.35rem',
                  fontSize: '0.82rem',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => applyCustom(-1)}
                style={{
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.78rem',
                  minHeight: 'auto',
                  color: '#dc2626',
                }}
              >
                {ui.applyDamageBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applyCustom(1)}
                style={{
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.78rem',
                  minHeight: 'auto',
                  color: '#15803d',
                }}
              >
                {ui.applyHealBtn}
              </button>
              <input
                type="number"
                min={0}
                max={BOUNDS.maxTempHp}
                step={1}
                placeholder={ui.setTempHpLabel}
                aria-label={`${ui.setTempHpLabel}: ${combatant.name}`}
                value={tempDraft}
                onChange={(e) => setTempDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyTempDraft();
                  }
                }}
                style={{
                  width: '4.6rem',
                  padding: '0.2rem 0.35rem',
                  fontSize: '0.82rem',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={applyTempDraft}
                style={{ padding: '0.2rem 0.45rem', fontSize: '0.78rem', minHeight: 'auto' }}
              >
                {ui.setTempHpBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conditions pills */}
      <div className="stack" style={{ gap: '0.35rem' }}>
        <div
          className="row"
          style={{ gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}
        >
          <button
            type="button"
            className="btn"
            aria-expanded={showAllConds}
            onClick={() => setShowAllConds((prev) => !prev)}
            style={{ padding: '0.16rem 0.45rem', fontSize: '0.74rem', minHeight: 'auto' }}
          >
            <IconAdjustments size={13} aria-hidden />
            {ui.conditionsLabel} ({activeConditions.length})
          </button>
          {displayConditions.map((condId) => {
            const active = activeConditions.includes(condId);
            const colors = CONDITION_COLORS[condId];
            return (
              <button
                key={condId}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleCondition(condId)}
                style={{
                  cursor: 'pointer',
                  fontSize: '0.73rem',
                  fontWeight: active ? 700 : 500,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  border: `1px solid ${active ? colors.border : 'rgba(125,125,125,0.32)'}`,
                  background: active ? colors.bg : 'transparent',
                  color: active ? colors.fg : 'inherit',
                  opacity: active ? 1 : 0.78,
                }}
              >
                {active ? '● ' : ''}
                {ui[conditionUiKey(condId)]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline notes */}
      <label
        htmlFor={`${uid}-notes`}
        className="row"
        style={{ gap: '0.45rem', alignItems: 'center', margin: 0 }}
      >
        <span className="meta" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
          {ui.notesLabel}
        </span>
        <input
          id={`${uid}-notes`}
          type="text"
          maxLength={BOUNDS.maxNotesLength}
          placeholder={ui.notesPlaceholder}
          value={combatant.notes}
          onChange={(e) => onNotesChange(e.target.value)}
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            padding: '0.2rem 0.45rem',
            fontSize: '0.82rem',
          }}
        />
      </label>
    </article>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [state, setState] = useState<EncounterState>(() =>
    createPresetEncounter('goblin-ambush'),
  );
  const [draft, setDraft] = useState<DraftForm>(EMPTY_DRAFT);
  const [draftErrors, setDraftErrors] = useState<CombatErrorKey[]>([]);
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'err';
    messageKey: string;
  } | null>(null);

  const summary = useMemo(() => getEncounterSummary(state.combatants), [state.combatants]);
  const activeCombatant = useMemo(
    () => state.combatants.find((c) => c.id === state.activeCombatantId) ?? null,
    [state.combatants, state.activeCombatantId],
  );

  const logLabels = useMemo<LogLabels>(() => {
    const conditions = {} as Record<ConditionId, string>;
    for (const id of CONDITION_ORDER) {
      conditions[id] = ui[conditionUiKey(id)];
    }
    const roles = {} as Record<CombatantRole, string>;
    for (const r of ROLE_ORDER) {
      roles[r] = ui[ROLE_LABEL_KEYS[r]];
    }
    return {
      header: ui.logHeader,
      roundLabel: ui.roundLabel,
      activeTurnLabel: ui.activeTurnLabel,
      orderHeading: ui.logOrderHeading,
      logHeading: ui.logEventsHeading,
      hpLabel: ui.hpShort,
      tempLabel: ui.tempShort,
      acLabel: ui.acShort,
      lairTag: ui.badgeLair,
      defeatedTag: ui.badgeDefeated,
      conditions,
      roles,
      formatEvent: (entry) => formatLogEntry(entry, ui),
    };
  }, [ui]);

  const turnLogText = useMemo(
    () => formatTurnLogText(state, logLabels),
    [state, logLabels],
  );
  const exportJson = useMemo(() => exportEncounterJson(state), [state]);

  const loadPreset = (presetId: PresetId) => {
    setState(createPresetEncounter(presetId));
    setImportFeedback(null);
    setDraftErrors([]);
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const input = toNewInput(draft);
    const errors = validateNewCombatant(input, state.combatants.length);
    if (errors.length > 0) {
      setDraftErrors(errors);
      return;
    }
    setState((prev) => addCombatant(prev, input));
    setDraftErrors([]);
    setDraft((prev) => ({
      ...EMPTY_DRAFT,
      role: prev.role,
      dexMod: prev.dexMod,
      ac: prev.ac,
      maxHp: prev.maxHp,
      hp: prev.maxHp,
    }));
  };

  const handleRollDraftInit = () => {
    const dex = parseIntStrict(draft.dexMod);
    const mod = Number.isFinite(dex) ? Math.round(dex) : 0;
    const rolled = Math.max(BOUNDS.minInit, Math.min(BOUNDS.maxInit, rollD20() + mod));
    setDraft((prev) => ({ ...prev, initiative: String(rolled) }));
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > BOUNDS.maxJsonBytes) {
      setImportFeedback({ kind: 'err', messageKey: 'errImportTooLarge' });
      return;
    }
    try {
      const text = await file.text();
      const result = importEncounterJson(text);
      if (!result.ok) {
        setImportFeedback({ kind: 'err', messageKey: result.errorKey });
        return;
      }
      setState(result.state);
      setDraftErrors([]);
      setImportFeedback({ kind: 'ok', messageKey: 'importSuccess' });
    } catch {
      setImportFeedback({ kind: 'err', messageKey: 'errImportInvalidJson' });
    }
  };

  const recentEvents: LogEntry[] = useMemo(
    () => [...state.log].reverse().slice(0, 10),
    [state.log],
  );

  const totalHpFraction = summary.totalMaxHp > 0
    ? Math.max(0, Math.min(1, summary.totalHpRemaining / summary.totalMaxHp))
    : 0;

  return (
    <div className="stack" dir={dir}>
      {/* Privacy badge & presets bar */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.28rem 0.65rem',
              borderRadius: '999px',
              background: 'rgba(22, 163, 74, 0.12)',
              color: '#15803d',
              border: '1px solid rgba(22, 163, 74, 0.35)',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <IconShieldLock size={16} aria-hidden />
            <span>{ui.privacyBadge}</span>
          </div>

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}
          >
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}
            >
              <IconSparkles size={15} aria-hidden />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${state.presetId === presetId ? 'primary' : ''}`}
                  aria-pressed={state.presetId === presetId}
                  onClick={() => loadPreset(presetId)}
                  style={{ padding: '0.3rem 0.65rem', fontSize: '0.84rem' }}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Round & turn controls */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="row" style={{ gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                padding: '0.4rem 0.8rem',
                borderRadius: '0.6rem',
                border: '1px solid rgba(245, 158, 11, 0.5)',
                background: 'rgba(245, 158, 11, 0.14)',
                fontWeight: 800,
                fontSize: '1.08rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {ui.roundLabel} {formatNumber(lang, state.round)}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="meta" style={{ fontSize: '0.76rem' }}>
                {ui.activeTurnLabel}
              </div>
              <strong style={{ fontSize: '1.04rem', overflowWrap: 'anywhere' }}>
                {activeCombatant ? activeCombatant.name : '—'}
              </strong>
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn"
              disabled={state.combatants.length === 0}
              onClick={() => setState((prev) => prevTurn(prev))}
            >
              <IconChevronLeft size={17} aria-hidden />
              {ui.prevTurn}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={state.combatants.length === 0}
              onClick={() => setState((prev) => nextTurn(prev))}
            >
              {ui.nextTurn}
              <IconChevronRight size={17} aria-hidden />
            </button>
            <button
              type="button"
              className="btn"
              disabled={state.combatants.length === 0}
              onClick={() => setState((prev) => resetRound(prev))}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetRound}
            </button>
          </div>
        </div>

        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.6rem',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--border, rgba(125,125,125,0.2))',
          }}
        >
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn"
              disabled={state.combatants.length === 0}
              onClick={() => setState((prev) => rollInitiativeForRoles(prev, ['monster']))}
            >
              <IconDice5 size={16} aria-hidden />
              {ui.rollAllMonsters}
            </button>
            <button
              type="button"
              className="btn"
              disabled={state.combatants.length === 0}
              onClick={() => setState((prev) => rollInitiativeForRoles(prev, ['monster', 'npc']))}
            >
              <IconDice5 size={16} aria-hidden />
              {ui.rollAllNpcMonsters}
            </button>
            <button
              type="button"
              className="btn"
              disabled={state.hpHistory.length === 0}
              title={state.hpHistory.length === 0 ? ui.undoEmpty : ui.undoHp}
              onClick={() => setState((prev) => undoLastHpChange(prev))}
            >
              <IconArrowBackUp size={16} aria-hidden />
              {ui.undoHp}
              {state.hpHistory.length > 0 && (
                <span
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    padding: '0 0.35rem',
                    borderRadius: '999px',
                    background: 'rgba(125,125,125,0.2)',
                  }}
                >
                  {formatNumber(lang, state.hpHistory.length)}
                </span>
              )}
            </button>
          </div>

          <label
            htmlFor={`${uid}-autoskip`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: 'pointer',
              margin: 0,
              fontSize: '0.88rem',
              fontWeight: 500,
            }}
          >
            <input
              id={`${uid}-autoskip`}
              type="checkbox"
              checked={state.autoSkipDefeated}
              onChange={(e) => setState((prev) => setAutoSkipDefeated(prev, e.target.checked))}
            />
            <span>{ui.autoSkipDefeated}</span>
          </label>
        </div>

        {/* Summary stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '0.55rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.summaryPartyLabel}</span>
            <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.pcsAlive)} / {formatNumber(lang, summary.pcsTotal)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.summaryEnemiesLabel}</span>
            <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.enemiesAlive)} / {formatNumber(lang, summary.enemiesTotal)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.summaryDefeatedLabel}</span>
            <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.defeated)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.summaryTotalHpLabel}</span>
            <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.totalHpRemaining)} / {formatNumber(lang, summary.totalMaxHp)}{' '}
              <span className="meta" style={{ fontSize: '0.78rem', fontWeight: 500 }}>
                ({formatPercent(lang, totalHpFraction)})
              </span>
            </strong>
          </div>
        </div>
      </section>

      {/* Main split workbench */}
      <div className="split">
        {/* Primary column: Initiative list */}
        <section className="stack" aria-label={ui.initiativeOrderHeading}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
          >
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDice5 size={20} aria-hidden />
              {ui.initiativeOrderHeading}
            </h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.combatantCountLabel}: {formatNumber(lang, state.combatants.length)}
            </span>
          </div>

          {state.combatants.length === 0 ? (
            <div className="panel stack" style={{ alignItems: 'center', textAlign: 'center', padding: '2rem 1rem' }}>
              <IconInfoCircle size={28} aria-hidden />
              <strong>{ui.emptyEncounterTitle}</strong>
              <span className="meta">{ui.emptyEncounterBody}</span>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              {state.combatants.map((combatant) => (
                <CombatantCard
                  key={combatant.id}
                  combatant={combatant}
                  isActive={combatant.id === state.activeCombatantId}
                  lang={lang}
                  ui={ui}
                  onSetActive={() => setState((prev) => setActiveCombatant(prev, combatant.id))}
                  onRollInit={() => setState((prev) => rollInitiativeForCombatant(prev, combatant.id))}
                  onInitChange={(val) =>
                    setState((prev) => updateCombatantInitiative(prev, combatant.id, val))
                  }
                  onHpDelta={(delta) => setState((prev) => applyHpDelta(prev, combatant.id, delta))}
                  onSetTempHp={(val) =>
                    setState((prev) => setCombatantTempHp(prev, combatant.id, val))
                  }
                  onToggleCondition={(cond) =>
                    setState((prev) => toggleCondition(prev, combatant.id, cond))
                  }
                  onNotesChange={(notes) =>
                    setState((prev) => updateCombatantNotes(prev, combatant.id, notes))
                  }
                  onDuplicate={() => setState((prev) => duplicateCombatant(prev, combatant.id))}
                  onRemove={() => setState((prev) => removeCombatant(prev, combatant.id))}
                />
              ))}
            </div>
          )}
        </section>

        {/* Secondary column: Add combatant, recent log, export/import */}
        <aside className="stack">
          {/* Add Combatant form */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconPlus size={19} aria-hidden />
              {ui.addHeading}
            </h2>

            {draftErrors.length > 0 && (
              <div
                role="alert"
                style={{
                  padding: '0.6rem 0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #dc2626',
                  background: 'rgba(220, 38, 38, 0.08)',
                }}
              >
                <div className="row" style={{ gap: '0.35rem', alignItems: 'center', justifyContent: 'flex-start' }}>
                  <IconAlertTriangle size={16} aria-hidden />
                  <strong>{ui.fixErrorsTitle}</strong>
                </div>
                <ul style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.2rem', fontSize: '0.86rem' }}>
                  {draftErrors.map((errKey) => (
                    <li key={errKey}>{ui[errKey]}</li>
                  ))}
                </ul>
              </div>
            )}

            <form className="stack" style={{ gap: '0.65rem' }} onSubmit={handleAddSubmit} noValidate>
              <div className="pair">
                <label htmlFor={`${uid}-name`}>
                  <span>{ui.fieldName}</span>
                  <input
                    id={`${uid}-name`}
                    type="text"
                    maxLength={BOUNDS.maxNameLength}
                    placeholder={ui.fieldNamePlaceholder}
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </label>

                <label htmlFor={`${uid}-role`}>
                  <span>{ui.fieldRole}</span>
                  <select
                    id={`${uid}-role`}
                    value={draft.role}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, role: e.target.value as CombatantRole }))
                    }
                  >
                    {ROLE_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {ui[ROLE_LABEL_KEYS[r]]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label htmlFor={`${uid}-init`}>
                  <span>{ui.fieldInit}</span>
                  <div className="row" style={{ gap: '0.35rem' }}>
                    <input
                      id={`${uid}-init`}
                      type="number"
                      min={BOUNDS.minInit}
                      max={BOUNDS.maxInit}
                      step={1}
                      value={draft.initiative}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, initiative: e.target.value }))
                      }
                      style={{ flex: '1 1 auto', minWidth: 0, direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={handleRollDraftInit}
                      title={ui.rollInitDraftBtn}
                      style={{ padding: '0.3rem 0.5rem', minHeight: 'auto' }}
                    >
                      <IconDice5 size={16} aria-hidden />
                    </button>
                  </div>
                </label>

                <label htmlFor={`${uid}-dex`}>
                  <span>{ui.fieldDexMod}</span>
                  <input
                    id={`${uid}-dex`}
                    type="number"
                    min={BOUNDS.minDexMod}
                    max={BOUNDS.maxDexMod}
                    step={1}
                    value={draft.dexMod}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dexMod: e.target.value }))}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>
              </div>

              {draft.role !== 'lair' && (
                <>
                  <div className="pair">
                    <label htmlFor={`${uid}-hp`}>
                      <span>{ui.fieldCurrentHp}</span>
                      <input
                        id={`${uid}-hp`}
                        type="number"
                        min={BOUNDS.minHp}
                        max={BOUNDS.maxHp}
                        step={1}
                        value={draft.hp}
                        onChange={(e) => setDraft((prev) => ({ ...prev, hp: e.target.value }))}
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      />
                    </label>

                    <label htmlFor={`${uid}-maxhp`}>
                      <span>{ui.fieldMaxHp}</span>
                      <input
                        id={`${uid}-maxhp`}
                        type="number"
                        min={1}
                        max={BOUNDS.maxHp}
                        step={1}
                        value={draft.maxHp}
                        onChange={(e) => {
                          const nextMax = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            maxHp: nextMax,
                            hp: prev.hp === prev.maxHp ? nextMax : prev.hp,
                          }));
                        }}
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      />
                    </label>
                  </div>

                  <div className="pair">
                    <label htmlFor={`${uid}-temphp`}>
                      <span>{ui.fieldTempHp}</span>
                      <input
                        id={`${uid}-temphp`}
                        type="number"
                        min={BOUNDS.minTempHp}
                        max={BOUNDS.maxTempHp}
                        step={1}
                        value={draft.tempHp}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, tempHp: e.target.value }))
                        }
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      />
                    </label>

                    <label htmlFor={`${uid}-ac`}>
                      <span>{ui.fieldAc}</span>
                      <input
                        id={`${uid}-ac`}
                        type="number"
                        min={BOUNDS.minAc}
                        max={BOUNDS.maxAc}
                        step={1}
                        value={draft.ac}
                        onChange={(e) => setDraft((prev) => ({ ...prev, ac: e.target.value }))}
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      />
                    </label>
                  </div>
                </>
              )}

              <label htmlFor={`${uid}-draft-notes`}>
                <span>{ui.fieldNotes}</span>
                <input
                  id={`${uid}-draft-notes`}
                  type="text"
                  maxLength={BOUNDS.maxNotesLength}
                  placeholder={ui.fieldNotesPlaceholder}
                  value={draft.notes}
                  onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </label>

              <button type="submit" className="btn primary">
                <IconPlus size={17} aria-hidden />
                {ui.addCombatantBtn}
              </button>
            </form>
          </section>

          {/* Recent Activity Feed */}
          <section className="panel stack" style={{ gap: '0.55rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>{ui.recentEventsHeading}</h2>
              <span className="meta" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
                {ui.undoStackBadge}: {formatNumber(lang, state.hpHistory.length)}/{formatNumber(lang, BOUNDS.maxUndoStack)}
              </span>
            </div>
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
                maxHeight: '13rem',
                overflowY: 'auto',
              }}
            >
              {recentEvents.map((entry) => (
                <li
                  key={entry.id}
                  style={{
                    fontSize: '0.82rem',
                    padding: '0.3rem 0.45rem',
                    borderRadius: '0.4rem',
                    background: 'rgba(125,125,125,0.08)',
                  }}
                >
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    [R{entry.round}]
                  </strong>{' '}
                  {formatLogEntry(entry, ui)}
                </li>
              ))}
            </ul>
          </section>

          {/* Turn Log & Local JSON Backup */}
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.backupHeading}</h2>
            <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
              {ui.backupNote}
            </p>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <Download
                common={common}
                text={exportJson}
                name="encounter-backup.json"
                type="application/json"
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden />
                {ui.importJsonBtn}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                aria-label={ui.importJsonBtn}
                onChange={handleImportFile}
                style={{ display: 'none' }}
              />
              <Copy text={turnLogText} common={common}>
                {ui.copyTurnLogLabel}
              </Copy>
            </div>

            {importFeedback && (
              <div
                role={importFeedback.kind === 'err' ? 'alert' : 'status'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.84rem',
                  padding: '0.4rem 0.65rem',
                  borderRadius: '0.45rem',
                  border: `1px solid ${importFeedback.kind === 'err' ? '#dc2626' : '#16a34a'}`,
                  color: importFeedback.kind === 'err' ? '#dc2626' : '#15803d',
                  background:
                    importFeedback.kind === 'err'
                      ? 'rgba(220,38,38,0.08)'
                      : 'rgba(22,163,74,0.1)',
                }}
              >
                {importFeedback.kind === 'err' ? (
                  <IconAlertTriangle size={16} aria-hidden />
                ) : (
                  <IconCheck size={16} aria-hidden />
                )}
                <span>{ui[importFeedback.messageKey]}</span>
              </div>
            )}

            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}>
                {ui.showLogLabel}
              </summary>
              <pre
                dir="ltr"
                className="output"
                style={{
                  marginTop: '0.5rem',
                  maxHeight: '14rem',
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: '0.78rem',
                  direction: 'ltr',
                }}
              >
                {turnLogText}
              </pre>
            </details>
          </section>
        </aside>
      </div>
    </div>
  );
}
