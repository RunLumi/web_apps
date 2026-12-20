import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconChevronDown,
  IconChevronUp,
  IconCircleCheck,
  IconClock,
  IconCode,
  IconMapPin,
  IconPhone,
  IconPlus,
  IconRestore,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ARTICLE_SUBTYPES,
  AVAILABILITY_OPTIONS,
  BUSINESS_SUBTYPES,
  CONDITION_OPTIONS,
  DAYS_OF_WEEK,
  MAX_LIST_ITEMS,
  buildJsonLdObject,
  createDefaultState,
  createPresetBreadcrumbs,
  parseJsonLdImport,
  serializeJsonLd,
  validateSchema,
  wrapScriptTag,
  type ArticleFormData,
  type ArticleSubtype,
  type AuthorType,
  type AvailabilityType,
  type BreadcrumbEntry,
  type BusinessSubtype,
  type ConditionType,
  type DayOfWeek,
  type FaqEntry,
  type ImportErrorCode,
  type LocalBusinessFormData,
  type OpeningHoursEntry,
  type ProductFormData,
  type SchemaFormState,
  type SchemaType,
  type ValidationCode,
} from './schema';

type EditorTab = SchemaType | 'import';
type OutputTab = 'script' | 'raw';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function getDayLabel(day: DayOfWeek, ui: Record<string, string>): string {
  switch (day) {
    case 'Monday':
      return ui.dayMonday;
    case 'Tuesday':
      return ui.dayTuesday;
    case 'Wednesday':
      return ui.dayWednesday;
    case 'Thursday':
      return ui.dayThursday;
    case 'Friday':
      return ui.dayFriday;
    case 'Saturday':
      return ui.daySaturday;
    case 'Sunday':
      return ui.daySunday;
  }
}

function getAvailabilityLabel(val: AvailabilityType, ui: Record<string, string>): string {
  switch (val) {
    case 'InStock':
      return ui.availInStock;
    case 'OutOfStock':
      return ui.availOutOfStock;
    case 'PreOrder':
      return ui.availPreOrder;
    case 'BackOrder':
      return ui.availBackOrder;
    case 'LimitedAvailability':
      return ui.availLimitedAvailability;
  }
}

function getConditionLabel(val: ConditionType, ui: Record<string, string>): string {
  switch (val) {
    case 'NewCondition':
      return ui.condNew;
    case 'UsedCondition':
      return ui.condUsed;
    case 'RefurbishedCondition':
      return ui.condRefurbished;
    case 'DamagedCondition':
      return ui.condDamaged;
  }
}

function getArticleSubtypeLabel(val: ArticleSubtype, ui: Record<string, string>): string {
  switch (val) {
    case 'Article':
      return ui.articleSubtypeArticle;
    case 'NewsArticle':
      return ui.articleSubtypeNews;
    case 'BlogPosting':
      return ui.articleSubtypeBlog;
  }
}

function getBusinessSubtypeLabel(val: BusinessSubtype, ui: Record<string, string>): string {
  switch (val) {
    case 'LocalBusiness':
      return ui.businessSubtypeLocal;
    case 'Restaurant':
      return ui.businessSubtypeRestaurant;
    case 'Store':
      return ui.businessSubtypeStore;
    case 'CafeOrCoffeeShop':
      return ui.businessSubtypeCafe;
    case 'MedicalBusiness':
      return ui.businessSubtypeMedical;
    case 'ProfessionalService':
      return ui.businessSubtypeService;
  }
}

function getImportErrorMessage(code: ImportErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.importErrorEmpty;
    case 'too_large':
      return ui.importErrorTooLarge;
    case 'invalid_json':
      return ui.importErrorInvalidJson;
    case 'not_object':
      return ui.importErrorNotObject;
    case 'missing_type':
      return ui.importErrorMissingType;
    case 'unsupported_type':
      return ui.importErrorUnsupportedType;
  }
}

function getValidationMessage(code: ValidationCode, ui: Record<string, string>): string {
  const key = `val_${code}`;
  return ui[key] ?? code;
}

function RatingStars({ value, best = 5 }: { value: string; best?: number }) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  const maxStars = 5;
  const normalized = Math.max(0, Math.min(maxStars, (num / (best > 0 ? best : 5)) * maxStars));
  const fullCount = Math.round(normalized);
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.1rem',
        color: '#d97706',
        verticalAlign: 'middle',
      }}
    >
      {Array.from({ length: maxStars }, (_, i) =>
        i < fullCount ? <IconStarFilled key={i} size={14} /> : <IconStar key={i} size={14} />,
      )}
    </span>
  );
}

function emptyStateForType(type: SchemaType): SchemaFormState {
  const base = createDefaultState(type);
  return {
    ...base,
    includeBreadcrumb: false,
    faq: { faqs: [{ question: '', answer: '' }] },
    article: {
      subtype: 'Article',
      headline: '',
      description: '',
      url: '',
      imageUrl: '',
      authorType: 'Person',
      authorName: '',
      authorUrl: '',
      publisherName: '',
      publisherLogoUrl: '',
      datePublished: '',
      dateModified: '',
    },
    product: {
      name: '',
      description: '',
      url: '',
      imageUrl: '',
      brand: '',
      sku: '',
      mpn: '',
      price: '',
      priceCurrency: 'USD',
      availability: 'InStock',
      condition: 'NewCondition',
      offerUrl: '',
      priceValidUntil: '',
      ratingValue: '',
      reviewCount: '',
      bestRating: '5',
      worstRating: '1',
    },
    localBusiness: {
      subtype: 'LocalBusiness',
      name: '',
      description: '',
      url: '',
      imageUrl: '',
      telephone: '',
      priceRange: '',
      streetAddress: '',
      addressLocality: '',
      addressRegion: '',
      postalCode: '',
      addressCountry: '',
      latitude: '',
      longitude: '',
      openingHours: [],
      ratingValue: '',
      reviewCount: '',
    },
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [state, setState] = useState<SchemaFormState>(() => createDefaultState('FAQPage'));
  const [activeTab, setActiveTab] = useState<EditorTab>('FAQPage');
  const [outputTab, setOutputTab] = useState<OutputTab>('script');
  const [prettyPrint, setPrettyPrint] = useState(true);
  const [openFaqPreviewIndex, setOpenFaqPreviewIndex] = useState<number | null>(0);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<ImportErrorCode | null>(null);
  const [importNotice, setImportNotice] = useState('');

  const jsonLdObject = useMemo(() => buildJsonLdObject(state), [state]);
  const rawJsonLd = useMemo(
    () => serializeJsonLd(jsonLdObject, prettyPrint),
    [jsonLdObject, prettyPrint],
  );
  const scriptOutput = useMemo(() => wrapScriptTag(rawJsonLd), [rawJsonLd]);
  const validation = useMemo(() => validateSchema(state), [state]);

  const activeOutputText = outputTab === 'script' ? scriptOutput : rawJsonLd;
  const downloadSlug = state.type.toLowerCase();

  const selectSchemaTab = (next: SchemaType) => {
    setActiveTab(next);
    setImportError(null);
    setImportNotice('');
    setState((prev) => ({ ...prev, type: next }));
  };

  const updateArticle = (patch: Partial<ArticleFormData>) => {
    setState((prev) => ({ ...prev, article: { ...prev.article, ...patch } }));
  };

  const updateProduct = (patch: Partial<ProductFormData>) => {
    setState((prev) => ({ ...prev, product: { ...prev.product, ...patch } }));
  };

  const updateBusiness = (patch: Partial<LocalBusinessFormData>) => {
    setState((prev) => ({ ...prev, localBusiness: { ...prev.localBusiness, ...patch } }));
  };

  const updateFaq = (index: number, patch: Partial<FaqEntry>) => {
    setState((prev) => {
      const nextFaqs = prev.faq.faqs.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      );
      return { ...prev, faq: { faqs: nextFaqs } };
    });
  };

  const moveFaq = (index: number, dir: -1 | 1) => {
    setState((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.faq.faqs.length) return prev;
      const nextFaqs = prev.faq.faqs.slice();
      const currentItem = nextFaqs[index];
      const swapItem = nextFaqs[target];
      if (!currentItem || !swapItem) return prev;
      nextFaqs[index] = swapItem;
      nextFaqs[target] = currentItem;
      return { ...prev, faq: { faqs: nextFaqs } };
    });
  };

  const removeFaq = (index: number) => {
    setState((prev) => ({
      ...prev,
      faq: { faqs: prev.faq.faqs.filter((_, i) => i !== index) },
    }));
  };

  const addFaq = () => {
    setState((prev) => {
      if (prev.faq.faqs.length >= MAX_LIST_ITEMS) return prev;
      return { ...prev, faq: { faqs: [...prev.faq.faqs, { question: '', answer: '' }] } };
    });
  };

  const addHours = () => {
    setState((prev) => {
      if (prev.localBusiness.openingHours.length >= MAX_LIST_ITEMS) return prev;
      const entry: OpeningHoursEntry = {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '09:00',
        closes: '17:00',
      };
      return {
        ...prev,
        localBusiness: {
          ...prev.localBusiness,
          openingHours: [...prev.localBusiness.openingHours, entry],
        },
      };
    });
  };

  const updateHours = (index: number, patch: Partial<OpeningHoursEntry>) => {
    setState((prev) => ({
      ...prev,
      localBusiness: {
        ...prev.localBusiness,
        openingHours: prev.localBusiness.openingHours.map((entry, i) =>
          i === index ? { ...entry, ...patch } : entry,
        ),
      },
    }));
  };

  const toggleHourDay = (index: number, day: DayOfWeek) => {
    setState((prev) => ({
      ...prev,
      localBusiness: {
        ...prev.localBusiness,
        openingHours: prev.localBusiness.openingHours.map((entry, i) => {
          if (i !== index) return entry;
          const exists = entry.days.includes(day);
          const nextDays = exists
            ? entry.days.filter((d) => d !== day)
            : DAYS_OF_WEEK.filter((d) => d === day || entry.days.includes(d));
          return { ...entry, days: nextDays };
        }),
      },
    }));
  };

  const removeHours = (index: number) => {
    setState((prev) => ({
      ...prev,
      localBusiness: {
        ...prev.localBusiness,
        openingHours: prev.localBusiness.openingHours.filter((_, i) => i !== index),
      },
    }));
  };

  const updateBreadcrumb = (index: number, patch: Partial<BreadcrumbEntry>) => {
    setState((prev) => ({
      ...prev,
      breadcrumbs: prev.breadcrumbs.map((entry, i) =>
        i === index ? { ...entry, ...patch } : entry,
      ),
    }));
  };

  const addBreadcrumb = () => {
    setState((prev) => {
      if (prev.breadcrumbs.length >= MAX_LIST_ITEMS) return prev;
      return { ...prev, breadcrumbs: [...prev.breadcrumbs, { name: '', item: '' }] };
    });
  };

  const removeBreadcrumb = (index: number) => {
    setState((prev) => ({
      ...prev,
      breadcrumbs: prev.breadcrumbs.filter((_, i) => i !== index),
    }));
  };

  const handleLoadPreset = () => {
    const targetType = activeTab === 'import' ? state.type : activeTab;
    const preset = createDefaultState(targetType);
    setState((prev) => ({
      ...preset,
      includeBreadcrumb: prev.includeBreadcrumb,
      breadcrumbs: prev.includeBreadcrumb ? createPresetBreadcrumbs() : prev.breadcrumbs,
    }));
    setImportError(null);
    setImportNotice('');
  };

  const handleClearFields = () => {
    const targetType = activeTab === 'import' ? state.type : activeTab;
    setState(emptyStateForType(targetType));
    setImportError(null);
    setImportNotice('');
  };

  const handleImport = () => {
    const res = parseJsonLdImport(importText);
    if (!res.ok) {
      setImportError(res.error);
      setImportNotice('');
      return;
    }
    setImportError(null);
    setState(res.state);
    setActiveTab(res.importedType);
    setImportNotice(
      formatTemplate(
        res.importedBreadcrumb ? ui.importSuccessWithCrumb : ui.importSuccess,
        { type: res.importedType },
      ),
    );
  };

  const allIssues = useMemo(
    () => [...validation.errors, ...validation.warnings],
    [validation],
  );

  const previewUrl = useMemo(() => {
    if (state.type === 'Article' && state.article.url.trim()) return state.article.url.trim();
    if (state.type === 'Product' && state.product.url.trim()) return state.product.url.trim();
    if (state.type === 'LocalBusiness' && state.localBusiness.url.trim()) {
      return state.localBusiness.url.trim();
    }
    return ui.previewUrlFallback;
  }, [state, ui.previewUrlFallback]);

  const previewScoreColor =
    validation.score >= 85 ? '#15803d' : validation.score >= 60 ? '#b45309' : '#b91c1c';

  const cardStyle = {
    border: '1px solid var(--line)',
    borderRadius: 'var(--radius)',
    padding: '0.85rem',
    background: 'var(--bg)',
  } as const;

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.schemaTabsLabel}>
          <button
            type="button"
            role="tab"
            className={activeTab === 'FAQPage' ? 'btn primary' : 'btn'}
            aria-selected={activeTab === 'FAQPage'}
            onClick={() => selectSchemaTab('FAQPage')}
          >
            {ui.tabFaq}
          </button>
          <button
            type="button"
            role="tab"
            className={activeTab === 'Article' ? 'btn primary' : 'btn'}
            aria-selected={activeTab === 'Article'}
            onClick={() => selectSchemaTab('Article')}
          >
            {ui.tabArticle}
          </button>
          <button
            type="button"
            role="tab"
            className={activeTab === 'Product' ? 'btn primary' : 'btn'}
            aria-selected={activeTab === 'Product'}
            onClick={() => selectSchemaTab('Product')}
          >
            {ui.tabProduct}
          </button>
          <button
            type="button"
            role="tab"
            className={activeTab === 'LocalBusiness' ? 'btn primary' : 'btn'}
            aria-selected={activeTab === 'LocalBusiness'}
            onClick={() => selectSchemaTab('LocalBusiness')}
          >
            {ui.tabLocalBusiness}
          </button>
          <button
            type="button"
            role="tab"
            className={activeTab === 'import' ? 'btn primary' : 'btn'}
            aria-selected={activeTab === 'import'}
            onClick={() => {
              setActiveTab('import');
              setImportError(null);
            }}
          >
            <IconUpload size={16} aria-hidden />
            {ui.tabImport}
          </button>
        </div>

        {activeTab !== 'import' && (
          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadPreset}>
              <IconRestore size={16} aria-hidden />
              {ui.loadPreset}
            </button>
            <button type="button" className="btn" onClick={handleClearFields}>
              {ui.clearForm}
            </button>
          </div>
        )}

        {importNotice && (
          <p className="meta" role="status" style={{ color: '#15803d', fontWeight: 600 }}>
            {importNotice}
          </p>
        )}

        {activeTab === 'import' && (
          <div className="panel stack">
            <h2>{ui.importHeading}</h2>
            <p className="meta">{ui.importHelp}</p>
            <textarea
              dir="ltr"
              rows={10}
              spellCheck={false}
              placeholder={ui.importPlaceholder}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importError) setImportError(null);
              }}
            />
            {importError && <p role="alert">{getImportErrorMessage(importError, ui)}</p>}
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleImport}>
                <IconCode size={16} aria-hidden />
                {ui.importButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setImportText(scriptOutput);
                  setImportError(null);
                }}
              >
                {ui.importLoadSample}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'FAQPage' && (
          <div className="stack">
            {state.faq.faqs.length === 0 && <p className="meta">{ui.faqEmptyHint}</p>}
            {state.faq.faqs.map((item, idx) => (
              <div key={idx} className="stack" style={cardStyle}>
                <div className="row">
                  <strong>
                    {formatTemplate(ui.faqItemHeading, { index: idx + 1 })}
                  </strong>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveUp}
                      disabled={idx === 0}
                      onClick={() => moveFaq(idx, -1)}
                    >
                      <IconArrowUp size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveDown}
                      disabled={idx === state.faq.faqs.length - 1}
                      onClick={() => moveFaq(idx, 1)}
                    >
                      <IconArrowDown size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeItem}
                      onClick={() => removeFaq(idx)}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </div>
                </div>
                <label>
                  {ui.faqQuestionLabel}
                  <input
                    type="text"
                    placeholder={ui.faqQuestionPlaceholder}
                    value={item.question}
                    onChange={(e) => updateFaq(idx, { question: e.target.value })}
                  />
                </label>
                <label>
                  {ui.faqAnswerLabel}
                  <textarea
                    rows={3}
                    placeholder={ui.faqAnswerPlaceholder}
                    value={item.answer}
                    onChange={(e) => updateFaq(idx, { answer: e.target.value })}
                  />
                </label>
              </div>
            ))}
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={state.faq.faqs.length >= MAX_LIST_ITEMS}
                onClick={addFaq}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addFaq}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'Article' && (
          <div className="stack">
            <div className="pair">
              <label>
                {ui.articleSubtypeLabel}
                <select
                  value={state.article.subtype}
                  onChange={(e) => updateArticle({ subtype: e.target.value as ArticleSubtype })}
                >
                  {ARTICLE_SUBTYPES.map((st) => (
                    <option key={st} value={st}>
                      {getArticleSubtypeLabel(st, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.authorTypeLabel}
                <select
                  value={state.article.authorType}
                  onChange={(e) => updateArticle({ authorType: e.target.value as AuthorType })}
                >
                  <option value="Person">{ui.authorPerson}</option>
                  <option value="Organization">{ui.authorOrganization}</option>
                </select>
              </label>
            </div>

            <label>
              {ui.headlineLabel}
              <input
                type="text"
                placeholder={ui.headlinePlaceholder}
                value={state.article.headline}
                onChange={(e) => updateArticle({ headline: e.target.value })}
              />
            </label>

            <label>
              {ui.descriptionLabel}
              <textarea
                rows={2}
                placeholder={ui.descriptionPlaceholder}
                value={state.article.description}
                onChange={(e) => updateArticle({ description: e.target.value })}
              />
            </label>

            <div className="pair">
              <label>
                {ui.urlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.urlPlaceholder}
                  value={state.article.url}
                  onChange={(e) => updateArticle({ url: e.target.value })}
                />
              </label>
              <label>
                {ui.imageUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.imageUrlPlaceholder}
                  value={state.article.imageUrl}
                  onChange={(e) => updateArticle({ imageUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.authorNameLabel}
                <input
                  type="text"
                  placeholder={ui.authorNamePlaceholder}
                  value={state.article.authorName}
                  onChange={(e) => updateArticle({ authorName: e.target.value })}
                />
              </label>
              <label>
                {ui.authorUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.urlPlaceholder}
                  value={state.article.authorUrl}
                  onChange={(e) => updateArticle({ authorUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.publisherNameLabel}
                <input
                  type="text"
                  value={state.article.publisherName}
                  onChange={(e) => updateArticle({ publisherName: e.target.value })}
                />
              </label>
              <label>
                {ui.publisherLogoUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.imageUrlPlaceholder}
                  value={state.article.publisherLogoUrl}
                  onChange={(e) => updateArticle({ publisherLogoUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.datePublishedLabel}
                <input
                  dir="ltr"
                  type="text"
                  placeholder="2026-04-10"
                  value={state.article.datePublished}
                  onChange={(e) => updateArticle({ datePublished: e.target.value })}
                />
              </label>
              <label>
                {ui.dateModifiedLabel}
                <input
                  dir="ltr"
                  type="text"
                  placeholder="2026-04-18"
                  value={state.article.dateModified}
                  onChange={(e) => updateArticle({ dateModified: e.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'Product' && (
          <div className="stack">
            <label>
              {ui.productNameLabel}
              <input
                type="text"
                value={state.product.name}
                onChange={(e) => updateProduct({ name: e.target.value })}
              />
            </label>

            <label>
              {ui.descriptionLabel}
              <textarea
                rows={2}
                placeholder={ui.descriptionPlaceholder}
                value={state.product.description}
                onChange={(e) => updateProduct({ description: e.target.value })}
              />
            </label>

            <div className="pair">
              <label>
                {ui.urlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.urlPlaceholder}
                  value={state.product.url}
                  onChange={(e) => updateProduct({ url: e.target.value })}
                />
              </label>
              <label>
                {ui.imageUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.imageUrlPlaceholder}
                  value={state.product.imageUrl}
                  onChange={(e) => updateProduct({ imageUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.brandLabel}
                <input
                  type="text"
                  value={state.product.brand}
                  onChange={(e) => updateProduct({ brand: e.target.value })}
                />
              </label>
              <label>
                {ui.skuLabel}
                <input
                  dir="ltr"
                  type="text"
                  value={state.product.sku}
                  onChange={(e) => updateProduct({ sku: e.target.value })}
                />
              </label>
              <label>
                {ui.mpnLabel}
                <input
                  dir="ltr"
                  type="text"
                  value={state.product.mpn}
                  onChange={(e) => updateProduct({ mpn: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.priceLabel}
                <input
                  dir="ltr"
                  type="text"
                  inputMode="decimal"
                  value={state.product.price}
                  onChange={(e) => updateProduct({ price: e.target.value })}
                />
              </label>
              <label>
                {ui.priceCurrencyLabel}
                <input
                  dir="ltr"
                  type="text"
                  maxLength={3}
                  value={state.product.priceCurrency}
                  onChange={(e) => updateProduct({ priceCurrency: e.target.value.toUpperCase() })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.availabilityLabel}
                <select
                  value={state.product.availability}
                  onChange={(e) =>
                    updateProduct({ availability: e.target.value as AvailabilityType })
                  }
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {getAvailabilityLabel(opt, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.conditionLabel}
                <select
                  value={state.product.condition}
                  onChange={(e) => updateProduct({ condition: e.target.value as ConditionType })}
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {getConditionLabel(opt, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.offerUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.urlPlaceholder}
                  value={state.product.offerUrl}
                  onChange={(e) => updateProduct({ offerUrl: e.target.value })}
                />
              </label>
              <label>
                {ui.priceValidUntilLabel}
                <input
                  dir="ltr"
                  type="text"
                  placeholder="2027-12-31"
                  value={state.product.priceValidUntil}
                  onChange={(e) => updateProduct({ priceValidUntil: e.target.value })}
                />
              </label>
            </div>

            <div className="stack" style={cardStyle}>
              <strong>{ui.ratingSectionHeading}</strong>
              <div className="pair">
                <label>
                  {ui.ratingValueLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="decimal"
                    value={state.product.ratingValue}
                    onChange={(e) => updateProduct({ ratingValue: e.target.value })}
                  />
                </label>
                <label>
                  {ui.reviewCountLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="numeric"
                    value={state.product.reviewCount}
                    onChange={(e) => updateProduct({ reviewCount: e.target.value })}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.bestRatingLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="decimal"
                    value={state.product.bestRating}
                    onChange={(e) => updateProduct({ bestRating: e.target.value })}
                  />
                </label>
                <label>
                  {ui.worstRatingLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="decimal"
                    value={state.product.worstRating}
                    onChange={(e) => updateProduct({ worstRating: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'LocalBusiness' && (
          <div className="stack">
            <div className="pair">
              <label>
                {ui.businessSubtypeLabel}
                <select
                  value={state.localBusiness.subtype}
                  onChange={(e) =>
                    updateBusiness({ subtype: e.target.value as BusinessSubtype })
                  }
                >
                  {BUSINESS_SUBTYPES.map((st) => (
                    <option key={st} value={st}>
                      {getBusinessSubtypeLabel(st, ui)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.priceRangeLabel}
                <input
                  dir="ltr"
                  type="text"
                  value={state.localBusiness.priceRange}
                  onChange={(e) => updateBusiness({ priceRange: e.target.value })}
                />
              </label>
            </div>

            <label>
              {ui.businessNameLabel}
              <input
                type="text"
                value={state.localBusiness.name}
                onChange={(e) => updateBusiness({ name: e.target.value })}
              />
            </label>

            <label>
              {ui.descriptionLabel}
              <textarea
                rows={2}
                placeholder={ui.descriptionPlaceholder}
                value={state.localBusiness.description}
                onChange={(e) => updateBusiness({ description: e.target.value })}
              />
            </label>

            <div className="pair">
              <label>
                {ui.urlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.urlPlaceholder}
                  value={state.localBusiness.url}
                  onChange={(e) => updateBusiness({ url: e.target.value })}
                />
              </label>
              <label>
                {ui.imageUrlLabel}
                <input
                  dir="ltr"
                  type="url"
                  placeholder={ui.imageUrlPlaceholder}
                  value={state.localBusiness.imageUrl}
                  onChange={(e) => updateBusiness({ imageUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.telephoneLabel}
                <input
                  dir="ltr"
                  type="tel"
                  value={state.localBusiness.telephone}
                  onChange={(e) => updateBusiness({ telephone: e.target.value })}
                />
              </label>
              <label>
                {ui.ratingValueLabel}
                <input
                  dir="ltr"
                  type="text"
                  inputMode="decimal"
                  value={state.localBusiness.ratingValue}
                  onChange={(e) => updateBusiness({ ratingValue: e.target.value })}
                />
              </label>
              <label>
                {ui.reviewCountLabel}
                <input
                  dir="ltr"
                  type="text"
                  inputMode="numeric"
                  value={state.localBusiness.reviewCount}
                  onChange={(e) => updateBusiness({ reviewCount: e.target.value })}
                />
              </label>
            </div>

            <div className="stack" style={cardStyle}>
              <strong>{ui.addressSectionHeading}</strong>
              <label>
                {ui.streetAddressLabel}
                <input
                  type="text"
                  value={state.localBusiness.streetAddress}
                  onChange={(e) => updateBusiness({ streetAddress: e.target.value })}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.addressLocalityLabel}
                  <input
                    type="text"
                    value={state.localBusiness.addressLocality}
                    onChange={(e) => updateBusiness({ addressLocality: e.target.value })}
                  />
                </label>
                <label>
                  {ui.addressRegionLabel}
                  <input
                    type="text"
                    value={state.localBusiness.addressRegion}
                    onChange={(e) => updateBusiness({ addressRegion: e.target.value })}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {ui.postalCodeLabel}
                  <input
                    dir="ltr"
                    type="text"
                    value={state.localBusiness.postalCode}
                    onChange={(e) => updateBusiness({ postalCode: e.target.value })}
                  />
                </label>
                <label>
                  {ui.addressCountryLabel}
                  <input
                    dir="ltr"
                    type="text"
                    maxLength={2}
                    value={state.localBusiness.addressCountry}
                    onChange={(e) =>
                      updateBusiness({ addressCountry: e.target.value.toUpperCase() })
                    }
                  />
                </label>
              </div>
            </div>

            <div className="stack" style={cardStyle}>
              <strong>{ui.geoSectionHeading}</strong>
              <div className="pair">
                <label>
                  {ui.latitudeLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="decimal"
                    value={state.localBusiness.latitude}
                    onChange={(e) => updateBusiness({ latitude: e.target.value })}
                  />
                </label>
                <label>
                  {ui.longitudeLabel}
                  <input
                    dir="ltr"
                    type="text"
                    inputMode="decimal"
                    value={state.localBusiness.longitude}
                    onChange={(e) => updateBusiness({ longitude: e.target.value })}
                  />
                </label>
              </div>
            </div>

            <div className="stack" style={cardStyle}>
              <div className="row">
                <strong>{ui.hoursSectionHeading}</strong>
                <button
                  type="button"
                  className="btn"
                  disabled={state.localBusiness.openingHours.length >= MAX_LIST_ITEMS}
                  onClick={addHours}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addHours}
                </button>
              </div>
              {state.localBusiness.openingHours.map((entry, idx) => (
                <div
                  key={idx}
                  className="stack"
                  style={{
                    borderTop: '1px solid var(--line)',
                    paddingTop: '0.65rem',
                  }}
                >
                  <div className="row">
                    <span>{formatTemplate(ui.hoursItemHeading, { index: idx + 1 })}</span>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeItem}
                      onClick={() => removeHours(idx)}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </div>
                  <div className="stack">
                    <span className="meta">{ui.hoursDaysLabel}</span>
                    <div className="actions">
                      {DAYS_OF_WEEK.map((day) => {
                        const selected = entry.days.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            className={selected ? 'btn primary' : 'btn'}
                            aria-pressed={selected}
                            onClick={() => toggleHourDay(idx, day)}
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                          >
                            {getDayLabel(day, ui)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="pair">
                    <label>
                      {ui.hoursOpensLabel}
                      <input
                        dir="ltr"
                        type="text"
                        placeholder="09:00"
                        value={entry.opens}
                        onChange={(e) => updateHours(idx, { opens: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.hoursClosesLabel}
                      <input
                        dir="ltr"
                        type="text"
                        placeholder="17:00"
                        value={entry.closes}
                        onChange={(e) => updateHours(idx, { closes: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab !== 'import' && (
          <div className="stack" style={cardStyle}>
            <label className="check">
              <input
                type="checkbox"
                checked={state.includeBreadcrumb}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    includeBreadcrumb: e.target.checked,
                    breadcrumbs:
                      e.target.checked && prev.breadcrumbs.length === 0
                        ? createPresetBreadcrumbs()
                        : prev.breadcrumbs,
                  }))
                }
              />
              {ui.breadcrumbToggleLabel}
            </label>
            {state.includeBreadcrumb && (
              <div className="stack">
                <div className="row">
                  <strong>{ui.breadcrumbHeading}</strong>
                  <button
                    type="button"
                    className="btn"
                    disabled={state.breadcrumbs.length >= MAX_LIST_ITEMS}
                    onClick={addBreadcrumb}
                  >
                    <IconPlus size={16} aria-hidden />
                    {ui.addBreadcrumb}
                  </button>
                </div>
                {state.breadcrumbs.map((crumb, idx) => (
                  <div key={idx} className="pair" style={{ alignItems: 'end' }}>
                    <label>
                      {ui.breadcrumbNameLabel}
                      <input
                        type="text"
                        value={crumb.name}
                        onChange={(e) => updateBreadcrumb(idx, { name: e.target.value })}
                      />
                    </label>
                    <label>
                      {ui.breadcrumbUrlLabel}
                      <input
                        dir="ltr"
                        type="url"
                        value={crumb.item}
                        onChange={(e) => updateBreadcrumb(idx, { item: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeItem}
                      onClick={() => removeBreadcrumb(idx)}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="pair">
          <div className="stat">
            <span>{ui.statScore}</span>
            <strong dir="ltr" style={{ color: previewScoreColor }}>
              {formatNumber(lang, validation.score)}/100
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statErrors}</span>
            <strong dir="ltr">{formatNumber(lang, validation.errors.length)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statWarnings}</span>
            <strong dir="ltr">{formatNumber(lang, validation.warnings.length)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statType}</span>
            <strong dir="ltr">{state.type}</strong>
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <h2>{ui.previewHeading}</h2>
            <span className="meta">{ui.previewBadgeRich}</span>
          </div>

          <div
            className="stack"
            style={{
              ...cardStyle,
              gap: '0.45rem',
            }}
          >
            <div className="meta" dir="ltr" style={{ wordBreak: 'break-all' }}>
              {state.includeBreadcrumb && state.breadcrumbs.some((b) => b.name.trim())
                ? state.breadcrumbs
                    .filter((b) => b.name.trim())
                    .map((b) => b.name.trim())
                    .join(' › ')
                : previewUrl}
            </div>

            {state.type === 'FAQPage' && (
              <>
                <strong style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>
                  {state.faq.faqs[0]?.question.trim() || ui.previewUntitled}
                </strong>
                {state.faq.faqs.filter((f) => f.question.trim() || f.answer.trim()).length === 0 ? (
                  <p className="meta">{ui.previewNoFaq}</p>
                ) : (
                  <div className="stack" style={{ gap: '0.35rem', marginTop: '0.25rem' }}>
                    {state.faq.faqs
                      .filter((f) => f.question.trim() || f.answer.trim())
                      .map((item, idx) => {
                        const isOpen = openFaqPreviewIndex === idx;
                        return (
                          <div
                            key={idx}
                            style={{
                              borderTop: '1px solid var(--line)',
                              paddingTop: '0.4rem',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenFaqPreviewIndex(isOpen ? null : idx)}
                              aria-expanded={isOpen}
                              style={{
                                width: '100%',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '0.5rem',
                                background: 'transparent',
                                border: 'none',
                                padding: '0.15rem 0',
                                textAlign: 'start',
                                color: 'inherit',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <span>{item.question || ui.previewUntitled}</span>
                              {isOpen ? (
                                <IconChevronUp size={16} aria-hidden />
                              ) : (
                                <IconChevronDown size={16} aria-hidden />
                              )}
                            </button>
                            {isOpen && item.answer && (
                              <p className="meta" style={{ marginTop: '0.25rem' }}>
                                {item.answer}
                              </p>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </>
            )}

            {state.type === 'Article' && (
              <>
                <strong style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>
                  {state.article.headline.trim() || ui.previewUntitled}
                </strong>
                <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {state.article.authorName.trim() && (
                    <span>
                      {ui.previewBylineBy} {state.article.authorName.trim()}
                    </span>
                  )}
                  {state.article.publisherName.trim() && (
                    <span>· {state.article.publisherName.trim()}</span>
                  )}
                  {state.article.datePublished.trim() && (
                    <span dir="ltr">· {state.article.datePublished.trim()}</span>
                  )}
                </div>
                {state.article.description.trim() && (
                  <p className="meta">{state.article.description.trim()}</p>
                )}
              </>
            )}

            {state.type === 'Product' && (
              <>
                <strong style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>
                  {state.product.name.trim() || ui.previewUntitled}
                </strong>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.6rem',
                  }}
                >
                  {state.product.ratingValue.trim() && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <RatingStars
                        value={state.product.ratingValue}
                        best={Number(state.product.bestRating) || 5}
                      />
                      <span className="meta" dir="ltr">
                        {formatTemplate(ui.previewRatingOutOf, {
                          rating: state.product.ratingValue.trim(),
                          best: state.product.bestRating.trim() || '5',
                        })}
                      </span>
                      {state.product.reviewCount.trim() && (
                        <span className="meta">
                          ({formatTemplate(ui.previewReviews, {
                            count: state.product.reviewCount.trim(),
                          })})
                        </span>
                      )}
                    </span>
                  )}
                  {state.product.price.trim() && (
                    <strong dir="ltr">
                      {state.product.priceCurrency.trim().toUpperCase()} {state.product.price.trim()}
                    </strong>
                  )}
                  <span className="meta">
                    {getAvailabilityLabel(state.product.availability, ui)}
                  </span>
                </div>
                {state.product.description.trim() && (
                  <p className="meta">{state.product.description.trim()}</p>
                )}
                {(state.product.brand.trim() || state.product.sku.trim()) && (
                  <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {state.product.brand.trim() && <span>{state.product.brand.trim()}</span>}
                    {state.product.sku.trim() && <span dir="ltr">SKU: {state.product.sku.trim()}</span>}
                  </div>
                )}
              </>
            )}

            {state.type === 'LocalBusiness' && (
              <>
                <strong style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>
                  {state.localBusiness.name.trim() || ui.previewUntitled}
                </strong>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.55rem',
                  }}
                >
                  {state.localBusiness.ratingValue.trim() && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <RatingStars value={state.localBusiness.ratingValue} best={5} />
                      <span className="meta" dir="ltr">
                        {state.localBusiness.ratingValue.trim()}
                      </span>
                      {state.localBusiness.reviewCount.trim() && (
                        <span className="meta">
                          ({formatTemplate(ui.previewReviews, {
                            count: state.localBusiness.reviewCount.trim(),
                          })})
                        </span>
                      )}
                    </span>
                  )}
                  {state.localBusiness.priceRange.trim() && (
                    <span className="meta" dir="ltr">
                      {state.localBusiness.priceRange.trim()}
                    </span>
                  )}
                  <span className="meta">
                    {getBusinessSubtypeLabel(state.localBusiness.subtype, ui)}
                  </span>
                </div>
                {(state.localBusiness.streetAddress.trim() ||
                  state.localBusiness.addressLocality.trim()) && (
                  <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <IconMapPin size={14} aria-hidden />
                    <span>
                      {[
                        state.localBusiness.streetAddress.trim(),
                        state.localBusiness.addressLocality.trim(),
                        state.localBusiness.addressRegion.trim(),
                        state.localBusiness.addressCountry.trim(),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                )}
                <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem' }}>
                  {state.localBusiness.telephone.trim() && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <IconPhone size={14} aria-hidden />
                      <span dir="ltr">{state.localBusiness.telephone.trim()}</span>
                    </span>
                  )}
                  {state.localBusiness.openingHours.length > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <IconClock size={14} aria-hidden />
                      <span>
                        {formatTemplate(ui.previewHoursCount, {
                          count: formatNumber(lang, state.localBusiness.openingHours.length),
                        })}
                      </span>
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <h2>{ui.validatorHeading}</h2>
            <span className="meta">
              {formatTemplate(ui.validatorSummary, {
                passed: formatNumber(lang, validation.passed),
                total: formatNumber(lang, validation.totalChecks),
              })}
            </span>
          </div>

          {allIssues.length === 0 ? (
            <p className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#15803d', fontWeight: 600 }}>
              <IconCircleCheck size={18} aria-hidden />
              {formatTemplate(ui.validatorAllClear, {
                count: formatNumber(lang, validation.totalChecks),
              })}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colSeverity}</th>
                    <th scope="col">{ui.colField}</th>
                    <th scope="col">{ui.colMessage}</th>
                  </tr>
                </thead>
                <tbody>
                  {allIssues.map((issue, idx) => (
                    <tr key={`${issue.code}-${issue.field}-${issue.index ?? idx}`}>
                      <td>
                        <strong
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            color: issue.severity === 'error' ? '#b91c1c' : '#b45309',
                          }}
                        >
                          <IconAlertTriangle size={14} aria-hidden />
                          {issue.severity === 'error' ? ui.severityError : ui.severityWarning}
                        </strong>
                      </td>
                      <td>
                        <code dir="ltr">
                          {issue.field}
                          {issue.index !== undefined
                            ? ` ${formatTemplate(ui.itemRef, { index: issue.index + 1 })}`
                            : ''}
                        </code>
                      </td>
                      <td>{getValidationMessage(issue.code, ui)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="row">
            <h2>{ui.outputHeading}</h2>
            <label className="check">
              <input
                type="checkbox"
                checked={prettyPrint}
                onChange={(e) => setPrettyPrint(e.target.checked)}
              />
              {ui.prettyPrintLabel}
            </label>
          </div>

          <div className="actions" role="tablist" aria-label={ui.outputHeading}>
            <button
              type="button"
              role="tab"
              className={outputTab === 'script' ? 'btn primary' : 'btn'}
              aria-selected={outputTab === 'script'}
              onClick={() => setOutputTab('script')}
            >
              {ui.outputTabScript}
            </button>
            <button
              type="button"
              role="tab"
              className={outputTab === 'raw' ? 'btn primary' : 'btn'}
              aria-selected={outputTab === 'raw'}
              onClick={() => setOutputTab('raw')}
            >
              {ui.outputTabRaw}
            </button>
          </div>

          <pre dir="ltr" style={{ overflowX: 'auto', maxHeight: '360px' }}>
            {activeOutputText}
          </pre>

          <div className="actions">
            <Copy common={common} text={rawJsonLd}>
              {ui.copyRaw}
            </Copy>
            <Copy common={common} text={scriptOutput}>
              {ui.copyScript}
            </Copy>
            <Download
              common={common}
              text={rawJsonLd}
              name={`${downloadSlug}-schema.jsonld`}
              type="application/ld+json"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
