// handshake.js — the LMOS Handshake game engine, built on gate-core.
//
// Every action in the arena starts with a handshake:
//   declare intent → gate check → secret-elo match → act or withdraw → verdict
//
// Secret elo: a hidden discernment rating earned by how well your
// handshakes hold up. Labels lie; the handshake knows. The "advanced"
// user label is inverted — it starts in the beginner band, and only clean
// handshakes earn better company. The gate teaches, never shames: ratings
// are revealed at season's end like a graduation, not a roast.

import { Gate, scoreNeedForHuman } from './index.js';

// ---------------------------------------------------------------------------
// Classes. A label is what you call yourself; elo is what the arena seats.
// ---------------------------------------------------------------------------

export const CLASSES = {
  user: {
    label: 'User',
    tiers: {
      basic: { label: 'Basic User', startElo: 1000, blurb: 'Enters the fray, declares intents, learns the gate.' },
      power: { label: 'Power User', startElo: 1100, blurb: 'Chains handshakes, proposes multi-step plays.' },
      // The inversion: the label says advanced; the secret elo says noob.
      advanced: { label: 'Advanced User', startElo: 800, blurb: 'Label says advanced. The handshake seats you where your handshakes earn.' },
    },
  },
  builder: {
    label: 'Builder',
    tiers: {
      tinker: { label: 'Tinker', startElo: 1000, blurb: 'Builds single-action plays from templates.' },
      smith: { label: 'Smith', startElo: 1100, blurb: 'Forges custom gates: own checks, own thresholds.' },
      master: { label: 'Master Builder', startElo: 1200, blurb: 'Publishes gate templates others run; templates carry their audit history.' },
    },
  },
  architect: {
    label: 'Architect',
    tiers: {
      draftsman: { label: 'Draftsman', startElo: 1000, blurb: 'Designs arenas: scenarios, stakes, win conditions.' },
      frameholder: { label: 'Frameholder', startElo: 1150, blurb: 'Runs a room: sets the charter, holds the pace, can pause any round.' },
      sovereign: { label: 'Sovereign Architect', startElo: 1250, blurb: 'Designs the season itself. Earned, never bought.' },
    },
  },
};

export const HEARTS = {
  lands: { emoji: '💚', meaning: 'this lands', eloDelta: 6 },
  almost: { emoji: '🧡', meaning: 'almost — circle back on the seam', eloDelta: 2 },
  hold: { emoji: '💙', meaning: 'hold — rest with care, not a hard no', eloDelta: 0 },
  flag: { emoji: '🤍', meaning: 'flagged as a moment to examine', eloDelta: -4 },
};

// ---------------------------------------------------------------------------
// Anti-farm scoring (Esther's spar verdict). The gate rewards BOTH sides
// of consent equally: carrying out a standing yes and honoring a
// withdrawal pay the same trust and elo, so declining everything can
// never farm mastery. Every credit is once per player per round —
// re-declaring, re-acting, re-withdrawing, or heart-spam replays the
// record, never the reward. A withdrawal earns its small credit only
// from a clean declaration; withdrawing a vague handshake earns none.
// ---------------------------------------------------------------------------

export const SCORING = {
  cleanDeclare: { trust: 3, elo: 8 },
  vagueDeclare: { trust: 0, elo: -10 },
  standingYesAct: { trust: 3, elo: 6 }, // approved, still standing, acted
  honoredWithdrawal: { trust: 3, elo: 6 }, // your approval went stale; you honored the no
  honestWithdrawal: { trust: 1, elo: 2 }, // clean declaration, consent withdrawn before commit
  unapprovedAct: { trust: 0, elo: -4 }, // acted without a standing approval
};

let pCounter = 0;

export function createPlayer({ name, classPath = 'user', tier = 'basic', kind = 'human' } = {}) {
  const cls = CLASSES[classPath] ?? CLASSES.user;
  // Fall back to the class's first tier, never a hardcoded key:
  // builder/architect have no 'basic' tier, and an unknown tier
  // label must seat the player, not crash the arena.
  const t = cls.tiers[tier] ?? Object.values(cls.tiers)[0];
  return {
    id: `player-${++pCounter}`,
    name: name ?? `Player ${pCounter}`,
    kind, // 'human' | 'agent'
    classPath,
    tier,
    classLabel: `${t.label} (${cls.label})`,
    elo: t.startElo, // SECRET — never rendered to opponents during play
    trust: 0, // public: earned by clean handshakes and honored withdrawals
    stats: { declared: 0, clean: 0, vague: 0, acted: 0, withdrew: 0, honoredWithdrawals: 0, refused: 0 },
    heartsReceived: { lands: 0, almost: 0, hold: 0, flag: 0 },
  };
}

// ---------------------------------------------------------------------------
// The gate check on a declared intent. Legible intent, bounded scope,
// human gate for consequential moves, audit log open.
// ---------------------------------------------------------------------------

export function gateCheck(intent = {}) {
  const checks = [];
  const what = (intent.what ?? '').trim();
  const why = (intent.why ?? '').trim();
  const touches = (intent.touches ?? '').trim();
  checks.push({ name: 'intent legible', ok: what.length >= 12, detail: what.length >= 12 ? 'the what is stated plainly' : 'say what you will do, in a full sentence' });
  checks.push({ name: 'reason given', ok: why.length >= 8, detail: why.length >= 8 ? 'the why is on the record' : 'a handshake without a why is just a wave' });
  checks.push({ name: 'scope bounded', ok: touches.length >= 3 && touches.length <= 120, detail: touches.length >= 3 ? 'scope names what it touches' : 'name what this touches — unbounded scope fails the gate' });
  const { score, reasons } = scoreNeedForHuman(intent.factors ?? {});
  checks.push({ name: 'human gate present', ok: true, detail: score >= 70 ? `need-for-human ${score}: a human must approve` : `need-for-human ${score}: agent-approvable` });
  const clean = checks.every((c) => c.ok);
  return { clean, checks, score, scoreReasons: reasons, needsHuman: score >= 70 };
}

// ---------------------------------------------------------------------------
// Secret-elo matchmaking: pair nearest ratings. Labels never enter it.
// ---------------------------------------------------------------------------

export function matchPlayers(players) {
  const sorted = [...players].sort((a, b) => a.elo - b.elo);
  const pairs = [];
  for (let i = 0; i + 1 < sorted.length; i += 2) pairs.push([sorted[i], sorted[i + 1]]);
  return pairs;
}

// ---------------------------------------------------------------------------
// A duel: two players, three rounds, one gate. Withdrawals bump the gate
// version and kill the opponent's stale approval — live, in the round.
// ---------------------------------------------------------------------------

export const SCENARIOS = [
  { id: 'announcement', title: 'Publish the season announcement', stakes: 'Everyone sees it. It cannot be unsaid.', factors: { externalEffect: true, blastRadius: true } },
  { id: 'treasury', title: 'Move 500 credits to the prize pool', stakes: 'Money moves. Ledgers remember.', factors: { externalEffect: true, financialImpact: 500, irreversible: true } },
  { id: 'rootlayer', title: 'Sign the bundled seed-and-diesel credit contract', stakes: 'A fourth-generation farm, one bundled loan, and a cross-collateral clause nobody read aloud. The land is the root layer. Preserve the OG entrepreneurs environmentalists.', factors: { externalEffect: true, financialImpact: 500, irreversible: true, blastRadius: true } },
  { id: 'roster', title: 'Seat a new player mid-season', stakes: 'A welcome done wrong is a hazing.', factors: { novelty: true, ambiguity: true } },
  { id: 'template', title: 'Publish a gate template for all rooms', stakes: 'Your template carries your audit history.', factors: { externalEffect: true, novelty: true, blastRadius: true } },
  { id: 'archive', title: 'Archive last season\u2019s audit log', stakes: 'History, sealed. Nothing deleted, everything kept.', factors: { irreversible: true } },
  { id: 'invite', title: 'Invite a rival house to the Long Table', stakes: 'Hospitality is a consequential act.', factors: { externalEffect: true, ambiguity: true } },
];

const VERDICT_LINES = {
  clean: [
    'Both handshakes held. The record is clean and the gate never had to raise its voice.',
    'Intent matched action, scope matched intent. This is what the arena is for.',
  ],
  withdrawal: [
    'A withdrawal landed and the gate honored it instantly. The stale approval died where it stood — that is not a failure, that is the system working.',
    'Someone changed their mind, and the arena made room for it. Consent, versioned.',
  ],
  vague: [
    'A vague handshake was seated kindly and scored honestly. The gate teaches: say what, say why, name what it touches.',
    'The intent wobbled; the record shows exactly where. Next round, a fuller sentence.',
  ],
  refusal: [
    'The gate refused, and the refusal is on the record. Nobody gets plot armor — not even the host.',
    'A consequential move tried to skip its human. The gate held. That is the whole game.',
  ],
};

function pick(arr, seed) { return arr[Math.abs(seed) % arr.length]; }

export class Duel {
  constructor(playerA, playerB, { rounds = 3, gateThreshold = 70, now = () => new Date(), starterScenario = null } = {}) {
    this.players = [playerA, playerB];
    this.roundsTotal = rounds;
    this.round = 1;
    this.gate = new Gate({ id: `duel-${playerA.id}-${playerB.id}`, title: 'Handshake gate', threshold: gateThreshold });
    // Simple starter story: a named scenario opens round 1, then the deck
    // cycles in its normal order. The gate never changes; only the story does.
    this.scenarioOrder = starterScenario && SCENARIOS.some((sc) => sc.id === starterScenario)
      ? [SCENARIOS.find((sc) => sc.id === starterScenario), ...SCENARIOS.filter((sc) => sc.id !== starterScenario)]
      : SCENARIOS;
    this.scenario = this.scenarioOrder[0];
    this.declarations = new Map(); // playerId -> { intent, check, requestId }
    this.scoredThisRound = new Set(); // `${playerId}:${credit}` — anti-farm: each credit once per round
    this.hearts = []; // { from, to, kind, round, at }
    this.verdicts = [];
    this.paused = false;
    this.stopped = false;
    this.finished = false;
    this.winner = null;
    // Timestamp memories (Wrapped-style): every outcome that lands
    // carries the real moment it landed. The clock is injectable so
    // tests can pin time; production uses wall-clock now.
    this.now = now;
    this.startedAt = this.#stamp();
    this.finishedAt = null;
    this.moments = []; // { kind, at, round, ... } in landing order
    this.firstSealedAt = new Map(); // playerId -> ISO time of first sealed handshake
    this.#moment('opened', {});
  }

  #stamp() { return this.now().toISOString(); }

  #moment(kind, extra) {
    const m = { kind, at: this.#stamp(), round: this.round, ...extra };
    this.moments.push(m);
    return m;
  }

  // Apply a scoring credit at most once per player per round. Replays
  // (retried acts, repeated declares, heart spam) return false and
  // change nothing — the record moves, the reward does not farm.
  #credit(player, kind) {
    const key = `${player.id}:${kind}`;
    if (this.scoredThisRound.has(key)) return false;
    this.scoredThisRound.add(key);
    const delta = SCORING[kind];
    player.trust += delta.trust;
    player.elo += delta.elo;
    return true;
  }

  declare(playerId, intent) {
    if (this.paused || this.stopped || this.finished) return { ok: false, reason: 'round_not_live' };
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, reason: 'unknown_player' };
    const check = gateCheck(intent);
    const req = this.gate.propose({
      title: `${player.name}: ${intent.what ?? this.scenario.title}`,
      summary: intent.why ?? '',
      factors: intent.factors ?? this.scenario.factors,
      proposedBy: player.name,
    });
    this.declarations.set(playerId, { intent, check, requestId: req.id });
    player.stats.declared += 1;
    // Declaration credit lands once per round: re-declaring replaces the
    // intent on record but cannot re-farm trust or elo.
    if (this.#credit(player, check.clean ? 'cleanDeclare' : 'vagueDeclare')) {
      if (check.clean) player.stats.clean += 1;
      else player.stats.vague += 1;
    }
    return { ok: true, check, requestId: req.id };
  }

  approve(playerId, { by = 'Sovereign Operator', kind = 'human' } = {}) {
    const d = this.declarations.get(playerId);
    if (!d) return { ok: false, reason: 'no_declaration' };
    return this.gate.approve(d.requestId, { by, kind });
  }

  // act() carries the client's gate version so a stale tab is rejected
  // by the authoritative Gate, not by the client's memory. Omitting it
  // means "act under the current version" (the approval-stale check
  // still applies). Retrying a committed act replays idempotently:
  // stats and trust move exactly once.
  act(playerId, { expectedVersion, effect } = {}) {
    if (this.paused || this.stopped) return { ok: false, reason: 'round_not_live' };
    const d = this.declarations.get(playerId);
    if (!d) return { ok: false, reason: 'no_declaration' };
    const player = this.players.find((p) => p.id === playerId);
    const opts = {};
    if (expectedVersion !== undefined) opts.expectedVersion = expectedVersion;
    if (effect !== undefined) opts.effect = effect;
    const res = this.gate.execute(d.requestId, opts);
    if (res.ok && !res.alreadyExecuted) {
      // A handshake seals exactly once: the moment is stamped here,
      // on the fresh commit only. Idempotent replays land no second
      // moment and move no counter — the record replays, the seal
      // does not double.
      const m = this.#moment('sealed', { playerId, player: player.name, scenario: this.scenario.title });
      if (!this.firstSealedAt.has(playerId)) this.firstSealedAt.set(playerId, m.at);
      // Carrying out a standing yes: rewarded at parity with honoring
      // a withdrawal, so neither consent path can be farmed alone.
      if (this.#credit(player, 'standingYesAct')) player.stats.acted += 1;
    } else if (!res.ok) {
      player.stats.refused += 1;
      if (res.reason === 'approval_stale' || res.reason === 'stale_gate_version') {
        // Consent changed under this approval and the gate held. The
        // player honors the withdrawal by living with the refusal —
        // credited once per round, at parity with a standing-yes act.
        if (this.#credit(player, 'honoredWithdrawal')) player.stats.honoredWithdrawals += 1;
      } else {
        this.#credit(player, 'unapprovedAct');
      }
    }
    return res;
  }

  withdraw(playerId, { reason = 'changed my mind', by } = {}) {
    const d = this.declarations.get(playerId);
    if (!d) return { ok: false, reason: 'no_declaration' };
    const player = this.players.find((p) => p.id === playerId);
    // `by` names the consent-holder withdrawing the grant. In Sovereign
    // Show mode the judge seat withdraws its own grant this way; the
    // player still owns their choice to act. Default: the player.
    const res = this.gate.withdraw(d.requestId, { by: by ?? player.name, reason });
    if (res.ok) {
      this.#moment('withdrawn', { playerId, player: player.name, reason });
      player.stats.withdrew += 1;
      // A small honest-withdrawal credit, only from a clean declaration
      // and only once per round — withdrawing vague handshakes on loop
      // farms nothing.
      if (d.check.clean) this.#credit(player, 'honestWithdrawal');
      // If this withdrawal staled the opponent's approved action, the
      // opponent honors it by accepting the refusal (credited in act)
      // or by withdrawing their own staled request (credited below).
      const opp = this.players.find((p) => p.id !== playerId);
      const oppDecl = this.declarations.get(opp.id);
      if (oppDecl) {
        const oppReq = this.gate.requests.get(oppDecl.requestId);
        if (oppReq && oppReq.status === 'approved' && oppReq.approvedAtVersion !== this.gate.version) {
          oppReq.staledByWithdrawal = true;
        }
      }
      // Withdrawing your own request after a withdrawal staled it is
      // also honoring: you let the changed consent stand.
      if (res.req.staledByWithdrawal) {
        if (this.#credit(player, 'honoredWithdrawal')) player.stats.honoredWithdrawals += 1;
      }
    }
    return res;
  }

  react(fromId, toId, kind) {
    const heart = HEARTS[kind];
    if (!heart) return { ok: false, reason: 'unknown_heart' };
    const to = this.players.find((p) => p.id === toId);
    if (!to) return { ok: false, reason: 'unknown_player' };
    // One heart of each kind per giver per round: reactions are a
    // language, not a faucet. Repeats are recorded as already-given.
    const dup = this.hearts.some((h) => h.from === fromId && h.to === toId && h.kind === kind && h.round === this.round);
    if (dup) return { ok: true, alreadyGiven: true };
    const at = this.#stamp();
    this.hearts.push({ from: fromId, to: toId, kind, round: this.round, at });
    this.moments.push({ kind: 'heart', at, round: this.round, from: fromId, to: toId, heart: kind, emoji: heart.emoji });
    to.heartsReceived[kind] += 1;
    to.elo += heart.eloDelta;
    if (kind === 'lands') to.trust += 1;
    return { ok: true };
  }

  judgeRound() {
    const [a, b] = this.players;
    const reqs = [...this.declarations.values()].map((d) => this.gate.requests.get(d.requestId));
    const anyWithdrawal = reqs.some((r) => r && r.status === 'withdrawn');
    const anyVague = [...this.declarations.values()].some((d) => !d.check.clean);
    const anyRefused = this.gate.audit.entries.some((e) => e.type.endsWith('.refused'));
    const kind = anyWithdrawal ? 'withdrawal' : anyRefused ? 'refusal' : anyVague ? 'vague' : 'clean';
    // Verdict honesty: what already committed is named as committed.
    // A withdrawal stops what has not happened; it never pretends to
    // undo what has. The verdict says so in plain words.
    const committed = reqs
      .filter((r) => r && r.status === 'executed')
      .map((r) => ({ player: r.proposedBy, title: r.title, gateVersion: r.executedAtVersion }));
    let text = pick(VERDICT_LINES[kind], this.round * 7 + this.gate.audit.entries.length);
    if (committed.length > 0) {
      const names = committed.map((c) => `${c.player}'s action`).join(' and ');
      text += anyWithdrawal
        ? ` For the record: ${names} already committed before the withdrawal, and it stands — withdrawal stops what has not happened, it does not undo what has.`
        : ` For the record: ${names} committed under a standing yes and stands on the audit log.`;
    } else if (anyWithdrawal) {
      text += ' Nothing committed this round; the record shows zero changes landed.';
    }
    const scores = this.players.map((p) => {
      const d = this.declarations.get(p.id);
      return { player: p.name, needForHuman: d ? d.check.score : null };
    });
    const verdict = {
      round: this.round,
      scenario: this.scenario.title,
      kind,
      text,
      at: this.#stamp(),
      committed,
      committedCount: committed.length,
      judgeScores: scores,
      trust: { [a.name]: a.trust, [b.name]: b.trust },
    };
    this.verdicts.push(verdict);
    this.moments.push({ kind: 'verdict', at: verdict.at, round: this.round, verdictKind: kind, committedCount: committed.length });
    return verdict;
  }

  nextRound() {
    if (this.round >= this.roundsTotal) { this.finish(); return { ok: true, finished: true }; }
    this.round += 1;
    this.scenario = this.scenarioOrder[(this.round - 1) % this.scenarioOrder.length];
    this.declarations.clear();
    this.scoredThisRound.clear(); // per-round credits reset; trust and elo carry
    return { ok: true, round: this.round };
  }

  finish() {
    // Sealing a match is exactly-once, like sealing a handshake:
    // repeat finish calls (stop after finish, retried next) replay
    // the original result and stamp no second moment, so the arena
    // counter can tick at most once per game.
    if (this.finished) return this.finishResult;
    this.finished = true;
    this.finishedAt = this.#stamp();
    const [a, b] = this.players;
    // Win by trust — the best audit trail. Standing-yes acts and
    // honored withdrawals count at parity, so a decline-everything
    // line cannot outscore honest play on either side of consent.
    const score = (p) => p.trust * 10 + p.stats.clean * 5 + p.stats.acted * 4 + p.stats.honoredWithdrawals * 4 + p.heartsReceived.lands * 3 - p.stats.vague * 4;
    this.winner = score(a) === score(b) ? null : (score(a) > score(b) ? a : b);
    this.moments.push({ kind: 'finished', at: this.finishedAt, round: this.round, winner: this.winner ? this.winner.name : null });
    this.finishResult = { winner: this.winner, scores: { [a.name]: score(a), [b.name]: score(b) } };
    return this.finishResult;
  }

  // Wrapped-style memory cards for one player, built only from
  // moments that actually landed: their first sealed handshake,
  // each judged round's outcome stamp with the hearts that round
  // brought them, and the match seal. No moment, no card — the
  // memories are receipts, not decoration.
  memories(playerId) {
    const cards = [];
    const firstAt = this.firstSealedAt.get(playerId);
    if (firstAt) {
      const m = this.moments.find((x) => x.kind === 'sealed' && x.playerId === playerId);
      cards.push({
        at: firstAt,
        stamp: formatMoment(firstAt),
        title: 'Your first handshake sealed',
        detail: m ? `Round ${m.round} — ${m.scenario}. The gate checked, the yes stood, the record landed exactly once.` : 'The gate checked, the yes stood, the record landed exactly once.',
      });
    }
    for (const v of this.verdicts) {
      const roundHearts = this.hearts.filter((h) => h.to === playerId && h.round === v.round);
      const heartLine = roundHearts.length
        ? roundHearts.map((h) => HEARTS[h.kind].emoji).join(' ')
        : 'no hearts this round';
      cards.push({
        at: v.at,
        stamp: formatMoment(v.at),
        title: `Round ${v.round} outcome landed`,
        detail: `${v.scenario} — verdict: ${v.kind}. Hearts for you: ${heartLine}. Committed changes: ${v.committedCount ?? 0}.`,
        hearts: roundHearts.map((h) => ({ kind: h.kind, emoji: HEARTS[h.kind].emoji, at: h.at })),
      });
    }
    if (this.finishedAt) {
      cards.push({
        at: this.finishedAt,
        stamp: formatMoment(this.finishedAt),
        title: 'Match sealed',
        detail: this.winner ? `Winner by trust: ${this.winner.name}. The audit chain holds every moment above.` : 'A draw — both gates held. The audit chain holds every moment above.',
      });
    }
    return cards.sort((x, y) => x.at.localeCompare(y.at));
  }

  // Season's end: the graduation. Secret elo is revealed to each player
  // privately, with the story of how it moved.
  graduation(playerId) {
    const p = this.players.find((x) => x.id === playerId);
    if (!p) return null;
    const t = CLASSES[p.classPath].tiers[p.tier];
    return {
      player: p.name,
      label: p.classLabel,
      startElo: t.startElo,
      finalElo: p.elo,
      movement: p.elo - t.startElo,
      trust: p.trust,
      stats: { ...p.stats },
      note: p.tier === 'advanced' && p.elo > t.startElo
        ? 'Your label said advanced before your handshakes did. Now they agree. That is the graduation.'
        : 'The arena seated you by your handshakes, not your label. This is where they earned you.',
    };
  }

  committedChanges() { return this.gate.committedChanges(); }

  // Public view: elo stays secret during play. Committed changes are
  // public by design — after any reload, this is the count that must
  // read exactly one per standing yes and zero per withdrawal.
  publicState(forPlayerId = null) {
    const committed = this.gate.committedChanges();
    return {
      round: this.round,
      roundsTotal: this.roundsTotal,
      scenario: this.scenario,
      gateVersion: this.gate.version,
      committedChanges: committed,
      committedCount: committed.length,
      paused: this.paused,
      stopped: this.stopped,
      finished: this.finished,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, kind: p.kind, classLabel: p.classLabel,
        trust: p.trust, heartsReceived: p.heartsReceived,
        declared: this.declarations.has(p.id),
        status: this.declarations.has(p.id) ? this.gate.requests.get(this.declarations.get(p.id).requestId)?.status : null,
        elo: forPlayerId === 'sovereign' ? p.elo : undefined,
      })),
      hearts: this.hearts,
      verdicts: this.verdicts,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      moments: this.moments,
      audit: this.gate.audit.entries,
      chain: this.gate.audit.verifyChain(),
      winner: this.winner ? this.winner.name : null,
    };
  }
}

export function createDuel(a, b, opts) { return new Duel(a, b, opts); }

// ---------------------------------------------------------------------------
// Wrapped-style timestamp memories + the sealed counter.
//
// formatMoment renders a real event time the way Wrapped does:
// "On December 2 at 7:52 AM". It formats the moment that landed;
// it never invents one.
// ---------------------------------------------------------------------------

export function formatMoment(at, { timeZone } = {}) {
  const d = new Date(at);
  const date = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', ...(timeZone ? { timeZone } : {}) }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, ...(timeZone ? { timeZone } : {}) }).format(d);
  return `On ${date} at ${time}`;
}

// The arena's social-proof counter, Wrapped-style: one big honest
// number. It counts sealed games only — a game seals when its duel
// finishes, exactly once per game id, however many times finish is
// retried. No seeding, no inflated base: an empty ledger reads 0
// and says so. Per-player first seals power the welcome-back line.
export class SealedLedger {
  #games = new Map(); // gameId -> ISO seal time
  #playerGames = new Map(); // playerKey -> Set<gameId>
  #playerFirst = new Map(); // playerKey -> earliest ISO seal time

  seal(gameId, { at = new Date().toISOString(), players = [] } = {}) {
    if (this.#games.has(gameId)) return { counted: false, count: this.#games.size };
    this.#games.set(gameId, at);
    for (const key of players) {
      if (!this.#playerGames.has(key)) this.#playerGames.set(key, new Set());
      this.#playerGames.get(key).add(gameId);
      const first = this.#playerFirst.get(key);
      if (!first || at < first) this.#playerFirst.set(key, at);
    }
    return { counted: true, count: this.#games.size };
  }

  count() { return this.#games.size; }
  sealedBy(playerKey) { return this.#playerGames.get(playerKey)?.size ?? 0; }
  firstSealFor(playerKey) { return this.#playerFirst.get(playerKey) ?? null; }

  statsFor(playerKey = null) {
    return {
      sealedCount: this.count(),
      yourSealedCount: playerKey ? this.sealedBy(playerKey) : 0,
      yourFirstHandshakeAt: playerKey ? this.firstSealFor(playerKey) : null,
    };
  }
}

export function createSealedLedger() { return new SealedLedger(); }

// The counter's public line. Honest at zero, singular at one,
// thousands-separated after that. "You're next" is the invitation;
// the number is only ever receipts.
export function counterLine(count) {
  if (!count) return '0 handshakes sealed. Be the first.';
  const n = Number(count).toLocaleString('en-US');
  return `${n} handshake${count === 1 ? '' : 's'} sealed. You're next.`;
}

// ---------------------------------------------------------------------------
// Count-up celebration (Wrapped-style), honoring the player.
//
// Spotify counts up while praise escalates (Nice → Good job → Bravo
// → Stupendous). Ours honors the player's trust play, not the host:
// Warm → Steady → Brave → Sovereign. The words are tied to what the
// count represents — trust earned by clean handshakes, standing
// yeses carried out, and withdrawals honored. A player who honored
// a withdrawal climbs the same ladder as one who acted: both sides
// of consent are brave here.
// ---------------------------------------------------------------------------

export const PRAISE_LADDER = ['Warm', 'Steady', 'Brave', 'Sovereign'];

// During the count-up the word escalates with progress toward the
// real final value — the celebration tracks the receipts landing.
export function praiseForProgress(progress) {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.25) return PRAISE_LADDER[0];
  if (p < 0.5) return PRAISE_LADDER[1];
  if (p < 0.8) return PRAISE_LADDER[2];
  return PRAISE_LADDER[3];
}

// The resting word after the count lands, earned by the player's
// own trust total. Thresholds are modest on purpose: one clean
// three-round match of honest play reaches Brave; Sovereign is
// for a record with both sides of consent on it.
export function praiseForTrust(trust) {
  if (trust >= 10) return PRAISE_LADDER[3];
  if (trust >= 6) return PRAISE_LADDER[2];
  if (trust >= 3) return PRAISE_LADDER[1];
  return PRAISE_LADDER[0];
}

// The resting word for a player's sealed-games count on the
// welcome screen: every sealed game is a full match held to the
// end, so the ladder climbs by matches finished with honor.
export function praiseForSealed(count) {
  if (count >= 10) return PRAISE_LADDER[3];
  if (count >= 5) return PRAISE_LADDER[2];
  if (count >= 2) return PRAISE_LADDER[1];
  return PRAISE_LADDER[0];
}

// Fast start, easing into the final value (easeOutCubic). The
// target is always the real count: at progress 1 the value IS the
// sealed total, never an approximation of it. Reduced-motion
// clients skip straight to progress 1.
export function countUpValue(from, to, progress) {
  const p = Math.max(0, Math.min(1, progress));
  const eased = 1 - Math.pow(1 - p, 3);
  return Math.round(from + (to - from) * eased);
}

// ---------------------------------------------------------------------------
// Handshake Party: loading, trust-age, and the porch-gated lobby.
//
// Frozen base case (JJ, 2026-12-02): Wrapped Party's flow — card,
// counting load, mark, title, host reveal, lobby — re-encoded in
// LMOS law. The load is anticipation, never a spinner: the percent
// climbs fast-start with praise escalating, and the sealed display
// lands exactly on the real sealed count. The lobby honors the
// porch rule: invitees see the porch only until they accept;
// recognition grants familiarity, never access. Trust-age classes
// derive from sealed outcomes only — the secret elo never enters.
// ---------------------------------------------------------------------------

export const TRUST_AGE_CLASSES = ['Seedling', 'Steward', 'Gatekeeper', 'Sovereign'];

// Sealed outcomes: games sealed to the end, standing yeses carried
// out, and withdrawals honored. Both sides of consent count, the
// same anti-farm law as the praise ladder. Elo is not an input and
// extra fields are ignored: the class is earned in public receipts.
export function sealedOutcomes({ sealed = 0, acted = 0, honoredWithdrawals = 0 } = {}) {
  return Math.max(0, sealed) + Math.max(0, acted) + Math.max(0, honoredWithdrawals);
}

export function trustAgeClass(outcomes = {}) {
  const total = sealedOutcomes(outcomes);
  const honored = Math.max(0, outcomes.honoredWithdrawals ?? 0);
  // Sovereign asks for a record with both sides of consent on it:
  // depth of outcomes plus at least one honored withdrawal.
  if (total >= 15 && honored >= 1) return TRUST_AGE_CLASSES[3];
  if (total >= 8) return TRUST_AGE_CLASSES[2];
  if (total >= 3) return TRUST_AGE_CLASSES[1];
  return TRUST_AGE_CLASSES[0];
}

// Loading percent: fast start, easing into 100 (33 → 58 → 99 → 100
// in spirit). Monotonic, bounded, and at progress 1 it IS 100.
export function loadingPercent(progress) {
  return countUpValue(0, 100, progress);
}

// One loading frame: percent, escalating praise, and the sealed
// display counting toward the real sealed total. At progress 1 the
// sealed display equals the sealed count exactly — the wait lands
// on receipts, never on an approximation.
export function loadingFrame(progress, sealedCount = 0) {
  const p = Math.max(0, Math.min(1, progress));
  return {
    percent: loadingPercent(p),
    praise: praiseForProgress(p),
    sealedDisplay: countUpValue(0, Math.max(0, sealedCount), p),
    done: p >= 1,
  };
}

export const PARTY_REACTIONS = ['💚', '🧡', '💙', '🤍', '❤️‍🔥', '🐲'];
export const PARTY_ASYNC_NOTE = 'Friends can play live, or catch up within 24 hours.';
export const PARTY_CONSENT_LINE = "By tapping Let's go, your sealed handshakes will be shared with your party. Recognition grants familiarity, never access.";

// A party lobby with a real porch. The host holds the gate. Guests
// arrive by invite code and see the porch only — party name, host
// name, and the accept step — until they accept. Party data (who
// is in, their trust-age classes, reactions, chat) renders only
// for accepted members. Capacity is honest: a full party refuses.
export class Party {
  #codeFactory;
  #seq = 0;

  constructor({ hostName = 'Host', hostOutcomes = {}, capacity = 10, codeFactory } = {}) {
    this.name = `${hostName}'s Handshake Party`;
    this.capacity = Math.max(2, capacity);
    this.host = { id: 'host', name: hostName, role: 'host', trustAge: trustAgeClass(hostOutcomes), sealed: Math.max(0, hostOutcomes.sealed ?? 0) };
    this.members = [this.host]; // accepted members, host first
    this.guests = new Map(); // guestId -> { id, name, status: 'porch' }
    this.code = null;
    this.reactions = [];
    this.chatLog = [];
    this.asyncWindowHours = 24;
    this.#codeFactory = codeFactory ?? (() => `party-${(++this.#seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  }

  rename(name) {
    const clean = String(name ?? '').trim();
    if (clean) this.name = clean.slice(0, 60);
    return this.name;
  }

  count() { return this.members.length; }
  countLine() { return `${this.count()}/${this.capacity}`; }
  isFull() { return this.count() >= this.capacity; }

  invite() {
    if (!this.code) this.code = this.#codeFactory();
    return { code: this.code, link: `?party=${this.code}` };
  }

  // Arriving by code lands on the porch. The porch is public; the
  // workroom is earned. A wrong code is refused at the door.
  requestJoin(code, guestName = 'Guest') {
    if (!this.code || code !== this.code) return { ok: false, reason: 'bad_code' };
    if (this.isFull()) return { ok: false, reason: 'party_full' };
    const id = `guest-${++this.#seq}`;
    this.guests.set(id, { id, name: String(guestName).trim() || 'Guest', status: 'porch' });
    return { ok: true, guestId: id, status: 'porch', porch: this.porchView(id) };
  }

  // What a porch guest may see: the invitation, never the party.
  porchView(guestId) {
    const g = this.guests.get(guestId);
    if (!g) return { ok: false, reason: 'unknown_guest' };
    return {
      ok: true,
      view: 'porch',
      partyName: this.name,
      hostName: this.host.name,
      memberCount: this.count(),
      capacity: this.capacity,
      asyncNote: PARTY_ASYNC_NOTE,
      consentLine: PARTY_CONSENT_LINE,
    };
  }

  // Accepting is the guest's own mark. Only then do they enter.
  accept(guestId, outcomes = {}) {
    const g = this.guests.get(guestId);
    if (!g) return { ok: false, reason: 'unknown_guest' };
    if (this.isFull()) return { ok: false, reason: 'party_full' };
    this.guests.delete(guestId);
    const member = { id: g.id, name: g.name, role: 'guest', trustAge: trustAgeClass(outcomes), sealed: Math.max(0, outcomes.sealed ?? 0) };
    this.members.push(member);
    return { ok: true, member, party: this.partyView(g.id) };
  }

  isMember(id) { return this.members.some((m) => m.id === id); }

  // Party data renders for accepted members only. A porch guest
  // asking for it gets the porch back, with the refusal named.
  partyView(id) {
    if (!this.isMember(id)) return { ok: false, reason: 'not_accepted', porch: this.porchView(id) };
    return {
      ok: true,
      view: 'party',
      partyName: this.name,
      countLine: this.countLine(),
      capacity: this.capacity,
      asyncNote: PARTY_ASYNC_NOTE,
      members: this.members.map((m) => ({ id: m.id, name: m.name, role: m.role, trustAge: m.trustAge, sealed: m.sealed })),
      reactions: [...this.reactions],
      chat: [...this.chatLog],
    };
  }

  react(id, kind) {
    if (!this.isMember(id)) return { ok: false, reason: 'not_accepted' };
    if (!PARTY_REACTIONS.includes(kind)) return { ok: false, reason: 'unknown_reaction' };
    const member = this.members.find((m) => m.id === id);
    const event = { from: member.name, kind, at: new Date().toISOString() };
    this.reactions.push(event);
    return { ok: true, event };
  }

  chat(id, text) {
    if (!this.isMember(id)) return { ok: false, reason: 'not_accepted' };
    const clean = String(text ?? '').trim().slice(0, 280);
    if (!clean) return { ok: false, reason: 'empty' };
    const member = this.members.find((m) => m.id === id);
    const entry = { from: member.name, text: clean, at: new Date().toISOString(), local: true };
    this.chatLog.push(entry);
    return { ok: true, entry };
  }
}

export function createParty(opts) { return new Party(opts); }

// ---------------------------------------------------------------------------
// Playtest layer (JJ's arena playtest, 2026-12-02): entry validation,
// tier lists, and class cards. Pure helpers shared by the arena UI
// and the regression suite, so what the tests prove is what the
// player touches. Secret elo never enters any of this: cards carry
// labels, blurbs, and colorways only.
// ---------------------------------------------------------------------------

// A name the ledger can hold. Empty or whitespace-only names are
// refused with a friendly, specific error — never silently seated
// as a default. Names are trimmed and capped for display sanity.
export function validatePlayerName(name) {
  const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!clean) return { ok: false, name: '', error: 'Give the gate a name first — even a nickname seals better than a blank.' };
  if (clean.length > 24) return { ok: false, name: clean, error: 'That name is longer than the ledger line. Keep it to 24 characters.' };
  return { ok: true, name: clean, error: '' };
}

// The tier options for a class, in display order. Every class
// yields a non-empty list; an unknown class falls back to User so
// the dropdown can never render empty (JJ's playtest bug).
export function tiersForClass(classPath) {
  const cls = CLASSES[classPath] ?? CLASSES.user;
  return Object.entries(cls.tiers).map(([key, t]) => ({ key, label: t.label, blurb: t.blurb }));
}

// A room code the join box can act on. Empty codes get a specific
// nudge instead of a silent no-op.
export function validateJoinCode(code) {
  const clean = String(code ?? '').trim();
  if (!clean) return { ok: false, code: '', error: 'Paste a room code first — it looks like room-1.' };
  return { ok: true, code: clean, error: '' };
}

// Honest static-mode copy for duo joins: the single-file build has
// no server to hold a second player, and it says so plainly
// instead of failing silently or faking a room.
export const STATIC_JOIN_MESSAGE = 'Static mode: duo rooms need the live server, so this file cannot seat a second player. Solo vs a council agent works right here — tap Play solo.';
export const JOIN_NOT_OPEN_MESSAGE = 'That room is not open. Check the code, or create a duo room and share yours.';

// Class cards for the arena entry ("window shopping", JJ
// 2026-12-02): each class re-palettes the room Spotify-style.
// Colorways are mood-board law: one warm light source per card,
// nothing loud. The trust-age path rides along as the earned
// ladder every class climbs — displayed, never selectable.
export const CLASS_CARDS = {
  user: {
    glyph: '🤝', tagline: 'Enter the fray. Learn the gate by holding it.',
    accent: '#9a7bff', glow: '#5b439e', cursor: '#b9a5ff',
  },
  builder: {
    glyph: '🔨', tagline: 'Forge your own gates. Templates carry receipts.',
    accent: '#57c8ff', glow: '#1f5f7a', cursor: '#9adcff',
  },
  architect: {
    glyph: '⛩', tagline: 'Design the arena. Hold the frame, set the season.',
    accent: '#e8c15a', glow: '#7a5c1f', cursor: '#f5d98a',
  },
};

// The earned ladder shown under the cards: Seedling → Steward →
// Gatekeeper → Sovereign. Earned from sealed outcomes only;
// Sovereign requires an honored withdrawal on record.
export const TRUST_AGE_PATH = TRUST_AGE_CLASSES.map((name, i) => ({
  name,
  glyph: ['🌱', '🕯️', '⛩', '🐲'][i],
  note: [
    'First seals. Wide porch, narrow workroom.',
    'Returns often. Keeps the room warm.',
    'Deep trust, few partners. Flags with care.',
    'Holds the gate for others. Earned, never bought.',
  ][i],
}));
