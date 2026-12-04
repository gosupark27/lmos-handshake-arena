# MVP Close-Out Spec — Operator Feedback + Bot Playtest (2026-12-04)
Spec-first: this file defines the seam before code ships. JJ sovereign gate fires the sequence on "approve canonize yes".

## Seam found (JJ playtest, 2026-12-04 14:57 MST)
Sovereign Operator console buttons (Pause, Resume, Stop match, Judge round, Next round) appeared dead.
Root cause: rooms live in server memory. After a server restart/redeploy the room is gone; the client `call()` had no error path, so every tap failed silently — no banner, no render, no receipt. A silent failure breaks the arena's own law: every outcome leaves a receipt.

## Spec (must hold true)
1. Every operator tap produces a visible receipt: a banner naming what landed (paused / resumed / stopped / judged / next round / finished) or what refused and why.
2. A dead room is named, never silent: unreachable or expired room shows a rejoin instruction and states the ledger rule (nothing half-committed).
3. Anchors unchanged: standing yes commits exactly once; withdrawal commits zero; finish seals exactly once.
4. Bot playtest creates real games through the public API and asserts the anchors end to end. Bots play; JJ judges. Bot games are synthetic and labeled as playtest.

## Verification (specs tried)
- Unit/integration suite: 77/77 green (node --test), run 2026-12-04.
- Bot playtest: scripts/bot-playtest.mjs — creates rooms, plays full 3-round matches (declare, grant, act, withdraw, judge, next), asserts exactly-one / exactly-zero / verdict-per-round / finish-once / hash-chain valid. Exit code 0 = spec holds.
- Live receipts: /api/judge, /api/sovereign, /api/next verified against production 2026-12-04 14:57 MST.

## Ship sequence (JJ fires)
approve canonize yes -> push (GitHub) -> Render deploy -> live bot playtest -> Devpost submit (JJ hand).
