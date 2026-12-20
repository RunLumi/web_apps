import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BAR_PRESETS,
  COLLAR_PAIR_TOTAL,
  COLLAR_PER_SIDE,
  MAX_BAR_WEIGHT,
  MAX_PLATE_PAIRS,
  MAX_TARGET_WEIGHT,
  computeBuiltLoad,
  createInventoryPreset,
  formatPlateShortList,
  generateWarmupRamp,
  getBarPresetWeight,
  getPlatesForUnit,
  kgToLb,
  lbToKg,
  plateKey,
  solveBarbellLoad,
  type BarPresetId,
  type CalculatorMode,
  type InventoryPresetId,
  type LoadedPlate,
  type PlateInventory,
  type PlateSpec,
  type ValidationError,
  type WeightUnit,
} from './barbell';

const QUICK_TARGETS: Record<WeightUnit, readonly number[]> = {
  kg: [60, 80, 100, 140, 180, 220],
  lb: [135, 185, 225, 275, 315, 405],
};

function fmtWeight(value: number, lang: AppProps['lang'], maxDigits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
}

function fmtSignedWeight(value: number, lang: AppProps['lang']): string {
  const abs = Math.abs(value);
  const formatted = fmtWeight(abs, lang, 2);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

function parseDecimal(raw: string): number {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function getBarPresetLabel(id: BarPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'mens':
      return ui.barMens;
    case 'womens':
      return ui.barWomens;
    case 'trap':
      return ui.barTrap;
    case 'ez':
      return ui.barEz;
    case 'training':
      return ui.barTraining;
    case 'custom':
      return ui.barCustom;
  }
}

function getErrorText(error: ValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalidBar':
      return ui.errorInvalidBar;
    case 'invalidTarget':
      return ui.errorInvalidTarget;
    case 'belowBar':
      return ui.errorBelowBar;
    case 'belowBarWithCollars':
      return ui.errorBelowBarWithCollars;
  }
}

function getRepsLabel(percent: number, ui: Record<string, string>): string {
  switch (percent) {
    case 40:
      return ui.reps40;
    case 50:
      return ui.reps50;
    case 60:
      return ui.reps60;
    case 70:
      return ui.reps70;
    case 75:
      return ui.reps75;
    case 80:
      return ui.reps80;
    case 85:
      return ui.reps85;
    case 90:
      return ui.reps90;
    case 95:
      return ui.reps95;
    case 100:
      return ui.reps100;
    default:
      return '';
  }
}

function unitShort(unit: WeightUnit, ui: Record<string, string>): string {
  return unit === 'kg' ? ui.kgShort : ui.lbShort;
}

function PlateChip({
  plate,
  count,
  unitLabel,
  onClick,
  ariaLabel,
}: {
  plate: PlateSpec;
  count?: number;
  unitLabel: string;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.28rem',
    padding: '0.22rem 0.55rem',
    borderRadius: '999px',
    fontSize: '0.82rem',
    fontWeight: 700,
    lineHeight: 1.2,
    backgroundColor: plate.fill,
    color: plate.textColor,
    border: `1.5px solid ${plate.stroke}`,
    whiteSpace: 'nowrap' as const,
    cursor: onClick ? 'pointer' : 'default',
  };

  const label = count !== undefined ? `${count}×${plate.label} ${unitLabel}` : `${plate.label} ${unitLabel}`;

  if (onClick) {
    return (
      <button type="button" style={style} onClick={onClick} aria-label={ariaLabel ?? label} dir="ltr">
        {label}
      </button>
    );
  }

  return (
    <span style={style} dir="ltr">
      {label}
    </span>
  );
}

function BarbellSleeveSvg({
  plates,
  useCollars,
  interactiveRemove,
  onRemovePlate,
  unitLabel,
  ui,
}: {
  plates: readonly PlateSpec[];
  useCollars: boolean;
  interactiveRemove: boolean;
  onRemovePlate?: (weight: number) => void;
  unitLabel: string;
  ui: Record<string, string>;
}) {
  const height = 228;
  const centerY = height / 2;
  const shaftStartX = 8;
  const shaftWidth = 76;
  const flangeX = shaftStartX + shaftWidth;
  const flangeWidth = 14;
  const sleeveStartX = flangeX + flangeWidth;
  const collarWidth = useCollars ? 28 : 0;
  const plateGap = 3;

  const platesTotalWidth = plates.reduce((sum, plate) => sum + plate.widthPx + plateGap, 0);
  const minSleeveWidth = 196;
  const sleeveWidth = Math.max(minSleeveWidth, platesTotalWidth + collarWidth + 38);
  const viewWidth = sleeveStartX + sleeveWidth + 16;

  let cursorX = sleeveStartX + 4;
  const positionedPlates = plates.map((plate, index) => {
    const x = cursorX;
    cursorX += plate.widthPx + plateGap;
    return { plate, x, index };
  });

  const collarX = cursorX + 2;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${viewWidth} ${height}`}
        role="img"
        aria-label={ui.visualizerAriaLabel}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          maxWidth: '100%',
          minWidth: '280px',
        }}
      >
        <defs>
          <linearGradient id="bb-steel-shaft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="35%" stopColor="#f8fafc" />
            <stop offset="65%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id="bb-steel-sleeve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="30%" stopColor="#f1f5f9" />
            <stop offset="70%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="bb-collar-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="35%" stopColor="#cbd5e1" />
            <stop offset="75%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
        </defs>

        {/* Subtle background guide line */}
        <line
          x1={0}
          y1={centerY}
          x2={viewWidth}
          y2={centerY}
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeDasharray="4 4"
          strokeWidth={1}
        />

        {/* Barbell shaft */}
        <rect
          x={shaftStartX}
          y={centerY - 9}
          width={shaftWidth}
          height={18}
          rx={2}
          fill="url(#bb-steel-shaft)"
          stroke="#475569"
          strokeWidth={1}
        />

        {/* Knurling hatch lines on shaft */}
        {[18, 24, 30, 36, 42, 48, 54, 60, 66, 72].map((kx) => (
          <line
            key={kx}
            x1={kx}
            y1={centerY - 8}
            x2={kx - 3}
            y2={centerY + 8}
            stroke="#334155"
            strokeOpacity={0.28}
            strokeWidth={1}
          />
        ))}

        {/* Inner sleeve flange stop */}
        <rect
          x={flangeX}
          y={centerY - 26}
          width={flangeWidth}
          height={52}
          rx={3}
          fill="url(#bb-steel-sleeve)"
          stroke="#334155"
          strokeWidth={1.2}
        />

        {/* Sleeve cylinder */}
        <rect
          x={sleeveStartX}
          y={centerY - 14}
          width={sleeveWidth}
          height={28}
          rx={3}
          fill="url(#bb-steel-sleeve)"
          stroke="#334155"
          strokeWidth={1}
        />

        {/* Sleeve end cap ring */}
        <rect
          x={sleeveStartX + sleeveWidth - 8}
          y={centerY - 15.5}
          width={8}
          height={31}
          rx={2}
          fill="#475569"
          stroke="#1e293b"
          strokeWidth={1}
        />

        {/* Empty state hint on sleeve */}
        {plates.length === 0 && (
          <text
            x={sleeveStartX + sleeveWidth / 2}
            y={centerY - 28}
            textAnchor="middle"
            fontSize="12"
            fill="currentColor"
            fillOpacity={0.72}
          >
            {ui.visualizerEmptySleeve}
          </text>
        )}

        {/* Stacked IPF color-coded plates */}
        {positionedPlates.map(({ plate, x, index }) => {
          const y = centerY - plate.heightPx / 2;
          const fontSize = plate.label.length >= 4 ? 9 : plate.widthPx >= 20 ? 11.5 : plate.widthPx >= 14 ? 10 : 8.5;
          const textX = x + plate.widthPx / 2;
          const canClick = interactiveRemove && Boolean(onRemovePlate);
          const removeAria = `${ui.buildRemoveAria} ${plate.label} ${unitLabel}`;

          return (
            <g
              key={`${plate.weight}-${index}`}
              role={canClick ? 'button' : undefined}
              tabIndex={canClick ? 0 : undefined}
              aria-label={canClick ? removeAria : undefined}
              onClick={canClick ? () => onRemovePlate?.(plate.weight) : undefined}
              onKeyDown={
                canClick
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRemovePlate?.(plate.weight);
                      }
                    }
                  : undefined
              }
              style={{ cursor: canClick ? 'pointer' : 'default', outline: 'none' }}
            >
              {/* Plate outer body */}
              <rect
                x={x}
                y={y}
                width={plate.widthPx}
                height={plate.heightPx}
                rx={4}
                fill={plate.fill}
                stroke={plate.stroke}
                strokeWidth={1.6}
              />
              {/* Subtle top highlight bevel */}
              <rect
                x={x + 2}
                y={y + 3}
                width={Math.max(2, plate.widthPx - 4)}
                height={Math.min(18, plate.heightPx * 0.14)}
                rx={2}
                fill="#ffffff"
                fillOpacity={plate.isLight ? 0.35 : 0.22}
              />
              {/* Subtle bottom shadow bevel */}
              <rect
                x={x + 2}
                y={y + plate.heightPx - Math.min(16, plate.heightPx * 0.12) - 2}
                width={Math.max(2, plate.widthPx - 4)}
                height={Math.min(16, plate.heightPx * 0.12)}
                rx={2}
                fill="#000000"
                fillOpacity={0.18}
              />
              {/* Rotated or upright crisp weight label */}
              {plate.heightPx >= 76 && plate.widthPx >= 16 ? (
                <text
                  x={textX}
                  y={centerY + 4}
                  textAnchor="middle"
                  fontSize={fontSize}
                  fontWeight={800}
                  fill={plate.textColor}
                >
                  {plate.label}
                </text>
              ) : (
                <text
                  x={textX}
                  y={centerY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={fontSize}
                  fontWeight={800}
                  fill={plate.textColor}
                  transform={`rotate(-90 ${textX} ${centerY})`}
                >
                  {plate.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Competition collar clamp */}
        {useCollars && (
          <g>
            <rect
              x={collarX}
              y={centerY - 26}
              width={24}
              height={52}
              rx={4}
              fill="url(#bb-collar-grad)"
              stroke="#0f172a"
              strokeWidth={1.4}
            />
            <rect
              x={collarX + 6}
              y={centerY - 34}
              width={12}
              height={9}
              rx={2}
              fill="#334155"
              stroke="#0f172a"
              strokeWidth={1}
            />
            <text
              x={collarX + 12}
              y={centerY + 42}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight={700}
              fill="currentColor"
              fillOpacity={0.78}
            >
              {ui.collarTag}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalculatorMode>('target');
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [targetInput, setTargetInput] = useState('100');
  const [barPreset, setBarPreset] = useState<BarPresetId>('mens');
  const [customBarInput, setCustomBarInput] = useState('20');
  const [useCollars, setUseCollars] = useState(false);

  const [inventoryPreset, setInventoryPreset] = useState<InventoryPresetId>('commercial');
  const [inventories, setInventories] = useState<Record<WeightUnit, PlateInventory>>(() => ({
    kg: createInventoryPreset('kg', 'commercial'),
    lb: createInventoryPreset('lb', 'commercial'),
  }));

  const [builtCounts, setBuiltCounts] = useState<Record<WeightUnit, Record<string, number>>>({
    kg: { '25': 1, '15': 1 },
    lb: { '45': 2 },
  });

  const activePlates = getPlatesForUnit(unit);
  const activeInventory = inventories[unit];
  const isUnlimited = inventoryPreset === 'unlimited';
  const currentUnitLabel = unitShort(unit, ui);
  const oppositeUnitLabel = unit === 'kg' ? ui.lbShort : ui.kgShort;

  const activeBarWeight = useMemo(() => {
    if (barPreset === 'custom') {
      return parseDecimal(customBarInput);
    }
    return getBarPresetWeight(barPreset, unit);
  }, [barPreset, customBarInput, unit]);

  const handleUnitChange = (nextUnit: WeightUnit) => {
    if (nextUnit === unit) return;
    const parsedTarget = parseDecimal(targetInput);
    if (Number.isFinite(parsedTarget) && parsedTarget > 0) {
      const converted = nextUnit === 'lb' ? kgToLb(parsedTarget) : lbToKg(parsedTarget);
      const step = nextUnit === 'lb' ? 5 : 2.5;
      const rounded = Math.round(converted / step) * step;
      setTargetInput(String(rounded));
    } else {
      setTargetInput(nextUnit === 'kg' ? '100' : '225');
    }

    if (barPreset === 'custom') {
      const parsedBar = parseDecimal(customBarInput);
      if (Number.isFinite(parsedBar) && parsedBar > 0) {
        const convertedBar = nextUnit === 'lb' ? kgToLb(parsedBar) : lbToKg(parsedBar);
        setCustomBarInput(String(Math.round(convertedBar * 2) / 2));
      } else {
        setCustomBarInput(nextUnit === 'kg' ? '20' : '45');
      }
    }

    setUnit(nextUnit);
  };

  const applyInventoryPreset = (preset: InventoryPresetId) => {
    setInventoryPreset(preset);
    setInventories((prev) => ({
      ...prev,
      [unit]: createInventoryPreset(unit, preset),
    }));
  };

  const updateInventoryEntry = (weight: number, patch: { enabled?: boolean; pairs?: number }) => {
    const key = plateKey(weight);
    if (inventoryPreset === 'unlimited') {
      setInventoryPreset('commercial');
    }
    setInventories((prev) => {
      const current = prev[unit][key] ?? { enabled: true, pairs: 2 };
      const nextPairs =
        patch.pairs !== undefined
          ? Math.max(1, Math.min(MAX_PLATE_PAIRS, Math.floor(patch.pairs)))
          : current.pairs;
      const nextEnabled = patch.enabled !== undefined ? patch.enabled : current.enabled;
      return {
        ...prev,
        [unit]: {
          ...prev[unit],
          [key]: { enabled: nextEnabled, pairs: nextPairs },
        },
      };
    });
  };

  const adjustBuiltPlate = (weight: number, delta: number) => {
    const key = plateKey(weight);
    setBuiltCounts((prev) => {
      const current = prev[unit][key] ?? 0;
      const next = Math.max(0, Math.min(MAX_PLATE_PAIRS, current + delta));
      const updatedUnit = { ...prev[unit] };
      if (next === 0) {
        delete updatedUnit[key];
      } else {
        updatedUnit[key] = next;
      }
      return {
        ...prev,
        [unit]: updatedUnit,
      };
    });
  };

  const clearBuiltBar = () => {
    setBuiltCounts((prev) => ({
      ...prev,
      [unit]: {},
    }));
  };

  const targetResult = useMemo(() => {
    if (mode !== 'target') return null;
    return solveBarbellLoad({
      targetWeight: parseDecimal(targetInput),
      unit,
      barWeight: activeBarWeight,
      useCollars,
      inventory: activeInventory,
      unlimited: isUnlimited,
    });
  }, [mode, targetInput, unit, activeBarWeight, useCollars, activeInventory, isUnlimited]);

  const validBuiltBar =
    Number.isFinite(activeBarWeight) &&
    activeBarWeight > 0 &&
    activeBarWeight <= MAX_BAR_WEIGHT[unit];

  const builtResult = useMemo(() => {
    return computeBuiltLoad({
      unit,
      barWeight: validBuiltBar ? activeBarWeight : unit === 'kg' ? 20 : 45,
      useCollars,
      countsPerSide: builtCounts[unit],
    });
  }, [unit, activeBarWeight, validBuiltBar, useCollars, builtCounts]);

  const activeError: ValidationError | null =
    mode === 'target'
      ? targetResult && !targetResult.ok
        ? targetResult.error
        : null
      : !validBuiltBar
        ? 'invalidBar'
        : null;

  const displayPlates: readonly PlateSpec[] =
    mode === 'target'
      ? targetResult?.ok
        ? targetResult.value.expandedPlates
        : []
      : builtResult.expandedPlates;

  const displayPerSide: readonly LoadedPlate[] =
    mode === 'target'
      ? targetResult?.ok
        ? targetResult.value.platesPerSide
        : []
      : builtResult.platesPerSide;

  const displayTotal =
    mode === 'target'
      ? targetResult?.ok
        ? targetResult.value.achievableTotal
        : null
      : validBuiltBar
        ? builtResult.totalWeight
        : null;

  const displayOpposite =
    mode === 'target'
      ? targetResult?.ok
        ? unit === 'kg'
          ? targetResult.value.convertedTotalLb
          : targetResult.value.convertedTotalKg
        : null
      : validBuiltBar
        ? unit === 'kg'
          ? builtResult.convertedTotalLb
          : builtResult.convertedTotalKg
        : null;

  const displayPlateCount =
    mode === 'target'
      ? targetResult?.ok
        ? targetResult.value.totalPlateCount
        : 0
      : builtResult.totalPlateCount;

  const displayPerSideWeight =
    mode === 'target'
      ? targetResult?.ok
        ? targetResult.value.loadedPerSide
        : 0
      : builtResult.loadedPerSide;

  const collarPairWeight = useCollars ? COLLAR_PAIR_TOTAL[unit] : 0;
  const barPlusCollars = validBuiltBar ? activeBarWeight + collarPairWeight : null;

  const warmupBaseWeight = useMemo(() => {
    if (mode === 'target') {
      const parsed = parseDecimal(targetInput);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    return validBuiltBar && builtResult.totalWeight > 0 ? builtResult.totalWeight : null;
  }, [mode, targetInput, validBuiltBar, builtResult.totalWeight]);

  const warmupRows = useMemo(() => {
    if (warmupBaseWeight === null || !validBuiltBar) return [];
    return generateWarmupRamp({
      oneRepMax: warmupBaseWeight,
      unit,
      barWeight: activeBarWeight,
      useCollars,
      inventory: activeInventory,
      unlimited: isUnlimited,
    });
  }, [warmupBaseWeight, validBuiltBar, unit, activeBarWeight, useCollars, activeInventory, isUnlimited]);

  const copySummaryText = useMemo(() => {
    if (displayTotal === null || !validBuiltBar) return '';
    const perSideText =
      displayPerSide.length > 0 ? formatPlateShortList(displayPerSide, unit) : ui.copyNone;
    return [
      `${ui.copySummaryHeader} (${currentUnitLabel})`,
      `${ui.copyTotalLine}: ${fmtWeight(displayTotal, lang)} ${currentUnitLabel} (${displayOpposite !== null ? `${fmtWeight(displayOpposite, lang, 1)} ${oppositeUnitLabel}` : ''})`,
      `${ui.copyBarLine}: ${fmtWeight(activeBarWeight, lang)} ${currentUnitLabel}`,
      `${ui.copyCollarsLine}: ${useCollars ? `${ui.copyYes} (${fmtWeight(COLLAR_PAIR_TOTAL[unit], lang)} ${currentUnitLabel})` : ui.copyNo}`,
      `${ui.copyPerSideLine}: ${perSideText} (${fmtWeight(displayPerSideWeight, lang)} ${currentUnitLabel})`,
    ].join('\n');
  }, [
    displayTotal,
    validBuiltBar,
    displayPerSide,
    unit,
    currentUnitLabel,
    oppositeUnitLabel,
    displayOpposite,
    activeBarWeight,
    useCollars,
    displayPerSideWeight,
    lang,
    ui,
  ]);

  const csvText = useMemo(() => {
    if (!warmupRows.length) return '';
    const headers = [
      ui.colPercent,
      `${ui.colTarget} (${currentUnitLabel})`,
      `${ui.colAchievable} (${currentUnitLabel})`,
      ui.colPlatesSide,
      ui.colReps,
    ];
    const lines = warmupRows.map((row) => [
      `${row.percent}%`,
      String(row.rawTarget),
      String(row.achievableTotal),
      row.belowMinimum
        ? ui.belowMinBadge
        : row.platesPerSide.length > 0
          ? formatPlateShortList(row.platesPerSide, unit)
          : ui.noPlatesChip,
      getRepsLabel(row.percent, ui),
    ]);
    return [headers, ...lines]
      .map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','))
      .join('\r\n');
  }, [warmupRows, currentUnitLabel, unit, ui]);

  const loadWeightOntoBar = (weight: number) => {
    setMode('target');
    setTargetInput(String(weight));
  };

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.controlsHeading}</h2>

          <div role="group" aria-label={ui.modeGroupLabel} className="actions">
            <button
              type="button"
              className={mode === 'target' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'target'}
              onClick={() => setMode('target')}
            >
              {ui.modeTarget}
            </button>
            <button
              type="button"
              className={mode === 'build' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'build'}
              onClick={() => setMode('build')}
            >
              {ui.modeBuild}
            </button>
          </div>

          <div className="pair">
            <label>
              {ui.unitLabel}
              <select
                value={unit}
                onChange={(e) => handleUnitChange(e.target.value as WeightUnit)}
              >
                <option value="kg">{ui.unitKg}</option>
                <option value="lb">{ui.unitLb}</option>
              </select>
            </label>

            <label>
              {ui.barPresetLabel}
              <select
                value={barPreset}
                onChange={(e) => {
                  const next = e.target.value as BarPresetId;
                  setBarPreset(next);
                  if (next === 'custom' && (!Number.isFinite(parseDecimal(customBarInput)) || parseDecimal(customBarInput) <= 0)) {
                    setCustomBarInput(unit === 'kg' ? '20' : '45');
                  }
                }}
              >
                {BAR_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {getBarPresetLabel(preset.id, ui)} ({unit === 'kg' ? preset.weightKg : preset.weightLb}{' '}
                    {currentUnitLabel})
                  </option>
                ))}
                <option value="custom">{ui.barCustom}</option>
              </select>
            </label>
          </div>

          {barPreset === 'custom' && (
            <label>
              {ui.customBarLabel} ({currentUnitLabel})
              <input
                type="number"
                min={0.5}
                max={MAX_BAR_WEIGHT[unit]}
                step="0.5"
                value={customBarInput}
                onChange={(e) => setCustomBarInput(e.target.value)}
              />
            </label>
          )}

          {mode === 'target' ? (
            <div className="stack">
              <label>
                {ui.targetWeightLabel} ({currentUnitLabel})
                <input
                  type="number"
                  min={0.5}
                  max={MAX_TARGET_WEIGHT[unit]}
                  step={unit === 'kg' ? '0.5' : '2.5'}
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                />
              </label>

              <div className="stack">
                <span className="meta">{ui.quickTargetsLabel}</span>
                <div className="actions">
                  {QUICK_TARGETS[unit].map((val) => {
                    const isActive = Math.abs(parseDecimal(targetInput) - val) < 1e-6;
                    return (
                      <button
                        key={val}
                        type="button"
                        className={isActive ? 'btn primary' : 'btn'}
                        aria-pressed={isActive}
                        onClick={() => setTargetInput(String(val))}
                      >
                        <span dir="ltr">
                          {val} {currentUnitLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="stack">
              <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.buildRackHeading}</strong>
                <button
                  type="button"
                  className="btn"
                  onClick={clearBuiltBar}
                  disabled={builtResult.totalPlateCount === 0}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.buildClear}
                </button>
              </div>
              <p className="meta">{ui.buildRackSubtitle}</p>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                {activePlates.map((plate) => {
                  const currentCount = builtCounts[unit][plateKey(plate.weight)] ?? 0;
                  return (
                    <button
                      key={plate.weight}
                      type="button"
                      onClick={() => adjustBuiltPlate(plate.weight, 1)}
                      aria-label={`${ui.buildAddAria} ${plate.label} ${currentUnitLabel}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.5rem 0.72rem',
                        borderRadius: '0.55rem',
                        backgroundColor: plate.fill,
                        color: plate.textColor,
                        border: `2px solid ${plate.stroke}`,
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                      }}
                    >
                      <IconPlus size={14} aria-hidden />
                      <span dir="ltr">
                        {plate.label} {currentUnitLabel}
                      </span>
                      {currentCount > 0 && (
                        <span
                          dir="ltr"
                          style={{
                            fontSize: '0.75rem',
                            padding: '0.05rem 0.35rem',
                            borderRadius: '999px',
                            backgroundColor: plate.isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.24)',
                          }}
                        >
                          ×{currentCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem' }}>
            <input
              type="checkbox"
              checked={useCollars}
              onChange={(e) => setUseCollars(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              <strong>
                {ui.collarsLabel} (
                <span dir="ltr">
                  {fmtWeight(COLLAR_PER_SIDE[unit], lang)} {currentUnitLabel} {ui.eachSideSuffix}
                </span>
                )
              </strong>
              <br />
              <span className="meta">
                {unit === 'kg' ? ui.collarsHintKg : ui.collarsHintLb}
              </span>
            </span>
          </label>

          {activeError && <p role="alert">{getErrorText(activeError, ui)}</p>}
        </div>

        <div className="stack panel" aria-live="polite">
          <h2>{ui.visualizerHeading}</h2>

          <BarbellSleeveSvg
            plates={displayPlates}
            useCollars={useCollars}
            interactiveRemove={mode === 'build'}
            onRemovePlate={(weight) => adjustBuiltPlate(weight, -1)}
            unitLabel={currentUnitLabel}
            ui={ui}
          />
          <p className="meta">{ui.visualizerSideNote}</p>

          {displayTotal !== null && (
            <div className="stack">
              <div className="pair">
                <div className="stack">
                  <span className="meta">
                    {mode === 'target' ? ui.totalWeightLabel : ui.builtTotalLabel}
                  </span>
                  <span className="stat" dir="ltr">
                    {fmtWeight(displayTotal, lang)} {currentUnitLabel}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.equivalentLabel}</span>
                  <span className="stat" dir="ltr">
                    {displayOpposite !== null ? `${fmtWeight(displayOpposite, lang, 1)} ${oppositeUnitLabel}` : '—'}
                  </span>
                </div>
              </div>

              {mode === 'target' && targetResult?.ok && (
                <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {targetResult.value.isExact ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        color: '#15803d',
                      }}
                    >
                      <IconCheck size={16} aria-hidden />
                      {ui.exactMatchBadge}
                    </span>
                  ) : (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        color: '#b45309',
                      }}
                    >
                      <IconAlertTriangle size={16} aria-hidden />
                      {ui.roundedBadge} ·{' '}
                      <span dir="ltr">
                        {fmtSignedWeight(targetResult.value.deltaTotal, lang)} {currentUnitLabel}
                      </span>
                    </span>
                  )}
                </div>
              )}

              {mode === 'target' && targetResult?.ok && !targetResult.value.isExact && (
                <p role="alert" className="meta">
                  {targetResult.value.limitedByInventory
                    ? ui.shortageWarning
                    : ui.missingMicroWarning}{' '}
                  ({ui.remainingPerSideLabel}:{' '}
                  <span dir="ltr">
                    {fmtWeight(targetResult.value.remainderPerSide, lang)} {currentUnitLabel}
                  </span>
                  )
                </p>
              )}

              <div className="stack">
                <span className="meta">
                  {ui.perSideLabel} (
                  <span dir="ltr">
                    {fmtWeight(displayPerSideWeight, lang)} {currentUnitLabel} {ui.eachSideSuffix}
                  </span>
                  )
                </span>
                {displayPerSide.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {displayPerSide.map((item) => (
                      <PlateChip
                        key={item.spec.weight}
                        plate={item.spec}
                        count={item.count}
                        unitLabel={currentUnitLabel}
                        onClick={
                          mode === 'build' ? () => adjustBuiltPlate(item.spec.weight, -1) : undefined
                        }
                        ariaLabel={
                          mode === 'build'
                            ? `${ui.buildRemoveAria} ${item.spec.label} ${currentUnitLabel}`
                            : undefined
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <p className="meta">
                    {mode === 'build'
                      ? ui.buildEmptyHint
                      : useCollars
                        ? ui.barAndCollarsOnlyText
                        : ui.barOnlyText}
                  </p>
                )}
              </div>

              <div className="pair">
                <div>
                  <span className="meta">{ui.barPlusCollarsLabel}</span>
                  <div>
                    <code className="output" dir="ltr">
                      {barPlusCollars !== null ? `${fmtWeight(barPlusCollars, lang)} ${currentUnitLabel}` : '—'}
                    </code>
                  </div>
                </div>
                <div>
                  <span className="meta">{ui.plateCountLabel}</span>
                  <div>
                    <code className="output" dir="ltr">
                      {displayPlateCount}
                    </code>
                  </div>
                </div>
              </div>

              {copySummaryText && (
                <div className="actions">
                  <Copy common={common} text={copySummaryText}>
                    {ui.copyLoadLabel}
                  </Copy>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {mode === 'target' && (
        <div className="stack panel">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2>{ui.inventoryHeading}</h2>
              <p className="meta">{ui.inventorySubtitle}</p>
            </div>
            <div className="actions">
              <button
                type="button"
                className={inventoryPreset === 'commercial' ? 'btn primary' : 'btn'}
                aria-pressed={inventoryPreset === 'commercial'}
                onClick={() => applyInventoryPreset('commercial')}
              >
                {ui.inventoryCommercial}
              </button>
              <button
                type="button"
                className={inventoryPreset === 'home' ? 'btn primary' : 'btn'}
                aria-pressed={inventoryPreset === 'home'}
                onClick={() => applyInventoryPreset('home')}
              >
                {ui.inventoryHome}
              </button>
              <button
                type="button"
                className={inventoryPreset === 'unlimited' ? 'btn primary' : 'btn'}
                aria-pressed={inventoryPreset === 'unlimited'}
                onClick={() => applyInventoryPreset('unlimited')}
              >
                {ui.inventoryUnlimited}
              </button>
            </div>
          </div>

          {isUnlimited ? (
            <p className="meta">{ui.inventoryUnlimitedBadge}</p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: '0.6rem',
              }}
            >
              {activePlates.map((plate) => {
                const entry = activeInventory[plateKey(plate.weight)] ?? { enabled: true, pairs: 2 };
                return (
                  <div
                    key={plate.weight}
                    className="panel"
                    style={{
                      padding: '0.55rem 0.65rem',
                      opacity: entry.enabled ? 1 : 0.6,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                    }}
                  >
                    <label
                      className="row"
                      style={{ alignItems: 'center', gap: '0.45rem', margin: 0, cursor: 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        aria-label={`${ui.inventoryEnabledAria} ${plate.label} ${currentUnitLabel}`}
                        onChange={(e) => updateInventoryEntry(plate.weight, { enabled: e.target.checked })}
                      />
                      <PlateChip plate={plate} unitLabel={currentUnitLabel} />
                    </label>
                    <div
                      className="row"
                      style={{ alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}
                    >
                      <button
                        type="button"
                        className="btn"
                        disabled={!entry.enabled || entry.pairs <= 1}
                        aria-label={`${ui.inventoryDecreaseAria} ${plate.label} ${currentUnitLabel}`}
                        onClick={() => updateInventoryEntry(plate.weight, { pairs: entry.pairs - 1 })}
                        style={{ padding: '0.2rem 0.55rem', minHeight: 'auto', fontWeight: 700 }}
                      >
                        <span aria-hidden="true">−</span>
                      </button>
                      <span dir="ltr" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                        {entry.enabled ? `${entry.pairs} ${ui.inventoryPairsLabel}` : '0'}
                      </span>
                      <button
                        type="button"
                        className="btn"
                        disabled={!entry.enabled || entry.pairs >= MAX_PLATE_PAIRS}
                        aria-label={`${ui.inventoryIncreaseAria} ${plate.label} ${currentUnitLabel}`}
                        onClick={() => updateInventoryEntry(plate.weight, { pairs: entry.pairs + 1 })}
                        style={{ padding: '0.2rem 0.45rem', minHeight: 'auto' }}
                      >
                        <IconPlus size={14} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {warmupRows.length > 0 && warmupBaseWeight !== null && (
        <div className="stack panel">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2>{ui.warmupHeading}</h2>
              <p className="meta">
                {ui.warmupSubtitle}{' '}
                <strong dir="ltr">
                  {ui.warmupBaseLabel}: {fmtWeight(warmupBaseWeight, lang)} {currentUnitLabel}
                </strong>
              </p>
            </div>
            {csvText && (
              <Download
                common={common}
                text={'\ufeff' + csvText}
                type="text/csv"
                name={ui.csvFilename}
              />
            )}
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colPercent}</th>
                  <th>{ui.colTarget}</th>
                  <th>{ui.colAchievable}</th>
                  <th>{ui.colPlatesSide}</th>
                  <th>{ui.colReps}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {warmupRows.map((row) => (
                  <tr key={row.percent}>
                    <td dir="ltr">
                      <strong>{formatPercent(lang, row.percent / 100)}</strong>
                    </td>
                    <td dir="ltr">
                      {fmtWeight(row.rawTarget, lang)} {currentUnitLabel}
                    </td>
                    <td dir="ltr">
                      {fmtWeight(row.achievableTotal, lang)} {currentUnitLabel}
                      {!row.belowMinimum && !row.isExact && (
                        <span className="meta"> ({fmtSignedWeight(row.deltaTotal, lang)})</span>
                      )}
                    </td>
                    <td>
                      {row.belowMinimum ? (
                        <span className="meta">{ui.belowMinBadge}</span>
                      ) : row.platesPerSide.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.28rem' }}>
                          {row.platesPerSide.map((item) => (
                            <PlateChip
                              key={item.spec.weight}
                              plate={item.spec}
                              count={item.count}
                              unitLabel={currentUnitLabel}
                            />
                          ))}
                        </div>
                      ) : (
                        <span className="meta">{ui.noPlatesChip}</span>
                      )}
                    </td>
                    <td>{getRepsLabel(row.percent, ui)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        disabled={row.belowMinimum}
                        onClick={() => loadWeightOntoBar(row.achievableTotal)}
                        style={{ padding: '0.25rem 0.6rem', minHeight: 'auto' }}
                      >
                        {ui.loadRowBtn}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
