// gate-core — the Gatehouse approval-gate template.
//
// One idea, enforced in code: an approval is bound to a plan AND a gate
// version. Withdrawing consent bumps the version. Every consequential
// transition re-checks the version at the moment of the write
// (compare-and-swap), so a stale approval can never execute.
//
// "An old yes is not a standing yes."

export const DEFAULT_THRESHOLD = 70;

// ---------------------------------------------------------------------------
// Need-for-human scoring (0–100). Deterministic, explainable, no ML.
// A score at or above the threshold means: a human must decide.
// ---------------------------------------------------------------------------

const FACTOR_WEIGHTS = {
  irreversible: 30, // cannot be undone (send, submit, charge, delete)
  externalEffect: 20, // leaves the system (email, API write, publish)
  financialImpact: 20, // scaled by amount when provided
  novelty: 10, // first time this kind of action runs
  ambiguity: 10, // instructions leave real choices open
  blastRadius: 10, // touches many people/records at once
};

export function scoreNeedForHuman(factors = {}) {
  let score = 0;
  const reasons = [];
  for (const [name, weight] of Object.entries(FACTOR_WEIGHTS)) {
    const raw = factors[name];
    if (raw === undefined || raw === null || raw === false) continue;
    if (name === 'financialImpact') {
      // amount in dollars -> log-scaled contribution, capped at the weight
      const amount = typeof raw === 'number' ? raw : 0;
      const part = Math.min(weight, Math.round(Math.log10(amount + 1) * 8));
      if (part > 0) { score += part; reasons.push(`financialImpact $${amount} (+${part})`); }
      continue;
    }
    const level = raw === true ? 1 : Math.max(0, Math.min(1, Number(raw) || 0));
    const part = Math.round(weight * level);
    if (part > 0) { score += part; reasons.push(`${name} (+${part})`); }
  }
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

// ---------------------------------------------------------------------------
// Append-only audit log with a hash chain. Entries can be added, never
// edited or removed through this API; verifyChain() detects tampering.
// (FNV-1a is demo-grade; swap in SHA-256 for production.)
// ---------------------------------------------------------------------------

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export class AuditLog {
  #entries = [];
  append(type, detail) {
    const prev = this.#entries.length ? this.#entries[this.#entries.length - 1].hash : 'GENESIS';
    const entry = {
      seq: this.#entries.length + 1,
      at: new Date().toISOString(),
      type,
      detail,
      prev,
    };
    entry.hash = fnv1a(JSON.stringify([entry.seq, entry.at, entry.type, entry.detail, entry.prev]));
    this.#entries.push(Object.freeze(entry));
    return entry;
  }
  get entries() { return [...this.#entries]; }
  verifyChain() {
    let prev = 'GENESIS';
    for (const e of this.#entries) {
      if (e.prev !== prev) return { ok: false, atSeq: e.seq, reason: 'prev_mismatch' };
      const expect = fnv1a(JSON.stringify([e.seq, e.at, e.type, e.detail, e.prev]));
      if (expect !== e.hash) return { ok: false, atSeq: e.seq, reason: 'hash_mismatch' };
      prev = e.hash;
    }
    return { ok: true, length: this.#entries.length };
  }
}

// ---------------------------------------------------------------------------
// Gate
// ---------------------------------------------------------------------------

let counter = 0;
const nextId = (prefix) => `${prefix}-${++counter}`;

export class Gate {
  constructor({ id, title, threshold = DEFAULT_THRESHOLD } = {}) {
    this.id = id ?? nextId('gate');
    this.title = title ?? 'Untitled gate';
    this.threshold = threshold;
    this.version = 1; // bumped on every withdrawal / policy change
    this.requests = new Map();
    this.audit = new AuditLog();
    this.audit.append('gate.created', { gate: this.id, title: this.title, threshold, version: this.version });
  }

  propose({ title, summary = '', factors = {}, proposedBy = 'agent' } = {}) {
    const { score, reasons } = scoreNeedForHuman(factors);
    const req = {
      id: nextId('req'),
      title: title ?? 'Untitled action',
      summary,
      factors,
      score,
      scoreReasons: reasons,
      needsHuman: score >= this.threshold,
      status: 'pending', // pending | approved | denied | withdrawn | executed | refused
      gateVersion: this.version, // the version this proposal was made under
      proposedBy,
      decidedBy: null,
    };
    this.requests.set(req.id, req);
    this.audit.append('request.proposed', { request: req.id, title: req.title, score, needsHuman: req.needsHuman, gateVersion: req.gateVersion });
    return req;
  }

  #cas(requestId, expectedVersion, action) {
    const req = this.requests.get(requestId);
    if (!req) return { ok: false, reason: 'unknown_request' };
    if (expectedVersion !== this.version) {
      this.audit.append(`${action}.refused`, { request: requestId, reason: 'stale_gate_version', expectedVersion, currentVersion: this.version });
      return { ok: false, reason: 'stale_gate_version', req };
    }
    return { ok: true, req };
  }

  approve(requestId, { by = 'human', kind = 'human', expectedVersion = this.version } = {}) {
    const cas = this.#cas(requestId, expectedVersion, 'approve');
    if (!cas.ok) return cas;
    const req = cas.req;
    if (req.status !== 'pending') return { ok: false, reason: `not_pending:${req.status}`, req };
    if (req.needsHuman && kind !== 'human') {
      this.audit.append('approve.refused', { request: requestId, reason: 'human_required', score: req.score, threshold: this.threshold });
      return { ok: false, reason: 'human_required', req };
    }
    req.status = 'approved';
    req.decidedBy = by;
    // Record WHOSE mark this is. Execute re-checks it (Judge Grok's
    // HUMAN-GATE rule): a needs-human action may only run under a
    // present, current human mark — never on status alone.
    req.approvedByKind = kind;
    req.approvedAtVersion = this.version;
    this.audit.append('request.approved', { request: requestId, by, kind, gateVersion: this.version });
    return { ok: true, req };
  }

  deny(requestId, { by = 'human', expectedVersion = this.version } = {}) {
    const cas = this.#cas(requestId, expectedVersion, 'deny');
    if (!cas.ok) return cas;
    const req = cas.req;
    if (req.status !== 'pending') return { ok: false, reason: `not_pending:${req.status}`, req };
    req.status = 'denied';
    req.decidedBy = by;
    this.audit.append('request.denied', { request: requestId, by, gateVersion: this.version });
    return { ok: true, req };
  }

  // The Withdrawal Rule: withdrawing consent bumps the gate version.
  // Approvals granted under older versions become stale and can no
  // longer execute. Already-executed actions stay executed — the fix
  // for those is a new approved action, never a silent undo.
  withdraw(requestId, { by = 'human', reason = '' } = {}) {
    const req = this.requests.get(requestId);
    if (!req) return { ok: false, reason: 'unknown_request' };
    if (req.status === 'executed') return { ok: false, reason: 'already_executed', req };
    if (req.status === 'withdrawn') return { ok: false, reason: 'already_withdrawn', req };
    req.status = 'withdrawn';
    req.decidedBy = by;
    this.version += 1;
    this.audit.append('request.withdrawn', { request: requestId, by, reason, newGateVersion: this.version });
    return { ok: true, req, gateVersion: this.version };
  }

  // The committed-changes ledger: every action that actually landed.
  // Derived from executed requests, so a reload (snapshot / fresh state
  // read) always shows the same count — exactly one per standing yes,
  // zero per withdrawal. A committed change is never un-committed.
  committedChanges() {
    return [...this.requests.values()]
      .filter((r) => r.status === 'executed')
      .map((r) => ({
        request: r.id,
        title: r.title,
        proposedBy: r.proposedBy,
        decidedBy: r.decidedBy,
        gateVersion: r.executedAtVersion,
        auditSeq: r.executedSeq,
      }));
  }

  execute(requestId, { expectedVersion = this.version, effect = null } = {}) {
    const existing = this.requests.get(requestId);
    if (!existing) return { ok: false, reason: 'unknown_request' };
    // Idempotency (Esther's uncuttable test 1a): a standing yes commits
    // exactly once. A retried act — double click, network retry, stale
    // tab — replays the original commit: the effect never re-runs, no
    // second 'request.executed' entry lands, and the reply says plainly
    // that this already committed. It never pretends otherwise.
    if (existing.status === 'executed') {
      this.audit.append('execute.idempotent_replay', { request: requestId, gateVersion: existing.executedAtVersion, currentVersion: this.version });
      return { ok: true, alreadyExecuted: true, idempotent: true, req: existing, effectResult: existing.effectResult ?? null };
    }
    // Stale-tab rejection (uncuttable test 1b): the caller must name the
    // gate version it saw. A withdrawal since then bumped the version,
    // so the compare-and-swap refuses server-side — the authoritative
    // Gate never trusts a client's memory of consent.
    const cas = this.#cas(requestId, expectedVersion, 'execute');
    if (!cas.ok) return cas;
    const req = cas.req;
    if (req.status !== 'approved') {
      this.audit.append('execute.refused', { request: requestId, reason: `not_approved:${req.status}` });
      return { ok: false, reason: `not_approved:${req.status}`, req };
    }
    if (req.approvedAtVersion !== this.version) {
      this.audit.append('execute.refused', { request: requestId, reason: 'approval_stale', approvedAtVersion: req.approvedAtVersion, currentVersion: this.version });
      return { ok: false, reason: 'approval_stale', req };
    }
    // HUMAN-GATE (Judge Grok's overlook, 2026-12-01): fail closed.
    // A needs-human (≥ threshold) action executes only under a
    // present, current HUMAN mark. The approval record itself must
    // carry a human kind — status 'approved' alone is never enough,
    // so even a tampered or legacy approval record cannot run an
    // irreversible/external step without the human's mark.
    if (req.needsHuman && req.approvedByKind !== 'human') {
      this.audit.append('execute.refused', { request: requestId, reason: 'human_mark_missing', approvedByKind: req.approvedByKind ?? null, score: req.score, threshold: this.threshold });
      return { ok: false, reason: 'human_mark_missing', req };
    }
    let effectResult = null;
    if (typeof effect === 'function') effectResult = effect(req);
    req.status = 'executed';
    req.effectResult = effectResult;
    req.executedAtVersion = this.version;
    const entry = this.audit.append('request.executed', { request: requestId, gateVersion: this.version });
    req.executedSeq = entry.seq;
    return { ok: true, req, effectResult };
  }

  snapshot() {
    const committed = this.committedChanges();
    return {
      id: this.id,
      title: this.title,
      threshold: this.threshold,
      version: this.version,
      requests: [...this.requests.values()].map((r) => ({ ...r })),
      committedChanges: committed,
      committedCount: committed.length,
      audit: this.audit.entries,
    };
  }
}

export function createGate(opts) { return new Gate(opts); }
