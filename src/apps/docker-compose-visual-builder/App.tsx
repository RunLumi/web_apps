import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconFileCode,
  IconInfoCircle,
  IconLock,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
  IconStack2,
  IconTerminal2,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEPENDS_CONDITIONS,
  MAX_SERVICES,
  PRESET_IDS,
  QUICK_ADD_TEMPLATES,
  RESTART_POLICIES,
  buildCliCommands,
  buildDefaultStack,
  buildEnvExample,
  buildEnvVarMap,
  computeTopology,
  createPreset,
  createServiceFromTemplate,
  duplicateService,
  extractAllSecrets,
  nextId,
  serializeComposeYaml,
  validateStack,
  type ComposeStack,
  type DependsCondition,
  type LintCode,
  type LintSeverity,
  type PortProtocol,
  type PresetId,
  type RestartPolicy,
  type ServiceConfig,
  type ServiceTemplateId,
  type VolumeType,
} from './compose';

type ExportTab = 'yaml' | 'env' | 'cli';

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'fullstack-web':
      return ui.presetFullstackWeb;
    case 'node-mongo-worker':
      return ui.presetNodeMongoWorker;
    case 'lamp-wordpress':
      return ui.presetLampWordpress;
    case 'observability-sandbox':
      return ui.presetObservabilitySandbox;
  }
}

function getTemplateLabel(
  id: ServiceTemplateId,
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'web-api':
      return ui.tplWebApi;
    case 'postgres':
      return ui.tplPostgres;
    case 'redis':
      return ui.tplRedis;
    case 'nginx':
      return ui.tplNginx;
    case 'mysql':
      return ui.tplMysql;
    case 'mongodb':
      return ui.tplMongodb;
    case 'worker':
      return ui.tplWorker;
    case 'minio':
      return ui.tplMinio;
    case 'rabbitmq':
      return ui.tplRabbitmq;
    case 'prometheus':
      return ui.tplPrometheus;
    case 'grafana':
      return ui.tplGrafana;
    case 'wordpress':
      return ui.tplWordpress;
    case 'custom':
      return ui.tplCustom;
  }
}

function getRestartLabel(
  policy: RestartPolicy,
  ui: Record<string, string>,
): string {
  switch (policy) {
    case 'unless-stopped':
      return ui.restartUnlessStopped;
    case 'always':
      return ui.restartAlways;
    case 'on-failure':
      return ui.restartOnFailure;
    case 'no':
      return ui.restartNo;
  }
}

function getConditionLabel(
  cond: DependsCondition,
  ui: Record<string, string>,
): string {
  switch (cond) {
    case 'service_healthy':
      return ui.condServiceHealthy;
    case 'service_started':
      return ui.condServiceStarted;
    case 'service_completed_successfully':
      return ui.condServiceCompleted;
  }
}

function getSeverityLabel(
  severity: LintSeverity,
  ui: Record<string, string>,
): string {
  switch (severity) {
    case 'error':
      return ui.severityError;
    case 'warning':
      return ui.severityWarning;
    case 'info':
      return ui.severityInfo;
  }
}

function getLintMessage(
  code: LintCode,
  detail: string,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'empty-stack':
      return ui.lintEmptyStack;
    case 'invalid-service-name':
      return fillTemplate(ui.lintInvalidServiceName, { detail });
    case 'duplicate-service-name':
      return fillTemplate(ui.lintDuplicateServiceName, { detail });
    case 'duplicate-container-name':
      return fillTemplate(ui.lintDuplicateContainerName, { detail });
    case 'missing-image':
      return fillTemplate(ui.lintMissingImage, { detail });
    case 'invalid-port':
      return fillTemplate(ui.lintInvalidPort, { detail });
    case 'port-collision':
      return fillTemplate(ui.lintPortCollision, { detail });
    case 'missing-dependency-target':
      return fillTemplate(ui.lintMissingDepTarget, { detail });
    case 'circular-dependency':
      return fillTemplate(ui.lintCircularDep, { detail });
    case 'latest-tag':
      return fillTemplate(ui.lintLatestTag, { detail });
    case 'hardcoded-secret':
      return fillTemplate(ui.lintHardcodedSecret, { detail });
    case 'db-missing-volume':
      return fillTemplate(ui.lintDbMissingVolume, { detail });
    case 'missing-healthcheck-for-dep':
      return fillTemplate(ui.lintMissingHealthcheckForDep, { detail });
    case 'privileged-mode':
      return fillTemplate(ui.lintPrivilegedMode, { detail });
    case 'docker-socket-mount':
      return fillTemplate(ui.lintDockerSocketMount, { detail });
    case 'missing-resource-limits':
      return fillTemplate(ui.lintMissingResourceLimits, { detail });
    case 'missing-no-new-privileges':
      return fillTemplate(ui.lintMissingNoNewPrivileges, { detail });
    case 'orphan-volume':
      return fillTemplate(ui.lintOrphanVolume, { detail });
    case 'orphan-network':
      return fillTemplate(ui.lintOrphanNetwork, { detail });
  }
}

function getScoreColor(score: number): string {
  if (score >= 85) return 'var(--green, #15803d)';
  if (score >= 55) return '#b45309';
  return '#b91c1c';
}

function getSeverityColor(severity: LintSeverity): string {
  if (severity === 'error') return '#b91c1c';
  if (severity === 'warning') return '#b45309';
  return '#0369a1';
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + '…';
}

function formatScoreFraction(
  lang: AppProps['lang'],
  numerator: number,
  denominator: number,
): string {
  const ratio = denominator > 0 ? numerator / denominator : 0;
  return formatPercent(lang, ratio);
}

export default function App({ lang, ui, common }: AppProps) {
  const [activePreset, setActivePreset] = useState<PresetId>('fullstack-web');
  const [stack, setStack] = useState<ComposeStack>(() => buildDefaultStack());
  const [selectedServiceId, setSelectedServiceId] = useState<string>(() => {
    const initial = buildDefaultStack();
    return initial.services[0]?.id ?? '';
  });
  const [declaredNetsInput, setDeclaredNetsInput] = useState<string>(() =>
    buildDefaultStack().declaredNetworks.join(', '),
  );
  const [declaredVolsInput, setDeclaredVolsInput] = useState<string>(() =>
    buildDefaultStack().declaredVolumes.join(', '),
  );
  const [exportTab, setExportTab] = useState<ExportTab>('yaml');

  const selectedService = useMemo(
    () =>
      stack.services.find((s) => s.id === selectedServiceId) ??
      stack.services[0] ??
      null,
    [stack.services, selectedServiceId],
  );

  const validation = useMemo(() => validateStack(stack), [stack]);
  const topology = useMemo(
    () => computeTopology(stack, validation),
    [stack, validation],
  );
  const envVarMap = useMemo(() => buildEnvVarMap(stack), [stack]);
  const composeYaml = useMemo(() => serializeComposeYaml(stack), [stack]);
  const envExample = useMemo(() => buildEnvExample(stack), [stack]);
  const cliCommands = useMemo(() => buildCliCommands(stack), [stack]);

  const totalExposedPorts = useMemo(
    () =>
      stack.services.reduce(
        (sum, svc) =>
          sum +
          svc.ports.filter((p) => p.host.trim() && p.container.trim()).length,
        0,
      ),
    [stack.services],
  );

  const healthyCount = useMemo(
    () =>
      stack.services.filter(
        (svc) => svc.healthcheck.enabled && svc.healthcheck.test.trim(),
      ).length,
    [stack.services],
  );

  const activeExportText =
    exportTab === 'yaml'
      ? composeYaml
      : exportTab === 'env'
        ? envExample
        : cliCommands;

  const activeExportFilename =
    exportTab === 'yaml'
      ? ui.filenameCompose
      : exportTab === 'env'
        ? ui.filenameEnv
        : ui.filenameCli;

  const loadPreset = (id: PresetId) => {
    const next = createPreset(id);
    setActivePreset(id);
    setStack(next);
    setDeclaredNetsInput(next.declaredNetworks.join(', '));
    setDeclaredVolsInput(next.declaredVolumes.join(', '));
    setSelectedServiceId(next.services[0]?.id ?? '');
  };

  const addServiceFromTemplate = (tplId: ServiceTemplateId) => {
    if (stack.services.length >= MAX_SERVICES) return;
    const defaultNet =
      stack.declaredNetworks[0] ||
      stack.services[0]?.networks[0] ||
      'app-net';
    const created = createServiceFromTemplate(
      tplId,
      stack.services,
      undefined,
      [defaultNet],
    );
    setStack((prev) => ({
      ...prev,
      services: [...prev.services, created],
    }));
    setSelectedServiceId(created.id);
  };

  const handleDuplicateService = (svc: ServiceConfig) => {
    if (stack.services.length >= MAX_SERVICES) return;
    const copy = duplicateService(svc, stack.services);
    setStack((prev) => ({
      ...prev,
      services: [...prev.services, copy],
    }));
    setSelectedServiceId(copy.id);
  };

  const handleRemoveService = (serviceId: string) => {
    setStack((prev) => {
      const remaining = prev.services
        .filter((s) => s.id !== serviceId)
        .map((s) => ({
          ...s,
          dependsOn: s.dependsOn.filter((d) => d.serviceId !== serviceId),
        }));
      if (selectedServiceId === serviceId) {
        setSelectedServiceId(remaining[0]?.id ?? '');
      }
      return { ...prev, services: remaining };
    });
  };

  const updateService = (
    serviceId: string,
    updater: (svc: ServiceConfig) => ServiceConfig,
  ) => {
    setStack((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === serviceId ? updater(s) : s)),
    }));
  };

  const otherServices = useMemo(
    () =>
      selectedService
        ? stack.services.filter((s) => s.id !== selectedService.id)
        : [],
    [stack.services, selectedService],
  );

  const issueCountByService = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of validation.issues) {
      if (!issue.serviceId) continue;
      map.set(issue.serviceId, (map.get(issue.serviceId) ?? 0) + 1);
    }
    return map;
  }, [validation.issues]);

  return (
    <div className="stack">
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldCheck
          size={20}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.1rem' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Presets & Stack Metadata */}
      <div className="panel stack" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.5rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontWeight: 600,
            }}
          >
            <IconStack2 size={17} aria-hidden />
            {ui.presetsHeading}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => loadPreset(activePreset)}
          >
            <IconRefresh size={16} aria-hidden />
            {ui.resetStack}
          </button>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
          {PRESET_IDS.map((pid) => (
            <button
              key={pid}
              type="button"
              className={activePreset === pid ? 'btn primary' : 'btn'}
              onClick={() => loadPreset(pid)}
            >
              {getPresetLabel(pid, ui)}
            </button>
          ))}
        </div>

        <div className="pair">
          <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
            <label htmlFor="dcb-stack-name">{ui.stackNameLabel}</label>
            <input
              id="dcb-stack-name"
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.stackNamePlaceholder}
              value={stack.stackName}
              onChange={(e) =>
                setStack((prev) => ({ ...prev, stackName: e.target.value }))
              }
            />
          </div>
          <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
            <label htmlFor="dcb-declared-nets">{ui.declaredNetworksLabel}</label>
            <input
              id="dcb-declared-nets"
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.declaredNetworksPlaceholder}
              value={declaredNetsInput}
              onChange={(e) => {
                setDeclaredNetsInput(e.target.value);
                setStack((prev) => ({
                  ...prev,
                  declaredNetworks: parseCommaList(e.target.value),
                }));
              }}
            />
          </div>
        </div>

        <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
          <label htmlFor="dcb-declared-vols">{ui.declaredVolumesLabel}</label>
          <input
            id="dcb-declared-vols"
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.declaredVolumesPlaceholder}
            value={declaredVolsInput}
            onChange={(e) => {
              setDeclaredVolsInput(e.target.value);
              setStack((prev) => ({
                ...prev,
                declaredVolumes: parseCommaList(e.target.value),
              }));
            }}
          />
          <span className="meta">{ui.commaSeparatedHint}</span>
        </div>
      </div>

      {/* Live Summary Stats */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ minWidth: 0 }}>
          <span className="meta">{ui.scoreLabel}</span>
          <strong style={{ color: getScoreColor(validation.score) }} dir="ltr">
            {formatNumber(lang, validation.score)} {ui.scoreUnit}
          </strong>
        </div>
        <div className="panel stat" style={{ minWidth: 0 }}>
          <span className="meta">{ui.statServices}</span>
          <strong>{formatNumber(lang, stack.services.length)}</strong>
        </div>
        <div className="panel stat" style={{ minWidth: 0 }}>
          <span className="meta">{ui.statPorts}</span>
          <strong>{formatNumber(lang, totalExposedPorts)}</strong>
        </div>
        <div className="panel stat" style={{ minWidth: 0 }}>
          <span className="meta">{ui.statEnvVars}</span>
          <strong>{formatNumber(lang, envVarMap.size)}</strong>
        </div>
        <div className="panel stat" style={{ minWidth: 0 }}>
          <span className="meta">{ui.statHealthPct}</span>
          <strong>
            {formatScoreFraction(lang, healthyCount, stack.services.length)}
          </strong>
        </div>
      </div>

      {/* Interactive SVG Topology Diagram */}
      <div className="panel stack" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.5rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.topologyHeading}</h2>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}
          >
            <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#15803d',
                  display: 'inline-block',
                }}
              />
              {ui.topologyLegendHealthy}
            </span>
            <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#b45309',
                  display: 'inline-block',
                }}
              />
              {ui.topologyLegendWarning}
            </span>
            <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#b91c1c',
                  display: 'inline-block',
                }}
              />
              {ui.topologyLegendError}
            </span>
            <span className="meta">{ui.topologyLegendDep}</span>
            {validation.cycles.length > 0 && (
              <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                {ui.topologyLegendCycle}
              </span>
            )}
          </div>
        </div>

        {topology.nodes.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.topologyEmpty}
          </p>
        ) : (
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <svg
              role="img"
              aria-label={ui.topologyAriaLabel}
              viewBox={`0 0 ${topology.width} ${topology.height}`}
              style={{
                width: '100%',
                minWidth: `${Math.min(topology.width, 520)}px`,
                height: 'auto',
                display: 'block',
                background: 'var(--bg, #f8fafc)',
                borderRadius: '8px',
                border: '1px solid var(--border, #cbd5e1)',
              }}
            >
              <defs>
                <marker
                  id="dcb-arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
                <marker
                  id="dcb-arrow-cycle"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#b91c1c" />
                </marker>
              </defs>

              {topology.edges.map((edge) => (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.isCycle ? '#b91c1c' : '#475569'}
                  strokeWidth={edge.isCycle ? 2.5 : 1.75}
                  strokeDasharray={
                    edge.isCycle
                      ? '6 4'
                      : edge.condition === 'service_healthy'
                        ? undefined
                        : '4 3'
                  }
                  markerEnd={
                    edge.isCycle
                      ? 'url(#dcb-arrow-cycle)'
                      : 'url(#dcb-arrow)'
                  }
                />
              ))}

              {topology.nodes.map((node) => {
                const isSelected = selectedService?.id === node.id;
                const strokeColor =
                  node.errorCount > 0
                    ? '#b91c1c'
                    : node.warningCount > 0
                      ? '#b45309'
                      : isSelected
                        ? '#0f172a'
                        : '#64748b';
                const statusColor =
                  node.errorCount > 0
                    ? '#b91c1c'
                    : node.warningCount > 0
                      ? '#b45309'
                      : node.hasHealthcheck
                        ? '#15803d'
                        : '#64748b';

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedServiceId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      width={node.width}
                      height={node.height}
                      rx="8"
                      fill="#ffffff"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <rect
                      width={node.width}
                      height="6"
                      rx="3"
                      fill={statusColor}
                    />
                    <text
                      x="12"
                      y="27"
                      fontSize="14"
                      fontWeight="700"
                      fill="#0f172a"
                      fontFamily="system-ui, sans-serif"
                    >
                      {truncateText(node.name, 17)}
                    </text>
                    {node.hasHealthcheck && (
                      <g transform={`translate(${node.width - 36}, 14)`}>
                        <rect
                          width="26"
                          height="16"
                          rx="4"
                          fill="#dcfce7"
                          stroke="#15803d"
                          strokeWidth="0.75"
                        />
                        <text
                          x="13"
                          y="11.5"
                          fontSize="9"
                          fontWeight="700"
                          textAnchor="middle"
                          fill="#166534"
                          fontFamily="system-ui, sans-serif"
                        >
                          {ui.badgeHealthy}
                        </text>
                      </g>
                    )}
                    <text
                      x="12"
                      y="44"
                      fontSize="11"
                      fill="#475569"
                      fontFamily="ui-monospace, monospace"
                    >
                      {truncateText(node.imageRef, 25)}
                    </text>
                    {node.ports.length > 0 && (
                      <text
                        x="12"
                        y="61"
                        fontSize="10.5"
                        fill="#0369a1"
                        fontFamily="ui-monospace, monospace"
                      >
                        {truncateText(node.ports.slice(0, 2).join(', '), 24)}
                      </text>
                    )}
                    <text
                      x="12"
                      y="79"
                      fontSize="10"
                      fill="#64748b"
                      fontFamily="ui-monospace, monospace"
                    >
                      {truncateText(
                        [
                          ...node.networks.slice(0, 2),
                          ...node.namedVolumes.slice(0, 1).map((v) => `vol:${v}`),
                        ].join(' · '),
                        28,
                      )}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {(topology.networks.length > 0 || topology.volumes.length > 0) && (
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '1rem', fontSize: '0.88rem' }}
          >
            {topology.networks.length > 0 && (
              <span className="meta">
                <strong>{ui.networksSummaryLabel}:</strong>{' '}
                <code dir="ltr">{topology.networks.join(', ')}</code>
              </span>
            )}
            {topology.volumes.length > 0 && (
              <span className="meta">
                <strong>{ui.volumesSummaryLabel}:</strong>{' '}
                <code dir="ltr">{topology.volumes.join(', ')}</code>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Service List + Editor */}
      <div className="split">
        {/* Left Column: Quick-Add & Services List */}
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{ui.quickAddHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {QUICK_ADD_TEMPLATES.map((tplId) => (
                <button
                  key={tplId}
                  type="button"
                  className="btn"
                  disabled={stack.services.length >= MAX_SERVICES}
                  onClick={() => addServiceFromTemplate(tplId)}
                >
                  <IconPlus size={15} aria-hidden />
                  {getTemplateLabel(tplId, ui)}
                </button>
              ))}
            </div>
            {stack.services.length >= MAX_SERVICES && (
              <p className="meta" role="alert" style={{ margin: 0 }}>
                {fillTemplate(ui.maxServicesReached, {
                  max: formatNumber(lang, MAX_SERVICES),
                })}
              </p>
            )}
          </div>

          <div className="panel stack" style={{ minWidth: 0 }}>
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h2 style={{ margin: 0 }}>{ui.servicesHeading}</h2>
              <span className="meta" dir="ltr">
                {fillTemplate(ui.serviceCountLabel, {
                  count: formatNumber(lang, stack.services.length),
                  max: formatNumber(lang, MAX_SERVICES),
                })}
              </span>
            </div>

            {stack.services.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noServicesMessage}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.5rem' }}>
                {stack.services.map((svc) => {
                  const active = selectedService?.id === svc.id;
                  const svcIssues = issueCountByService.get(svc.id) ?? 0;
                  return (
                    <div
                      key={svc.id}
                      className="panel stack"
                      style={{
                        gap: '0.4rem',
                        padding: '0.7rem',
                        borderColor: active
                          ? 'var(--ink, #0f172a)'
                          : undefined,
                        borderWidth: active ? '2px' : '1px',
                        minWidth: 0,
                      }}
                    >
                      <div
                        className="row"
                        style={{
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          className="plain"
                          onClick={() => setSelectedServiceId(svc.id)}
                          style={{
                            textAlign: 'start',
                            fontWeight: 700,
                            padding: 0,
                            minWidth: 0,
                            wordBreak: 'break-word',
                          }}
                        >
                          <span dir="ltr">
                            {svc.name || '—'}
                          </span>
                        </button>
                        <div className="row" style={{ gap: '0.35rem' }}>
                          {svc.ports.length > 0 && (
                            <span className="meta" dir="ltr">
                              {svc.ports.length} {ui.badgePorts}
                            </span>
                          )}
                          {svcIssues > 0 && (
                            <span
                              className="meta"
                              style={{
                                color: '#b45309',
                                fontWeight: 600,
                              }}
                            >
                              {formatNumber(lang, svcIssues)} {ui.badgeIssues}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className="meta"
                        dir="ltr"
                        style={{ wordBreak: 'break-all' }}
                      >
                        {svc.image}:{svc.tag || 'latest'}
                      </span>
                      <div
                        className="actions"
                        style={{ gap: '0.35rem', flexWrap: 'wrap' }}
                      >
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setSelectedServiceId(svc.id)}
                        >
                          <IconAdjustments size={15} aria-hidden />
                          {getTemplateLabel(svc.templateId, ui)}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={stack.services.length >= MAX_SERVICES}
                          onClick={() => handleDuplicateService(svc)}
                        >
                          {ui.duplicateService}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeService} ${svc.name}`}
                          onClick={() => handleRemoveService(svc.id)}
                        >
                          <IconTrash size={15} aria-hidden />
                          {ui.removeService}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Selected Service Full Editor */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0 }}>{ui.editorHeading}</h2>

          {!selectedService ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.selectServiceHint}
            </p>
          ) : (
            <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
              {/* Core Fields */}
              <div className="pair">
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-name">{ui.serviceNameLabel}</label>
                  <input
                    id="dcb-svc-name"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    value={selectedService.name}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-restart">
                    {ui.restartPolicyLabel}
                  </label>
                  <select
                    id="dcb-svc-restart"
                    value={selectedService.restart}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        restart: e.target.value as RestartPolicy,
                      }))
                    }
                  >
                    {RESTART_POLICIES.map((pol) => (
                      <option key={pol} value={pol}>
                        {getRestartLabel(pol, ui)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-image">{ui.imageLabel}</label>
                  <input
                    id="dcb-svc-image"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    value={selectedService.image}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        image: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-tag">{ui.tagLabel}</label>
                  <input
                    id="dcb-svc-tag"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    value={selectedService.tag}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        tag: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-cname">
                    {ui.containerNameLabel}
                  </label>
                  <input
                    id="dcb-svc-cname"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    placeholder={ui.containerNamePlaceholder}
                    value={selectedService.containerName}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        containerName: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                  <label htmlFor="dcb-svc-nets">{ui.networksLabel}</label>
                  <input
                    id="dcb-svc-nets"
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    placeholder={ui.networksPlaceholder}
                    value={selectedService.networks.join(', ')}
                    onChange={(e) =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        networks: parseCommaList(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                <label htmlFor="dcb-svc-cmd">{ui.commandLabel}</label>
                <input
                  id="dcb-svc-cmd"
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.commandPlaceholder}
                  value={selectedService.command}
                  onChange={(e) =>
                    updateService(selectedService.id, (s) => ({
                      ...s,
                      command: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Ports */}
              <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    alignItems: 'center',
                  }}
                >
                  <strong>{ui.portsHeading}</strong>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        ports: [
                          ...s.ports,
                          {
                            id: nextId('port'),
                            host: '8080',
                            container: '8080',
                            protocol: 'tcp',
                          },
                        ],
                      }))
                    }
                  >
                    <IconPlus size={15} aria-hidden />
                    {ui.addPort}
                  </button>
                </div>
                {selectedService.ports.map((port) => (
                  <div
                    key={port.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 88px) auto',
                      gap: '0.4rem',
                      alignItems: 'end',
                    }}
                  >
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.hostPortLabel}</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        value={port.host}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            ports: s.ports.map((p) =>
                              p.id === port.id
                                ? { ...p, host: e.target.value }
                                : p,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.containerPortLabel}</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        value={port.container}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            ports: s.ports.map((p) =>
                              p.id === port.id
                                ? { ...p, container: e.target.value }
                                : p,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.protocolLabel}</span>
                      <select
                        value={port.protocol}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            ports: s.ports.map((p) =>
                              p.id === port.id
                                ? {
                                    ...p,
                                    protocol: e.target.value as PortProtocol,
                                  }
                                : p,
                            ),
                          }))
                        }
                      >
                        <option value="tcp">tcp</option>
                        <option value="udp">udp</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeItem}
                      onClick={() =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          ports: s.ports.filter((p) => p.id !== port.id),
                        }))
                      }
                    >
                      <IconX size={15} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>

              {/* Volumes */}
              <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    alignItems: 'center',
                  }}
                >
                  <strong>{ui.volumesHeading}</strong>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        volumes: [
                          ...s.volumes,
                          {
                            id: nextId('vol'),
                            type: 'named',
                            source: `${s.name || 'app'}-data`,
                            target: '/data',
                            readOnly: false,
                          },
                        ],
                      }))
                    }
                  >
                    <IconPlus size={15} aria-hidden />
                    {ui.addVolume}
                  </button>
                </div>
                {selectedService.volumes.map((vol) => (
                  <div
                    key={vol.id}
                    className="panel stack"
                    style={{ gap: '0.4rem', padding: '0.6rem', minWidth: 0 }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'minmax(0, 100px) minmax(0, 1fr) minmax(0, 1fr) auto',
                        gap: '0.4rem',
                        alignItems: 'end',
                      }}
                    >
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">{ui.volumeTypeLabel}</span>
                        <select
                          value={vol.type}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              volumes: s.volumes.map((v) =>
                                v.id === vol.id
                                  ? { ...v, type: e.target.value as VolumeType }
                                  : v,
                              ),
                            }))
                          }
                        >
                          <option value="named">{ui.volumeTypeNamed}</option>
                          <option value="bind">{ui.volumeTypeBind}</option>
                        </select>
                      </label>
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">{ui.volumeSourceLabel}</span>
                        <input
                          type="text"
                          dir="ltr"
                          spellCheck={false}
                          value={vol.source}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              volumes: s.volumes.map((v) =>
                                v.id === vol.id
                                  ? { ...v, source: e.target.value }
                                  : v,
                              ),
                            }))
                          }
                        />
                      </label>
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">{ui.volumeTargetLabel}</span>
                        <input
                          type="text"
                          dir="ltr"
                          spellCheck={false}
                          value={vol.target}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              volumes: s.volumes.map((v) =>
                                v.id === vol.id
                                  ? { ...v, target: e.target.value }
                                  : v,
                              ),
                            }))
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.removeItem}
                        onClick={() =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            volumes: s.volumes.filter((v) => v.id !== vol.id),
                          }))
                        }
                      >
                        <IconX size={15} aria-hidden />
                      </button>
                    </div>
                    <label
                      className="row"
                      style={{
                        gap: '0.4rem',
                        alignItems: 'center',
                        fontSize: '0.88rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={vol.readOnly}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            volumes: s.volumes.map((v) =>
                              v.id === vol.id
                                ? { ...v, readOnly: e.target.checked }
                                : v,
                            ),
                          }))
                        }
                      />
                      {ui.readOnlyLabel}
                    </label>
                  </div>
                ))}
              </div>

              {/* Environment Variables */}
              <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    alignItems: 'center',
                  }}
                >
                  <strong>{ui.envHeading}</strong>
                  <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setStack((prev) => extractAllSecrets(prev))}
                    >
                      <IconLock size={15} aria-hidden />
                      {ui.extractAllSecrets}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          env: [
                            ...s.env,
                            {
                              id: nextId('env'),
                              key: '',
                              value: '',
                              extractToEnv: false,
                            },
                          ],
                        }))
                      }
                    >
                      <IconPlus size={15} aria-hidden />
                      {ui.addEnv}
                    </button>
                  </div>
                </div>
                {selectedService.env.map((item) => {
                  const mappedName = envVarMap.get(item.id);
                  return (
                    <div
                      key={item.id}
                      className="panel stack"
                      style={{ gap: '0.35rem', padding: '0.6rem', minWidth: 0 }}
                    >
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            'minmax(0, 1fr) minmax(0, 1.3fr) auto',
                          gap: '0.4rem',
                          alignItems: 'end',
                        }}
                      >
                        <label className="stack" style={{ gap: '0.2rem' }}>
                          <span className="meta">{ui.envKeyLabel}</span>
                          <input
                            type="text"
                            dir="ltr"
                            spellCheck={false}
                            value={item.key}
                            onChange={(e) =>
                              updateService(selectedService.id, (s) => ({
                                ...s,
                                env: s.env.map((ev) =>
                                  ev.id === item.id
                                    ? { ...ev, key: e.target.value }
                                    : ev,
                                ),
                              }))
                            }
                          />
                        </label>
                        <label className="stack" style={{ gap: '0.2rem' }}>
                          <span className="meta">{ui.envValueLabel}</span>
                          <input
                            type="text"
                            dir="ltr"
                            spellCheck={false}
                            value={item.value}
                            onChange={(e) =>
                              updateService(selectedService.id, (s) => ({
                                ...s,
                                env: s.env.map((ev) =>
                                  ev.id === item.id
                                    ? { ...ev, value: e.target.value }
                                    : ev,
                                ),
                              }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeItem}
                          onClick={() =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              env: s.env.filter((ev) => ev.id !== item.id),
                            }))
                          }
                        >
                          <IconX size={15} aria-hidden />
                        </button>
                      </div>
                      <div
                        className="row"
                        style={{
                          gap: '0.6rem',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <label
                          className="row"
                          style={{
                            gap: '0.35rem',
                            alignItems: 'center',
                            fontSize: '0.88rem',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={item.extractToEnv}
                            onChange={(e) =>
                              updateService(selectedService.id, (s) => ({
                                ...s,
                                env: s.env.map((ev) =>
                                  ev.id === item.id
                                    ? { ...ev, extractToEnv: e.target.checked }
                                    : ev,
                                ),
                              }))
                            }
                          />
                          {ui.extractToEnvLabel}
                        </label>
                        {mappedName && (
                          <span className="meta" dir="ltr">
                            {fillTemplate(ui.envExtractedBadge, {
                              name: `{${mappedName}}`,
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* depends_on */}
              <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    alignItems: 'center',
                  }}
                >
                  <strong>{ui.dependsHeading}</strong>
                  <button
                    type="button"
                    className="btn"
                    disabled={otherServices.length === 0}
                    onClick={() =>
                      updateService(selectedService.id, (s) => ({
                        ...s,
                        dependsOn: [
                          ...s.dependsOn,
                          {
                            id: nextId('dep'),
                            serviceId: otherServices[0].id,
                            condition: 'service_healthy',
                          },
                        ],
                      }))
                    }
                  >
                    <IconPlus size={15} aria-hidden />
                    {ui.addDepends}
                  </button>
                </div>
                {otherServices.length === 0 && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.noOtherServices}
                  </p>
                )}
                {selectedService.dependsOn.map((dep) => (
                  <div
                    key={dep.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.2fr) auto',
                      gap: '0.4rem',
                      alignItems: 'end',
                    }}
                  >
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.dependsTargetLabel}</span>
                      <select
                        value={dep.serviceId}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            dependsOn: s.dependsOn.map((d) =>
                              d.id === dep.id
                                ? { ...d, serviceId: e.target.value }
                                : d,
                            ),
                          }))
                        }
                      >
                        {otherServices.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.dependsConditionLabel}</span>
                      <select
                        value={dep.condition}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            dependsOn: s.dependsOn.map((d) =>
                              d.id === dep.id
                                ? {
                                    ...d,
                                    condition: e.target
                                      .value as DependsCondition,
                                  }
                                : d,
                            ),
                          }))
                        }
                      >
                        {DEPENDS_CONDITIONS.map((cond) => (
                          <option key={cond} value={cond}>
                            {getConditionLabel(cond, ui)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeItem}
                      onClick={() =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          dependsOn: s.dependsOn.filter((d) => d.id !== dep.id),
                        }))
                      }
                    >
                      <IconX size={15} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>

              {/* Healthcheck */}
              <div className="panel stack" style={{ gap: '0.5rem', minWidth: 0 }}>
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                  }}
                >
                  <strong>{ui.healthcheckHeading}</strong>
                  <label
                    className="row"
                    style={{ gap: '0.35rem', alignItems: 'center' }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedService.healthcheck.enabled}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          healthcheck: {
                            ...s.healthcheck,
                            enabled: e.target.checked,
                          },
                        }))
                      }
                    />
                    {ui.healthcheckEnabledLabel}
                  </label>
                </div>
                {selectedService.healthcheck.enabled && (
                  <>
                    <label className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta">{ui.healthcheckTestLabel}</span>
                      <input
                        type="text"
                        dir="ltr"
                        spellCheck={false}
                        value={selectedService.healthcheck.test}
                        onChange={(e) =>
                          updateService(selectedService.id, (s) => ({
                            ...s,
                            healthcheck: {
                              ...s.healthcheck,
                              test: e.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                    <div className="pair">
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">
                          {ui.healthcheckIntervalLabel}
                        </span>
                        <input
                          type="text"
                          dir="ltr"
                          value={selectedService.healthcheck.interval}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              healthcheck: {
                                ...s.healthcheck,
                                interval: e.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">
                          {ui.healthcheckTimeoutLabel}
                        </span>
                        <input
                          type="text"
                          dir="ltr"
                          value={selectedService.healthcheck.timeout}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              healthcheck: {
                                ...s.healthcheck,
                                timeout: e.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                    </div>
                    <div className="pair">
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">
                          {ui.healthcheckRetriesLabel}
                        </span>
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={20}
                          value={selectedService.healthcheck.retries}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              healthcheck: {
                                ...s.healthcheck,
                                retries: Math.max(
                                  1,
                                  Number(e.target.value) || 1,
                                ),
                              },
                            }))
                          }
                        />
                      </label>
                      <label className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta">
                          {ui.healthcheckStartPeriodLabel}
                        </span>
                        <input
                          type="text"
                          dir="ltr"
                          value={selectedService.healthcheck.startPeriod}
                          onChange={(e) =>
                            updateService(selectedService.id, (s) => ({
                              ...s,
                              healthcheck: {
                                ...s.healthcheck,
                                startPeriod: e.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>

              {/* Resource Limits & Hardening */}
              <div className="pair">
                <div className="panel stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                  <strong>{ui.resourcesHeading}</strong>
                  <label className="stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.cpusLabel}</span>
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={ui.cpusPlaceholder}
                      value={selectedService.resources.cpus}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          resources: { ...s.resources, cpus: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <label className="stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.memoryLabel}</span>
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={ui.memoryPlaceholder}
                      value={selectedService.resources.memory}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          resources: { ...s.resources, memory: e.target.value },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="panel stack" style={{ gap: '0.45rem', minWidth: 0 }}>
                  <strong>{ui.hardeningHeading}</strong>
                  <label
                    className="row"
                    style={{ gap: '0.4rem', alignItems: 'center' }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedService.hardening.readOnly}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          hardening: {
                            ...s.hardening,
                            readOnly: e.target.checked,
                          },
                        }))
                      }
                    />
                    {ui.readOnlyRootLabel}
                  </label>
                  <label
                    className="row"
                    style={{ gap: '0.4rem', alignItems: 'center' }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedService.hardening.noNewPrivileges}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          hardening: {
                            ...s.hardening,
                            noNewPrivileges: e.target.checked,
                          },
                        }))
                      }
                    />
                    {ui.noNewPrivilegesLabel}
                  </label>
                  <label
                    className="row"
                    style={{ gap: '0.4rem', alignItems: 'center' }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedService.hardening.privileged}
                      onChange={(e) =>
                        updateService(selectedService.id, (s) => ({
                          ...s,
                          hardening: {
                            ...s.hardening,
                            privileged: e.target.checked,
                          },
                        }))
                      }
                    />
                    {ui.privilegedLabel}
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Validator & Security Linter */}
      <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.6rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.validatorHeading}</h2>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <span style={{ color: '#b91c1c', fontWeight: 600 }}>
              {ui.errorsLabel}: {formatNumber(lang, validation.errorCount)}
            </span>
            <span style={{ color: '#b45309', fontWeight: 600 }}>
              {ui.warningsLabel}: {formatNumber(lang, validation.warningCount)}
            </span>
            <span style={{ color: '#0369a1', fontWeight: 600 }}>
              {ui.infosLabel}: {formatNumber(lang, validation.infoCount)}
            </span>
          </div>
        </div>

        {validation.issues.length === 0 ? (
          <div
            className="row"
            role="status"
            style={{
              gap: '0.5rem',
              alignItems: 'center',
              color: 'var(--green, #15803d)',
              fontWeight: 600,
            }}
          >
            <IconCheck size={18} aria-hidden />
            <span>{ui.allChecksPassed}</span>
          </div>
        ) : (
          <div className="stack" style={{ gap: '0.45rem' }}>
            {validation.issues.map((issue) => {
              const Icon =
                issue.severity === 'error'
                  ? IconAlertTriangle
                  : issue.severity === 'warning'
                    ? IconAlertTriangle
                    : IconInfoCircle;
              const color = getSeverityColor(issue.severity);
              return (
                <div
                  key={issue.id}
                  role={issue.severity === 'error' ? 'alert' : 'status'}
                  className="row"
                  style={{
                    gap: '0.55rem',
                    alignItems: 'flex-start',
                    padding: '0.55rem 0.7rem',
                    borderRadius: '6px',
                    borderInlineStart: `4px solid ${color}`,
                    background: 'var(--bg, #f8fafc)',
                  }}
                >
                  <Icon
                    size={17}
                    aria-hidden
                    style={{ color, flexShrink: 0, marginTop: '0.15rem' }}
                  />
                  <div className="stack" style={{ gap: '0.15rem', minWidth: 0 }}>
                    <div
                      className="row"
                      style={{ gap: '0.45rem', flexWrap: 'wrap' }}
                    >
                      <strong style={{ color }}>
                        {getSeverityLabel(issue.severity, ui)}
                      </strong>
                      {issue.serviceName && (
                        <button
                          type="button"
                          className="plain"
                          onClick={() => {
                            if (issue.serviceId) {
                              setSelectedServiceId(issue.serviceId);
                            }
                          }}
                          style={{ padding: 0, fontWeight: 600 }}
                        >
                          <span dir="ltr">{issue.serviceName}</span>
                        </button>
                      )}
                    </div>
                    <span style={{ wordBreak: 'break-word' }}>
                      {getLintMessage(issue.code, issue.detail, ui)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Export Tabs */}
      <div className="panel stack" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.5rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={activeExportText} common={common} />
            <Download
              common={common}
              text={activeExportText}
              name={activeExportFilename}
              type={exportTab === 'yaml' ? 'application/yaml' : 'text/plain'}
            />
          </div>
        </div>

        <div
          role="tablist"
          aria-label={ui.exportHeading}
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <button
            type="button"
            role="tab"
            id="dcb-tab-yaml"
            aria-selected={exportTab === 'yaml'}
            aria-controls="dcb-export-panel"
            className={exportTab === 'yaml' ? 'btn primary' : 'btn'}
            onClick={() => setExportTab('yaml')}
          >
            <IconFileCode size={16} aria-hidden />
            {ui.tabComposeYaml}
          </button>
          <button
            type="button"
            role="tab"
            id="dcb-tab-env"
            aria-selected={exportTab === 'env'}
            aria-controls="dcb-export-panel"
            className={exportTab === 'env' ? 'btn primary' : 'btn'}
            onClick={() => setExportTab('env')}
          >
            <IconCode size={16} aria-hidden />
            {ui.tabEnvExample}
          </button>
          <button
            type="button"
            role="tab"
            id="dcb-tab-cli"
            aria-selected={exportTab === 'cli'}
            aria-controls="dcb-export-panel"
            className={exportTab === 'cli' ? 'btn primary' : 'btn'}
            onClick={() => setExportTab('cli')}
          >
            <IconTerminal2 size={16} aria-hidden />
            {ui.tabCliCommands}
          </button>
        </div>

        <div
          id="dcb-export-panel"
          role="tabpanel"
          aria-labelledby={`dcb-tab-${exportTab}`}
          style={{ minWidth: 0 }}
        >
          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: '520px',
              overflow: 'auto',
              whiteSpace: 'pre',
              fontSize: '0.86rem',
            }}
          >
            {activeExportText}
          </pre>
        </div>
      </div>
    </div>
  );
}
