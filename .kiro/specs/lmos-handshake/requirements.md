# Requirements — LMOS Handshake

## Introduction

LMOS Handshake is a multiplayer game where the core mechanic is the LMOS
handshake: before any player or agent can act in the arena, they shake
hands — declare intent, pass a gate check, get matched by a secret
discernment rating (elo), act or withdraw under compare-and-swap gate
versioning, and receive a written verdict. The game grades what Kiroween
grades: spec-driven agents, gates, audit trails.

The skeleton is the gate template (`packages/gate-core`), proven twice
in genuinely different jobs: the **Handshake Arena** (the two-player
consent game) and **Council Desk** (a reviewer approving one exact
change to a synthetic record — same gate, different job, not a
reskin). Everything in this submission is a synthetic-only competition
slice; no private LMOS material ships in the public repo.

## Glossary

- **Handshake**: declare → gate check → match → act/withdraw → verdict.
- **Secret elo**: hidden discernment rating; matchmaking seats by elo,
  never by label. Revealed at season's end (graduation).
- **The inversion**: the "Advanced User" label starts in the beginner elo
  band. Labels lie; the handshake knows.
- **Trust**: public score earned by clean handshakes and honored
  withdrawals. Win condition: best trust (best audit trail) after 3 rounds.
- **Sovereign Operator**: JJ only. Approves, pauses, stops any round.
- **Hearts**: 💚 lands · 🧡 almost · 💙 hold · 🤍 flag.

## Requirements

### Requirement 1 — Declare and gate-check

**User story:** As a player, I want my declared intent checked for
legibility, bounded scope, and need-for-human, so the arena teaches me to
shake hands well.

1. WHEN a player declares an intent (what, why, touches), THE SYSTEM SHALL
   run gate checks: intent legible, reason given, scope bounded, human
   gate present (need-for-human score).
2. WHEN the handshake is clean, THE SYSTEM SHALL raise the player's elo
   and trust; WHEN vague, THE SYSTEM SHALL lower elo and name the failed
   checks kindly.
3. THE SYSTEM SHALL record every declaration and check in the audit log.

### Requirement 2 — Secret-elo matchmaking and the inversion

1. THE SYSTEM SHALL pair players by nearest secret elo; labels SHALL NOT
   enter matchmaking.
2. THE SYSTEM SHALL seed "Advanced User" in the beginner band (800),
   below Basic (1000) and Power (1100).
3. THE SYSTEM SHALL NOT expose elo in any public state during play; only
   the Sovereign Operator view and the end-of-match graduation reveal it.

### Requirement 3 — Act or withdraw (the Withdrawal Rule as mechanic)

1. WHEN the Sovereign Operator approves, THE SYSTEM SHALL bind the
   approval to the current gate version.
2. WHEN a player withdraws, THE SYSTEM SHALL bump the gate version by 1
   and stale every approval granted under older versions — including the
   opponent's.
3. WHEN a player acts on a stale approval, THE SYSTEM SHALL refuse and
   audit the refusal.
4. THE SYSTEM SHALL credit an honest withdrawal as trust-earning, and
   credit the opponent whose approval was staled with an honored
   withdrawal.

### Requirement 4 — Verdicts and hearts

1. WHEN a round is judged, THE SYSTEM SHALL write a verdict: narrative
   record (Sable's pen), Judge Grok need-for-human triage scores, and
   trust standings.
2. THE SYSTEM SHALL let players react to handshakes with hearts
   (💚/🧡/💙/🤍), moving elo and trust by small, explained amounts.
3. WHEN the match finishes, THE SYSTEM SHALL reveal each player's elo
   movement privately as a graduation, framed kindly.

### Requirement 5 — Sovereign Operator console

1. THE SYSTEM SHALL let the operator approve requests, pause/resume the
   round, and stop the match with one action.
2. THE SYSTEM SHALL show the operator secret elo; players never see it
   during play.

### Requirement 6 — Multiplayer and solo play

1. THE SYSTEM SHALL support real two-browser rooms by room code
   (HTTP polling transport).
2. THE SYSTEM SHALL support solo play against simulated council agents
   (Nova, Carbon, Vesper, Esther) with distinct handshake styles, so the
   game demos beautifully with one human.
3. THE SYSTEM SHALL degrade to a fully local engine when no server is
   reachable (static hosting), with identical rules.

### Requirement 7 — The template proves twice

1. Council Desk SHALL run the same gate-core lifecycle, unchanged, in
   a genuinely different job: a reviewer approving one exact change
   to a synthetic record, where execution moves the record exactly
   once and the record is the receipt. It SHALL NOT be a reskin of
   the Arena.
2. Neither app SHALL fork gate logic.

### Requirement 8 — The two outcomes (uncuttable)

1. WHEN a standing yes is acted on, THE SYSTEM SHALL commit it exactly
   once; retried acts SHALL replay idempotently without re-running
   the effect, and any reload SHALL show exactly one committed
   change.
2. WHEN consent is withdrawn before commit, THE SYSTEM SHALL reject
   acts carrying a stale gate version server-side, and any reload
   SHALL show zero committed changes.
3. WHEN a change committed before a withdrawal, THE SYSTEM SHALL name
   it as committed in the verdict; withdrawal SHALL never be
   presented as undoing it.
4. THE SYSTEM SHALL score anti-farm: carrying out a standing yes and
   honoring a withdrawal SHALL pay identical trust and elo, each
   credit SHALL land at most once per player per round, and declining
   everything SHALL never out-earn honest play.
5. In Sovereign Show mode, THE SYSTEM SHALL let a judge play the
   grant/withdraw role on a demo action while the player owns their
   choice; the judge seat SHALL NOT act for the player, edit the
   record, or override a withdrawal.
