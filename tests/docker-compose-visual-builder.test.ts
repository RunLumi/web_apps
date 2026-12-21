import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRESET_IDS,
  buildCliCommands,
  buildEnvExample,
  buildEnvVarMap,
  computeTopology,
  createPreset,
  createServiceFromTemplate,
  detectCycles,
  duplicateService,
  extractAllSecrets,
  serializeComposeYaml,
  validateStack,
  type ComposeStack,
} from '../src/apps/docker-compose-visual-builder/compose.ts';

describe('docker-compose-visual-builder', () => {
  it('all 4 presets validate cleanly at 100/100 and omit legacy version field', () => {
    for (const presetId of PRESET_IDS) {
      const stack = createPreset(presetId);
      const result = validateStack(stack);
      assert.equal(
        result.score,
        100,
        `Preset ${presetId} expected score 100, got ${result.score}: ${JSON.stringify(result.issues)}`,
      );
      assert.equal(result.errorCount, 0);
      assert.equal(result.warningCount, 0);
      assert.equal(result.infoCount, 0);

      const yaml = serializeComposeYaml(stack);
      assert.match(yaml, /^name: /);
      assert.doesNotMatch(yaml, /^version:/m);
      assert.match(yaml, /^services:/m);
    }
  });

  it('matches the worked example score degradation (100 -> 64)', () => {
    const stack = createPreset('fullstack-web');
    assert.equal(validateStack(stack).score, 100);

    const api = stack.services.find((s) => s.name === 'api')!;
    const db = stack.services.find((s) => s.name === 'db')!;

    // 1. Host port collision with proxy on 80/tcp (-20)
    api.ports[0].host = '80';
    // 2. Unpinned :latest tag on db (-8)
    db.tag = 'latest';
    // 3. Hardcoded POSTGRES_PASSWORD inline (-8)
    const pgPass = db.env.find((e) => e.key === 'POSTGRES_PASSWORD')!;
    pgPass.extractToEnv = false;

    const result = validateStack(stack);
    assert.equal(result.errorCount, 1);
    assert.equal(result.warningCount, 2);
    assert.equal(result.infoCount, 0);
    assert.equal(result.score, 64);

    assert.ok(result.issues.some((i) => i.code === 'port-collision'));
    assert.ok(result.issues.some((i) => i.code === 'latest-tag'));
    assert.ok(result.issues.some((i) => i.code === 'hardcoded-secret'));
  });

  it('detects host port collisions only when protocol matches', () => {
    const stack = createPreset('fullstack-web');
    const api = stack.services.find((s) => s.name === 'api')!;
    // Same port 80 but UDP should NOT collide with proxy's 80/tcp
    api.ports[0] = { id: 'p-udp', host: '80', container: '80', protocol: 'udp' };
    assert.equal(
      validateStack(stack).issues.filter((i) => i.code === 'port-collision')
        .length,
      0,
    );

    // Switching back to TCP causes collision
    api.ports[0].protocol = 'tcp';
    const collisions = validateStack(stack).issues.filter(
      (i) => i.code === 'port-collision',
    );
    assert.equal(collisions.length, 1);
    assert.equal(collisions[0].severity, 'error');
    assert.match(collisions[0].detail, /80\/tcp/);
  });

  it('detects 2-node and 3-node circular depends_on cycles and marks topology edges', () => {
    const stack = createPreset('fullstack-web');
    const [proxy, api, db] = stack.services;

    // 3-node cycle: proxy -> api -> db -> proxy
    db.dependsOn.push({
      id: 'dep-cycle',
      serviceId: proxy.id,
      condition: 'service_started',
    });

    const cycles = detectCycles(stack.services);
    assert.equal(cycles.length, 1);
    assert.equal(cycles[0][0], cycles[0][cycles[0].length - 1]);
    assert.equal(cycles[0].length, 4);

    const validation = validateStack(stack);
    assert.ok(validation.issues.some((i) => i.code === 'circular-dependency'));

    const graph = computeTopology(stack, validation);
    assert.ok(graph.edges.some((e) => e.isCycle));

    // Also verify 2-node cycle
    const s1 = createServiceFromTemplate('web-api', [], 'svc-a');
    const s2 = createServiceFromTemplate('worker', [s1], 'svc-b');
    s1.dependsOn = [
      { id: 'd1', serviceId: s2.id, condition: 'service_started' },
    ];
    s2.dependsOn = [
      { id: 'd2', serviceId: s1.id, condition: 'service_started' },
    ];
    assert.equal(detectCycles([s1, s2]).length, 1);
    assert.equal(api.id.length > 0, true);
  });

  it('handles .env extraction with collision-free variable prefixing', () => {
    const stack = createPreset('node-mongo-worker');
    const varMap = buildEnvVarMap(stack);
    const values = Array.from(varMap.values());

    // Both api and worker extract QUEUE_URL -> prefixed automatically
    assert.ok(values.includes('API_QUEUE_URL'));
    assert.ok(values.includes('WORKER_QUEUE_URL'));
    // Unique keys stay unprefixed
    assert.ok(values.includes('MONGO_URI'));
    assert.ok(values.includes('MONGO_INITDB_ROOT_PASSWORD'));

    const yaml = serializeComposeYaml(stack);
    assert.match(yaml, /QUEUE_URL: "\$\{API_QUEUE_URL\}"/);
    assert.match(yaml, /QUEUE_URL: "\$\{WORKER_QUEUE_URL\}"/);
    assert.doesNotMatch(yaml, /change_me_mongo_password/);

    const envText = buildEnvExample(stack);
    assert.match(envText, /^API_QUEUE_URL=/m);
    assert.match(envText, /^WORKER_QUEUE_URL=/m);
    assert.match(envText, /^MONGO_INITDB_ROOT_PASSWORD=/m);
  });

  it('accepts inline ${VAR} interpolation and supports extractAllSecrets', () => {
    const stack = createPreset('fullstack-web');
    const db = stack.services.find((s) => s.name === 'db')!;
    const pgPass = db.env.find((e) => e.key === 'POSTGRES_PASSWORD')!;

    // Inline interpolation should NOT trigger hardcoded-secret
    pgPass.extractToEnv = false;
    pgPass.value = '${CUSTOM_PG_SECRET}';
    assert.equal(
      validateStack(stack).issues.some((i) => i.code === 'hardcoded-secret'),
      false,
    );

    // Literal inline secret DOES trigger hardcoded-secret
    pgPass.value = 'super_secret_plain_text';
    assert.equal(
      validateStack(stack).issues.some((i) => i.code === 'hardcoded-secret'),
      true,
    );

    // extractAllSecrets fixes it cleanly
    const fixed = extractAllSecrets(stack);
    assert.equal(
      validateStack(fixed).issues.some((i) => i.code === 'hardcoded-secret'),
      false,
    );
  });

  it('flags hardening, database volume, healthcheck, and orphan issues accurately', () => {
    const stack = createPreset('fullstack-web');
    const db = stack.services.find((s) => s.name === 'db')!;
    const api = stack.services.find((s) => s.name === 'api')!;

    db.volumes = [];
    db.healthcheck.enabled = false;
    db.hardening.privileged = true;
    db.hardening.noNewPrivileges = false;
    api.volumes.push({
      id: 'sock',
      type: 'bind',
      source: '/var/run/docker.sock',
      target: '/var/run/docker.sock',
      readOnly: true,
    });
    api.resources = { cpus: '', memory: '' };
    stack.declaredVolumes.push('unused_vol');
    stack.declaredNetworks.push('unused_net');

    const codes = new Set(validateStack(stack).issues.map((i) => i.code));
    assert.ok(codes.has('db-missing-volume'));
    assert.ok(codes.has('missing-healthcheck-for-dep'));
    assert.ok(codes.has('privileged-mode'));
    assert.ok(codes.has('docker-socket-mount'));
    assert.ok(codes.has('missing-resource-limits'));
    assert.ok(codes.has('missing-no-new-privileges'));
    assert.ok(codes.has('orphan-volume'));
    assert.ok(codes.has('orphan-network'));
  });

  it('handles empty stacks and invalid field errors', () => {
    const empty: ComposeStack = {
      stackName: 'empty',
      services: [],
      declaredNetworks: [],
      declaredVolumes: [],
    };
    const emptyRes = validateStack(empty);
    assert.equal(emptyRes.score, 0);
    assert.equal(emptyRes.issues[0].code, 'empty-stack');
    assert.match(serializeComposeYaml(empty), /services: \{\}/);

    const bad = createServiceFromTemplate('custom', [], 'bad name!');
    bad.image = '';
    bad.ports = [
      { id: 'bp', host: '70000', container: '80', protocol: 'tcp' },
    ];
    bad.dependsOn = [
      { id: 'bd', serviceId: 'nonexistent', condition: 'service_started' },
    ];
    const dup = duplicateService(bad, [bad]);
    dup.name = 'valid-dup';
    bad.containerName = 'same-name';
    dup.containerName = 'same-name';
    dup.name = 'bad name!';

    const badStack: ComposeStack = {
      stackName: 'bad',
      services: [bad, dup],
      declaredNetworks: [],
      declaredVolumes: [],
    };
    const codes = new Set(validateStack(badStack).issues.map((i) => i.code));
    assert.ok(codes.has('invalid-service-name'));
    assert.ok(codes.has('missing-image'));
    assert.ok(codes.has('invalid-port'));
    assert.ok(codes.has('missing-dependency-target'));
    assert.ok(codes.has('duplicate-container-name'));
  });

  it('serializes :ro volumes, /udp ports, hardening, and depends_on syntax properly', () => {
    const stack = createPreset('fullstack-web');
    const proxy = stack.services.find((s) => s.name === 'proxy')!;
    proxy.hardening.readOnly = true;
    proxy.ports.push({
      id: 'dns-udp',
      host: '5353',
      container: '53',
      protocol: 'udp',
    });

    const yaml = serializeComposeYaml(stack);
    assert.match(yaml, /read_only: true/);
    assert.match(yaml, /no-new-privileges:true/);
    assert.match(yaml, /"5353:53\/udp"/);
    assert.match(yaml, /\.\/nginx\/default\.conf:\/etc\/nginx\/conf\.d\/default\.conf:ro/);
    assert.match(yaml, /condition: service_healthy/);
    assert.match(yaml, /cpus: "0\.50"/);
    assert.match(yaml, /memory: 256M/);

    // Switch all depends_on on proxy to service_started -> short list form
    proxy.dependsOn[0].condition = 'service_started';
    const shortYaml = serializeComposeYaml(stack);
    assert.match(shortYaml, /depends_on:\n {6}- api/);
  });

  it('computes left-to-right topology layers (proxy < api < db/cache)', () => {
    const stack = createPreset('fullstack-web');
    const validation = validateStack(stack);
    const graph = computeTopology(stack, validation);

    const byName = new Map(graph.nodes.map((n) => [n.name, n]));
    const proxy = byName.get('proxy')!;
    const api = byName.get('api')!;
    const db = byName.get('db')!;
    const cache = byName.get('cache')!;

    assert.equal(proxy.layer, 0);
    assert.equal(api.layer, 1);
    assert.equal(db.layer, 2);
    assert.equal(cache.layer, 2);
    assert.ok(proxy.x < api.x);
    assert.ok(api.x < db.x);
    assert.equal(db.x, cache.x);
    assert.equal(graph.edges.length, 3);
  });

  it('generates CLI commands with or without --env-file', () => {
    const withEnv = createPreset('fullstack-web');
    const cliWith = buildCliCommands(withEnv);
    assert.match(cliWith, /cp \.env\.example \.env/);
    assert.match(cliWith, /--env-file \.env/);
    assert.match(cliWith, /exec api sh/);

    const withoutEnv: ComposeStack = {
      stackName: 'plain',
      services: [createServiceFromTemplate('custom', [], 'worker-box')],
      declaredNetworks: [],
      declaredVolumes: [],
    };
    const cliWithout = buildCliCommands(withoutEnv);
    assert.doesNotMatch(cliWithout, /--env-file/);
    assert.match(cliWithout, /exec worker-box sh/);
  });
});
