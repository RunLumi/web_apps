import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOUNDS,
  DEFAULT_EXCLUSIONS,
  DEFAULT_PARTICIPANTS,
  analyzeCycles,
  base64UrlToBytes,
  buildCsvExport,
  buildInviteMessage,
  buildJsonExport,
  buildRevealPayload,
  bytesToBase64Url,
  createMulberry32,
  csvCell,
  decryptRevealLink,
  encryptAssignments,
  encryptRevealPayload,
  extractCycleIndexChains,
  extractRevealHashFromUrl,
  normalizeSeed,
  parseParticipantLines,
  parseRevealFragment,
  solveSecretSanta,
  type Assignment,
  type EventDetails,
  type ExclusionRule,
  type Participant,
} from '../src/apps/secret-santa-pair-generator/secretSanta.ts';

function assertValidDerangement(
  participants: readonly Participant[],
  assignments: readonly Assignment[],
  exclusions: readonly ExclusionRule[],
  allowTwoCycles: boolean,
): void {
  assert.equal(assignments.length, participants.length);

  const givers = new Set(assignments.map((a) => a.giverId));
  const receivers = new Set(assignments.map((a) => a.receiverId));
  assert.equal(givers.size, participants.length, 'Every participant must give once');
  assert.equal(receivers.size, participants.length, 'Every participant must receive once');

  const pairMap = new Map<string, string>();
  for (const a of assignments) {
    assert.notEqual(a.giverId, a.receiverId, `${a.giverName} cannot draw themselves`);
    pairMap.set(a.giverId, a.receiverId);
  }

  for (const rule of exclusions) {
    assert.notEqual(
      pairMap.get(rule.fromId),
      rule.toId,
      `Exclusion violated: ${rule.fromId} -> ${rule.toId}`,
    );
    if (rule.bidirectional) {
      assert.notEqual(
        pairMap.get(rule.toId),
        rule.fromId,
        `Reverse exclusion violated: ${rule.toId} -> ${rule.fromId}`,
      );
    }
  }

  if (!allowTwoCycles) {
    for (const a of assignments) {
      assert.notEqual(
        pairMap.get(a.receiverId),
        a.giverId,
        `Forbidden 2-cycle found between ${a.giverName} and ${a.receiverName}`,
      );
    }
  }
}

const sampleEvent: EventDetails = {
  title: 'Winter Gift Exchange 2026',
  budget: '$25',
  date: 'Dec 20, 2026 · 6:00 PM',
  location: 'Living Room',
  notes: 'Bring a clue instead of a name tag!',
};

describe('Secret Santa solver & worked example', () => {
  it('matches exact documented worked example for seed 2026', () => {
    const res = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: '2026',
    });

    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.seedUsed, 2026);
    assert.equal(res.twoCycleCount, 0);
    assert.equal(res.isSingleCycle, true);
    assert.deepEqual(res.cycleLengths, [6]);

    const pairs = res.assignments.map((a) => `${a.giverName}->${a.receiverName}`);
    assert.deepEqual(pairs, [
      'Clara->Nora',
      'Lucas->Mateo',
      'Hannah->Lucas',
      'Mateo->Owen',
      'Nora->Hannah',
      'Owen->Clara',
    ]);
    assertValidDerangement(DEFAULT_PARTICIPANTS, res.assignments, DEFAULT_EXCLUSIONS, false);
  });

  it('produces identical deterministic outputs for equal seeds and passphrases', () => {
    assert.equal(normalizeSeed('2026'), 2026);
    assert.equal(normalizeSeed('winter-party'), normalizeSeed('winter-party'));
    assert.notEqual(normalizeSeed('winter-party'), normalizeSeed('summer-party'));

    const rng1 = createMulberry32(42);
    const rng2 = createMulberry32(42);
    assert.equal(rng1(), rng2());
    assert.equal(rng1(), rng2());

    const runA = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 'winter-party',
    });
    const runB = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 'winter-party',
    });
    assert.equal(runA.ok, true);
    assert.equal(runB.ok, true);
    if (!runA.ok || !runB.ok) return;
    assert.deepEqual(runA.assignments, runB.assignments);
  });

  it('solves valid pairings in CSPRNG mode', () => {
    const res = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'csprng',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.seedUsed, null);
    assertValidDerangement(DEFAULT_PARTICIPANTS, res.assignments, DEFAULT_EXCLUSIONS, false);
  });

  it('enforces directional (one-way) exclusions while permitting the reverse edge', () => {
    const people: Participant[] = [
      { id: 'a', name: 'Alice' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Carol' },
    ];
    // Forbid Alice -> Bob AND Alice -> Carol? No, keep Alice -> Carol only by forbidding Alice -> Bob and Carol -> Bob?
    // With 3 people and allowTwoCycles=true, forbid Alice -> Bob AND Carol -> Alice -> leaves unique solution:
    // Alice -> Carol, Carol -> Bob, Bob -> Alice (notice Bob -> Alice IS allowed even though Alice -> Bob is forbidden!)
    const exclusions: ExclusionRule[] = [
      { id: 'e1', fromId: 'a', toId: 'b', bidirectional: false },
      { id: 'e2', fromId: 'c', toId: 'a', bidirectional: false },
    ];
    const res = solveSecretSanta({
      participants: people,
      exclusions,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 99,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assertValidDerangement(people, res.assignments, exclusions, false);
    const byGiver = new Map(res.assignments.map((a) => [a.giverId, a.receiverId]));
    assert.equal(byGiver.get('a'), 'c');
    assert.equal(byGiver.get('c'), 'b');
    assert.equal(byGiver.get('b'), 'a');
  });

  it('allows 2-cycles when toggled on for 2 participants and rejects when toggled off', () => {
    const pair: Participant[] = [
      { id: '1', name: 'Ana' },
      { id: '2', name: 'Ben' },
    ];
    const blocked = solveSecretSanta({
      participants: pair,
      exclusions: [],
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.errorCode, 'errNoTwoCycleNeedsThree');

    const allowed = solveSecretSanta({
      participants: pair,
      exclusions: [],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(allowed.ok, true);
    if (!allowed.ok) return;
    assert.equal(allowed.twoCycleCount, 1);
    assert.deepEqual(allowed.cycleLengths, [2]);
    assertValidDerangement(pair, allowed.assignments, [], true);
  });

  it('handles maximum 60 participants with couple exclusions and no 2-cycles', () => {
    const group: Participant[] = Array.from({ length: BOUNDS.maxParticipants }, (_, i) => ({
      id: `u-${i}`,
      name: `Guest ${i + 1}`,
    }));
    const exclusions: ExclusionRule[] = Array.from({ length: 15 }, (_, i) => ({
      id: `pair-${i}`,
      fromId: `u-${i * 2}`,
      toId: `u-${i * 2 + 1}`,
      bidirectional: true,
    }));

    const res = solveSecretSanta({
      participants: group,
      exclusions,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 'office-holiday-60',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.twoCycleCount, 0);
    assertValidDerangement(group, res.assignments, exclusions, false);
  });

  it('detects validation errors and mathematically impossible constraints', () => {
    const onePerson = solveSecretSanta({
      participants: [{ id: '1', name: 'Solo' }],
      exclusions: [],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(onePerson.ok, false);
    if (!onePerson.ok) assert.equal(onePerson.errorCode, 'errTooFewParticipants');

    const tooMany = solveSecretSanta({
      participants: Array.from({ length: 61 }, (_, i) => ({ id: `${i}`, name: `P${i}` })),
      exclusions: [],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) assert.equal(tooMany.errorCode, 'errTooManyParticipants');

    const dup = solveSecretSanta({
      participants: [
        { id: '1', name: 'Alice' },
        { id: '2', name: 'alice' },
      ],
      exclusions: [],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.errorCode, 'errDuplicateParticipantName');

    // Participant with 0 eligible receivers
    const trio: Participant[] = [
      { id: 'a', name: 'Alice' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Carol' },
    ];
    const noReceiver = solveSecretSanta({
      participants: trio,
      exclusions: [
        { id: 'e1', fromId: 'a', toId: 'b', bidirectional: false },
        { id: 'e2', fromId: 'a', toId: 'c', bidirectional: false },
      ],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(noReceiver.ok, false);
    if (!noReceiver.ok) {
      assert.equal(noReceiver.errorCode, 'errParticipantNoValidReceiver');
      assert.equal(noReceiver.participantName, 'Alice');
    }

    // Participant with 0 eligible givers
    const noGiver = solveSecretSanta({
      participants: trio,
      exclusions: [
        { id: 'e1', fromId: 'b', toId: 'a', bidirectional: false },
        { id: 'e2', fromId: 'c', toId: 'a', bidirectional: false },
      ],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(noGiver.ok, false);
    if (!noGiver.ok) {
      assert.equal(noGiver.errorCode, 'errParticipantNoValidGiver');
      assert.equal(noGiver.participantName, 'Alice');
    }

    // Hall's theorem violation where every node still has degree >= 1:
    // 4 people: A, B can ONLY give to C? No: A -> {D}, B -> {D}, C -> {A,B,D}, D -> {A,B,C}
    const quad: Participant[] = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' },
      { id: 'd', name: 'D' },
    ];
    const hallsFail = solveSecretSanta({
      participants: quad,
      exclusions: [
        { id: 'e1', fromId: 'a', toId: 'b', bidirectional: false },
        { id: 'e2', fromId: 'a', toId: 'c', bidirectional: false },
        { id: 'e3', fromId: 'b', toId: 'a', bidirectional: false },
        { id: 'e4', fromId: 'b', toId: 'c', bidirectional: false },
      ],
      allowTwoCycles: true,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(hallsFail.ok, false);
    if (!hallsFail.ok) assert.equal(hallsFail.errorCode, 'errImpossibleConstraints');

    // No-2-cycles impossibility where bipartite matching exists:
    // 4 people split into two isolated pairs (A<->B) and (C<->D)
    const twoPairsOnly: ExclusionRule[] = [
      { id: 'e1', fromId: 'a', toId: 'c', bidirectional: true },
      { id: 'e2', fromId: 'a', toId: 'd', bidirectional: true },
      { id: 'e3', fromId: 'b', toId: 'c', bidirectional: true },
      { id: 'e4', fromId: 'b', toId: 'd', bidirectional: true },
    ];
    const failNoTwoCycle = solveSecretSanta({
      participants: quad,
      exclusions: twoPairsOnly,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: 1,
    });
    assert.equal(failNoTwoCycle.ok, false);
    if (!failNoTwoCycle.ok) assert.equal(failNoTwoCycle.errorCode, 'errImpossibleConstraints');
  });

  it('analyzes and extracts cycle chains accurately', () => {
    const info = analyzeCycles([1, 0, 3, 4, 2]);
    assert.deepEqual(info.cycleLengths, [3, 2]);
    assert.equal(info.twoCycleCount, 1);
    assert.equal(info.isSingleCycle, false);

    const assignments: Assignment[] = [
      { giverId: 'p1', giverName: 'A', receiverId: 'p2', receiverName: 'B' },
      { giverId: 'p2', giverName: 'B', receiverId: 'p1', receiverName: 'A' },
      { giverId: 'p3', giverName: 'C', receiverId: 'p4', receiverName: 'D' },
      { giverId: 'p4', giverName: 'D', receiverId: 'p5', receiverName: 'E' },
      { giverId: 'p5', giverName: 'E', receiverId: 'p3', receiverName: 'C' },
    ];
    const chains = extractCycleIndexChains(assignments);
    assert.deepEqual(chains, [
      [2, 3, 4],
      [0, 1],
    ]);
  });
});

describe('Participant bulk parsing', () => {
  it('splits delimiters, trims whitespace, deduplicates case-insensitively, and caps at 60', () => {
    const parsed = parseParticipantLines('  Alice , bob;\nALICE\nCarol\r\n  ');
    assert.deepEqual(parsed.names, ['Alice', 'bob', 'Carol']);
    assert.deepEqual(parsed.duplicates, ['ALICE']);
    assert.equal(parsed.truncatedCount, 0);

    const many = Array.from({ length: 65 }, (_, i) => `Person ${i + 1}`).join('\n');
    const capped = parseParticipantLines(many);
    assert.equal(capped.names.length, 60);
    assert.equal(capped.truncatedCount, 5);
  });
});

describe('Base64url & AES-256-GCM encrypted reveal links', () => {
  it('round-trips base64url bytes across edge lengths and rejects malformed strings', () => {
    for (const len of [0, 1, 2, 3, 4, 12, 32, 77]) {
      const sample = Uint8Array.from({ length: len }, (_, i) => (i * 37 + 13) & 0xff);
      const encoded = bytesToBase64Url(sample);
      assert.equal(encoded.includes('='), false);
      assert.equal(encoded.includes('+'), false);
      assert.equal(encoded.includes('/'), false);
      const decoded = base64UrlToBytes(encoded);
      assert.ok(decoded !== null);
      assert.deepEqual(decoded, sample);
    }

    assert.equal(base64UrlToBytes('a'), null);
    assert.equal(base64UrlToBytes('bad!char'), null);
  });

  it('encrypts and decrypts reveal payloads including Unicode Vietnamese names', async () => {
    const payload = buildRevealPayload(
      { giverId: 'p1', giverName: 'Minh Thư', receiverId: 'p2', receiverName: 'Đức Anh' },
      {
        title: 'Trao quà Giáng sinh 2026',
        budget: '500.000đ',
        date: '20/12/2026',
        location: 'Quán cà phê',
        notes: 'Nhớ gói kín nhé!',
      },
    );

    const enc = await encryptRevealPayload(payload);
    assert.match(enc.fragment, /^#reveal=[A-Za-z0-9\-_]+#[A-Za-z0-9\-_]+$/);

    const fullUrl = `https://runlumi.app/webapps/vi/secret-santa-pair-generator${enc.fragment}`;
    assert.equal(extractRevealHashFromUrl(fullUrl), enc.fragment);

    const decrypted = await decryptRevealLink(fullUrl);
    assert.equal(decrypted.ok, true);
    if (!decrypted.ok) return;
    assert.deepEqual(decrypted.payload, payload);
  });

  it('encrypts full assignments independently and prevents cross-key decryption', async () => {
    const solved = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: '2026',
    });
    assert.equal(solved.ok, true);
    if (!solved.ok) return;

    const links = await encryptAssignments(solved.assignments, sampleEvent);
    assert.equal(links.length, 6);

    // Each link decrypts to its own match
    for (const rec of links) {
      const dec = await decryptRevealLink(rec.fragment);
      assert.equal(dec.ok, true);
      if (!dec.ok) return;
      assert.equal(dec.payload.g, rec.giverName);
      assert.equal(dec.payload.r, rec.receiverName);
      assert.equal(dec.payload.t, sampleEvent.title);
    }

    // Swapping token from link 0 with key from link 1 MUST fail GCM authentication
    const p0 = parseRevealFragment(links[0].fragment);
    const p1 = parseRevealFragment(links[1].fragment);
    assert.ok(p0 && p1);
    const swapped = await decryptRevealLink(`#reveal=${p0.token}#${p1.key}`);
    assert.equal(swapped.ok, false);
    if (!swapped.ok) assert.equal(swapped.errorCode, 'errDecryptFailed');

    // Flipping a byte inside the ciphertext MUST fail GCM authentication
    const bytes = base64UrlToBytes(p0.token);
    assert.ok(bytes && bytes.length > 15);
    bytes[bytes.length - 1] ^= 0xff;
    const tampered = await decryptRevealLink(`#reveal=${bytesToBase64Url(bytes)}#${p0.key}`);
    assert.equal(tampered.ok, false);
    if (!tampered.ok) assert.equal(tampered.errorCode, 'errDecryptFailed');

    // Invalid format / key length / short token errors
    const badFmt = await decryptRevealLink('not-a-link');
    assert.equal(badFmt.ok, false);
    if (!badFmt.ok) assert.equal(badFmt.errorCode, 'errInvalidRevealFormat');

    const badKey = await decryptRevealLink(`#reveal=${p0.token}#AAAA`);
    assert.equal(badKey.ok, false);
    if (!badKey.ok) assert.equal(badKey.errorCode, 'errInvalidRevealKey');

    const shortTok = await decryptRevealLink(`#reveal=AAAA#${p0.key}`);
    assert.equal(shortTok.ok, false);
    if (!shortTok.ok) assert.equal(shortTok.errorCode, 'errInvalidRevealToken');
  });
});

describe('Exports & invite messages', () => {
  it('neutralizes CSV formula injection and formats CSV/JSON backups cleanly', () => {
    assert.equal(csvCell('=SUM(A1)'), `"'=SUM(A1)"`);
    assert.equal(csvCell('He said "hi"'), `"He said ""hi"""`);

    const solved = solveSecretSanta({
      participants: DEFAULT_PARTICIPANTS,
      exclusions: DEFAULT_EXCLUSIONS,
      allowTwoCycles: false,
      mode: 'seeded',
      seed: '2026',
    });
    assert.equal(solved.ok, true);
    if (!solved.ok) return;

    const linkMap = new Map<string, string>([['p-1', 'https://runlumi.app/x#reveal=a#b']]);
    const csv = buildCsvExport(
      solved.assignments,
      sampleEvent,
      {
        giver: 'Giver',
        receiver: 'Receiver',
        event: 'Event',
        budget: 'Budget',
        date: 'Date',
        location: 'Location',
        link: 'Link',
      },
      linkMap,
      true,
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 7);
    assert.ok(lines[1].includes('"Clara"'));
    assert.ok(lines[1].includes('"Nora"'));
    assert.ok(lines[1].includes('#reveal=a#b'));

    const jsonText = buildJsonExport({
      event: sampleEvent,
      mode: 'seeded',
      seedUsed: 2026,
      allowTwoCycles: false,
      cycleLengths: solved.cycleLengths,
      assignments: solved.assignments,
      exclusions: DEFAULT_EXCLUSIONS,
      linksByGiverId: linkMap,
    });
    const parsed = JSON.parse(jsonText);
    assert.equal(parsed.algorithm, 'AES-256-GCM');
    assert.equal(parsed.seedUsed, 2026);
    assert.equal(parsed.assignments.length, 6);
    assert.equal(parsed.assignments[0].giver, 'Clara');
    assert.equal(parsed.assignments[0].receiver, 'Nora');

    const msg = buildInviteMessage('Hi {giver} for {event} ({budget}): {link}', {
      giver: 'Clara',
      event: 'Winter Gift Exchange 2026',
      budget: '$25',
      date: 'Dec 20',
      location: 'Home',
      link: 'https://runlumi.app/x#reveal=a#b',
    });
    assert.equal(
      msg,
      'Hi Clara for Winter Gift Exchange 2026 ($25): https://runlumi.app/x#reveal=a#b',
    );
  });
});
