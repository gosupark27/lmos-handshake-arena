# Design — LMOS Handshake

## Overview

One template, two bodies. `packages/gate-core` holds the gate (CAS
versioning, audit chain, need-for-human scoring) and the handshake engine
(classes, secret elo, gate checks, duels, verdicts). The Arena is a game
client + a zero-dependency room server; Council Desk is the same template
running council decisions.

```mermaid
flowchart LR
  D[Declare intent] --> G[Gate check<br/>legible · bounded · scored]
  G --> M[Secret-elo match]
  M --> A[Act] & W[Withdraw → version+1]
  W --> S[Opponent approval goes stale]
  A --> V[Verdict: Sable writes,<br/>Judge Grok scores]
  S --> V
  V --> E[Elo + trust update]
```

## Components

### gate-core (`src/index.js`)
`Gate` with compare-and-swap versioning, `AuditLog` (append-only,
hash-chained), `scoreNeedForHuman` (deterministic 0–100, threshold 70).
`execute` is idempotent: a retried act replays the original commit
(`alreadyExecuted`) without re-running the effect or adding a second
`request.executed` entry. `committedChanges()` derives the ledger of
landed actions from executed requests, so any reload (snapshot, fresh
state read) shows exactly one committed change per standing yes and
zero per withdrawal. Callers name the gate version they saw; the
authoritative Gate rejects stale versions server-side.

### handshake engine (`src/handshake.js`)
- `CLASSES`: User (Basic 1000 / Power 1100 / **Advanced 800 — inverted**),
  Builder (Tinker / Smith / Master Builder), Architect (Draftsman /
  Frameholder / Sovereign Architect).
- `gateCheck(intent)`: legibility, reason, bounded scope, need-for-human.
- `matchPlayers`: nearest-elo pairing; labels never consulted.
- `Duel`: 3 rounds over scenario cards; declare/approve/act/withdraw run
  on the shared `Gate`; `judgeRound` writes the verdict (narrative line +
  Judge Grok triage scores + trust + committed list). Verdict honesty:
  a change committed before a withdrawal is named as standing —
  withdrawal never pretends to undo it. `graduation` reveals elo
  movement.
- `SCORING` (anti-farm): standing-yes acts and honored withdrawals pay
  identical trust/elo; honest withdrawals pay a small credit only from
  clean declarations; every credit lands once per player per round
  (re-declares, retries, and heart repeats replay the record, not the
  reward). Declining everything cannot farm mastery (P9).
- `publicState()`: elo stripped; `publicState('sovereign')` includes
  it. Both carry `committedChanges`/`committedCount` — the reload
  receipt for the two outcomes.

### Arena server (`apps/handshake-arena/server.mjs`)
Node HTTP, in-memory rooms, JSON API + polling. Solo mode seats a
simulated council agent (Nova spark / Carbon precise / Vesper measured —
withdraws to demo the rule / Esther clean). Bots act on timers after the
human declares.

### Arena client (`apps/handshake-arena/index.html`)
Lobby (name, class, tier with the inversion explained kindly), scenario
card with the committed-changes counter, player cards with hearts
reactions, declare form with live gate check output, Sovereign
Operator console (pause/stop/judge) plus the Sovereign Show **judge
seat**: Grant / Withdraw grant on a demo action, where the judge plays
the consent role and the player owns their choice — the seat cannot
act for the player, edit the record, or override a withdrawal. Act
buttons send the gate version the tab saw, so stale tabs are refused
by the server; committed actions offer an honest retry that replays
without double-landing. Verdict feed (with per-round committed count),
audit panel, graduation reveal. Falls back to a local engine (same
modules, in-browser) when the API is unreachable, so static hosting
still plays.

### Council Desk (`apps/council-desk/`)
The second proof, a genuinely different job on the same `Gate`: a
reviewer approves one exact change to a synthetic record (field, old
value, new value). Execution applies the change once and the record
is the receipt; withdrawal before execution leaves the record
untouched. Same gate, different jobs — not a reskin of the Arena.

## Correctness properties (property-based tests)

- **P1** A stale approval never executes.
- **P2** The audit chain verifies after any op sequence.
- **P3** Scores always in [0, 100].
- **P4** Agents never approve human-required work.
- **P5** Gate version +1 per withdrawal, never decreases.
- **P6** Elo never appears in public state during play.
- **P7** Clean declarations never lower elo; vague ones never raise it.
- **P8** Retries never double-commit: the effect runs at most once and
  the ledger holds at most one committed change per request (zero if
  withdrawn first).
- **P9** For any number of rounds, decline-everything never out-earns
  honest standing-yes play in trust or elo.
- **P10** (HUMAN-GATE) A needs-human action executes only under a
  present, current human mark: missing, agent, and stale marks fail
  closed, and execute re-checks the mark's kind, not just status.

Esther's uncuttable tests sit above the properties: (1a) a standing
yes commits exactly once under retries, reload shows one committed
change; (1b) a withdrawal before commit blocks the old yes from a
stale tab, rejected server-side, reload shows zero. Both are tested
at gate, duel, and live-server level and must never be cut. Judge
Grok's HUMAN-GATE tests sit beside them: no mark, no move — proven
at gate, duel, live-server, and Council Desk level.

## Design decisions on the open seams

- **Transport**: real rooms over HTTP polling (1.2s) + async-friendly
  round structure; solo bots guarantee a beautiful demo. Websockets were
  unnecessary weight for a turn-based handshake.
- **Secret elo**: hidden during play, revealed at graduation with the
  movement story. Kindness is a mechanic: the reveal is framed as
  earning your seat, never as exposure.
- **Win condition**: best trust (best audit trail) after 3 rounds —
  clean handshakes, standing-yes acts and honored withdrawals at
  parity, 💚 hearts. Last-gate-standing was rejected: the arena
  rewards how you shake hands, not who falls. Anti-farm scoring
  (per-round credit caps, parity between the two consent paths)
  keeps decline-everything from farming the win.
- **Cut order (Esther's)**: live persona opponents → secret
  matchmaking/numeric elo → class progression → set dressing. Keep
  always: two joinable seats, one action per app, server-enforced
  gate, short written verdict, the two uncuttable tests. Day 3 is
  cold run + recording; the repo and video are a synthetic-only
  competition slice.
- **The inversion**: the player is told at the lobby that labels don't
  seat you. The secret is the number, not the rule.
