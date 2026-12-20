import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileDownload,
  IconFileUpload,
  IconPlus,
  IconRestore,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_PRESETS,
  analyzeResume,
  buildResumeFilename,
  createEmptyResume,
  createSampleResume,
  EDIT_MODES,
  FONT_FAMILIES,
  FONT_SIZE_STEP_PT,
  formatContactParts,
  MARGIN_STEP_IN,
  markdownToResume,
  MAX_BULLETS_PER_ITEM,
  MAX_EDUCATION_ITEMS,
  MAX_EXPERIENCE_ITEMS,
  MAX_FONT_SIZE_PT,
  MAX_MARGIN_IN,
  MAX_MARKDOWN_LENGTH,
  MAX_PROJECTS,
  MAX_SHORT_TEXT,
  MAX_SKILL_GROUPS,
  MAX_SUMMARY_TEXT,
  MAX_BULLET_TEXT,
  MIN_FONT_SIZE_PT,
  MIN_MARGIN_IN,
  PAPER_SIZES,
  parseResumeDraft,
  resumeToMarkdown,
  resumeToPlainText,
  serializeResumeDraft,
  validateResumeDocument,
  type AtsCheckResult,
  type CheckStatus,
  type EditMode,
  type EducationItem,
  type ExperienceItem,
  type FontFamily,
  type PaperSizeId,
  type ProjectItem,
  type ResumeContact,
  type ResumeData,
  type ResumeDocument,
  type ResumeDraftErrorCode,
  type ResumeError,
  type SkillGroup,
} from './resume';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function accentPresetLabel(
  id: (typeof ACCENT_PRESETS)[number]['id'],
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'monochrome':
      return ui.accentMonochrome;
    case 'navy':
      return ui.accentNavy;
    case 'slate':
      return ui.accentSlate;
    case 'forest':
      return ui.accentForest;
  }
}

function fontFamilyLabel(family: FontFamily, ui: Record<string, string>): string {
  return family === 'Times-Roman' ? ui.fontTimes : ui.fontHelvetica;
}

function paperLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'a4' ? ui.paperA4 : ui.paperLetter;
}

function mapResumeError(error: ResumeError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidFontFamily':
      return ui.errorInvalidFontFamily;
    case 'invalidFontSize':
      return formatTemplate(ui.errorInvalidFontSize, {
        min: error.min ?? MIN_FONT_SIZE_PT,
        max: error.max ?? MAX_FONT_SIZE_PT,
      });
    case 'invalidMargin':
      return formatTemplate(ui.errorInvalidMargin, {
        min: error.min ?? MIN_MARGIN_IN,
        max: error.max ?? MAX_MARGIN_IN,
      });
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'fieldTooLong':
      return formatTemplate(ui.errorFieldTooLong, { max: error.max ?? MAX_SHORT_TEXT });
    case 'summaryTooLong':
      return formatTemplate(ui.errorSummaryTooLong, { max: error.max ?? MAX_SUMMARY_TEXT });
    case 'bulletTooLong':
      return formatTemplate(ui.errorBulletTooLong, { max: error.max ?? MAX_BULLET_TEXT });
    case 'tooManyExperience':
      return formatTemplate(ui.errorTooManyExperience, { max: error.max ?? MAX_EXPERIENCE_ITEMS });
    case 'tooManyEducation':
      return formatTemplate(ui.errorTooManyEducation, { max: error.max ?? MAX_EDUCATION_ITEMS });
    case 'tooManySkills':
      return formatTemplate(ui.errorTooManySkills, { max: error.max ?? MAX_SKILL_GROUPS });
    case 'tooManyProjects':
      return formatTemplate(ui.errorTooManyProjects, { max: error.max ?? MAX_PROJECTS });
    case 'tooManyBullets':
      return formatTemplate(ui.errorTooManyBullets, { max: error.max ?? MAX_BULLETS_PER_ITEM });
  }
}

function mapDraftError(code: ResumeDraftErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'draftTooLarge':
      return ui.errorDraftTooLarge;
    case 'invalidJson':
      return ui.errorDraftInvalidJson;
    case 'invalidSchema':
      return ui.errorDraftInvalidSchema;
    case 'unsupportedVersion':
      return ui.errorDraftUnsupportedVersion;
    case 'invalidResumeData':
      return ui.errorDraftInvalidData;
  }
}

function statusBadgeText(status: CheckStatus, ui: Record<string, string>): string {
  if (status === 'pass') return ui.statusPass;
  if (status === 'warn') return ui.statusWarn;
  return ui.statusFail;
}

function statusColor(status: CheckStatus): string {
  if (status === 'pass') return '#15803d';
  if (status === 'warn') return '#b45309';
  return '#b91c1c';
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef(20);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [doc, setDoc] = useState<ResumeDocument>(() => createSampleResume());
  const [editMode, setEditMode] = useState<EditMode>('form');
  const [markdownText, setMarkdownText] = useState<string>(() =>
    resumeToMarkdown(createSampleResume().data),
  );
  const [generating, setGenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const validation = useMemo(() => validateResumeDocument(doc), [doc]);
  const diagnostics = useMemo(() => analyzeResume(doc), [doc]);

  const pdfFilename = useMemo(
    () => buildResumeFilename(doc.data.contact.fullName, 'pdf'),
    [doc.data.contact.fullName],
  );
  const mdFilename = useMemo(
    () => buildResumeFilename(doc.data.contact.fullName, 'md'),
    [doc.data.contact.fullName],
  );
  const jsonFilename = useMemo(
    () => buildResumeFilename(doc.data.contact.fullName, 'json'),
    [doc.data.contact.fullName],
  );

  const currentMarkdown = useMemo(() => resumeToMarkdown(doc.data), [doc.data]);

  const plainText = useMemo(
    () =>
      resumeToPlainText(doc.data, {
        summary: ui.sectionSummary,
        experience: ui.sectionExperience,
        education: ui.sectionEducation,
        skills: ui.sectionSkills,
        projects: ui.sectionProjects,
      }),
    [doc.data, ui],
  );

  const makeId = (prefix: string): string => {
    const id = `${prefix}-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const clearFeedback = () => {
    setActionError(null);
    setStatusNotice(null);
  };

  const updateStyle = <K extends keyof ResumeDocument['style']>(
    key: K,
    value: ResumeDocument['style'][K],
  ) => {
    clearFeedback();
    setDoc((prev) => ({ ...prev, style: { ...prev.style, [key]: value } }));
  };

  const updateData = (updater: (prev: ResumeData) => ResumeData) => {
    clearFeedback();
    setDoc((prev) => ({ ...prev, data: updater(prev.data) }));
  };

  const updateContact = (field: keyof ResumeContact, value: string) => {
    updateData((prev) => ({
      ...prev,
      contact: { ...prev.contact, [field]: value },
    }));
  };

  const handleModeSwitch = (nextMode: EditMode) => {
    clearFeedback();
    if (nextMode === 'markdown') {
      setMarkdownText(resumeToMarkdown(doc.data));
    }
    setEditMode(nextMode);
  };

  const handleMarkdownChange = (raw: string) => {
    clearFeedback();
    setMarkdownText(raw);
    const parsed = markdownToResume(raw);
    if (!parsed.ok) {
      setActionError(formatTemplate(ui.errorMarkdownTooLong, { max: MAX_MARKDOWN_LENGTH }));
      return;
    }
    setDoc((prev) => ({ ...prev, data: parsed.value }));
  };

  const handleLoadSample = () => {
    clearFeedback();
    const sample = createSampleResume();
    setDoc(sample);
    setMarkdownText(resumeToMarkdown(sample.data));
  };

  const handleReset = () => {
    clearFeedback();
    const blank = createEmptyResume();
    setDoc(blank);
    setMarkdownText(resumeToMarkdown(blank.data));
  };

  const updateExperience = (id: string, patch: Partial<Omit<ExperienceItem, 'id'>>) => {
    updateData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addExperience = () => {
    if (doc.data.experience.length >= MAX_EXPERIENCE_ITEMS) return;
    updateData((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        { id: makeId('exp'), role: '', company: '', location: '', dateRange: '', bullets: [''] },
      ],
    }));
  };

  const removeExperience = (id: string) => {
    updateData((prev) => ({
      ...prev,
      experience: prev.experience.filter((item) => item.id !== id),
    }));
  };

  const updateExpBullet = (expId: string, idx: number, value: string) => {
    updateData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) => {
        if (item.id !== expId) return item;
        const bullets = item.bullets.map((b, i) => (i === idx ? value : b));
        return { ...item, bullets };
      }),
    }));
  };

  const addExpBullet = (expId: string) => {
    updateData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) => {
        if (item.id !== expId || item.bullets.length >= MAX_BULLETS_PER_ITEM) return item;
        return { ...item, bullets: [...item.bullets, ''] };
      }),
    }));
  };

  const removeExpBullet = (expId: string, idx: number) => {
    updateData((prev) => ({
      ...prev,
      experience: prev.experience.map((item) => {
        if (item.id !== expId) return item;
        return { ...item, bullets: item.bullets.filter((_, i) => i !== idx) };
      }),
    }));
  };

  const updateEducation = (id: string, patch: Partial<Omit<EducationItem, 'id'>>) => {
    updateData((prev) => ({
      ...prev,
      education: prev.education.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addEducation = () => {
    if (doc.data.education.length >= MAX_EDUCATION_ITEMS) return;
    updateData((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        { id: makeId('edu'), degree: '', school: '', location: '', dateRange: '', details: '' },
      ],
    }));
  };

  const removeEducation = (id: string) => {
    updateData((prev) => ({
      ...prev,
      education: prev.education.filter((item) => item.id !== id),
    }));
  };

  const updateSkill = (id: string, patch: Partial<Omit<SkillGroup, 'id'>>) => {
    updateData((prev) => ({
      ...prev,
      skills: prev.skills.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addSkill = () => {
    if (doc.data.skills.length >= MAX_SKILL_GROUPS) return;
    updateData((prev) => ({
      ...prev,
      skills: [...prev.skills, { id: makeId('sk'), category: '', items: '' }],
    }));
  };

  const removeSkill = (id: string) => {
    updateData((prev) => ({
      ...prev,
      skills: prev.skills.filter((item) => item.id !== id),
    }));
  };

  const updateProject = (id: string, patch: Partial<Omit<ProjectItem, 'id'>>) => {
    updateData((prev) => ({
      ...prev,
      projects: prev.projects.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addProject = () => {
    if (doc.data.projects.length >= MAX_PROJECTS) return;
    updateData((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        { id: makeId('proj'), name: '', link: '', dateRange: '', bullets: [''] },
      ],
    }));
  };

  const removeProject = (id: string) => {
    updateData((prev) => ({
      ...prev,
      projects: prev.projects.filter((item) => item.id !== id),
    }));
  };

  const updateProjBullet = (projId: string, idx: number, value: string) => {
    updateData((prev) => ({
      ...prev,
      projects: prev.projects.map((item) => {
        if (item.id !== projId) return item;
        const bullets = item.bullets.map((b, i) => (i === idx ? value : b));
        return { ...item, bullets };
      }),
    }));
  };

  const addProjBullet = (projId: string) => {
    updateData((prev) => ({
      ...prev,
      projects: prev.projects.map((item) => {
        if (item.id !== projId || item.bullets.length >= MAX_BULLETS_PER_ITEM) return item;
        return { ...item, bullets: [...item.bullets, ''] };
      }),
    }));
  };

  const removeProjBullet = (projId: string, idx: number) => {
    updateData((prev) => ({
      ...prev,
      projects: prev.projects.map((item) => {
        if (item.id !== projId) return item;
        return { ...item, bullets: item.bullets.filter((_, i) => i !== idx) };
      }),
    }));
  };

  const handleSaveDraft = () => {
    clearFeedback();
    const json = serializeResumeDraft(doc);
    triggerBlobDownload(new Blob([json], { type: 'application/json;charset=utf-8' }), jsonFilename);
    setStatusNotice(formatTemplate(ui.draftSavedSuccess, { filename: jsonFilename }));
  };

  const handleLoadDraftClick = () => {
    fileInputRef.current?.click();
  };

  const handleDraftFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearFeedback();
    try {
      const text = await file.text();
      const parsed = parseResumeDraft(text);
      if (!parsed.ok) {
        setActionError(mapDraftError(parsed.error, ui));
        return;
      }
      setDoc(parsed.value);
      setMarkdownText(resumeToMarkdown(parsed.value.data));
      setStatusNotice(formatTemplate(ui.draftLoadedSuccess, { filename: file.name }));
    } catch {
      setActionError(ui.errorDraftInvalidJson);
    }
  };

  const handleDownloadMarkdown = () => {
    clearFeedback();
    const md = editMode === 'markdown' ? markdownText : currentMarkdown;
    triggerBlobDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), mdFilename);
    setStatusNotice(formatTemplate(ui.savedSuccess, { filename: mdFilename }));
  };

  const handleDownloadPdf = async () => {
    if (!validation.ok || generating) return;
    clearFeedback();
    setGenerating(true);
    try {
      const { generateResumePdf } = await import('./pdf');
      const bytes = await generateResumePdf(doc.data, validation.value, {
        summary: ui.sectionSummary,
        experience: ui.sectionExperience,
        education: ui.sectionEducation,
        skills: ui.sectionSkills,
        projects: ui.sectionProjects,
        untitledName: ui.untitledName,
      });
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(new Blob([buffer], { type: 'application/pdf' }), pdfFilename);
      setStatusNotice(formatTemplate(ui.savedSuccess, { filename: pdfFilename }));
    } catch {
      setActionError(ui.errorPdfFailed);
    } finally {
      setGenerating(false);
    }
  };

  const renderCheckDescription = (check: AtsCheckResult): string => {
    switch (check.id) {
      case 'singleColumnPdf':
        return ui.checkSingleColumn;
      case 'contactEmailPhone':
        return ui.checkContact;
      case 'wordCountOptimal':
        return formatTemplate(ui.checkWords, { words: diagnostics.wordCount });
      case 'bulletCount':
        return formatTemplate(ui.checkBulletCount, { count: diagnostics.experienceBulletCount });
      case 'bulletLength':
        return formatTemplate(ui.checkBulletLength, { avg: diagnostics.avgBulletWords });
      case 'quantifiedMetrics':
        return formatTemplate(ui.checkMetrics, {
          count: diagnostics.quantifiedBulletCount,
          total: diagnostics.totalBulletCount,
        });
      case 'actionVerbDiversity':
        return formatTemplate(ui.checkVerbs, {
          strong: diagnostics.strongVerbCount,
          unique: diagnostics.uniqueLeadingVerbCount,
          total: diagnostics.experienceBulletCount,
        });
      case 'winAnsiSafe':
        return diagnostics.hasNonWinAnsi ? ui.checkWinAnsiWarn : ui.checkWinAnsiPass;
    }
  };

  const accentHex = validation.ok ? validation.value.accentHex : '#111827';
  const previewFontCss =
    doc.style.fontFamily === 'Times-Roman'
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'Inter, Helvetica, Arial, sans-serif';
  const contactParts = formatContactParts(doc.data.contact);
  const validExp = doc.data.experience.filter(
    (e: ExperienceItem) =>
      e.role.trim() || e.company.trim() || e.bullets.some((b: string) => b.trim().length > 0),
  );
  const validEdu = doc.data.education.filter(
    (e: EducationItem) => e.degree.trim() || e.school.trim(),
  );
  const validSkills = doc.data.skills.filter(
    (s: SkillGroup) => s.category.trim() || s.items.trim(),
  );
  const validProjects = doc.data.projects.filter(
    (p: ProjectItem) => p.name.trim() || p.bullets.some((b: string) => b.trim().length > 0),
  );
  const hasAnyContent =
    Boolean(doc.data.contact.fullName.trim()) ||
    Boolean(doc.data.summary.trim()) ||
    validExp.length > 0 ||
    validEdu.length > 0 ||
    validSkills.length > 0 ||
    validProjects.length > 0;

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.quickActionsLabel}</strong>
            <div className="actions" role="group" aria-label={ui.quickActionsLabel}>
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconSparkles size={16} aria-hidden />
                {ui.loadSampleButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={16} aria-hidden />
                {ui.resetButton}
              </button>
            </div>
          </div>

          <div className="actions" role="group" aria-label={ui.editModeLabel}>
            {EDIT_MODES.map((mode) => {
              const active = editMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => handleModeSwitch(mode)}
                >
                  {mode === 'form' ? ui.modeForm : ui.modeMarkdown}
                </button>
              );
            })}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleSaveDraft}>
              <IconFileDownload size={16} aria-hidden />
              {ui.saveDraftButton}
            </button>
            <button type="button" className="btn" onClick={handleLoadDraftClick}>
              <IconFileUpload size={16} aria-hidden />
              {ui.loadDraftButton}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={handleDraftFileChange}
            />
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.typographyTitle}</strong>
          <div className="pair">
            <label>
              {ui.fontFamilyLabel}
              <select
                value={doc.style.fontFamily}
                onChange={(e) => updateStyle('fontFamily', e.target.value as FontFamily)}
              >
                {FONT_FAMILIES.map((family) => (
                  <option key={family} value={family}>
                    {fontFamilyLabel(family, ui)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.paperSizeLabel}
              <select
                value={doc.style.paperSize}
                onChange={(e) => updateStyle('paperSize', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {paperLabel(size, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <Range
              label={ui.fontSizeLabel}
              value={doc.style.fontSizePt}
              min={MIN_FONT_SIZE_PT}
              max={MAX_FONT_SIZE_PT}
              step={FONT_SIZE_STEP_PT}
              unit=" pt"
              onChange={(val) => updateStyle('fontSizePt', val)}
            />
            <Range
              label={ui.marginLabel}
              value={doc.style.marginIn}
              min={MIN_MARGIN_IN}
              max={MAX_MARGIN_IN}
              step={MARGIN_STEP_IN}
              unit=" in"
              onChange={(val) => updateStyle('marginIn', val)}
            />
          </div>

          <div className="actions" role="group" aria-label={ui.accentColorLabel}>
            {ACCENT_PRESETS.map((preset) => {
              const active = doc.style.accentColor.trim().toLowerCase() === preset.hex;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateStyle('accentColor', preset.hex)}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: '0.8rem',
                      height: '0.8rem',
                      borderRadius: '999px',
                      backgroundColor: preset.hex,
                      border: '1px solid rgba(255,255,255,0.55)',
                    }}
                  />
                  {accentPresetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>

          <label>
            {ui.customColorLabel}
            <input
              type="text"
              dir="ltr"
              value={doc.style.accentColor}
              onChange={(e) => updateStyle('accentColor', e.target.value)}
            />
          </label>
        </div>

        {editMode === 'markdown' ? (
          <div className="panel stack">
            <label>
              {ui.markdownLabel}
              <textarea
                rows={22}
                dir="ltr"
                value={markdownText}
                placeholder={ui.markdownPlaceholder}
                onChange={(e) => handleMarkdownChange(e.target.value)}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.875rem' }}
              />
            </label>
            <p className="meta">{ui.markdownHint}</p>
          </div>
        ) : (
          <>
            <div className="panel stack">
              <strong>{ui.contactSectionTitle}</strong>
              <div className="pair">
                <label>
                  {ui.fullNameLabel}
                  <input
                    type="text"
                    value={doc.data.contact.fullName}
                    placeholder={ui.fullNamePlaceholder}
                    onChange={(e) => updateContact('fullName', e.target.value)}
                  />
                </label>
                <label>
                  {ui.headlineLabel}
                  <input
                    type="text"
                    value={doc.data.contact.headline}
                    placeholder={ui.headlinePlaceholder}
                    onChange={(e) => updateContact('headline', e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.emailLabel}
                  <input
                    type="email"
                    dir="ltr"
                    value={doc.data.contact.email}
                    placeholder={ui.emailPlaceholder}
                    onChange={(e) => updateContact('email', e.target.value)}
                  />
                </label>
                <label>
                  {ui.phoneLabel}
                  <input
                    type="tel"
                    dir="ltr"
                    value={doc.data.contact.phone}
                    placeholder={ui.phonePlaceholder}
                    onChange={(e) => updateContact('phone', e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.locationLabel}
                  <input
                    type="text"
                    value={doc.data.contact.location}
                    placeholder={ui.locationPlaceholder}
                    onChange={(e) => updateContact('location', e.target.value)}
                  />
                </label>
                <label>
                  {ui.websiteLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={doc.data.contact.website}
                    placeholder={ui.websitePlaceholder}
                    onChange={(e) => updateContact('website', e.target.value)}
                  />
                </label>
              </div>
              <label>
                {ui.linkedinLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={doc.data.contact.linkedin}
                  placeholder={ui.linkedinPlaceholder}
                  onChange={(e) => updateContact('linkedin', e.target.value)}
                />
              </label>
            </div>

            <div className="panel stack">
              <strong>{ui.summarySectionTitle}</strong>
              <label>
                {ui.summaryLabel}
                <textarea
                  rows={4}
                  value={doc.data.summary}
                  placeholder={ui.summaryPlaceholder}
                  onChange={(e) => updateData((prev) => ({ ...prev, summary: e.target.value }))}
                />
              </label>
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.experienceSectionTitle}</strong>
                <button
                  type="button"
                  className="btn"
                  disabled={doc.data.experience.length >= MAX_EXPERIENCE_ITEMS}
                  onClick={addExperience}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addExperienceButton}
                </button>
              </div>

              {doc.data.experience.map((exp) => (
                <div
                  key={exp.id}
                  className="stack"
                  style={{
                    borderTop: '1px solid var(--border, #e2e8f0)',
                    paddingTop: '0.85rem',
                  }}
                >
                  <div className="pair">
                    <label>
                      {ui.roleLabel}
                      <input
                        type="text"
                        value={exp.role}
                        placeholder={ui.rolePlaceholder}
                        onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.companyLabel}
                      <input
                        type="text"
                        value={exp.company}
                        placeholder={ui.companyPlaceholder}
                        onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      {ui.locationLabel}
                      <input
                        type="text"
                        value={exp.location}
                        placeholder={ui.locationPlaceholder}
                        onChange={(e) => updateExperience(exp.id, { location: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.dateRangeLabel}
                      <input
                        type="text"
                        value={exp.dateRange}
                        placeholder={ui.dateRangePlaceholder}
                        onChange={(e) => updateExperience(exp.id, { dateRange: e.target.value })}
                      />
                    </label>
                  </div>

                  <div className="stack" style={{ gap: '0.45rem' }}>
                    <span className="meta">{ui.bulletsLabel}</span>
                    {exp.bullets.map((bullet, bIdx) => (
                      <div key={bIdx} className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                        <input
                          type="text"
                          style={{ flex: 1, minWidth: 0 }}
                          value={bullet}
                          placeholder={ui.bulletPlaceholder}
                          onChange={(e) => updateExpBullet(exp.id, bIdx, e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.removeBulletAria, { index: bIdx + 1 })}
                          onClick={() => removeExpBullet(exp.id, bIdx)}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </div>
                    ))}
                    <div className="actions">
                      <button
                        type="button"
                        className="btn"
                        disabled={exp.bullets.length >= MAX_BULLETS_PER_ITEM}
                        onClick={() => addExpBullet(exp.id)}
                      >
                        <IconPlus size={15} aria-hidden />
                        {ui.addBulletButton}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => removeExperience(exp.id)}
                      >
                        <IconTrash size={15} aria-hidden />
                        {ui.removeItemButton}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.educationSectionTitle}</strong>
                <button
                  type="button"
                  className="btn"
                  disabled={doc.data.education.length >= MAX_EDUCATION_ITEMS}
                  onClick={addEducation}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addEducationButton}
                </button>
              </div>
              {doc.data.education.map((edu) => (
                <div
                  key={edu.id}
                  className="stack"
                  style={{
                    borderTop: '1px solid var(--border, #e2e8f0)',
                    paddingTop: '0.85rem',
                  }}
                >
                  <div className="pair">
                    <label>
                      {ui.degreeLabel}
                      <input
                        type="text"
                        value={edu.degree}
                        placeholder={ui.degreePlaceholder}
                        onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.schoolLabel}
                      <input
                        type="text"
                        value={edu.school}
                        placeholder={ui.schoolPlaceholder}
                        onChange={(e) => updateEducation(edu.id, { school: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      {ui.locationLabel}
                      <input
                        type="text"
                        value={edu.location}
                        placeholder={ui.locationPlaceholder}
                        onChange={(e) => updateEducation(edu.id, { location: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.dateRangeLabel}
                      <input
                        type="text"
                        value={edu.dateRange}
                        placeholder={ui.dateRangePlaceholder}
                        onChange={(e) => updateEducation(edu.id, { dateRange: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    {ui.detailsLabel}
                    <input
                      type="text"
                      value={edu.details}
                      placeholder={ui.detailsPlaceholder}
                      onChange={(e) => updateEducation(edu.id, { details: e.target.value })}
                    />
                  </label>
                  <div className="actions">
                    <button type="button" className="btn" onClick={() => removeEducation(edu.id)}>
                      <IconTrash size={15} aria-hidden />
                      {ui.removeItemButton}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.skillsSectionTitle}</strong>
                <button
                  type="button"
                  className="btn"
                  disabled={doc.data.skills.length >= MAX_SKILL_GROUPS}
                  onClick={addSkill}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addSkillGroupButton}
                </button>
              </div>
              {doc.data.skills.map((sk) => (
                <div key={sk.id} className="pair" style={{ alignItems: 'end' }}>
                  <label>
                    {ui.skillCategoryLabel}
                    <input
                      type="text"
                      value={sk.category}
                      placeholder={ui.skillCategoryPlaceholder}
                      onChange={(e) => updateSkill(sk.id, { category: e.target.value })}
                    />
                  </label>
                  <div className="row" style={{ gap: '0.45rem', alignItems: 'end' }}>
                    <label style={{ flex: 1, minWidth: 0 }}>
                      {ui.skillItemsLabel}
                      <input
                        type="text"
                        value={sk.items}
                        placeholder={ui.skillItemsPlaceholder}
                        onChange={(e) => updateSkill(sk.id, { items: e.target.value })}
                      />
                    </label>
                    <button type="button" className="btn" onClick={() => removeSkill(sk.id)}>
                      <IconTrash size={15} aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.projectsSectionTitle}</strong>
                <button
                  type="button"
                  className="btn"
                  disabled={doc.data.projects.length >= MAX_PROJECTS}
                  onClick={addProject}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addProjectButton}
                </button>
              </div>
              {doc.data.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="stack"
                  style={{
                    borderTop: '1px solid var(--border, #e2e8f0)',
                    paddingTop: '0.85rem',
                  }}
                >
                  <div className="pair">
                    <label>
                      {ui.projectNameLabel}
                      <input
                        type="text"
                        value={proj.name}
                        placeholder={ui.projectNamePlaceholder}
                        onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.projectLinkLabel}
                      <input
                        type="text"
                        dir="ltr"
                        value={proj.link}
                        placeholder={ui.projectLinkPlaceholder}
                        onChange={(e) => updateProject(proj.id, { link: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    {ui.dateRangeLabel}
                    <input
                      type="text"
                      value={proj.dateRange}
                      placeholder={ui.dateRangePlaceholder}
                      onChange={(e) => updateProject(proj.id, { dateRange: e.target.value })}
                    />
                  </label>
                  {proj.bullets.map((bullet, bIdx) => (
                    <div key={bIdx} className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        style={{ flex: 1, minWidth: 0 }}
                        value={bullet}
                        placeholder={ui.bulletPlaceholder}
                        onChange={(e) => updateProjBullet(proj.id, bIdx, e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn"
                        aria-label={formatTemplate(ui.removeBulletAria, { index: bIdx + 1 })}
                        onClick={() => removeProjBullet(proj.id, bIdx)}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </div>
                  ))}
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      disabled={proj.bullets.length >= MAX_BULLETS_PER_ITEM}
                      onClick={() => addProjBullet(proj.id)}
                    >
                      <IconPlus size={15} aria-hidden />
                      {ui.addBulletButton}
                    </button>
                    <button type="button" className="btn" onClick={() => removeProject(proj.id)}>
                      <IconTrash size={15} aria-hidden />
                      {ui.removeItemButton}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="stack">
        {!validation.ok && (
          <div className="panel" role="alert" style={{ color: '#b91c1c' }}>
            {mapResumeError(validation.error, ui)}
          </div>
        )}
        {actionError && (
          <div className="panel" role="alert" style={{ color: '#b91c1c' }}>
            {actionError}
          </div>
        )}
        {statusNotice && (
          <div className="panel" role="status" aria-live="polite" style={{ color: '#15803d' }}>
            {statusNotice}
          </div>
        )}

        <div className="pair">
          <div className="stat">
            <span>{ui.statWords}</span>
            <strong dir="ltr">{diagnostics.wordCount}</strong>
          </div>
          <div className="stat">
            <span>{ui.statExpBullets}</span>
            <strong dir="ltr">{diagnostics.experienceBulletCount}</strong>
          </div>
          <div className="stat">
            <span>{ui.statQuantified}</span>
            <strong dir="ltr">
              {diagnostics.quantifiedBulletCount} / {diagnostics.totalBulletCount}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statChecks}</span>
            <strong dir="ltr">
              {diagnostics.passedChecks} / {diagnostics.totalChecks}
            </strong>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.previewTitle}</strong>
            <span className="meta">
              {ui.outputFilenameLabel}: <code className="output" dir="ltr">{pdfFilename}</code>
            </span>
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!validation.ok || generating}
              onClick={handleDownloadPdf}
            >
              <IconDownload size={17} aria-hidden />
              {generating ? ui.generatingPdf : ui.downloadPdfButton}
            </button>
            <button type="button" className="btn" onClick={handleDownloadMarkdown}>
              <IconFileDownload size={17} aria-hidden />
              {ui.downloadMdButton}
            </button>
            <Copy text={plainText} common={common}>
              {ui.copyPlainTextButton}
            </Copy>
          </div>

          <p
            className="meta"
            style={{
              color: diagnostics.estimatedPages > 1 ? '#b45309' : undefined,
            }}
          >
            {diagnostics.estimatedPages === 1
              ? formatTemplate(ui.pageEstimateSingle, {
                  used: diagnostics.estimatedContentHeightPt,
                  max: diagnostics.printableHeightPt,
                })
              : formatTemplate(ui.pageEstimateMulti, {
                  pages: diagnostics.estimatedPages,
                  used: diagnostics.estimatedContentHeightPt,
                  max: diagnostics.printableHeightPt,
                })}
          </p>

          <p className="meta">{ui.privacyNote}</p>
        </div>

        <div className="panel stack">
          <strong>{ui.checksTitle}</strong>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem' }}>
            {diagnostics.checks.map((check) => {
              const Icon =
                check.status === 'pass'
                  ? IconCheck
                  : check.status === 'warn'
                    ? IconAlertTriangle
                    : IconX;
              const color = statusColor(check.status);
              return (
                <li
                  key={check.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem',
                    fontSize: '0.88rem',
                    lineHeight: 1.4,
                  }}
                >
                  <Icon
                    size={16}
                    aria-hidden
                    style={{ color, flexShrink: 0, marginTop: '0.15rem' }}
                  />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ color, marginInlineEnd: '0.35rem' }}>
                      {statusBadgeText(check.status, ui)}:
                    </strong>
                    {renderCheckDescription(check)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          className="panel"
          style={{
            backgroundColor: '#ffffff',
            color: '#111827',
            border: '1px solid #cbd5e1',
            boxShadow: '0 6px 24px rgba(15, 23, 42, 0.08)',
            padding: `${Math.max(18, Math.round(doc.style.marginIn * 38))}px`,
            fontFamily: previewFontCss,
            fontSize: `${Math.max(11, Math.round(doc.style.fontSizePt * 1.25))}px`,
            lineHeight: 1.38,
            overflowWrap: 'anywhere',
          }}
        >
          {!hasAnyContent ? (
            <p className="meta" style={{ color: '#475569' }}>
              {ui.emptyPreviewHint}
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <div
                style={{
                  borderBottom: `1.5px solid ${accentHex}`,
                  paddingBottom: '0.5rem',
                }}
              >
                <div
                  style={{
                    fontSize: '1.55em',
                    fontWeight: 700,
                    color: accentHex,
                    lineHeight: 1.15,
                  }}
                >
                  {doc.data.contact.fullName.trim() || ui.untitledName}
                </div>
                {doc.data.contact.headline.trim() && (
                  <div style={{ fontSize: '1.05em', marginTop: '0.18rem', color: '#111827' }}>
                    {doc.data.contact.headline.trim()}
                  </div>
                )}
                {contactParts.length > 0 && (
                  <div style={{ fontSize: '0.88em', color: '#475569', marginTop: '0.25rem' }}>
                    {contactParts.join('  |  ')}
                  </div>
                )}
              </div>

              {doc.data.summary.trim() && (
                <div>
                  <div
                    style={{
                      fontSize: '0.92em',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: accentHex,
                      borderBottom: `1px solid ${accentHex}55`,
                      paddingBottom: '0.15rem',
                      marginBottom: '0.35rem',
                    }}
                  >
                    {ui.sectionSummary}
                  </div>
                  <p style={{ margin: 0 }}>{doc.data.summary.trim()}</p>
                </div>
              )}

              {validExp.length > 0 && (
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  <div
                    style={{
                      fontSize: '0.92em',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: accentHex,
                      borderBottom: `1px solid ${accentHex}55`,
                      paddingBottom: '0.15rem',
                    }}
                  >
                    {ui.sectionExperience}
                  </div>
                  {validExp.map((exp) => (
                    <div key={exp.id}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.4rem',
                          fontWeight: 700,
                        }}
                      >
                        <span>{exp.role.trim()}</span>
                        <span style={{ fontWeight: 400, color: '#475569', fontSize: '0.92em' }}>
                          {exp.dateRange.trim()}
                        </span>
                      </div>
                      {(exp.company.trim() || exp.location.trim()) && (
                        <div style={{ fontStyle: 'italic', color: '#475569', fontSize: '0.94em' }}>
                          {[exp.company.trim(), exp.location.trim()]
                            .filter((s: string) => s.length > 0)
                            .join(', ')}
                        </div>
                      )}
                      {exp.bullets.some((b: string) => b.trim().length > 0) && (
                        <ul style={{ margin: '0.2rem 0 0', paddingInlineStart: '1.15rem' }}>
                          {exp.bullets
                            .filter((b: string) => b.trim().length > 0)
                            .map((b, i) => (
                              <li key={i} style={{ marginBottom: '0.12rem' }}>
                                {b.trim()}
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {validEdu.length > 0 && (
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  <div
                    style={{
                      fontSize: '0.92em',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: accentHex,
                      borderBottom: `1px solid ${accentHex}55`,
                      paddingBottom: '0.15rem',
                    }}
                  >
                    {ui.sectionEducation}
                  </div>
                  {validEdu.map((edu) => (
                    <div key={edu.id}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.4rem',
                          fontWeight: 700,
                        }}
                      >
                        <span>{edu.degree.trim()}</span>
                        <span style={{ fontWeight: 400, color: '#475569', fontSize: '0.92em' }}>
                          {edu.dateRange.trim()}
                        </span>
                      </div>
                      {(edu.school.trim() || edu.location.trim()) && (
                        <div style={{ fontStyle: 'italic', color: '#475569', fontSize: '0.94em' }}>
                          {[edu.school.trim(), edu.location.trim()]
                            .filter((s: string) => s.length > 0)
                            .join(', ')}
                        </div>
                      )}
                      {edu.details.trim() && <div>{edu.details.trim()}</div>}
                    </div>
                  ))}
                </div>
              )}

              {validSkills.length > 0 && (
                <div style={{ display: 'grid', gap: '0.2rem' }}>
                  <div
                    style={{
                      fontSize: '0.92em',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: accentHex,
                      borderBottom: `1px solid ${accentHex}55`,
                      paddingBottom: '0.15rem',
                      marginBottom: '0.15rem',
                    }}
                  >
                    {ui.sectionSkills}
                  </div>
                  {validSkills.map((sk) => (
                    <div key={sk.id}>
                      {sk.category.trim() ? (
                        <>
                          <strong>{sk.category.trim()}:</strong> {sk.items.trim()}
                        </>
                      ) : (
                        sk.items.trim()
                      )}
                    </div>
                  ))}
                </div>
              )}

              {validProjects.length > 0 && (
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  <div
                    style={{
                      fontSize: '0.92em',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: accentHex,
                      borderBottom: `1px solid ${accentHex}55`,
                      paddingBottom: '0.15rem',
                    }}
                  >
                    {ui.sectionProjects}
                  </div>
                  {validProjects.map((proj) => (
                    <div key={proj.id}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.4rem',
                          fontWeight: 700,
                        }}
                      >
                        <span>
                          {[proj.name.trim(), proj.link.trim()]
                            .filter((s: string) => s.length > 0)
                            .join('  |  ')}
                        </span>
                        <span style={{ fontWeight: 400, color: '#475569', fontSize: '0.92em' }}>
                          {proj.dateRange.trim()}
                        </span>
                      </div>
                      {proj.bullets.some((b: string) => b.trim().length > 0) && (
                        <ul style={{ margin: '0.2rem 0 0', paddingInlineStart: '1.15rem' }}>
                          {proj.bullets
                            .filter((b: string) => b.trim().length > 0)
                            .map((b, i) => (
                              <li key={i} style={{ marginBottom: '0.12rem' }}>
                                {b.trim()}
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
