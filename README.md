# authprobe

**Find the API endpoints that answer when they should say 401 or 403.**

authprobe is an open-source test harness for HTTP APIs. It finds your endpoints, sends each one the requests an attacker would try (no token, a forged token, an expired token, another user's token, a lower role), and tells you which endpoints let them through.

It is **one file**. Copy it next to your code, run it against your local, UAT, SIT or production URL, and read the report. No install, no Docker, no agent, no account.

> Use it only on systems you own or are explicitly allowed to test. See [docs/RESPONSIBLE_USE.md](docs/RESPONSIBLE_USE.md).

---

## What you get

- **Endpoint discovery in any language.** It reads OpenAPI/Swagger, Postman collections and the route definitions in your source code (Express, NestJS, Flask, FastAPI, Django, Spring, ASP.NET, Go, Rails, Laravel, Rust, and hand-written routers). Routes found in code but missing from your spec are reported as undocumented endpoints and tested anyway.
- **Requests that are actually valid.** Bodies, required query parameters and headers are built from your spec or code, so a probe is judged by the auth layer and not rejected for a missing field.
- **A clear verdict per check.** `401/403` = pass. `2xx` on an attack request = critical finding. `400/422` = ERROR, meaning validation stopped the request before auth ran, so nothing was proved.
- **Reports you can hand to someone.** HTML, JSON, SARIF (GitHub code scanning), JUnit, and a single Markdown review packet. Every failure has a `curl` command to reproduce it, with credentials left as placeholders.

## What it checks

| Area | Examples |
|---|---|
| Missing and bad credentials | no token, empty, garbage, wrong scheme, token in the URL query |
| Forged and tampered JWTs | `alg:none`, bad signature, changed claims, weak HMAC key, `kid`/`jku` tricks, RS256-to-HS256 confusion |
| Expired, wrong-audience, wrong-issuer and revoked tokens | each must be refused |
| Bypass tricks | other HTTP verbs, path variants, spoofed proxy headers, method override, API versions |
| Authorization | low-privilege token on a privileged route, another user's object (BOLA/IDOR), non-allow-listed client, mass assignment, tenant header |
| Role matrix | every role sent to every endpoint and compared with the policy you wrote; escalations are findings |
| Sessions and sign-in | token still valid after logout, refresh-token reuse, user enumeration by status, message or timing |
| OAuth | authorization-code redirect and PKCE checks, code reuse |
| Your own scenarios | multi-step flows you write: "user A creates a record, user B must not read it" |
| Hygiene | CORS, security headers, cache and cookie flags, rate limiting, GraphQL, information leaks in error responses |

Each check maps to a CWE and the OWASP API Security Top 10 (2023).

---

## Quick start

You need Node.js 20 or newer.

**1. Copy the file.** Download `authprobe.mjs` from the latest release and put it in your repository, for example `tools/authprobe.mjs`.

**2. See what it would test. No requests are sent.**

```bash
node tools/authprobe.mjs --list
```

Check that the endpoints you expect are listed. If some are missing, add `--prefix /api` (mount prefix), `--openapi spec.json`, or `--heuristic`.

**3. Run it against a local copy first.**

```bash
export API_TOKEN='<a valid token for a test user>'
node tools/authprobe.mjs \
  --base-url http://localhost:3000 \
  --token-env API_TOKEN \
  --i-have-authorization
```

Open `authprobe-report/report.html`.

The same command works for UAT, SIT or production. Only `--base-url` changes, and any host that is not localhost also needs `--allow-host <host>` as a deliberate confirmation:

```bash
node tools/authprobe.mjs --base-url https://uat.example.com --allow-host uat.example.com \
  --token-env API_TOKEN --i-have-authorization
```

> Tokens always come from environment variables and are removed from every report.

### Optional: stop retyping flags

```bash
node tools/authprobe.mjs --init     # writes .authproberc.json in the current folder
```

Put your usual flags in that file (flag names without the dashes), or set `AUTHPROBE_<OPTION>` environment variables. Command-line flags win over both. Details: [docs/SETTINGS.md](docs/SETTINGS.md).

---

## Getting tokens

| You have | Use |
|---|---|
| A token you already copied | `--token-env API_TOKEN` |
| A command that prints one | `--token-cmd "./get-token.sh"` |
| OAuth client credentials | `--oauth-token-url https://idp/.../token --oauth-client-id-env ID --oauth-client-secret-env SECRET` |
| Your own signing secret (local/dev only) | `--jwt-secret-env SECRET --jwt-claims '{"sub":"alice"}'`; authprobe mints the tokens itself |

More tokens unlock more checks. Each one is optional:

| Extra token | Unlocks |
|---|---|
| `--low-priv-token-env` | privilege escalation (a normal user calling an admin route) |
| `--other-user-token-env` + `--owned-resources` | access to someone else's objects (BOLA/IDOR) |
| `--expired-token-env` | expired-token checks (minted for you when you give a signing secret) |
| `--roles roles.json` | a full role-by-endpoint matrix ([docs/ROLES.md](docs/ROLES.md)) |

If the API uses a session cookie instead of a bearer header, add `--session-cookie <name>`. CSRF cookies are detected and sent automatically.

---

## Reading the results

**Verdicts**

| Answer to an attack request | Verdict | Meaning |
|---|---|---|
| 401 / 403 | PASS | the endpoint refused it |
| 2xx | **FAIL** | the endpoint served a request it should have refused |
| 400 / 422 | ERROR | the request never reached the auth layer; fix the body (`--bodies`) and rerun |
| 404 / 405 / 410 | SKIP | no such route or resource |
| 3xx / 5xx | FAIL | at the check's severity |

A skip or an error is **not** a pass. The run tells you how many there were and why.

**Output files** (in `./authprobe-report/`)

| File | For |
|---|---|
| `report.html` | people: findings, coverage, role matrix, source-versus-service comparison |
| `report.json` | machines, and `--baseline` comparisons |
| `review-packet.md` (`--export-review-packet`) | one file for a security reviewer: what was and was not tested, findings with fixes and repro commands, a checklist |
| `report.sarif` / JUnit (`--format html,sarif,junit`) | GitHub code scanning and CI test reports |
| `endpoints.json` | everything discovered and where it came from |

**Exit codes:** `0` no findings, `1` findings at or above `--fail-on` (default: any), `2` usage error **or an incomplete run** (checks errored or nothing could be executed). A security gate must not pass on nothing; `--allow-incomplete` opts out.

---

## What to expect

- **Time.** A full default run sends roughly 100 to 150 requests per endpoint. At the default 5 requests per second that is about 25 seconds per endpoint; a local target runs at 25 per second. For a quick first look use `--core-only` (26 checks) or `--scenarios AUTH-001,AUTH-004`.
- **Noise on the first run.** Expect findings that are about hygiene rather than bypasses, for example no rate limiting (RATE-001) or cache headers on authenticated responses (CACHE-001). They fire on most APIs. Use `--fail-on high` for a CI gate and read the critical and high findings first.
- **ERRORs are normal at first.** Most come from request bodies the tool could not guess. Fix them with `--bodies bodies.json` (`{"POST /orders": {...}}`), then rerun. The report lists every ERROR with the reason.
- **Writes really happen.** Mutating methods (POST, PUT, PATCH, DELETE) are on by default for localhost only, and the baseline request uses your valid token, so a DELETE really deletes. For any other host they are off unless you pass `--include-mutating`, and they are refused in production. Use disposable test data. Every request carries an `X-Authprobe-Run` header, and the report lists the records the run created.
- **Findings are evidence, not proof.** A `2xx` where a `401` was expected deserves a look from a person. A pass means the tested requests were refused, not that the endpoint is safe.
- **Production is gentler.** An environment named `prod*` (or marked `"production": true` in `authprobe.config.json`) gets a 2 requests/second default, no mutating methods and a smaller burst test.

A good first week: run `--list`, then a local run with `--no-mutating`, fix the ERRORs, read the critical and high findings, then move to UAT with the same command.

---

## In CI

```yaml
- run: node tools/authprobe.mjs --base-url "$STAGING_URL" --allow-host staging.example.com
        --token-env API_TOKEN --fail-on high --format sarif --i-have-authorization
- uses: github/codeql-action/upload-sarif@v3
  with: { sarif_file: authprobe-report/report.sarif }
```

Compare with an earlier run so a pull request fails only on new problems: `--baseline previous/report.json --fail-on-new`.

## Going further

| Want to | Read |
|---|---|
| test several roles | [docs/ROLES.md](docs/ROLES.md) |
| write multi-step scenarios | [docs/FLOWS.md](docs/FLOWS.md) |
| test logout, refresh tokens, sign-in enumeration, OAuth | [docs/LIFECYCLE.md](docs/LIFECYCLE.md) |
| compare code guards with live behaviour | [docs/GUARDS.md](docs/GUARDS.md) |
| use the settings file and review packet | [docs/SETTINGS.md](docs/SETTINGS.md) |
| use exact route dumps from your framework | [docs/ROUTE-DUMPS.md](docs/ROUTE-DUMPS.md) |
| run it on a practice target | [docs/LOCAL-TESTING.md](docs/LOCAL-TESTING.md) and `examples/` |
| see every flag, check and credential option | [docs/REFERENCE.md](docs/REFERENCE.md) or `--help` |

## Limitations

- Discovery is static. Routes registered at runtime or mounted from configuration can be missed; the report shows coverage, and `--prefix`, a spec or a route dump closes gaps.
- Checks are black box. authprobe does not read business logic and cannot see authorization done deep inside a handler for data it did not request.
- The source-versus-service comparison is a text match on each route's own decorators and signature. It does not see class-level, group-level or global middleware.
- It is not a replacement for a penetration test or a full DAST scan.

## Project

Apache-2.0 licence. Report a vulnerability: [SECURITY.md](SECURITY.md). Contribute: [CONTRIBUTING.md](CONTRIBUTING.md). Cite: [CITATION.cff](CITATION.cff). Version history: [CHANGELOG.md](CHANGELOG.md).

Created by Jitendra Rout.
