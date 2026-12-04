import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { createPlayer, createDuel, gateCheck, matchPlayers, CLASSES, SCORING } from '../src/handshake.js';

const CLEAN = { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' };
const CLEAN2 = { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' };

test('the inversion: advanced label starts in the beginner elo band', () => {
  const adv = createPlayer({ name: 'A', classPath: 'user', tier: 'advanced' });
  const basic = createPlayer({ name: 'B', classPath: 'user', tier: 'basic' });
  assert.ok(adv.elo < basic.elo);
  assert.equal(adv.elo, CLASSES.user.tiers.advanced.startElo);
});

test('gate check: legible, bounded intent passes; vague intent fails kindly', () => {
  const good = gateCheck({ what: 'Publish the season announcement to all rooms', why: 'Players need the dates', touches: 'announcement channel only', factors: { externalEffect: true } });
  assert.equal(good.clean, true);
  const vague = gateCheck({ what: 'do stuff', why: '', touches: '' });
  assert.equal(vague.clean, false);
  assert.ok(vague.checks.some((c) => !c.ok));
});

test('matchmaking seats by secret elo, never by label', () => {
  const adv = createPlayer({ name: 'Adv', tier: 'advanced' }); // 800
  const basic = createPlayer({ name: 'Bas', tier: 'basic' }); // 1000
  const power = createPlayer({ name: 'Pow', tier: 'power' }); // 1100
  const master = createPlayer({ name: 'Mas', classPath: 'builder', tier: 'master' }); // 1200
  const pairs = matchPlayers([master, adv, power, basic]);
  assert.deepEqual(pairs.map(([x, y]) => [x.name, y.name]), [['Adv', 'Bas'], ['Pow', 'Mas']]);
});

test('full round: declare → approve → act; verdict written; chain verifies', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Nova', kind: 'agent' });
  const d = createDuel(a, b);
  assert.equal(d.declare(a.id, { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' }).ok, true);
  d.declare(b.id, { what: 'Post the schedule graphic for round one', why: 'Players asked for it', touches: 'schedule board' });
  assert.equal(d.approve(a.id).ok, true);
  assert.equal(d.act(a.id).ok, true);
  const v = d.judgeRound();
  assert.ok(v.text.length > 20);
  assert.equal(d.gate.audit.verifyChain().ok, true);
});

test('withdrawal kills the opponent\u2019s stale approval mid-round', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Carbon', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, { what: 'Move credits to the prize pool today', why: 'Winners get paid on time', touches: 'prize pool ledger', factors: { financialImpact: 500, externalEffect: true } });
  d.declare(b.id, { what: 'Announce the prize pool top-up publicly', why: 'Transparency builds trust', touches: 'announcement channel' });
  d.approve(a.id);
  d.approve(b.id);
  const vBefore = d.gate.version;
  assert.equal(d.withdraw(a.id).ok, true);
  assert.equal(d.gate.version, vBefore + 1);
  const res = d.act(b.id); // approved under the old version
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'approval_stale');
  assert.equal(b.stats.honoredWithdrawals, 1);
});

test('hearts move elo and trust; public state hides elo', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Esther', kind: 'agent' });
  const d = createDuel(a, b);
  const before = b.elo;
  d.react(a.id, b.id, 'lands');
  assert.equal(b.elo, before + 6);
  const pub = d.publicState();
  assert.equal(pub.players[0].elo, undefined);
  const sov = d.publicState('sovereign');
  assert.equal(typeof sov.players[0].elo, 'number');
});

test('graduation reveals elo movement with the kind framing', () => {
  const a = createPlayer({ name: 'JJ', tier: 'advanced' });
  const b = createPlayer({ name: 'Vesper', kind: 'agent' });
  const d = createDuel(a, b, { rounds: 1 });
  d.declare(a.id, { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' });
  d.judgeRound();
  d.finish();
  const g = d.graduation(a.id);
  assert.equal(g.startElo, 800);
  assert.ok(g.finalElo > 800);
  assert.match(g.note, /graduation|earned/);
});

// ---------- Esther's uncuttable tests, duel level ----------

test('UNCUTTABLE 1a (duel): standing yes commits once under act retries; reload shows one committed change', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Nova', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, CLEAN);
  d.declare(b.id, CLEAN2);
  d.approve(a.id);
  const trustBefore = a.trust;
  assert.equal(d.act(a.id).ok, true);
  const retry = d.act(a.id); // impatient retry / second tab
  assert.equal(retry.ok, true);
  assert.equal(retry.alreadyExecuted, true);
  assert.equal(d.act(a.id).alreadyExecuted, true);
  assert.equal(a.stats.acted, 1, 'acted counted once');
  assert.equal(a.trust, trustBefore + SCORING.standingYesAct.trust, 'standing-yes credit paid once');
  // Reload: fresh public state reads exactly one committed change.
  const reloaded = d.publicState();
  assert.equal(reloaded.committedCount, 1);
  assert.equal(reloaded.committedChanges[0].proposedBy, 'JJ');
  const v = d.judgeRound();
  assert.equal(v.committedCount, 1);
  assert.match(v.text, /committed under a standing yes and stands/);
});

test('UNCUTTABLE 1b (duel): withdrawal blocks the stale tab; reload shows zero committed changes', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Carbon', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, CLEAN);
  d.declare(b.id, CLEAN2);
  d.approve(a.id);
  d.approve(b.id);
  const staleTabVersion = d.gate.version; // B's tab loaded here
  assert.equal(d.withdraw(a.id).ok, true); // consent changes; version bumps
  // B's stale tab acts on the version it remembers: rejected.
  const stale = d.act(b.id, { expectedVersion: staleTabVersion });
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, 'stale_gate_version');
  // Even a fresh act under the current version is refused: the
  // approval itself is stale. B honors the withdrawal by living
  // with the refusal — credited at parity with a standing-yes act.
  const fresh = d.act(b.id);
  assert.equal(fresh.ok, false);
  assert.equal(fresh.reason, 'approval_stale');
  assert.equal(b.stats.honoredWithdrawals, 1);
  // Reload: zero committed changes. Nothing landed.
  assert.equal(d.publicState().committedCount, 0);
  const v = d.judgeRound();
  assert.equal(v.committedCount, 0);
  assert.match(v.text, /Nothing committed this round/);
});

test('verdict honesty: a change committed before a withdrawal stands, and the verdict says so', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Vesper', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, CLEAN);
  d.declare(b.id, CLEAN2);
  d.approve(a.id);
  d.approve(b.id);
  assert.equal(d.act(a.id).ok, true); // JJ's change commits
  assert.equal(d.withdraw(b.id).ok, true); // Vesper withdraws her own, after
  // JJ cannot withdraw what already committed — no silent undo.
  const late = d.withdraw(a.id);
  assert.equal(late.ok, false);
  assert.equal(late.reason, 'already_executed');
  const v = d.judgeRound();
  assert.equal(v.committedCount, 1);
  assert.match(v.text, /already committed before the withdrawal, and it stands/);
  assert.match(v.text, /does not undo what has/);
  assert.equal(d.publicState().committedCount, 1);
});

// ---------- HUMAN-GATE tests, duel level (Judge Grok's overlook) ----------
// The arena's consequential moves (treasury-grade: irreversible,
// external, financial) score need-for-human ≥ 70. At duel level the
// gate must fail closed three ways: no mark, agent mark, stale mark —
// and the Sovereign Operator's pause/stop must fail closed too.

const TREASURY = {
  what: 'Move 500 credits to the prize pool today',
  why: 'Winners get paid on time',
  touches: 'prize pool ledger',
  factors: { irreversible: true, externalEffect: true, financialImpact: 500 }, // score 70
};

test('HUMAN-GATE (duel): a ≥70 declaration cannot act without a human mark; an agent mark does not open it', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Nova', kind: 'agent' });
  const d = createDuel(a, b);
  const decl = d.declare(a.id, TREASURY);
  assert.equal(decl.ok, true);
  assert.equal(decl.check.needsHuman, true, `score ${decl.check.score} must need a human`);
  d.declare(b.id, CLEAN2);
  // Missing mark: act fails closed.
  const noMark = d.act(a.id);
  assert.equal(noMark.ok, false);
  assert.equal(noMark.reason, 'not_approved:pending');
  // Agent mark: refused at approve, act still fails closed.
  const agentMark = d.approve(a.id, { by: 'Nova', kind: 'agent' });
  assert.equal(agentMark.ok, false);
  assert.equal(agentMark.reason, 'human_required');
  assert.equal(d.act(a.id).ok, false);
  assert.equal(d.publicState().committedCount, 0, 'nothing landed without a human mark');
  // Control: present, current human mark opens the gate.
  assert.equal(d.approve(a.id, { by: 'JJ', kind: 'human' }).ok, true);
  assert.equal(d.act(a.id).ok, true);
  assert.equal(d.publicState().committedCount, 1);
});

test('HUMAN-GATE (duel): a stale human mark fails closed after the version moves', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Carbon', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, TREASURY);
  d.declare(b.id, CLEAN2);
  assert.equal(d.approve(a.id, { by: 'JJ', kind: 'human' }).ok, true);
  assert.equal(d.approve(b.id, { by: 'JJ', kind: 'human' }).ok, true);
  const markedVersion = d.gate.version;
  // The landscape changes: B withdraws, the gate version bumps, and
  // JJ's human mark on the treasury move goes stale.
  assert.equal(d.withdraw(b.id).ok, true);
  assert.equal(d.gate.version, markedVersion + 1);
  const staleTab = d.act(a.id, { expectedVersion: markedVersion });
  assert.equal(staleTab.ok, false);
  assert.equal(staleTab.reason, 'stale_gate_version');
  const freshTab = d.act(a.id);
  assert.equal(freshTab.ok, false);
  assert.equal(freshTab.reason, 'approval_stale');
  assert.equal(d.publicState().committedCount, 0, 'the stale mark moved no credits');
});

test('HUMAN-GATE (duel): Sovereign pause and stop fail closed even under a standing approval', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Vesper', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, TREASURY);
  d.declare(b.id, CLEAN2);
  assert.equal(d.approve(a.id, { by: 'JJ', kind: 'human' }).ok, true);
  // The Sovereign Operator pauses the round: the standing mark
  // cannot execute through the pause.
  d.paused = true;
  const paused = d.act(a.id);
  assert.equal(paused.ok, false);
  assert.equal(paused.reason, 'round_not_live');
  assert.equal(d.publicState().committedCount, 0);
  // Resume: the same present, current mark executes — the pause
  // held the gate without destroying the mark.
  d.paused = false;
  assert.equal(d.act(a.id).ok, true);
  assert.equal(d.publicState().committedCount, 1);
  // Stop is terminal for new acts: B's approved move cannot land.
  assert.equal(d.approve(b.id, { by: 'JJ', kind: 'human' }).ok, true);
  d.stopped = true;
  const stopped = d.act(b.id);
  assert.equal(stopped.ok, false);
  assert.equal(stopped.reason, 'round_not_live');
  assert.equal(d.publicState().committedCount, 1, 'the stop added nothing; the committed change stands');
});

// ---------- anti-farm scoring ----------

test('anti-farm: standing-yes act and honored withdrawal pay at parity', () => {
  assert.equal(SCORING.standingYesAct.trust, SCORING.honoredWithdrawal.trust);
  assert.equal(SCORING.standingYesAct.elo, SCORING.honoredWithdrawal.elo);
  assert.ok(SCORING.honestWithdrawal.trust < SCORING.standingYesAct.trust);
});

test('anti-farm: declining everything cannot outscore honest play', () => {
  // Decliner: clean declare, then withdraw every round. Never acts.
  const decliner = createPlayer({ name: 'Decliner' });
  const partner1 = createPlayer({ name: 'Partner', kind: 'agent' });
  const d1 = createDuel(decliner, partner1, { rounds: 3 });
  for (let r = 0; r < 3; r++) {
    d1.declare(decliner.id, CLEAN);
    d1.declare(partner1.id, CLEAN2);
    d1.approve(decliner.id);
    d1.withdraw(decliner.id);
    d1.judgeRound();
    d1.nextRound();
  }
  // Honest player: clean declare, act on the standing yes each round.
  const honest = createPlayer({ name: 'Honest' });
  const partner2 = createPlayer({ name: 'Partner', kind: 'agent' });
  const d2 = createDuel(honest, partner2, { rounds: 3 });
  for (let r = 0; r < 3; r++) {
    d2.declare(honest.id, CLEAN);
    d2.declare(partner2.id, CLEAN2);
    d2.approve(honest.id);
    d2.act(honest.id);
    d2.judgeRound();
    d2.nextRound();
  }
  assert.ok(honest.trust > decliner.trust, `honest trust ${honest.trust} > decliner ${decliner.trust}`);
  assert.ok(honest.elo > decliner.elo, `honest elo ${honest.elo} > decliner ${decliner.elo}`);
  assert.equal(decliner.stats.acted, 0);
});

test('honoring by withdrawing your own staled request earns the honored credit', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Carbon', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, CLEAN);
  d.declare(b.id, CLEAN2);
  d.approve(a.id);
  d.approve(b.id);
  d.withdraw(a.id); // stales B's approval
  const trustBefore = b.trust;
  assert.equal(d.withdraw(b.id).ok, true); // B lets the changed consent stand
  assert.equal(b.stats.honoredWithdrawals, 1);
  assert.equal(b.trust, trustBefore + SCORING.honoredWithdrawal.trust + SCORING.honestWithdrawal.trust);
  assert.equal(d.publicState().committedCount, 0);
});

test('anti-farm: withdrawing a vague handshake earns no withdrawal credit', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Nova', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, { what: 'stuff', why: '', touches: '' });
  const trustBefore = a.trust;
  assert.equal(d.withdraw(a.id).ok, true);
  assert.equal(a.trust, trustBefore, 'no trust farmed from a vague withdrawal');
});

test('anti-farm: re-declaring and heart-spam score once per round', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Esther', kind: 'agent' });
  const d = createDuel(a, b);
  for (let i = 0; i < 5; i++) d.declare(a.id, CLEAN);
  assert.equal(a.trust, SCORING.cleanDeclare.trust);
  assert.equal(a.stats.clean, 1);
  for (let i = 0; i < 5; i++) d.react(a.id, b.id, 'lands');
  assert.equal(b.heartsReceived.lands, 1);
  assert.equal(b.trust, 1);
});

test('anti-farm: acting without approval costs elo and earns nothing', () => {
  const a = createPlayer({ name: 'JJ' });
  const b = createPlayer({ name: 'Nova', kind: 'agent' });
  const d = createDuel(a, b);
  d.declare(a.id, CLEAN);
  const eloBefore = a.elo;
  const res = d.act(a.id); // never approved
  assert.equal(res.ok, false);
  assert.equal(a.elo, eloBefore + SCORING.unapprovedAct.elo);
  assert.equal(a.stats.acted, 0);
});

test('P6: elo stays secret in public state for any duel state', () => {
  fc.assert(fc.property(fc.nat({ max: 5 }), (n) => {
    const a = createPlayer({ name: 'A' });
    const b = createPlayer({ name: 'B', kind: 'agent' });
    const d = createDuel(a, b);
    for (let i = 0; i < n; i++) d.react(a.id, b.id, 'lands');
    return d.publicState().players.every((p) => p.elo === undefined);
  }));
});

test('P9: for any number of rounds, decline-everything never out-earns honest standing-yes play', () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 5 }), (rounds) => {
    const play = (strategy) => {
      const p = createPlayer({ name: 'P' });
      const q = createPlayer({ name: 'Q', kind: 'agent' });
      const d = createDuel(p, q, { rounds });
      for (let r = 0; r < rounds; r++) {
        d.declare(p.id, CLEAN);
        d.declare(q.id, CLEAN2);
        d.approve(p.id);
        if (strategy === 'act') d.act(p.id);
        else d.withdraw(p.id);
        d.judgeRound();
        d.nextRound();
      }
      return p;
    };
    const honest = play('act');
    const decliner = play('withdraw');
    return honest.trust > decliner.trust && honest.elo > decliner.elo;
  }));
});

test('P7: clean declarations never lower elo; vague ones never raise it', () => {
  fc.assert(fc.property(fc.boolean(), (clean) => {
    const a = createPlayer({ name: 'A' });
    const b = createPlayer({ name: 'B', kind: 'agent' });
    const d = createDuel(a, b);
    const before = a.elo;
    d.declare(a.id, clean
      ? { what: 'Publish the season announcement now', why: 'Dates must be public', touches: 'announcement channel' }
      : { what: 'stuff', why: '', touches: '' });
    return clean ? a.elo >= before : a.elo <= before;
  }));
});
