---
inclusion: always
---

# Structure — Gatehouse

```
.kiro/
  specs/gatehouse/     requirements.md · design.md · tasks.md
  steering/            product · tech · structure · gate-rules
  hooks/               *.json — test-on-save, gate-guard, audit-on-stop
  agents/              gatekeeper.md (custom agent)
  settings/mcp.json    MCP servers (fetch, aws-docs)
packages/gate-core/    the template: src/index.js + test/
apps/council-desk/     demo 1 — council decisions
apps/expense-gate/     demo 2 — expense approvals
scripts/               serve.mjs, gate-check.mjs
```

Conventions:

- All gate logic lives in `packages/gate-core`. Apps never fork it; they
  import `../../packages/gate-core/src/index.js`.
- One spec per feature under `.kiro/specs/<name>/` with the three standard
  files. Tasks reference requirement numbers.
- File names are kebab-case. Tests sit in `test/` beside the package they
  cover, named `*.test.js`.
