// Pure Compose Specification builder, YAML serializer, static validator/linter,
// .env extractor, CLI command generator, and SVG topology layout engine.
// Zero React, DOM, fetch, or storage imports.

export type ServiceTemplateId =
  | 'web-api'
  | 'postgres'
  | 'redis'
  | 'nginx'
  | 'mysql'
  | 'mongodb'
  | 'worker'
  | 'minio'
  | 'rabbitmq'
  | 'prometheus'
  | 'grafana'
  | 'wordpress'
  | 'custom';

export type RestartPolicy = 'unless-stopped' | 'always' | 'on-failure' | 'no';
export type PortProtocol = 'tcp' | 'udp';
export type VolumeType = 'named' | 'bind';
export type DependsCondition =
  | 'service_started'
  | 'service_healthy'
  | 'service_completed_successfully';

export type PresetId =
  | 'fullstack-web'
  | 'node-mongo-worker'
  | 'lamp-wordpress'
  | 'observability-sandbox';

export interface PortMapping {
  id: string;
  host: string;
  container: string;
  protocol: PortProtocol;
}

export interface VolumeMapping {
  id: string;
  type: VolumeType;
  source: string;
  target: string;
  readOnly: boolean;
}

export interface EnvVar {
  id: string;
  key: string;
  value: string;
  extractToEnv: boolean;
}

export interface DependsOnEntry {
  id: string;
  serviceId: string;
  condition: DependsCondition;
}

export interface HealthcheckConfig {
  enabled: boolean;
  test: string;
  interval: string;
  timeout: string;
  retries: number;
  startPeriod: string;
}

export interface ResourceLimits {
  cpus: string;
  memory: string;
}

export interface HardeningConfig {
  readOnly: boolean;
  noNewPrivileges: boolean;
  privileged: boolean;
}

export interface ServiceConfig {
  id: string;
  templateId: ServiceTemplateId;
  name: string;
  image: string;
  tag: string;
  containerName: string;
  command: string;
  restart: RestartPolicy;
  ports: PortMapping[];
  volumes: VolumeMapping[];
  env: EnvVar[];
  dependsOn: DependsOnEntry[];
  networks: string[];
  healthcheck: HealthcheckConfig;
  resources: ResourceLimits;
  hardening: HardeningConfig;
}

export interface ComposeStack {
  stackName: string;
  services: ServiceConfig[];
  declaredNetworks: string[];
  declaredVolumes: string[];
}

export type LintSeverity = 'error' | 'warning' | 'info';

export type LintCode =
  | 'empty-stack'
  | 'invalid-service-name'
  | 'duplicate-service-name'
  | 'duplicate-container-name'
  | 'missing-image'
  | 'invalid-port'
  | 'port-collision'
  | 'missing-dependency-target'
  | 'circular-dependency'
  | 'latest-tag'
  | 'hardcoded-secret'
  | 'db-missing-volume'
  | 'missing-healthcheck-for-dep'
  | 'privileged-mode'
  | 'docker-socket-mount'
  | 'missing-resource-limits'
  | 'missing-no-new-privileges'
  | 'orphan-volume'
  | 'orphan-network';

export interface LintIssue {
  id: string;
  severity: LintSeverity;
  code: LintCode;
  serviceId?: string;
  serviceName?: string;
  detail: string;
}

export interface ValidationResult {
  score: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: LintIssue[];
  cycles: string[][];
}

export interface TopologyNode {
  id: string;
  name: string;
  imageRef: string;
  templateId: ServiceTemplateId;
  layer: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ports: string[];
  networks: string[];
  namedVolumes: string[];
  hasHealthcheck: boolean;
  errorCount: number;
  warningCount: number;
}

export interface TopologyEdge {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  condition: DependsCondition;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  path: string;
  isCycle: boolean;
}

export interface TopologyGraph {
  width: number;
  height: number;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  networks: string[];
  volumes: string[];
}

export interface ServiceTemplateSpec {
  id: ServiceTemplateId;
  defaultName: string;
  image: string;
  tag: string;
  command: string;
  restart: RestartPolicy;
  ports: Array<{ host: string; container: string; protocol: PortProtocol }>;
  volumes: Array<{
    type: VolumeType;
    source: string;
    target: string;
    readOnly: boolean;
  }>;
  env: Array<{ key: string; value: string; extractToEnv: boolean }>;
  healthcheck: HealthcheckConfig;
  resources: ResourceLimits;
  hardening: HardeningConfig;
}

export const MAX_SERVICES = 20;
export const MAX_NAME_LENGTH = 63;

export const QUICK_ADD_TEMPLATES: readonly ServiceTemplateId[] = [
  'web-api',
  'postgres',
  'redis',
  'nginx',
  'mysql',
  'mongodb',
  'worker',
  'minio',
  'custom',
];

export const PRESET_IDS: readonly PresetId[] = [
  'fullstack-web',
  'node-mongo-worker',
  'lamp-wordpress',
  'observability-sandbox',
];

export const RESTART_POLICIES: readonly RestartPolicy[] = [
  'unless-stopped',
  'always',
  'on-failure',
  'no',
];

export const DEPENDS_CONDITIONS: readonly DependsCondition[] = [
  'service_healthy',
  'service_started',
  'service_completed_successfully',
];

export const SERVICE_TEMPLATES: Record<ServiceTemplateId, ServiceTemplateSpec> =
  {
    'web-api': {
      id: 'web-api',
      defaultName: 'api',
      image: 'node',
      tag: '22-alpine',
      command: 'node dist/server.js',
      restart: 'unless-stopped',
      ports: [{ host: '3000', container: '3000', protocol: 'tcp' }],
      volumes: [],
      env: [
        { key: 'NODE_ENV', value: 'production', extractToEnv: false },
        { key: 'PORT', value: '3000', extractToEnv: false },
        {
          key: 'DATABASE_URL',
          value: 'postgresql://app:change_me_pg@db:5432/app',
          extractToEnv: true,
        },
        {
          key: 'JWT_SECRET',
          value: 'replace_with_32_byte_hex_secret',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'wget -qO- http://127.0.0.1:3000/health || exit 1',
        interval: '30s',
        timeout: '5s',
        retries: 3,
        startPeriod: '15s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    postgres: {
      id: 'postgres',
      defaultName: 'db',
      image: 'postgres',
      tag: '16-alpine',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '5432', container: '5432', protocol: 'tcp' }],
      volumes: [
        {
          type: 'named',
          source: 'pgdata',
          target: '/var/lib/postgresql/data',
          readOnly: false,
        },
      ],
      env: [
        { key: 'POSTGRES_DB', value: 'app', extractToEnv: false },
        { key: 'POSTGRES_USER', value: 'app', extractToEnv: false },
        {
          key: 'POSTGRES_PASSWORD',
          value: 'change_me_pg_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'pg_isready -U app -d app',
        interval: '10s',
        timeout: '5s',
        retries: 5,
        startPeriod: '10s',
      },
      resources: { cpus: '1.00', memory: '1G' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    redis: {
      id: 'redis',
      defaultName: 'cache',
      image: 'redis',
      tag: '7-alpine',
      command: 'redis-server --appendonly yes',
      restart: 'unless-stopped',
      ports: [],
      volumes: [
        {
          type: 'named',
          source: 'redisdata',
          target: '/data',
          readOnly: false,
        },
      ],
      env: [],
      healthcheck: {
        enabled: true,
        test: 'redis-cli ping | grep -q PONG',
        interval: '10s',
        timeout: '3s',
        retries: 5,
        startPeriod: '5s',
      },
      resources: { cpus: '0.50', memory: '256M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    nginx: {
      id: 'nginx',
      defaultName: 'proxy',
      image: 'nginx',
      tag: '1.27-alpine',
      command: '',
      restart: 'unless-stopped',
      ports: [
        { host: '80', container: '80', protocol: 'tcp' },
        { host: '443', container: '443', protocol: 'tcp' },
      ],
      volumes: [
        {
          type: 'bind',
          source: './nginx/default.conf',
          target: '/etc/nginx/conf.d/default.conf',
          readOnly: true,
        },
      ],
      env: [],
      healthcheck: {
        enabled: true,
        test: 'wget -qO- http://127.0.0.1/healthz || exit 1',
        interval: '30s',
        timeout: '5s',
        retries: 3,
        startPeriod: '10s',
      },
      resources: { cpus: '0.50', memory: '256M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    mysql: {
      id: 'mysql',
      defaultName: 'mysql',
      image: 'mysql',
      tag: '8.4',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '3306', container: '3306', protocol: 'tcp' }],
      volumes: [
        {
          type: 'named',
          source: 'mysqldata',
          target: '/var/lib/mysql',
          readOnly: false,
        },
      ],
      env: [
        { key: 'MYSQL_DATABASE', value: 'app', extractToEnv: false },
        { key: 'MYSQL_USER', value: 'app', extractToEnv: false },
        {
          key: 'MYSQL_PASSWORD',
          value: 'change_me_mysql_password',
          extractToEnv: true,
        },
        {
          key: 'MYSQL_ROOT_PASSWORD',
          value: 'change_me_root_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'mysqladmin ping -h localhost --silent',
        interval: '15s',
        timeout: '5s',
        retries: 5,
        startPeriod: '20s',
      },
      resources: { cpus: '1.00', memory: '1G' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    mongodb: {
      id: 'mongodb',
      defaultName: 'mongo',
      image: 'mongo',
      tag: '7.0',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '27017', container: '27017', protocol: 'tcp' }],
      volumes: [
        {
          type: 'named',
          source: 'mongodata',
          target: '/data/db',
          readOnly: false,
        },
      ],
      env: [
        {
          key: 'MONGO_INITDB_ROOT_USERNAME',
          value: 'admin',
          extractToEnv: false,
        },
        {
          key: 'MONGO_INITDB_ROOT_PASSWORD',
          value: 'change_me_mongo_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'mongosh --quiet --eval "db.adminCommand(\'ping\').ok"',
        interval: '15s',
        timeout: '5s',
        retries: 5,
        startPeriod: '15s',
      },
      resources: { cpus: '1.00', memory: '1G' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    worker: {
      id: 'worker',
      defaultName: 'worker',
      image: 'node',
      tag: '22-alpine',
      command: 'node dist/worker.js',
      restart: 'unless-stopped',
      ports: [],
      volumes: [],
      env: [
        { key: 'NODE_ENV', value: 'production', extractToEnv: false },
        {
          key: 'QUEUE_URL',
          value: 'amqp://app:change_me_rabbit@queue:5672',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: false,
        test: 'pgrep -f worker.js || exit 1',
        interval: '30s',
        timeout: '5s',
        retries: 3,
        startPeriod: '10s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    minio: {
      id: 'minio',
      defaultName: 'storage',
      image: 'minio/minio',
      tag: 'RELEASE.2025-01-20T14-49-07Z',
      command: 'server /data --console-address ":9001"',
      restart: 'unless-stopped',
      ports: [
        { host: '9000', container: '9000', protocol: 'tcp' },
        { host: '9001', container: '9001', protocol: 'tcp' },
      ],
      volumes: [
        {
          type: 'named',
          source: 'miniodata',
          target: '/data',
          readOnly: false,
        },
      ],
      env: [
        { key: 'MINIO_ROOT_USER', value: 'minioadmin', extractToEnv: false },
        {
          key: 'MINIO_ROOT_PASSWORD',
          value: 'change_me_minio_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'mc ready local',
        interval: '15s',
        timeout: '5s',
        retries: 5,
        startPeriod: '10s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    rabbitmq: {
      id: 'rabbitmq',
      defaultName: 'queue',
      image: 'rabbitmq',
      tag: '4.0-management-alpine',
      command: '',
      restart: 'unless-stopped',
      ports: [
        { host: '5672', container: '5672', protocol: 'tcp' },
        { host: '15672', container: '15672', protocol: 'tcp' },
      ],
      volumes: [
        {
          type: 'named',
          source: 'rabbitmqdata',
          target: '/var/lib/rabbitmq',
          readOnly: false,
        },
      ],
      env: [
        { key: 'RABBITMQ_DEFAULT_USER', value: 'app', extractToEnv: false },
        {
          key: 'RABBITMQ_DEFAULT_PASS',
          value: 'change_me_rabbit_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'rabbitmq-diagnostics -q ping',
        interval: '15s',
        timeout: '5s',
        retries: 5,
        startPeriod: '20s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    prometheus: {
      id: 'prometheus',
      defaultName: 'prometheus',
      image: 'prom/prometheus',
      tag: 'v2.55.1',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '9090', container: '9090', protocol: 'tcp' }],
      volumes: [
        {
          type: 'bind',
          source: './prometheus/prometheus.yml',
          target: '/etc/prometheus/prometheus.yml',
          readOnly: true,
        },
        {
          type: 'named',
          source: 'promdata',
          target: '/prometheus',
          readOnly: false,
        },
      ],
      env: [],
      healthcheck: {
        enabled: true,
        test: 'wget -qO- http://127.0.0.1:9090/-/healthy || exit 1',
        interval: '20s',
        timeout: '5s',
        retries: 3,
        startPeriod: '10s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    grafana: {
      id: 'grafana',
      defaultName: 'grafana',
      image: 'grafana/grafana',
      tag: '11.3.0',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '3001', container: '3000', protocol: 'tcp' }],
      volumes: [
        {
          type: 'named',
          source: 'grafanadata',
          target: '/var/lib/grafana',
          readOnly: false,
        },
      ],
      env: [
        {
          key: 'GF_SECURITY_ADMIN_PASSWORD',
          value: 'change_me_grafana_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'wget -qO- http://127.0.0.1:3000/api/health || exit 1',
        interval: '20s',
        timeout: '5s',
        retries: 3,
        startPeriod: '15s',
      },
      resources: { cpus: '0.50', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    wordpress: {
      id: 'wordpress',
      defaultName: 'wordpress',
      image: 'wordpress',
      tag: '6.7-php8.3-apache',
      command: '',
      restart: 'unless-stopped',
      ports: [{ host: '8080', container: '80', protocol: 'tcp' }],
      volumes: [
        {
          type: 'named',
          source: 'wpdata',
          target: '/var/www/html',
          readOnly: false,
        },
      ],
      env: [
        { key: 'WORDPRESS_DB_HOST', value: 'db:3306', extractToEnv: false },
        { key: 'WORDPRESS_DB_USER', value: 'wp', extractToEnv: false },
        { key: 'WORDPRESS_DB_NAME', value: 'wordpress', extractToEnv: false },
        {
          key: 'WORDPRESS_DB_PASSWORD',
          value: 'change_me_wp_password',
          extractToEnv: true,
        },
      ],
      healthcheck: {
        enabled: true,
        test: 'curl -fsS http://127.0.0.1/wp-login.php >/dev/null || exit 1',
        interval: '30s',
        timeout: '5s',
        retries: 3,
        startPeriod: '20s',
      },
      resources: { cpus: '0.75', memory: '512M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
    custom: {
      id: 'custom',
      defaultName: 'service',
      image: 'alpine',
      tag: '3.20',
      command: 'sh -c "sleep infinity"',
      restart: 'unless-stopped',
      ports: [],
      volumes: [],
      env: [],
      healthcheck: {
        enabled: false,
        test: 'true',
        interval: '30s',
        timeout: '5s',
        retries: 3,
        startPeriod: '5s',
      },
      resources: { cpus: '0.25', memory: '128M' },
      hardening: {
        readOnly: false,
        noNewPrivileges: true,
        privileged: false,
      },
    },
  };

let idCounter = 1;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function resetIdCounter(seed = 1): void {
  idCounter = seed;
}

const SERVICE_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;
const SENSITIVE_KEY_PATTERN =
  /(?:^|_)(?:PASS|PASSWORD|PASSWD|SECRET|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|ACCESS_KEY|AUTH_KEY|CLIENT_SECRET|CREDENTIALS|DATABASE_URL|MONGO_URI|REDIS_URL|QUEUE_URL|JWT_SECRET)(?:$|_)/i;
const ENV_REF_PATTERN = /\$\{[A-Za-z_][A-Za-z0-9_]*/;
const DB_TEMPLATE_IDS: ReadonlySet<ServiceTemplateId> = new Set([
  'postgres',
  'mysql',
  'mongodb',
  'redis',
  'minio',
  'rabbitmq',
]);
const DB_IMAGE_PATTERN =
  /^(?:docker\.io\/)?(?:library\/)?(?:postgres|postgresql|mysql|mariadb|mongo|mongodb|redis|valkey|minio|rabbitmq)(?:$|:|\/)/i;

export function isSensitiveEnvKey(key: string): boolean {
  const normalized = key.trim().replace(/[^a-zA-Z0-9]/g, '_');
  if (!normalized) return false;
  return SENSITIVE_KEY_PATTERN.test(normalized);
}

export function isEnvRef(value: string): boolean {
  return ENV_REF_PATTERN.test(value);
}

export function isDatabaseService(service: ServiceConfig): boolean {
  if (DB_TEMPLATE_IDS.has(service.templateId)) return true;
  return DB_IMAGE_PATTERN.test(service.image.trim());
}

export function sanitizeIdentifier(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_NAME_LENGTH);
}

export function makeUniqueName(
  baseName: string,
  existingNames: readonly string[],
): string {
  const used = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const clean = sanitizeIdentifier(baseName) || 'service';
  if (!used.has(clean)) return clean;
  let suffix = 2;
  while (used.has(`${clean}-${suffix}`)) {
    suffix += 1;
  }
  return `${clean}-${suffix}`;
}

export function createServiceFromTemplate(
  templateId: ServiceTemplateId,
  existingServices: readonly ServiceConfig[],
  customName?: string,
  networks: readonly string[] = ['app-net'],
): ServiceConfig {
  const spec = SERVICE_TEMPLATES[templateId];
  const name = makeUniqueName(
    customName ?? spec.defaultName,
    existingServices.map((s) => s.name),
  );
  return {
    id: nextId('svc'),
    templateId: spec.id,
    name,
    image: spec.image,
    tag: spec.tag,
    containerName: '',
    command: spec.command,
    restart: spec.restart,
    ports: spec.ports.map((p) => ({
      id: nextId('port'),
      host: p.host,
      container: p.container,
      protocol: p.protocol,
    })),
    volumes: spec.volumes.map((v) => ({
      id: nextId('vol'),
      type: v.type,
      source: v.source,
      target: v.target,
      readOnly: v.readOnly,
    })),
    env: spec.env.map((e) => ({
      id: nextId('env'),
      key: e.key,
      value: e.value,
      extractToEnv: e.extractToEnv,
    })),
    dependsOn: [],
    networks: [...networks],
    healthcheck: { ...spec.healthcheck },
    resources: { ...spec.resources },
    hardening: { ...spec.hardening },
  };
}

export function duplicateService(
  service: ServiceConfig,
  existingServices: readonly ServiceConfig[],
): ServiceConfig {
  const name = makeUniqueName(
    `${service.name}-copy`,
    existingServices.map((s) => s.name),
  );
  return {
    ...service,
    id: nextId('svc'),
    name,
    containerName: '',
    ports: service.ports.map((p) => ({ ...p, id: nextId('port') })),
    volumes: service.volumes.map((v) => ({ ...v, id: nextId('vol') })),
    env: service.env.map((e) => ({ ...e, id: nextId('env') })),
    dependsOn: service.dependsOn.map((d) => ({ ...d, id: nextId('dep') })),
    networks: [...service.networks],
    healthcheck: { ...service.healthcheck },
    resources: { ...service.resources },
    hardening: { ...service.hardening },
  };
}

export function extractAllSecrets(stack: ComposeStack): ComposeStack {
  return {
    ...stack,
    services: stack.services.map((svc) => ({
      ...svc,
      env: svc.env.map((item) =>
        isSensitiveEnvKey(item.key) && !isEnvRef(item.value)
          ? { ...item, extractToEnv: true }
          : item,
      ),
    })),
  };
}

export function getImageRef(service: ServiceConfig): string {
  const img = service.image.trim();
  const tag = service.tag.trim();
  if (!img) return '';
  return tag ? `${img}:${tag}` : img;
}

function toEnvPrefix(serviceName: string): string {
  return (
    serviceName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'SVC'
  );
}

/**
 * Computes deterministic, collision-free `.env` variable names for all env entries
 * marked `extractToEnv = true`. If only one service extracts `KEY`, it stays `KEY`;
 * if multiple services extract `KEY`, each gets `<SERVICE>_<KEY>`.
 */
export function buildEnvVarMap(stack: ComposeStack): Map<string, string> {
  const counts = new Map<string, number>();
  for (const svc of stack.services) {
    for (const item of svc.env) {
      const k = item.key.trim();
      if (!item.extractToEnv || !k) continue;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  const map = new Map<string, string>();
  const usedNames = new Set<string>();
  for (const svc of stack.services) {
    const prefix = toEnvPrefix(svc.name);
    for (const item of svc.env) {
      const k = item.key.trim();
      if (!item.extractToEnv || !k) continue;
      const base = (counts.get(k) ?? 0) > 1 ? `${prefix}_${k}` : k;
      let candidate = base.replace(/[^A-Za-z0-9_]/g, '_');
      if (/^\d/.test(candidate)) candidate = `VAR_${candidate}`;
      let unique = candidate;
      let idx = 2;
      while (usedNames.has(unique)) {
        unique = `${candidate}_${idx}`;
        idx += 1;
      }
      usedNames.add(unique);
      map.set(item.id, unique);
    }
  }
  return map;
}

export function buildEnvExample(stack: ComposeStack): string {
  const varMap = buildEnvVarMap(stack);
  const sections: string[] = [];
  for (const svc of stack.services) {
    const lines: string[] = [];
    for (const item of svc.env) {
      const envName = varMap.get(item.id);
      if (!envName) continue;
      lines.push(`${envName}=${item.value}`);
    }
    if (lines.length > 0) {
      sections.push(`# ${svc.name}\n${lines.join('\n')}`);
    }
  }
  if (sections.length === 0) {
    return '# No variables extracted yet.\n# Enable ".env" on any environment variable to export it here.\n';
  }
  return `# Generated .env.example for ${stack.stackName || 'app-stack'}\n# Copy to .env and replace placeholder values before deploying.\n\n${sections.join('\n\n')}\n`;
}

function yamlQuote(value: string): string {
  if (value === '') return '""';
  const needsQuote =
    /^(?:true|false|yes|no|on|off|null|~)$/i.test(value) ||
    /^-?\d+(?:\.\d+)?$/.test(value) ||
    /^\s|\s$/.test(value) ||
    /[:#{}[\],&*!|>'"%@`?]/.test(value) ||
    value.includes('\n');
  if (!needsQuote) return value;
  return `"${value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')}"`;
}

function parsePortNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 1 || n > 65535) return Number.NaN;
  return n;
}

export function getReferencedNetworks(stack: ComposeStack): string[] {
  const set = new Set<string>();
  for (const svc of stack.services) {
    for (const net of svc.networks) {
      const trimmed = net.trim();
      if (trimmed) set.add(trimmed);
    }
  }
  return Array.from(set);
}

export function getReferencedNamedVolumes(stack: ComposeStack): string[] {
  const set = new Set<string>();
  for (const svc of stack.services) {
    for (const vol of svc.volumes) {
      if (vol.type === 'named') {
        const src = vol.source.trim();
        if (src) set.add(src);
      }
    }
  }
  return Array.from(set);
}

export function serializeComposeYaml(stack: ComposeStack): string {
  const lines: string[] = [];
  const cleanStackName = sanitizeIdentifier(stack.stackName) || 'app-stack';
  lines.push(`name: ${yamlQuote(cleanStackName)}`);
  lines.push('');

  if (stack.services.length === 0) {
    lines.push('services: {}');
    return lines.join('\n') + '\n';
  }

  const serviceById = new Map<string, ServiceConfig>();
  for (const svc of stack.services) serviceById.set(svc.id, svc);
  const envVarMap = buildEnvVarMap(stack);

  lines.push('services:');
  for (const svc of stack.services) {
    const svcKey = svc.name.trim() || 'unnamed';
    lines.push(`  ${yamlQuote(svcKey)}:`);

    const imageRef = getImageRef(svc);
    if (imageRef) {
      lines.push(`    image: ${yamlQuote(imageRef)}`);
    }

    if (svc.containerName.trim()) {
      lines.push(`    container_name: ${yamlQuote(svc.containerName.trim())}`);
    }

    if (svc.command.trim()) {
      lines.push(`    command: ${yamlQuote(svc.command.trim())}`);
    }

    lines.push(`    restart: ${yamlQuote(svc.restart)}`);

    if (svc.hardening.privileged) {
      lines.push('    privileged: true');
    }

    if (svc.hardening.readOnly) {
      lines.push('    read_only: true');
    }

    if (svc.hardening.noNewPrivileges) {
      lines.push('    security_opt:');
      lines.push('      - no-new-privileges:true');
    }

    const validPorts = svc.ports.filter(
      (p) => p.host.trim() && p.container.trim(),
    );
    if (validPorts.length > 0) {
      lines.push('    ports:');
      for (const p of validPorts) {
        const proto = p.protocol === 'udp' ? '/udp' : '';
        lines.push(
          `      - ${yamlQuote(`${p.host.trim()}:${p.container.trim()}${proto}`)}`,
        );
      }
    }

    const validEnv = svc.env.filter((e) => e.key.trim());
    if (validEnv.length > 0) {
      lines.push('    environment:');
      for (const e of validEnv) {
        const k = e.key.trim();
        const mapped = envVarMap.get(e.id);
        const val = mapped ? `\${${mapped}}` : e.value;
        lines.push(`      ${yamlQuote(k)}: ${yamlQuote(val)}`);
      }
    }

    const validVols = svc.volumes.filter(
      (v) => v.source.trim() && v.target.trim(),
    );
    if (validVols.length > 0) {
      lines.push('    volumes:');
      for (const v of validVols) {
        const mode = v.readOnly ? ':ro' : '';
        lines.push(
          `      - ${yamlQuote(`${v.source.trim()}:${v.target.trim()}${mode}`)}`,
        );
      }
    }

    const validDeps = svc.dependsOn.filter((d) => serviceById.has(d.serviceId));
    if (validDeps.length > 0) {
      const allStarted = validDeps.every(
        (d) => d.condition === 'service_started',
      );
      lines.push('    depends_on:');
      if (allStarted) {
        for (const d of validDeps) {
          const target = serviceById.get(d.serviceId)!;
          lines.push(`      - ${yamlQuote(target.name.trim())}`);
        }
      } else {
        for (const d of validDeps) {
          const target = serviceById.get(d.serviceId)!;
          lines.push(`      ${yamlQuote(target.name.trim())}:`);
          lines.push(`        condition: ${d.condition}`);
        }
      }
    }

    if (svc.healthcheck.enabled && svc.healthcheck.test.trim()) {
      lines.push('    healthcheck:');
      lines.push(
        `      test: ["CMD-SHELL", ${JSON.stringify(svc.healthcheck.test.trim())}]`,
      );
      if (svc.healthcheck.interval.trim()) {
        lines.push(`      interval: ${svc.healthcheck.interval.trim()}`);
      }
      if (svc.healthcheck.timeout.trim()) {
        lines.push(`      timeout: ${svc.healthcheck.timeout.trim()}`);
      }
      lines.push(`      retries: ${Math.max(1, Math.round(svc.healthcheck.retries || 3))}`);
      if (svc.healthcheck.startPeriod.trim()) {
        lines.push(`      start_period: ${svc.healthcheck.startPeriod.trim()}`);
      }
    }

    const hasCpus = Boolean(svc.resources.cpus.trim());
    const hasMem = Boolean(svc.resources.memory.trim());
    if (hasCpus || hasMem) {
      lines.push('    deploy:');
      lines.push('      resources:');
      lines.push('        limits:');
      if (hasCpus) lines.push(`          cpus: ${yamlQuote(svc.resources.cpus.trim())}`);
      if (hasMem) lines.push(`          memory: ${svc.resources.memory.trim()}`);
    }

    const svcNets = svc.networks.map((n) => n.trim()).filter(Boolean);
    if (svcNets.length > 0) {
      lines.push('    networks:');
      for (const net of svcNets) {
        lines.push(`      - ${yamlQuote(net)}`);
      }
    }

    lines.push('');
  }

  const allNetworks = Array.from(
    new Set([
      ...getReferencedNetworks(stack),
      ...stack.declaredNetworks.map((n) => n.trim()).filter(Boolean),
    ]),
  );
  if (allNetworks.length > 0) {
    lines.push('networks:');
    for (const net of allNetworks) {
      lines.push(`  ${yamlQuote(net)}:`);
      lines.push('    driver: bridge');
    }
    lines.push('');
  }

  const allVolumes = Array.from(
    new Set([
      ...getReferencedNamedVolumes(stack),
      ...stack.declaredVolumes.map((v) => v.trim()).filter(Boolean),
    ]),
  );
  if (allVolumes.length > 0) {
    lines.push('volumes:');
    for (const vol of allVolumes) {
      lines.push(`  ${yamlQuote(vol)}:`);
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

export function buildCliCommands(stack: ComposeStack): string {
  const varMap = buildEnvVarMap(stack);
  const envFlag = varMap.size > 0 ? ' --env-file .env' : '';
  const primarySvc =
    stack.services.find((s) => s.templateId === 'web-api') ??
    stack.services.find((s) => s.templateId === 'wordpress') ??
    stack.services[0];
  const primaryName = primarySvc?.name.trim() || 'app';

  const lines: string[] = [
    '# 1. Validate merged Compose config',
    `docker compose${envFlag} -f compose.yaml config`,
    '',
    '# 2. Start stack in detached mode and wait for healthchecks',
    `docker compose${envFlag} -f compose.yaml up -d --wait`,
    '',
    '# 3. Check container status and health',
    'docker compose -f compose.yaml ps',
    '',
    '# 4. Tail live logs (all services or one service)',
    'docker compose -f compose.yaml logs -f --tail=100',
    `docker compose -f compose.yaml logs -f ${primaryName}`,
    '',
    '# 5. Open a shell inside the primary service',
    `docker compose -f compose.yaml exec ${primaryName} sh`,
    '',
    '# 6. Stop stack (add -v only if you want to wipe named volumes)',
    'docker compose -f compose.yaml down',
  ];

  if (varMap.size > 0) {
    lines.unshift(
      '# 0. Prepare environment file from .env.example',
      'cp .env.example .env',
      '',
    );
  }

  return lines.join('\n') + '\n';
}

export function detectCycles(services: readonly ServiceConfig[]): string[][] {
  const byId = new Map<string, ServiceConfig>();
  for (const s of services) byId.set(s.id, s);

  const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const path: string[] = [];
  const seenSignatures = new Set<string>();
  const cycles: string[][] = [];

  function dfs(id: string): void {
    color.set(id, 1);
    path.push(id);

    const svc = byId.get(id);
    if (svc) {
      for (const dep of svc.dependsOn) {
        if (!byId.has(dep.serviceId)) continue;
        const targetColor = color.get(dep.serviceId) ?? 0;
        if (targetColor === 1) {
          const startIdx = path.indexOf(dep.serviceId);
          const cycleIds = path.slice(startIdx);
          const minIdx = cycleIds.reduce(
            (best, cur, i) => (cur < cycleIds[best] ? i : best),
            0,
          );
          const normalized = [
            ...cycleIds.slice(minIdx),
            ...cycleIds.slice(0, minIdx),
          ].join('->');
          if (!seenSignatures.has(normalized)) {
            seenSignatures.add(normalized);
            const names = cycleIds.map(
              (cid) => byId.get(cid)?.name.trim() || cid,
            );
            names.push(byId.get(dep.serviceId)?.name.trim() || dep.serviceId);
            cycles.push(names);
          }
        } else if (targetColor === 0) {
          dfs(dep.serviceId);
        }
      }
    }

    path.pop();
    color.set(id, 2);
  }

  for (const svc of services) {
    if ((color.get(svc.id) ?? 0) === 0) {
      dfs(svc.id);
    }
  }

  return cycles;
}

export function validateStack(stack: ComposeStack): ValidationResult {
  const issues: LintIssue[] = [];
  let issueIdx = 1;
  const push = (
    severity: LintSeverity,
    code: LintCode,
    detail: string,
    svc?: ServiceConfig,
  ): void => {
    issues.push({
      id: `lint-${issueIdx++}`,
      severity,
      code,
      serviceId: svc?.id,
      serviceName: svc?.name.trim() || undefined,
      detail,
    });
  };

  if (stack.services.length === 0) {
    push('error', 'empty-stack', 'services');
    return {
      score: 0,
      errorCount: 1,
      warningCount: 0,
      infoCount: 0,
      issues,
      cycles: [],
    };
  }

  const serviceById = new Map<string, ServiceConfig>();
  const nameCounts = new Map<string, number>();
  const containerCounts = new Map<string, number>();
  const hostPortOwners = new Map<string, ServiceConfig[]>();

  for (const svc of stack.services) {
    serviceById.set(svc.id, svc);
    const nameKey = svc.name.trim().toLowerCase();
    if (nameKey) {
      nameCounts.set(nameKey, (nameCounts.get(nameKey) ?? 0) + 1);
    }
    const cName = svc.containerName.trim().toLowerCase();
    if (cName) {
      containerCounts.set(cName, (containerCounts.get(cName) ?? 0) + 1);
    }
  }

  // Track which services are depended upon with service_healthy
  const healthyRequiredBy = new Map<string, string[]>();
  for (const svc of stack.services) {
    for (const dep of svc.dependsOn) {
      if (dep.condition === 'service_healthy') {
        const list = healthyRequiredBy.get(dep.serviceId) ?? [];
        list.push(svc.name.trim() || svc.id);
        healthyRequiredBy.set(dep.serviceId, list);
      }
    }
  }

  for (const svc of stack.services) {
    const trimmedName = svc.name.trim();
    if (
      !trimmedName ||
      trimmedName.length > MAX_NAME_LENGTH ||
      !SERVICE_NAME_PATTERN.test(trimmedName)
    ) {
      push('error', 'invalid-service-name', trimmedName || '(empty)', svc);
    } else if ((nameCounts.get(trimmedName.toLowerCase()) ?? 0) > 1) {
      push('error', 'duplicate-service-name', trimmedName, svc);
    }

    const cName = svc.containerName.trim();
    if (cName && (containerCounts.get(cName.toLowerCase()) ?? 0) > 1) {
      push('error', 'duplicate-container-name', cName, svc);
    }

    if (!svc.image.trim()) {
      push('error', 'missing-image', trimmedName || '(empty)', svc);
    } else {
      const tag = svc.tag.trim();
      if (!tag || tag.toLowerCase() === 'latest') {
        push(
          'warning',
          'latest-tag',
          `${svc.image.trim()}:${tag || 'latest'}`,
          svc,
        );
      }
    }

    for (const p of svc.ports) {
      const h = parsePortNumber(p.host);
      const c = parsePortNumber(p.container);
      if (!Number.isInteger(h) || !Number.isInteger(c)) {
        push(
          'error',
          'invalid-port',
          `${p.host || '?'}:${p.container || '?'}/${p.protocol}`,
          svc,
        );
      } else {
        const key = `${h}/${p.protocol}`;
        const owners = hostPortOwners.get(key) ?? [];
        owners.push(svc);
        hostPortOwners.set(key, owners);
      }
    }

    for (const dep of svc.dependsOn) {
      if (!serviceById.has(dep.serviceId)) {
        push('error', 'missing-dependency-target', dep.serviceId, svc);
      }
    }

    for (const env of svc.env) {
      const key = env.key.trim();
      if (!key) continue;
      if (
        isSensitiveEnvKey(key) &&
        !env.extractToEnv &&
        env.value.trim() !== '' &&
        !isEnvRef(env.value)
      ) {
        push('warning', 'hardcoded-secret', key, svc);
      }
    }

    if (isDatabaseService(svc)) {
      const hasNamedVolume = svc.volumes.some(
        (v) => v.type === 'named' && v.source.trim() && v.target.trim(),
      );
      if (!hasNamedVolume) {
        push('warning', 'db-missing-volume', trimmedName || svc.image, svc);
      }
    }

    const callers = healthyRequiredBy.get(svc.id);
    if (
      callers &&
      callers.length > 0 &&
      (!svc.healthcheck.enabled || !svc.healthcheck.test.trim())
    ) {
      push(
        'warning',
        'missing-healthcheck-for-dep',
        callers.join(', '),
        svc,
      );
    }

    if (svc.hardening.privileged) {
      push('warning', 'privileged-mode', trimmedName || svc.image, svc);
    }

    for (const vol of svc.volumes) {
      if (vol.source.includes('docker.sock')) {
        push('warning', 'docker-socket-mount', vol.source.trim(), svc);
      }
    }

    if (!svc.resources.cpus.trim() || !svc.resources.memory.trim()) {
      push('info', 'missing-resource-limits', trimmedName || svc.image, svc);
    }

    if (!svc.hardening.noNewPrivileges) {
      push('info', 'missing-no-new-privileges', trimmedName || svc.image, svc);
    }
  }

  for (const [portKey, owners] of hostPortOwners.entries()) {
    if (owners.length > 1) {
      const ownerNames = Array.from(
        new Set(owners.map((o) => o.name.trim() || o.id)),
      ).join(', ');
      push('error', 'port-collision', `${portKey} (${ownerNames})`, owners[0]);
    }
  }

  const cycles = detectCycles(stack.services);
  for (const cycle of cycles) {
    push('error', 'circular-dependency', cycle.join(' -> '));
  }

  const refVols = new Set(getReferencedNamedVolumes(stack));
  for (const v of stack.declaredVolumes) {
    const trimmed = v.trim();
    if (trimmed && !refVols.has(trimmed)) {
      push('info', 'orphan-volume', trimmed);
    }
  }

  const refNets = new Set(getReferencedNetworks(stack));
  for (const n of stack.declaredNetworks) {
    const trimmed = n.trim();
    if (trimmed && !refNets.has(trimmed)) {
      push('info', 'orphan-network', trimmed);
    }
  }

  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else if (issue.severity === 'warning') warningCount += 1;
    else infoCount += 1;
  }

  const rawScore = 100 - errorCount * 20 - warningCount * 8 - infoCount * 2;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    score,
    errorCount,
    warningCount,
    infoCount,
    issues,
    cycles,
  };
}

export function computeTopology(
  stack: ComposeStack,
  validation: ValidationResult,
): TopologyGraph {
  const services = stack.services;
  const networks = getReferencedNetworks(stack);
  const volumes = getReferencedNamedVolumes(stack);

  if (services.length === 0) {
    return {
      width: 640,
      height: 200,
      nodes: [],
      edges: [],
      networks,
      volumes,
    };
  }

  const byId = new Map<string, ServiceConfig>();
  const inDegree = new Map<string, number>();
  for (const svc of services) {
    byId.set(svc.id, svc);
    inDegree.set(svc.id, 0);
  }
  for (const svc of services) {
    for (const dep of svc.dependsOn) {
      if (byId.has(dep.serviceId)) {
        inDegree.set(dep.serviceId, (inDegree.get(dep.serviceId) ?? 0) + 1);
      }
    }
  }

  // Compute topological layer from ingress (inDegree=0) toward data dependencies.
  const layer = new Map<string, number>();
  for (const svc of services) {
    layer.set(svc.id, 0);
  }
  const maxPasses = services.length + 1;
  for (let pass = 0; pass < maxPasses; pass += 1) {
    let changed = false;
    for (const svc of services) {
      const fromLayer = layer.get(svc.id) ?? 0;
      for (const dep of svc.dependsOn) {
        if (!byId.has(dep.serviceId) || dep.serviceId === svc.id) continue;
        const targetLayer = layer.get(dep.serviceId) ?? 0;
        const nextLayer = Math.min(services.length - 1, fromLayer + 1);
        if (nextLayer > targetLayer) {
          layer.set(dep.serviceId, nextLayer);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Group nodes by layer
  const columns = new Map<number, ServiceConfig[]>();
  let maxLayer = 0;
  for (const svc of services) {
    const l = layer.get(svc.id) ?? 0;
    if (l > maxLayer) maxLayer = l;
    const list = columns.get(l) ?? [];
    list.push(svc);
    columns.set(l, list);
  }

  const nodeW = 196;
  const nodeH = 92;
  const colGap = 76;
  const rowGap = 32;
  const padX = 28;
  const padY = 28;

  let maxRows = 1;
  for (const col of columns.values()) {
    if (col.length > maxRows) maxRows = col.length;
  }

  const totalCols = maxLayer + 1;
  const width = Math.max(540, padX * 2 + totalCols * nodeW + maxLayer * colGap);
  const contentHeight = maxRows * nodeH + (maxRows - 1) * rowGap;
  const height = Math.max(200, padY * 2 + contentHeight);

  const errBySvc = new Map<string, number>();
  const warnBySvc = new Map<string, number>();
  for (const issue of validation.issues) {
    if (!issue.serviceId) continue;
    if (issue.severity === 'error') {
      errBySvc.set(issue.serviceId, (errBySvc.get(issue.serviceId) ?? 0) + 1);
    } else if (issue.severity === 'warning') {
      warnBySvc.set(issue.serviceId, (warnBySvc.get(issue.serviceId) ?? 0) + 1);
    }
  }

  const nodes: TopologyNode[] = [];
  const nodeById = new Map<string, TopologyNode>();

  for (let l = 0; l <= maxLayer; l += 1) {
    const col = columns.get(l) ?? [];
    const colHeight = col.length * nodeH + Math.max(0, col.length - 1) * rowGap;
    const startY = padY + (contentHeight - colHeight) / 2;
    const x = padX + l * (nodeW + colGap);

    col.forEach((svc, rowIdx) => {
      const y = startY + rowIdx * (nodeH + rowGap);
      const node: TopologyNode = {
        id: svc.id,
        name: svc.name.trim() || '—',
        imageRef: getImageRef(svc) || '—',
        templateId: svc.templateId,
        layer: l,
        x,
        y,
        width: nodeW,
        height: nodeH,
        ports: svc.ports
          .filter((p) => p.host.trim() && p.container.trim())
          .map((p) => `${p.host}:${p.container}`),
        networks: svc.networks.map((n) => n.trim()).filter(Boolean),
        namedVolumes: svc.volumes
          .filter((v) => v.type === 'named' && v.source.trim())
          .map((v) => v.source.trim()),
        hasHealthcheck: svc.healthcheck.enabled && Boolean(svc.healthcheck.test.trim()),
        errorCount: errBySvc.get(svc.id) ?? 0,
        warningCount: warnBySvc.get(svc.id) ?? 0,
      };
      nodes.push(node);
      nodeById.set(node.id, node);
    });
  }

  // Mark edges participating in cycles
  const cycleEdges = new Set<string>();
  for (const cycle of validation.cycles) {
    for (let i = 0; i < cycle.length - 1; i += 1) {
      cycleEdges.add(`${cycle[i]}->${cycle[i + 1]}`);
    }
  }

  const edges: TopologyEdge[] = [];
  for (const svc of services) {
    const from = nodeById.get(svc.id);
    if (!from) continue;
    for (const dep of svc.dependsOn) {
      const to = nodeById.get(dep.serviceId);
      if (!to) continue;
      const isBack = to.x <= from.x;
      const x1 = isBack ? from.x + from.width / 2 : from.x + from.width;
      const y1 = isBack ? from.y : from.y + from.height / 2;
      const x2 = isBack ? to.x + to.width / 2 : to.x;
      const y2 = isBack ? to.y : to.y + to.height / 2;

      let path: string;
      if (isBack) {
        const arcY = Math.min(from.y, to.y) - 26;
        path = `M ${x1} ${y1} C ${x1} ${arcY}, ${x2} ${arcY}, ${x2} ${y2}`;
      } else {
        const dx = Math.max(32, (x2 - x1) * 0.5);
        path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
      }

      edges.push({
        id: `edge-${dep.id}`,
        fromId: from.id,
        toId: to.id,
        fromName: from.name,
        toName: to.name,
        condition: dep.condition,
        x1,
        y1,
        x2,
        y2,
        path,
        isCycle: cycleEdges.has(`${from.name}->${to.name}`),
      });
    }
  }

  return { width, height, nodes, edges, networks, volumes };
}

export function createPreset(presetId: PresetId): ComposeStack {
  resetIdCounter(100);

  if (presetId === 'fullstack-web') {
    const proxy = createServiceFromTemplate('nginx', [], 'proxy', ['frontend']);
    const api = createServiceFromTemplate('web-api', [proxy], 'api', [
      'frontend',
      'backend',
    ]);
    const db = createServiceFromTemplate('postgres', [proxy, api], 'db', [
      'backend',
    ]);
    const cache = createServiceFromTemplate(
      'redis',
      [proxy, api, db],
      'cache',
      ['backend'],
    );
    proxy.dependsOn = [
      { id: nextId('dep'), serviceId: api.id, condition: 'service_healthy' },
    ];
    api.dependsOn = [
      { id: nextId('dep'), serviceId: db.id, condition: 'service_healthy' },
      { id: nextId('dep'), serviceId: cache.id, condition: 'service_healthy' },
    ];
    return {
      stackName: 'fullstack-web',
      services: [proxy, api, db, cache],
      declaredNetworks: ['frontend', 'backend'],
      declaredVolumes: ['pgdata', 'redisdata'],
    };
  }

  if (presetId === 'node-mongo-worker') {
    const api = createServiceFromTemplate('web-api', [], 'api', ['app-net']);
    api.env = [
      { id: nextId('env'), key: 'NODE_ENV', value: 'production', extractToEnv: false },
      { id: nextId('env'), key: 'PORT', value: '3000', extractToEnv: false },
      {
        id: nextId('env'),
        key: 'MONGO_URI',
        value: 'mongodb://admin:change_me_mongo@mongo:27017/app?authSource=admin',
        extractToEnv: true,
      },
      {
        id: nextId('env'),
        key: 'QUEUE_URL',
        value: 'amqp://app:change_me_rabbit@queue:5672',
        extractToEnv: true,
      },
    ];
    const worker = createServiceFromTemplate('worker', [api], 'worker', [
      'app-net',
    ]);
    const mongo = createServiceFromTemplate('mongodb', [api, worker], 'mongo', [
      'app-net',
    ]);
    const queue = createServiceFromTemplate(
      'rabbitmq',
      [api, worker, mongo],
      'queue',
      ['app-net'],
    );
    api.dependsOn = [
      { id: nextId('dep'), serviceId: mongo.id, condition: 'service_healthy' },
      { id: nextId('dep'), serviceId: queue.id, condition: 'service_healthy' },
    ];
    worker.dependsOn = [
      { id: nextId('dep'), serviceId: mongo.id, condition: 'service_healthy' },
      { id: nextId('dep'), serviceId: queue.id, condition: 'service_healthy' },
    ];
    return {
      stackName: 'node-mongo-worker',
      services: [api, worker, mongo, queue],
      declaredNetworks: ['app-net'],
      declaredVolumes: ['mongodata', 'rabbitmqdata'],
    };
  }

  if (presetId === 'lamp-wordpress') {
    const proxy = createServiceFromTemplate('nginx', [], 'proxy', ['web-net']);
    const wp = createServiceFromTemplate('wordpress', [proxy], 'wordpress', [
      'web-net',
      'data-net',
    ]);
    wp.ports = [];
    const db = createServiceFromTemplate('mysql', [proxy, wp], 'db', [
      'data-net',
    ]);
    db.ports = [];
    const cache = createServiceFromTemplate('redis', [proxy, wp, db], 'cache', [
      'data-net',
    ]);
    proxy.dependsOn = [
      { id: nextId('dep'), serviceId: wp.id, condition: 'service_healthy' },
    ];
    wp.dependsOn = [
      { id: nextId('dep'), serviceId: db.id, condition: 'service_healthy' },
      { id: nextId('dep'), serviceId: cache.id, condition: 'service_healthy' },
    ];
    return {
      stackName: 'wordpress-stack',
      services: [proxy, wp, db, cache],
      declaredNetworks: ['web-net', 'data-net'],
      declaredVolumes: ['wpdata', 'mysqldata', 'redisdata'],
    };
  }

  // observability-sandbox
  const grafana = createServiceFromTemplate('grafana', [], 'grafana', [
    'obs-net',
  ]);
  const prom = createServiceFromTemplate('prometheus', [grafana], 'prometheus', [
    'obs-net',
  ]);
  const api = createServiceFromTemplate('web-api', [grafana, prom], 'api', [
    'obs-net',
  ]);
  const storage = createServiceFromTemplate(
    'minio',
    [grafana, prom, api],
    'storage',
    ['obs-net'],
  );
  grafana.dependsOn = [
    { id: nextId('dep'), serviceId: prom.id, condition: 'service_healthy' },
  ];
  prom.dependsOn = [
    { id: nextId('dep'), serviceId: api.id, condition: 'service_healthy' },
  ];
  api.dependsOn = [
    { id: nextId('dep'), serviceId: storage.id, condition: 'service_healthy' },
  ];
  return {
    stackName: 'observability-sandbox',
    services: [grafana, prom, api, storage],
    declaredNetworks: ['obs-net'],
    declaredVolumes: ['grafanadata', 'promdata', 'miniodata'],
  };
}

export function buildDefaultStack(): ComposeStack {
  return createPreset('fullstack-web');
}
