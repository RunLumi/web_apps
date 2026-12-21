/**
 * Pure TypeScript, zero-network parser, layout engine, and SVG renderer
 * for Graphviz DOT and PlantUML (Sequence + Component/State/Activity Graph).
 * Zero React, DOM, fetch, or storage dependencies.
 */

export type DiagramFormat = 'auto' | 'dot' | 'plantuml-sequence' | 'plantuml-graph';
export type DetectedFormat = 'dot' | 'plantuml-sequence' | 'plantuml-graph';
export type RankDir = 'TB' | 'LR' | 'BT' | 'RL';
export type DirectionOverride = 'auto' | RankDir;
export type ThemeId = 'paper' | 'obsidian' | 'blueprint' | 'solarized';
export type AutonumberMode = 'auto' | 'on' | 'off';

export type NodeShape =
  | 'box'
  | 'ellipse'
  | 'diamond'
  | 'circle'
  | 'cylinder'
  | 'record'
  | 'plaintext'
  | 'component'
  | 'actor'
  | 'database'
  | 'queue'
  | 'usecase'
  | 'state-start'
  | 'state-end';

export interface ParseWarning {
  line: number;
  message: string;
}

export interface DiagnosticStats {
  detectedFormat: DetectedFormat;
  rankDir: RankDir;
  nodeCount: number;
  edgeCount: number;
  clusterCount: number;
  layerCount: number;
  cycleCount: number;
  participantCount: number;
  messageCount: number;
  frameCount: number;
  noteCount: number;
  warnings: ParseWarning[];
}

export interface GraphNode {
  id: string;
  label: string;
  shape: NodeShape;
  fillColor?: string;
  strokeColor?: string;
  fontColor?: string;
  style?: string;
  clusterId?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
  directed: boolean;
  dashed: boolean;
  color?: string;
  weight?: number;
}

export interface GraphCluster {
  id: string;
  label: string;
  parentId?: string;
  fillColor?: string;
  strokeColor?: string;
  style?: string;
  nodeIds: string[];
}

export interface ParsedGraph {
  kind: 'dot' | 'plantuml-graph';
  title: string;
  rankDir: RankDir;
  directed: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
  warnings: ParseWarning[];
}

export type ParticipantKind =
  | 'participant'
  | 'actor'
  | 'boundary'
  | 'control'
  | 'entity'
  | 'database'
  | 'collections'
  | 'queue';

export interface SeqParticipant {
  id: string;
  label: string;
  kind: ParticipantKind;
  color?: string;
}

export type SeqArrowStyle = 'sync' | 'return' | 'async' | 'async-return';

export type SeqEvent =
  | {
      type: 'message';
      from: string;
      to: string;
      label: string;
      style: SeqArrowStyle;
      activateTo?: boolean;
      deactivateFrom?: boolean;
      line: number;
    }
  | { type: 'activate'; target: string; line: number }
  | { type: 'deactivate'; target: string; line: number }
  | { type: 'frame-start'; kind: string; condition: string; line: number }
  | { type: 'frame-else'; condition: string; line: number }
  | { type: 'frame-end'; line: number }
  | {
      type: 'note';
      position: 'left' | 'right' | 'over';
      targets: string[];
      text: string;
      line: number;
    }
  | { type: 'divider'; label: string; line: number }
  | { type: 'spacer'; label: string; line: number };

export interface ParsedSequence {
  kind: 'plantuml-sequence';
  title: string;
  autonumber: boolean;
  autonumberStart: number;
  participants: SeqParticipant[];
  events: SeqEvent[];
  warnings: ParseWarning[];
}

export interface RenderOptions {
  format?: DiagramFormat;
  direction?: DirectionOverride;
  theme?: ThemeId;
  padding?: number;
  fontScale?: number;
  showAutonumber?: AutonumberMode;
}

export type RenderErrorCode = 'empty' | 'too-large' | 'no-elements' | 'limit-exceeded';

export interface RenderResultOk {
  ok: true;
  svg: string;
  width: number;
  height: number;
  stats: DiagnosticStats;
  suggestedExtension: 'dot' | 'puml';
  title: string;
  backgroundHex: string;
}

export interface RenderResultErr {
  ok: false;
  errorCode: RenderErrorCode;
  detail?: string;
}

export type RenderResult = RenderResultOk | RenderResultErr;

export interface ThemePalette {
  id: ThemeId;
  bg: string;
  gridDot?: string;
  surface: string;
  surfaceAlt: string;
  nodeFill: string;
  nodeStroke: string;
  nodeText: string;
  clusterFill: string;
  clusterStroke: string;
  clusterText: string;
  edgeStroke: string;
  edgeLabelBg: string;
  edgeLabelText: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  noteFill: string;
  noteStroke: string;
  noteText: string;
  frameStroke: string;
  frameHeaderBg: string;
  frameHeaderText: string;
  frameBg: string;
  dividerStroke: string;
  dividerBg: string;
  lifelineStroke: string;
  activationFill: string;
  activationStroke: string;
  mutedText: string;
  shadowColor: string;
}

export const MAX_SOURCE_LENGTH = 60_000;
export const MAX_NODES = 250;
export const MAX_EDGES = 500;
export const MAX_SEQ_EVENTS = 300;
export const THEME_IDS: readonly ThemeId[] = ['paper', 'obsidian', 'blueprint', 'solarized'];
export const RANK_DIRS: readonly RankDir[] = ['TB', 'LR', 'BT', 'RL'];

export const THEMES: Record<ThemeId, ThemePalette> = {
  paper: {
    id: 'paper',
    bg: '#fafaf7',
    gridDot: '#e5e2d9',
    surface: '#ffffff',
    surfaceAlt: '#f2f0ea',
    nodeFill: '#ffffff',
    nodeStroke: '#334155',
    nodeText: '#111827',
    clusterFill: '#f1f4f9',
    clusterStroke: '#94a3b8',
    clusterText: '#334155',
    edgeStroke: '#475569',
    edgeLabelBg: '#fafaf7',
    edgeLabelText: '#1e293b',
    accent: '#2b4f8c',
    accentSoft: '#e4ecf9',
    accentText: '#ffffff',
    noteFill: '#fff8d6',
    noteStroke: '#d4b44a',
    noteText: '#423309',
    frameStroke: '#64748b',
    frameHeaderBg: '#e2e8f0',
    frameHeaderText: '#1e293b',
    frameBg: 'rgba(226, 232, 240, 0.22)',
    dividerStroke: '#94a3b8',
    dividerBg: '#e8edf5',
    lifelineStroke: '#94a3b8',
    activationFill: '#dbe7fb',
    activationStroke: '#2b4f8c',
    mutedText: '#64748b',
    shadowColor: 'rgba(15, 23, 42, 0.08)',
  },
  obsidian: {
    id: 'obsidian',
    bg: '#0f141b',
    gridDot: '#1f2937',
    surface: '#161e29',
    surfaceAlt: '#1e293b',
    nodeFill: '#1a2433',
    nodeStroke: '#58a6ff',
    nodeText: '#e6edf3',
    clusterFill: 'rgba(30, 41, 59, 0.55)',
    clusterStroke: '#475569',
    clusterText: '#cbd5e1',
    edgeStroke: '#8b9eb5',
    edgeLabelBg: '#0f141b',
    edgeLabelText: '#dbeafe',
    accent: '#58a6ff',
    accentSoft: '#163052',
    accentText: '#0b1220',
    noteFill: '#3b3216',
    noteStroke: '#d29922',
    noteText: '#f8e6a0',
    frameStroke: '#6e7681',
    frameHeaderBg: '#26303d',
    frameHeaderText: '#e6edf3',
    frameBg: 'rgba(88, 166, 255, 0.06)',
    dividerStroke: '#484f58',
    dividerBg: '#1f2937',
    lifelineStroke: '#475569',
    activationFill: '#1d3a5f',
    activationStroke: '#58a6ff',
    mutedText: '#8b949e',
    shadowColor: 'rgba(0, 0, 0, 0.35)',
  },
  blueprint: {
    id: 'blueprint',
    bg: '#0d2645',
    gridDot: '#1c4470',
    surface: '#12335b',
    surfaceAlt: '#184070',
    nodeFill: '#103159',
    nodeStroke: '#93c5fd',
    nodeText: '#f0f7ff',
    clusterFill: 'rgba(24, 64, 112, 0.42)',
    clusterStroke: '#60a5fa',
    clusterText: '#dbeafe',
    edgeStroke: '#bae6fd',
    edgeLabelBg: '#0d2645',
    edgeLabelText: '#f0f9ff',
    accent: '#38bdf8',
    accentSoft: '#15477d',
    accentText: '#08203a',
    noteFill: '#1e3a5f',
    noteStroke: '#fcd34d',
    noteText: '#fef3c7',
    frameStroke: '#7dd3fc',
    frameHeaderBg: '#1e4976',
    frameHeaderText: '#f0f9ff',
    frameBg: 'rgba(56, 189, 248, 0.08)',
    dividerStroke: '#60a5fa',
    dividerBg: '#163d69',
    lifelineStroke: '#3b82f6',
    activationFill: '#1e4f82',
    activationStroke: '#7dd3fc',
    mutedText: '#93c5fd',
    shadowColor: 'rgba(0, 10, 28, 0.4)',
  },
  solarized: {
    id: 'solarized',
    bg: '#fdf6e3',
    gridDot: '#ebe1c5',
    surface: '#eee8d5',
    surfaceAlt: '#e6dec6',
    nodeFill: '#fffbf0',
    nodeStroke: '#268bd2',
    nodeText: '#073642',
    clusterFill: 'rgba(238, 232, 213, 0.7)',
    clusterStroke: '#93a1a1',
    clusterText: '#586e75',
    edgeStroke: '#586e75',
    edgeLabelBg: '#fdf6e3',
    edgeLabelText: '#073642',
    accent: '#2aa198',
    accentSoft: '#dcefe8',
    accentText: '#ffffff',
    noteFill: '#f9eec3',
    noteStroke: '#b58900',
    noteText: '#4a3a00',
    frameStroke: '#839496',
    frameHeaderBg: '#e4dcc2',
    frameHeaderText: '#073642',
    frameBg: 'rgba(38, 139, 210, 0.06)',
    dividerStroke: '#93a1a1',
    dividerBg: '#eee8d5',
    lifelineStroke: '#93a1a1',
    activationFill: '#d3e9f5',
    activationStroke: '#268bd2',
    mutedText: '#657b83',
    shadowColor: 'rgba(7, 54, 66, 0.09)',
  },
};

export interface TemplateDef {
  id: string;
  formatHint: DetectedFormat;
  source: string;
}

export const TEMPLATES: readonly TemplateDef[] = [
  {
    id: 'dot-microservices',
    formatHint: 'dot',
    source: `digraph MicroservicesMesh {
  rankdir=LR;
  label="Edge-to-Data Microservices Mesh";

  client [shape=ellipse, label="Web & Mobile\\nClients", fillcolor="#e0f2fe"];
  cdn [shape=box, label="CDN + WAF", fillcolor="#e2e8f0"];

  subgraph cluster_edge {
    label="API Gateway Tier";
    gw [shape=box, label="API Gateway\\n(Envoy)"];
    auth [shape=diamond, label="JWT\\nValid?"];
    rl [shape=box, label="Rate Limiter\\n(Redis)"];
  }

  subgraph cluster_services {
    label="Core Services";
    orders [shape=box, label="Orders\\nService"];
    billing [shape=box, label="Billing\\nService"];
    notify [shape=box, label="Notifier\\nWorker"];
  }

  bus [shape=queue, label="Event Bus\\n(Kafka)", fillcolor="#fef3c7"];
  db [shape=cylinder, label="PostgreSQL\\nPrimary", fillcolor="#dcfce7"];
  reject [shape=box, label="401 Denied", fillcolor="#fee2e2"];

  client -> cdn [label="HTTPS"];
  cdn -> gw [label="TLS 1.3"];
  gw -> rl [label="check quota"];
  gw -> auth [label="verify"];
  auth -> reject [label="no", style=dashed, color="#dc2626"];
  auth -> orders [label="yes"];
  orders -> db [label="SQL R/W"];
  orders -> bus [label="OrderCreated", style=dashed];
  bus -> billing [label="charge"];
  bus -> notify [label="email/push"];
  billing -> db [label="ledger"];
}`,
  },
  {
    id: 'dot-compiler-ast',
    formatHint: 'dot',
    source: `digraph CompilerPipeline {
  rankdir=TB;
  label="Static Compiler Frontend & Optimizer";

  src [shape=plaintext, label="source.ts"];
  lexer [shape=box, label="Lexer\\n(Token Stream)"];
  parser [shape=box, label="Recursive Descent\\nParser"];
  ast [shape=record, label="{AST Node | {Program | Stmt[]}}"];
  binder [shape=box, label="Symbol Binder\\n& Scope Check"];
  checker [shape=box, label="Type Checker\\n(Inference)"];
  ir [shape=box, label="SSA IR\\nLowering"];
  opt [shape=diamond, label="Pass:\\nFixed Point?"];
  dce [shape=box, label="Dead Code\\nElimination"];
  codegen [shape=box, label="Machine Code\\nEmitter"];
  bin [shape=cylinder, label="Binary\\nArtifact"];

  src -> lexer [label="UTF-8"];
  lexer -> parser [label="tokens"];
  parser -> ast;
  ast -> binder;
  binder -> checker [label="symbols"];
  checker -> ir [label="typed AST"];
  ir -> opt;
  opt -> dce [label="no"];
  dce -> opt [style=dashed, label="iterate"];
  opt -> codegen [label="yes"];
  codegen -> bin [label="ELF / WASM"];
}`,
  },
  {
    id: 'dot-state-machine',
    formatHint: 'dot',
    source: `digraph OrderStateMachine {
  rankdir=LR;
  label="Order Fulfillment Lifecycle";

  idle [shape=circle, label="Start"];
  pending [shape=box, label="Pending\\nPayment"];
  paid [shape=box, label="Paid"];
  picking [shape=box, label="Warehouse\\nPicking"];
  shipped [shape=box, label="In Transit"];
  delivered [shape=ellipse, label="Delivered", fillcolor="#dcfce7"];
  refund [shape=diamond, label="Refund\\nApproved?"];
  cancelled [shape=ellipse, label="Cancelled", fillcolor="#fee2e2"];

  idle -> pending [label="checkout"];
  pending -> paid [label="webhook: ok"];
  pending -> cancelled [label="timeout 15m", style=dashed];
  pending -> pending [label="retry card"];
  paid -> picking [label="reserve stock"];
  paid -> refund [label="buyer cancel"];
  picking -> shipped [label="handoff carrier"];
  shipped -> delivered [label="POD signed"];
  shipped -> refund [label="lost parcel", style=dashed];
  refund -> cancelled [label="yes"];
  refund -> paid [label="no", style=dashed];
}`,
  },
  {
    id: 'dot-vpc-topology',
    formatHint: 'dot',
    source: `digraph CloudVpc {
  rankdir=TB;
  label="Multi-AZ Cloud VPC Topology";

  internet [shape=ellipse, label="Public Internet"];
  igw [shape=box, label="Internet Gateway"];

  subgraph cluster_vpc {
    label="VPC 10.0.0.0/16";

    subgraph cluster_public {
      label="Public Subnet (DMZ)";
      alb [shape=box, label="Application LB"];
      nat [shape=box, label="NAT Gateway"];
    }

    subgraph cluster_private {
      label="Private App Subnet";
      api_a [shape=box, label="App Pod AZ-a"];
      api_b [shape=box, label="App Pod AZ-b"];
    }

    subgraph cluster_data {
      label="Isolated Data Tier";
      pg_primary [shape=cylinder, label="Postgres Primary"];
      pg_replica [shape=cylinder, label="Read Replica"];
      redis [shape=cylinder, label="Redis Cluster"];
    }
  }

  internet -> igw;
  igw -> alb [label="443"];
  alb -> api_a;
  alb -> api_b;
  api_a -> nat [style=dashed, label="egress"];
  api_a -> pg_primary [label="write"];
  api_b -> pg_replica [label="read"];
  pg_primary -> pg_replica [style=dashed, label="WAL sync"];
  api_a -> redis;
  api_b -> redis;
}`,
  },
  {
    id: 'puml-oauth2',
    formatHint: 'plantuml-sequence',
    source: `@startuml
title OAuth 2.0 Authorization Code + PKCE
autonumber

actor "User" as user
participant "Browser SPA" as spa
participant "Auth Server" as auth
database "Token Store" as db
participant "Resource API" as api

user -> spa : Click Sign In
spa -> spa : Generate code_verifier & challenge
spa -> auth : GET /authorize?code_challenge=...
auth -> user : Render login & consent screen
user -> auth : Approve scopes
auth --> spa : 302 Redirect (?code=AUTH_CODE)

note right of spa : Exchange code using\\ncode_verifier (no client secret)

spa -> auth : POST /token (code, verifier)
activate auth
auth -> db : Validate code & PKCE hash
activate db
db --> auth : Hash matches
deactivate db

alt Valid PKCE challenge
  auth --> spa : 200 OK (access_token, id_token)
else Verification failed
  auth --> spa : 400 invalid_grant
end
deactivate auth

spa -> api : GET /v1/profile (Bearer token)
activate api
api --> spa : 200 OK (JSON profile)
deactivate api
@enduml`,
  },
  {
    id: 'puml-payment-webhook',
    formatHint: 'plantuml-sequence',
    source: `@startuml
title Idempotent Payment Webhook Processing
autonumber

participant "Payment PSP" as psp
participant "Webhook API" as hook
database "Events DB" as db
queue "Job Queue" as q
participant "Fulfillment" as fulfill

psp -> hook : POST /webhooks/stripe (sig)
activate hook
hook -> hook : Verify HMAC signature

alt Signature invalid
  hook --> psp : 401 Unauthorized
else Signature valid
  hook -> db : INSERT event_id (idempotency key)
  activate db
  alt Duplicate event_id
    db --> hook : Conflict (already seen)
    hook --> psp : 200 OK (ignored)
  else New event
    db --> hook : Inserted
    hook ->> q : Enqueue charge.succeeded
    hook --> psp : 200 OK (accepted)
  end
  deactivate db
end
deactivate hook

== Async Worker Execution ==

loop Up to 3 retries on transient error
  q -> fulfill : Process order #4821
  activate fulfill
  fulfill -> db : Mark order fulfilled
  fulfill --> q : ACK
  deactivate fulfill
end
@enduml`,
  },
  {
    id: 'puml-cache-aside',
    formatHint: 'plantuml-sequence',
    source: `@startuml
title Cache-Aside Read & Write-Through Invalidation

actor "Client" as client
participant "Catalog Service" as svc
database "Redis Cache" as cache
database "PostgreSQL" as pg

== Read Path ==
client -> svc : GET /items/sku-99
activate svc
svc -> cache : GET item:sku-99
activate cache
alt Cache hit
  cache --> svc : JSON payload
  svc --> client : 200 OK (X-Cache: HIT)
else Cache miss
  cache --> svc : nil
  svc -> pg : SELECT * FROM items WHERE sku = 'sku-99'
  activate pg
  pg --> svc : Row data
  deactivate pg
  svc -> cache : SETEX item:sku-99 300s JSON
  svc --> client : 200 OK (X-Cache: MISS)
end
deactivate cache
deactivate svc

== Write Path ==
note over client, pg : Invalidate cache after DB commit to avoid stale reads
client -> svc : PATCH /items/sku-99 (price)
activate svc
svc -> pg : UPDATE items SET price = ?
pg --> svc : 1 row updated
svc -> cache : DEL item:sku-99
svc --> client : 204 No Content
deactivate svc
@enduml`,
  },
  {
    id: 'puml-incident-escalation',
    formatHint: 'plantuml-graph',
    source: `@startuml
title Incident Detection & Escalation Topology
left to right direction

package "Observability" {
  component "Metrics (Prometheus)" as metrics
  component "Logs (Loki)" as logs
  component "Traces (Tempo)" as traces
}

package "Alert Routing" {
  component "Alertmanager" as am
  component "PagerDuty" as pd
  component "Slack #incidents" as slack
}

package "Response Teams" {
  actor "Primary On-Call" as l1
  actor "Secondary SRE" as l2
  component "Postmortem Wiki" as wiki
}

database "Runbooks DB" as runbooks

metrics --> am : SLO burn > 2%
logs --> am : Error spike
traces --> am : P99 > 800ms
am --> slack : Warn severity
am --> pd : Critical page
pd --> l1 : Page (0m)
l1 --> runbooks : Execute triage
l1 --> l2 : Escalate (15m)
l1 --> wiki : Draft RCA
l2 --> wiki : Add action items
@enduml`,
  },
];

// ---------------------------------------------------------------------------
// Utility & Safety helpers
// ---------------------------------------------------------------------------

export function escapeXml(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const NAMED_COLOR_RE = /^[a-zA-Z]{3,20}$/;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNC_COLOR_RE = /^(?:rgb|rgba|hsl|hsla)\(\s*[\d.%\s,/]+\)$/i;

export function sanitizeColor(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const trimmed = input.trim();
  if (HEX_COLOR_RE.test(trimmed) || FUNC_COLOR_RE.test(trimmed) || NAMED_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function unquote(raw: string): string {
  const s = raw.trim();
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    return s
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\n|\\l|\\r/g, '\n')
      .replace(/\\\\/g, '\\');
  }
  return s.replace(/\\n|\\l|\\r/g, '\n');
}

function normalizeMultiline(s: string): string[] {
  return s
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());
}

function flattenRecordLabel(label: string): string {
  if (!label.includes('{') && !label.includes('|')) return label;
  const parts = label
    .replace(/[{}]/g, ' ')
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join('\n') : label;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    if (ch === 'i' || ch === 'l' || ch === 'I' || ch === '.' || ch === ',' || ch === ':' || ch === ';') {
      width += fontSize * 0.34;
    } else if (ch === 'm' || ch === 'w' || ch === 'M' || ch === 'W') {
      width += fontSize * 0.82;
    } else if (ch >= '\u2000') {
      width += fontSize * 0.92;
    } else {
      width += fontSize * 0.56;
    }
  }
  return width;
}

function maxLineWidth(lines: string[], fontSize: number): number {
  const widths: number[] = lines.map((line) => estimateTextWidth(line, fontSize));
  return widths.reduce((best, val) => (val > best ? val : best), 0);
}

function normalizeRankDir(raw: string | undefined): RankDir | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase();
  if (upper === 'TB' || upper === 'TD') return 'TB';
  if (upper === 'LR' || upper === 'BT' || upper === 'RL') return upper;
  return undefined;
}

function normalizeShape(raw: string | undefined): NodeShape {
  const s = (raw ?? 'box').trim().toLowerCase();
  if (
    s === 'box' ||
    s === 'rect' ||
    s === 'rectangle' ||
    s === 'square' ||
    s === 'box3d' ||
    s === 'tab'
  ) {
    return 'box';
  }
  if (s === 'ellipse' || s === 'oval') return 'ellipse';
  if (s === 'diamond' || s === 'mdiamond') return 'diamond';
  if (s === 'circle' || s === 'doublecircle' || s === 'point') return 'circle';
  if (s === 'cylinder' || s === 'database' || s === 'folder') return 'cylinder';
  if (s === 'record' || s === 'mrecord') return 'record';
  if (s === 'plaintext' || s === 'plain' || s === 'none') return 'plaintext';
  if (s === 'component') return 'component';
  if (s === 'actor') return 'actor';
  if (s === 'queue' || s === 'cds') return 'queue';
  if (s === 'usecase') return 'usecase';
  return 'box';
}

function stripBlockComments(input: string, isPlantUml: boolean): string {
  if (isPlantUml) {
    return input.replace(/\/'[\s\S]*?'\//g, (match) => match.replace(/[^\n]/g, ' '));
  }
  return input.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
}

// ---------------------------------------------------------------------------
// Format Auto-Detection
// ---------------------------------------------------------------------------

export function detectFormat(source: string): DetectedFormat {
  const cleaned = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/'[\s\S]*?'\//g, '')
    .trim();

  if (/^\s*(?:strict\s+)?(?:di)?graph\b/im.test(cleaned)) {
    return 'dot';
  }

  const hasStartUml = /@startuml\b/i.test(cleaned);
  const hasSeqKeywords =
    /^\s*(?:participant|actor|boundary|control|entity|database|collections|queue|autonumber|activate|deactivate|alt|opt|loop|par|critical|break)\b/im.test(
      cleaned,
    ) || /^\s*note\s+(?:left|right|over)\b/im.test(cleaned);
  const hasGraphKeywords =
    /^\s*(?:package|component|rectangle|cloud|frame|folder|state|left\s+to\s+right\s+direction|top\s+to\s+bottom\s+direction)\b/im.test(
      cleaned,
    ) || /\[\*\]/.test(cleaned);
  const hasSeqArrowColon = /^\s*(?:"[^"]+"|[\w.-]+)\s*(?:<<|--|<)?-(?:-|>|>>)?\s*(?:"[^"]+"|[\w.-]+)\s*:/m.test(
    cleaned,
  );

  if (hasStartUml) {
    if (hasGraphKeywords && !/^\s*(?:participant|autonumber|activate|deactivate|alt|loop)\b/im.test(cleaned)) {
      return 'plantuml-graph';
    }
    if (hasSeqKeywords || hasSeqArrowColon) {
      return 'plantuml-sequence';
    }
    if (hasGraphKeywords) {
      return 'plantuml-graph';
    }
    return 'plantuml-sequence';
  }

  if (hasGraphKeywords && !/^\s*(?:participant|autonumber|activate)\b/im.test(cleaned)) {
    return 'plantuml-graph';
  }
  if (hasSeqKeywords) {
    return 'plantuml-sequence';
  }
  if (/^\s*[\w".-]+\s*(?:->|--)\s*[\w".-]+.*\[[^\]]*=/.test(cleaned) || /^\s*rankdir\s*=/im.test(cleaned)) {
    return 'dot';
  }
  if (hasSeqArrowColon) {
    return 'plantuml-sequence';
  }
  return 'dot';
}

// ---------------------------------------------------------------------------
// Graphviz DOT Parser
// ---------------------------------------------------------------------------

interface ScopeState {
  clusterId?: string;
  nodeDefaults: Record<string, string>;
  edgeDefaults: Record<string, string>;
}

function parseDotAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let i = 0;
  const len = raw.length;
  while (i < len) {
    while (i < len && /[\s,;]/.test(raw[i])) i++;
    if (i >= len) break;
    let key = '';
    while (i < len && /[^\s=,;\]]/.test(raw[i])) {
      key += raw[i++];
    }
    while (i < len && /\s/.test(raw[i])) i++;
    if (!key) break;
    if (raw[i] !== '=') {
      attrs[key.toLowerCase()] = 'true';
      continue;
    }
    i++; // skip '='
    while (i < len && /\s/.test(raw[i])) i++;
    let value = '';
    if (raw[i] === '"') {
      i++;
      while (i < len) {
        if (raw[i] === '\\' && i + 1 < len) {
          value += raw[i] + raw[i + 1];
          i += 2;
          continue;
        }
        if (raw[i] === '"') {
          i++;
          break;
        }
        value += raw[i++];
      }
      attrs[key.toLowerCase()] = unquote('"' + value + '"');
    } else if (raw[i] === '<') {
      let depth = 0;
      while (i < len) {
        const ch = raw[i++];
        if (ch === '<') depth++;
        if (ch === '>') depth--;
        value += ch;
        if (depth === 0) break;
      }
      attrs[key.toLowerCase()] = value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    } else {
      while (i < len && /[^,;\]]/.test(raw[i])) {
        value += raw[i++];
      }
      attrs[key.toLowerCase()] = value.trim();
    }
  }
  return attrs;
}

function readDotToken(stmt: string, start: number): { token: string; next: number } {
  let i = start;
  while (i < stmt.length && /\s/.test(stmt[i])) i++;
  if (i >= stmt.length) return { token: '', next: i };
  if (stmt[i] === '"') {
    let val = '"';
    i++;
    while (i < stmt.length) {
      if (stmt[i] === '\\' && i + 1 < stmt.length) {
        val += stmt[i] + stmt[i + 1];
        i += 2;
        continue;
      }
      val += stmt[i];
      if (stmt[i] === '"') {
        i++;
        break;
      }
      i++;
    }
    return { token: unquote(val), next: i };
  }
  let tok = '';
  while (i < stmt.length && !/[\s\[;={}\-<>]/.test(stmt[i])) {
    tok += stmt[i++];
  }
  // strip trailing port suffix like node:port
  const portIdx = tok.indexOf(':');
  if (portIdx > 0) {
    tok = tok.slice(0, portIdx);
  }
  return { token: tok, next: i };
}

function splitAttrBlock(text: string): { head: string; attrs: Record<string, string> } {
  let inQuote = false;
  let bracketStart = -1;
  let bracketEnd = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && inQuote) {
      i++;
      continue;
    }
    if (ch === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (!inQuote && ch === '[' && bracketStart === -1) {
      bracketStart = i;
    } else if (!inQuote && ch === ']' && bracketStart !== -1) {
      bracketEnd = i;
      break;
    }
  }
  if (bracketStart === -1 || bracketEnd === -1) {
    return { head: text.trim(), attrs: {} };
  }
  const head = text.slice(0, bracketStart).trim();
  const attrStr = text.slice(bracketStart + 1, bracketEnd);
  return { head, attrs: parseDotAttrs(attrStr) };
}

export function parseDot(source: string): ParsedGraph {
  const withoutComments = stripBlockComments(source, false);
  const rawLines = withoutComments.split(/\r?\n/);
  const warnings: ParseWarning[] = [];

  let directed = true;
  let title = '';
  let rankDir: RankDir = 'TB';

  const nodeMap = new Map<string, GraphNode>();
  const clusterMap = new Map<string, GraphCluster>();
  const edges: GraphEdge[] = [];

  const ensureNode = (id: string, scope: ScopeState, extra?: Record<string, string>): GraphNode => {
    const existing = nodeMap.get(id);
    const merged: Record<string, string> = { ...scope.nodeDefaults, ...(extra ?? {}) };
    if (existing) {
      if (extra) {
        if (extra.label !== undefined) {
          existing.label = existing.shape === 'record' || extra.shape === 'record'
            ? flattenRecordLabel(extra.label)
            : extra.label;
        }
        if (extra.shape !== undefined) {
          existing.shape = normalizeShape(extra.shape);
          if (existing.shape === 'record') {
            existing.label = flattenRecordLabel(existing.label);
          }
        }
        if (extra.fillcolor !== undefined) existing.fillColor = sanitizeColor(extra.fillcolor);
        if (extra.color !== undefined) existing.strokeColor = sanitizeColor(extra.color);
        if (extra.fontcolor !== undefined) existing.fontColor = sanitizeColor(extra.fontcolor);
        if (extra.style !== undefined) existing.style = extra.style.toLowerCase();
      }
      if (!existing.clusterId && scope.clusterId) {
        existing.clusterId = scope.clusterId;
        const c = clusterMap.get(scope.clusterId);
        if (c && !c.nodeIds.includes(id)) c.nodeIds.push(id);
      }
      return existing;
    }
    const shape = normalizeShape(merged.shape);
    const rawLabel = merged.label ?? id;
    const node: GraphNode = {
      id,
      label: shape === 'record' ? flattenRecordLabel(rawLabel) : rawLabel,
      shape,
      fillColor: sanitizeColor(merged.fillcolor),
      strokeColor: sanitizeColor(merged.color),
      fontColor: sanitizeColor(merged.fontcolor),
      style: merged.style?.toLowerCase(),
      clusterId: scope.clusterId,
    };
    nodeMap.set(id, node);
    if (scope.clusterId) {
      const c = clusterMap.get(scope.clusterId);
      if (c && !c.nodeIds.includes(id)) c.nodeIds.push(id);
    }
    return node;
  };

  // Tokenize into structural events line by line
  const scopeStack: ScopeState[] = [{ nodeDefaults: {}, edgeDefaults: {} }];
  let enteredRoot = false;
  let anonymousClusterIdx = 0;

  const currentScope = (): ScopeState => scopeStack[scopeStack.length - 1];

  const handleStatement = (rawStmt: string, lineNo: number): void => {
    const stmt = rawStmt.trim().replace(/;+$/, '').trim();
    if (!stmt) return;

    // Graph header without brace already stripped or standalone
    const headerMatch = stmt.match(/^(?:strict\s+)?(digraph|graph)\b(?:\s+("[^"]*"|[\w.-]+))?$/i);
    if (headerMatch && !enteredRoot) {
      directed = headerMatch[1].toLowerCase() === 'digraph';
      if (headerMatch[2]) title = unquote(headerMatch[2]);
      return;
    }

    // Graph-level assignments like rankdir=LR or label="Title"
    const assignMatch = stmt.match(/^([a-zA-Z_][\w]*)\s*=\s*([\s\S]+)$/);
    if (assignMatch && !stmt.includes('->') && !stmt.includes('--')) {
      const key = assignMatch[1].toLowerCase();
      const val = unquote(assignMatch[2]);
      const scope = currentScope();
      if (scope.clusterId) {
        const c = clusterMap.get(scope.clusterId);
        if (c) {
          if (key === 'label') c.label = val;
          else if (key === 'bgcolor' || key === 'fillcolor') c.fillColor = sanitizeColor(val);
          else if (key === 'color') c.strokeColor = sanitizeColor(val);
          else if (key === 'style') c.style = val.toLowerCase();
        }
      } else {
        if (key === 'rankdir') {
          const rd = normalizeRankDir(val);
          if (rd) rankDir = rd;
          else warnings.push({ line: lineNo, message: `Unknown rankdir "${val}"` });
        } else if (key === 'label') {
          title = val;
        }
      }
      return;
    }

    // Default attribute statements: node [...], edge [...], graph [...]
    const defMatch = stmt.match(/^(node|edge|graph)\s*\[([\s\S]*)\]$/i);
    if (defMatch) {
      const kind = defMatch[1].toLowerCase();
      const attrs = parseDotAttrs(defMatch[2]);
      const scope = currentScope();
      if (kind === 'node') {
        scope.nodeDefaults = { ...scope.nodeDefaults, ...attrs };
      } else if (kind === 'edge') {
        scope.edgeDefaults = { ...scope.edgeDefaults, ...attrs };
      } else if (kind === 'graph') {
        if (scope.clusterId) {
          const c = clusterMap.get(scope.clusterId);
          if (c) {
            if (attrs.label) c.label = attrs.label;
            if (attrs.bgcolor || attrs.fillcolor) c.fillColor = sanitizeColor(attrs.bgcolor ?? attrs.fillcolor);
            if (attrs.color) c.strokeColor = sanitizeColor(attrs.color);
          }
        } else {
          if (attrs.rankdir) {
            const rd = normalizeRankDir(attrs.rankdir);
            if (rd) rankDir = rd;
          }
          if (attrs.label) title = attrs.label;
        }
      }
      return;
    }

    // Edge or node statement
    const { head, attrs } = splitAttrBlock(stmt);
    if (!head) return;

    // Detect chained edge operators outside quotes
    const parts: string[] = [];
    const ops: boolean[] = [];
    let cursor = 0;
    let inQ = false;
    let segStart = 0;
    while (cursor < head.length) {
      const ch = head[cursor];
      if (ch === '\\' && inQ) {
        cursor += 2;
        continue;
      }
      if (ch === '"') {
        inQ = !inQ;
        cursor++;
        continue;
      }
      if (!inQ && ch === '-' && (head[cursor + 1] === '>' || head[cursor + 1] === '-')) {
        parts.push(head.slice(segStart, cursor).trim());
        ops.push(head[cursor + 1] === '>');
        cursor += 2;
        segStart = cursor;
        continue;
      }
      cursor++;
    }
    parts.push(head.slice(segStart).trim());

    if (parts.length > 1) {
      const scope = currentScope();
      const mergedEdge: Record<string, string> = { ...scope.edgeDefaults, ...attrs };
      const nodeIds: string[] = [];
      for (const p of parts) {
        const { token } = readDotToken(p, 0);
        if (!token) {
          warnings.push({ line: lineNo, message: 'Malformed edge endpoint' });
          return;
        }
        ensureNode(token, scope);
        nodeIds.push(token);
      }
      for (let i = 0; i < nodeIds.length - 1; i++) {
        edges.push({
          from: nodeIds[i],
          to: nodeIds[i + 1],
          label: mergedEdge.label ?? '',
          directed: ops[i] && directed,
          dashed: (mergedEdge.style ?? '').toLowerCase().includes('dashed') || (mergedEdge.style ?? '').toLowerCase().includes('dotted'),
          color: sanitizeColor(mergedEdge.color),
          weight: Number(mergedEdge.weight) || 1,
        });
      }
      return;
    }

    // Standalone node declaration
    const { token } = readDotToken(head, 0);
    if (token && /^[a-zA-Z0-9_.\u00C0-\u024F\u1E00-\u1EFF-]+$/.test(token)) {
      ensureNode(token, currentScope(), attrs);
      return;
    }
    warnings.push({ line: lineNo, message: `Ignored DOT statement: ${stmt.slice(0, 48)}` });
  };

  let buffer = '';
  let bufferLine = 1;
  let inQuote = false;
  let bracketDepth = 0;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const lineNo = lineIdx + 1;
    let line = rawLines[lineIdx];
    // Strip // and leading # comments outside quotes
    const trimmedStart = line.trimStart();
    if (trimmedStart.startsWith('#')) continue;
    let stripped = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '\\' && q) {
        stripped += ch + (line[i + 1] ?? '');
        i++;
        continue;
      }
      if (ch === '"') q = !q;
      if (!q && ch === '/' && line[i + 1] === '/') break;
      stripped += ch;
    }
    line = stripped;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '\\' && inQuote) {
        buffer += ch + (line[i + 1] ?? '');
        i++;
        continue;
      }
      if (ch === '"') {
        inQuote = !inQuote;
        buffer += ch;
        continue;
      }
      if (!inQuote) {
        if (ch === '[') bracketDepth++;
        else if (ch === ']' && bracketDepth > 0) bracketDepth--;

        if (ch === '{' && bracketDepth === 0) {
          const prefix = buffer.trim();
          buffer = '';
          const rootMatch = prefix.match(/^(?:strict\s+)?(digraph|graph)\b(?:\s+("[^"]*"|[\w.-]+))?$/i);
          if (rootMatch && !enteredRoot) {
            directed = rootMatch[1].toLowerCase() === 'digraph';
            if (rootMatch[2]) title = unquote(rootMatch[2]);
            enteredRoot = true;
          } else {
            const subMatch = prefix.match(/^subgraph\b(?:\s+("[^"]*"|[\w.-]+))?/i);
            const parent = currentScope();
            if (subMatch) {
              const rawId = subMatch[1] ? unquote(subMatch[1]) : `cluster_anon_${anonymousClusterIdx++}`;
              const isCluster = rawId.toLowerCase().startsWith('cluster') || prefix.toLowerCase().includes('cluster');
              if (isCluster) {
                clusterMap.set(rawId, {
                  id: rawId,
                  label: rawId.replace(/^cluster_?/i, '').replaceAll('_', ' '),
                  parentId: parent.clusterId,
                  nodeIds: [],
                });
                scopeStack.push({
                  clusterId: rawId,
                  nodeDefaults: { ...parent.nodeDefaults },
                  edgeDefaults: { ...parent.edgeDefaults },
                });
              } else {
                scopeStack.push({
                  clusterId: parent.clusterId,
                  nodeDefaults: { ...parent.nodeDefaults },
                  edgeDefaults: { ...parent.edgeDefaults },
                });
              }
            } else {
              scopeStack.push({
                clusterId: parent.clusterId,
                nodeDefaults: { ...parent.nodeDefaults },
                edgeDefaults: { ...parent.edgeDefaults },
              });
            }
          }
          bufferLine = lineNo;
          continue;
        }
        if (ch === '}' && bracketDepth === 0) {
          if (buffer.trim()) {
            handleStatement(buffer, bufferLine);
            buffer = '';
          }
          if (scopeStack.length > 1) {
            scopeStack.pop();
          }
          bufferLine = lineNo;
          continue;
        }
        if (ch === ';' && bracketDepth === 0) {
          if (buffer.trim()) {
            handleStatement(buffer, bufferLine);
          }
          buffer = '';
          bufferLine = lineNo;
          continue;
        }
      }
      if (!buffer.trim() && /\s/.test(ch)) {
        bufferLine = lineNo;
        continue;
      }
      buffer += ch;
    }

    // Allow newline-terminated statements when not inside quotes or brackets
    if (!inQuote && bracketDepth === 0 && buffer.trim()) {
      const t = buffer.trim();
      if (!/^(?:strict\s+)?(?:digraph|graph|subgraph)\b/i.test(t) || t.includes('=') || t.includes('[')) {
        handleStatement(buffer, bufferLine);
        buffer = '';
      } else {
        buffer += ' ';
      }
    } else if (buffer) {
      buffer += '\n';
    }
  }

  if (buffer.trim()) {
    handleStatement(buffer, bufferLine);
  }
  if (inQuote) {
    warnings.push({ line: rawLines.length, message: 'Unclosed quotation mark at end of input' });
  }
  if (scopeStack.length > 1) {
    warnings.push({ line: rawLines.length, message: 'Unclosed brace block at end of input' });
  }

  // Retain clusters that directly own nodes or contain a non-empty child cluster
  const keepClusters = new Set<string>();
  for (const c of clusterMap.values()) {
    if (c.nodeIds.length > 0) {
      keepClusters.add(c.id);
      let parentId = c.parentId;
      while (parentId && !keepClusters.has(parentId) && clusterMap.has(parentId)) {
        keepClusters.add(parentId);
        parentId = clusterMap.get(parentId)!.parentId;
      }
    }
  }

  return {
    kind: 'dot',
    title,
    rankDir,
    directed,
    nodes: [...nodeMap.values()],
    edges,
    clusters: [...clusterMap.values()].filter((c) => keepClusters.has(c.id)),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// PlantUML Sequence Diagram Parser
// ---------------------------------------------------------------------------

const PARTICIPANT_KINDS = new Set<ParticipantKind>([
  'participant',
  'actor',
  'boundary',
  'control',
  'entity',
  'database',
  'collections',
  'queue',
]);

function parseSeqEndpoint(raw: string): string {
  const s = unquote(raw.trim());
  return s.replace(/\s+/g, ' ').trim();
}

export function parsePlantUmlSequence(source: string): ParsedSequence {
  const withoutComments = stripBlockComments(source, true);
  const lines = withoutComments.split(/\r?\n/);
  const warnings: ParseWarning[] = [];

  let title = '';
  let autonumber = false;
  let autonumberStart = 1;
  const participantMap = new Map<string, SeqParticipant>();
  const labelToId = new Map<string, string>();
  const events: SeqEvent[] = [];

  const ensureParticipant = (ref: string): string => {
    const clean = parseSeqEndpoint(ref);
    if (participantMap.has(clean)) return clean;
    const mapped = labelToId.get(clean);
    if (mapped) return mapped;
    participantMap.set(clean, {
      id: clean,
      label: clean,
      kind: 'participant',
    });
    labelToId.set(clean, clean);
    return clean;
  };

  let i = 0;
  while (i < lines.length) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    i++;

    if (!raw || raw.startsWith("'") || /^@(?:start|end)uml\b/i.test(raw)) continue;
    if (/^(?:skinparam|hide|show|scale|header|footer|legend|end\s+legend|box|end\s+box|create|destroy|ref\b)/i.test(raw)) {
      continue;
    }

    // title ...
    const titleMatch = raw.match(/^title\s+(.+)$/i);
    if (titleMatch) {
      title = unquote(titleMatch[1]);
      continue;
    }

    // autonumber [start]
    const autoMatch = raw.match(/^autonumber(?:\s+(\d+))?/i);
    if (autoMatch) {
      autonumber = true;
      if (autoMatch[1]) autonumberStart = Math.max(1, Number.parseInt(autoMatch[1], 10));
      continue;
    }

    // Divider == label ==
    const divMatch = raw.match(/^==\s*(.*?)\s*==$/);
    if (divMatch) {
      events.push({ type: 'divider', label: divMatch[1].trim(), line: lineNo });
      continue;
    }

    // Spacer ... or ... label ...
    const spaceMatch = raw.match(/^\.{3}\s*(.*?)\s*\.{3}$/) ?? raw.match(/^\.{3}$/);
    if (spaceMatch) {
      events.push({ type: 'spacer', label: (spaceMatch[1] ?? '').trim(), line: lineNo });
      continue;
    }

    // Participant declaration
    const partMatch = raw.match(
      /^(participant|actor|boundary|control|entity|database|collections|queue)\s+("[^"]+"|\S+)(?:\s+as\s+("[^"]+"|\S+))?(?:\s+(#[0-9a-fA-F]{3,8}|[a-zA-Z]+))?$/i,
    );
    if (partMatch) {
      const kind = partMatch[1].toLowerCase() as ParticipantKind;
      if (PARTICIPANT_KINDS.has(kind)) {
        const display = unquote(partMatch[2]);
        const alias = partMatch[3] ? unquote(partMatch[3]) : display;
        const color = sanitizeColor(partMatch[4]);
        participantMap.set(alias, { id: alias, label: display, kind, color });
        labelToId.set(display, alias);
        continue;
      }
    }

    // activate / deactivate
    const actMatch = raw.match(/^(activate|deactivate)\s+("[^"]+"|\S+)/i);
    if (actMatch) {
      const target = ensureParticipant(actMatch[2]);
      events.push({
        type: actMatch[1].toLowerCase() === 'activate' ? 'activate' : 'deactivate',
        target,
        line: lineNo,
      });
      continue;
    }

    // Frame blocks: alt/opt/loop/par/group/break/critical
    const frameStartMatch = raw.match(/^(alt|opt|loop|par|group|break|critical)\b(?:\s+(.*))?$/i);
    if (frameStartMatch) {
      events.push({
        type: 'frame-start',
        kind: frameStartMatch[1].toLowerCase(),
        condition: (frameStartMatch[2] ?? '').trim(),
        line: lineNo,
      });
      continue;
    }
    const elseMatch = raw.match(/^else\b(?:\s+(.*))?$/i);
    if (elseMatch) {
      events.push({
        type: 'frame-else',
        condition: (elseMatch[1] ?? '').trim(),
        line: lineNo,
      });
      continue;
    }
    if (/^end$/i.test(raw)) {
      events.push({ type: 'frame-end', line: lineNo });
      continue;
    }

    // Notes: single-line or multi-line
    const noteMatch = raw.match(
      /^note\s+(left|right|over)(?:\s+of)?\s+((?:"[^"]+"|[^,:]+)(?:\s*,\s*(?:"[^"]+"|[^:]+))?)\s*(?::\s*(.*))?$/i,
    );
    if (noteMatch) {
      const position = noteMatch[1].toLowerCase() as 'left' | 'right' | 'over';
      const targets = noteMatch[2]
        .split(',')
        .map((t) => ensureParticipant(t.trim()))
        .filter(Boolean);
      let text = (noteMatch[3] ?? '').trim();
      if (!noteMatch[3] && !raw.includes(':')) {
        const body: string[] = [];
        while (i < lines.length) {
          const nl = lines[i].trim();
          i++;
          if (/^end\s+note$/i.test(nl)) break;
          body.push(nl);
        }
        text = body.join('\n');
      }
      events.push({ type: 'note', position, targets, text, line: lineNo });
      continue;
    }

    // Message arrow: A -> B : text
    const msgMatch = raw.match(
      /^("[^"]+"|[^\s<>\-:]+)\s*(<--|-->>|-->|<<-|<-|->>|->)\s*("[^"]+"|[^\s:]+?)(\+\+|--)?\s*(?::\s*(.*))?$/,
    );
    if (msgMatch) {
      const rawA = msgMatch[1];
      const arrow = msgMatch[2];
      const rawB = msgMatch[3];
      const shorthand = msgMatch[4];
      const label = (msgMatch[5] ?? '').trim();

      let from = ensureParticipant(rawA);
      let to = ensureParticipant(rawB);
      let style: SeqArrowStyle = 'sync';
      if (arrow === '-->') style = 'return';
      else if (arrow === '->>') style = 'async';
      else if (arrow === '-->>') style = 'async-return';
      else if (arrow === '<-') {
        [from, to] = [to, from];
        style = 'sync';
      } else if (arrow === '<--') {
        [from, to] = [to, from];
        style = 'return';
      } else if (arrow === '<<-') {
        [from, to] = [to, from];
        style = 'async';
      }

      events.push({
        type: 'message',
        from,
        to,
        label,
        style,
        activateTo: shorthand === '++',
        deactivateFrom: shorthand === '--',
        line: lineNo,
      });
      continue;
    }

    warnings.push({ line: lineNo, message: `Ignored PlantUML line: ${raw.slice(0, 48)}` });
  }

  return {
    kind: 'plantuml-sequence',
    title,
    autonumber,
    autonumberStart,
    participants: [...participantMap.values()],
    events,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// PlantUML Graph / Component / Activity / State Parser
// ---------------------------------------------------------------------------

export function parsePlantUmlGraph(source: string): ParsedGraph {
  const withoutComments = stripBlockComments(source, true);
  const lines = withoutComments.split(/\r?\n/);
  const warnings: ParseWarning[] = [];

  let title = '';
  let rankDir: RankDir = 'TB';
  const nodeMap = new Map<string, GraphNode>();
  const labelToId = new Map<string, string>();
  const clusterMap = new Map<string, GraphCluster>();
  const clusterStack: string[] = [];
  const edges: GraphEdge[] = [];
  let anonymousStateIdx = 0;

  const ensureNode = (rawId: string, shape: NodeShape = 'box', explicitLabel?: string): string => {
    const clean = rawId.trim();
    if (clean === '[*]') {
      const sid = `__state_star_${anonymousStateIdx++}`;
      nodeMap.set(sid, {
        id: sid,
        label: '',
        shape: 'state-start',
        clusterId: clusterStack[clusterStack.length - 1],
      });
      return sid;
    }
    const unq = unquote(clean);
    const existing = nodeMap.get(unq);
    if (existing) {
      if (explicitLabel) existing.label = explicitLabel;
      if (shape !== 'box' && existing.shape === 'box') existing.shape = shape;
      return existing.id;
    }
    const aliased = labelToId.get(unq);
    if (aliased) return aliased;

    const cid = clusterStack[clusterStack.length - 1];
    nodeMap.set(unq, {
      id: unq,
      label: explicitLabel ?? unq,
      shape,
      clusterId: cid,
    });
    labelToId.set(explicitLabel ?? unq, unq);
    if (cid) {
      const c = clusterMap.get(cid);
      if (c && !c.nodeIds.includes(unq)) c.nodeIds.push(unq);
    }
    return unq;
  };

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("'") || /^@(?:start|end)uml\b/i.test(raw)) continue;
    if (/^(?:skinparam|hide|show|scale|legend|end\s+legend)/i.test(raw)) continue;

    if (/^left\s+to\s+right\s+direction$/i.test(raw)) {
      rankDir = 'LR';
      continue;
    }
    if (/^top\s+to\s+bottom\s+direction$/i.test(raw)) {
      rankDir = 'TB';
      continue;
    }
    const titleMatch = raw.match(/^title\s+(.+)$/i);
    if (titleMatch) {
      title = unquote(titleMatch[1]);
      continue;
    }

    if (raw === '}') {
      if (clusterStack.length > 0) clusterStack.pop();
      continue;
    }

    // Container / cluster open: package "X" as id {
    const pkgMatch = raw.match(
      /^(package|rectangle|node|cloud|folder|frame|state)\s+("[^"]+"|\S+)(?:\s+as\s+("[^"]+"|\S+))?(?:\s+(#[0-9a-fA-F]{3,8}|[a-zA-Z]+))?\s*\{$/i,
    );
    if (pkgMatch) {
      const label = unquote(pkgMatch[2]);
      const id = pkgMatch[3] ? unquote(pkgMatch[3]) : label.replace(/\W+/g, '_');
      const parentId = clusterStack[clusterStack.length - 1];
      clusterMap.set(id, {
        id,
        label,
        parentId,
        fillColor: sanitizeColor(pkgMatch[4]),
        nodeIds: [],
      });
      clusterStack.push(id);
      continue;
    }

    // Element declarations
    const elemMatch = raw.match(
      /^(component|database|queue|actor|state|rectangle|node|cloud|folder|usecase|interface)\s+("[^"]+"|\S+)(?:\s+as\s+("[^"]+"|\S+))?(?:\s+(#[0-9a-fA-F]{3,8}|[a-zA-Z]+))?$/i,
    );
    if (elemMatch) {
      const kind = elemMatch[1].toLowerCase();
      const label = unquote(elemMatch[2]);
      const id = elemMatch[3] ? unquote(elemMatch[3]) : label;
      const shape: NodeShape =
        kind === 'database'
          ? 'cylinder'
          : kind === 'queue'
            ? 'queue'
            : kind === 'actor'
              ? 'actor'
              : kind === 'usecase'
                ? 'ellipse'
                : kind === 'component'
                  ? 'component'
                  : 'box';
      const nid = ensureNode(id, shape, label);
      const n = nodeMap.get(nid);
      if (n && elemMatch[4]) n.fillColor = sanitizeColor(elemMatch[4]);
      continue;
    }

    // Bracket component [Name] as alias or (UseCase) as alias
    const bracketComp = raw.match(/^\[([^\]]+)\](?:\s+as\s+(\S+))?$/);
    if (bracketComp) {
      const label = bracketComp[1].trim();
      const id = bracketComp[2] ? unquote(bracketComp[2]) : label;
      ensureNode(id, 'component', label);
      continue;
    }
    const ovalComp = raw.match(/^\(([^)]+)\)(?:\s+as\s+(\S+))?$/);
    if (ovalComp) {
      const label = ovalComp[1].trim();
      const id = ovalComp[2] ? unquote(ovalComp[2]) : label;
      ensureNode(id, 'ellipse', label);
      continue;
    }

    // Graph edge: A --> B : label (supports directional hints like -right->, ..>, ==>, --)
    const edgeMatch = raw.match(
      /^(\[\*\]|\[[^\]]+\]|\([^)]+\)|"[^"]+"|[\w.-]+)\s*(<--|--|<-|-->|->|-\w+->|\.\.>|==>|\.\.)\s*(\[\*\]|\[[^\]]+\]|\([^)]+\)|"[^"]+"|[\w.-]+)(?:\s*:\s*(.*))?$/,
    );
    if (edgeMatch) {
      const parseEnd = (s: string): string => {
        if (s === '[*]') return ensureNode('[*]');
        if (s.startsWith('[') && s.endsWith(']')) {
          const l = s.slice(1, -1).trim();
          return ensureNode(l, 'component', l);
        }
        if (s.startsWith('(') && s.endsWith(')')) {
          const l = s.slice(1, -1).trim();
          return ensureNode(l, 'ellipse', l);
        }
        return ensureNode(s);
      };
      const op = edgeMatch[2];
      let from = parseEnd(edgeMatch[1]);
      let to = parseEnd(edgeMatch[3]);
      const directed = op !== '--' && op !== '..';
      const dashed = op.includes('..');
      if (op.startsWith('<')) {
        [from, to] = [to, from];
      }
      edges.push({
        from,
        to,
        label: (edgeMatch[4] ?? '').trim(),
        directed,
        dashed,
      });
      continue;
    }

    warnings.push({ line: lineNo, message: `Ignored PlantUML graph line: ${raw.slice(0, 48)}` });
  }

  const keepClusters = new Set<string>();
  for (const c of clusterMap.values()) {
    if (c.nodeIds.length > 0) {
      keepClusters.add(c.id);
      let parentId = c.parentId;
      while (parentId && !keepClusters.has(parentId) && clusterMap.has(parentId)) {
        keepClusters.add(parentId);
        parentId = clusterMap.get(parentId)!.parentId;
      }
    }
  }

  return {
    kind: 'plantuml-graph',
    title,
    rankDir,
    directed: true,
    nodes: [...nodeMap.values()],
    edges,
    clusters: [...clusterMap.values()].filter((c) => keepClusters.has(c.id)),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Sugiyama-Style Layered Layout Engine
// ---------------------------------------------------------------------------

interface LayoutNode {
  node: GraphNode;
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
  order: number;
}

interface LayoutCluster {
  cluster: GraphCluster;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
}

interface LayoutEdge {
  edge: GraphEdge;
  isBackEdge: boolean;
  isSelfLoop: boolean;
  pathD: string;
  labelX: number;
  labelY: number;
}

interface GraphLayout {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  clusters: LayoutCluster[];
  width: number;
  height: number;
  layerCount: number;
  cycleCount: number;
  rankDir: RankDir;
}

function measureNode(node: GraphNode, fontScale: number): { w: number; h: number } {
  if (node.shape === 'state-start' || node.shape === 'state-end') {
    return { w: 22, h: 22 };
  }
  const fontSize = 13 * fontScale;
  const lines = normalizeMultiline(node.label || node.id);
  const textW = maxLineWidth(lines, fontSize);
  const lineH = fontSize * 1.32;
  const textH = Math.max(lineH, lines.length * lineH);

  let padX = 28 * fontScale;
  let padY = 20 * fontScale;

  if (node.shape === 'diamond') {
    return {
      w: Math.max(108 * fontScale, textW * 1.48 + padX * 1.2),
      h: Math.max(76 * fontScale, textH * 1.7 + padY * 1.2),
    };
  }
  if (node.shape === 'circle') {
    const d = Math.max(58 * fontScale, textW + 24 * fontScale, textH + 22 * fontScale);
    return { w: d, h: d };
  }
  if (node.shape === 'cylinder') {
    padY = 30 * fontScale;
  } else if (node.shape === 'actor') {
    return {
      w: Math.max(92 * fontScale, textW + 20 * fontScale),
      h: 70 * fontScale + (lines.length - 1) * lineH,
    };
  } else if (node.shape === 'component') {
    padX = 36 * fontScale;
  }

  return {
    w: Math.max(88 * fontScale, textW + padX),
    h: Math.max(42 * fontScale, textH + padY),
  };
}

function layoutGraph(
  graph: ParsedGraph,
  rankDir: RankDir,
  padding: number,
  fontScale: number,
): GraphLayout {
  const nodes = graph.nodes;
  const edges = graph.edges;
  const idxById = new Map<string, number>();
  nodes.forEach((n, idx) => idxById.set(n.id, idx));

  const adj: number[][] = nodes.map(() => []);
  const backEdgeFlags: boolean[] = edges.map(() => false);
  const selfLoopFlags: boolean[] = edges.map(() => false);

  edges.forEach((e, eIdx) => {
    const u = idxById.get(e.from);
    const v = idxById.get(e.to);
    if (u === undefined || v === undefined) return;
    if (u === v) {
      selfLoopFlags[eIdx] = true;
      return;
    }
    adj[u].push(eIdx);
  });

  // 1. Cycle detection via DFS 3-color marking
  const color = new Uint8Array(nodes.length); // 0=white, 1=gray, 2=black
  let cycleCount = 0;

  const dfs = (u: number): void => {
    color[u] = 1;
    for (const eIdx of adj[u]) {
      const v = idxById.get(edges[eIdx].to)!;
      if (color[v] === 1) {
        backEdgeFlags[eIdx] = true;
        cycleCount++;
      } else if (color[v] === 0) {
        dfs(v);
      }
    }
    color[u] = 2;
  };
  for (let u = 0; u < nodes.length; u++) {
    if (color[u] === 0) dfs(u);
  }

  // Build DAG adjacency (reversing back edges)
  const dagOut: number[][] = nodes.map(() => []);
  const dagIn: number[][] = nodes.map(() => []);
  const inDeg = new Int32Array(nodes.length);

  edges.forEach((e, eIdx) => {
    if (selfLoopFlags[eIdx]) return;
    let u = idxById.get(e.from);
    let v = idxById.get(e.to);
    if (u === undefined || v === undefined) return;
    if (backEdgeFlags[eIdx]) {
      [u, v] = [v, u];
    }
    dagOut[u].push(v);
    dagIn[v].push(u);
    inDeg[v]++;
  });

  // 2. Longest-path topological layering
  const layer = new Int32Array(nodes.length);
  const queue: number[] = [];
  for (let u = 0; u < nodes.length; u++) {
    if (inDeg[u] === 0) queue.push(u);
  }
  const remIn = new Int32Array(inDeg);
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    for (const v of dagOut[u]) {
      if (layer[v] < layer[u] + 1) layer[v] = layer[u] + 1;
      remIn[v]--;
      if (remIn[v] === 0) queue.push(v);
    }
  }

  let maxLayer = 0;
  for (let u = 0; u < nodes.length; u++) {
    if (layer[u] > maxLayer) maxLayer = layer[u];
  }
  const layerCount = nodes.length === 0 ? 0 : maxLayer + 1;

  // Group into layers
  const layers: number[][] = Array.from({ length: layerCount }, () => []);
  for (let u = 0; u < nodes.length; u++) {
    layers[layer[u]].push(u);
  }

  // 3. Barycenter crossing reduction (3 forward/backward sweeps)
  const posInLayer = new Float64Array(nodes.length);
  const syncPositions = (): void => {
    for (const l of layers) {
      l.forEach((u, idx) => {
        posInLayer[u] = idx;
      });
    }
  };
  syncPositions();

  for (let sweep = 0; sweep < 3; sweep++) {
    // Forward
    for (let li = 1; li < layers.length; li++) {
      layers[li].sort((a, b) => {
        const predA = dagIn[a];
        const predB = dagIn[b];
        const sumA: number[] = predA.map((p) => posInLayer[p]);
        const sumB: number[] = predB.map((p) => posInLayer[p]);
        const baryA = sumA.length ? sumA.reduce((s, v) => s + v, 0) / sumA.length : posInLayer[a];
        const baryB = sumB.length ? sumB.reduce((s, v) => s + v, 0) / sumB.length : posInLayer[b];
        return baryA - baryB;
      });
      syncPositions();
    }
    // Backward
    for (let li = layers.length - 2; li >= 0; li--) {
      layers[li].sort((a, b) => {
        const succA = dagOut[a];
        const succB = dagOut[b];
        const sumA: number[] = succA.map((p) => posInLayer[p]);
        const sumB: number[] = succB.map((p) => posInLayer[p]);
        const baryA = sumA.length ? sumA.reduce((s, v) => s + v, 0) / sumA.length : posInLayer[a];
        const baryB = sumB.length ? sumB.reduce((s, v) => s + v, 0) / sumB.length : posInLayer[b];
        return baryA - baryB;
      });
      syncPositions();
    }
  }

  // 4. Measure nodes & assign coordinates
  const horizontal = rankDir === 'LR' || rankDir === 'RL';
  const reversed = rankDir === 'BT' || rankDir === 'RL';
  const rankGap = (horizontal ? 84 : 68) * fontScale;
  const nodeGap = (horizontal ? 32 : 40) * fontScale;

  const measured = nodes.map((n) => measureNode(n, fontScale));
  const layoutNodes: LayoutNode[] = nodes.map((node, u) => ({
    node,
    x: 0,
    y: 0,
    w: measured[u].w,
    h: measured[u].h,
    layer: layer[u],
    order: posInLayer[u],
  }));

  const orderedLayers = reversed ? [...layers].reverse() : layers;
  const layerThicknesses: number[] = orderedLayers.map((l) => {
    const dims: number[] = l.map((u) => (horizontal ? measured[u].w : measured[u].h));
    return dims.reduce((best, val) => (val > best ? val : best), 0);
  });
  const layerSpans: number[] = orderedLayers.map((l) => {
    if (l.length === 0) return 0;
    const dims: number[] = l.map((u) => (horizontal ? measured[u].h : measured[u].w));
    return dims.reduce((sum, val) => sum + val, 0) + (l.length - 1) * nodeGap;
  });
  const maxSpan = layerSpans.reduce((best, val) => (val > best ? val : best), 0);

  let primaryCursor = 0;
  for (let li = 0; li < orderedLayers.length; li++) {
    const l = orderedLayers[li];
    const thick = layerThicknesses[li];
    const span = layerSpans[li];
    let secondaryCursor = (maxSpan - span) / 2;

    for (const u of l) {
      const ln = layoutNodes[u];
      if (horizontal) {
        ln.x = primaryCursor + (thick - ln.w) / 2;
        ln.y = secondaryCursor;
        secondaryCursor += ln.h + nodeGap;
      } else {
        ln.x = secondaryCursor;
        ln.y = primaryCursor + (thick - ln.h) / 2;
        secondaryCursor += ln.w + nodeGap;
      }
    }
    primaryCursor += thick + rankGap;
  }

  // 5. Compute cluster bounding boxes (bottom-up by nesting depth)
  const clusterById = new Map<string, GraphCluster>();
  graph.clusters.forEach((c) => clusterById.set(c.id, c));

  const getDepth = (c: GraphCluster): number => {
    let depth = 0;
    let cur = c.parentId;
    const seen = new Set<string>([c.id]);
    while (cur && clusterById.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      depth++;
      cur = clusterById.get(cur)!.parentId;
    }
    return depth;
  };

  const clusterMeta = graph.clusters
    .map((cluster) => ({ cluster, depth: getDepth(cluster) }))
    .sort((a, b) => b.depth - a.depth);

  const layoutClustersMap = new Map<string, LayoutCluster>();
  const clusterPad = 18 * fontScale;
  const clusterLabelH = 24 * fontScale;

  for (const { cluster, depth } of clusterMeta) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const nid of cluster.nodeIds) {
      const idx = idxById.get(nid);
      if (idx === undefined) continue;
      const ln = layoutNodes[idx];
      minX = Math.min(minX, ln.x);
      minY = Math.min(minY, ln.y);
      maxX = Math.max(maxX, ln.x + ln.w);
      maxY = Math.max(maxY, ln.y + ln.h);
    }

    for (const child of layoutClustersMap.values()) {
      if (child.cluster.parentId === cluster.id) {
        minX = Math.min(minX, child.x);
        minY = Math.min(minY, child.y);
        maxX = Math.max(maxX, child.x + child.w);
        maxY = Math.max(maxY, child.y + child.h);
      }
    }

    if (Number.isFinite(minX)) {
      const labelMinW = estimateTextWidth(cluster.label, 12 * fontScale) + 28 * fontScale;
      const rawW = maxX - minX + clusterPad * 2;
      const w = Math.max(rawW, labelMinW);
      const extraX = (w - rawW) / 2;
      layoutClustersMap.set(cluster.id, {
        cluster,
        x: minX - clusterPad - extraX,
        y: minY - clusterPad - clusterLabelH,
        w,
        h: maxY - minY + clusterPad * 2 + clusterLabelH,
        depth,
      });
    }
  }

  const layoutClusters = [...layoutClustersMap.values()].sort((a, b) => a.depth - b.depth);

  // 6. Compute edge Bezier paths
  const layoutEdges: LayoutEdge[] = [];
  const edgeTrackOffsets = new Map<string, number>();

  edges.forEach((edge, eIdx) => {
    const u = idxById.get(edge.from);
    const v = idxById.get(edge.to);
    if (u === undefined || v === undefined) return;
    const src = layoutNodes[u];
    const dst = layoutNodes[v];
    const isSelf = selfLoopFlags[eIdx];
    const isBack = backEdgeFlags[eIdx];

    if (isSelf) {
      const sx = src.x + src.w;
      const sy = src.y + src.h * 0.3;
      const ex = src.x + src.w;
      const ey = src.y + src.h * 0.72;
      const loopW = 46 * fontScale;
      const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${(sx + loopW).toFixed(1)} ${(sy - 18).toFixed(1)}, ${(ex + loopW).toFixed(1)} ${(ey + 18).toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      layoutEdges.push({
        edge,
        isBackEdge: true,
        isSelfLoop: true,
        pathD,
        labelX: sx + loopW * 0.9,
        labelY: src.y + src.h * 0.5,
      });
      return;
    }

    const pairKey = `${u}->${v}`;
    const count = edgeTrackOffsets.get(pairKey) ?? 0;
    edgeTrackOffsets.set(pairKey, count + 1);
    const offset = count * 16 - (count > 0 ? 8 : 0);

    let sx: number;
    let sy: number;
    let ex: number;
    let ey: number;
    let c1x: number;
    let c1y: number;
    let c2x: number;
    let c2y: number;

    if (isBack) {
      // Sweeping arc around the side so back-edges don't slice through nodes
      if (horizontal) {
        const arcDir = -1;
        sx = src.x + src.w / 2;
        sy = arcDir < 0 ? src.y : src.y + src.h;
        ex = dst.x + dst.w / 2;
        ey = arcDir < 0 ? dst.y : dst.y + dst.h;
        const arcY = Math.min(sy, ey) - 48 * fontScale - count * 18;
        c1x = sx;
        c1y = arcY;
        c2x = ex;
        c2y = arcY;
      } else {
        sx = src.x + src.w;
        sy = src.y + src.h / 2;
        ex = dst.x + dst.w;
        ey = dst.y + dst.h / 2;
        const arcX = Math.max(sx, ex) + 52 * fontScale + count * 18;
        c1x = arcX;
        c1y = sy;
        c2x = arcX;
        c2y = ey;
      }
    } else if (horizontal) {
      const goRight = src.x + src.w / 2 <= dst.x + dst.w / 2;
      sx = goRight ? src.x + src.w : src.x;
      sy = src.y + src.h / 2 + offset * 0.4;
      ex = goRight ? dst.x : dst.x + dst.w;
      ey = dst.y + dst.h / 2 + offset * 0.4;
      const dx = Math.abs(ex - sx);
      const ctrl = Math.max(36 * fontScale, dx * 0.46);
      c1x = goRight ? sx + ctrl : sx - ctrl;
      c1y = sy + offset * 0.5;
      c2x = goRight ? ex - ctrl : ex + ctrl;
      c2y = ey + offset * 0.5;
    } else {
      const goDown = src.y + src.h / 2 <= dst.y + dst.h / 2;
      sx = src.x + src.w / 2 + offset * 0.4;
      sy = goDown ? src.y + src.h : src.y;
      ex = dst.x + dst.w / 2 + offset * 0.4;
      ey = goDown ? dst.y : dst.y + dst.h;
      const dy = Math.abs(ey - sy);
      const ctrl = Math.max(34 * fontScale, dy * 0.46);
      c1x = sx + offset * 0.5;
      c1y = goDown ? sy + ctrl : sy - ctrl;
      c2x = ex + offset * 0.5;
      c2y = goDown ? ey - ctrl : ey + ctrl;
    }

    const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    // Midpoint of cubic Bezier at t = 0.5
    const labelX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * ex;
    const labelY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ey;

    layoutEdges.push({
      edge,
      isBackEdge: isBack,
      isSelfLoop: false,
      pathD,
      labelX,
      labelY,
    });
  });

  // 7. Compute bounding box and normalize to (padding, padding + titleSpace)
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const ln of layoutNodes) {
    minX = Math.min(minX, ln.x);
    minY = Math.min(minY, ln.y);
    maxX = Math.max(maxX, ln.x + ln.w);
    maxY = Math.max(maxY, ln.y + ln.h);
  }
  for (const lc of layoutClusters) {
    minX = Math.min(minX, lc.x);
    minY = Math.min(minY, lc.y);
    maxX = Math.max(maxX, lc.x + lc.w);
    maxY = Math.max(maxY, lc.y + lc.h);
  }
  for (const le of layoutEdges) {
    if (le.isBackEdge || le.isSelfLoop) {
      maxX = Math.max(maxX, le.labelX + 52 * fontScale);
      minY = Math.min(minY, le.labelY - 24 * fontScale);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 320;
    maxY = 120;
  }

  const titleOffset = graph.title ? 40 * fontScale : 0;
  const shiftX = padding - minX;
  const shiftY = padding + titleOffset - minY;

  for (const ln of layoutNodes) {
    ln.x += shiftX;
    ln.y += shiftY;
  }
  for (const lc of layoutClusters) {
    lc.x += shiftX;
    lc.y += shiftY;
  }
  // Re-shift path coordinates cleanly by wrapping in a <g transform="translate(...)"> at render time?
  // Better: shift numbers inside pathD directly? Simplest & cleanest: store origin shift and apply group translate,
  // OR compute edges after shifting nodes! Let's just translate edges directly by shifting pathD using a helper?
  // Even cleaner: store shiftX/shiftY inside layoutEdges label coords and translate the edge layer with shift!
  // Let's mutate edge paths by re-evaluating using translate attribute cleanly in SVG renderer — zero precision loss!
  const finalW = Math.max(260, Math.ceil(maxX - minX + padding * 2));
  const finalH = Math.max(160, Math.ceil(maxY - minY + padding * 2 + titleOffset));

  // Shift nodes/clusters back only if we translate group; instead, return unshifted edge pathD?
  // Wait: let's simply keep shift on edges via helper stored in labelX/labelY? Even simpler: undo node/cluster shift and translate ONE outer `<g>`!
  for (const ln of layoutNodes) {
    ln.x -= shiftX;
    ln.y -= shiftY;
  }
  for (const lc of layoutClusters) {
    lc.x -= shiftX;
    lc.y -= shiftY;
  }

  return {
    nodes: layoutNodes,
    edges: layoutEdges,
    clusters: layoutClusters,
    width: finalW,
    height: finalH,
    layerCount,
    cycleCount,
    rankDir,
  };
}

// Actually let's make shiftX / shiftY explicit typed fields (no casts!):
function computeGraphShift(layout: GraphLayout, padding: number, hasTitle: boolean, fontScale: number): { sx: number; sy: number } {
  let minX = Infinity;
  let minY = Infinity;
  for (const ln of layout.nodes) {
    minX = Math.min(minX, ln.x);
    minY = Math.min(minY, ln.y);
  }
  for (const lc of layout.clusters) {
    minX = Math.min(minX, lc.x);
    minY = Math.min(minY, lc.y);
  }
  for (const le of layout.edges) {
    if (le.isBackEdge || le.isSelfLoop) {
      minY = Math.min(minY, le.labelY - 24 * fontScale);
    }
  }
  if (!Number.isFinite(minX)) return { sx: padding, sy: padding };
  const titleOffset = hasTitle ? 40 * fontScale : 0;
  return { sx: padding - minX, sy: padding + titleOffset - minY };
}

// ---------------------------------------------------------------------------
// SVG Rendering — Graph (DOT + PlantUML Graph)
// ---------------------------------------------------------------------------

const FONT_FAMILY = 'Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

function renderNodeSvg(ln: LayoutNode, theme: ThemePalette, fontScale: number): string {
  const { node, x, y, w, h } = ln;
  const fill = node.fillColor ?? theme.nodeFill;
  const stroke = node.strokeColor ?? theme.nodeStroke;
  const textColor = node.fontColor ?? (node.fillColor ? '#0f172a' : theme.nodeText);
  const dashed = node.style?.includes('dashed') ? ' stroke-dasharray="6 4"' : '';
  const fontSize = 13 * fontScale;
  const lines = normalizeMultiline(node.label || node.id);
  const lineH = fontSize * 1.3;
  const cx = x + w / 2;
  const cy = y + h / 2;

  let shapeSvg = '';
  let textCenterY = cy;

  switch (node.shape) {
    case 'state-start':
      shapeSvg = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${theme.accent}" stroke="${theme.nodeStroke}" stroke-width="1.5"/>`;
      return shapeSvg;
    case 'state-end':
      shapeSvg =
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="11" fill="none" stroke="${theme.accent}" stroke-width="2"/>` +
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="${theme.accent}"/>`;
      return shapeSvg;
    case 'ellipse':
      shapeSvg = `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>`;
      break;
    case 'circle':
      shapeSvg = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>`;
      break;
    case 'diamond':
      shapeSvg = `<polygon points="${cx.toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(y + h).toFixed(1)} ${x.toFixed(1)},${cy.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>`;
      break;
    case 'cylinder': {
      const ry = Math.min(11 * fontScale, h * 0.2);
      const topY = y + ry;
      const botY = y + h - ry;
      shapeSvg =
        `<path d="M ${x.toFixed(1)} ${topY.toFixed(1)} L ${x.toFixed(1)} ${botY.toFixed(1)} A ${(w / 2).toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(x + w).toFixed(1)} ${botY.toFixed(1)} L ${(x + w).toFixed(1)} ${topY.toFixed(1)} Z" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>` +
        `<ellipse cx="${cx.toFixed(1)}" cy="${topY.toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>`;
      textCenterY = cy + ry * 0.45;
      break;
    }
    case 'queue': {
      const rx = Math.min(10 * fontScale, w * 0.14);
      const lx = x + rx;
      const rxEnd = x + w - rx;
      shapeSvg =
        `<path d="M ${rxEnd.toFixed(1)} ${y.toFixed(1)} L ${lx.toFixed(1)} ${y.toFixed(1)} A ${rx.toFixed(1)} ${(h / 2).toFixed(1)} 0 0 0 ${lx.toFixed(1)} ${(y + h).toFixed(1)} L ${rxEnd.toFixed(1)} ${(y + h).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>` +
        `<ellipse cx="${rxEnd.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(h / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>`;
      break;
    }
    case 'component':
      shapeSvg =
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>` +
        `<rect x="${(x - 6).toFixed(1)}" y="${(y + 9).toFixed(1)}" width="12" height="7" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>` +
        `<rect x="${(x - 6).toFixed(1)}" y="${(y + 21).toFixed(1)}" width="12" height="7" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
      break;
    case 'actor': {
      const headY = y + 12 * fontScale;
      const r = 8 * fontScale;
      shapeSvg =
        `<circle cx="${cx.toFixed(1)}" cy="${headY.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>` +
        `<line x1="${cx.toFixed(1)}" y1="${(headY + r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(headY + r + 15 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.7"/>` +
        `<line x1="${(cx - 12 * fontScale).toFixed(1)}" y1="${(headY + r + 6 * fontScale).toFixed(1)}" x2="${(cx + 12 * fontScale).toFixed(1)}" y2="${(headY + r + 6 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.7"/>` +
        `<line x1="${cx.toFixed(1)}" y1="${(headY + r + 15 * fontScale).toFixed(1)}" x2="${(cx - 10 * fontScale).toFixed(1)}" y2="${(headY + r + 26 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.7"/>` +
        `<line x1="${cx.toFixed(1)}" y1="${(headY + r + 15 * fontScale).toFixed(1)}" x2="${(cx + 10 * fontScale).toFixed(1)}" y2="${(headY + r + 26 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.7"/>`;
      textCenterY = y + h - (lines.length * lineH) / 2 - 2;
      break;
    }
    case 'record': {
      shapeSvg = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>`;
      if (lines.length > 1) {
        const dividerY = y + h * 0.44;
        shapeSvg += `<line x1="${x.toFixed(1)}" y1="${dividerY.toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${dividerY.toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.65"/>`;
      }
      break;
    }
    case 'plaintext':
      shapeSvg = '';
      break;
    default:
      shapeSvg = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.7"${dashed}/>`;
      break;
  }

  const startY = textCenterY - ((lines.length - 1) * lineH) / 2 + fontSize * 0.35;
  const textSvg = lines
    .map((line, idx) => {
      const weight = node.shape === 'record' && idx === 0 ? ' font-weight="700"' : ' font-weight="500"';
      return `<text x="${cx.toFixed(1)}" y="${(startY + idx * lineH).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}"${weight} fill="${textColor}">${escapeXml(line)}</text>`;
    })
    .join('');

  return shapeSvg + textSvg;
}

function renderGraphSvg(
  graph: ParsedGraph,
  options: { rankDir: RankDir; theme: ThemePalette; padding: number; fontScale: number },
): { svg: string; width: number; height: number; layerCount: number; cycleCount: number } {
  const { rankDir, theme, padding, fontScale } = options;
  const layout = layoutGraph(graph, rankDir, padding, fontScale);
  const { sx, sy } = computeGraphShift(layout, padding, Boolean(graph.title), fontScale);

  const defs =
    `<defs>` +
    (theme.gridDot
      ? `<pattern id="lumi-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="${theme.gridDot}"/></pattern>`
      : '') +
    `<marker id="lumi-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">` +
    `<path d="M 0 1 L 9 5 L 0 9 z" fill="${theme.edgeStroke}"/>` +
    `</marker>` +
    `<marker id="lumi-arrow-accent" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">` +
    `<path d="M 0 1 L 9 5 L 0 9 z" fill="${theme.accent}"/>` +
    `</marker>` +
    `<filter id="lumi-shadow" x="-12%" y="-12%" width="128%" height="136%">` +
    `<feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="${theme.shadowColor}"/>` +
    `</filter>` +
    `</defs>`;

  const bg =
    `<rect width="${layout.width}" height="${layout.height}" fill="${theme.bg}"/>` +
    (theme.gridDot ? `<rect width="${layout.width}" height="${layout.height}" fill="url(#lumi-grid)"/>` : '');

  const titleSvg = graph.title
    ? `<text x="${(layout.width / 2).toFixed(1)}" y="${(padding + 14 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(16 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.nodeText}">${escapeXml(graph.title)}</text>`
    : '';

  const clustersSvg = layout.clusters
    .map((lc) => {
      const fill = lc.cluster.fillColor ?? theme.clusterFill;
      const stroke = lc.cluster.strokeColor ?? theme.clusterStroke;
      return (
        `<g>` +
        `<rect x="${lc.x.toFixed(1)}" y="${lc.y.toFixed(1)}" width="${lc.w.toFixed(1)}" height="${lc.h.toFixed(1)}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="6 4"/>` +
        `<text x="${(lc.x + 12).toFixed(1)}" y="${(lc.y + 18 * fontScale).toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${(11.5 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.clusterText}" letter-spacing="0.02em">${escapeXml(lc.cluster.label)}</text>` +
        `</g>`
      );
    })
    .join('');

  // Custom colored markers cache
  const customMarkers = new Map<string, string>();
  const edgesSvg = layout.edges
    .map((le) => {
      const stroke = le.edge.color ?? (le.isBackEdge ? theme.accent : theme.edgeStroke);
      let markerEnd = '';
      if (le.edge.directed) {
        if (le.edge.color) {
          let mId = customMarkers.get(le.edge.color);
          if (!mId) {
            mId = `lumi-arrow-c-${customMarkers.size}`;
            customMarkers.set(le.edge.color, mId);
          }
          markerEnd = ` marker-end="url(#${mId})"`;
        } else {
          markerEnd = le.isBackEdge ? ' marker-end="url(#lumi-arrow-accent)"' : ' marker-end="url(#lumi-arrow)"';
        }
      }
      const dash = le.edge.dashed ? ' stroke-dasharray="6 4"' : '';
      const lineSvg = `<path d="${le.pathD}" fill="none" stroke="${stroke}" stroke-width="1.6"${dash}${markerEnd}/>`;

      let labelSvg = '';
      if (le.edge.label) {
        const fontSize = 11 * fontScale;
        const lines = normalizeMultiline(le.edge.label);
        const tw = maxLineWidth(lines, fontSize) + 12 * fontScale;
        const th = lines.length * (fontSize * 1.28) + 6 * fontScale;
        const pillX = le.labelX - tw / 2;
        const pillY = le.labelY - th / 2;
        labelSvg =
          `<rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${tw.toFixed(1)}" height="${th.toFixed(1)}" rx="5" fill="${theme.edgeLabelBg}" stroke="${stroke}" stroke-opacity="0.32" stroke-width="0.9"/>` +
          lines
            .map(
              (line, idx) =>
                `<text x="${le.labelX.toFixed(1)}" y="${(pillY + (idx + 0.85) * fontSize * 1.28 + 1).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="500" fill="${theme.edgeLabelText}">${escapeXml(line)}</text>`,
            )
            .join('');
      }
      return lineSvg + labelSvg;
    })
    .join('');

  const extraMarkerDefs = [...customMarkers.entries()]
    .map(
      ([color, id]) =>
        `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="${color}"/></marker>`,
    )
    .join('');

  const nodesSvg = layout.nodes
    .map((ln) => `<g filter="url(#lumi-shadow)">${renderNodeSvg(ln, theme, fontScale)}</g>`)
    .join('');

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">` +
    defs.replace('</defs>', extraMarkerDefs + '</defs>') +
    bg +
    titleSvg +
    `<g transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})">` +
    clustersSvg +
    edgesSvg +
    nodesSvg +
    `</g>` +
    `</svg>`;

  return {
    svg,
    width: layout.width,
    height: layout.height,
    layerCount: layout.layerCount,
    cycleCount: layout.cycleCount,
  };
}

// ---------------------------------------------------------------------------
// SVG Rendering — PlantUML Sequence Diagram
// ---------------------------------------------------------------------------

function renderSequenceParticipantBox(
  p: SeqParticipant,
  cx: number,
  topY: number,
  boxW: number,
  boxH: number,
  theme: ThemePalette,
  fontScale: number,
): string {
  const x = cx - boxW / 2;
  const fill = p.color ?? theme.nodeFill;
  const stroke = theme.nodeStroke;
  const textColor = p.color ? '#0f172a' : theme.nodeText;
  const fontSize = 12.5 * fontScale;
  const lines = normalizeMultiline(p.label);
  const lineH = fontSize * 1.25;

  if (p.kind === 'actor') {
    const headY = topY + 11 * fontScale;
    const r = 7 * fontScale;
    const textY = topY + boxH - 6 * fontScale;
    return (
      `<g>` +
      `<circle cx="${cx.toFixed(1)}" cy="${headY.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<line x1="${cx.toFixed(1)}" y1="${(headY + r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(headY + r + 12 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<line x1="${(cx - 10 * fontScale).toFixed(1)}" y1="${(headY + r + 5 * fontScale).toFixed(1)}" x2="${(cx + 10 * fontScale).toFixed(1)}" y2="${(headY + r + 5 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<line x1="${cx.toFixed(1)}" y1="${(headY + r + 12 * fontScale).toFixed(1)}" x2="${(cx - 8 * fontScale).toFixed(1)}" y2="${(headY + r + 21 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<line x1="${cx.toFixed(1)}" y1="${(headY + r + 12 * fontScale).toFixed(1)}" x2="${(cx + 8 * fontScale).toFixed(1)}" y2="${(headY + r + 21 * fontScale).toFixed(1)}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<text x="${cx.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="600" fill="${theme.nodeText}">${escapeXml(p.label)}</text>` +
      `</g>`
    );
  }

  if (p.kind === 'database') {
    const ry = 8 * fontScale;
    const h = boxH - 4;
    const textStartY = topY + h / 2 + ry * 0.45 - ((lines.length - 1) * lineH) / 2 + fontSize * 0.35;
    return (
      `<g filter="url(#lumi-shadow)">` +
      `<path d="M ${x.toFixed(1)} ${(topY + ry).toFixed(1)} L ${x.toFixed(1)} ${(topY + h - ry).toFixed(1)} A ${(boxW / 2).toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(x + boxW).toFixed(1)} ${(topY + h - ry).toFixed(1)} L ${(x + boxW).toFixed(1)} ${(topY + ry).toFixed(1)} Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>` +
      `<ellipse cx="${cx.toFixed(1)}" cy="${(topY + ry).toFixed(1)}" rx="${(boxW / 2).toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>` +
      lines
        .map(
          (l, idx) =>
            `<text x="${cx.toFixed(1)}" y="${(textStartY + idx * lineH).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="600" fill="${textColor}">${escapeXml(l)}</text>`,
        )
        .join('') +
      `</g>`
    );
  }

  const kindTag = p.kind === 'queue' ? '«queue»' : p.kind === 'control' ? '«control»' : p.kind === 'boundary' ? '«boundary»' : '';
  const hasTag = Boolean(kindTag);
  const textStartY =
    topY + boxH / 2 + (hasTag ? 6 * fontScale : 0) - ((lines.length - 1) * lineH) / 2 + fontSize * 0.35;

  return (
    `<g filter="url(#lumi-shadow)">` +
    `<rect x="${x.toFixed(1)}" y="${topY.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>` +
    (hasTag
      ? `<text x="${cx.toFixed(1)}" y="${(topY + 15 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(9.5 * fontScale).toFixed(1)}" fill="${theme.mutedText}">${escapeXml(kindTag)}</text>`
      : '') +
    lines
      .map(
        (l, idx) =>
          `<text x="${cx.toFixed(1)}" y="${(textStartY + idx * lineH).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="600" fill="${textColor}">${escapeXml(l)}</text>`,
      )
      .join('') +
    `</g>`
  );
}

function renderSequenceSvg(
  seq: ParsedSequence,
  options: { theme: ThemePalette; padding: number; fontScale: number; showAutonumber: AutonumberMode },
): { svg: string; width: number; height: number; messageCount: number; frameCount: number; noteCount: number } {
  const { theme, padding, fontScale, showAutonumber } = options;
  const autonumEnabled = showAutonumber === 'on' ? true : showAutonumber === 'off' ? false : seq.autonumber;

  const pCount = seq.participants.length;
  const boxH = 54 * fontScale;
  const fontSize = 12 * fontScale;
  const boxWidths: number[] = seq.participants.map((p) => {
    const lines = normalizeMultiline(p.label);
    return Math.max(106 * fontScale, maxLineWidth(lines, 12.5 * fontScale) + 30 * fontScale);
  });

  // Compute column centers with generous spacing for arrow labels
  const minGap = 46 * fontScale;
  const centers: number[] = [];
  let cursorX = padding;
  for (let i = 0; i < pCount; i++) {
    const w = boxWidths[i];
    if (i === 0) {
      centers.push(cursorX + w / 2);
      cursorX += w;
    } else {
      const prevW = boxWidths[i - 1];
      const spacing = Math.max(minGap + (prevW + w) / 2, 162 * fontScale);
      const nextCx = centers[i - 1] + spacing;
      centers.push(nextCx);
      cursorX = nextCx + w / 2;
    }
  }
  const idxById = new Map<string, number>();
  seq.participants.forEach((p, idx) => idxById.set(p.id, idx));

  const titleOffset = seq.title ? 40 * fontScale : 0;
  const headerTopY = padding + titleOffset;
  const headerBottomY = headerTopY + boxH;
  let curY = headerBottomY + 26 * fontScale;

  const frameLayers: string[] = [];
  const activationLayers: string[] = [];
  const contentLayers: string[] = [];

  const actStacks: number[][] = seq.participants.map(() => []); // startY stack per participant
  const frameStack: Array<{
    kind: string;
    condition: string;
    startY: number;
    leftIdx: number;
    rightIdx: number;
    elseYs: Array<{ y: number; condition: string }>;
  }> = [];

  let messageCount = 0;
  let frameCount = 0;
  let noteCount = 0;
  let stepNum = seq.autonumberStart;

  const rightEdge = Math.max(
    cursorX + padding,
    padding * 2 + 280,
  );
  const diagramLeft = padding;
  const diagramRight = rightEdge - padding;

  const recordActiveSpan = (pIdx: number, startY: number, endY: number, depth: number): void => {
    const cx = centers[pIdx];
    const barW = 10 * fontScale;
    const bx = cx - barW / 2 + depth * 4 * fontScale;
    const h = Math.max(10, endY - startY);
    activationLayers.push(
      `<rect x="${bx.toFixed(1)}" y="${startY.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${theme.activationFill}" stroke="${theme.activationStroke}" stroke-width="1.3"/>`,
    );
  };

  for (const ev of seq.events) {
    if (ev.type === 'activate') {
      const idx = idxById.get(ev.target);
      if (idx !== undefined) actStacks[idx].push(curY);
      continue;
    }
    if (ev.type === 'deactivate') {
      const idx = idxById.get(ev.target);
      if (idx !== undefined && actStacks[idx].length > 0) {
        const startY = actStacks[idx].pop()!;
        recordActiveSpan(idx, startY, curY, actStacks[idx].length);
      }
      continue;
    }
    if (ev.type === 'frame-start') {
      frameCount++;
      frameStack.push({
        kind: ev.kind,
        condition: ev.condition,
        startY: curY,
        leftIdx: 0,
        rightIdx: Math.max(0, pCount - 1),
        elseYs: [],
      });
      curY += 28 * fontScale;
      continue;
    }
    if (ev.type === 'frame-else') {
      if (frameStack.length > 0) {
        frameStack[frameStack.length - 1].elseYs.push({ y: curY + 4, condition: ev.condition });
      }
      curY += 30 * fontScale;
      continue;
    }
    if (ev.type === 'frame-end') {
      const frame = frameStack.pop();
      if (frame) {
        const depth = frameStack.length;
        const inset = depth * 10 * fontScale;
        const fx = diagramLeft + inset;
        const fw = Math.max(120, diagramRight - diagramLeft - inset * 2);
        const fh = curY - frame.startY + 10 * fontScale;
        const tagW = Math.max(46 * fontScale, estimateTextWidth(frame.kind, 11 * fontScale) + 22 * fontScale);
        const tagH = 20 * fontScale;

        let svg =
          `<g>` +
          `<rect x="${fx.toFixed(1)}" y="${frame.startY.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="4" fill="${theme.frameBg}" stroke="${theme.frameStroke}" stroke-width="1.3"/>` +
          `<path d="M ${fx.toFixed(1)} ${frame.startY.toFixed(1)} L ${(fx + tagW).toFixed(1)} ${frame.startY.toFixed(1)} L ${(fx + tagW).toFixed(1)} ${(frame.startY + tagH - 5).toFixed(1)} L ${(fx + tagW - 7).toFixed(1)} ${(frame.startY + tagH).toFixed(1)} L ${fx.toFixed(1)} ${(frame.startY + tagH).toFixed(1)} Z" fill="${theme.frameHeaderBg}" stroke="${theme.frameStroke}" stroke-width="1.3"/>` +
          `<text x="${(fx + 8 * fontScale).toFixed(1)}" y="${(frame.startY + 14 * fontScale).toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${(10.5 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.frameHeaderText}">${escapeXml(frame.kind)}</text>` +
          (frame.condition
            ? `<text x="${(fx + tagW + 10 * fontScale).toFixed(1)}" y="${(frame.startY + 14 * fontScale).toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${(11 * fontScale).toFixed(1)}" font-weight="600" fill="${theme.frameHeaderText}">[${escapeXml(frame.condition)}]</text>`
            : '');

        for (const el of frame.elseYs) {
          svg +=
            `<line x1="${fx.toFixed(1)}" y1="${el.y.toFixed(1)}" x2="${(fx + fw).toFixed(1)}" y2="${el.y.toFixed(1)}" stroke="${theme.frameStroke}" stroke-width="1.1" stroke-dasharray="5 4"/>` +
            (el.condition
              ? `<text x="${(fx + 10 * fontScale).toFixed(1)}" y="${(el.y + 15 * fontScale).toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${(10.5 * fontScale).toFixed(1)}" font-style="italic" fill="${theme.frameHeaderText}">[${escapeXml(el.condition)}]</text>`
              : '');
        }
        svg += `</g>`;
        frameLayers.unshift(svg);
      }
      curY += 20 * fontScale;
      continue;
    }
    if (ev.type === 'divider') {
      const midY = curY + 14 * fontScale;
      const labelW = ev.label ? estimateTextWidth(ev.label, 11.5 * fontScale) + 28 * fontScale : 0;
      const midX = (diagramLeft + diagramRight) / 2;
      contentLayers.push(
        `<line x1="${diagramLeft.toFixed(1)}" y1="${(midY - 2).toFixed(1)}" x2="${diagramRight.toFixed(1)}" y2="${(midY - 2).toFixed(1)}" stroke="${theme.dividerStroke}" stroke-width="1.3"/>` +
        `<line x1="${diagramLeft.toFixed(1)}" y1="${(midY + 2).toFixed(1)}" x2="${diagramRight.toFixed(1)}" y2="${(midY + 2).toFixed(1)}" stroke="${theme.dividerStroke}" stroke-width="1.3"/>` +
        (ev.label
          ? `<rect x="${(midX - labelW / 2).toFixed(1)}" y="${(midY - 12 * fontScale).toFixed(1)}" width="${labelW.toFixed(1)}" height="${(24 * fontScale).toFixed(1)}" rx="12" fill="${theme.dividerBg}" stroke="${theme.dividerStroke}" stroke-width="1.2"/>` +
            `<text x="${midX.toFixed(1)}" y="${(midY + 4 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(11.5 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.nodeText}">${escapeXml(ev.label)}</text>`
          : ''),
      );
      curY += 38 * fontScale;
      continue;
    }
    if (ev.type === 'spacer') {
      const midY = curY + 10 * fontScale;
      if (ev.label) {
        const midX = (diagramLeft + diagramRight) / 2;
        contentLayers.push(
          `<text x="${midX.toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(11 * fontScale).toFixed(1)}" font-style="italic" fill="${theme.mutedText}">${escapeXml(ev.label)}</text>`,
        );
      }
      curY += 26 * fontScale;
      continue;
    }
    if (ev.type === 'note') {
      noteCount++;
      const lines = normalizeMultiline(ev.text);
      const nw = Math.max(110 * fontScale, maxLineWidth(lines, 11 * fontScale) + 28 * fontScale);
      const lineH = 11 * fontScale * 1.32;
      const nh = Math.max(30 * fontScale, lines.length * lineH + 14 * fontScale);
      let nx = diagramLeft + 10;
      if (ev.targets.length >= 2) {
        const a = centers[idxById.get(ev.targets[0]) ?? 0];
        const b = centers[idxById.get(ev.targets[1]) ?? 0];
        nx = (a + b) / 2 - nw / 2;
      } else if (ev.targets.length === 1) {
        const cx = centers[idxById.get(ev.targets[0]) ?? 0];
        if (ev.position === 'left') nx = cx - nw - 16 * fontScale;
        else if (ev.position === 'right') nx = cx + 16 * fontScale;
        else nx = cx - nw / 2;
      }
      nx = Math.max(diagramLeft, Math.min(diagramRight - nw, nx));
      const fold = 8 * fontScale;
      contentLayers.push(
        `<g filter="url(#lumi-shadow)">` +
        `<path d="M ${nx.toFixed(1)} ${curY.toFixed(1)} L ${(nx + nw - fold).toFixed(1)} ${curY.toFixed(1)} L ${(nx + nw).toFixed(1)} ${(curY + fold).toFixed(1)} L ${(nx + nw).toFixed(1)} ${(curY + nh).toFixed(1)} L ${nx.toFixed(1)} ${(curY + nh).toFixed(1)} Z" fill="${theme.noteFill}" stroke="${theme.noteStroke}" stroke-width="1.2"/>` +
        `<path d="M ${(nx + nw - fold).toFixed(1)} ${curY.toFixed(1)} L ${(nx + nw - fold).toFixed(1)} ${(curY + fold).toFixed(1)} L ${(nx + nw).toFixed(1)} ${(curY + fold).toFixed(1)}" fill="none" stroke="${theme.noteStroke}" stroke-width="1.1"/>` +
        lines
          .map(
            (l, idx) =>
              `<text x="${(nx + nw / 2).toFixed(1)}" y="${(curY + 12 * fontScale + idx * lineH + 5).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(11 * fontScale).toFixed(1)}" fill="${theme.noteText}">${escapeXml(l)}</text>`,
          )
          .join('') +
        `</g>`,
      );
      curY += nh + 18 * fontScale;
      continue;
    }

    // Message arrow
    messageCount++;
    const fromIdx = idxById.get(ev.from) ?? 0;
    const toIdx = idxById.get(ev.to) ?? 0;
    const fromX = centers[fromIdx];
    const toX = centers[toIdx];
    const isDashed = ev.style === 'return' || ev.style === 'async-return';
    const isAsync = ev.style === 'async' || ev.style === 'async-return';
    const markerId = isAsync ? 'lumi-seq-open' : 'lumi-seq-arrow';
    const dash = isDashed ? ' stroke-dasharray="6 4"' : '';

    if (fromIdx === toIdx) {
      // Self message loop on right side
      const loopW = 48 * fontScale;
      const loopH = 26 * fontScale;
      const y1 = curY + 14 * fontScale;
      const y2 = y1 + loopH;
      const pathD = `M ${fromX.toFixed(1)} ${y1.toFixed(1)} L ${(fromX + loopW).toFixed(1)} ${y1.toFixed(1)} L ${(fromX + loopW).toFixed(1)} ${y2.toFixed(1)} L ${(fromX + 5).toFixed(1)} ${y2.toFixed(1)}`;
      contentLayers.push(
        `<path d="${pathD}" fill="none" stroke="${theme.edgeStroke}" stroke-width="1.6"${dash} marker-end="url(#${markerId})"/>`,
      );
      if (ev.label || autonumEnabled) {
        const lx = fromX + loopW + 10 * fontScale;
        const badgeOffset = autonumEnabled ? 20 * fontScale : 0;
        if (autonumEnabled) {
          contentLayers.push(
            `<circle cx="${(lx + 7 * fontScale).toFixed(1)}" cy="${(y1 + loopH / 2).toFixed(1)}" r="${(8.5 * fontScale).toFixed(1)}" fill="${theme.accent}"/>` +
            `<text x="${(lx + 7 * fontScale).toFixed(1)}" y="${(y1 + loopH / 2 + 3.5 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(9.5 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.accentText}">${stepNum}</text>`,
          );
        }
        contentLayers.push(
          `<text x="${(lx + badgeOffset).toFixed(1)}" y="${(y1 + loopH / 2 + 4 * fontScale).toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="500" fill="${theme.edgeLabelText}">${escapeXml(ev.label)}</text>`,
        );
      }
      curY += loopH + 34 * fontScale;
    } else {
      const y = curY + 22 * fontScale;
      const dir = toX >= fromX ? 1 : -1;
      const startX = fromX + dir * (actStacks[fromIdx].length > 0 ? 5 * fontScale : 0);
      const endX = toX - dir * (actStacks[toIdx].length > 0 ? 5 * fontScale : 0);
      contentLayers.push(
        `<line x1="${startX.toFixed(1)}" y1="${y.toFixed(1)}" x2="${endX.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${theme.edgeStroke}" stroke-width="1.6"${dash} marker-end="url(#${markerId})"/>`,
      );
      if (ev.label || autonumEnabled) {
        const midX = (startX + endX) / 2;
        const labelW = estimateTextWidth(ev.label, fontSize) + (autonumEnabled ? 28 : 10) * fontScale;
        contentLayers.push(
          `<rect x="${(midX - labelW / 2).toFixed(1)}" y="${(y - 20 * fontScale).toFixed(1)}" width="${labelW.toFixed(1)}" height="${(17 * fontScale).toFixed(1)}" rx="4" fill="${theme.edgeLabelBg}" opacity="0.92"/>`,
        );
        if (autonumEnabled) {
          const bx = midX - labelW / 2 + 10 * fontScale;
          const by = y - 11.5 * fontScale;
          contentLayers.push(
            `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(8.2 * fontScale).toFixed(1)}" fill="${theme.accent}"/>` +
            `<text x="${bx.toFixed(1)}" y="${(by + 3.4 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(9.5 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.accentText}">${stepNum}</text>`,
          );
          contentLayers.push(
            `<text x="${(bx + 12 * fontScale).toFixed(1)}" y="${(y - 7 * fontScale).toFixed(1)}" text-anchor="start" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="500" fill="${theme.edgeLabelText}">${escapeXml(ev.label)}</text>`,
          );
        } else {
          contentLayers.push(
            `<text x="${midX.toFixed(1)}" y="${(y - 7 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${fontSize.toFixed(1)}" font-weight="500" fill="${theme.edgeLabelText}">${escapeXml(ev.label)}</text>`,
          );
        }
      }
      if (ev.activateTo) actStacks[toIdx].push(y);
      if (ev.deactivateFrom && actStacks[fromIdx].length > 0) {
        const sY = actStacks[fromIdx].pop()!;
        recordActiveSpan(fromIdx, sY, y, actStacks[fromIdx].length);
      }
      curY += 42 * fontScale;
    }
    stepNum++;
  }

  // Close any dangling activation bars gracefully
  actStacks.forEach((stack, pIdx) => {
    while (stack.length > 0) {
      const startY = stack.pop()!;
      recordActiveSpan(pIdx, startY, curY, stack.length);
    }
  });

  const footerTopY = curY + 12 * fontScale;
  const totalW = Math.ceil(Math.max(rightEdge, 320));
  const totalH = Math.ceil(footerTopY + boxH + padding);

  const defs =
    `<defs>` +
    (theme.gridDot
      ? `<pattern id="lumi-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="${theme.gridDot}"/></pattern>`
      : '') +
    `<marker id="lumi-seq-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">` +
    `<path d="M 0 1 L 9 5 L 0 9 z" fill="${theme.edgeStroke}"/>` +
    `</marker>` +
    `<marker id="lumi-seq-open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">` +
    `<path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="${theme.edgeStroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</marker>` +
    `<filter id="lumi-shadow" x="-12%" y="-12%" width="128%" height="136%">` +
    `<feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="${theme.shadowColor}"/>` +
    `</filter>` +
    `</defs>`;

  const bg =
    `<rect width="${totalW}" height="${totalH}" fill="${theme.bg}"/>` +
    (theme.gridDot ? `<rect width="${totalW}" height="${totalH}" fill="url(#lumi-grid)"/>` : '');

  const titleSvg = seq.title
    ? `<text x="${(totalW / 2).toFixed(1)}" y="${(padding + 14 * fontScale).toFixed(1)}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${(16 * fontScale).toFixed(1)}" font-weight="700" fill="${theme.nodeText}">${escapeXml(seq.title)}</text>`
    : '';

  const lifelinesSvg = centers
    .map(
      (cx) =>
        `<line x1="${cx.toFixed(1)}" y1="${headerBottomY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${footerTopY.toFixed(1)}" stroke="${theme.lifelineStroke}" stroke-width="1.3" stroke-dasharray="5 5"/>`,
    )
    .join('');

  const headersSvg = seq.participants
    .map((p, idx) => renderSequenceParticipantBox(p, centers[idx], headerTopY, boxWidths[idx], boxH, theme, fontScale))
    .join('');
  const footersSvg = seq.participants
    .map((p, idx) => renderSequenceParticipantBox(p, centers[idx], footerTopY, boxWidths[idx], boxH, theme, fontScale))
    .join('');

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">` +
    defs +
    bg +
    titleSvg +
    frameLayers.join('') +
    lifelinesSvg +
    activationLayers.join('') +
    contentLayers.join('') +
    headersSvg +
    footersSvg +
    `</svg>`;

  return {
    svg,
    width: totalW,
    height: totalH,
    messageCount,
    frameCount,
    noteCount,
  };
}

// ---------------------------------------------------------------------------
// Unified Entry Point
// ---------------------------------------------------------------------------

export function renderDiagramSvg(source: string, options: RenderOptions = {}): RenderResult {
  if (!source || !source.trim()) {
    return { ok: false, errorCode: 'empty' };
  }
  if (source.length > MAX_SOURCE_LENGTH) {
    return { ok: false, errorCode: 'too-large', detail: String(MAX_SOURCE_LENGTH) };
  }

  const padding = Math.min(96, Math.max(16, Math.round(options.padding ?? 38)));
  const fontScale = Math.min(1.5, Math.max(0.75, options.fontScale ?? 1.0));
  const theme = THEMES[options.theme ?? 'paper'] ?? THEMES.paper;
  const formatOpt = options.format ?? 'auto';
  const detected: DetectedFormat = formatOpt === 'auto' ? detectFormat(source) : formatOpt;

  if (detected === 'plantuml-sequence') {
    const parsed = parsePlantUmlSequence(source);
    if (parsed.participants.length === 0) {
      return { ok: false, errorCode: 'no-elements' };
    }
    if (parsed.events.length > MAX_SEQ_EVENTS) {
      return { ok: false, errorCode: 'limit-exceeded', detail: String(MAX_SEQ_EVENTS) };
    }
    const rendered = renderSequenceSvg(parsed, {
      theme,
      padding,
      fontScale,
      showAutonumber: options.showAutonumber ?? 'auto',
    });
    return {
      ok: true,
      svg: rendered.svg,
      width: rendered.width,
      height: rendered.height,
      suggestedExtension: 'puml',
      title: parsed.title,
      backgroundHex: theme.bg,
      stats: {
        detectedFormat: 'plantuml-sequence',
        rankDir: 'TB',
        nodeCount: parsed.participants.length,
        edgeCount: rendered.messageCount,
        clusterCount: rendered.frameCount,
        layerCount: 0,
        cycleCount: 0,
        participantCount: parsed.participants.length,
        messageCount: rendered.messageCount,
        frameCount: rendered.frameCount,
        noteCount: rendered.noteCount,
        warnings: parsed.warnings,
      },
    };
  }

  const parsed = detected === 'dot' ? parseDot(source) : parsePlantUmlGraph(source);
  if (parsed.nodes.length === 0) {
    return { ok: false, errorCode: 'no-elements' };
  }
  if (parsed.nodes.length > MAX_NODES || parsed.edges.length > MAX_EDGES) {
    return { ok: false, errorCode: 'limit-exceeded', detail: `${MAX_NODES}/${MAX_EDGES}` };
  }

  const rankDir: RankDir =
    options.direction && options.direction !== 'auto' ? options.direction : parsed.rankDir;
  const rendered = renderGraphSvg(parsed, {
    rankDir,
    theme,
    padding,
    fontScale,
  });

  return {
    ok: true,
    svg: rendered.svg,
    width: rendered.width,
    height: rendered.height,
    suggestedExtension: detected === 'dot' ? 'dot' : 'puml',
    title: parsed.title,
    backgroundHex: theme.bg,
    stats: {
      detectedFormat: detected,
      rankDir,
      nodeCount: parsed.nodes.length,
      edgeCount: parsed.edges.length,
      clusterCount: parsed.clusters.length,
      layerCount: rendered.layerCount,
      cycleCount: rendered.cycleCount,
      participantCount: 0,
      messageCount: 0,
      frameCount: 0,
      noteCount: 0,
      warnings: parsed.warnings,
    },
  };
}
