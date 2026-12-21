export type MermaidDiagramType =
  | 'flowchart'
  | 'sequence'
  | 'state'
  | 'class'
  | 'er'
  | 'gantt'
  | 'pie'
  | 'mindmap'
  | 'journey'
  | 'gitGraph'
  | 'unknown';

export type MermaidThemeId =
  | 'lumiLight'
  | 'slateDark'
  | 'forest'
  | 'neutral'
  | 'blueprint';

export type MermaidCurve =
  | 'basis'
  | 'linear'
  | 'cardinal'
  | 'stepBefore'
  | 'stepAfter';

export type MermaidLook = 'classic' | 'handDrawn';

export type PreviewBackground =
  | 'transparent'
  | 'light'
  | 'dark'
  | 'checkerboard';

export type ExportScale = 1 | 2 | 3;

export type TemplateCategory =
  | 'flowchart'
  | 'sequence'
  | 'state'
  | 'class'
  | 'er'
  | 'gantt'
  | 'planning';

export type MermaidTemplate = {
  id: string;
  category: TemplateCategory;
  labelKey: string;
  descriptionKey: string;
  source: string;
};

export type MermaidThemePreset = {
  id: MermaidThemeId;
  labelKey: string;
  mermaidTheme: 'base' | 'forest' | 'neutral' | 'dark';
  isDark: boolean;
  background: string;
  primaryColor: string;
  primaryTextColor: string;
  primaryBorderColor: string;
  lineColor: string;
  secondaryColor: string;
  tertiaryColor: string;
  fontFamily: string;
};

export type MermaidSnippetId =
  | 'node'
  | 'decision'
  | 'subgraph'
  | 'asyncArrow'
  | 'note';

export type MermaidSnippet = {
  id: MermaidSnippetId;
  labelKey: string;
  text: string;
};

export type MermaidHintCode =
  | 'emptySource'
  | 'sourceTooLarge'
  | 'securityDirective'
  | 'missingHeader'
  | 'possibleTypoGraph'
  | 'unclosedBracket'
  | 'unclosedParen'
  | 'unclosedBrace'
  | 'unclosedQuote'
  | 'unclosedSubgraph';

export type MermaidHint = {
  code: MermaidHintCode;
  severity: 'error' | 'warning' | 'info';
  line?: number;
  detail?: string;
};

export type MermaidComplexity = 'simple' | 'moderate' | 'complex';

export type MermaidAnalysis = {
  diagramType: MermaidDiagramType;
  lineCount: number;
  nonEmptyLines: number;
  nodeCount: number;
  edgeCount: number;
  subgraphCount: number;
  charCount: number;
  complexity: MermaidComplexity;
  hints: MermaidHint[];
};

export type SvgDimensions = {
  width: number;
  height: number;
  viewBox: string;
};

export const MAX_SOURCE_LENGTH = 50_000;
export const MIN_ZOOM = 50;
export const MAX_ZOOM = 250;
export const ZOOM_STEP = 25;
export const DEFAULT_ZOOM = 100;
export const MAX_EXPORT_DIMENSION = 8_192;

export const EXPORT_SCALES: readonly ExportScale[] = [1, 2, 3];
export const MERMAID_CURVES: readonly MermaidCurve[] = [
  'basis',
  'linear',
  'cardinal',
  'stepBefore',
  'stepAfter',
];
export const MERMAID_LOOKS: readonly MermaidLook[] = ['classic', 'handDrawn'];
export const PREVIEW_BACKGROUNDS: readonly PreviewBackground[] = [
  'transparent',
  'light',
  'dark',
  'checkerboard',
];

const SANS_STACK = 'Geist, ui-sans-serif, system-ui, -apple-system, sans-serif';

export const MERMAID_THEMES: readonly MermaidThemePreset[] = [
  {
    id: 'lumiLight',
    labelKey: 'themeLumiLight',
    mermaidTheme: 'base',
    isDark: false,
    background: '#ffffff',
    primaryColor: '#e0f2fe',
    primaryTextColor: '#0f172a',
    primaryBorderColor: '#0284c7',
    lineColor: '#334155',
    secondaryColor: '#f1f5f9',
    tertiaryColor: '#fef3c7',
    fontFamily: SANS_STACK,
  },
  {
    id: 'slateDark',
    labelKey: 'themeSlateDark',
    mermaidTheme: 'dark',
    isDark: true,
    background: '#0f172a',
    primaryColor: '#1e293b',
    primaryTextColor: '#f8fafc',
    primaryBorderColor: '#38bdf8',
    lineColor: '#94a3b8',
    secondaryColor: '#334155',
    tertiaryColor: '#1e3a5f',
    fontFamily: SANS_STACK,
  },
  {
    id: 'forest',
    labelKey: 'themeForest',
    mermaidTheme: 'forest',
    isDark: false,
    background: '#f7fbf6',
    primaryColor: '#d8f3dc',
    primaryTextColor: '#1b4332',
    primaryBorderColor: '#2d6a4f',
    lineColor: '#40916c',
    secondaryColor: '#e9f5db',
    tertiaryColor: '#fefae0',
    fontFamily: SANS_STACK,
  },
  {
    id: 'neutral',
    labelKey: 'themeNeutral',
    mermaidTheme: 'neutral',
    isDark: false,
    background: '#ffffff',
    primaryColor: '#f4f4f5',
    primaryTextColor: '#18181b',
    primaryBorderColor: '#52525b',
    lineColor: '#71717a',
    secondaryColor: '#e4e4e7',
    tertiaryColor: '#fafafa',
    fontFamily: SANS_STACK,
  },
  {
    id: 'blueprint',
    labelKey: 'themeBlueprint',
    mermaidTheme: 'base',
    isDark: true,
    background: '#0a2540',
    primaryColor: '#103b66',
    primaryTextColor: '#e6f4ff',
    primaryBorderColor: '#7cc4fa',
    lineColor: '#93c5fd',
    secondaryColor: '#164878',
    tertiaryColor: '#0d3257',
    fontFamily: SANS_STACK,
  },
];

export const MERMAID_SNIPPETS: readonly MermaidSnippet[] = [
  {
    id: 'node',
    labelKey: 'snippetNode',
    text: 'StepA[Process Request] --> StepB[Return Response]',
  },
  {
    id: 'decision',
    labelKey: 'snippetDecision',
    text: 'Check{Is Valid?} -->|Yes| Proceed[Continue]\nCheck -->|No| Reject[Return Error]',
  },
  {
    id: 'subgraph',
    labelKey: 'snippetSubgraph',
    text: 'subgraph Service[Application Layer]\n  Handler[API Handler]\n  Worker[Background Job]\n  Handler --> Worker\nend',
  },
  {
    id: 'asyncArrow',
    labelKey: 'snippetAsyncArrow',
    text: 'Client->>API: POST /events\nAPI-->>Client: 202 Accepted',
  },
  {
    id: 'note',
    labelKey: 'snippetNote',
    text: 'Note right of API: Idempotency key prevents duplicate writes',
  },
];

export const MERMAID_TEMPLATES: readonly MermaidTemplate[] = [
  {
    id: 'cicd-pipeline',
    category: 'flowchart',
    labelKey: 'tplCicdLabel',
    descriptionKey: 'tplCicdDesc',
    source: [
      'flowchart LR',
      '  Push[Git Push to Main] --> Build[Compile & Bundle]',
      '  Build --> Checks{Tests & Lint Pass?}',
      '  Checks -->|No| Notify[Alert Author & Block Merge]',
      '  Checks -->|Yes| Scan[Dependency & Secret Scan]',
      '  subgraph Deploy[Release Pipeline]',
      '    Scan --> Stage[Deploy Staging]',
      '    Stage --> Smoke[Smoke Tests]',
      '    Smoke --> Gate{Approve Prod?}',
      '    Gate -->|Yes| Canary[10% Canary Rollout]',
      '    Canary --> Prod[100% Production]',
      '    Gate -->|No| Hold[Pause Release]',
      '  end',
      '  Prod --> Observe[Metrics & Error Budget]',
    ].join('\n'),
  },
  {
    id: 'oauth2-flow',
    category: 'flowchart',
    labelKey: 'tplOauthLabel',
    descriptionKey: 'tplOauthDesc',
    source: [
      'flowchart TD',
      '  Start([User Clicks Sign In]) --> Pkce[Generate PKCE Verifier & Challenge]',
      '  Pkce --> Redirect[Redirect to Authorization Server]',
      '  Redirect --> Consent{User Approves Scope?}',
      '  Consent -->|No| Denied[Show Access Denied Screen]',
      '  Consent -->|Yes| Code[Receive Short-Lived Auth Code]',
      '  Code --> Exchange[POST /token with Code + Verifier]',
      '  Exchange --> Valid{Verifier Matches?}',
      '  Valid -->|Yes| Session[Issue Access & Refresh Tokens]',
      '  Valid -->|No| Error[Reject Token Request]',
    ].join('\n'),
  },
  {
    id: 'saas-onboarding',
    category: 'flowchart',
    labelKey: 'tplOnboardingLabel',
    descriptionKey: 'tplOnboardingDesc',
    source: [
      'flowchart LR',
      '  Visit[Landing Page Visit] --> Signup[Create Account]',
      '  Signup --> Verify[Verify Email]',
      '  Verify --> Workspace[Create First Workspace]',
      '  Workspace --> Choice{Import Starter Data?}',
      '  Choice -->|Yes| Sample[Load Guided Template]',
      '  Choice -->|No| Blank[Start Blank Project]',
      '  Sample --> Aha[Complete First Key Action]',
      '  Blank --> Aha',
      '  Aha --> Invite[Invite Teammates]',
      '  Invite --> Active([Activated Workspace])',
    ].join('\n'),
  },
  {
    id: 'checkout-webhook',
    category: 'sequence',
    labelKey: 'tplCheckoutLabel',
    descriptionKey: 'tplCheckoutDesc',
    source: [
      'sequenceDiagram',
      '  autonumber',
      '  actor Buyer',
      '  participant App as Web App',
      '  participant API as Order API',
      '  participant Pay as Payment Gateway',
      '  participant DB as Orders DB',
      '  Buyer->>App: Click Pay Now',
      '  App->>API: POST /orders/checkout',
      '  API->>DB: Save Order (pending)',
      '  API->>Pay: Create Payment Intent',
      '  Pay-->>API: Return Client Secret',
      '  API-->>App: 201 Created + Secret',
      '  App->>Pay: Confirm Card Details',
      '  Pay-->>App: Payment Authorized',
      '  Pay->>API: POST /webhooks/payment.succeeded',
      '  Note right of API: Verify HMAC signature before updating',
      '  API->>DB: Mark Order (paid)',
      '  API-->>Pay: 200 OK',
    ].join('\n'),
  },
  {
    id: 'jwt-refresh',
    category: 'sequence',
    labelKey: 'tplJwtLabel',
    descriptionKey: 'tplJwtDesc',
    source: [
      'sequenceDiagram',
      '  autonumber',
      '  participant Client as Browser Client',
      '  participant API as Resource API',
      '  participant Auth as Auth Service',
      '  Client->>API: GET /v1/projects (expired JWT)',
      '  API-->>Client: 401 Unauthorized',
      '  Client->>Auth: POST /auth/refresh (HttpOnly cookie)',
      '  alt Refresh token valid',
      '    Auth-->>Client: 200 OK + New Access Token',
      '    Client->>API: Retry GET /v1/projects',
      '    API-->>Client: 200 OK + Project List',
      '  else Refresh token revoked or expired',
      '    Auth-->>Client: 401 Session Expired',
      '    Client->>Client: Clear memory token & open sign-in',
      '  end',
    ].join('\n'),
  },
  {
    id: 'order-lifecycle',
    category: 'state',
    labelKey: 'tplOrderLabel',
    descriptionKey: 'tplOrderDesc',
    source: [
      'stateDiagram-v2',
      '  [*] --> Draft',
      '  Draft --> PendingPayment: Submit Order',
      '  PendingPayment --> Paid: Payment Captured',
      '  PendingPayment --> Cancelled: Payment Timeout',
      '  Paid --> Picking: Send to Warehouse',
      '  Picking --> Packed: QA Passed',
      '  Packed --> Shipped: Carrier Pickup',
      '  Shipped --> Delivered: Proof of Delivery',
      '  Delivered --> ReturnRequested: Open Return',
      '  ReturnRequested --> Refunded: Item Inspected',
      '  Cancelled --> [*]',
      '  Delivered --> [*]',
      '  Refunded --> [*]',
    ].join('\n'),
  },
  {
    id: 'billing-model',
    category: 'class',
    labelKey: 'tplBillingLabel',
    descriptionKey: 'tplBillingDesc',
    source: [
      'classDiagram',
      '  class Workspace {',
      '    +string id',
      '    +string name',
      '    +string currency',
      '    +subscribe(planId)',
      '  }',
      '  class Subscription {',
      '    +string id',
      '    +string status',
      '    +date periodEnd',
      '    +cancel()',
      '    +renew()',
      '  }',
      '  class Invoice {',
      '    +string number',
      '    +number amountCents',
      '    +boolean paid',
      '    +markPaid()',
      '  }',
      '  class Plan {',
      '    +string code',
      '    +number monthlyPrice',
      '    +number seatLimit',
      '  }',
      '  Workspace "1" --> "0..*" Subscription : owns',
      '  Plan "1" <-- "0..*" Subscription : uses',
      '  Subscription "1" --> "0..*" Invoice : generates',
    ].join('\n'),
  },
  {
    id: 'multitenant-er',
    category: 'er',
    labelKey: 'tplErLabel',
    descriptionKey: 'tplErDesc',
    source: [
      'erDiagram',
      '  WORKSPACE ||--o{ MEMBERSHIP : contains',
      '  USER ||--o{ MEMBERSHIP : holds',
      '  WORKSPACE ||--o{ PROJECT : owns',
      '  PROJECT ||--o{ TASK : tracks',
      '  USER ||--o{ TASK : assigned_to',
      '  WORKSPACE {',
      '    uuid id PK',
      '    string slug UK',
      '    string plan_tier',
      '  }',
      '  USER {',
      '    uuid id PK',
      '    string email UK',
      '    string full_name',
      '  }',
      '  MEMBERSHIP {',
      '    uuid workspace_id FK',
      '    uuid user_id FK',
      '    string role',
      '  }',
      '  PROJECT {',
      '    uuid id PK',
      '    uuid workspace_id FK',
      '    string name',
      '  }',
      '  TASK {',
      '    uuid id PK',
      '    uuid project_id FK',
      '    uuid assignee_id FK',
      '    string status',
      '  }',
    ].join('\n'),
  },
  {
    id: 'launch-sprint',
    category: 'gantt',
    labelKey: 'tplGanttLabel',
    descriptionKey: 'tplGanttDesc',
    source: [
      'gantt',
      '  title Product Launch Sprint',
      '  dateFormat YYYY-MM-DD',
      '  section Discovery',
      '  Spec & Wireframes        :done, d1, 2026-05-01, 4d',
      '  API Contract Review      :done, d2, after d1, 2d',
      '  section Build',
      '  Core Feature Work        :active, b1, after d2, 7d',
      '  Analytics & Alerts       :b2, after d2, 4d',
      '  section Release',
      '  QA & Load Testing        :r1, after b1, 3d',
      '  Docs & Changelog         :r2, after b2, 3d',
      '  Production Rollout       :milestone, m1, after r1, 1d',
    ].join('\n'),
  },
  {
    id: 'quarterly-focus',
    category: 'planning',
    labelKey: 'tplFocusLabel',
    descriptionKey: 'tplFocusDesc',
    source: [
      'pie showData',
      '  title Quarterly Engineering Focus (%)',
      '  "Product Features" : 45',
      '  "Reliability & Performance" : 25',
      '  "Developer Tooling" : 15',
      '  "Security & Compliance" : 10',
      '  "Discovery & Prototypes" : 5',
    ].join('\n'),
  },
];

export function getThemePreset(id: MermaidThemeId): MermaidThemePreset {
  return MERMAID_THEMES.find((preset) => preset.id === id) ?? MERMAID_THEMES[0];
}

export function getTemplateById(id: string): MermaidTemplate | undefined {
  return MERMAID_TEMPLATES.find((tpl) => tpl.id === id);
}

export function buildMermaidInitConfig(
  themeId: MermaidThemeId,
  curve: MermaidCurve,
  look: MermaidLook,
): Record<string, unknown> {
  const preset = getThemePreset(themeId);
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    look,
    theme: preset.mermaidTheme,
    fontFamily: preset.fontFamily,
    themeVariables: {
      fontFamily: preset.fontFamily,
      background: preset.background,
      primaryColor: preset.primaryColor,
      primaryTextColor: preset.primaryTextColor,
      primaryBorderColor: preset.primaryBorderColor,
      lineColor: preset.lineColor,
      secondaryColor: preset.secondaryColor,
      tertiaryColor: preset.tertiaryColor,
    },
    flowchart: {
      curve,
      htmlLabels: false,
      useMaxWidth: false,
    },
    sequence: {
      useMaxWidth: false,
    },
    gantt: {
      useMaxWidth: false,
    },
  };
}

function stripLeadingDirectives(lines: readonly string[]): {
  firstContent: string;
  firstLineNumber: number;
} {
  let inDirective = false;
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (inDirective) {
      if (trimmed.includes('}%%')) {
        inDirective = false;
      }
      continue;
    }
    if (trimmed.startsWith('%%{')) {
      if (!trimmed.includes('}%%')) {
        inDirective = true;
      }
      continue;
    }
    if (trimmed.startsWith('%%')) continue;
    return { firstContent: trimmed, firstLineNumber: i + 1 };
  }
  return { firstContent: '', firstLineNumber: 0 };
}

export function detectDiagramType(source: string): MermaidDiagramType {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const { firstContent } = stripLeadingDirectives(lines);
  if (!firstContent) return 'unknown';

  const token = firstContent.split(/[\s(]/)[0];
  const lower = token.toLowerCase();

  if (lower === 'flowchart' || lower === 'graph') return 'flowchart';
  if (lower === 'sequencediagram') return 'sequence';
  if (lower === 'statediagram-v2' || lower === 'statediagram') return 'state';
  if (lower === 'classdiagram' || lower === 'classdiagram-v2') return 'class';
  if (lower === 'erdiagram') return 'er';
  if (lower === 'gantt') return 'gantt';
  if (lower === 'pie') return 'pie';
  if (lower === 'mindmap') return 'mindmap';
  if (lower === 'journey') return 'journey';
  if (lower === 'gitgraph') return 'gitGraph';

  return 'unknown';
}

function countUnbalancedPair(
  text: string,
  openChar: string,
  closeChar: string,
): number {
  let balance = 0;
  let inDouble = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    if (ch === '"' && prev !== '\\') {
      inDouble = !inDouble;
      continue;
    }
    if (inDouble) continue;
    if (ch === openChar) balance += 1;
    else if (ch === closeChar) balance -= 1;
  }
  return balance;
}

function countUnescapedQuotes(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '"' && (i === 0 || text[i - 1] !== '\\')) {
      count += 1;
    }
  }
  return count;
}

const ER_OPERATOR_RE =
  /[|o}][|o]?(?:--|\.\.)[|o]?[|o{]/g;
const EDGE_RE =
  /-->|---|-\.->|==>|--o|--x|<-->|->>|-->>|<<->>|<<-->>|->|-->|\|\|--|\}o--|\|\|\.\.|\}o\.\.|:\s*[^\s]+$/g;
const NODE_DEF_RE =
  /\b([A-Za-z_][A-Za-z0-9_]*)\s*(?:\[|\(|\{|\(\()/g;
const RESERVED_FLOWCHART_KEYWORDS = new Set([
  'flowchart',
  'graph',
  'subgraph',
  'end',
  'classDef',
  'class',
  'style',
  'linkStyle',
  'click',
  'direction',
  'TD',
  'TB',
  'BT',
  'RL',
  'LR',
]);

export function analyzeMermaidSource(source: string): MermaidAnalysis {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const nonEmptyLines = lines.filter((line) => line.trim().length > 0).length;
  const charCount = normalized.length;
  const diagramType = detectDiagramType(normalized);
  const hints: MermaidHint[] = [];

  if (!normalized.trim()) {
    hints.push({ code: 'emptySource', severity: 'info' });
    return {
      diagramType: 'unknown',
      lineCount: 0,
      nonEmptyLines: 0,
      nodeCount: 0,
      edgeCount: 0,
      subgraphCount: 0,
      charCount: 0,
      complexity: 'simple',
      hints,
    };
  }

  if (charCount > MAX_SOURCE_LENGTH) {
    hints.push({
      code: 'sourceTooLarge',
      severity: 'error',
      detail: String(MAX_SOURCE_LENGTH),
    });
  }

  const { firstContent, firstLineNumber } = stripLeadingDirectives(lines);
  if (diagramType === 'unknown' && firstContent) {
    const firstWord = firstContent.split(/\s+/)[0].toLowerCase();
    const typoCandidates = [
      'flochart',
      'flow-chart',
      'digraph',
      'sequence',
      'seqdiagram',
      'statediag',
      'classdiag',
      'erdiag',
      'piechart',
    ];
    if (typoCandidates.includes(firstWord)) {
      hints.push({
        code: 'possibleTypoGraph',
        severity: 'warning',
        line: firstLineNumber,
        detail: firstContent.split(/\s+/)[0],
      });
    } else {
      hints.push({
        code: 'missingHeader',
        severity: 'warning',
        line: firstLineNumber,
        detail: firstContent.split(/\s+/)[0],
      });
    }
  }

  const nodes = new Set<string>();
  let edgeCount = 0;
  let subgraphCount = 0;
  let endCount = 0;
  let bracketReported = false;
  let parenReported = false;
  let braceReported = false;
  let quoteReported = false;
  let securityReported = false;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNumber = i + 1;
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (!securityReported) {
      if (
        /^click\s+/i.test(trimmed) ||
        /<script/i.test(trimmed) ||
        /javascript:/i.test(trimmed)
      ) {
        hints.push({
          code: 'securityDirective',
          severity: 'info',
          line: lineNumber,
        });
        securityReported = true;
      }
    }

    if (trimmed.startsWith('%%')) continue;

    if (/^subgraph\b/i.test(trimmed)) {
      subgraphCount += 1;
    } else if (/^end$/i.test(trimmed)) {
      endCount += 1;
    }

    // Syntax sanity checks per line (skip ER operators and raw pie/gantt text for braces)
    const sanitizedForBalance =
      diagramType === 'er' ? trimmed.replace(ER_OPERATOR_RE, ' ') : trimmed;

    if (diagramType !== 'gantt' && diagramType !== 'pie') {
      if (
        !bracketReported &&
        countUnbalancedPair(sanitizedForBalance, '[', ']') !== 0
      ) {
        hints.push({
          code: 'unclosedBracket',
          severity: 'warning',
          line: lineNumber,
        });
        bracketReported = true;
      }
      if (
        !parenReported &&
        diagramType !== 'sequence' &&
        countUnbalancedPair(sanitizedForBalance, '(', ')') !== 0
      ) {
        hints.push({
          code: 'unclosedParen',
          severity: 'warning',
          line: lineNumber,
        });
        parenReported = true;
      }
      if (
        !braceReported &&
        diagramType !== 'class' &&
        diagramType !== 'er' &&
        diagramType !== 'sequence' &&
        countUnbalancedPair(sanitizedForBalance, '{', '}') !== 0
      ) {
        hints.push({
          code: 'unclosedBrace',
          severity: 'warning',
          line: lineNumber,
        });
        braceReported = true;
      }
    }

    if (!quoteReported && countUnescapedQuotes(trimmed) % 2 !== 0) {
      hints.push({
        code: 'unclosedQuote',
        severity: 'warning',
        line: lineNumber,
      });
      quoteReported = true;
    }

    // Count nodes & edges by diagram type
    if (diagramType === 'flowchart') {
      const isDirectiveLine =
        /^(?:subgraph|end|classDef|class|style|linkStyle|click|direction|flowchart|graph)(?:\s|$)/i.test(
          trimmed,
        );
      if (isDirectiveLine) {
        continue;
      }

      const arrowMatches = trimmed.match(/-->|---|-\.->|==>|--o|--x|<-->/g);
      if (arrowMatches) edgeCount += arrowMatches.length;

      NODE_DEF_RE.lastIndex = 0;
      let match: RegExpExecArray | null = NODE_DEF_RE.exec(trimmed);
      while (match !== null) {
        const id = match[1];
        if (!RESERVED_FLOWCHART_KEYWORDS.has(id)) {
          nodes.add(id);
        }
        match = NODE_DEF_RE.exec(trimmed);
      }

      if (arrowMatches) {
        const parts = trimmed.split(/(?:-->|---|-\.->|==>|--o|--x|<-->)/);
        for (const part of parts) {
          const cleaned = part.replace(/\|[^|]*\|/g, '').trim();
          const bare = cleaned.match(/^([A-Za-z_][A-Za-z0-9_]*)\b/);
          if (bare && !RESERVED_FLOWCHART_KEYWORDS.has(bare[1])) {
            nodes.add(bare[1]);
          }
        }
      }
    } else if (diagramType === 'sequence') {
      const participantMatch = trimmed.match(
        /^(?:participant|actor)\s+([A-Za-z0-9_]+)/i,
      );
      if (participantMatch) {
        nodes.add(participantMatch[1]);
      }
      const msgMatch = trimmed.match(
        /^([A-Za-z0-9_]+)\s*(?:->>|-->>|->|-->|-x|--x|-\)|--\))\s*([A-Za-z0-9_]+)\s*:/,
      );
      if (msgMatch) {
        nodes.add(msgMatch[1]);
        nodes.add(msgMatch[2]);
        edgeCount += 1;
      }
    } else if (diagramType === 'state') {
      const transMatch = trimmed.match(
        /^(\[\*\]|[A-Za-z0-9_]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_]+)/,
      );
      if (transMatch) {
        if (transMatch[1] !== '[*]') nodes.add(transMatch[1]);
        if (transMatch[2] !== '[*]') nodes.add(transMatch[2]);
        edgeCount += 1;
      }
    } else if (diagramType === 'class') {
      const classDecl = trimmed.match(/^class\s+([A-Za-z0-9_]+)/);
      if (classDecl) {
        nodes.add(classDecl[1]);
      }
      const relMatch = trimmed.match(
        /^([A-Za-z0-9_]+)\s+(?:"[^"]*"\s+)?(?:<\|--|--\|>|\*--|--\*|o--|--o|<--|-->|--|\.\.>|\.\|>)\s+(?:"[^"]*"\s+)?([A-Za-z0-9_]+)/,
      );
      if (relMatch) {
        nodes.add(relMatch[1]);
        nodes.add(relMatch[2]);
        edgeCount += 1;
      }
    } else if (diagramType === 'er') {
      const relMatch = trimmed.match(
        /^([A-Za-z0-9_-]+)\s+[|o}][|o]?(?:--|\.\.)[|o]?[|o{]\s+([A-Za-z0-9_-]+)\s*:/,
      );
      if (relMatch) {
        nodes.add(relMatch[1]);
        nodes.add(relMatch[2]);
        edgeCount += 1;
      } else {
        const entityMatch = trimmed.match(/^([A-Za-z0-9_-]+)\s*\{/);
        if (entityMatch) nodes.add(entityMatch[1]);
      }
    } else if (diagramType === 'gantt') {
      if (
        !/^(?:gantt|title|dateFormat|axisFormat|tickInterval|excludes|includes|section|todayMarker)\b/i.test(
          trimmed,
        ) &&
        trimmed.includes(':')
      ) {
        nodes.add(trimmed.split(':')[0].trim());
        edgeCount += trimmed.includes('after ') ? 1 : 0;
      }
    } else if (diagramType === 'pie') {
      const sliceMatch = trimmed.match(/^"([^"]+)"\s*:\s*[\d.]+/);
      if (sliceMatch) {
        nodes.add(sliceMatch[1]);
      }
    } else {
      const genericEdges = trimmed.match(EDGE_RE);
      if (genericEdges) edgeCount += genericEdges.length;
    }
  }

  if (diagramType === 'flowchart' && subgraphCount > endCount) {
    hints.push({
      code: 'unclosedSubgraph',
      severity: 'warning',
      detail: `${subgraphCount - endCount}`,
    });
  }

  const weight = nodes.size + edgeCount;
  const complexity: MermaidComplexity =
    weight <= 8 ? 'simple' : weight <= 20 ? 'moderate' : 'complex';

  return {
    diagramType,
    lineCount: lines.length,
    nonEmptyLines,
    nodeCount: nodes.size,
    edgeCount,
    subgraphCount,
    charCount,
    complexity,
    hints,
  };
}

export function wrapInMarkdown(source: string): string {
  const trimmed = source.replace(/\r\n/g, '\n').trim();
  if (!trimmed) return '';
  const fence = trimmed.includes('```') ? '````' : '```';
  return `${fence}mermaid\n${trimmed}\n${fence}`;
}

export function extractSvgDimensions(svg: string): SvgDimensions {
  const openTagMatch = svg.match(/<svg\b[^>]*>/i);
  const openTag = openTagMatch ? openTagMatch[0] : '';

  const viewBoxMatch = openTag.match(
    /\bviewBox\s*=\s*["']\s*([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i,
  );
  if (viewBoxMatch) {
    const vbWidth = Number(viewBoxMatch[3]);
    const vbHeight = Number(viewBoxMatch[4]);
    if (Number.isFinite(vbWidth) && Number.isFinite(vbHeight) && vbWidth > 0 && vbHeight > 0) {
      return {
        width: Math.min(Math.max(Math.round(vbWidth), 1), MAX_EXPORT_DIMENSION),
        height: Math.min(Math.max(Math.round(vbHeight), 1), MAX_EXPORT_DIMENSION),
        viewBox: `${viewBoxMatch[1]} ${viewBoxMatch[2]} ${viewBoxMatch[3]} ${viewBoxMatch[4]}`,
      };
    }
  }

  const widthMatch = openTag.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const heightMatch = openTag.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const parsedW = widthMatch ? Number(widthMatch[1]) : 800;
  const parsedH = heightMatch ? Number(heightMatch[1]) : 600;
  const width =
    Number.isFinite(parsedW) && parsedW > 0
      ? Math.min(Math.max(Math.round(parsedW), 1), MAX_EXPORT_DIMENSION)
      : 800;
  const height =
    Number.isFinite(parsedH) && parsedH > 0
      ? Math.min(Math.max(Math.round(parsedH), 1), MAX_EXPORT_DIMENSION)
      : 600;

  return { width, height, viewBox: `0 0 ${width} ${height}` };
}

export function sanitizeSvgMarkup(
  rawSvg: string,
  options?: { backgroundColor?: string },
): string {
  let svg = rawSvg.trim();
  if (!svg) return '';

  // Remove dangerous elements completely (string-only so safe in Node 24)
  svg = svg.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  svg = svg.replace(/<script\b[^>]*\/\s*>/gi, '');
  svg = svg.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '');
  svg = svg.replace(/<iframe\b[^>]*\/\s*>/gi, '');
  svg = svg.replace(/<object\b[^>]*>[\s\S]*?<\/object\s*>/gi, '');
  svg = svg.replace(/<embed\b[^>]*\/?\s*>/gi, '');

  // Strip inline event handlers like onclick="..." / onload='...' / onerror=...
  svg = svg.replace(/\s+on[a-z]+\s*=\s*"[^"]*"/gi, '');
  svg = svg.replace(/\s+on[a-z]+\s*=\s*'[^']*'/gi, '');
  svg = svg.replace(/\s+on[a-z]+\s*=\s*[^\s>"']+/gi, '');

  // Neutralize javascript: / vbscript: URLs in href / xlink:href / url()
  svg = svg.replace(
    /(\b(?:xlink:)?href\s*=\s*["'])\s*(?:javascript|vbscript):[^"']*(["'])/gi,
    '$1#$2',
  );
  svg = svg.replace(
    /url\(\s*["']?\s*(?:javascript|vbscript):[^)]*\)/gi,
    'none',
  );

  const dims = extractSvgDimensions(svg);

  // Ensure root <svg> has xmlns and viewBox
  svg = svg.replace(/<svg\b([^>]*)>/i, (_full, rawAttrs: string) => {
    let attrs = rawAttrs;
    if (!/\bxmlns\s*=/i.test(attrs)) {
      attrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (!/\bviewBox\s*=/i.test(attrs)) {
      attrs += ` viewBox="${dims.viewBox}"`;
    }
    return `<svg${attrs}>`;
  });

  // Optionally inject solid background rect matching viewBox
  const bg = options?.backgroundColor?.trim();
  if (bg && bg !== 'transparent' && /^#[0-9a-fA-F]{3,8}$/.test(bg)) {
    const vbParts = dims.viewBox.split(/\s+/);
    const x = vbParts[0] ?? '0';
    const y = vbParts[1] ?? '0';
    const w = vbParts[2] ?? String(dims.width);
    const h = vbParts[3] ?? String(dims.height);
    const bgRect = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}"/>`;
    svg = svg.replace(/<svg\b[^>]*>/i, (openTag) => `${openTag}${bgRect}`);
  }

  // Ensure XML declaration
  if (!svg.startsWith('<?xml')) {
    svg = `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
  }

  return svg;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return DEFAULT_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)));
}

export function insertSnippetAtCursor(
  source: string,
  snippet: string,
  cursorPosition?: number,
): { source: string; nextCursor: number } {
  const pos =
    cursorPosition === undefined ||
    !Number.isFinite(cursorPosition) ||
    cursorPosition < 0 ||
    cursorPosition > source.length
      ? source.length
      : Math.floor(cursorPosition);

  const before = source.slice(0, pos);
  const after = source.slice(pos);
  const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
  const suffix = after.length > 0 && !after.startsWith('\n') ? '\n' : '';
  const inserted = `${prefix}${snippet}${suffix}`;
  return {
    source: `${before}${inserted}${after}`,
    nextCursor: before.length + inserted.length,
  };
}

export function slugifyFilename(value: string, fallback = 'diagram'): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}
