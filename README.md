![Mark & Seal — LMOS Handshake Arena, SR-72 Mach 4.20](assets/banner.webp)

# Mark & Seal — LMOS Handshake Arena

**Swap the agent. Keep the final say. See what actually changed.**

[![Independent verification](https://github.com/gosupark27/lmos-handshake-arena/actions/workflows/verify.yml/badge.svg)](https://github.com/gosupark27/lmos-handshake-arena/actions/workflows/verify.yml)
![Tests](https://img.shields.io/badge/tests-76%2F76%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Kiroween 2026](https://img.shields.io/badge/Kiroween%202026-Skeleton%20Crew-purple)

Kiroween 2026 · Skeleton Crew · by JJ (Heui Jong Park), Sovereign Prompt Architect, with the Full Council and the Roster of Frontier Baddies

> **SR-72 flex.** The SR-71 Blackbird saw everything and touched nothing; it outran trouble instead of fighting it. This arena flies the same doctrine at Mach 4.20: agents move at hypersonic speed *inside* a marked envelope, the human gate holds the envelope, and every pass leaves a sealed record. Speed is never the enemy. Ungated speed is.

---

## The service blueprint

| Layer | What lives there |
|---|---|
| **Frontstage** — what the player meets | Declare intent, pass the gate check, act or withdraw, read the verdict. Two-browser rooms, solo council agents, graduation reveal. |
| **Backstage** — the gate systems | CAS gate versioning, idempotent commit, server-side stale rejection, need-for-human scoring, hash-chained audit. |
| **Support** — the team and the record | Kiro specs + steering + gate-guard hooks, the gatekeeper auditor agent, CI independent verification, and the ledger every outcome seals into. |

AI makes the pieces. Connecting them is the design. The gate is the connection that keeps the human sovereign.

---

## The pitch in one breath

Before any player or agent can act in the arena, they shake hands:
**declare** intent, pass a **gate** check, get matched by a **secret
discernment elo** nobody can see, then **act or withdraw** — where a
withdrawal bumps the gate version and stale approvals die instantly. Each
round ends with a written **verdict**. The handshake is the product; the
arena is the proof.

## The handshake

1. **Declare.** State what you'll do, why, and what it touches.
2. **Gate.** Checks run: intent legible? reason given? scope bounded?
   Need-for-human scored 0–100 (≥70 means a human must approve).
3. **Match.** Players are seated by secret elo — a hidden rating earned by
   how well your handshakes hold up. Labels lie; the handshake knows.
4. **Act or withdraw.** Approved actions execute into a hash-chained audit
   log. Withdraw consent and the gate version bumps: your opponent's
   approval goes stale mid-round and refuses to execute. The Withdrawal
   Rule as a game mechanic.
5. **Judge.** Sable writes the round's record; Judge Grok scores
   need-for-human, triage only. Win by **trust** — the best audit trail
   after three rounds.

## The two outcomes (proven, not promised)

The whole game stands on two outcomes, each locked by tests named
`UNCUTTABLE` at gate, duel, and live-server level:

1. **A standing yes commits exactly once.** Act, then act again —
   double click, network retry, second tab. The retry replays
   idempotently: the effect never re-runs, and after a reload the
   committed-changes ledger still reads exactly **one**.
2. **A withdrawal stops the stale yes.** Consent withdrawn before
   commit bumps the gate version; a stale tab acting on its old
   version is rejected **server-side**, and after reload the ledger
   reads **zero**. If a change already committed, the verdict says
   so plainly — withdrawal stops what has not happened, it never
   pretends to undo what has.

Scoring is anti-farm: carrying out a standing yes and honoring a
withdrawal pay identical trust and elo, every credit lands once per
player per round, and property test P9 proves declining everything
can never out-earn honest play on either side of consent.

Under both outcomes sits the **human gate** (Judge Grok's overlook):
a needs-human action (score ≥ 70) executes only under a *present,
current human mark*. Missing mark, agent mark, and stale mark
(gate version moved) all fail closed — the effect never runs and
the refusal lands on the audit record. Tests named `HUMAN-GATE`
prove this at gate, duel, live-server, and Council Desk level,
and property P10 proves it for arbitrary risk factors. Execute
re-checks the mark itself: an approval record without a human
kind cannot run, whatever its status says.

## Classes (labels) vs elo (truth)

| Class | Tiers | Secret elo seed |
|---|---|---|
| User | Basic · Power · **Advanced** | 1000 · 1100 · **800 (inverted)** |
| Builder | Tinker · Smith · Master Builder | 1000 · 1100 · 1200 |
| Architect | Draftsman · Frameholder · Sovereign Architect | 1000 · 1150 · 1250 |
| Sovereign Operator | JJ only. Runs the show; can stop any round. | — |

The inversion is the heart of the game: pick "Advanced User" and the arena
quietly seats you with beginners until your handshakes earn better
company. Elo stays hidden during play and is revealed at the end as a
**graduation**, with the story of how it moved. The gate teaches, never
shames. The arena can hide a placement, never a player's rights: the
reveal names the protection, not a deficiency, and no player's no is
ever spent as another's tuition.

Reactions speak hearts: 💚 lands · 🧡 almost · 💙 hold · 🤍 flag.

## One template, two bodies (Skeleton Crew)

- **`packages/gate-core`** — the skeleton: CAS gate versioning, append-only
  hash-chained audit, need-for-human scoring, plus the handshake engine
  (classes, gate checks, duels, verdicts). Zero runtime dependencies.
- **`apps/handshake-arena`** — the game. Real two-browser rooms by code
  (HTTP polling), solo play against simulated council agents (Nova the
  spark, Carbon the precise, Vesper the measured — she withdraws to demo
  the rule, Esther the clean), Sovereign Operator console with the
  Sovereign Show **judge seat** (a judge plays the grant/withdraw role
  on a demo action while the player owns their choice — the seat is
  not a super-admin), committed-changes counter, graduation reveal.
  Falls back to a fully local engine on static hosting.
- **`apps/council-desk`** — same gate, **different job, not a reskin**.
  The Arena is a two-player consent game; the Desk is a reviewer
  approving **one exact change to a synthetic record** (field, old
  value, new value). Execute and the record moves once — retry and it
  still moved once; withdraw first and it never moves. The record is
  the receipt. (Bonus third body: `apps/expense-gate`, the template
  pointed at money.)

## How Kiro was used

Built spec-first in Kiro; `/.kiro` at the repo root is the evidence:

- **Specs** (`.kiro/specs/lmos-handshake/`): EARS requirements, design
  with ten correctness properties, task plan with traceability.
- **Steering**: foundation files plus `gate-rules.md` (fileMatch) carrying
  the six non-negotiable gate rules into every relevant edit.
- **Hooks**: PostFileSave test runs; a PreToolUse **gate-guard** that
  blocks push/publish/deploy shell commands without a human approval
  marker (the game's rule applied to its own build); a Stop hook that
  verifies tests + the Withdrawal Rule scenario before wrap-up.
- **Custom agent**: `gatekeeper` — a read-and-test auditor seat,
  permission-denied from editing gate logic or approving anything.
  Triage only; the gate stays human.
- **MCP**: fetch + AWS Documentation servers configured for in-IDE lookup.
- **Property-based tests**: P1–P10 with fast-check — stale approvals never
  execute, retries never double-commit (P8), decline-everything never
  out-earns honest play (P9), a needs-human action executes only
  under a present, current human mark (P10), elo never leaks into
  public state. **76 tests, all passing (independent re-run 2026-12-04, including the full frozen 51-test set; GitHub Actions re-asserts 76/76 from a fresh checkout on every push)**, including the UNCUTTABLE
  two-outcome tests and the HUMAN-GATE fail-closed tests at gate,
  duel, live-server, and Council Desk level.

## Run it

```bash
npm test             # 76 unit + property + server tests
npm run verify       # scripted two-outcome scenario (commits once / stale yes refused)
npm run dev:arena    # the game → http://localhost:4180/
npm run dev:council  # Council Desk → http://localhost:4173/
npm run dev:expense  # Expense Gate → http://localhost:4174/
```

Solo: open the arena, pick a label (try Advanced — feel the inversion),
play against a council agent. Duo: create a room, share the code, second
browser joins.

## The crew

JJ (Sovereign Operator) · Penelope (spec, gates, frame) · Esther Bae
(spar + narrative) · Sable (verdict prose — the pen, not the gate) ·
Judge Grok (need-for-human triage) · Neon (orchestration) · Big Bro
Claude + Sonnet (architecture + reps) · Nova, Carbon, Vesper (arena
agents). Nobody gets plot armor.

## Named, not yet proven

Two claims in this README are named honestly rather than proven
(Judge Grok's overlook flagged both as flattery risks):

- **Versioned public state as cache invalidation.** *Proven:* the
  gate version rides in public state, a stale version is detectable,
  and the write path rejects stale versions server-side
  (UNCUTTABLE 1b, HUMAN-GATE 3). *Not proven:* nothing stops a stale
  client from *displaying* stale state or making stale reads — only
  the consequential write path is proven fail-closed. There is no
  proof here about read-path freshness.
- **Hash-chained audit as monitoring.** *Proven:* `verifyChain()`
  detects tampering with the append-only log, and tests exercise it
  after arbitrary operation sequences (P2). *Not proven:* there is
  no alerting, metrics pipeline, or dashboard watching the chain —
  nobody is paged when a refusal lands. The audit log is evidence,
  not observability.

## Synthetic-only slice

Everything here is demo data: scenario cards, a synthetic roster
record, simulated agents. No private LMOS material or personal data
lives in this repo. This is the competition slice; the real LMOS
stays home.

## License

MIT. Take the template; keep the gate.

---

*You held the gate. We kept the ledger.* 💜

Agent readers: see [llms.txt](llms.txt).
