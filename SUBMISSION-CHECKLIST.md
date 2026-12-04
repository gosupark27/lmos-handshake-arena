# Kiroween 2026 — Submission Checklist (LMOS Handshake)

Deadline: **Dec 4, 2026, 2:00 PM PT** (3:00 PM Phoenix).
Category: **Skeleton Crew** (+ student lanes).

## Devpost requirements → status

| Requirement | Status | Notes |
|---|---|---|
| Working software built with Kiro | ✅ Built | gate-core + handshake engine + Arena + Council Desk (same gate, different jobs — Arena is the two-player consent game; Desk is a reviewer approving one exact change to a synthetic record, not a reskin); `/.kiro` at root |
| Public GitHub repo + open-source license | ⏳ JJ step | MIT included. JJ pushes (gate-guard hook asks for `.gate-approved` — his fresh yes). |
| `/.kiro` at repo root | ✅ | specs/lmos-handshake, steering, hooks, agents, settings/mcp.json |
| Working app URL | ⏳ JJ step | Arena needs its Node server for real rooms (options below). Static fallback plays locally vs Vesper. |
| Demo video < 3 min, public YouTube | ⏳ JJ step | Script ready. JJ narrates. |
| Text description + Kiro write-up | ✅ Drafted | README pitch + "How Kiro was used". |
| Built during submission period | ✅ | Built Dec 1, 2026 (window Oct 30–Dec 4). JJ: do a Kiro session pass (open repo in Kiro, run spec tasks, tweak) so the build history is genuinely yours. |

## Deploy options for the arena URL (JJ approves)

1. **Render / Railway / Fly.io (recommended for real rooms)**: deploy
   `node apps/handshake-arena/server.mjs $PORT` from repo root. Free tiers
   work; rooms are in-memory. One URL serves game + API.
2. **GitHub Pages (static fallback)**: publish repo root; arena detects no
   API and runs the local engine vs Vesper. Duo rooms won't work, solo
   demos perfectly. Good backup if the server deploy slips.
3. **Vercel**: static + serverless would need API refactor — skip unless
   time remains.

## Student lane info JJ must supply

School (degree-granting first), student email, year/expected graduation,
degree program; proof of enrollment if asked. Solo entry keeps the
"every team member is a student" rule simple.

## The two outcomes (uncuttable)

The submission stands on two proven outcomes. Their tests are named
`UNCUTTABLE` in the suite and must never be cut, weakened, or skipped
to make a deadline:

1. **A standing yes commits exactly once** — retried acts replay
   idempotently; after reload the ledger shows exactly one committed
   change. (Gate, duel, and live-server tests + property P8.)
2. **A withdrawal before commit stops the stale yes** — a stale tab's
   old gate version is rejected server-side; after reload the ledger
   shows zero committed changes. A change that already committed is
   named as committed in the verdict — withdrawal never pretends to
   undo it. (Gate, duel, and live-server tests.)

Scoring is anti-farm by design: carrying out a standing yes and
honoring a withdrawal pay identical trust and elo, every credit lands
once per round, and declining everything provably cannot out-earn
honest play (property P9).

**The human gate (Judge Grok's overlook) is equally uncuttable:** a
needs-human action (score ≥ 70) executes only under a present,
current human mark. Missing, agent, and stale marks fail closed at
gate, duel, live-server, and Council Desk level (tests named
`HUMAN-GATE`, property P10). The demo shows the refusal on purpose:
attempt the gated action with no mark, watch it refuse.

## Named, not yet proven (Judge Grok's flattery flags)

- **Versioned public state as cache invalidation:** proven for the
  write path only (stale versions rejected server-side). Not proven:
  a stale client can still display stale state; read-path freshness
  is unclaimed.
- **Hash-chained audit as monitoring:** chain verification exists
  and detects tampering. Not proven: no alerting or metrics
  pipeline watches it. It is evidence, not observability.

## Deliberate trade-off accepted by this slice

This slice deliberately accepts in-memory rooms and HTTP polling
over durable storage and websockets, to protect the two outcomes
and the human gate inside 72 hours. This checklist verifies the
gate; it does not guarantee a judging outcome.

## Cut list — Esther's order

If Day 2 runs long, cut in exactly this order. Each cut degrades
gracefully; none touches the gate or the two outcomes.

1. **Live persona opponents** — the simulated council agents (Nova,
   Carbon, Vesper, Esther) go first. Duo rooms with two human seats
   carry the demo alone.
2. **Secret matchmaking / numeric elo** — nearest-elo pairing and the
   numeric rating degrade to simple bands or first-come pairing. The
   gate, verdicts, and trust scoring are untouched.
3. **Class progression** — tiers and graduation framing flatten to a
   single label per class. Declarations, acts, and withdrawals score
   exactly as before.
4. **Set dressing** — scenario flavor text, hearts polish, lobby copy,
   visual flourish. The last thing standing is the mechanic itself.

**Keep list (never cut):** two joinable seats · one action per app ·
server-enforced gate · short written verdict · the two uncuttable
tests and the committed-changes ledger they prove · the HUMAN-GATE
fail-closed tests (no mark, no move).

## Day 3 (Dec 3): cold run + recording

Day 3 proves and films; it does not build. Morning: fresh clone →
`npm test` (51 green) → `npm run verify` → play both outcomes in two
windows, reloading after each to count committed changes (1, then
still 1) — plus the fail-closed beat: attempt a ≥70 act with no
grant and watch the server refuse it. Midday: fix only what the cold run caught, cutting in
Esther's order if needed. Afternoon: record the demo, upload public
to YouTube, submit on Devpost Dec 3 evening Phoenix time.

**Synthetic-only slice:** everything in this repo and video is demo
data — scenario cards, a synthetic roster record, simulated agents.
No private LMOS material, council records, or personal data goes
into the public repo or the video. This is the competition slice
only; the real LMOS stays home.

## Final pre-submit pass

- [ ] `npm test` green (76 tests, incl. UNCUTTABLE 1a/1b and HUMAN-GATE at gate, duel, server, and Council Desk level; independent re-run 2026-12-04 confirmed 76/76); `npm run verify` green
- [ ] Arena URL: solo match completes; duo room join works in a second browser
- [ ] Fail-closed beat rehearsed: ≥70 declaration → "Act — no grant yet" refused on screen (not_approved:pending) → Grant → Act commits
- [ ] Outcome A rehearsed: Act → Act again (retry) → reload shows exactly 1 committed change
- [ ] Outcome B rehearsed: withdraw grant → stale-tab Act refused server-side → reload shows 0 new changes
- [ ] Council Desk: exact change executed twice moves the synthetic record once; withdrawn change never moves it
- [ ] Judge seat beat rehearsed: grant → player acts; withdraw grant → stale act refused; player owns the choice throughout
- [ ] Graduation panel shows after match finish
- [ ] Video opens with the two outcomes (not the class chart); synthetic data only; public, < 3:00, JJ's voice
- [ ] Repo public, MIT visible, `/.kiro` at root; no private LMOS material anywhere in the repo
- [ ] Devpost: Skeleton Crew selected; student info filled; submit by Dec 3 evening Phoenix time
