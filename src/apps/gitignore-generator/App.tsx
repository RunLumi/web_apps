import { useId, useMemo, useState, type CSSProperties } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';

// An empty live region stays in the accessibility tree but takes no space, so it adds no flex gap.
const emptyLiveRegionStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
};
import {
  DEFAULT_SELECTION,
  DOWNLOAD_FILENAME,
  GITIGNORE_GROUPS,
  GITIGNORE_PRESETS,
  GITIGNORE_TEMPLATES,
  MAX_CUSTOM_LENGTH,
  filterTemplates,
  generateGitignore,
  getTemplateById,
  type GitignoreGroupId,
  type GitignorePresetId,
} from './gitignore';

function arraysMatchAsSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  if (setA.size !== b.length) return false;
  return b.every((item) => setA.has(item));
}

export default function App({ ui, common }: AppProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => [...DEFAULT_SELECTION]);
  const [searchQuery, setSearchQuery] = useState('');
  const [customRules, setCustomRules] = useState('');
  const [deduplicate, setDeduplicate] = useState(true);
  const headingId = useId();

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredTemplates = useMemo(
    () => filterTemplates(GITIGNORE_TEMPLATES, searchQuery),
    [searchQuery],
  );

  const groupedTemplates = useMemo(() => {
    return GITIGNORE_GROUPS.map((groupId) => ({
      groupId,
      items: filteredTemplates.filter((template) => template.group === groupId),
    })).filter((group) => group.items.length > 0);
  }, [filteredTemplates]);

  const result = useMemo(
    () =>
      generateGitignore({
        selectedIds,
        customRules,
        deduplicate,
      }),
    [selectedIds, customRules, deduplicate],
  );

  const toggleTemplate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const applyPreset = (templateIds: readonly string[]) => {
    setSelectedIds([...templateIds]);
  };

  const resetDefaults = () => {
    setSelectedIds([...DEFAULT_SELECTION]);
    setSearchQuery('');
  };

  const clearAll = () => {
    setSelectedIds([]);
  };

  const groupLabel = (groupId: GitignoreGroupId): string => {
    switch (groupId) {
      case 'languages':
        return ui.groupLanguages;
      case 'frameworks':
        return ui.groupFrameworks;
      case 'ides':
        return ui.groupIdes;
      case 'os':
        return ui.groupOs;
    }
  };

  const presetLabel = (presetId: GitignorePresetId): string => {
    switch (presetId) {
      case 'js-ts-web':
        return ui.presetJsTsWeb;
      case 'python-data-api':
        return ui.presetPythonDataApi;
      case 'rust-cli':
        return ui.presetRustCli;
      case 'fullstack-monorepo':
        return ui.presetFullstackMonorepo;
    }
  };

  const selectedLabels = useMemo(
    () =>
      selectedIds
        .map((id) => getTemplateById(id)?.label)
        .filter((label): label is string => Boolean(label)),
    [selectedIds],
  );

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <h2 id={`${headingId}-presets`}>{ui.presetsHeading}</h2>
            <div className="actions">
              <button type="button" className="btn" onClick={resetDefaults}>
                {ui.selectDefault}
              </button>
              <button type="button" className="btn" onClick={clearAll}>
                {ui.clearAll}
              </button>
            </div>
          </div>
          <div className="actions" role="group" aria-labelledby={`${headingId}-presets`}>
            {GITIGNORE_PRESETS.map((preset) => {
              const active = arraysMatchAsSet(selectedIds, preset.templateIds);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => applyPreset(preset.templateIds)}
                >
                  {presetLabel(preset.id)}
                </button>
              );
            })}
          </div>
        </div>

        <label>
          {ui.searchLabel}
          <input
            type="search"
            maxLength={100}
            spellCheck={false}
            placeholder={ui.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>

        <div className="panel stack">
          <h2>{ui.templatesHeading}</h2>
          <p
            className="meta"
            role="status"
            style={groupedTemplates.length === 0 ? undefined : emptyLiveRegionStyle}
          >
            {groupedTemplates.length === 0 ? ui.noSearchMatches : ''}
          </p>
          {groupedTemplates.map((group) => (
            <div key={group.groupId} className="stack">
              <h3 id={`${headingId}-${group.groupId}`}>{groupLabel(group.groupId)}</h3>
              <div className="actions" role="group" aria-labelledby={`${headingId}-${group.groupId}`}>
                {group.items.map((template) => {
                  const active = selectedSet.has(template.id);
                  return (
                    <button
                      key={template.id}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => toggleTemplate(template.id)}
                    >
                      {template.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="panel stack">
          <label>
            {ui.customRulesLabel}
            <textarea
              dir="ltr"
              rows={4}
              maxLength={MAX_CUSTOM_LENGTH}
              spellCheck={false}
              placeholder={ui.customRulesPlaceholder}
              value={customRules}
              onChange={(e) => setCustomRules(e.target.value)}
            />
          </label>
          <p className="meta">{ui.customRulesHelp}</p>

          <label
            style={{
              display: 'inline-flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={deduplicate}
              onChange={(e) => setDeduplicate(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.deduplicateLabel}</span>
          </label>
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          <div className="actions">
            <Copy common={common} text={result.content} />
            <Download
              common={common}
              text={result.content}
              name={DOWNLOAD_FILENAME}
              type="text/plain"
            />
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <strong>{result.selectedCount}</strong>
            <span>{ui.statTemplates}</span>
          </div>
          <div className="stat">
            <strong>{result.ruleCount}</strong>
            <span>{ui.statRules}</span>
          </div>
          <div className="stat">
            <strong>{result.duplicateRemovedCount}</strong>
            <span>{ui.statDuplicates}</span>
          </div>
          <div className="stat">
            <strong>{result.lineCount}</strong>
            <span>{ui.statLines}</span>
          </div>
        </div>

        <p className="meta">
          {ui.selectedHeading}:{' '}
          {selectedLabels.length > 0 ? selectedLabels.join(', ') : ui.noSelected}
        </p>

        {result.error === 'customTooLong' && (
          <p role="alert" className="meta">
            {ui.errorCustomTooLong}
          </p>
        )}

        {result.error === 'tooManyTemplates' && (
          <p role="alert" className="meta">
            {ui.errorTooManyTemplates}
          </p>
        )}

        {!result.error && !result.content ? (
          <p className="meta">{ui.emptyState}</p>
        ) : null}

        {result.content ? (
          <div className="stack">
            <span className="meta">{ui.previewLabel}</span>
            <pre
              className="output"
              dir="ltr"
              tabIndex={0}
              role="region"
              aria-label={ui.previewLabel}
              style={{ maxHeight: '30rem', overflow: 'auto', margin: 0 }}
            >
              {result.content}
            </pre>
          </div>
        ) : null}
      </div>
    </div>
  );
}
