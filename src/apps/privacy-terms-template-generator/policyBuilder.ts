export type DocMode = 'privacy' | 'terms' | 'combined' | 'cookie';

export type ProductPresetId =
  | 'static-tool'
  | 'saas'
  | 'mobile-app'
  | 'browser-extension'
  | 'ecommerce';

export type OutputFormat = 'preview' | 'markdown' | 'html' | 'text';

export type MinimumAge = 13 | 16 | 18;

export type FileUploadMode = 'none' | 'client' | 'server';

export type PolicyLang = 'en' | 'vi';

export type DataFlags = {
  accountAuth: boolean;
  paymentBilling: boolean;
  analytics: boolean;
  crashLogs: boolean;
  offlineDeviceStorage: boolean;
  fileUploads: FileUploadMode;
  emailNewsletter: boolean;
  userContent: boolean;
};

export type ComplianceFlags = {
  gdpr: boolean;
  hasDpo: boolean;
  ccpa: boolean;
  caloppa: boolean;
  coppa: boolean;
  appStores: boolean;
  cookies: boolean;
};

export type TermsFlags = {
  subscriptionsRefunds: boolean;
  acceptableUse: boolean;
  intellectualProperty: boolean;
  liabilityCap: boolean;
  termination: boolean;
  disputeArbitration: boolean;
  forceMajeure: boolean;
  changesNoticeDays: number;
};

export type PolicyInput = {
  docMode: DocMode;
  preset: ProductPresetId;
  productName: string;
  legalEntity: string;
  contactEmail: string;
  websiteUrl: string;
  effectiveDate: string;
  jurisdiction: string;
  minimumAge: MinimumAge;
  dpoEmail: string;
  refundWindowDays: number;
  liabilityMonths: number;
  data: DataFlags;
  compliance: ComplianceFlags;
  terms: TermsFlags;
};

export type PolicySection = {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type PolicyDocument = {
  title: string;
  subtitle: string;
  effectiveLabel: string;
  effectiveDate: string;
  noticeBanner: string;
  sections: PolicySection[];
  footerNote: string;
};

export type ReadinessItem = {
  id: string;
  labelKey: string;
  done: boolean;
  severity: 'required' | 'recommended';
};

export type ReadinessReport = {
  items: ReadinessItem[];
  completedCount: number;
  totalCount: number;
  scoreFraction: number;
};

export const BOUNDS = {
  maxProductName: 120,
  maxLegalEntity: 160,
  maxEmail: 180,
  maxUrl: 300,
  maxJurisdiction: 140,
  minNoticeDays: 0,
  maxNoticeDays: 180,
  minRefundDays: 0,
  maxRefundDays: 365,
  minLiabilityMonths: 1,
  maxLiabilityMonths: 36,
} as const;

export const DOC_MODE_ORDER: readonly DocMode[] = ['privacy', 'terms', 'combined', 'cookie'];

export const PRESET_ORDER: readonly ProductPresetId[] = [
  'static-tool',
  'saas',
  'mobile-app',
  'browser-extension',
  'ecommerce',
];

export const PRODUCT_PRESETS: Record<
  ProductPresetId,
  Pick<PolicyInput, 'minimumAge' | 'data' | 'compliance' | 'terms'>
> = {
  'static-tool': {
    minimumAge: 13,
    data: {
      accountAuth: false,
      paymentBilling: false,
      analytics: false,
      crashLogs: false,
      offlineDeviceStorage: true,
      fileUploads: 'client',
      emailNewsletter: false,
      userContent: false,
    },
    compliance: {
      gdpr: true,
      hasDpo: false,
      ccpa: true,
      caloppa: false,
      coppa: false,
      appStores: false,
      cookies: false,
    },
    terms: {
      subscriptionsRefunds: false,
      acceptableUse: true,
      intellectualProperty: true,
      liabilityCap: true,
      termination: false,
      disputeArbitration: false,
      forceMajeure: true,
      changesNoticeDays: 14,
    },
  },
  saas: {
    minimumAge: 18,
    data: {
      accountAuth: true,
      paymentBilling: true,
      analytics: true,
      crashLogs: true,
      offlineDeviceStorage: false,
      fileUploads: 'server',
      emailNewsletter: true,
      userContent: true,
    },
    compliance: {
      gdpr: true,
      hasDpo: false,
      ccpa: true,
      caloppa: true,
      coppa: false,
      appStores: false,
      cookies: true,
    },
    terms: {
      subscriptionsRefunds: true,
      acceptableUse: true,
      intellectualProperty: true,
      liabilityCap: true,
      termination: true,
      disputeArbitration: true,
      forceMajeure: true,
      changesNoticeDays: 30,
    },
  },
  'mobile-app': {
    minimumAge: 13,
    data: {
      accountAuth: true,
      paymentBilling: true,
      analytics: true,
      crashLogs: true,
      offlineDeviceStorage: false,
      fileUploads: 'none',
      emailNewsletter: false,
      userContent: false,
    },
    compliance: {
      gdpr: true,
      hasDpo: false,
      ccpa: true,
      caloppa: true,
      coppa: false,
      appStores: true,
      cookies: false,
    },
    terms: {
      subscriptionsRefunds: true,
      acceptableUse: true,
      intellectualProperty: true,
      liabilityCap: true,
      termination: true,
      disputeArbitration: true,
      forceMajeure: true,
      changesNoticeDays: 30,
    },
  },
  'browser-extension': {
    minimumAge: 13,
    data: {
      accountAuth: false,
      paymentBilling: false,
      analytics: false,
      crashLogs: true,
      offlineDeviceStorage: true,
      fileUploads: 'none',
      emailNewsletter: false,
      userContent: false,
    },
    compliance: {
      gdpr: true,
      hasDpo: false,
      ccpa: false,
      caloppa: false,
      coppa: false,
      appStores: false,
      cookies: false,
    },
    terms: {
      subscriptionsRefunds: false,
      acceptableUse: true,
      intellectualProperty: true,
      liabilityCap: true,
      termination: true,
      disputeArbitration: false,
      forceMajeure: true,
      changesNoticeDays: 14,
    },
  },
  ecommerce: {
    minimumAge: 18,
    data: {
      accountAuth: true,
      paymentBilling: true,
      analytics: true,
      crashLogs: true,
      offlineDeviceStorage: false,
      fileUploads: 'none',
      emailNewsletter: true,
      userContent: false,
    },
    compliance: {
      gdpr: true,
      hasDpo: false,
      ccpa: true,
      caloppa: true,
      coppa: false,
      appStores: false,
      cookies: true,
    },
    terms: {
      subscriptionsRefunds: true,
      acceptableUse: true,
      intellectualProperty: true,
      liabilityCap: true,
      termination: true,
      disputeArbitration: true,
      forceMajeure: true,
      changesNoticeDays: 30,
    },
  },
};

export function createDefaultInput(): PolicyInput {
  const preset = PRODUCT_PRESETS['saas'];
  return {
    docMode: 'combined',
    preset: 'saas',
    productName: 'OrbitNote Workspace',
    legalEntity: 'OrbitNote Labs LLC',
    contactEmail: 'privacy@orbitnote.example',
    websiteUrl: 'https://orbitnote.example',
    effectiveDate: '2026-01-15',
    jurisdiction: 'Delaware, United States',
    minimumAge: preset.minimumAge,
    dpoEmail: '',
    refundWindowDays: 14,
    liabilityMonths: 12,
    data: { ...preset.data },
    compliance: { ...preset.compliance },
    terms: { ...preset.terms },
  };
}

export function applyPreset(current: PolicyInput, presetId: ProductPresetId): PolicyInput {
  const preset = PRODUCT_PRESETS[presetId];
  return {
    ...current,
    preset: presetId,
    minimumAge: preset.minimumAge,
    data: { ...preset.data },
    compliance: { ...preset.compliance },
    terms: { ...preset.terms },
  };
}

export function resolveTemplateLang(lang: string): PolicyLang {
  return lang === 'vi' ? 'vi' : 'en';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > BOUNDS.maxEmail) return false;
  return EMAIL_RE.test(trimmed);
}

export function isValidWebsiteUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > BOUNDS.maxUrl) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return parsed.hostname === 'localhost' || parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isValidIsoDate(value: string): boolean {
  const match = DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function isPlaceholderDomain(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return lower.includes('.example') || lower.includes('yourdomain');
}

export function validatePolicyInput(input: PolicyInput): string[] {
  const errors: string[] = [];
  const productName = input.productName.trim();
  const legalEntity = input.legalEntity.trim();
  const jurisdiction = input.jurisdiction.trim();

  if (!productName || productName.length > BOUNDS.maxProductName) {
    errors.push('errProductName');
  }
  if (!legalEntity || legalEntity.length > BOUNDS.maxLegalEntity) {
    errors.push('errLegalEntity');
  }
  if (!isValidEmail(input.contactEmail)) {
    errors.push('errContactEmail');
  }
  if (!isValidWebsiteUrl(input.websiteUrl)) {
    errors.push('errWebsiteUrl');
  }
  if (!isValidIsoDate(input.effectiveDate)) {
    errors.push('errEffectiveDate');
  }
  if (!jurisdiction || jurisdiction.length > BOUNDS.maxJurisdiction) {
    errors.push('errJurisdiction');
  }
  if (input.compliance.hasDpo && input.dpoEmail.trim() !== '' && !isValidEmail(input.dpoEmail)) {
    errors.push('errDpoEmail');
  }
  if (
    !Number.isInteger(input.terms.changesNoticeDays) ||
    input.terms.changesNoticeDays < BOUNDS.minNoticeDays ||
    input.terms.changesNoticeDays > BOUNDS.maxNoticeDays
  ) {
    errors.push('errNoticeDays');
  }
  if (
    !Number.isInteger(input.refundWindowDays) ||
    input.refundWindowDays < BOUNDS.minRefundDays ||
    input.refundWindowDays > BOUNDS.maxRefundDays
  ) {
    errors.push('errRefundDays');
  }
  if (
    !Number.isInteger(input.liabilityMonths) ||
    input.liabilityMonths < BOUNDS.minLiabilityMonths ||
    input.liabilityMonths > BOUNDS.maxLiabilityMonths
  ) {
    errors.push('errLiabilityMonths');
  }

  return errors;
}

export function computeReadinessChecklist(input: PolicyInput): ReadinessReport {
  const collectsServerData =
    input.data.accountAuth ||
    input.data.paymentBilling ||
    input.data.analytics ||
    input.data.crashLogs ||
    input.data.fileUploads === 'server' ||
    input.data.emailNewsletter ||
    input.data.userContent;

  const hasValidCore =
    input.productName.trim().length > 0 &&
    input.legalEntity.trim().length > 0 &&
    isValidEmail(input.contactEmail);

  const hasHttpsUrl =
    input.websiteUrl.trim().length > 0 &&
    isValidWebsiteUrl(input.websiteUrl) &&
    input.websiteUrl.trim().toLowerCase().startsWith('https://');

  const hasRealContact =
    isValidEmail(input.contactEmail) &&
    !isPlaceholderDomain(input.contactEmail) &&
    !isPlaceholderDomain(input.websiteUrl);

  const hasJurisdictionAndDate =
    input.jurisdiction.trim().length > 0 && isValidIsoDate(input.effectiveDate);

  const dpoReady = !input.compliance.hasDpo || isValidEmail(input.dpoEmail);

  const rightsCoverage =
    !collectsServerData || (input.compliance.gdpr && input.compliance.ccpa);

  const cookieAlignment =
    (!input.data.analytics && !input.compliance.cookies) || input.compliance.cookies;

  const appStoreReady = input.preset !== 'mobile-app' || input.compliance.appStores;

  const ageReviewed =
    input.minimumAge === 13 || input.minimumAge === 16 || input.minimumAge === 18;

  const items: ReadinessItem[] = [
    { id: 'core', labelKey: 'checkCoreIdentity', done: hasValidCore, severity: 'required' },
    { id: 'date', labelKey: 'checkDateJurisdiction', done: hasJurisdictionAndDate, severity: 'required' },
    { id: 'https', labelKey: 'checkHttpsUrl', done: hasHttpsUrl, severity: 'recommended' },
    { id: 'placeholder', labelKey: 'checkRealContact', done: hasRealContact, severity: 'required' },
    { id: 'dpo', labelKey: 'checkDpoEmail', done: dpoReady, severity: 'recommended' },
    { id: 'rights', labelKey: 'checkPrivacyRights', done: rightsCoverage, severity: 'recommended' },
    { id: 'cookies', labelKey: 'checkCookieNotice', done: cookieAlignment, severity: 'recommended' },
    { id: 'stores', labelKey: 'checkAppStoreDisclosure', done: appStoreReady, severity: 'recommended' },
    { id: 'age', labelKey: 'checkAgeRules', done: ageReviewed, severity: 'required' },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const scoreFraction = totalCount > 0 ? completedCount / totalCount : 0;

  return { items, completedCount, totalCount, scoreFraction };
}

function cleanText(value: string): string {
  return value.trim();
}

function sitePhrase(input: PolicyInput, lang: PolicyLang): string {
  const url = cleanText(input.websiteUrl);
  if (!url) {
    return lang === 'vi' ? cleanText(input.productName) : cleanText(input.productName);
  }
  return `${cleanText(input.productName)} (${url})`;
}

function isClientOnlyProfile(input: PolicyInput): boolean {
  return (
    input.data.offlineDeviceStorage &&
    !input.data.accountAuth &&
    !input.data.paymentBilling &&
    !input.data.analytics &&
    !input.data.crashLogs &&
    input.data.fileUploads !== 'server' &&
    !input.data.emailNewsletter &&
    !input.data.userContent
  );
}

function buildPrivacySectionsEn(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const entity = cleanText(input.legalEntity);
  const email = cleanText(input.contactEmail);
  const jurisdiction = cleanText(input.jurisdiction);
  const site = sitePhrase(input, 'en');
  const dpoEmail = cleanText(input.dpoEmail) || email;
  const clientOnly = isClientOnlyProfile(input);

  const sections: PolicySection[] = [];

  sections.push({
    id: 'privacy-overview',
    heading: 'Overview & Data Controller',
    paragraphs: [
      `This Privacy Policy explains how ${entity} ("we", "us", or "our") handles information when you use ${site} (the "Service").`,
      clientOnly
        ? `${name} is designed to run locally in your browser or on your device. By default, we do not operate user accounts, transmit your working files to our servers, or sell personal information.`
        : `We collect only the information described below to operate, secure, and improve ${name}. If you have questions about this policy, contact us at ${email}.`,
    ],
  });

  const dataBullets: string[] = [];
  if (input.data.offlineDeviceStorage) {
    dataBullets.push(
      'Local Storage & Offline Data: Preferences, drafts, or settings stored locally in your browser or device memory that remain under your control.',
    );
  }
  if (input.data.accountAuth) {
    dataBullets.push(
      'Account & Authentication Data: Email address, display name, hashed credentials or OAuth identifiers, and session tokens required to sign you in.',
    );
  }
  if (input.data.paymentBilling) {
    dataBullets.push(
      'Payment & Billing Information: Subscription status, billing address, tax details, and masked payment metadata processed by our payment processor. Full card numbers are never stored on our servers.',
    );
  }
  if (input.data.analytics) {
    dataBullets.push(
      'Usage Analytics: Aggregated interaction events, feature usage, device/browser category, and approximate region to evaluate performance and reliability.',
    );
  }
  if (input.data.crashLogs) {
    dataBullets.push(
      'Crash & Diagnostic Logs: Error stack traces, app version, operating system, and timestamps used strictly to diagnose bugs and prevent outages.',
    );
  }
  if (input.data.fileUploads === 'client') {
    dataBullets.push(
      'Client-Side Files: Files you open or process are handled directly in your device memory. They are not uploaded to our servers.',
    );
  } else if (input.data.fileUploads === 'server') {
    dataBullets.push(
      'Uploaded Files: Files and attachments you choose to upload for processing or cloud storage, retained according to your workspace settings and deletion requests.',
    );
  }
  if (input.data.emailNewsletter) {
    dataBullets.push(
      'Newsletter & Communications: Email address and subscription preferences you provide when opting in to product updates or announcements. You can unsubscribe at any time.',
    );
  }
  if (input.data.userContent) {
    dataBullets.push(
      'User-Generated Content: Notes, posts, comments, or media that you create or share through the Service.',
    );
  }
  if (dataBullets.length === 0) {
    dataBullets.push(
      'No Personal Data Collected: The Service does not intentionally collect, store, or transmit personal data to our servers.',
    );
  }

  sections.push({
    id: 'privacy-data-collected',
    heading: 'Information We Handle',
    paragraphs: [
      clientOnly
        ? 'Based on our privacy-first architecture, the Service handles the following categories locally:'
        : 'Depending on which features you use, we may collect or process the following categories of information:',
    ],
    bullets: dataBullets,
  });

  const useBullets: string[] = [];
  if (input.data.accountAuth || input.data.paymentBilling || input.data.fileUploads === 'server') {
    useBullets.push('Provide core product functionality, authentication, billing, and customer support.');
  } else {
    useBullets.push('Deliver the requested features directly on your device without server-side profiling.');
  }
  if (input.data.crashLogs || input.data.analytics) {
    useBullets.push('Monitor uptime, detect security abuse, fix defects, and improve usability.');
  }
  if (input.data.emailNewsletter) {
    useBullets.push('Send opt-in updates, release notes, and important service notices.');
  }
  useBullets.push('Comply with applicable legal, accounting, and tax obligations.');

  sections.push({
    id: 'privacy-how-used',
    heading: 'How We Use Information',
    paragraphs: ['We use information only for legitimate, documented purposes:'],
    bullets: useBullets,
  });

  if (input.compliance.cookies) {
    sections.push({
      id: 'privacy-cookies',
      heading: 'Cookies, Local Storage & Tracking Technologies',
      paragraphs: [
        `${name} uses essential cookies or local storage keys to preserve your session, security state, and interface preferences.${input.data.analytics ? ' With your consent where required by law, we may also use limited analytics cookies to understand aggregate traffic.' : ''}`,
        'You can clear or block cookies through your browser settings at any time; disabling strictly necessary cookies may affect core sign-in or checkout features.',
      ],
    });
  } else if (input.data.offlineDeviceStorage) {
    sections.push({
      id: 'privacy-cookies',
      heading: 'Cookies & Tracking',
      paragraphs: [
        `${name} does not use advertising cookies or cross-site tracking pixels. Any browser storage used is strictly functional and stays on your device until you clear site data.`,
      ],
    });
  }

  if (input.compliance.gdpr) {
    const legalBases: string[] = [
      'Contract performance (Article 6(1)(b)): Delivering the features you request.',
      'Legitimate interests (Article 6(1)(f)): Keeping the Service secure, reliable, and free from abuse.',
      'Legal obligation (Article 6(1)(c)): Retaining invoices or complying with lawful requests.',
    ];
    if (input.data.emailNewsletter || input.compliance.cookies) {
      legalBases.push('Consent (Article 6(1)(a)): Optional newsletters or non-essential cookies, withdrawable at any time.');
    }

    const gdprParagraphs = [
      'If you reside in the European Economic Area (EEA), the United Kingdom, or Switzerland, you have rights under the GDPR / UK GDPR, including the right to access, rectify, erase, restrict, or port your personal data, and the right to object to certain processing.',
      `To exercise these rights, contact ${email}. You also have the right to lodge a complaint with your local data protection supervisory authority.`,
    ];
    if (input.compliance.hasDpo) {
      gdprParagraphs.push(`Data Protection Officer (DPO) contact: ${dpoEmail}.`);
    }

    sections.push({
      id: 'privacy-gdpr',
      heading: 'GDPR & UK Privacy Rights',
      paragraphs: gdprParagraphs,
      bullets: legalBases,
    });
  }

  if (input.compliance.ccpa) {
    sections.push({
      id: 'privacy-ccpa',
      heading: 'California Privacy Rights (CCPA / CPRA)',
      paragraphs: [
        'California residents may request to know the categories and specific pieces of personal information we collect, request deletion or correction, and opt out of any "sale" or "sharing" of personal information for cross-context behavioral advertising.',
        `We do not sell your personal information for monetary compensation. We will never discriminate against you for exercising your CCPA/CPRA rights. Submit requests to ${email}.`,
      ],
    });
  }

  if (input.compliance.caloppa) {
    sections.push({
      id: 'privacy-caloppa',
      heading: 'CalOPPA & Do Not Track Disclosures',
      paragraphs: [
        'In accordance with the California Online Privacy Protection Act (CalOPPA), our Privacy Policy link is clearly labeled and accessible from our primary navigation or footer.',
        `We honor standard privacy signals where technically feasible and notify users of material policy updates by updating the effective date above${input.data.accountAuth || input.data.emailNewsletter ? ' and emailing registered subscribers when changes are significant' : ''}.`,
      ],
    });
  }

  if (input.compliance.appStores) {
    sections.push({
      id: 'privacy-app-stores',
      heading: 'Mobile App Permissions & Account Deletion (App Store / Google Play)',
      paragraphs: [
        `If you install ${name} from the Apple App Store or Google Play, the app requests only the device permissions needed for the features you invoke (such as notifications or file selection). You can revoke permissions at any time in your operating system settings.`,
        `Account & Data Deletion: ${input.data.accountAuth ? `You may delete your account and associated personal data directly inside the app settings or by emailing ${email} with your account email. Verified requests are processed within 30 days unless retention is legally required.` : `${name} does not require an account; uninstalling the app clears local device data stored inside the app sandbox.`}`,
      ],
    });
  }

  if (input.compliance.coppa || input.minimumAge >= 13) {
    sections.push({
      id: 'privacy-children',
      heading: input.compliance.coppa
        ? "Children's Privacy (COPPA)"
        : 'Minimum Age & Children Privacy',
      paragraphs: [
        input.compliance.coppa
          ? `${name} is not directed to children under 13 years of age, and we do not knowingly collect personal information from children under 13 without verifiable parental consent. If you believe a child has submitted personal data, contact ${email} so we can promptly delete it.`
          : `${name} is intended only for individuals who are at least ${input.minimumAge} years old. If we learn that we have collected personal information from someone under ${input.minimumAge} without proper authorization, we will delete it promptly upon notice at ${email}.`,
      ],
    });
  }

  sections.push({
    id: 'privacy-retention-security',
    heading: 'Data Retention, Security & International Transfers',
    paragraphs: [
      clientOnly
        ? `Because ${name} processes data locally on your device, retention is controlled by you when you save, export, or clear your browser/device storage. We serve the app over encrypted HTTPS connections.`
        : `We retain personal data only as long as necessary to provide the Service, resolve disputes, enforce agreements, and comply with tax or legal obligations. We apply reasonable technical and organizational safeguards including TLS encryption in transit and role-based access controls.`,
      `Primary operations are governed under the laws of ${jurisdiction}. Where data is transferred across borders, we rely on recognized safeguards such as Standard Contractual Clauses where required.`,
    ],
  });

  sections.push({
    id: 'privacy-contact',
    heading: 'Policy Updates & Contact Information',
    paragraphs: [
      `We may revise this Privacy Policy from time to time. Material changes will be posted at this page with an updated effective date${input.terms.changesNoticeDays > 0 ? ` at least ${input.terms.changesNoticeDays} days before taking effect where required` : ''}.`,
      `Questions, data requests, or complaints may be sent to ${entity} at ${email}.`,
    ],
  });

  return sections;
}

function buildTermsSectionsEn(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const entity = cleanText(input.legalEntity);
  const email = cleanText(input.contactEmail);
  const jurisdiction = cleanText(input.jurisdiction);
  const site = sitePhrase(input, 'en');

  const sections: PolicySection[] = [
    {
      id: 'terms-acceptance',
      heading: 'Acceptance of Terms & Eligibility',
      paragraphs: [
        `These Terms of Service ("Terms") govern your access to and use of ${site}, provided by ${entity}. By accessing or using the Service, you agree to be bound by these Terms.`,
        `You must be at least ${input.minimumAge} years old and legally able to enter into a binding agreement to use ${name}.`,
      ],
    },
  ];

  if (input.data.accountAuth) {
    sections.push({
      id: 'terms-accounts',
      heading: 'Accounts & Security',
      paragraphs: [
        'You agree to provide accurate registration information, keep your credentials confidential, and notify us promptly of any unauthorized access.',
        `You are responsible for activity that occurs under your account. Contact ${email} immediately if you suspect a compromise.`,
      ],
    });
  }

  if (input.terms.subscriptionsRefunds) {
    sections.push({
      id: 'terms-billing',
      heading: 'Subscriptions, Renewals & Refunds',
      paragraphs: [
        `Paid plans or digital purchases for ${name} are billed at the price and cadence displayed at checkout. Auto-renewing subscriptions renew automatically unless canceled before the end of the current billing period.`,
        input.refundWindowDays > 0
          ? `Refunds: Except where prohibited by law, eligible first-time direct purchases may be requested within ${input.refundWindowDays} days of purchase by contacting ${email}. Purchases made through the Apple App Store or Google Play are governed by each store's refund process.`
          : `Refunds: Fees are generally non-refundable except where required by applicable consumer law. Purchases made through the Apple App Store or Google Play are governed by each store's refund process.`,
      ],
    });
  }

  if (input.terms.acceptableUse) {
    sections.push({
      id: 'terms-acceptable-use',
      heading: 'Acceptable Use',
      paragraphs: ['When using the Service, you agree not to:'],
      bullets: [
        'Violate any applicable law, regulation, or third-party intellectual property or privacy right.',
        'Attempt to bypass security measures, scrape at abusive rates, or disrupt service availability.',
        'Upload or distribute malware, phishing pages, or unlawful harmful content.',
        'Resell, sublicense, or impersonate another person or organization without authorization.',
      ],
    });
  }

  if (input.terms.intellectualProperty) {
    sections.push({
      id: 'terms-ip',
      heading: 'Intellectual Property & Your Content',
      paragraphs: [
        `${entity} retains all rights, title, and interest in ${name}, including software, design, branding, and documentation, excluding third-party open-source components and your own content.`,
        input.data.userContent || input.data.fileUploads !== 'none'
          ? 'You retain ownership of the content and files you submit. Where server processing is required, you grant us a limited, non-exclusive license solely to host, process, and display that content to provide the Service to you.'
          : 'Any outputs you generate locally using the Service remain yours to use, subject to your compliance with these Terms and applicable law.',
      ],
    });
  }

  sections.push({
    id: 'terms-disclaimer',
    heading: 'Warranties & Service Availability',
    paragraphs: [
      `${name} is provided on an "as is" and "as available" basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, and non-infringement.`,
      'We do not guarantee uninterrupted, error-free operation and recommend maintaining backups of important data.',
    ],
  });

  if (input.terms.liabilityCap) {
    sections.push({
      id: 'terms-liability',
      heading: 'Limitation of Liability',
      paragraphs: [
        `To the maximum extent permitted by law, ${entity} will not be liable for indirect, incidental, special, consequential, or punitive damages, including lost profits, data loss, or business interruption.`,
        `Our aggregate liability arising out of or relating to the Service will not exceed the greater of (a) the total fees you actually paid to us for the Service during the ${input.liabilityMonths} months preceding the claim, or (b) USD $50 (or equivalent local currency). Nothing in these Terms excludes liability that cannot be excluded under applicable law.`,
      ],
    });
  }

  if (input.terms.termination) {
    sections.push({
      id: 'terms-termination',
      heading: 'Suspension & Termination',
      paragraphs: [
        'You may stop using the Service at any time. We may suspend or terminate access if you materially breach these Terms, create security risk, or if required by law.',
        'Upon termination, provisions regarding intellectual property, disclaimers, liability limits, and governing law continue to apply.',
      ],
    });
  }

  if (input.terms.forceMajeure) {
    sections.push({
      id: 'terms-force-majeure',
      heading: 'Force Majeure',
      paragraphs: [
        `Neither party is liable for delays or failures caused by events beyond reasonable control, such as natural disasters, war, civil unrest, power or internet outages, or government actions.`,
      ],
    });
  }

  const governingParagraphs = [
    `These Terms are governed by the laws of ${jurisdiction}, without regard to conflict-of-law principles.`,
  ];
  if (input.terms.disputeArbitration) {
    governingParagraphs.push(
      `Before initiating formal proceedings, both parties agree to attempt good-faith informal resolution by sending written notice to ${email}. Where permitted by law, unresolved disputes may be referred to binding arbitration or the competent courts located in ${jurisdiction}, except that either party may seek injunctive relief or bring qualifying claims in small claims court.`,
    );
  }

  sections.push({
    id: 'terms-governing-law',
    heading: input.terms.disputeArbitration
      ? 'Governing Law & Dispute Resolution'
      : 'Governing Law',
    paragraphs: governingParagraphs,
  });

  sections.push({
    id: 'terms-changes',
    heading: 'Changes to These Terms & Contact',
    paragraphs: [
      input.terms.changesNoticeDays > 0
        ? `We may update these Terms periodically. For material changes, we will provide at least ${input.terms.changesNoticeDays} days notice via this page or email before the updated Terms take effect. Continued use after the effective date constitutes acceptance.`
        : 'We may update these Terms periodically by posting the revised version with an updated effective date. Continued use after the effective date constitutes acceptance.',
      `Legal notices and questions regarding these Terms may be sent to ${entity} at ${email}.`,
    ],
  });

  return sections;
}

function buildCookieSectionsEn(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const email = cleanText(input.contactEmail);
  const clientOnly = isClientOnlyProfile(input);

  const items: string[] = [
    'Strictly Necessary (Always On): Session tokens, security nonces, theme preference, and language choice required for the app to function.',
  ];
  if (input.data.offlineDeviceStorage) {
    items.push('Local Storage (Device Only): Drafts and configuration values kept locally in your browser without server transmission.');
  }
  if (input.data.analytics || input.compliance.cookies) {
    items.push(
      input.data.analytics
        ? 'Analytics (Optional): Aggregate usage metrics to help improve speed and reliability. Disabled until consent where required.'
        : 'Preferences (Optional): Remembers non-essential display settings across visits.',
    );
  }

  return [
    {
      id: 'cookie-banner',
      heading: 'Short Banner Copy',
      paragraphs: [
        clientOnly && !input.compliance.cookies
          ? `${name} runs locally in your browser and uses only essential device storage to remember your preferences. We do not use advertising or cross-site tracking cookies.`
          : `${name} uses essential cookies${input.data.analytics ? ' and optional analytics' : ''} to keep the site reliable and remember your settings. Choose "Accept All" or "Essential Only" at any time.`,
      ],
    },
    {
      id: 'cookie-categories',
      heading: 'Storage & Cookie Categories',
      paragraphs: ['Include this summary inside your cookie preferences modal or settings drawer:'],
      bullets: items,
    },
    {
      id: 'cookie-controls',
      heading: 'Recommended Banner Buttons & Controls',
      paragraphs: [
        `Pair the banner with equal-weight "Accept All", "Essential Only", and "Manage Preferences" buttons. Provide a persistent footer link to reopen preferences and direct questions to ${email}.`,
      ],
    },
  ];
}

function buildPrivacySectionsVi(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const entity = cleanText(input.legalEntity);
  const email = cleanText(input.contactEmail);
  const jurisdiction = cleanText(input.jurisdiction);
  const site = sitePhrase(input, 'vi');
  const dpoEmail = cleanText(input.dpoEmail) || email;
  const clientOnly = isClientOnlyProfile(input);

  const sections: PolicySection[] = [];

  sections.push({
    id: 'privacy-overview',
    heading: 'Tổng quan & Đơn vị kiểm soát dữ liệu',
    paragraphs: [
      `Chính sách Bảo mật này giải thích cách ${entity} ("chúng tôi") xử lý thông tin khi bạn sử dụng ${site} ("Dịch vụ").`,
      clientOnly
        ? `${name} được thiết kế để chạy cục bộ ngay trên trình duyệt hoặc thiết bị của bạn. Theo mặc định, chúng tôi không tạo tài khoản người dùng, không tải tệp làm việc lên máy chủ và không bán dữ liệu cá nhân.`
        : `Chúng tôi chỉ thu thập các thông tin cần thiết được nêu dưới đây nhằm vận hành, bảo mật và cải thiện ${name}. Mọi thắc mắc xin liên hệ qua ${email}.`,
    ],
  });

  const dataBullets: string[] = [];
  if (input.data.offlineDeviceStorage) {
    dataBullets.push(
      'Lưu trữ cục bộ & ngoại tuyến: Tùy chọn, bản nháp hoặc cài đặt được lưu trong trình duyệt/thiết bị và hoàn toàn do bạn kiểm soát.',
    );
  }
  if (input.data.accountAuth) {
    dataBullets.push(
      'Dữ liệu tài khoản & xác thực: Địa chỉ email, tên hiển thị, thông tin đăng nhập đã mã hóa/băm hoặc định danh OAuth và mã phiên đăng nhập.',
    );
  }
  if (input.data.paymentBilling) {
    dataBullets.push(
      'Thông tin thanh toán & hóa đơn: Trạng thái gói cước, thông tin xuất hóa đơn, thuế và dữ liệu thanh toán đã che giấu do cổng thanh toán xử lý. Chúng tôi không lưu số thẻ đầy đủ.',
    );
  }
  if (input.data.analytics) {
    dataBullets.push(
      'Phân tích sử dụng: Sự kiện tương tác tổng hợp, tính năng hay dùng, loại trình duyệt/thiết bị và khu vực gần đúng để đánh giá hiệu năng.',
    );
  }
  if (input.data.crashLogs) {
    dataBullets.push(
      'Nhật ký lỗi & chẩn đoán: Thông tin lỗi kỹ thuật, phiên bản ứng dụng, hệ điều hành và thời gian nhằm khắc phục sự cố.',
    );
  }
  if (input.data.fileUploads === 'client') {
    dataBullets.push(
      'Tệp xử lý phía client: Tệp bạn mở hoặc xử lý chỉ nằm trong bộ nhớ thiết bị và không được tải lên máy chủ của chúng tôi.',
    );
  } else if (input.data.fileUploads === 'server') {
    dataBullets.push(
      'Tệp tải lên: Tệp và tài liệu bạn chủ động tải lên để xử lý hoặc lưu trữ đám mây, được giữ theo cài đặt không gian làm việc và yêu cầu xóa của bạn.',
    );
  }
  if (input.data.emailNewsletter) {
    dataBullets.push(
      'Bản tin & thông báo: Email và tùy chọn đăng ký khi bạn đồng ý nhận tin cập nhật sản phẩm. Bạn có thể hủy đăng ký bất kỳ lúc nào.',
    );
  }
  if (input.data.userContent) {
    dataBullets.push(
      'Nội dung do người dùng tạo: Ghi chú, bài viết, bình luận hoặc tệp phương tiện bạn tạo hoặc chia sẻ qua Dịch vụ.',
    );
  }
  if (dataBullets.length === 0) {
    dataBullets.push(
      'Không thu thập dữ liệu cá nhân: Dịch vụ không chủ ý thu thập, lưu trữ hay gửi dữ liệu cá nhân lên máy chủ.',
    );
  }

  sections.push({
    id: 'privacy-data-collected',
    heading: 'Thông tin chúng tôi xử lý',
    paragraphs: [
      clientOnly
        ? 'Theo kiến trúc ưu tiên quyền riêng tư, Dịch vụ chỉ xử lý các hạng mục sau ngay trên thiết bị:'
        : 'Tùy theo tính năng bạn sử dụng, chúng tôi có thể thu thập hoặc xử lý các nhóm thông tin sau:',
    ],
    bullets: dataBullets,
  });

  const useBullets: string[] = [];
  if (input.data.accountAuth || input.data.paymentBilling || input.data.fileUploads === 'server') {
    useBullets.push('Cung cấp tính năng cốt lõi, xác thực tài khoản, thanh toán và hỗ trợ khách hàng.');
  } else {
    useBullets.push('Cung cấp tính năng ngay trên thiết bị mà không lập hồ sơ theo dõi phía máy chủ.');
  }
  if (input.data.crashLogs || input.data.analytics) {
    useBullets.push('Theo dõi độ ổn định, ngăn chặn lạm dụng, sửa lỗi và cải thiện trải nghiệm.');
  }
  if (input.data.emailNewsletter) {
    useBullets.push('Gửi bản tin, ghi chú phát hành và thông báo quan trọng khi bạn đã đồng ý.');
  }
  useBullets.push('Tuân thủ các nghĩa vụ pháp lý, kế toán và thuế hiện hành.');

  sections.push({
    id: 'privacy-how-used',
    heading: 'Mục đích sử dụng thông tin',
    paragraphs: ['Chúng tôi chỉ sử dụng thông tin cho các mục đích hợp pháp và rõ ràng:'],
    bullets: useBullets,
  });

  if (input.compliance.cookies) {
    sections.push({
      id: 'privacy-cookies',
      heading: 'Cookie, bộ nhớ cục bộ & công nghệ theo dõi',
      paragraphs: [
        `${name} sử dụng cookie thiết yếu hoặc bộ nhớ cục bộ để duy trì phiên làm việc, bảo mật và tùy chọn giao diện.${input.data.analytics ? ' Khi được bạn đồng ý theo quy định pháp luật, chúng tôi có thể dùng cookie phân tích giới hạn để đo lường lưu lượng tổng hợp.' : ''}`,
        'Bạn có thể xóa hoặc chặn cookie trong cài đặt trình duyệt bất kỳ lúc nào; việc tắt cookie thiết yếu có thể ảnh hưởng tới chức năng đăng nhập hoặc thanh toán.',
      ],
    });
  } else if (input.data.offlineDeviceStorage) {
    sections.push({
      id: 'privacy-cookies',
      heading: 'Cookie & theo dõi',
      paragraphs: [
        `${name} không sử dụng cookie quảng cáo hay mã theo dõi liên trang. Dữ liệu trình duyệt (nếu có) chỉ phục vụ chức năng cốt lõi và nằm tại thiết bị của bạn.`,
      ],
    });
  }

  if (input.compliance.gdpr) {
    const legalBases: string[] = [
      'Thực hiện hợp đồng (Điều 6(1)(b)): Cung cấp tính năng theo yêu cầu của bạn.',
      'Lợi ích hợp pháp (Điều 6(1)(f)): Duy trì bảo mật, ổn định và phòng chống gian lận.',
      'Nghĩa vụ pháp lý (Điều 6(1)(c)): Lưu chứng từ hóa đơn hoặc đáp ứng yêu cầu hợp pháp.',
    ];
    if (input.data.emailNewsletter || input.compliance.cookies) {
      legalBases.push('Sự đồng ý (Điều 6(1)(a)): Bản tin tùy chọn hoặc cookie không thiết yếu, có thể rút lại bất cứ lúc nào.');
    }

    const gdprParagraphs = [
      'Nếu bạn cư trú tại Khu vực Kinh tế Châu Âu (EEA), Vương quốc Anh hoặc Thụy Sĩ, bạn có các quyền theo GDPR / UK GDPR bao gồm quyền truy cập, chỉnh sửa, xóa, hạn chế, di chuyển dữ liệu cá nhân và phản đối một số hoạt động xử lý.',
      `Để thực hiện các quyền này, vui lòng liên hệ ${email}. Bạn cũng có quyền gửi khiếu nại tới cơ quan bảo vệ dữ liệu tại nơi cư trú.`,
    ];
    if (input.compliance.hasDpo) {
      gdprParagraphs.push(`Liên hệ Cán bộ Bảo vệ Dữ liệu (DPO): ${dpoEmail}.`);
    }

    sections.push({
      id: 'privacy-gdpr',
      heading: 'Quyền bảo mật theo GDPR & UK GDPR',
      paragraphs: gdprParagraphs,
      bullets: legalBases,
    });
  }

  if (input.compliance.ccpa) {
    sections.push({
      id: 'privacy-ccpa',
      heading: 'Quyền riêng tư tại California (CCPA / CPRA)',
      paragraphs: [
        'Cư dân California có quyền yêu cầu biết các nhóm và chi tiết thông tin cá nhân chúng tôi thu thập, yêu cầu xóa/chỉnh sửa, và từ chối mọi hoạt động "bán" hoặc "chia sẻ" dữ liệu cho quảng cáo hành vi chéo.',
        `Chúng tôi không bán thông tin cá nhân để thu lợi tài chính và không phân biệt đối xử khi bạn thực hiện quyền CCPA/CPRA. Vui lòng gửi yêu cầu tới ${email}.`,
      ],
    });
  }

  if (input.compliance.caloppa) {
    sections.push({
      id: 'privacy-caloppa',
      heading: 'Công bố CalOPPA & tín hiệu Do Not Track',
      paragraphs: [
        'Theo Đạo luật Bảo vệ Quyền riêng tư Trực tuyến California (CalOPPA), liên kết tới Chính sách Bảo mật luôn hiển thị rõ ràng ở thanh điều hướng hoặc chân trang.',
        `Chúng tôi tôn trọng các tín hiệu quyền riêng tư tiêu chuẩn trong phạm vi khả thi về kỹ thuật và thông báo cập nhật thông qua ngày hiệu lực mới ở đầu trang${input.data.accountAuth || input.data.emailNewsletter ? ' cũng như email tới người dùng đã đăng ký khi có thay đổi quan trọng' : ''}.`,
      ],
    });
  }

  if (input.compliance.appStores) {
    sections.push({
      id: 'privacy-app-stores',
      heading: 'Quyền ứng dụng di động & Xóa tài khoản (App Store / Google Play)',
      paragraphs: [
        `Khi cài đặt ${name} từ Apple App Store hoặc Google Play, ứng dụng chỉ yêu cầu quyền thiết bị cần thiết cho tính năng bạn sử dụng (ví dụ: thông báo hoặc chọn tệp). Bạn có thể thu hồi quyền bất kỳ lúc nào trong phần cài đặt hệ điều hành.`,
        `Xóa tài khoản & dữ liệu: ${input.data.accountAuth ? `Bạn có thể xóa tài khoản và dữ liệu cá nhân trực tiếp trong cài đặt ứng dụng hoặc gửi email tới ${email} từ email đăng ký. Yêu cầu hợp lệ sẽ được xử lý trong vòng 30 ngày trừ khi pháp luật yêu cầu lưu giữ.` : `${name} không yêu cầu tài khoản; việc gỡ cài đặt ứng dụng sẽ xóa dữ liệu cục bộ lưu trong vùng nhớ ứng dụng.`}`,
      ],
    });
  }

  if (input.compliance.coppa || input.minimumAge >= 13) {
    sections.push({
      id: 'privacy-children',
      heading: input.compliance.coppa
        ? 'Quyền riêng tư của trẻ em (COPPA)'
        : 'Độ tuổi tối thiểu & quyền riêng tư trẻ em',
      paragraphs: [
        input.compliance.coppa
          ? `${name} không hướng tới trẻ em dưới 13 tuổi và chúng tôi không chủ ý thu thập dữ liệu cá nhân của trẻ em dưới 13 tuổi nếu không có sự đồng ý xác thực từ phụ huynh. Nếu phát hiện dữ liệu của trẻ, vui lòng liên hệ ${email} để chúng tôi xóa kịp thời.`
          : `${name} chỉ dành cho người dùng từ ${input.minimumAge} tuổi trở lên. Nếu phát hiện đã thu thập thông tin của người chưa đủ ${input.minimumAge} tuổi mà chưa có sự cho phép hợp lệ, chúng tôi sẽ xóa nhanh chóng khi nhận thông báo qua ${email}.`,
      ],
    });
  }

  sections.push({
    id: 'privacy-retention-security',
    heading: 'Lưu trữ, bảo mật & chuyển giao dữ liệu quốc tế',
    paragraphs: [
      clientOnly
        ? `Vì ${name} xử lý dữ liệu ngay trên thiết bị, thời gian lưu trữ do chính bạn quyết định khi lưu, xuất hoặc xóa dữ liệu trình duyệt. Ứng dụng được phân phối qua kết nối mã hóa HTTPS.`
        : `Chúng tôi chỉ lưu dữ liệu trong thời gian cần thiết để cung cấp Dịch vụ, giải quyết tranh chấp và tuân thủ nghĩa vụ thuế/pháp lý. Chúng tôi áp dụng các biện pháp kỹ thuật và tổ chức hợp lý như mã hóa TLS khi truyền tải và kiểm soát truy cập theo vai trò.`,
      `Hoạt động chính chịu sự điều chỉnh của pháp luật ${jurisdiction}. Khi có chuyển dữ liệu xuyên biên giới, chúng tôi áp dụng cơ chế bảo vệ phù hợp như Điều khoản Hợp đồng Tiêu chuẩn khi cần thiết.`,
    ],
  });

  sections.push({
    id: 'privacy-contact',
    heading: 'Cập nhật chính sách & thông tin liên hệ',
    paragraphs: [
      `Chúng tôi có thể cập nhật Chính sách Bảo mật định kỳ. Các thay đổi đáng kể sẽ được đăng tại trang này với ngày hiệu lực mới${input.terms.changesNoticeDays > 0 ? ` tối thiểu ${input.terms.changesNoticeDays} ngày trước khi áp dụng khi pháp luật yêu cầu` : ''}.`,
      `Mọi câu hỏi, yêu cầu dữ liệu hoặc khiếu nại vui lòng gửi tới ${entity} qua địa chỉ ${email}.`,
    ],
  });

  return sections;
}

function buildTermsSectionsVi(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const entity = cleanText(input.legalEntity);
  const email = cleanText(input.contactEmail);
  const jurisdiction = cleanText(input.jurisdiction);
  const site = sitePhrase(input, 'vi');

  const sections: PolicySection[] = [
    {
      id: 'terms-acceptance',
      heading: 'Chấp nhận điều khoản & điều kiện tham gia',
      paragraphs: [
        `Các Điều khoản Dịch vụ này ("Điều khoản") quy định việc bạn truy cập và sử dụng ${site}, do ${entity} cung cấp. Khi sử dụng Dịch vụ, bạn đồng ý tuân thủ các Điều khoản này.`,
        `Bạn phải đủ từ ${input.minimumAge} tuổi trở lên và có đủ năng lực hành vi để giao kết thỏa thuận hợp pháp khi sử dụng ${name}.`,
      ],
    },
  ];

  if (input.data.accountAuth) {
    sections.push({
      id: 'terms-accounts',
      heading: 'Tài khoản & bảo mật đăng nhập',
      paragraphs: [
        'Bạn đồng ý cung cấp thông tin đăng ký chính xác, giữ bí mật thông tin đăng nhập và báo ngay cho chúng tôi khi có truy cập trái phép.',
        `Bạn chịu trách nhiệm đối với mọi hoạt động diễn ra dưới tài khoản của mình. Hãy liên hệ ${email} ngay nếu nghi ngờ tài khoản bị xâm phạm.`,
      ],
    });
  }

  if (input.terms.subscriptionsRefunds) {
    sections.push({
      id: 'terms-billing',
      heading: 'Gói thuê bao, gia hạn & hoàn tiền',
      paragraphs: [
        `Các gói trả phí hoặc sản phẩm số của ${name} được tính phí theo mức giá và chu kỳ hiển thị lúc thanh toán. Gói tự động gia hạn sẽ tiếp tục gia hạn trừ khi bạn hủy trước khi kỳ hiện tại kết thúc.`,
        input.refundWindowDays > 0
          ? `Hoàn tiền: Trừ khi pháp luật quy định khác, giao dịch mua trực tiếp lần đầu đủ điều kiện có thể yêu cầu hoàn tiền trong vòng ${input.refundWindowDays} ngày bằng cách liên hệ ${email}. Giao dịch qua Apple App Store hoặc Google Play tuân theo quy trình hoàn tiền của từng cửa hàng.`
          : `Hoàn tiền: Các khoản phí nói chung không hoàn lại trừ khi luật bảo vệ người tiêu dùng bắt buộc. Giao dịch qua Apple App Store hoặc Google Play tuân theo chính sách của từng cửa hàng.`,
      ],
    });
  }

  if (input.terms.acceptableUse) {
    sections.push({
      id: 'terms-acceptable-use',
      heading: 'Quy tắc sử dụng chấp nhận được',
      paragraphs: ['Khi sử dụng Dịch vụ, bạn đồng ý không thực hiện các hành vi sau:'],
      bullets: [
        'Vi phạm pháp luật hiện hành hoặc quyền sở hữu trí tuệ, quyền riêng tư của bên thứ ba.',
        'Cố gắng vượt qua cơ chế bảo mật, thu thập dữ liệu quá mức hoặc gây gián đoạn hệ thống.',
        'Tải lên hoặc phát tán mã độc, lừa đảo hoặc nội dung bất hợp pháp gây hại.',
        'Bán lại, cấp phép lại hoặc mạo danh cá nhân/tổ chức khác khi chưa được phép.',
      ],
    });
  }

  if (input.terms.intellectualProperty) {
    sections.push({
      id: 'terms-ip',
      heading: 'Sở hữu trí tuệ & nội dung của bạn',
      paragraphs: [
        `${entity} giữ toàn bộ quyền sở hữu trí tuệ đối với ${name}, bao gồm phần mềm, thiết kế, thương hiệu và tài liệu (ngoại trừ thành phần mã nguồn mở của bên thứ ba và nội dung của bạn).`,
        input.data.userContent || input.data.fileUploads !== 'none'
          ? 'Bạn vẫn là chủ sở hữu đối với nội dung và tệp mình gửi lên. Nếu cần xử lý trên máy chủ, bạn cấp cho chúng tôi quyền giới hạn, không độc quyền chỉ để lưu trữ, xử lý và hiển thị nội dung nhằm cung cấp Dịch vụ cho bạn.'
          : 'Kết quả do bạn tạo ra cục bộ bằng Dịch vụ thuộc quyền sử dụng của bạn, miễn là tuân thủ các Điều khoản này và pháp luật hiện hành.',
      ],
    });
  }

  sections.push({
    id: 'terms-disclaimer',
    heading: 'Tuyên bố miễn trừ bảo đảm',
    paragraphs: [
      `${name} được cung cấp theo nguyên trạng ("as is") và theo khả năng sẵn có ("as available"), không kèm bất kỳ bảo đảm rõ ràng hay ngụ ý nào về tính thương mại, sự phù hợp cho mục đích cụ thể hoặc không vi phạm quyền.`,
      'Chúng tôi không cam kết dịch vụ vận hành liên tục không gián đoạn và khuyến nghị bạn luôn sao lưu dữ liệu quan trọng.',
    ],
  });

  if (input.terms.liabilityCap) {
    sections.push({
      id: 'terms-liability',
      heading: 'Giới hạn trách nhiệm',
      paragraphs: [
        `Trong phạm vi tối đa pháp luật cho phép, ${entity} không chịu trách nhiệm đối với các thiệt hại gián tiếp, ngẫu nhiên, đặc biệt hoặc mang tính hệ quả, bao gồm mất lợi nhuận, mất dữ liệu hay gián đoạn kinh doanh.`,
        `Tổng trách nhiệm tối đa của chúng tôi phát sinh từ Dịch vụ không vượt quá mức lớn hơn giữa (a) tổng phí bạn thực tế đã thanh toán cho Dịch vụ trong ${input.liabilityMonths} tháng gần nhất trước khi phát sinh khiếu nại, hoặc (b) 50 USD (hoặc giá trị tương đương bằng nội tệ). Không nội dung nào loại trừ trách nhiệm mà pháp luật cấm miễn trừ.`,
      ],
    });
  }

  if (input.terms.termination) {
    sections.push({
      id: 'terms-termination',
      heading: 'Tạm ngừng & chấm dứt sử dụng',
      paragraphs: [
        'Bạn có thể ngừng sử dụng Dịch vụ bất cứ lúc nào. Chúng tôi có thể tạm ngừng hoặc chấm dứt quyền truy cập nếu bạn vi phạm nghiêm trọng Điều khoản, gây rủi ro bảo mật hoặc khi pháp luật yêu cầu.',
        'Sau khi chấm dứt, các quy định về sở hữu trí tuệ, miễn trừ bảo đảm, giới hạn trách nhiệm và luật áp dụng vẫn tiếp tục có hiệu lực.',
      ],
    });
  }

  if (input.terms.forceMajeure) {
    sections.push({
      id: 'terms-force-majeure',
      heading: 'Sự kiện bất khả kháng',
      paragraphs: [
        'Không bên nào chịu trách nhiệm đối với việc chậm trễ hoặc không thực hiện nghĩa vụ do nguyên nhân ngoài tầm kiểm soát hợp lý như thiên tai, chiến tranh, mất điện/mạng diện rộng hoặc hành động của cơ quan nhà nước.',
      ],
    });
  }

  const governingParagraphs = [
    `Các Điều khoản này chịu sự điều chỉnh của pháp luật ${jurisdiction}, không xét đến quy tắc xung đột pháp luật.`,
  ];
  if (input.terms.disputeArbitration) {
    governingParagraphs.push(
      `Trước khi khởi kiện chính thức, hai bên đồng ý thương lượng thiện chí bằng thông báo gửi tới ${email}. Trong phạm vi pháp luật cho phép, tranh chấp chưa giải quyết được có thể được đưa ra trọng tài ràng buộc hoặc tòa án có thẩm quyền tại ${jurisdiction}, ngoại trừ quyền yêu cầu biện pháp khẩn cấp hoặc khiếu nại giá trị nhỏ.`,
    );
  }

  sections.push({
    id: 'terms-governing-law',
    heading: input.terms.disputeArbitration
      ? 'Luật áp dụng & giải quyết tranh chấp'
      : 'Luật áp dụng',
    paragraphs: governingParagraphs,
  });

  sections.push({
    id: 'terms-changes',
    heading: 'Thay đổi điều khoản & liên hệ',
    paragraphs: [
      input.terms.changesNoticeDays > 0
        ? `Chúng tôi có thể sửa đổi các Điều khoản này định kỳ. Đối với thay đổi lớn, chúng tôi sẽ thông báo trước tối thiểu ${input.terms.changesNoticeDays} ngày qua trang này hoặc email trước khi có hiệu lực. Việc tiếp tục sử dụng đồng nghĩa với chấp nhận phiên bản mới.`
        : 'Chúng tôi có thể sửa đổi các Điều khoản định kỳ bằng cách cập nhật ngày hiệu lực mới trên trang này. Việc tiếp tục sử dụng sau ngày hiệu lực đồng nghĩa với chấp nhận.',
      `Thông báo pháp lý và thắc mắc xin gửi tới ${entity} qua địa chỉ ${email}.`,
    ],
  });

  return sections;
}

function buildCookieSectionsVi(input: PolicyInput): PolicySection[] {
  const name = cleanText(input.productName);
  const email = cleanText(input.contactEmail);
  const clientOnly = isClientOnlyProfile(input);

  const items: string[] = [
    'Thiết yếu (Luôn bật): Mã phiên, khóa bảo mật, giao diện sáng/tối và ngôn ngữ cần thiết để ứng dụng hoạt động.',
  ];
  if (input.data.offlineDeviceStorage) {
    items.push('Bộ nhớ cục bộ (Chỉ trên thiết bị): Bản nháp và cấu hình được giữ trong trình duyệt mà không gửi lên máy chủ.');
  }
  if (input.data.analytics || input.compliance.cookies) {
    items.push(
      input.data.analytics
        ? 'Phân tích (Tùy chọn): Số liệu tổng hợp giúp cải thiện tốc độ và độ ổn định. Tắt cho tới khi bạn đồng ý khi luật yêu cầu.'
        : 'Tùy chọn giao diện (Tùy chọn): Ghi nhớ các thiết lập hiển thị không bắt buộc giữa các lần truy cập.',
    );
  }

  return [
    {
      id: 'cookie-banner',
      heading: 'Nội dung banner ngắn gọn',
      paragraphs: [
        clientOnly && !input.compliance.cookies
          ? `${name} chạy cục bộ ngay trên trình duyệt và chỉ dùng bộ nhớ thiết yếu trên thiết bị để lưu tùy chọn của bạn. Chúng tôi không dùng cookie quảng cáo hay theo dõi liên trang.`
          : `${name} sử dụng cookie thiết yếu${input.data.analytics ? ' và công cụ phân tích tùy chọn' : ''} để giữ dịch vụ ổn định và ghi nhớ cài đặt của bạn. Bạn có thể chọn "Chấp nhận tất cả" hoặc "Chỉ thiết yếu" bất kỳ lúc nào.`,
      ],
    },
    {
      id: 'cookie-categories',
      heading: 'Nhóm cookie & bộ nhớ cục bộ',
      paragraphs: ['Nên đưa danh sách này vào hộp thoại cài đặt cookie:'],
      bullets: items,
    },
    {
      id: 'cookie-controls',
      heading: 'Gợi ý nút điều khiển trên banner',
      paragraphs: [
        `Đặt các nút "Chấp nhận tất cả", "Chỉ thiết yếu" và "Tùy chỉnh" với mức nổi bật ngang nhau. Giữ liên kết mở lại tùy chọn ở chân trang và tiếp nhận thắc mắc qua ${email}.`,
      ],
    },
  ];
}

export function buildPolicyDocument(input: PolicyInput, lang: PolicyLang): PolicyDocument {
  const name = cleanText(input.productName) || (lang === 'vi' ? 'Sản phẩm của bạn' : 'Your Product');
  const entity = cleanText(input.legalEntity) || (lang === 'vi' ? 'Đơn vị vận hành' : 'Your Legal Entity');
  const isVi = lang === 'vi';

  const noticeBanner = isVi
    ? 'Lưu ý: Mẫu tài liệu tham khảo này không phải tư vấn pháp lý. Vui lòng rà soát cùng luật sư đủ chuyên môn trước khi công bố chính thức.'
    : 'Notice: This starter template is for informational purposes only and is not legal advice. Have qualified counsel review it before publishing.';

  const footerNote = isVi
    ? `Soạn thảo mẫu cho ${name} — ${entity}. Hãy kiểm tra lại các trường thông tin trước khi đưa lên website hoặc kho ứng dụng.`
    : `Draft template prepared for ${name} — ${entity}. Verify all contact details and disclosures before publishing to your site or app store.`;

  if (input.docMode === 'privacy') {
    return {
      title: isVi ? `Chính sách Bảo mật — ${name}` : `Privacy Policy — ${name}`,
      subtitle: entity,
      effectiveLabel: isVi ? 'Ngày hiệu lực' : 'Effective Date',
      effectiveDate: input.effectiveDate,
      noticeBanner,
      sections: isVi ? buildPrivacySectionsVi(input) : buildPrivacySectionsEn(input),
      footerNote,
    };
  }

  if (input.docMode === 'terms') {
    return {
      title: isVi ? `Điều khoản Dịch vụ — ${name}` : `Terms of Service — ${name}`,
      subtitle: entity,
      effectiveLabel: isVi ? 'Ngày hiệu lực' : 'Effective Date',
      effectiveDate: input.effectiveDate,
      noticeBanner,
      sections: isVi ? buildTermsSectionsVi(input) : buildTermsSectionsEn(input),
      footerNote,
    };
  }

  if (input.docMode === 'cookie') {
    return {
      title: isVi ? `Thông báo Cookie — ${name}` : `Cookie Notice — ${name}`,
      subtitle: entity,
      effectiveLabel: isVi ? 'Cập nhật lần cuối' : 'Last Updated',
      effectiveDate: input.effectiveDate,
      noticeBanner,
      sections: isVi ? buildCookieSectionsVi(input) : buildCookieSectionsEn(input),
      footerNote,
    };
  }

  const privacySections = (isVi ? buildPrivacySectionsVi(input) : buildPrivacySectionsEn(input)).map(
    (section, idx) => ({
      ...section,
      heading: isVi
        ? `Phần 1.${idx + 1} — ${section.heading}`
        : `Part 1.${idx + 1} — ${section.heading}`,
    }),
  );
  const termsSections = (isVi ? buildTermsSectionsVi(input) : buildTermsSectionsEn(input)).map(
    (section, idx) => ({
      ...section,
      heading: isVi
        ? `Phần 2.${idx + 1} — ${section.heading}`
        : `Part 2.${idx + 1} — ${section.heading}`,
    }),
  );

  return {
    title: isVi
      ? `Chính sách Bảo mật & Điều khoản Dịch vụ — ${name}`
      : `Privacy Policy & Terms of Service — ${name}`,
    subtitle: entity,
    effectiveLabel: isVi ? 'Ngày hiệu lực' : 'Effective Date',
    effectiveDate: input.effectiveDate,
    noticeBanner,
    sections: [...privacySections, ...termsSections],
    footerNote,
  };
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderMarkdown(doc: PolicyDocument): string {
  const lines: string[] = [
    `# ${doc.title}`,
    '',
    `**${doc.subtitle}**`,
    `**${doc.effectiveLabel}:** ${doc.effectiveDate}`,
    '',
    `> ${doc.noticeBanner}`,
    '',
  ];

  doc.sections.forEach((section, idx) => {
    lines.push(`## ${idx + 1}. ${section.heading}`);
    lines.push('');
    for (const p of section.paragraphs) {
      lines.push(p);
      lines.push('');
    }
    if (section.bullets && section.bullets.length > 0) {
      for (const bullet of section.bullets) {
        lines.push(`- ${bullet}`);
      }
      lines.push('');
    }
  });

  lines.push('---');
  lines.push('');
  lines.push(doc.footerNote);

  return lines.join('\n').trim() + '\n';
}

export function renderSemanticHtml(doc: PolicyDocument, docLang: PolicyLang): string {
  const parts: string[] = [
    `<article lang="${escapeHtml(docLang)}">`,
    '  <header>',
    `    <h1>${escapeHtml(doc.title)}</h1>`,
    `    <p><strong>${escapeHtml(doc.subtitle)}</strong></p>`,
    `    <p>${escapeHtml(doc.effectiveLabel)}: <time datetime="${escapeHtml(doc.effectiveDate)}">${escapeHtml(doc.effectiveDate)}</time></p>`,
    `    <aside role="note"><p>${escapeHtml(doc.noticeBanner)}</p></aside>`,
    '  </header>',
  ];

  doc.sections.forEach((section, idx) => {
    parts.push(`  <section id="${escapeHtml(section.id)}">`);
    parts.push(`    <h2>${idx + 1}. ${escapeHtml(section.heading)}</h2>`);
    for (const p of section.paragraphs) {
      parts.push(`    <p>${escapeHtml(p)}</p>`);
    }
    if (section.bullets && section.bullets.length > 0) {
      parts.push('    <ul>');
      for (const bullet of section.bullets) {
        parts.push(`      <li>${escapeHtml(bullet)}</li>`);
      }
      parts.push('    </ul>');
    }
    parts.push('  </section>');
  });

  parts.push('  <footer>');
  parts.push(`    <p>${escapeHtml(doc.footerNote)}</p>`);
  parts.push('  </footer>');
  parts.push('</article>');

  return parts.join('\n') + '\n';
}

export function renderPlainText(doc: PolicyDocument): string {
  const lines: string[] = [
    doc.title,
    '='.repeat(Math.min(72, Math.max(12, doc.title.length))),
    doc.subtitle,
    `${doc.effectiveLabel}: ${doc.effectiveDate}`,
    '',
    doc.noticeBanner,
    '',
  ];

  doc.sections.forEach((section, idx) => {
    const heading = `${idx + 1}. ${section.heading}`;
    lines.push(heading);
    lines.push('-'.repeat(Math.min(64, Math.max(8, heading.length))));
    for (const p of section.paragraphs) {
      lines.push(p);
      lines.push('');
    }
    if (section.bullets && section.bullets.length > 0) {
      for (const bullet of section.bullets) {
        lines.push(`* ${bullet}`);
      }
      lines.push('');
    }
  });

  lines.push(doc.footerNote);

  return lines.join('\n').trim() + '\n';
}

export function buildExportFilename(
  input: PolicyInput,
  format: Exclude<OutputFormat, 'preview'>,
): string {
  const slug = input.productName
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'app';

  const modePart =
    input.docMode === 'privacy'
      ? 'privacy-policy'
      : input.docMode === 'terms'
        ? 'terms-of-service'
        : input.docMode === 'cookie'
          ? 'cookie-notice'
          : 'legal-pack';

  const ext = format === 'markdown' ? 'md' : format === 'html' ? 'html' : 'txt';
  return `${slug}-${modePart}.${ext}`;
}
