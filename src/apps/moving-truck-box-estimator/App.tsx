import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCircleCheck,
  IconHome,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCESS_ORDER,
  BOUNDS,
  BOX_ORDER,
  BOX_VOLUMES_FT3,
  buildChecklistText,
  buildCsvReport,
  calculateEstimate,
  CATALOG_ITEMS,
  clampInt,
  convertVolume,
  createDefaultInput,
  createPresetQuantities,
  M3_PER_FT3,
  m3ToFt3,
  PACKING_STYLES,
  PRESET_ORDER,
  ROOM_ORDER,
  validateCustomItem,
  type AccessCondition,
  type BoxType,
  type CustomItem,
  type CustomItemValidationError,
  type ExportLabels,
  type MovingInput,
  type MovingResult,
  type PackingStyle,
  type PresetId,
  type RoomId,
  type TruckComparison,
  type TruckFitStatus,
  type VolumeUnit,
} from './moving';

const PRESET_KEYS: Record<PresetId, string> = {
  studio: 'presetStudio',
  '1br': 'preset1br',
  '2br': 'preset2br',
  '3br': 'preset3br',
  '4br': 'preset4br',
};

const ROOM_KEYS: Record<RoomId, string> = {
  living: 'roomLiving',
  bedroom: 'roomBedroom',
  kitchen: 'roomKitchen',
  office: 'roomOffice',
  garage: 'roomGarage',
};

const STYLE_KEYS: Record<PackingStyle, string> = {
  minimalist: 'styleMinimalist',
  average: 'styleAverage',
  collector: 'styleCollector',
};

const ACCESS_KEYS: Record<AccessCondition, string> = {
  ground: 'accessGround',
  elevator: 'accessElevator',
  stairs1: 'accessStairs1',
  stairs2: 'accessStairs2',
  longCarry: 'accessLongCarry',
};

const BOX_KEYS: Record<BoxType, { name: string; hint: string }> = {
  small: { name: 'boxSmall', hint: 'boxSmallHint' },
  medium: { name: 'boxMedium', hint: 'boxMediumHint' },
  large: { name: 'boxLarge', hint: 'boxLargeHint' },
  wardrobe: { name: 'boxWardrobe', hint: 'boxWardrobeHint' },
  dish: { name: 'boxDish', hint: 'boxDishHint' },
};

const STATUS_KEYS: Record<TruckFitStatus, string> = {
  'too-small': 'statusTooSmall',
  tight: 'statusTight',
  ideal: 'statusIdeal',
  'extra-room': 'statusExtraRoom',
};

const STATUS_COLORS: Record<TruckFitStatus, string> = {
  'too-small': '#dc2626',
  tight: '#d97706',
  ideal: '#16a34a',
  'extra-room': '#2563eb',
};

function unitSuffix(unit: VolumeUnit): string {
  return unit === 'm3' ? 'm³' : 'ft³';
}

function fmtVol(lang: AppProps['lang'], ft3: number, unit: VolumeUnit, digits?: number): string {
  const val = convertVolume(ft3, unit);
  const dec = digits ?? (unit === 'm3' ? 2 : 1);
  return `${formatNumber(lang, val, {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })} ${unitSuffix(unit)}`;
}

function fmtHours(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtUtilPct(lang: AppProps['lang'], pctValue: number): string {
  return formatNumber(lang, pctValue / 100, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function TruckVisualizerSvg({
  lang,
  unit,
  trucks,
  ui,
}: {
  lang: AppProps['lang'];
  unit: VolumeUnit;
  trucks: TruckComparison[];
  ui: Record<string, string>;
}) {
  const width = 680;
  const rowH = 54;
  const padTop = 18;
  const padBottom = 18;
  const height = padTop + trucks.length * rowH + padBottom;
  const labelX = 10;
  const barX = 192;
  const barW = 310;
  const barH = 26;
  const pctX = barX + barW + 18;

  return (
    <svg
      role="img"
      aria-label={ui.visualizerSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        overflow: 'visible',
        direction: 'ltr',
      }}
    >
      {/* Subtle 60%, 88%, 100% guide lines */}
      {[
        { ratio: 0.6, dashed: true, opacity: 0.2 },
        { ratio: 0.88, dashed: true, opacity: 0.25 },
        { ratio: 1.0, dashed: false, opacity: 0.35 },
      ].map((guide) => {
        const gx = barX + barW * guide.ratio;
        return (
          <line
            key={guide.ratio}
            x1={gx}
            x2={gx}
            y1={padTop - 6}
            y2={height - padBottom}
            stroke="currentColor"
            strokeOpacity={guide.opacity}
            strokeDasharray={guide.dashed ? '3 3' : undefined}
          />
        );
      })}

      {trucks.map((truck, idx) => {
        const y = padTop + idx * rowH;
        const bayY = y + 10;
        const fillRatio = Math.min(1, Math.max(0, truck.utilizationPct / 100));
        const fillW = Math.max(fillRatio > 0 ? 4 : 0, fillRatio * barW);
        const color = STATUS_COLORS[truck.status];
        const isOverflow = truck.utilizationPct > 100;
        const isHighlighted = truck.isRecommended || truck.isMinimumFit;

        return (
          <g key={truck.id}>
            {isHighlighted && (
              <rect
                x={2}
                y={y + 1}
                width={width - 4}
                height={rowH - 4}
                rx={8}
                fill={color}
                fillOpacity={0.07}
                stroke={color}
                strokeOpacity={truck.isRecommended ? 0.45 : 0.22}
                strokeWidth={truck.isRecommended ? 1.4 : 1}
              />
            )}

            {/* Truck label & capacity */}
            <text
              x={labelX}
              y={y + 21}
              fontSize={12.5}
              fontWeight={truck.isRecommended ? 700 : 600}
              fill="currentColor"
            >
              {ui[truck.labelKey]}
            </text>
            <text
              x={labelX}
              y={y + 37}
              fontSize={10.5}
              fill="currentColor"
              opacity={0.7}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtVol(lang, truck.capacityFt3, unit, unit === 'm3' ? 1 : 0)}
            </text>

            {/* Small cab silhouette */}
            <path
              d={`M ${barX - 18} ${bayY + 6} L ${barX - 6} ${bayY + 6} L ${barX - 6} ${bayY + barH} L ${barX - 22} ${bayY + barH} L ${barX - 22} ${bayY + 14} Z`}
              fill="currentColor"
              fillOpacity={0.14}
            />
            <circle cx={barX - 14} cy={bayY + barH} r={3.2} fill="currentColor" fillOpacity={0.45} />
            <circle cx={barX + barW - 22} cy={bayY + barH} r={3.2} fill="currentColor" fillOpacity={0.45} />

            {/* Cargo bay background */}
            <rect
              x={barX}
              y={bayY}
              width={barW}
              height={barH}
              rx={4}
              fill="currentColor"
              fillOpacity={0.08}
              stroke="currentColor"
              strokeOpacity={0.22}
              strokeWidth={1}
            />

            {/* Load fill */}
            <rect
              x={barX}
              y={bayY}
              width={fillW}
              height={barH}
              rx={4}
              fill={color}
              fillOpacity={0.86}
            />

            {/* Overflow indicator notch */}
            {isOverflow && (
              <polygon
                points={`${barX + barW + 2},${bayY + 4} ${barX + barW + 10},${bayY + barH / 2} ${barX + barW + 2},${bayY + barH - 4}`}
                fill={color}
              />
            )}

            {/* Inner badge text */}
            {(truck.isRecommended || truck.isMinimumFit) && (
              <text
                x={barX + 8}
                y={bayY + 17}
                fontSize={10.5}
                fontWeight={700}
                fill={fillW > 88 ? '#ffffff' : 'currentColor'}
              >
                {truck.isRecommended ? ui.visualizerRecommendedBadge : ui.visualizerMinFitBadge}
              </text>
            )}

            {/* Percentage + status */}
            <text
              x={pctX}
              y={y + 21}
              fontSize={12.5}
              fontWeight={700}
              fill={color}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUtilPct(lang, truck.utilizationPct)}
            </text>
            <text
              x={pctX}
              y={y + 37}
              fontSize={10.5}
              fill="currentColor"
              opacity={0.78}
            >
              {ui[STATUS_KEYS[truck.status]]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [input, setInput] = useState<MovingInput>(() => createDefaultInput());
  const [activeRoom, setActiveRoom] = useState<RoomId>('living');
  const [customName, setCustomName] = useState('');
  const [customRoom, setCustomRoom] = useState<RoomId>('living');
  const [customQty, setCustomQty] = useState('1');
  const [customVol, setCustomVol] = useState('10');
  const [customErrors, setCustomErrors] = useState<CustomItemValidationError[]>([]);

  const result: MovingResult = useMemo(() => calculateEstimate(input), [input]);

  const applyPreset = (preset: PresetId) => {
    setInput((prev) => ({
      ...prev,
      preset,
      quantities: createPresetQuantities(preset),
    }));
  };

  const resetAll = () => {
    setInput((prev) => ({
      ...createDefaultInput(),
      unit: prev.unit,
    }));
    setCustomName('');
    setCustomQty('1');
    setCustomVol('10');
    setCustomErrors([]);
  };

  const stepItemQty = (itemId: string, delta: number) => {
    setInput((prev) => {
      const current = prev.quantities[itemId] ?? 0;
      const next = clampInt(current + delta, BOUNDS.minItemQty, BOUNDS.maxItemQty);
      return {
        ...prev,
        quantities: {
          ...prev.quantities,
          [itemId]: next,
        },
      };
    });
  };

  const clearRoom = (room: RoomId) => {
    setInput((prev) => {
      const nextQuantities = { ...prev.quantities };
      for (const item of CATALOG_ITEMS) {
        if (item.room === room) nextQuantities[item.id] = 0;
      }
      const nextCustom: CustomItem[] = prev.customItems.filter((c) => c.room !== room);
      return {
        ...prev,
        quantities: nextQuantities,
        customItems: nextCustom,
      };
    });
  };

  const handleAddCustom = () => {
    const qtyNum = Number(customQty.trim());
    const volNum = Number(customVol.trim());
    const errs = validateCustomItem(
      customName,
      qtyNum,
      volNum,
      input.unit,
      input.customItems.length,
    );
    if (errs.length > 0) {
      setCustomErrors(errs);
      return;
    }
    const volFt3 = input.unit === 'm3' ? m3ToFt3(volNum) : volNum;
    const newItem: CustomItem = {
      id: `custom-${Date.now()}-${input.customItems.length}`,
      name: customName.trim().slice(0, BOUNDS.maxCustomNameLen),
      room: customRoom,
      qty: qtyNum,
      volumeFt3: Math.round(volFt3 * 100) / 100,
    };
    setInput((prev) => ({
      ...prev,
      customItems: [...prev.customItems, newItem],
    }));
    setCustomName('');
    setCustomQty('1');
    setCustomVol(input.unit === 'm3' ? '0.3' : '10');
    setCustomErrors([]);
  };

  const removeCustomItem = (id: string) => {
    setInput((prev) => {
      const nextCustom: CustomItem[] = prev.customItems.filter((item) => item.id !== id);
      return { ...prev, customItems: nextCustom };
    });
  };

  const toggleUnit = (nextUnit: VolumeUnit) => {
    if (nextUnit === input.unit) return;
    setInput((prev) => ({ ...prev, unit: nextUnit }));
    const parsed = Number(customVol.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      const converted = nextUnit === 'm3' ? parsed * M3_PER_FT3 : parsed / M3_PER_FT3;
      setCustomVol(String(Math.round(converted * 100) / 100));
    }
  };

  const exportLabels: ExportLabels = useMemo(() => {
    const itemLabels: Record<string, string> = {};
    for (const item of CATALOG_ITEMS) {
      itemLabels[item.id] = ui[item.labelKey];
    }
    const truckLabels: Record<string, string> = {};
    for (const truck of result.trucks) {
      truckLabels[truck.id] = ui[truck.labelKey];
    }
    return {
      presetLabel: ui[PRESET_KEYS[input.preset]],
      packingStyleLabel: ui[STYLE_KEYS[input.packingStyle]],
      originAccessLabel: ui[ACCESS_KEYS[input.originAccess]],
      destAccessLabel: ui[ACCESS_KEYS[input.destinationAccess]],
      unitLabel: unitSuffix(input.unit),
      roomLabels: {
        living: ui.roomLiving,
        bedroom: ui.roomBedroom,
        kitchen: ui.roomKitchen,
        office: ui.roomOffice,
        garage: ui.roomGarage,
      },
      itemLabels,
      boxLabels: {
        small: ui.boxSmall,
        medium: ui.boxMedium,
        large: ui.boxLarge,
        wardrobe: ui.boxWardrobe,
        dish: ui.boxDish,
      },
      truckLabels,
      statusLabels: {
        'too-small': ui.statusTooSmall,
        tight: ui.statusTight,
        ideal: ui.statusIdeal,
        'extra-room': ui.statusExtraRoom,
      },
      checklistTitle: ui.checklistTitle,
      recommendedTruckHeading: ui.kpiRecommendedTruck,
      volumeSummaryHeading: ui.volumeBreakdownHeading,
      boxesHeading: ui.boxesSubheading,
      suppliesHeading: ui.materialsSubheading,
      tapeLabel: ui.supplyTape,
      blanketsLabel: ui.supplyBlankets,
      bubbleWrapLabel: ui.supplyBubbleWrap,
      carryTimeHeading: ui.carryHeading,
      twoMoversLabel: ui.twoMoversLabel,
      threeMoversLabel: ui.threeMoversLabel,
      truckComparisonHeading: ui.visualizerHeading,
      inventoryHeading: ui.inventoryHeading,
      multipleTripsLabel: ui.kpiMultipleTrips,
      loadLabel: ui.loadLabel,
      unloadLabel: ui.unloadLabel,
      totalLabel: ui.totalLabel,
      hoursUnit: ui.kpiHoursUnit,
      rollsUnit: ui.rollsUnit,
      furnitureLabel: ui.volFurniture,
      boxesVolLabel: ui.volBoxes,
      bufferLabel: ui.volBuffer,
      effectiveLabel: ui.volEffective,
      csvColSection: ui.csvColSection,
      csvColCategory: ui.csvColCategory,
      csvColItem: ui.csvColItem,
      csvColQty: ui.csvColQty,
      csvColUnitVol: ui.csvColUnitVol,
      csvColTotalVol: ui.csvColTotalVol,
      csvColNotes: ui.csvColNotes,
      csvSecSummary: ui.csvSecSummary,
      csvSecInventory: ui.csvSecInventory,
      csvSecBoxes: ui.csvSecBoxes,
      csvSecSupplies: ui.csvSecSupplies,
      csvSecTrucks: ui.csvSecTrucks,
      dayOfTasks: [
        ui.dayOfTask1,
        ui.dayOfTask2,
        ui.dayOfTask3,
        ui.dayOfTask4,
        ui.dayOfTask5,
      ],
    };
  }, [input, result.trucks, ui]);

  const checklistText = useMemo(
    () => buildChecklistText(input, result, exportLabels),
    [input, result, exportLabels],
  );
  const csvText = useMemo(
    () => buildCsvReport(input, result, exportLabels),
    [input, result, exportLabels],
  );

  const activeCatalogItems = useMemo(
    () => CATALOG_ITEMS.filter((item) => item.room === activeRoom),
    [activeRoom],
  );
  const activeCustomItems = useMemo(
    () => input.customItems.filter((item) => item.room === activeRoom),
    [activeRoom, input.customItems],
  );
  const activeRoomSummary = result.rooms.find((r) => r.room === activeRoom);

  return (
    <div className="stack" dir={dir}>
      {/* Preset & Unit Bar */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <IconSparkles size={15} aria-hidden />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn ${input.preset === preset ? 'primary' : ''}`}
                  aria-pressed={input.preset === preset}
                  onClick={() => applyPreset(preset)}
                >
                  {ui[PRESET_KEYS[preset]]}
                </button>
              ))}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
            <div
              role="group"
              aria-label={ui.unitLabel}
              className="actions"
              style={{ gap: '0.3rem' }}
            >
              <button
                type="button"
                className={`btn ${input.unit === 'ft3' ? 'primary' : ''}`}
                aria-pressed={input.unit === 'ft3'}
                onClick={() => toggleUnit('ft3')}
              >
                <IconArrowsExchange size={15} aria-hidden />
                {ui.unitFt3}
              </button>
              <button
                type="button"
                className={`btn ${input.unit === 'm3' ? 'primary' : ''}`}
                aria-pressed={input.unit === 'm3'}
                onClick={() => toggleUnit('m3')}
              >
                {ui.unitM3}
              </button>
            </div>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetLabel}
            </button>
          </div>
        </div>
      </section>

      {/* Top KPI Strip */}
      <section className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.kpiRecommendedTruck}</span>
          <strong style={{ fontSize: '1.35rem' }}>
            {result.recommendedTruck ? ui[result.recommendedTruck.labelKey] : ui.kpiMultipleTrips}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {result.recommendedTruck
              ? `${fmtUtilPct(lang, result.recommendedTruck.utilizationPct)} · ${ui[STATUS_KEYS[result.recommendedTruck.status]]}`
              : `${ui.kpiOverflowNote} ${fmtVol(lang, result.overflowFt3, input.unit)}`}
          </span>
          {result.minimumFitTruck &&
            result.recommendedTruck &&
            result.minimumFitTruck.id !== result.recommendedTruck.id && (
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.kpiMinFitTip}: {ui[result.minimumFitTruck.labelKey]} (
                {fmtUtilPct(lang, result.minimumFitTruck.utilizationPct)})
              </span>
            )}
        </div>

        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.kpiTotalVolume}</span>
          <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums' }}>
            {fmtVol(lang, result.effectiveVolumeFt3, input.unit)}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            +{formatPercent(lang, input.bufferPct / 100)} {ui.kpiBufferSub}
          </span>
        </div>

        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.kpiTotalBoxes}</span>
          <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, result.boxes.totalBoxes, { maximumFractionDigits: 0 })}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {result.boxes.tapeRolls} {ui.rollsUnit} · {result.boxes.movingBlankets} {ui.padsUnit}
          </span>
        </div>

        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.kpiCarryTime}</span>
          <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums' }}>
            {fmtHours(lang, result.carryTime.twoMovers.totalHours)} /{' '}
            {fmtHours(lang, result.carryTime.threeMovers.totalHours)} {ui.kpiHoursUnit}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {ui.savedWithThreeLabel}: {fmtHours(lang, result.carryTime.hoursSavedWithThree)}{' '}
            {ui.kpiHoursUnit}
          </span>
        </div>
      </section>

      {/* Main Split Workbench */}
      <div className="split">
        {/* Left: Controls & Inventory Builder */}
        <div className="stack">
          {/* Packing Style & Buffer */}
          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
              }}
            >
              <IconAdjustments size={19} aria-hidden />
              {ui.packingHeading}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.packingStyleLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {PACKING_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={`btn ${input.packingStyle === style ? 'primary' : ''}`}
                    aria-pressed={input.packingStyle === style}
                    onClick={() => setInput((prev) => ({ ...prev, packingStyle: style }))}
                  >
                    {ui[STYLE_KEYS[style]]}
                  </button>
                ))}
              </div>
            </div>

            <Range
              label={ui.bufferLabel}
              value={input.bufferPct}
              min={BOUNDS.minBufferPct}
              max={BOUNDS.maxBufferPct}
              step={1}
              unit="%"
              onChange={(val) => setInput((prev) => ({ ...prev, bufferPct: val }))}
            />
            <p className="meta" style={{ margin: 0 }}>
              {ui.bufferHint}
            </p>

            {/* Volume breakdown */}
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.volFurniture}</td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtVol(lang, result.furnitureVolumeFt3, input.unit)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.volBoxes}</td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtVol(lang, result.boxes.totalBoxVolumeFt3, input.unit)}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {ui.volBuffer} ({formatPercent(lang, input.bufferPct / 100)})
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtVol(lang, result.bufferVolumeFt3, input.unit)}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.volEffective}</strong>
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      <strong>{fmtVol(lang, result.effectiveVolumeFt3, input.unit)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Room-by-Room Inventory Builder */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2
                style={{
                  margin: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                }}
              >
                <IconHome size={19} aria-hidden />
                {ui.inventoryHeading}
              </h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.inventorySubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={ui.inventoryHeading}
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              {ROOM_ORDER.map((room) => {
                const summary = result.rooms.find((r) => r.room === room);
                return (
                  <button
                    key={room}
                    type="button"
                    role="tab"
                    aria-selected={activeRoom === room}
                    className={`btn ${activeRoom === room ? 'primary' : ''}`}
                    onClick={() => setActiveRoom(room)}
                  >
                    {ui[ROOM_KEYS[room]]}{' '}
                    <span className="meta" style={{ opacity: activeRoom === room ? 0.9 : 0.7 }}>
                      ({summary?.itemCount ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui[ROOM_KEYS[activeRoom]]}:{' '}
                <strong>{activeRoomSummary?.itemCount ?? 0}</strong> {ui.itemsCountUnit} ·{' '}
                <strong>{fmtVol(lang, activeRoomSummary?.volumeFt3 ?? 0, input.unit)}</strong>
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => clearRoom(activeRoom)}
                disabled={(activeRoomSummary?.itemCount ?? 0) === 0}
              >
                {ui.clearRoomLabel}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              {activeCatalogItems.map((item) => {
                const qty = input.quantities[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className="row"
                    style={{
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border, rgba(125,125,125,0.22))',
                    }}
                  >
                    <div className="stack" style={{ gap: '0.1rem', minWidth: 0 }}>
                      <strong style={{ fontSize: '0.94rem' }}>{ui[item.labelKey]}</strong>
                      <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVol(lang, item.volumeFt3, input.unit)} / {ui.itemEachUnit}
                      </span>
                    </div>
                    <div className="actions" style={{ gap: '0.35rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.decreaseQtyAria} ${ui[item.labelKey]}`}
                        disabled={qty <= 0}
                        onClick={() => stepItemQty(item.id, -1)}
                        style={{ minWidth: '2.25rem', justifyContent: 'center' }}
                      >
                        −
                      </button>
                      <span
                        style={{
                          minWidth: '1.8rem',
                          textAlign: 'center',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {qty}
                      </span>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.increaseQtyAria} ${ui[item.labelKey]}`}
                        disabled={qty >= BOUNDS.maxItemQty}
                        onClick={() => stepItemQty(item.id, 1)}
                        style={{ minWidth: '2.25rem', justifyContent: 'center' }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}

              {activeCustomItems.map((custom) => (
                <div
                  key={custom.id}
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.65rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.35))',
                  }}
                >
                  <div className="stack" style={{ gap: '0.1rem', minWidth: 0 }}>
                    <strong style={{ fontSize: '0.94rem' }}>{custom.name}</strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      ×{custom.qty} · {fmtVol(lang, custom.qty * custom.volumeFt3, input.unit)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${ui.removeItemAria} ${custom.name}`}
                    onClick={() => removeCustomItem(custom.id)}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                </div>
              ))}
            </div>

            {/* Custom Item Entry */}
            <div
              className="stack"
              style={{
                gap: '0.6rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border, rgba(125,125,125,0.22))',
              }}
            >
              <strong style={{ fontSize: '0.95rem' }}>{ui.customItemHeading}</strong>
              {customErrors.length > 0 && (
                <div
                  className="panel"
                  role="alert"
                  style={{ borderColor: 'var(--bad, #dc2626)', padding: '0.6rem 0.75rem' }}
                >
                  <div
                    className="row"
                    style={{ gap: '0.4rem', justifyContent: 'flex-start', alignItems: 'center' }}
                  >
                    <IconAlertTriangle size={16} aria-hidden />
                    <span>{customErrors.map((key) => ui[key]).join(' ')}</span>
                  </div>
                </div>
              )}
              <div className="pair">
                <label htmlFor={`${uid}-custom-name`}>
                  <span>{ui.customNameLabel}</span>
                  <input
                    id={`${uid}-custom-name`}
                    type="text"
                    maxLength={BOUNDS.maxCustomNameLen}
                    placeholder={ui.customNamePlaceholder}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                </label>
                <label htmlFor={`${uid}-custom-room`}>
                  <span>{ui.customRoomLabel}</span>
                  <select
                    id={`${uid}-custom-room`}
                    value={customRoom}
                    onChange={(e) => setCustomRoom(e.target.value as RoomId)}
                  >
                    {ROOM_ORDER.map((room) => (
                      <option key={room} value={room}>
                        {ui[ROOM_KEYS[room]]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${uid}-custom-qty`}>
                  <span>{ui.customQtyLabel}</span>
                  <input
                    id={`${uid}-custom-qty`}
                    type="number"
                    min={BOUNDS.minCustomQty}
                    max={BOUNDS.maxCustomQty}
                    step={1}
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                  />
                </label>
                <label htmlFor={`${uid}-custom-vol`}>
                  <span>
                    {ui.customVolumeLabel} ({unitSuffix(input.unit)})
                  </span>
                  <input
                    id={`${uid}-custom-vol`}
                    type="number"
                    min={0.01}
                    max={500}
                    step={input.unit === 'm3' ? '0.05' : '0.5'}
                    value={customVol}
                    onChange={(e) => setCustomVol(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn primary" onClick={handleAddCustom}>
                  <IconPlus size={16} aria-hidden />
                  {ui.addCustomBtn}
                </button>
              </div>
            </div>
          </section>

          {/* Stairs / Elevator Carry Time */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.carryHeading}</h2>
            <div className="pair">
              <label htmlFor={`${uid}-origin`}>
                <span>{ui.originAccessLabel}</span>
                <select
                  id={`${uid}-origin`}
                  value={input.originAccess}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      originAccess: e.target.value as AccessCondition,
                    }))
                  }
                >
                  {ACCESS_ORDER.map((acc) => (
                    <option key={acc} value={acc}>
                      {ui[ACCESS_KEYS[acc]]}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor={`${uid}-dest`}>
                <span>{ui.destAccessLabel}</span>
                <select
                  id={`${uid}-dest`}
                  value={input.destinationAccess}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      destinationAccess: e.target.value as AccessCondition,
                    }))
                  }
                >
                  {ACCESS_ORDER.map((acc) => (
                    <option key={acc} value={acc}>
                      {ui[ACCESS_KEYS[acc]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.kpiMoversShort}</th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.loadLabel}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.unloadLabel}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.totalLabel}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>{ui.twoMoversLabel}</strong>
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtHours(lang, result.carryTime.twoMovers.loadHours)} {ui.kpiHoursUnit}
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtHours(lang, result.carryTime.twoMovers.unloadHours)} {ui.kpiHoursUnit}
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      <strong>
                        {fmtHours(lang, result.carryTime.twoMovers.totalHours)} {ui.kpiHoursUnit}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.threeMoversLabel}</strong>
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtHours(lang, result.carryTime.threeMovers.loadHours)} {ui.kpiHoursUnit}
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtHours(lang, result.carryTime.threeMovers.unloadHours)} {ui.kpiHoursUnit}
                    </td>
                    <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                      <strong>
                        {fmtHours(lang, result.carryTime.threeMovers.totalHours)} {ui.kpiHoursUnit}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0, display: 'inline-flex', gap: '0.35rem' }}>
              <IconInfoCircle size={15} aria-hidden />
              <span>{ui.carryDisclaimer}</span>
            </p>
          </section>
        </div>

        {/* Right: Truck Load Visualizer, Supplies & Export */}
        <div className="stack">
          {/* Interactive SVG Truck Load Capacity Visualizer */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0 }}>{ui.visualizerHeading}</h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.visualizerSubtitle}
              </p>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.84rem' }}>
              {(['too-small', 'tight', 'ideal', 'extra-room'] as TruckFitStatus[]).map((status) => (
                <span
                  key={status}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '0.75rem',
                      height: '0.75rem',
                      borderRadius: '0.2rem',
                      backgroundColor: STATUS_COLORS[status],
                      display: 'inline-block',
                    }}
                  />
                  {status === 'ideal'
                    ? ui.visualizerLegendIdeal
                    : status === 'tight'
                      ? ui.visualizerLegendTight
                      : status === 'too-small'
                        ? ui.visualizerLegendTooSmall
                        : ui.visualizerLegendExtra}
                </span>
              ))}
            </div>

            <TruckVisualizerSvg lang={lang} unit={input.unit} trucks={result.trucks} ui={ui} />

            {/* Truck Comparison Table */}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.tableColTruck}</th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColCapacity}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColLoad}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColRemaining}
                    </th>
                    <th scope="col">{ui.tableColStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.trucks.map((truck) => (
                    <tr key={truck.id}>
                      <td>
                        <strong>{ui[truck.labelKey]}</strong>
                      </td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVol(lang, truck.capacityFt3, input.unit)}
                      </td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUtilPct(lang, truck.utilizationPct)}
                      </td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {truck.remainingFt3 >= 0 ? '+' : ''}
                        {fmtVol(lang, truck.remainingFt3, input.unit)}
                      </td>
                      <td>
                        <span
                          style={{
                            color: STATUS_COLORS[truck.status],
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          {truck.isRecommended && <IconCircleCheck size={14} aria-hidden />}
                          {ui[STATUS_KEYS[truck.status]]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Boxes & Supplies Checklist */}
          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
              }}
            >
              <IconTable size={19} aria-hidden />
              {ui.suppliesHeading}
            </h2>

            <strong style={{ fontSize: '0.94rem' }}>{ui.boxesSubheading}</strong>
            <div className="table-scroll">
              <table>
                <tbody>
                  {BOX_ORDER.map((boxType) => (
                    <tr key={boxType}>
                      <td>
                        <strong>{ui[BOX_KEYS[boxType].name]}</strong>
                        <div className="meta">
                          {ui[BOX_KEYS[boxType].hint]} ·{' '}
                          {fmtVol(lang, BOX_VOLUMES_FT3[boxType], input.unit)}
                        </div>
                      </td>
                      <td
                        style={{
                          textAlign: 'end',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {result.boxes.counts[boxType]} {ui.boxesUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <strong style={{ fontSize: '0.94rem' }}>{ui.materialsSubheading}</strong>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>
                      <strong>{ui.supplyTape}</strong>
                      <div className="meta">{ui.supplyTapeHint}</div>
                    </td>
                    <td
                      style={{
                        textAlign: 'end',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {result.boxes.tapeRolls} {ui.rollsUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.supplyBlankets}</strong>
                      <div className="meta">{ui.supplyBlanketsHint}</div>
                    </td>
                    <td
                      style={{
                        textAlign: 'end',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {result.boxes.movingBlankets} {ui.padsUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.supplyBubbleWrap}</strong>
                      <div className="meta">{ui.supplyBubbleWrapHint}</div>
                    </td>
                    <td
                      style={{
                        textAlign: 'end',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {result.boxes.bubbleWrapRolls} {ui.rollsUnit}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Room Volume Breakdown */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.roomBreakdownHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.tableColRoom}</th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColItems}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColVolume}
                    </th>
                    <th scope="col" style={{ textAlign: 'end' }}>
                      {ui.tableColShare}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.rooms.map((room) => (
                    <tr key={room.room}>
                      <td>{ui[ROOM_KEYS[room.room]]}</td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {room.itemCount}
                      </td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVol(lang, room.volumeFt3, input.unit)}
                      </td>
                      <td style={{ textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtUtilPct(lang, room.sharePct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Copyable Moving Checklist & CSV Export */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.exportSubtitle}
              </p>
            </div>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy text={checklistText} common={common} />
              <Download
                common={common}
                text={csvText}
                name="moving-estimate.csv"
                type="text/csv"
              />
            </div>
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                {ui.checklistPreviewTitle}
              </summary>
              <pre
                dir="ltr"
                className="output"
                style={{
                  marginTop: '0.6rem',
                  whiteSpace: 'pre-wrap',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  fontSize: '0.82rem',
                }}
              >
                {checklistText}
              </pre>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
