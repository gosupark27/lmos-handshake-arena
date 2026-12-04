---
inclusion: fileMatch
fileMatchPattern: ["packages/gate-core/**/*.js", "apps/**/*.html"]
---

# Gate rules — non-negotiables

These rules are the product. Code that breaks one is a bug, not a tradeoff.

1. **Consent is versioned.** Every approval records the gate version it was
   granted under. Execution re-checks the version at the moment of the
   write (compare-and-swap). Mismatch → refuse, audit, report.
2. **Withdrawal bumps the version by exactly 1** and stales every approval
   granted under older versions.
3. **Landed writes stay landed.** An executed action cannot be withdrawn;
   the fix is a new approved action with a visible diff.
4. **Score ≥ threshold ⇒ human only.** Agents may propose and may approve
   low-score work; they may never approve human-required work.
5. **Everything is audited**, including refusals. The audit log is
   append-only and hash-chained; no API edits or removes entries.
6. **Refusals are data.** Return `{ ok: false, reason }` with a stable
   reason string; never throw for a refused transition.
