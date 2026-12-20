export type SchemaType = 'FAQPage' | 'Article' | 'Product' | 'LocalBusiness';

export type ArticleSubtype = 'Article' | 'NewsArticle' | 'BlogPosting';

export type BusinessSubtype =
  | 'LocalBusiness'
  | 'Restaurant'
  | 'Store'
  | 'CafeOrCoffeeShop'
  | 'MedicalBusiness'
  | 'ProfessionalService';

export type AuthorType = 'Person' | 'Organization';

export type AvailabilityType =
  | 'InStock'
  | 'OutOfStock'
  | 'PreOrder'
  | 'BackOrder'
  | 'LimitedAvailability';

export type ConditionType =
  | 'NewCondition'
  | 'UsedCondition'
  | 'RefurbishedCondition'
  | 'DamagedCondition';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface BreadcrumbEntry {
  name: string;
  item: string;
}

export interface OpeningHoursEntry {
  days: DayOfWeek[];
  opens: string;
  closes: string;
}

export interface FaqFormData {
  faqs: FaqEntry[];
}

export interface ArticleFormData {
  subtype: ArticleSubtype;
  headline: string;
  description: string;
  url: string;
  imageUrl: string;
  authorType: AuthorType;
  authorName: string;
  authorUrl: string;
  publisherName: string;
  publisherLogoUrl: string;
  datePublished: string;
  dateModified: string;
}

export interface ProductFormData {
  name: string;
  description: string;
  url: string;
  imageUrl: string;
  brand: string;
  sku: string;
  mpn: string;
  price: string;
  priceCurrency: string;
  availability: AvailabilityType;
  condition: ConditionType;
  offerUrl: string;
  priceValidUntil: string;
  ratingValue: string;
  reviewCount: string;
  bestRating: string;
  worstRating: string;
}

export interface LocalBusinessFormData {
  subtype: BusinessSubtype;
  name: string;
  description: string;
  url: string;
  imageUrl: string;
  telephone: string;
  priceRange: string;
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
  latitude: string;
  longitude: string;
  openingHours: OpeningHoursEntry[];
  ratingValue: string;
  reviewCount: string;
}

export interface SchemaFormState {
  type: SchemaType;
  includeBreadcrumb: boolean;
  breadcrumbs: BreadcrumbEntry[];
  faq: FaqFormData;
  article: ArticleFormData;
  product: ProductFormData;
  localBusiness: LocalBusinessFormData;
}

export type ValidationSeverity = 'error' | 'warning';

export type ValidationCode =
  | 'faq_min_one'
  | 'faq_empty_question'
  | 'faq_empty_answer'
  | 'faq_short_answer'
  | 'faq_duplicate_question'
  | 'article_headline_required'
  | 'article_headline_long'
  | 'article_author_required'
  | 'article_date_required'
  | 'article_image_recommended'
  | 'article_modified_recommended'
  | 'article_modified_before_published'
  | 'article_publisher_recommended'
  | 'product_name_required'
  | 'product_price_invalid'
  | 'product_currency_invalid'
  | 'product_image_recommended'
  | 'product_brand_recommended'
  | 'product_identifier_recommended'
  | 'product_rating_recommended'
  | 'business_name_required'
  | 'business_street_required'
  | 'business_city_required'
  | 'business_country_required'
  | 'business_country_iso'
  | 'business_phone_recommended'
  | 'business_image_recommended'
  | 'business_hours_recommended'
  | 'business_price_range_recommended'
  | 'business_url_recommended'
  | 'geo_lat_invalid'
  | 'geo_lng_invalid'
  | 'geo_incomplete'
  | 'hours_invalid'
  | 'rating_out_of_range'
  | 'review_count_required'
  | 'review_count_invalid'
  | 'invalid_url'
  | 'insecure_http_url'
  | 'invalid_date'
  | 'description_recommended'
  | 'contains_script_tag'
  | 'breadcrumb_min_one'
  | 'breadcrumb_empty_name'
  | 'breadcrumb_invalid_url';

export interface ValidationIssue {
  code: ValidationCode;
  severity: ValidationSeverity;
  field: string;
  index?: number;
}

export interface ValidationResult {
  score: number;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  passed: number;
  totalChecks: number;
}

export type ImportErrorCode =
  | 'empty'
  | 'too_large'
  | 'invalid_json'
  | 'not_object'
  | 'missing_type'
  | 'unsupported_type';

export type ParseImportResult =
  | {
      ok: true;
      state: SchemaFormState;
      importedType: SchemaType;
      importedBreadcrumb: boolean;
    }
  | {
      ok: false;
      error: ImportErrorCode;
    };

export const SCHEMA_TYPES: readonly SchemaType[] = [
  'FAQPage',
  'Article',
  'Product',
  'LocalBusiness',
];

export const ARTICLE_SUBTYPES: readonly ArticleSubtype[] = [
  'Article',
  'NewsArticle',
  'BlogPosting',
];

export const BUSINESS_SUBTYPES: readonly BusinessSubtype[] = [
  'LocalBusiness',
  'Restaurant',
  'Store',
  'CafeOrCoffeeShop',
  'MedicalBusiness',
  'ProfessionalService',
];

export const AVAILABILITY_OPTIONS: readonly AvailabilityType[] = [
  'InStock',
  'OutOfStock',
  'PreOrder',
  'BackOrder',
  'LimitedAvailability',
];

export const CONDITION_OPTIONS: readonly ConditionType[] = [
  'NewCondition',
  'UsedCondition',
  'RefurbishedCondition',
  'DamagedCondition',
];

export const DAYS_OF_WEEK: readonly DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const MAX_IMPORT_BYTES = 200_000;
export const MAX_LIST_ITEMS = 30;

const SCHEMA_CONTEXT = 'https://schema.org';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;
const CURRENCY_RE = /^[A-Z]{3}$/;
const COUNTRY_ISO_RE = /^[A-Z]{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SCRIPT_CLOSE_RE = /<\/(script)/gi;
const SCRIPT_ANY_RE = /<\/?\s*script\b/i;

const ARTICLE_TYPE_SET: ReadonlySet<string> = new Set<string>(ARTICLE_SUBTYPES);
const BUSINESS_TYPE_SET: ReadonlySet<string> = new Set<string>(BUSINESS_SUBTYPES);
const DAY_SET: ReadonlySet<string> = new Set<string>(DAYS_OF_WEEK);
const AVAILABILITY_SET: ReadonlySet<string> = new Set<string>(AVAILABILITY_OPTIONS);
const CONDITION_SET: ReadonlySet<string> = new Set<string>(CONDITION_OPTIONS);

function clean(value: string): string {
  return value.trim();
}

function isValidHttpUrl(value: string): boolean {
  const trimmed = clean(value);
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isHttpInsecure(value: string): boolean {
  const trimmed = clean(value);
  if (!trimmed) return false;
  try {
    return new URL(trimmed).protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidIsoDate(value: string): boolean {
  const trimmed = clean(value);
  if (!trimmed) return false;
  if (!ISO_DATE_RE.test(trimmed) && !ISO_DATETIME_RE.test(trimmed)) return false;
  const datePart = trimmed.slice(0, 10);
  const parts = datePart.split('-').map((p) => Number(p));
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 0;
  const day = parts[2] ?? 0;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function parseFiniteNumber(value: string): number | null {
  const trimmed = clean(value);
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parsePositiveInt(value: string): number | null {
  const num = parseFiniteNumber(value);
  if (num === null || !Number.isInteger(num) || num <= 0) return null;
  return num;
}

function isValidTime(value: string): boolean {
  return TIME_RE.test(clean(value));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asString(value: unknown, fallback: string = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function stripSchemaPrefix(value: string): string {
  const trimmed = clean(value);
  return trimmed.replace(/^https?:\/\/schema\.org\//i, '');
}

function stripEmptyFields(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) continue;
      out[key] = trimmed;
      continue;
    }
    if (Array.isArray(value)) {
      const filtered: unknown[] = [];
      for (const item of value) {
        if (item === undefined || item === null) continue;
        if (typeof item === 'string') {
          const trimmed = item.trim();
          if (trimmed) filtered.push(trimmed);
        } else if (typeof item === 'object' && !Array.isArray(item)) {
          const cleaned = stripEmptyFields(item as Record<string, unknown>);
          if (Object.keys(cleaned).length > 0) filtered.push(cleaned);
        } else {
          filtered.push(item);
        }
      }
      if (filtered.length > 0) out[key] = filtered;
      continue;
    }
    if (typeof value === 'object') {
      const cleaned = stripEmptyFields(value as Record<string, unknown>);
      if (Object.keys(cleaned).length > 0) out[key] = cleaned;
      continue;
    }
    out[key] = value;
  }
  return out;
}

export function createPresetBreadcrumbs(): BreadcrumbEntry[] {
  return [
    { name: 'Home', item: 'https://example.com/' },
    { name: 'Resources', item: 'https://example.com/resources' },
  ];
}

export function createDefaultState(type: SchemaType = 'FAQPage'): SchemaFormState {
  return {
    type,
    includeBreadcrumb: false,
    breadcrumbs: createPresetBreadcrumbs(),
    faq: {
      faqs: [
        {
          question: 'How long does standard shipping take?',
          answer: 'Standard shipping delivers within 3 to 5 business days across domestic zones with tracking included.',
        },
        {
          question: 'Can I return an unopened item for a refund?',
          answer: 'Yes. Unopened items can be returned within 30 days of delivery for a full refund to your original payment method.',
        },
      ],
    },
    article: {
      subtype: 'BlogPosting',
      headline: 'How Structured Data Improves Search Click-Through Rates',
      description: 'A practical engineering guide to implementing valid JSON-LD markup for rich results.',
      url: 'https://example.com/blog/structured-data-guide',
      imageUrl: 'https://example.com/images/structured-data-cover.jpg',
      authorType: 'Person',
      authorName: 'Minh Nguyen',
      authorUrl: 'https://example.com/authors/minh-nguyen',
      publisherName: 'Acme Engineering',
      publisherLogoUrl: 'https://example.com/images/logo.png',
      datePublished: '2026-04-10',
      dateModified: '2026-04-18',
    },
    product: {
      name: 'Studio Desk Lamp Pro',
      description: 'Stepless dimmable aluminum LED desk lamp with CRI 97+ color accuracy and USB-C power.',
      url: 'https://example.com/products/studio-desk-lamp-pro',
      imageUrl: 'https://example.com/images/studio-desk-lamp.jpg',
      brand: 'LumenCraft',
      sku: 'LC-LAMP-042',
      mpn: '9042-PRO',
      price: '129.00',
      priceCurrency: 'USD',
      availability: 'InStock',
      condition: 'NewCondition',
      offerUrl: 'https://example.com/products/studio-desk-lamp-pro',
      priceValidUntil: '2027-12-31',
      ratingValue: '4.8',
      reviewCount: '184',
      bestRating: '5',
      worstRating: '1',
    },
    localBusiness: {
      subtype: 'CafeOrCoffeeShop',
      name: 'Morning Roast Coffee Bar',
      description: 'Specialty pour-over coffee, house-baked pastries, and calm workspace seating.',
      url: 'https://example.com/morning-roast',
      imageUrl: 'https://example.com/images/morning-roast-storefront.jpg',
      telephone: '+1-415-555-0192',
      priceRange: '$$',
      streetAddress: '482 Market Street',
      addressLocality: 'San Francisco',
      addressRegion: 'CA',
      postalCode: '94105',
      addressCountry: 'US',
      latitude: '37.7908',
      longitude: '-122.3987',
      openingHours: [
        {
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          opens: '07:00',
          closes: '18:00',
        },
        {
          days: ['Saturday', 'Sunday'],
          opens: '08:00',
          closes: '17:00',
        },
      ],
      ratingValue: '4.7',
      reviewCount: '312',
    },
  };
}

function buildFaqNode(data: FaqFormData): Record<string, unknown> {
  const entities: Record<string, unknown>[] = [];
  for (const item of data.faqs) {
    const q = clean(item.question);
    const a = clean(item.answer);
    if (!q && !a) continue;
    entities.push({
      '@type': 'Question',
      name: q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: a,
      },
    });
  }
  return {
    '@type': 'FAQPage',
    mainEntity: entities,
  };
}

function buildArticleNode(data: ArticleFormData): Record<string, unknown> {
  const author: Record<string, unknown> = {
    '@type': data.authorType,
    name: clean(data.authorName),
    url: clean(data.authorUrl),
  };

  const publisherName = clean(data.publisherName);
  const publisherLogoUrl = clean(data.publisherLogoUrl);
  const publisher: Record<string, unknown> | undefined =
    publisherName || publisherLogoUrl
      ? {
          '@type': 'Organization',
          name: publisherName,
          logo: publisherLogoUrl
            ? {
                '@type': 'ImageObject',
                url: publisherLogoUrl,
              }
            : undefined,
        }
      : undefined;

  const url = clean(data.url);

  return {
    '@type': data.subtype,
    headline: clean(data.headline),
    description: clean(data.description),
    image: clean(data.imageUrl),
    author,
    publisher,
    datePublished: clean(data.datePublished),
    dateModified: clean(data.dateModified),
    mainEntityOfPage: url
      ? {
          '@type': 'WebPage',
          '@id': url,
        }
      : undefined,
  };
}

function buildProductNode(data: ProductFormData): Record<string, unknown> {
  const priceNum = parseFiniteNumber(data.price);
  const currency = clean(data.priceCurrency).toUpperCase();
  const offerUrl = clean(data.offerUrl) || clean(data.url);

  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url: offerUrl,
    priceCurrency: currency,
    price: priceNum !== null ? priceNum : clean(data.price),
    priceValidUntil: clean(data.priceValidUntil),
    itemCondition: `${SCHEMA_CONTEXT}/${data.condition}`,
    availability: `${SCHEMA_CONTEXT}/${data.availability}`,
  };

  const ratingNum = parseFiniteNumber(data.ratingValue);
  const reviewNum = parsePositiveInt(data.reviewCount);
  const bestNum = parseFiniteNumber(data.bestRating);
  const worstNum = parseFiniteNumber(data.worstRating);

  const aggregateRating: Record<string, unknown> | undefined =
    ratingNum !== null || reviewNum !== null
      ? {
          '@type': 'AggregateRating',
          ratingValue: ratingNum !== null ? ratingNum : clean(data.ratingValue),
          reviewCount: reviewNum !== null ? reviewNum : clean(data.reviewCount),
          bestRating: bestNum !== null ? bestNum : undefined,
          worstRating: worstNum !== null ? worstNum : undefined,
        }
      : undefined;

  const brandName = clean(data.brand);

  return {
    '@type': 'Product',
    name: clean(data.name),
    description: clean(data.description),
    image: clean(data.imageUrl),
    url: clean(data.url),
    sku: clean(data.sku),
    mpn: clean(data.mpn),
    brand: brandName
      ? {
          '@type': 'Brand',
          name: brandName,
        }
      : undefined,
    offers: offer,
    aggregateRating,
  };
}

function buildLocalBusinessNode(data: LocalBusinessFormData): Record<string, unknown> {
  const country = clean(data.addressCountry).toUpperCase();
  const address: Record<string, unknown> = {
    '@type': 'PostalAddress',
    streetAddress: clean(data.streetAddress),
    addressLocality: clean(data.addressLocality),
    addressRegion: clean(data.addressRegion),
    postalCode: clean(data.postalCode),
    addressCountry: country,
  };

  const lat = parseFiniteNumber(data.latitude);
  const lng = parseFiniteNumber(data.longitude);
  const geo: Record<string, unknown> | undefined =
    lat !== null && lng !== null
      ? {
          '@type': 'GeoCoordinates',
          latitude: lat,
          longitude: lng,
        }
      : undefined;

  const openingHoursSpecification: Record<string, unknown>[] = [];
  for (const entry of data.openingHours) {
    if (entry.days.length === 0 && !clean(entry.opens) && !clean(entry.closes)) continue;
    openingHoursSpecification.push({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: entry.days.slice(),
      opens: clean(entry.opens),
      closes: clean(entry.closes),
    });
  }

  const ratingNum = parseFiniteNumber(data.ratingValue);
  const reviewNum = parsePositiveInt(data.reviewCount);
  const aggregateRating: Record<string, unknown> | undefined =
    ratingNum !== null || reviewNum !== null
      ? {
          '@type': 'AggregateRating',
          ratingValue: ratingNum !== null ? ratingNum : clean(data.ratingValue),
          reviewCount: reviewNum !== null ? reviewNum : clean(data.reviewCount),
        }
      : undefined;

  return {
    '@type': data.subtype,
    name: clean(data.name),
    description: clean(data.description),
    url: clean(data.url),
    image: clean(data.imageUrl),
    telephone: clean(data.telephone),
    priceRange: clean(data.priceRange),
    address,
    geo,
    openingHoursSpecification,
    aggregateRating,
  };
}

function buildBreadcrumbNode(entries: BreadcrumbEntry[]): Record<string, unknown> {
  const items: Record<string, unknown>[] = [];
  let pos = 1;
  for (const entry of entries) {
    const name = clean(entry.name);
    const item = clean(entry.item);
    if (!name && !item) continue;
    items.push({
      '@type': 'ListItem',
      position: pos,
      name,
      item,
    });
    pos += 1;
  }
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
}

export function buildJsonLdObject(state: SchemaFormState): Record<string, unknown> {
  let primary: Record<string, unknown>;
  switch (state.type) {
    case 'FAQPage':
      primary = buildFaqNode(state.faq);
      break;
    case 'Article':
      primary = buildArticleNode(state.article);
      break;
    case 'Product':
      primary = buildProductNode(state.product);
      break;
    case 'LocalBusiness':
      primary = buildLocalBusinessNode(state.localBusiness);
      break;
  }

  const cleanedPrimary = stripEmptyFields(primary);

  if (state.includeBreadcrumb) {
    const breadcrumbNode = stripEmptyFields(buildBreadcrumbNode(state.breadcrumbs));
    const hasItems = Array.isArray(breadcrumbNode.itemListElement)
      ? breadcrumbNode.itemListElement.length > 0
      : false;
    if (hasItems) {
      return {
        '@context': SCHEMA_CONTEXT,
        '@graph': [cleanedPrimary, breadcrumbNode],
      };
    }
  }

  return {
    '@context': SCHEMA_CONTEXT,
    ...cleanedPrimary,
  };
}

export function escapeScriptJson(json: string): string {
  return json.replace(SCRIPT_CLOSE_RE, '<\\/$1');
}

export function serializeJsonLd(
  obj: Record<string, unknown>,
  pretty: boolean = true,
): string {
  return JSON.stringify(obj, null, pretty ? 2 : 0);
}

export function wrapScriptTag(jsonLd: string): string {
  const safe = escapeScriptJson(jsonLd);
  return `<script type="application/ld+json">\n${safe}\n</script>`;
}

export function validateSchema(state: SchemaFormState): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  let totalChecks = 0;

  const check = (passed: boolean, issue: ValidationIssue): void => {
    totalChecks += 1;
    if (!passed) {
      if (issue.severity === 'error') {
        errors.push(issue);
      } else {
        warnings.push(issue);
      }
    }
  };

  const checkUrlField = (value: string, field: string, warnInsecure: boolean = false): void => {
    const trimmed = clean(value);
    if (!trimmed) return;
    const valid = isValidHttpUrl(trimmed);
    check(valid, { code: 'invalid_url', severity: 'error', field });
    if (valid && warnInsecure) {
      check(!isHttpInsecure(trimmed), {
        code: 'insecure_http_url',
        severity: 'warning',
        field,
      });
    }
  };

  const checkScriptSafety = (text: string, field: string, index?: number): void => {
    if (!text) return;
    check(!SCRIPT_ANY_RE.test(text), {
      code: 'contains_script_tag',
      severity: 'warning',
      field,
      index,
    });
  };

  const checkRating = (
    ratingStr: string,
    reviewCountStr: string,
    bestStr: string = '5',
    worstStr: string = '1',
    recommend: boolean = false,
  ): void => {
    const rTrim = clean(ratingStr);
    const cTrim = clean(reviewCountStr);
    if (!rTrim && !cTrim) {
      if (recommend) {
        check(false, {
          code: 'product_rating_recommended',
          severity: 'warning',
          field: 'ratingValue',
        });
      }
      return;
    }

    const best = parseFiniteNumber(bestStr) ?? 5;
    const worst = parseFiniteNumber(worstStr) ?? 1;
    const rating = parseFiniteNumber(rTrim);

    if (rTrim) {
      check(rating !== null && rating >= worst && rating <= best && worst < best, {
        code: 'rating_out_of_range',
        severity: 'error',
        field: 'ratingValue',
      });
    }

    const count = parsePositiveInt(cTrim);
    if (!cTrim) {
      check(false, {
        code: 'review_count_required',
        severity: 'error',
        field: 'reviewCount',
      });
    } else {
      check(count !== null, {
        code: 'review_count_invalid',
        severity: 'error',
        field: 'reviewCount',
      });
    }
  };

  if (state.type === 'FAQPage') {
    const list = state.faq.faqs;
    const nonEmptyCount = list.filter((f) => clean(f.question) || clean(f.answer)).length;
    check(nonEmptyCount >= 1, {
      code: 'faq_min_one',
      severity: 'error',
      field: 'faqs',
    });

    const seen = new Set<string>();
    list.forEach((item, index) => {
      const q = clean(item.question);
      const a = clean(item.answer);
      check(q.length > 0, {
        code: 'faq_empty_question',
        severity: 'error',
        field: 'question',
        index,
      });
      check(a.length > 0, {
        code: 'faq_empty_answer',
        severity: 'error',
        field: 'answer',
        index,
      });
      if (a.length > 0) {
        check(a.length >= 15, {
          code: 'faq_short_answer',
          severity: 'warning',
          field: 'answer',
          index,
        });
      }
      if (q.length > 0) {
        const key = q.toLowerCase();
        check(!seen.has(key), {
          code: 'faq_duplicate_question',
          severity: 'warning',
          field: 'question',
          index,
        });
        seen.add(key);
      }
      checkScriptSafety(q, 'question', index);
      checkScriptSafety(a, 'answer', index);
    });
  } else if (state.type === 'Article') {
    const d = state.article;
    const headline = clean(d.headline);
    check(headline.length > 0, {
      code: 'article_headline_required',
      severity: 'error',
      field: 'headline',
    });
    if (headline.length > 0) {
      check(headline.length <= 110, {
        code: 'article_headline_long',
        severity: 'warning',
        field: 'headline',
      });
    }
    check(clean(d.authorName).length > 0, {
      code: 'article_author_required',
      severity: 'error',
      field: 'authorName',
    });
    const hasPubDate = clean(d.datePublished).length > 0;
    check(hasPubDate, {
      code: 'article_date_required',
      severity: 'error',
      field: 'datePublished',
    });
    const validPub = hasPubDate && isValidIsoDate(d.datePublished);
    if (hasPubDate) {
      check(validPub, {
        code: 'invalid_date',
        severity: 'error',
        field: 'datePublished',
      });
    }

    const hasModDate = clean(d.dateModified).length > 0;
    check(hasModDate, {
      code: 'article_modified_recommended',
      severity: 'warning',
      field: 'dateModified',
    });
    if (hasModDate) {
      const validMod = isValidIsoDate(d.dateModified);
      check(validMod, {
        code: 'invalid_date',
        severity: 'error',
        field: 'dateModified',
      });
      if (validPub && validMod) {
        const pubTime = Date.parse(clean(d.datePublished));
        const modTime = Date.parse(clean(d.dateModified));
        check(!Number.isFinite(pubTime) || !Number.isFinite(modTime) || modTime >= pubTime, {
          code: 'article_modified_before_published',
          severity: 'warning',
          field: 'dateModified',
        });
      }
    }

    check(clean(d.imageUrl).length > 0, {
      code: 'article_image_recommended',
      severity: 'warning',
      field: 'imageUrl',
    });
    check(clean(d.publisherName).length > 0, {
      code: 'article_publisher_recommended',
      severity: 'warning',
      field: 'publisherName',
    });
    check(clean(d.description).length > 0, {
      code: 'description_recommended',
      severity: 'warning',
      field: 'description',
    });

    checkUrlField(d.url, 'url');
    checkUrlField(d.imageUrl, 'imageUrl', true);
    checkUrlField(d.authorUrl, 'authorUrl');
    checkUrlField(d.publisherLogoUrl, 'publisherLogoUrl', true);
    checkScriptSafety(d.headline, 'headline');
    checkScriptSafety(d.description, 'description');
  } else if (state.type === 'Product') {
    const d = state.product;
    check(clean(d.name).length > 0, {
      code: 'product_name_required',
      severity: 'error',
      field: 'name',
    });

    const priceNum = parseFiniteNumber(d.price);
    check(priceNum !== null && priceNum >= 0, {
      code: 'product_price_invalid',
      severity: 'error',
      field: 'price',
    });

    const currency = clean(d.priceCurrency).toUpperCase();
    check(CURRENCY_RE.test(currency), {
      code: 'product_currency_invalid',
      severity: 'error',
      field: 'priceCurrency',
    });

    check(clean(d.imageUrl).length > 0, {
      code: 'product_image_recommended',
      severity: 'warning',
      field: 'imageUrl',
    });
    check(clean(d.description).length > 0, {
      code: 'description_recommended',
      severity: 'warning',
      field: 'description',
    });
    check(clean(d.brand).length > 0, {
      code: 'product_brand_recommended',
      severity: 'warning',
      field: 'brand',
    });
    check(clean(d.sku).length > 0 || clean(d.mpn).length > 0, {
      code: 'product_identifier_recommended',
      severity: 'warning',
      field: 'sku',
    });

    if (clean(d.priceValidUntil)) {
      check(isValidIsoDate(d.priceValidUntil), {
        code: 'invalid_date',
        severity: 'error',
        field: 'priceValidUntil',
      });
    }

    checkUrlField(d.url, 'url');
    checkUrlField(d.imageUrl, 'imageUrl', true);
    checkUrlField(d.offerUrl, 'offerUrl');
    checkRating(d.ratingValue, d.reviewCount, d.bestRating, d.worstRating, true);
    checkScriptSafety(d.name, 'name');
    checkScriptSafety(d.description, 'description');
  } else if (state.type === 'LocalBusiness') {
    const d = state.localBusiness;
    check(clean(d.name).length > 0, {
      code: 'business_name_required',
      severity: 'error',
      field: 'name',
    });
    check(clean(d.streetAddress).length > 0, {
      code: 'business_street_required',
      severity: 'error',
      field: 'streetAddress',
    });
    check(clean(d.addressLocality).length > 0, {
      code: 'business_city_required',
      severity: 'error',
      field: 'addressLocality',
    });
    const country = clean(d.addressCountry).toUpperCase();
    check(country.length > 0, {
      code: 'business_country_required',
      severity: 'error',
      field: 'addressCountry',
    });
    if (country.length > 0) {
      check(COUNTRY_ISO_RE.test(country), {
        code: 'business_country_iso',
        severity: 'warning',
        field: 'addressCountry',
      });
    }

    check(clean(d.telephone).length > 0, {
      code: 'business_phone_recommended',
      severity: 'warning',
      field: 'telephone',
    });
    check(clean(d.imageUrl).length > 0, {
      code: 'business_image_recommended',
      severity: 'warning',
      field: 'imageUrl',
    });
    check(clean(d.url).length > 0, {
      code: 'business_url_recommended',
      severity: 'warning',
      field: 'url',
    });
    check(clean(d.priceRange).length > 0, {
      code: 'business_price_range_recommended',
      severity: 'warning',
      field: 'priceRange',
    });

    const hasLat = clean(d.latitude).length > 0;
    const hasLng = clean(d.longitude).length > 0;
    if (hasLat !== hasLng) {
      check(false, {
        code: 'geo_incomplete',
        severity: 'error',
        field: 'latitude',
      });
    } else if (hasLat && hasLng) {
      const lat = parseFiniteNumber(d.latitude);
      const lng = parseFiniteNumber(d.longitude);
      check(lat !== null && lat >= -90 && lat <= 90, {
        code: 'geo_lat_invalid',
        severity: 'error',
        field: 'latitude',
      });
      check(lng !== null && lng >= -180 && lng <= 180, {
        code: 'geo_lng_invalid',
        severity: 'error',
        field: 'longitude',
      });
    }

    check(d.openingHours.length > 0, {
      code: 'business_hours_recommended',
      severity: 'warning',
      field: 'openingHours',
    });
    d.openingHours.forEach((entry, index) => {
      const ok =
        entry.days.length > 0 && isValidTime(entry.opens) && isValidTime(entry.closes);
      check(ok, {
        code: 'hours_invalid',
        severity: 'error',
        field: 'openingHours',
        index,
      });
    });

    checkUrlField(d.url, 'url');
    checkUrlField(d.imageUrl, 'imageUrl', true);
    checkRating(d.ratingValue, d.reviewCount, '5', '1', false);
    checkScriptSafety(d.name, 'name');
    checkScriptSafety(d.description, 'description');
  }

  if (state.includeBreadcrumb) {
    check(state.breadcrumbs.length >= 1, {
      code: 'breadcrumb_min_one',
      severity: 'error',
      field: 'breadcrumbs',
    });
    state.breadcrumbs.forEach((crumb, index) => {
      check(clean(crumb.name).length > 0, {
        code: 'breadcrumb_empty_name',
        severity: 'error',
        field: 'breadcrumbName',
        index,
      });
      check(isValidHttpUrl(crumb.item), {
        code: 'breadcrumb_invalid_url',
        severity: 'error',
        field: 'breadcrumbItem',
        index,
      });
    });
  }

  const rawScore = 100 - errors.length * 20 - warnings.length * 7;
  const score = Math.max(0, Math.min(100, rawScore));
  const passed = Math.max(0, totalChecks - errors.length - warnings.length);

  return { score, errors, warnings, passed, totalChecks };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const scriptMatch = trimmed.match(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/i);
  if (scriptMatch && scriptMatch[1] !== undefined) {
    return scriptMatch[1].trim();
  }
  return trimmed;
}

function detectSchemaType(typeValue: string): SchemaType | null {
  const normalized = stripSchemaPrefix(typeValue);
  if (normalized === 'FAQPage') return 'FAQPage';
  if (ARTICLE_TYPE_SET.has(normalized)) return 'Article';
  if (normalized === 'Product') return 'Product';
  if (BUSINESS_TYPE_SET.has(normalized)) return 'LocalBusiness';
  return null;
}

function extractImageUrl(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0) {
    return extractImageUrl(value[0]);
  }
  const obj = asRecord(value);
  if (obj) return asString(obj.url);
  return '';
}

function parseBreadcrumbs(node: Record<string, unknown>): BreadcrumbEntry[] {
  const list = Array.isArray(node.itemListElement) ? node.itemListElement : [];
  const entries: BreadcrumbEntry[] = [];
  for (const rawItem of list) {
    if (entries.length >= MAX_LIST_ITEMS) break;
    const obj = asRecord(rawItem);
    if (!obj) continue;
    const itemVal = obj.item;
    const itemUrl =
      typeof itemVal === 'string'
        ? itemVal
        : asString(asRecord(itemVal)?.['@id'] ?? asRecord(itemVal)?.url);
    entries.push({
      name: asString(obj.name),
      item: itemUrl,
    });
  }
  return entries;
}

export function parseJsonLdImport(raw: string): ParseImportResult {
  if (!raw.trim()) {
    return { ok: false, error: 'empty' };
  }
  if (raw.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'too_large' };
  }

  const jsonText = extractJsonText(raw);
  if (!jsonText) {
    return { ok: false, error: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  const root = asRecord(parsed);
  if (!root) {
    return { ok: false, error: 'not_object' };
  }

  const nodes: Record<string, unknown>[] = [];
  if (Array.isArray(root['@graph'])) {
    for (const entry of root['@graph']) {
      const rec = asRecord(entry);
      if (rec) nodes.push(rec);
    }
  } else {
    nodes.push(root);
  }

  let primaryNode: Record<string, unknown> | null = null;
  let primaryType: SchemaType | null = null;
  let primaryRawType = '';
  let breadcrumbNode: Record<string, unknown> | null = null;
  let sawAnyType = false;

  for (const node of nodes) {
    const rawTypeVal = node['@type'];
    const rawTypeStr = Array.isArray(rawTypeVal)
      ? asString(rawTypeVal[0])
      : asString(rawTypeVal);
    if (!rawTypeStr) continue;
    sawAnyType = true;
    const normalized = stripSchemaPrefix(rawTypeStr);
    if (normalized === 'BreadcrumbList' && !breadcrumbNode) {
      breadcrumbNode = node;
      continue;
    }
    const detected = detectSchemaType(rawTypeStr);
    if (detected && !primaryNode) {
      primaryNode = node;
      primaryType = detected;
      primaryRawType = normalized;
    }
  }

  if (!sawAnyType) {
    return { ok: false, error: 'missing_type' };
  }
  if (!primaryNode || !primaryType) {
    return { ok: false, error: 'unsupported_type' };
  }

  const state = createDefaultState(primaryType);
  let importedBreadcrumb = false;

  if (breadcrumbNode) {
    const parsedCrumbs = parseBreadcrumbs(breadcrumbNode);
    if (parsedCrumbs.length > 0) {
      state.includeBreadcrumb = true;
      state.breadcrumbs = parsedCrumbs;
      importedBreadcrumb = true;
    }
  }

  if (primaryType === 'FAQPage') {
    const rawList = Array.isArray(primaryNode.mainEntity) ? primaryNode.mainEntity : [];
    const faqs: FaqEntry[] = [];
    for (const entry of rawList) {
      if (faqs.length >= MAX_LIST_ITEMS) break;
      const qObj = asRecord(entry);
      if (!qObj) continue;
      const aObj = asRecord(qObj.acceptedAnswer);
      faqs.push({
        question: asString(qObj.name),
        answer: asString(aObj?.text),
      });
    }
    state.faq = { faqs };
  } else if (primaryType === 'Article') {
    const authorRaw = Array.isArray(primaryNode.author)
      ? primaryNode.author[0]
      : primaryNode.author;
    const authorObj = asRecord(authorRaw);
    const authorTypeStr = stripSchemaPrefix(asString(authorObj?.['@type'], 'Person'));
    const publisherObj = asRecord(primaryNode.publisher);
    const logoObj = asRecord(publisherObj?.logo);
    const mainEntity = asRecord(primaryNode.mainEntityOfPage);
    const url =
      typeof primaryNode.mainEntityOfPage === 'string'
        ? primaryNode.mainEntityOfPage
        : asString(mainEntity?.['@id'] ?? primaryNode.url);

    const subtype: ArticleSubtype = ARTICLE_TYPE_SET.has(primaryRawType)
      ? (primaryRawType as ArticleSubtype)
      : 'Article';

    state.article = {
      subtype,
      headline: asString(primaryNode.headline),
      description: asString(primaryNode.description),
      url,
      imageUrl: extractImageUrl(primaryNode.image),
      authorType: authorTypeStr === 'Organization' ? 'Organization' : 'Person',
      authorName: typeof authorRaw === 'string' ? authorRaw : asString(authorObj?.name),
      authorUrl: asString(authorObj?.url),
      publisherName: asString(publisherObj?.name),
      publisherLogoUrl:
        typeof publisherObj?.logo === 'string'
          ? publisherObj.logo
          : asString(logoObj?.url),
      datePublished: asString(primaryNode.datePublished),
      dateModified: asString(primaryNode.dateModified),
    };
  } else if (primaryType === 'Product') {
    const offerRaw = Array.isArray(primaryNode.offers)
      ? primaryNode.offers[0]
      : primaryNode.offers;
    const offerObj = asRecord(offerRaw);
    const brandObj = asRecord(primaryNode.brand);
    const ratingObj = asRecord(primaryNode.aggregateRating);

    const rawAvail = stripSchemaPrefix(asString(offerObj?.availability, 'InStock'));
    const availability: AvailabilityType = AVAILABILITY_SET.has(rawAvail)
      ? (rawAvail as AvailabilityType)
      : 'InStock';

    const rawCond = stripSchemaPrefix(asString(offerObj?.itemCondition, 'NewCondition'));
    const condition: ConditionType = CONDITION_SET.has(rawCond)
      ? (rawCond as ConditionType)
      : 'NewCondition';

    state.product = {
      name: asString(primaryNode.name),
      description: asString(primaryNode.description),
      url: asString(primaryNode.url),
      imageUrl: extractImageUrl(primaryNode.image),
      brand: typeof primaryNode.brand === 'string' ? primaryNode.brand : asString(brandObj?.name),
      sku: asString(primaryNode.sku),
      mpn: asString(primaryNode.mpn),
      price: asString(offerObj?.price),
      priceCurrency: asString(offerObj?.priceCurrency),
      availability,
      condition,
      offerUrl: asString(offerObj?.url),
      priceValidUntil: asString(offerObj?.priceValidUntil),
      ratingValue: asString(ratingObj?.ratingValue),
      reviewCount: asString(ratingObj?.reviewCount ?? ratingObj?.ratingCount),
      bestRating: asString(ratingObj?.bestRating, '5'),
      worstRating: asString(ratingObj?.worstRating, '1'),
    };
  } else if (primaryType === 'LocalBusiness') {
    const addressObj = asRecord(primaryNode.address);
    const geoObj = asRecord(primaryNode.geo);
    const ratingObj = asRecord(primaryNode.aggregateRating);
    const rawHours = Array.isArray(primaryNode.openingHoursSpecification)
      ? primaryNode.openingHoursSpecification
      : [];
    const openingHours: OpeningHoursEntry[] = [];
    for (const item of rawHours) {
      if (openingHours.length >= MAX_LIST_ITEMS) break;
      const hObj = asRecord(item);
      if (!hObj) continue;
      const rawDays = Array.isArray(hObj.dayOfWeek)
        ? hObj.dayOfWeek
        : typeof hObj.dayOfWeek === 'string'
          ? [hObj.dayOfWeek]
          : [];
      const days: DayOfWeek[] = [];
      for (const d of rawDays) {
        const cleanedDay = stripSchemaPrefix(asString(d));
        if (DAY_SET.has(cleanedDay)) days.push(cleanedDay as DayOfWeek);
      }
      openingHours.push({
        days,
        opens: asString(hObj.opens),
        closes: asString(hObj.closes),
      });
    }

    const subtype: BusinessSubtype = BUSINESS_TYPE_SET.has(primaryRawType)
      ? (primaryRawType as BusinessSubtype)
      : 'LocalBusiness';

    state.localBusiness = {
      subtype,
      name: asString(primaryNode.name),
      description: asString(primaryNode.description),
      url: asString(primaryNode.url),
      imageUrl: extractImageUrl(primaryNode.image),
      telephone: asString(primaryNode.telephone),
      priceRange: asString(primaryNode.priceRange),
      streetAddress: asString(addressObj?.streetAddress),
      addressLocality: asString(addressObj?.addressLocality),
      addressRegion: asString(addressObj?.addressRegion),
      postalCode: asString(addressObj?.postalCode),
      addressCountry: asString(addressObj?.addressCountry),
      latitude: asString(geoObj?.latitude),
      longitude: asString(geoObj?.longitude),
      openingHours,
      ratingValue: asString(ratingObj?.ratingValue),
      reviewCount: asString(ratingObj?.reviewCount ?? ratingObj?.ratingCount),
    };
  }

  return { ok: true, state, importedType: primaryType, importedBreadcrumb };
}
