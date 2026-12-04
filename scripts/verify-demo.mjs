// Scripted two-outcome verification (Esther's uncuttable tests, smoke form).
// Outcome A: a standing yes commits exactly once, retries replay.
// Outcome B: a withdrawal before commit blocks the stale yes.
// Used by the audit-on-stop hook and as a smoke test.
import { createGate } from '../packages/gate-core/src/index.js';

const checks = [];
const check = (name, ok) => checks.push([name, ok]);

// --- Outcome A: standing yes commits once ---
{
  const gate = createGate({ id: 'verify-a', title: 'Outcome A' });
  const r = gate.propose({ title: 'Change seats: 8 → 9', factors: { externalEffect: true } });
  check('A: approval granted', gate.approve(r.id, { by: 'JJ', kind: 'human' }).ok === true);
  let effectRuns = 0;
  const effect = () => { effectRuns += 1; };
  check('A: first act commits', gate.execute(r.id, { effect }).ok === true);
  const replay = gate.execute(r.id, { effect });
  check('A: retry replays idempotently', replay.ok === true && replay.alreadyExecuted === true);
  check('A: effect ran exactly once', effectRuns === 1);
  check('A: reload shows exactly one committed change', gate.snapshot().committedCount === 1);
  check('A: audit chain verifies', gate.audit.verifyChain().ok === true);
}

// --- Outcome B: withdrawal stops the stale yes ---
{
  const gate = createGate({ id: 'verify-b', title: 'Outcome B' });
  const r = gate.propose({ title: 'Publish the announcement', factors: { externalEffect: true, blastRadius: true } });
  const v = gate.version;
  check('B: approval granted', gate.approve(r.id, { by: 'JJ', kind: 'human' }).ok === true);
  check('B: withdrawal bumped version', gate.withdraw(r.id, { by: 'JJ', reason: 'changed my mind' }).ok === true && gate.version === v + 1);
  const stale = gate.execute(r.id, { expectedVersion: v });
  check('B: stale-tab execute refused', stale.ok === false && stale.reason === 'stale_gate_version');
  check('B: reload shows zero committed changes', gate.snapshot().committedCount === 0);
  check('B: audit chain verifies', gate.audit.verifyChain().ok === true);
}

let failed = false;
for (const [name, ok] of checks) {
  console.log(`${ok ? '✓' : '✗'} ${name}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
