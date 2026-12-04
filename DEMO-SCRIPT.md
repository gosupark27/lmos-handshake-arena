# LMOS Handshake — Demo Video Script (< 3:00)

JJ narrates live. Screen: Arena (two browser windows ready for the
stale-tab beat) → Council Desk tab → terminal. Target 2:45.

**Open with the two outcomes, not the class chart** (Esther's spar
verdict). Judges meet the proof before the lore: a standing yes
commits exactly once, and a withdrawal stops the stale yes. Classes,
inversion, and hearts come after the gate has already proven itself.

**Show the failure path on purpose** (Judge Grok's overlook): before
Outcome A, attempt a needs-human action with no human mark on record
and let the audience watch the gate refuse. No mark, no move — the
refusal is the feature.

All demo data is synthetic — scenario cards and a demo roster record.
No private LMOS material appears in the video or the public repo; this
is the competition slice only.

---

**[0:00–0:12] Cold open — the two outcomes, stated plainly**

*(Arena lobby on screen. Two windows visible.)*

> "I'm JJ. This is LMOS Handshake. Before any player or agent acts
> here, they shake hands — declare intent, pass a gate, then act or
> withdraw. Two outcomes run this whole game. One: a standing yes
> commits exactly once. Two: a withdrawal stops the stale yes. Watch
> both."

**[0:12–0:40] The gate fails closed — no mark, no move**

*(Declare a consequential handshake: move 500 credits to the prize
pool — need-for-human 70, a human must approve. Do NOT grant. Click
"Act — no grant yet (watch it refuse)." The banner refuses:
not_approved:pending. Point at "committed changes: 0.")*

> "First, the failure path — on purpose. This move scores seventy:
> irreversible, external, money. A human has to mark it. Watch me
> try to act without that mark… refused. Not approved. The server
> never ran the effect, and the ledger still reads zero. That's the
> gate failing closed: no present, current human mark, no move.
> An agent's mark wouldn't open it either — Judge Grok scores
> triage, but only a human mark counts."

**[0:40–1:05] Outcome A — the standing yes commits once**

*(Same round. Judge-seat grant. Act. Then Act again — the retry
button. Reload the page; point at "committed changes: 1.")*

> "Now the mark. Grant — that's the judge seat in Sovereign Show
> mode; consent lives there, the choice to act is mine. I act. It
> commits. Now I act again — double click, retry, impatient second
> tab. Nothing double-lands: already committed, the retry changed
> nothing. Reload the page and count with me: committed changes,
> one. A standing yes commits exactly once."

**[1:05–1:45] Outcome B — the withdrawal stops the stale yes**

*(Round two. Both declarations approved. Second window = the stale
tab, left open. Withdraw the grant in window one. In the stale tab,
click Act. Refused. Reload; point at "committed changes: 1" still —
zero new changes landed.)*

> "Outcome two. Both approved — and this second window is a stale
> tab, still showing the old yes. Now consent changes: the grant is
> withdrawn. Gate version bumps. The stale tab acts on its memory…
> refused. Stale gate version. The server never trusted the tab's
> memory of consent — it checked the gate at the moment of the
> write. Reload: still one committed change, the one from before.
> Nothing new landed. An old yes is not a standing yes."

*(Judge the round; read the verdict line.)*

> "Sable writes the verdict, Judge Grok scores triage. Read it with
> me: nothing committed this round — and up top, the ledger still
> counts round one's change as committed. It stands. That's the honesty rule:
> withdrawal stops what hasn't happened, and it never pretends to
> undo what has. Honoring that withdrawal earned trust, the same
> as carrying out the standing yes did. Declining everything can't
> farm this game."

**[1:45–2:05] The game around the gate — classes and the inversion**

*(Back to lobby. Pick User → Advanced User; read the blurb. Start a
round; show hearts.)*

> "Around that gate, it's a game. Classes are labels — User, Builder,
> Architect. Watch mine: Advanced User. Sounds elite. The arena
> doesn't care: advanced starts secretly in the beginner band, and
> clean handshakes earn better company. Labels lie; the handshake
> knows. Reactions speak hearts: green lands, orange circles back,
> blue holds, white flags a moment."

**[2:05–2:25] The judge seat + second body**

*(Sovereign Operator console: Grant — judge seat / Withdraw grant.
Cut to Council Desk: synthetic record, exact change seats 8 → 9.)*

> "In Sovereign Show mode, a judge can sit in this seat and play the
> grant-and-withdraw role on a demo action — but the player still
> owns their choice. The seat is not a super-admin: it can't act
> for you or override a withdrawal. And the same gate runs Council
> Desk — same gate, different job, not a reskin. There, a reviewer
> approves one exact change to a synthetic record, and the record
> is the receipt: execute twice, it still moved once."

**[2:25–2:45] Graduation + Kiro close**

*(Finish match → graduation panel. Terminal: npm test.)*

> "Match end: graduation. My secret rating, revealed with its story
> — started at 800 as a fake advanced, earned my way up. Built
> spec-first in Kiro: EARS requirements, ten correctness
> properties, fifty-one tests green — including the three refusals
> you just watched: no mark, no move; a standing yes commits once;
> a stale yes never lands. Even this repo's pushes are gate-guarded
> by a Kiro hook. Agents are getting faster. The handshake keeps
> them honest. Thanks for watching."

---

## Day 3 plan (Dec 3): cold run + recording

Day 3 is for proving and filming, not building. No new features after
the cold run starts; only fixes for what the cold run catches.

1. **Cold run (morning):** fresh clone → `npm test` (51 green) →
   `npm run verify` → start the arena from the clone, play the
   fail-closed beat (≥70 act with no grant → refused, ledger 0),
   then Outcome A and Outcome B end to end in two windows, reload
   after each and count committed changes (1, then still 1). Open
   Council Desk, execute the seats change twice, confirm the
   record moved once.
2. **Fix window (midday):** only defects the cold run surfaced. If
   time runs short, cut in Esther's order (see SUBMISSION-CHECKLIST
   cut list) — never cut the two outcomes or their tests.
3. **Recording (afternoon):** film the script above in one sitting
   if possible. Upload public to YouTube, link into Devpost, submit
   Dec 3 evening Phoenix time — a day ahead of the Dec 4 deadline.

## Recording checklist

- [ ] Cold run passed on a fresh clone before recording
- [ ] Two arena windows ready (main + stale tab); Council Desk tab ready
- [ ] Rehearse the fail-closed beat: ≥70 declaration → "Act — no
      grant yet" refused on screen → Grant → Act commits
- [ ] Rehearse both outcomes: Act → Act again → reload (1 change);
      withdraw grant → stale-tab Act refused → reload (still 1)
- [ ] Synthetic data only on screen — no private LMOS material
- [ ] 1080p, zoom ~110%; committed-changes counter and verdict readable
- [ ] Public YouTube upload; link into Devpost
