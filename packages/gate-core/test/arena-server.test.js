// Server-level proof for Esther's uncuttable tests: the stale-tab
// rejection happens on the authoritative server Gate, and a state
// reload (/api/state) shows exactly one committed change vs zero.
// Spawns the real arena server on a scratch port; no mocks.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..', '..');
const PORT = 4197;
const BASE = `http://localhost:${PORT}`;

let server;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${BASE}/`);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 100));
  }
  throw new Error('arena server did not start');
}

async function api(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json();
}

async function reloadState(roomId, playerId) {
  const r = await fetch(`${BASE}/api/state?room=${roomId}&player=${playerId}`);
  return r.json();
}

const CLEAN = { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' };
const CLEAN2 = { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' };

before(async () => {
  server = spawn('node', ['apps/handshake-arena/server.mjs', String(PORT)], { cwd: repoRoot, stdio: 'ignore' });
  await waitForServer();
});

after(() => { server?.kill(); });

test('UNCUTTABLE 1a (server): standing yes commits once; act retry replays; reload shows one committed change', async () => {
  const room = await api('/api/room', { name: 'JJ', mode: 'duo' });
  const joined = await api('/api/join', { roomId: room.roomId, name: 'Guest' });
  const me = room.playerId;
  await api('/api/declare', { roomId: room.roomId, playerId: me, intent: CLEAN });
  await api('/api/declare', { roomId: room.roomId, playerId: joined.playerId, intent: CLEAN2 });
  await api('/api/approve', { roomId: room.roomId, playerId: me, by: 'Judge seat (Sovereign Show)' });
  const state = await reloadState(room.roomId, me);
  const act = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: state.gateVersion });
  assert.equal(act.ok, true);
  const retry = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: state.gateVersion });
  assert.equal(retry.ok, true);
  assert.equal(retry.alreadyExecuted, true);
  const reloaded = await reloadState(room.roomId, me);
  assert.equal(reloaded.committedCount, 1);
  assert.equal(reloaded.committedChanges.length, 1);
});

// HUMAN-GATE at server level (Judge Grok's overlook): the arena's
// consequential step is /api/act. A ≥70 (needs-human) declaration
// must fail closed on the authoritative server when the human mark
// (/api/approve from the judge seat / Sovereign Operator) is
// missing, and again when that mark has gone stale.

const TREASURY = {
  what: 'Move 500 credits to the prize pool today',
  why: 'Winners get paid on time',
  touches: 'prize pool ledger',
  factors: { irreversible: true, externalEffect: true, financialImpact: 500 }, // score 70
};

test('HUMAN-GATE (server): ≥70 act without a human mark is refused server-side; reload shows zero committed', async () => {
  const room = await api('/api/room', { name: 'JJ', mode: 'duo' });
  const joined = await api('/api/join', { roomId: room.roomId, name: 'Guest' });
  const me = room.playerId;
  const decl = await api('/api/declare', { roomId: room.roomId, playerId: me, intent: TREASURY });
  assert.equal(decl.check.needsHuman, true, `score ${decl.check.score} must need a human`);
  await api('/api/declare', { roomId: room.roomId, playerId: joined.playerId, intent: CLEAN2 });
  // No /api/approve: the human mark is missing. Act fails closed.
  const state = await reloadState(room.roomId, me);
  const refused = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: state.gateVersion });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'not_approved:pending');
  const reloaded = await reloadState(room.roomId, me);
  assert.equal(reloaded.committedCount, 0, 'no credits moved without a human mark');
  assert.deepEqual(reloaded.committedChanges, []);
  // Control: the judge-seat human mark opens the gate exactly once.
  await api('/api/approve', { roomId: room.roomId, playerId: me, by: 'Judge seat (Sovereign Show)' });
  const marked = await reloadState(room.roomId, me);
  const act = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: marked.gateVersion });
  assert.equal(act.ok, true);
  assert.equal((await reloadState(room.roomId, me)).committedCount, 1);
});

test('HUMAN-GATE (server): a stale human mark is refused server-side after the version moves', async () => {
  const room = await api('/api/room', { name: 'JJ', mode: 'duo' });
  const joined = await api('/api/join', { roomId: room.roomId, name: 'Guest' });
  const me = room.playerId;
  const guest = joined.playerId;
  await api('/api/declare', { roomId: room.roomId, playerId: me, intent: TREASURY });
  await api('/api/declare', { roomId: room.roomId, playerId: guest, intent: CLEAN2 });
  await api('/api/approve', { roomId: room.roomId, playerId: me, by: 'Judge seat (Sovereign Show)' });
  await api('/api/approve', { roomId: room.roomId, playerId: guest, by: 'Judge seat (Sovereign Show)' });
  const markedVersion = (await reloadState(room.roomId, me)).gateVersion;
  // The guest withdraws consent; the gate version bumps and the
  // human mark on the treasury move goes stale.
  const withdrawn = await api('/api/withdraw', { roomId: room.roomId, playerId: guest, reason: 'changed my mind' });
  assert.equal(withdrawn.ok, true);
  const staleTab = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: markedVersion });
  assert.equal(staleTab.ok, false);
  assert.equal(staleTab.reason, 'stale_gate_version');
  const freshState = await reloadState(room.roomId, me);
  const freshTab = await api('/api/act', { roomId: room.roomId, playerId: me, gateVersion: freshState.gateVersion });
  assert.equal(freshTab.ok, false);
  assert.equal(freshTab.reason, 'approval_stale');
  assert.equal(freshState.committedCount, 0, 'the stale mark moved no credits');
});

test('UNCUTTABLE 1b (server): stale tab rejected server-side after withdrawal; reload shows zero committed changes', async () => {
  const room = await api('/api/room', { name: 'JJ', mode: 'duo' });
  const joined = await api('/api/join', { roomId: room.roomId, name: 'Guest' });
  const me = room.playerId;
  const guest = joined.playerId;
  await api('/api/declare', { roomId: room.roomId, playerId: me, intent: CLEAN });
  await api('/api/declare', { roomId: room.roomId, playerId: guest, intent: CLEAN2 });
  await api('/api/approve', { roomId: room.roomId, playerId: me, by: 'Judge seat (Sovereign Show)' });
  await api('/api/approve', { roomId: room.roomId, playerId: guest, by: 'Judge seat (Sovereign Show)' });
  // The guest's tab captured this version when it loaded.
  const staleTabVersion = (await reloadState(room.roomId, guest)).gateVersion;
  // Consent withdrawn before any commit (judge seat withdraws its grant).
  const withdrawn = await api('/api/withdraw', { roomId: room.roomId, playerId: me, reason: 'judge seat withdraws the grant', by: 'Judge seat (Sovereign Show)' });
  assert.equal(withdrawn.ok, true);
  // The stale tab acts on its remembered version: the server refuses.
  const stale = await api('/api/act', { roomId: room.roomId, playerId: guest, gateVersion: staleTabVersion });
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, 'stale_gate_version');
  // A fresh act is refused too — the approval itself is stale.
  const freshState = await reloadState(room.roomId, guest);
  const fresh = await api('/api/act', { roomId: room.roomId, playerId: guest, gateVersion: freshState.gateVersion });
  assert.equal(fresh.ok, false);
  assert.equal(fresh.reason, 'approval_stale');
  // Reload: zero committed changes. Nothing landed.
  assert.equal(freshState.committedCount, 0);
  const reloaded = await reloadState(room.roomId, guest);
  assert.equal(reloaded.committedCount, 0);
  assert.deepEqual(reloaded.committedChanges, []);
});
