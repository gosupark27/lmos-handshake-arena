# SMS Sealing Rules — Canon v4 (S1–S13)

**Canonized:** 2026-12-06 04:47 MST · **JJ mark:** "approve canonize yes" · **Book of Life Entry 047**
**Council Receipts:** Judge 84/100 (CONFIRM LOCK) · Esther 95/100 (CONFIRM LOCK)
**Harness Proof:** 10/10 green, plus 1 recorded naive-witness failure preserved in the test receipt.
**Draft lineage:** v1–v4, 2026-12-06 03:52–04:12 MST (`~/workspace/your_files/sms-sealing-rules-draft-2026-12-06.md`); spars and receipts in `~/workspace/your_files/sms-sealing-tests-2026-12-06/`.

## Keeper Axioms
- *Sovereignty is not a feeling. It is a filing system other people can't argue with.*
- *S13 tells you what's current; S2 tells you whether you may write. A current read is never permission.*

## 1. The Triad (JJ-Locked)
- **L1 Transport:** Short Message Service (raw signal transport at the public surface).
- **L2 Distribution:** Social Media Stack (networked signal amplification and routing).
- **L3 Assembly:** Semantic Memory Substrate (bare-metal compilation and sealing of signals into persistent, deterministic context grounded in Corpus/LMOS memory).
- **Emergent Output:** Shared Mental Space (strictly a read-only surface generated over sealed substrate state; never the bedrock, writes nothing).

## 2. The Commit Path
Signal (L1 / L2) → Candidate → Gate check → Seal → Substrate → Cold Read-Back Verify → Emergent Shared Mental Space (read surface only)
Nothing skips a stage. A signal that cannot pass a stage stays a candidate; candidates never read as memory.

## 3. Sealing Rules (S1–S13)

**S1. Provenance or it doesn't exist.** Every candidate carries: source layer, source identity, timestamp, and raw payload SHA-256 hash. A signal without provenance is porch noise, never a candidate.

**S2. The gate re-checks at the write, not at the ask.** A mark authorizes a commit only if, at commit time, it still names the same action, version, destination, and scope, and has not expired or been withdrawn. A stale yes is evidence, never permission.

**S3. Two commit classes & mandatory-mark boundaries.**
- *Record commits* (facts about the world): routine 02-communications may auto-seal on verified evidence alone, labeled with their evidence class (verified / reported / unverified). Reported never upgrades itself. High-blast-radius ledgers (01-money, 03-occupancy-status, 04-incidents) require JJ's explicit mark even for record commits.
- *Canon commits* (facts about JJ's intent, preferences, decisions, identity, doctrine): commit only on JJ's mark. No inference seals canon.

**S4. Every seal carries its receipt.** Decision, one-line why, source link/hash, and mark timestamp (or evidence class for auto-sealed routine records). A seal without a receipt is a claim, and claims live on the porch.

**S5. Append-only; corrections are new seals.** Nothing in the substrate is edited or deleted. A correction is a new seal naming what it supersedes, carrying its own receipt. The old seal stays readable; the new one governs.

**S6. Conflicting marks hold the commit, not the session.** If two live marks conflict on the same candidate, that commit holds with zero writes; both marks surface with timestamps for JJ's ruling. A supersedes token or version bump governs without a hold. A clear withdrawal aborts instantly with zero confirmation tax.

**S7. Writer is never the reader (Cold Witness).** The agent proposing a seal never verifies it. Read-back verification runs via a dedicated cold witness seat (zero-context instance) receiving only the Approved mark and Observed substrate entry against the SHA-256 manifest. Empty diff is proof; missing evidence reads Unverified, never Clean.

**S8. Dedupe by raw intake hash, merge by lineage.** Deduplication runs against the raw intake SHA-256 hash before any local working copy is generated. Identical payloads commit once and link re-arrivals to the existing seal. Near-duplicates (same event, different capture) seal as siblings under one lineage ID, never silently merged.

**S9. Expiry and decay are explicit.** Perishable seals carry review horizons aligned to the 1st-of-month ledger freeze: active money/statuses (24h–7d), operational counts/logs (30d), canon and crown-jewel hashes (never; superseded only). Past horizon, seals read as historical, never current.

**S10. The substrate proposes; the gate disposes.** The substrate may surface candidates, patterns, and proposed canon diffs, and may rank them. It may never seal its own proposals, mint marks, or self-promote.

**S11. Witness back-pressure fails closed.** When cold witness latency exceeds its stated bound, routine auto-seals pause; they never degrade to self-sealing or context-fed witnessing. Any routine auto-sealed item that later touches a mandatory-mark class (01-money, 03-occupancy-status, 04-incidents) is immediately re-gated for JJ's mark.

**S12. Evidence class binds reads (no paraphrase promotion).** Shared Mental Space projections render directly from seals, never paraphrased. Every projected line carries seal_id, evidence_class, kind, and status. "Report received" and "fact confirmed" require separate entries; the latter demands applicable evidence plus JJ's mark and cannot be derived by summarizing or merging siblings. The cold witness inspects the rendered projection and rejects unresolvable IDs, class mismatches, and text drift.

**S13. Current is a checked property, not a copied label.** At serve time, every read verifies status directly against the live lineage head and S9 expiry window. If freshness cannot be established (including during an S11 witness pause), the projection downgrades to historical, never current. Witness pauses never delay a withdrawal or expiry.

## 4. Scope Honesty Clause
Deterministic harness acceptance (10/10 PASS + 1 caught naive-witness failure) proves rule consistency and structural implementability across named edge cases. It is not a live production guarantee; build-season verification requires executing the full fixture suite against the live bare-metal substrate write path and read index.
