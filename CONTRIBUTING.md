# Contributing

1. `npm ci && npm test` must pass.
2. New check: add a `Scenario` in `src/scenarios.ts` with CWE/OWASP mapping and a reference, add a deliberately flawed route to `fixtures/vulnerable-api.mjs`, and an assertion in `test/e2e.test.ts`-style tests. A check must have both a failing and a passing case.
3. Keep runtime dependencies minimal (currently only `yaml`, bundled by esbuild into the single pasted file).
4. Never include real hostnames, credentials, customer data or employer-internal identifiers in code, tests or docs. Sign off commits (DCO): `git commit -s`.
5. New discovery support: add a minimal fixture under `fixtures/real/<framework>/` and an assertion in `test/realworld-discovery.test.mjs`, ideally cross-checked against a real open-source repository first (`node dist/cli.js --list --repo <dir>` compared with a grep of the route annotations).
6. Leak rules (`src/leaks.ts`) need one body that must match and one benign body that must not.
