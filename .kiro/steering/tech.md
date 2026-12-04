---
inclusion: always
---

# Tech — Gatehouse

- **Language**: plain ES modules (`.js`, `"type": "module"`). No build step.
  The template must be copy-pasteable into any stack and readable by a judge
  in minutes.
- **Runtime**: Node 20+ for tests and the static server; any modern browser
  for the apps.
- **Tests**: `node:test` for unit tests, `fast-check` for property-based
  tests. Every correctness property in the spec design (P1–P5) has a
  property test. Run: `npm test` at repo root.
- **Dependencies**: `gate-core` has zero runtime dependencies. fast-check is
  a devDependency of the package only.
- **Serving**: `scripts/serve.mjs` is a zero-dependency static server.
  `npm run dev:council` (port 4173), `npm run dev:expense` (port 4174).
- **Refusals are data**: gate methods return `{ ok, reason }`; never throw
  for a refused transition. Reason strings are stable API.
