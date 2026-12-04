// Wrapped layer proofs: the sealed counter ticks exactly once per
// sealed game, the count-up lands on the real count (never an
// approximation), praise honors the player's trust play, and
// timestamp memories render from moments that actually landed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  createPlayer, createDuel, createSealedLedger, counterLine,
  formatMoment, countUpValue, praiseForProgress, praiseForTrust, praiseForSealed,
} from '../src/handshake.js';

const CLEAN = { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' };

// --- SealedLedger: exactly-once, honest zero -------------------------------

test('sealed ledger: empty reads 0 and says so; no fake base', () => {
  const l = createSealedLedger();
  assert.equal(l.count(), 0);
  assert.equal(counterLine(l.count()), '0 handshakes sealed. Be the first.');
  assert.deepEqual(l.statsFor('JJ'), { sealedCount: 0, yourSealedCount: 0, yourFirstHandshakeAt: null });
});

test('sealed ledger: sealing the same game twice ticks once; distinct games tick each', () => {
  const l = createSealedLedger();
  assert.deepEqual(l.seal('room-1', { at: '2026-12-02T14:52:00.000Z', players: ['JJ'] }), { counted: true, count: 1 });
  assert.deepEqual(l.seal('room-1', { at: '2026-12-02T14:53:00.000Z', players: ['JJ'] }), { counted: false, count: 1 });
  assert.deepEqual(l.seal('room-2', { at: '2026-12-02T15:00:00.000Z', players: ['JJ', 'Guest'] }), { counted: true, count: 2 });
  assert.equal(l.count(), 2);
  assert.equal(l.sealedBy('JJ'), 2);
  assert.equal(l.sealedBy('Guest'), 1);
  assert.equal(l.firstSealFor('JJ'), '2026-12-02T14:52:00.000Z', 'first seal is the earliest, kept through retries');
  assert.equal(counterLine(1), "1 handshake sealed. You're next.");
  assert.equal(counterLine(48654483), "48,654,483 handshakes sealed. You're next.");
});

// --- Count-up: target is the real count ------------------------------------

test('count-up: lands exactly on the real sealed count, monotonic, fast start', () => {
  const l = createSealedLedger();
  for (let i = 1; i <= 7; i++) l.seal(`room-${i}`, { players: ['JJ'] });
  const target = l.count();
  assert.equal(countUpValue(0, target, 1), target, 'final frame IS the sealed count');
  assert.equal(countUpValue(0, target, 0), 0);
  let prev = -1;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const v = countUpValue(0, target, p);
    assert.ok(v >= prev && v <= target, `monotonic and bounded at p=${p.toFixed(2)}`);
    prev = v;
  }
  // Fast start: by quarter progress, more than half the distance is covered.
  assert.ok(countUpValue(0, 1000, 0.25) > 500, 'easeOut: fast start, gentle landing');
  // Reduced motion path = progress 1 immediately = exact target.
  assert.equal(countUpValue(3, target, 1), target);
});

test('praise: escalates with progress and rests on the player\'s earned trust', () => {
  assert.equal(praiseForProgress(0), 'Warm');
  assert.equal(praiseForProgress(0.3), 'Steady');
  assert.equal(praiseForProgress(0.6), 'Brave');
  assert.equal(praiseForProgress(1), 'Sovereign');
  assert.equal(praiseForTrust(0), 'Warm');
  assert.equal(praiseForTrust(3), 'Steady');
  assert.equal(praiseForTrust(6), 'Brave');
  assert.equal(praiseForTrust(12), 'Sovereign');
  assert.equal(praiseForSealed(1), 'Warm');
  assert.equal(praiseForSealed(5), 'Brave');
  assert.equal(praiseForSealed(10), 'Sovereign');
});

// --- Timestamp memories from real event times -------------------------------

test('formatMoment: Wrapped-style stamp from a real time', () => {
  assert.equal(formatMoment('2026-12-02T07:52:00.000Z', { timeZone: 'UTC' }), 'On December 2 at 7:52 AM');
  assert.equal(formatMoment('2026-01-02T18:54:00.000Z', { timeZone: 'UTC' }), 'On January 2 at 6:54 PM');
});

test('duel moments: sealed, heart, verdict, finished stamp in landing order; finish is exactly-once', () => {
  let t = Date.parse('2026-12-02T14:52:00.000Z');
  const now = () => new Date(t);
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Guest' });
  const d = createDuel(a, b, { now });
  d.declare(a.id, CLEAN);
  d.declare(b.id, { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' });
  d.approve(a.id, { by: 'Judge seat', kind: 'human' });
  t += 60_000;
  const act = d.act(a.id, {});
  assert.equal(act.ok, true);
  // Retry replays the seal; no second moment lands.
  const retry = d.act(a.id, {});
  assert.equal(retry.alreadyExecuted, true);
  assert.equal(d.moments.filter((m) => m.kind === 'sealed').length, 1, 'one seal, one moment');
  assert.equal(d.firstSealedAt.get(a.id), '2026-12-02T14:53:00.000Z');
  t += 60_000;
  d.react(b.id, a.id, 'lands');
  t += 60_000;
  const v = d.judgeRound();
  assert.equal(v.at, '2026-12-02T14:55:00.000Z');
  t += 60_000;
  const f1 = d.finish();
  const f2 = d.finish();
  assert.equal(f1, f2, 'finish replays the original result');
  assert.equal(d.moments.filter((m) => m.kind === 'finished').length, 1);
  assert.equal(d.finishedAt, '2026-12-02T14:56:00.000Z');
  const kinds = d.moments.map((m) => m.kind);
  assert.deepEqual(kinds, ['opened', 'sealed', 'heart', 'verdict', 'finished']);
  const stamps = d.moments.map((m) => m.at);
  assert.deepEqual(stamps, [...stamps].sort(), 'moments land in time order');
});

test('memories: cards render from landed moments only, with heart results; elo never leaks', () => {
  let t = Date.parse('2026-12-02T14:52:00.000Z');
  const now = () => new Date(t);
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Guest' });
  const d = createDuel(a, b, { now });
  // No moments landed yet beyond opening: no cards.
  assert.deepEqual(d.memories(a.id), []);
  d.declare(a.id, CLEAN);
  d.declare(b.id, { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' });
  d.approve(a.id, { by: 'Judge seat', kind: 'human' });
  t += 120_000;
  d.act(a.id, {});
  d.react(b.id, a.id, 'lands');
  d.react(b.id, a.id, 'hold');
  t += 60_000;
  d.judgeRound();
  t += 60_000;
  d.finish();
  const cards = d.memories(a.id);
  assert.equal(cards.length, 3);
  assert.equal(cards[0].title, 'Your first handshake sealed');
  assert.equal(cards[0].stamp, formatMoment('2026-12-02T14:54:00.000Z'));
  assert.equal(cards[1].title, 'Round 1 outcome landed');
  assert.match(cards[1].detail, /💚 💙/, 'heart results ride the round stamp');
  assert.equal(cards[1].hearts.length, 2);
  assert.equal(cards[2].title, 'Match sealed');
  // Public state carries moments and memories inputs, never elo.
  const pub = d.publicState(a.id);
  assert.equal(pub.finishedAt, d.finishedAt);
  assert.ok(pub.moments.length >= 5);
  assert.ok(pub.players.every((p) => p.elo === undefined), 'secret elo stays secret');
  assert.ok(!JSON.stringify(cards).includes('elo'), 'memory cards carry no elo');
});

// --- Server: the counter ticks once per sealed game -------------------------

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..', '..');
const PORT = 4198;
const BASE = `http://localhost:${PORT}`;
let server;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/`); if (r.ok) return; } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 100));
  }
  throw new Error('arena server did not start');
}
async function api(path, body) {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function stats(name) {
  const r = await fetch(`${BASE}/api/stats?name=${encodeURIComponent(name)}`);
  return r.json();
}

before(async () => {
  server = spawn('node', ['apps/handshake-arena/server.mjs', String(PORT)], { cwd: repoRoot, stdio: 'ignore' });
  await waitForServer();
});
after(() => { server?.kill(); });

test('server counter: starts honest at 0, ticks once per sealed game, count-up target equals it', async () => {
  const s0 = await stats('JJ');
  assert.equal(s0.sealedCount, 0, 'fresh arena: zero, honestly');
  assert.equal(s0.yourFirstHandshakeAt, null);

  const room = await api('/api/room', { name: 'JJ', mode: 'duo' });
  const joined = await api('/api/join', { roomId: room.roomId, name: 'Guest' });
  const me = room.playerId;
  const guest = joined.playerId;
  for (let round = 1; round <= 3; round++) {
    await api('/api/declare', { roomId: room.roomId, playerId: me, intent: CLEAN });
    await api('/api/declare', { roomId: room.roomId, playerId: guest, intent: { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' } });
    await api('/api/approve', { roomId: room.roomId, playerId: me, by: 'Judge seat (Sovereign Show)' });
    const st = await (await fetch(`${BASE}/api/state?room=${room.roomId}&player=${me}`)).json();
    const act = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: st.gateVersion });
    assert.equal(act.ok, true, `round ${round} act seals`);
    await api('/api/react', { roomId: room.roomId, from: guest, to: me, kind: 'lands' });
    await api('/api/judge', { roomId: room.roomId, as: me });
    await api('/api/next', { roomId: room.roomId, as: me });
  }
  const fin = await (await fetch(`${BASE}/api/state?room=${room.roomId}&player=${me}`)).json();
  assert.equal(fin.finished, true);
  assert.equal(fin.sealedCount, 1, 'one sealed game ticks the arena counter once');

  const s1 = await stats('JJ');
  assert.equal(s1.sealedCount, 1);
  assert.equal(s1.yourSealedCount, 1);
  assert.ok(s1.yourFirstHandshakeAt, 'welcome-back stamp recorded');
  assert.equal(countUpValue(0, s1.sealedCount, 1), s1.sealedCount, 'count-up lands on the real sealed count');

  // End-screen memories ride the state: real stamps, heart results.
  assert.ok(fin.memories.length >= 3, 'first seal + round stamps + match seal');
  assert.equal(fin.memories[0].title, 'Your first handshake sealed');
  assert.equal(fin.memories[0].stamp, formatMoment(fin.memories[0].at));
  assert.ok(fin.memories.some((m) => /💚/.test(m.detail)), 'heart result on a round stamp');
  assert.equal(fin.memories.at(-1).title, 'Match sealed');
  assert.equal(fin.yourFirstHandshakeAt, s1.yourFirstHandshakeAt);

  // Finishing again (sovereign stop after finish) must not re-tick.
  await api('/api/sovereign', { roomId: room.roomId, action: 'stop' });
  await api('/api/sovereign', { roomId: room.roomId, action: 'finish' });
  const s2 = await stats('JJ');
  assert.equal(s2.sealedCount, 1, 'repeat finishes replay; the counter holds at one');
});
