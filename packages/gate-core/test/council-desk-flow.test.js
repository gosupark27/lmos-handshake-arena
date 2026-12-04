// HUMAN-GATE at Council Desk level (Judge Grok's overlook).
//
// Council Desk (apps/council-desk/index.html) runs gate-core in the
// browser: a reviewer approves ONE exact change to a synthetic
// record, and execution applies it via the `applyChange` effect.
// This test mirrors that exact flow — same gate construction, same
// record shape, same effect — and proves the desk's consequential
// step (Execute exact change) fails closed without a present,
// current human mark: missing mark, agent mark, and stale mark all
// leave the record untouched. The record is the receipt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGate } from '../src/index.js';

function makeDesk() {
  const gate = createGate({ id: 'council-gate', title: 'Council approval gate', threshold: 70 });
  const record = { seats: '8', channel: '#season-announcements', prizePool: '1000' };
  const pendingChanges = new Map();
  function applyChange(req) {
    const c = pendingChanges.get(req.id);
    if (!c) return null;
    record[c.field] = c.to;
    return { field: c.field, from: c.from, to: c.to };
  }
  function proposeChange(field, to, factors, proposedBy = 'Neon (orchestrator)') {
    const from = record[field];
    const r = gate.propose({ title: `Change ${field}: ${from} → ${to}`, factors, proposedBy });
    pendingChanges.set(r.id, { field, from, to });
    return r;
  }
  return { gate, record, applyChange, proposeChange };
}

// Prize-pool move: irreversible + external + $500 → score 70, human required.
const HUMAN_FACTORS = { irreversible: true, externalEffect: true, financialImpact: 500 };

test('HUMAN-GATE (council-desk): missing and agent marks fail closed — the record does not move', () => {
  const { gate, record, applyChange, proposeChange } = makeDesk();
  const r = proposeChange('prizePool', '1500', HUMAN_FACTORS);
  assert.equal(r.needsHuman, true, `score ${r.score} must need a human`);
  // Missing mark: Execute exact change before any approval.
  const noMark = gate.execute(r.id, { effect: applyChange });
  assert.equal(noMark.ok, false);
  assert.equal(noMark.reason, 'not_approved:pending');
  assert.equal(record.prizePool, '1000', 'the record did not move without a mark');
  // Agent mark ("Approve as agent" button): refused, record still still.
  const agentMark = gate.approve(r.id, { by: 'Neon', kind: 'agent' });
  assert.equal(agentMark.ok, false);
  assert.equal(agentMark.reason, 'human_required');
  assert.equal(gate.execute(r.id, { effect: applyChange }).ok, false);
  assert.equal(record.prizePool, '1000');
  assert.equal(gate.snapshot().committedCount, 0);
  // Control: JJ's present, current human mark moves the record once.
  assert.equal(gate.approve(r.id, { by: 'JJ', kind: 'human' }).ok, true);
  assert.equal(gate.execute(r.id, { effect: applyChange }).ok, true);
  assert.equal(record.prizePool, '1500');
  assert.equal(gate.execute(r.id, { effect: applyChange }).alreadyExecuted, true);
  assert.equal(gate.snapshot().committedCount, 1);
});

test('HUMAN-GATE (council-desk): a stale human mark fails closed — the record does not move', () => {
  const { gate, record, applyChange, proposeChange } = makeDesk();
  const r = proposeChange('seats', '9', HUMAN_FACTORS, 'Esther Bae');
  const sibling = proposeChange('channel', '#season-finals', {}, 'Esther Bae');
  const markedVersion = gate.version;
  assert.equal(gate.approve(r.id, { by: 'JJ', kind: 'human' }).ok, true);
  assert.equal(gate.approve(sibling.id, { by: 'JJ', kind: 'human' }).ok, true);
  // JJ withdraws the sibling change; the version bumps and the mark
  // on the seats change goes stale.
  assert.equal(gate.withdraw(sibling.id, { by: 'JJ', reason: 'changed my mind' }).ok, true);
  const staleTab = gate.execute(r.id, { expectedVersion: markedVersion, effect: applyChange });
  assert.equal(staleTab.ok, false);
  assert.equal(staleTab.reason, 'stale_gate_version');
  const freshTab = gate.execute(r.id, { effect: applyChange });
  assert.equal(freshTab.ok, false);
  assert.equal(freshTab.reason, 'approval_stale');
  assert.equal(record.seats, '8', 'the stale mark never moved the record');
  assert.equal(gate.snapshot().committedCount, 0);
  // A fresh proposal under a present, current human mark moves it once.
  const r2 = proposeChange('seats', '9', HUMAN_FACTORS, 'Esther Bae');
  assert.equal(gate.approve(r2.id, { by: 'JJ', kind: 'human' }).ok, true);
  assert.equal(gate.execute(r2.id, { effect: applyChange }).ok, true);
  assert.equal(record.seats, '9');
  assert.equal(gate.snapshot().committedCount, 1);
});
