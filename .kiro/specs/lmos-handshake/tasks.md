# Implementation Plan — LMOS Handshake

- [x] 1. Scaffold the monorepo and `.kiro/` (specs, steering, hooks, agents, settings)
- [x] 2. gate-core: scoring, audit chain, CAS gate (P1–P5 property tests)
- [x] 3. Handshake engine: classes + inversion, gate checks, secret-elo matchmaking (P6–P7)
- [x] 4. Duel loop: declare → approve → act/withdraw → verdict → graduation
- [x] 5. Arena server: real rooms by code, solo council bots (Nova/Carbon/Vesper/Esther)
- [x] 6. Arena client: lobby, scenario cards, hearts, Sovereign Operator console, verdict feed, local-engine fallback
- [x] 7. Council Desk as the second proof of the template
- [x] 8. Kiro automation: test-on-save hook, gate-guard PreToolUse hook, audit-on-stop hook, gatekeeper agent, MCP config
- [x] 9. Esther spar refinement: uncuttable two-outcome tests (idempotent commit + stale-tab rejection, gate/duel/server), anti-farm scoring (P8–P9), verdict honesty, judge seat, Council Desk exact-change job, cut list + Day 3 cold-run plan in the checklist
- [x] 10. Judge Grok overlook: HUMAN-GATE fail-closed tests (missing/agent/stale mark, gate/duel/server/Council Desk + P10), execute re-checks the human mark, demo fail-closed beat, "named, not yet proven" honesty notes in README/checklist
- [ ] 11. Ship: deploy arena URL (JJ approves), Day 3 cold run + record demo (JJ narrates), publish repo + Devpost (JJ submits)
