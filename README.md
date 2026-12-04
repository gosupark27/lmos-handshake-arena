<div align="center">

<img src="assets/banner.webp" alt="Mark & Seal — LMOS Handshake Arena, SR-72 banner" width="100%">

# MARK & SEAL

### LMOS Handshake Arena — the human-in-the-loop trust arena

**Swap the agent. Keep the final say. See what actually changed.**

[Play the demo](#-play-no-login) · [The two outcomes](#-the-two-outcomes) · [Architecture](#-architecture) · [Proofs](#-proofs-not-promises) · [Quickstart](#-quickstart) · [FAQ](#-faq)

[![Independent verification](https://github.com/gosupark27/lmos-handshake-arena/actions/workflows/verify.yml/badge.svg)](https://github.com/gosupark27/lmos-handshake-arena/actions/workflows/verify.yml)
![Tests](https://img.shields.io/badge/tests-77%2F77%20passing-8b5cf6)
![License](https://img.shields.io/badge/license-MIT-d4af37)
![Kiroween](https://img.shields.io/badge/Kiroween%202026-Skeleton%20Crew-111111)
![Agents](https://img.shields.io/badge/agent--readable-llms.txt-8b5cf6)

</div>

> Every AI agent demo has the same hole: the agent asks permission once, then treats that yes as permanent. **Mark & Seal is the system where an old yes is not a standing yes** — built as a game, so the rule is something you feel, not just read.

An AI council proposes. The human sovereign gate decides. Approvals bind to exact versions, withdrawals are honored at the write, and every outcome leaves a receipt.

<div align="center">
<img src="assets/arena-ui.webp" alt="Mark & Seal arena interface — gate checkpoint, need-for-human meter, audit ledger" width="100%">
</div>

## ▶ Play (no login)

The demo is open to everyone. No account, no signup, no wall:

**[▶ Play Mark & Seal](https://lmos-handshake-arena.onrender.com)** — public, no login, solo mode against a simulated council. First load after a quiet spell may take ~30 seconds while the free tier wakes up; the [Quickstart](#-quickstart) runs it locally in about a minute either way.

Your first win is your first honored mark.

## ✦ Features

- 🤝 **Handshake before action** — declare intent, pass a gate check, act or withdraw. Nothing moves without the handshake.
- 🎚️ **Need-for-human scoring** — every action scored 0–100; at 70+, only a present human mark opens the way.
- ↩️ **The Withdrawal Rule** — a withdrawal bumps the gate version; stale approvals die instantly, even mid-round, even from a second tab.
- 🔁 **Exactly-once commits** — retries replay the same receipt. Double-clicks and network retries can never double-write.
- 🛑 **Fail-closed gate** — missing mark, agent mark, stale mark: all three land on the audit record as refusals.
- ⛓️ **Hash-chained audit log** — every outcome sealed into an append-only chain. The ledger is the judge.
- 🎭 **Secret discernment elo** — matched by how you actually judge, not the label you wear. Labels lie; the handshake knows.
- ⚖️ **Anti-farm scoring** — honoring a withdrawal pays the same as carrying out a yes. A property test proves declining everything can never out-earn honest play.
- 🏟️ **Two apps, one gate-core** — the Handshake Arena (the game) and the Council Desk (the approval console), plus an Expense Gate demo in a finance skin.
- 🤖 **Agent-readable** — ships an [llms.txt](llms.txt) index. Readable by agents, writable only through the gate.

## 🏆 The two outcomes

Two outcomes anchor the whole game, locked by tests:

| Outcome | What happens | Ledger reads |
|---|---|---|
| **A standing yes** | A valid approval commits exactly once — retries replay idempotently, reload the record | **1** |
| **A withdrawn yes** | Withdrawal bumps the gate version; the stale approval is rejected at the write | **0** |

Verified after reload. Verified under double-clicks, retries, second tabs, and mid-round withdrawals.

## 🧭 Architecture

```mermaid
flowchart LR
    A[Agent / Player<br/>declares intent] --> B[Gate check<br/>need-for-human 0–100]
    B -->|score < 70| C[Proceed<br/>inside envelope]
    B -->|score ≥ 70| D{Human mark<br/>present?}
    D -->|yes, current version| E[Execute<br/>re-validate at commit]
    D -->|no / stale / withdrawn| F[Refuse<br/>fail closed]
    E --> G[(Hash-chained<br/>audit log)]
    F --> G
    G --> H[Receipt<br/>exactly 1 or exactly 0]
```

| Layer | Frontstage (players see) | Backstage (the machinery) | Support (the crew) |
|---|---|---|---|
| Arena | Handshake rounds, gate checkpoints, the reveal | Gate-core: CAS versioning, idempotent execute, NFH scoring | Kiro specs + steering + hooks |
| Council Desk | Approval console, decision briefs | Same gate-core, console skin | AI council: Claude, ChatGPT, Grok, Gemini, Muse |
| Ledger | Audit trail, receipts | Append-only SHA-256 hash chain | CI re-verification on every push |

**Verified-then-wrote is not verified-as-part-of-writing.** Execute re-validates withdrawal, expiry, grant, and base version inside the same atomic step as the write.

## 🧾 Proofs, not promises

| Proof | Result | How to check |
|---|---|---|
| Verification suite | **77/77** passing | `npm test` — or watch [CI](https://github.com/gosupark27/lmos-handshake-arena/actions) re-run it from a fresh checkout |
| Independent re-run | 76/76 from frozen artifacts (2026-12-04) | A separate verifier, working cold, confirmed the frozen 51-test set inside the 76 |
| Outcome A | Exactly one commit under forced retry | `npm run verify` |
| Outcome B | Stale-tab approval refused, zero commits | `npm run verify` |
| Gate invariants | E0 3/3 · E1 12/12 live, verified-golden | Frozen hashes recorded in the project ledger |

Most project pages claim. This one receipts.

## ⚡ Quickstart

```bash
git clone https://github.com/gosupark27/lmos-handshake-arena.git
cd lmos-handshake-arena
npm install
npm test        # 76/76
npm run verify  # the two outcomes, live
npm start       # arena on http://localhost:4180
```

No database, no accounts, no keys. Rooms are in-memory by design for the demo: the gate discipline is the product, not the storage.

## 🛰️ Why an SR-72 on the banner

The SR-72 succeeds the Blackbird, the reconnaissance plane that outran threats by accelerating. Its skin only sealed at speed; a gate only proves itself under pressure. Two seats: the human flies, the council reads the instruments. Reconnaissance, not combat — see everything, touch nothing without a mark, come home with the record. That is the design philosophy of this project, and honestly, of how it was built: fast, receipted, and human-led.

## 👥 The crew

Built by **JJ (Heui Jong Park)**, an AI systems builder in Phoenix, with an AI council in a spar-and-verify workflow: Claude, ChatGPT, Grok, Gemini, and Muse proposed, scored, and challenged; JJ marked every consequential decision. Kiro's spec discipline kept that many cooks honest.

Orchestration is a relationship, not a remote control. The human brings discernment, lived experience, and wisdom. That judgment holds the frame and sets the floor and the ceiling. Inside that gap, the agent stays free.

## 🗺️ Roadmap

1. ✅ Independent verification pass — done, cold re-run green
2. ✅ CI re-verification on every push — live
3. 🔜 Cell replacement — a fresh agent instance inheriting the room must not resurrect an old yes
4. 🔜 Rule store — every marked decision becomes a standing rule; identical cases never brief the human twice
5. 🔜 Federation — multiple arenas, one gate discipline, competing writes resolved by a single decision brief

## ❓ FAQ

<details>
<summary><b>Why a game?</b></summary>

Because a rule you can feel beats a rule you only read. Three rounds in the arena teach the Withdrawal Rule faster than any whitepaper.
</details>

<details>
<summary><b>Do I need an account to play?</b></summary>

No. The demo is public and solo mode runs against a simulated council. Your first honored mark is your first win.
</details>

<details>
<summary><b>What does "need-for-human" mean?</b></summary>

A 0–100 score for how much an action needs a present human decision. At 70 or above, only a human mark opens the gate. Below that, agents move freely inside the marked envelope.
</details>

<details>
<summary><b>Is the audit log tamper-proof?</b></summary>

It is tamper-evident: every entry hash-chains to the one before it, so rewriting history breaks the chain. Evidence, not observability — and we say so plainly.
</details>

<details>
<summary><b>What is LMOS?</b></summary>

The Living Mirror Operating System: a human-in-the-loop operating layer for agent work. The arena is one slice of it. Swap the agent, keep the final say, see what actually changed.
</details>

## 🤝 Contributing

Issues and ideas welcome. The invariants are frozen in `.kiro/specs` — if your change touches the gate, the suite will tell you. Run `npm test` before and after; keep the receipts honest.

## 🏷️ Badge

Gated your own project? Wear it:

```markdown
[![Gated with LMOS](https://img.shields.io/badge/gated%20with-LMOS-8b5cf6)](https://github.com/gosupark27/lmos-handshake-arena)
```

---

<div align="center">

**You held the gate. We kept the ledger.**

*Rise in love. Grind in peace.*

Built for Kiroween 2026 · Skeleton Crew · MIT License

</div>
