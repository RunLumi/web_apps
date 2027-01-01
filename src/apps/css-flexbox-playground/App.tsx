import { useMemo, useState } from 'react';
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ALIGN_CONTENTS,
  ALIGN_ITEMS,
  ALIGN_SELFS,
  BASIS_MODES,
  BASIS_PERCENT_MAX,
  BASIS_PERCENT_MIN,
  BASIS_PX_MAX,
  BASIS_PX_MIN,
  FLEX_DIRECTIONS,
  FLEX_WRAPS,
  GAP_MAX,
  GAP_MIN,
  GROW_MAX,
  GROW_MIN,
  HEIGHT_MAX,
  HEIGHT_MIN,
  JUSTIFY_CONTENTS,
  MAX_ITEMS,
  MAX_LABEL_LENGTH,
  MIN_ITEMS,
  MIN_WIDTH_MAX,
  MIN_WIDTH_MIN,
  ORDER_MAX,
  ORDER_MIN,
  PADDING_MAX,
  PADDING_MIN,
  PRESETS,
  SHRINK_MAX,
  SHRINK_MIN,
  clonePreset,
  createDefaultItem,
  formatFlexBasis,
  formatFlexShorthand,
  generateCss,
  generateHtml,
  generateTailwind,
  getAxisInfo,
  matchPreset,
  nextItemId,
  parseFlexBasis,
  toHtmlDocument,
  type AlignContent,
  type AlignItems,
  type AlignSelf,
  type BasisMode,
  type FlexContainer,
  type FlexDirection,
  type FlexErrorCode,
  type FlexItem,
  type FlexPresetId,
  type FlexWrap,
  type JustifyContent,
} from './flexbox';

type CodeTab = 'css' | 'html' | 'tailwind';

const PRESET_UI_KEYS: Record<FlexPresetId, string> = {
  'equal-width-columns': 'presetEqualWidthColumns',
  'centered-modal': 'presetCenteredModal',
  navbar: 'presetNavbar',
  'responsive-card-row': 'presetResponsiveCardRow',
  'split-hero': 'presetSplitHero',
  'sticky-footer-column': 'presetStickyFooterColumn',
  'tag-cloud-wrap': 'presetTagCloudWrap',
};

const ERROR_UI_KEYS: Record<FlexErrorCode, string> = {
  INVALID_CONTAINER_PROPERTY: 'errInvalidContainer',
  GAP_OUT_OF_RANGE: 'errGapOutOfRange',
  HEIGHT_OUT_OF_RANGE: 'errHeightOutOfRange',
  PADDING_OUT_OF_RANGE: 'errPaddingOutOfRange',
  ITEM_COUNT_OUT_OF_RANGE: 'errItemCountOutOfRange',
  INVALID_ITEM_PROPERTY: 'errInvalidItem',
  ORDER_OUT_OF_RANGE: 'errOrderOutOfRange',
  GROW_OUT_OF_RANGE: 'errGrowOutOfRange',
  SHRINK_OUT_OF_RANGE: 'errShrinkOutOfRange',
  INVALID_FLEX_BASIS: 'errInvalidBasis',
  MIN_WIDTH_OUT_OF_RANGE: 'errMinWidthOutOfRange',
};

const ITEM_ACCENTS = [
  { bg: 'rgba(37, 99, 235, 0.14)', border: 'rgba(37, 99, 235, 0.45)' },
  { bg: 'rgba(13, 148, 136, 0.14)', border: 'rgba(13, 148, 136, 0.45)' },
  { bg: 'rgba(217, 119, 6, 0.14)', border: 'rgba(217, 119, 6, 0.45)' },
  { bg: 'rgba(225, 29, 72, 0.14)', border: 'rgba(225, 29, 72, 0.45)' },
  { bg: 'rgba(124, 58, 237, 0.14)', border: 'rgba(124, 58, 237, 0.45)' },
  { bg: 'rgba(5, 150, 105, 0.14)', border: 'rgba(5, 150, 105, 0.45)' },
] as const;

function AxisArrow({ side }: { side: 'left' | 'right' | 'top' | 'bottom' }) {
  if (side === 'left') return <IconArrowRight size={15} aria-hidden />;
  if (side === 'right') return <IconArrowLeft size={15} aria-hidden />;
  if (side === 'top') return <IconArrowDown size={15} aria-hidden />;
  return <IconArrowUp size={15} aria-hidden />;
}

export default function App({ ui, common }: AppProps) {
  const initialState = useMemo(() => clonePreset(PRESETS[0]), []);
  const [container, setContainer] = useState<FlexContainer>(initialState.container);
  const [items, setItems] = useState<FlexItem[]>(initialState.items);
  const [selectedId, setSelectedId] = useState<number>(initialState.items[0].id);
  const [activeTab, setActiveTab] = useState<CodeTab>('css');
  const [verbose, setVerbose] = useState(false);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? items[0],
    [items, selectedId],
  );

  const parsedBasis = useMemo(() => {
    const res = parseFlexBasis(selectedItem.flexBasis);
    return res.ok ? res.value : { mode: 'auto' as BasisMode, value: 0 };
  }, [selectedItem.flexBasis]);

  const axisInfo = useMemo(
    () => getAxisInfo(container.direction, container.wrap),
    [container.direction, container.wrap],
  );

  const activePresetId = useMemo(
    () => matchPreset(container, items),
    [container, items],
  );

  const cssResult = useMemo(
    () => generateCss(container, items, verbose),
    [container, items, verbose],
  );
  const htmlResult = useMemo(
    () => generateHtml(items, ui.itemDefaultPrefix),
    [items, ui.itemDefaultPrefix],
  );
  const tailwindResult = useMemo(
    () => generateTailwind(container, items, verbose, ui.itemDefaultPrefix),
    [container, items, verbose, ui.itemDefaultPrefix],
  );

  const errorCode: FlexErrorCode | null = !cssResult.ok
    ? cssResult.error
    : !htmlResult.ok
      ? htmlResult.error
      : !tailwindResult.ok
        ? tailwindResult.error
        : null;

  const cssOutput = cssResult.ok ? cssResult.value : '';
  const htmlOutput = htmlResult.ok ? htmlResult.value : '';
  const tailwindOutput = tailwindResult.ok ? tailwindResult.value : '';
  const activeCode =
    activeTab === 'css' ? cssOutput : activeTab === 'html' ? htmlOutput : tailwindOutput;

  function applyPreset(presetId: FlexPresetId) {
    const found = PRESETS.find((preset) => preset.id === presetId);
    if (!found) return;
    const next = clonePreset(found);
    setContainer(next.container);
    setItems(next.items);
    setSelectedId(next.items[0].id);
  }

  function updateContainer<K extends keyof FlexContainer>(key: K, value: FlexContainer[K]) {
    setContainer((prev) => ({ ...prev, [key]: value }));
  }

  function updateSelectedItem<K extends keyof FlexItem>(key: K, value: FlexItem[K]) {
    setItems((prev) =>
      prev.map((item) => (item.id === selectedItem.id ? { ...item, [key]: value } : item)),
    );
  }

  function handleBasisModeChange(mode: BasisMode) {
    const defaultValue = mode === 'px' ? 160 : mode === 'percent' ? 50 : 0;
    updateSelectedItem('flexBasis', formatFlexBasis(mode, defaultValue));
  }

  function handleBasisValueChange(value: number) {
    if (parsedBasis.mode === 'auto') return;
    updateSelectedItem('flexBasis', formatFlexBasis(parsedBasis.mode, value));
  }

  function handleAddItem() {
    if (items.length >= MAX_ITEMS) return;
    const id = nextItemId(items);
    const created = createDefaultItem(id, {
      label: `${ui.itemDefaultPrefix} ${id}`,
    });
    setItems((prev) => [...prev, created]);
    setSelectedId(id);
  }

  function handleRemoveSelected() {
    if (items.length <= MIN_ITEMS) return;
    const idx = items.findIndex((item) => item.id === selectedItem.id);
    const next = items.filter((item) => item.id !== selectedItem.id);
    setItems(next);
    const fallback = next[Math.min(Math.max(idx, 0), next.length - 1)];
    setSelectedId(fallback.id);
  }

  function handleResetItem() {
    setItems((prev) =>
      prev.map((item) =>
        item.id === selectedItem.id
          ? createDefaultItem(item.id, { label: item.label })
          : item,
      ),
    );
  }

  function handleResetLayout() {
    applyPreset(PRESETS[0].id);
  }

  const mainAxisLabelText =
    axisInfo.mainAxis === 'horizontal' ? ui.axisHorizontal : ui.axisVertical;
  const crossAxisLabelText =
    axisInfo.crossAxis === 'horizontal' ? ui.axisHorizontal : ui.axisVertical;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <span className="meta">{ui.presetsLabel}</span>
            <button type="button" className="btn" onClick={handleResetLayout}>
              <IconRestore size={16} aria-hidden />
              {ui.resetLayoutBtn}
            </button>
          </div>
          <div className="actions">
            {PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={isActive ? 'btn primary' : 'btn'}
                  aria-pressed={isActive}
                  onClick={() => applyPreset(preset.id)}
                >
                  {ui[PRESET_UI_KEYS[preset.id]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.containerSection}</span>

          <div className="pair">
            <label className="stack">
              <span className="meta" dir="ltr">{ui.directionLabel}</span>
              <select
                dir="ltr"
                value={container.direction}
                onChange={(e) => updateContainer('direction', e.target.value as FlexDirection)}
              >
                {FLEX_DIRECTIONS.map((dir) => (
                  <option key={dir} value={dir}>
                    {dir}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack">
              <span className="meta" dir="ltr">{ui.wrapLabel}</span>
              <select
                dir="ltr"
                value={container.wrap}
                onChange={(e) => updateContainer('wrap', e.target.value as FlexWrap)}
              >
                {FLEX_WRAPS.map((wrap) => (
                  <option key={wrap} value={wrap}>
                    {wrap}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label className="stack">
              <span className="meta" dir="ltr">{ui.justifyContentLabel}</span>
              <select
                dir="ltr"
                value={container.justifyContent}
                onChange={(e) => updateContainer('justifyContent', e.target.value as JustifyContent)}
              >
                {JUSTIFY_CONTENTS.map((val) => (
                  <option key={val} value={val}>
                    {val}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack">
              <span className="meta" dir="ltr">{ui.alignItemsLabel}</span>
              <select
                dir="ltr"
                value={container.alignItems}
                onChange={(e) => updateContainer('alignItems', e.target.value as AlignItems)}
              >
                {ALIGN_ITEMS.map((val) => (
                  <option key={val} value={val}>
                    {val}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="stack">
            <span className="meta" dir="ltr">{ui.alignContentLabel}</span>
            <select
              dir="ltr"
              value={container.alignContent}
              onChange={(e) => updateContainer('alignContent', e.target.value as AlignContent)}
            >
              {ALIGN_CONTENTS.map((val) => (
                <option key={val} value={val}>
                  {val}
                </option>
              ))}
            </select>
            {container.wrap === 'nowrap' && (
              <span className="meta">{ui.alignContentHint}</span>
            )}
          </label>

          <Range
            label={ui.rowGapLabel}
            min={GAP_MIN}
            max={GAP_MAX}
            step={2}
            value={container.rowGap}
            unit={ui.pxUnit}
            onChange={(val) => updateContainer('rowGap', val)}
          />
          <Range
            label={ui.columnGapLabel}
            min={GAP_MIN}
            max={GAP_MAX}
            step={2}
            value={container.columnGap}
            unit={ui.pxUnit}
            onChange={(val) => updateContainer('columnGap', val)}
          />
          <Range
            label={ui.heightLabel}
            min={HEIGHT_MIN}
            max={HEIGHT_MAX}
            step={10}
            value={container.height}
            unit={ui.pxUnit}
            onChange={(val) => updateContainer('height', val)}
          />
          <Range
            label={ui.paddingLabel}
            min={PADDING_MIN}
            max={PADDING_MAX}
            step={2}
            value={container.padding}
            unit={ui.pxUnit}
            onChange={(val) => updateContainer('padding', val)}
          />
        </div>

        <div className="panel stack">
          <div className="row">
            <span className="meta">{ui.itemsSection}</span>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={items.length >= MAX_ITEMS}
                onClick={handleAddItem}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addItemBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={items.length <= MIN_ITEMS}
                onClick={handleRemoveSelected}
              >
                <IconTrash size={16} aria-hidden />
                {ui.removeItemBtn}
              </button>
            </div>
          </div>

          <div className="actions" role="group" aria-label={ui.selectItemPrompt}>
            {items.map((item, idx) => {
              const isSelected = item.id === selectedItem.id;
              const chipText = item.label.trim() || `${ui.itemDefaultPrefix} ${idx + 1}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(item.id)}
                >
                  {idx + 1}. {chipText}
                </button>
              );
            })}
          </div>

          <div className="row">
            <span className="meta">
              {ui.selectedItemLabel}:{' '}
              <strong>
                {selectedItem.label.trim() ||
                  `${ui.itemDefaultPrefix} ${items.findIndex((i) => i.id === selectedItem.id) + 1}`}
              </strong>
            </span>
            <button type="button" className="btn" onClick={handleResetItem}>
              <IconRestore size={15} aria-hidden />
              {ui.resetItemBtn}
            </button>
          </div>

          <label className="stack">
            <span className="meta">{ui.itemLabelField}</span>
            <input
              type="text"
              maxLength={MAX_LABEL_LENGTH}
              value={selectedItem.label}
              placeholder={ui.itemLabelPlaceholder}
              onChange={(e) => updateSelectedItem('label', e.target.value)}
            />
          </label>

          <Range
            label={ui.orderLabel}
            min={ORDER_MIN}
            max={ORDER_MAX}
            step={1}
            value={selectedItem.order}
            onChange={(val) => updateSelectedItem('order', val)}
          />
          <Range
            label={ui.flexGrowLabel}
            min={GROW_MIN}
            max={GROW_MAX}
            step={1}
            value={selectedItem.flexGrow}
            onChange={(val) => updateSelectedItem('flexGrow', val)}
          />
          <Range
            label={ui.flexShrinkLabel}
            min={SHRINK_MIN}
            max={SHRINK_MAX}
            step={1}
            value={selectedItem.flexShrink}
            onChange={(val) => updateSelectedItem('flexShrink', val)}
          />

          <div className="pair">
            <label className="stack">
              <span className="meta">{ui.flexBasisModeLabel}</span>
              <select
                dir="ltr"
                value={parsedBasis.mode}
                onChange={(e) => handleBasisModeChange(e.target.value as BasisMode)}
              >
                {BASIS_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'auto'
                      ? ui.basisModeAuto
                      : mode === 'px'
                        ? ui.basisModePx
                        : ui.basisModePercent}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack">
              <span className="meta" dir="ltr">{ui.alignSelfLabel}</span>
              <select
                dir="ltr"
                value={selectedItem.alignSelf}
                onChange={(e) => updateSelectedItem('alignSelf', e.target.value as AlignSelf)}
              >
                {ALIGN_SELFS.map((val) => (
                  <option key={val} value={val}>
                    {val}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {parsedBasis.mode !== 'auto' && (
            <Range
              label={ui.flexBasisValueLabel}
              min={parsedBasis.mode === 'px' ? BASIS_PX_MIN : BASIS_PERCENT_MIN}
              max={parsedBasis.mode === 'px' ? BASIS_PX_MAX : BASIS_PERCENT_MAX}
              step={parsedBasis.mode === 'px' ? 10 : 5}
              value={parsedBasis.value}
              unit={parsedBasis.mode === 'px' ? ui.pxUnit : ui.percentUnit}
              onChange={handleBasisValueChange}
            />
          )}

          <Range
            label={ui.minWidthLabel}
            min={MIN_WIDTH_MIN}
            max={MIN_WIDTH_MAX}
            step={10}
            value={selectedItem.minWidth}
            unit={selectedItem.minWidth > 0 ? ui.pxUnit : ''}
            format={(val) => (val > 0 ? String(val) : ui.basisModeAuto)}
            onChange={(val) => updateSelectedItem('minWidth', val)}
          />
        </div>

        {errorCode && <p role="alert">{ui[ERROR_UI_KEYS[errorCode]]}</p>}
      </div>

      <div className="stack">
        <div className="pair">
          <div className="stat">
            <span>{ui.statItems}</span>
            <strong>{items.length}</strong>
          </div>
          <div className="stat">
            <span>{ui.statMainAxis}</span>
            <strong>{mainAxisLabelText}</strong>
          </div>
          <div className="stat">
            <span>{ui.statDirection}</span>
            <strong dir="ltr">{container.direction}</strong>
          </div>
          <div className="stat">
            <span>{ui.statWrap}</span>
            <strong dir="ltr">{container.wrap}</strong>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.stageLabel}</span>
            <div className="actions" style={{ gap: 8 }}>
              <span
                className="meta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(37, 99, 235, 0.45)',
                  background: 'rgba(37, 99, 235, 0.1)',
                }}
              >
                <AxisArrow side={axisInfo.mainStart} />
                {ui.mainAxisLabel}: {mainAxisLabelText}
                {axisInfo.isMainReversed ? ` (${ui.axisReversedNote})` : ''}
              </span>
              <span
                className="meta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(13, 148, 136, 0.45)',
                  background: 'rgba(13, 148, 136, 0.1)',
                }}
              >
                <AxisArrow side={axisInfo.crossStart} />
                {ui.crossAxisLabel}: {crossAxisLabelText}
                {axisInfo.isCrossReversed ? ` (${ui.axisReversedNote})` : ''}
              </span>
            </div>
          </div>

          <div
            dir="ltr"
            style={{
              position: 'relative',
              borderRadius: 10,
              border: '1.5px dashed rgba(128, 128, 128, 0.4)',
              background: 'rgba(128, 128, 128, 0.06)',
              overflowX: 'auto',
            }}
          >
            <div
              role="region"
              aria-label={ui.stageLabel}
              style={{
                boxSizing: 'border-box',
                width: '100%',
                minHeight: container.height,
                padding: container.padding,
                display: 'flex',
                flexDirection: container.direction,
                flexWrap: container.wrap,
                justifyContent: container.justifyContent,
                alignItems: container.alignItems,
                alignContent: container.alignContent,
                rowGap: container.rowGap,
                columnGap: container.columnGap,
              }}
            >
              {items.map((item, idx) => {
                const isSelected = item.id === selectedItem.id;
                const accent = ITEM_ACCENTS[idx % ITEM_ACCENTS.length];
                const displayText = item.label.trim() || `${ui.itemDefaultPrefix} ${idx + 1}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(item.id)}
                    style={{
                      boxSizing: 'border-box',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: isSelected
                        ? '2px solid var(--blue, #2563eb)'
                        : `1.5px solid ${accent.border}`,
                      background: accent.bg,
                      color: 'inherit',
                      font: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'center',
                      boxShadow: isSelected ? '0 0 0 2px rgba(37, 99, 235, 0.22)' : 'none',
                      order: item.order,
                      flexGrow: item.flexGrow,
                      flexShrink: item.flexShrink,
                      flexBasis: item.flexBasis,
                      alignSelf: item.alignSelf,
                      minWidth: item.minWidth > 0 ? item.minWidth : 'auto',
                      maxWidth: '100%',
                    }}
                  >
                    <strong style={{ fontSize: 14, lineHeight: 1.25 }}>{displayText}</strong>
                    <span className="meta" dir="ltr" style={{ fontSize: 11, opacity: 0.85 }}>
                      #{idx + 1} · {formatFlexShorthand(item)}
                      {item.order !== 0 ? ` · o:${item.order}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <span className="meta">{ui.itemClickHint}</span>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.codeSection}</span>
            <div className="actions" role="tablist" aria-label={ui.codeSection}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'css'}
                className={activeTab === 'css' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('css')}
              >
                {ui.tabCss}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'html'}
                className={activeTab === 'html' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('html')}
              >
                {ui.tabHtml}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tailwind'}
                className={activeTab === 'tailwind' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('tailwind')}
              >
                {ui.tabTailwind}
              </button>
            </div>
          </div>

          {(activeTab === 'css' || activeTab === 'tailwind') && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={verbose}
                onChange={(e) => setVerbose(e.target.checked)}
              />
              <span className="meta">{ui.verboseToggleLabel}</span>
            </label>
          )}

          <pre
            className="output"
            dir="ltr"
            style={{ margin: 0, overflowX: 'auto', whiteSpace: 'pre', fontSize: 13, lineHeight: 1.5 }}
          >
            <code dir="ltr">{activeCode}</code>
          </pre>

          <div className="actions">
            <Copy common={common} text={activeCode} />
            <Download
              common={common}
              text={cssOutput}
              name="flexbox-layout.css"
              type="text/css"
            />
            <Download
              common={common}
              text={toHtmlDocument(htmlOutput, 'flexbox-layout.css')}
              name="flexbox-layout.html"
              type="text/html"
            />
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.summaryTableLabel}</span>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colIndex}</th>
                  <th>{ui.colLabel}</th>
                  <th dir="ltr">{ui.colOrder}</th>
                  <th dir="ltr">{ui.colFlex}</th>
                  <th dir="ltr">{ui.colAlignSelf}</th>
                  <th dir="ltr">{ui.colMinWidth}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const isSelected = item.id === selectedItem.id;
                  const displayText = item.label.trim() || `${ui.itemDefaultPrefix} ${idx + 1}`;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(37, 99, 235, 0.1)' : undefined,
                      }}
                    >
                      <td>{idx + 1}</td>
                      <td>
                        {isSelected ? <strong>{displayText}</strong> : displayText}
                      </td>
                      <td dir="ltr">{item.order}</td>
                      <td dir="ltr">{formatFlexShorthand(item)}</td>
                      <td dir="ltr">{item.alignSelf}</td>
                      <td dir="ltr">
                        {item.minWidth > 0 ? `${item.minWidth}${ui.pxUnit}` : ui.basisModeAuto}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
