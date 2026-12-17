# authprobe reference (flags, discovery, request bodies, checks, credentials)

> The full reference that used to be the README. For a short introduction see the [README](../README.md).


Open-source test harness by Jitendra Rout that checks whether your HTTP API **really** enforces authentication and authorization (401 / 403). Paste one file into your repository, point it at local, UAT, SIT or Prod, and it **discovers your endpoints from the repo itself** (OpenAPI/Swagger, Postman, and route definitions in most server languages), replays a catalogue of standards-mapped attacks against each one, and writes **SARIF, JUnit, JSON and HTML** reports with an endpoint-coverage section.

- No install step: one self-contained file, `bundle/authprobe.mjs` (Node.js >= 20). The `yaml` parser is bundled into it.
- Guard-railed by default: needs `--i-have-authorization`, refuses non-local hosts unless `--allow-host` confirms them, skips mutating methods, rate-limited, tokens come from the environment and are redacted from reports. These are speed bumps against accidents, not an authorization control: you remain responsible for permission to test.
- **`--include-mutating` is not read-only**: the baseline request uses your valid token and really executes the operation (e.g. `DELETE`). Use disposable staging data only.
- Every check maps to CWE and the OWASP API Security Top 10 (2023)

> Only test systems you own or are explicitly authorized to test.

## Quick start (copy / paste into your project)

1. Copy `bundle/authprobe.mjs` (plus `LICENSE`, `NOTICE`) into your repo, e.g. `tools/authprobe/`.
2. From the repo root, list what it found (sends no requests):

```bash
node tools/authprobe/authprobe.mjs --list
```

3. Run it against any environment:

```bash
export API_TOKEN=...        # valid JWT for a normal user
export API_TOKEN_LOW=...    # optional: low-privilege JWT for authorization checks
node tools/authprobe/authprobe.mjs \
  --base-url https://uat.example.com --allow-host uat.example.com \
  --token-env API_TOKEN --low-priv-token-env API_TOKEN_LOW \
  --format html,sarif,junit --i-have-authorization
```

With no `--openapi`/`--endpoints`, it scans the current directory. Reports and `endpoints.json` go to `./authprobe-report/`.

Try it first on the bundled intentionally vulnerable API (clone this repo, then `npm ci && npm run demo`).

Prefer not to repeat flags? `node authprobe.mjs --init` writes `.authproberc.json`; every option also reads `AUTHPROBE_<OPTION>` environment variables. Add `--export-review-packet` for a single Markdown file a reviewer can read. See `docs/SETTINGS.md`.

## Endpoint discovery

| Source | What is read |
|---|---|
| Spec files | OpenAPI 2/3 and Swagger, JSON or YAML (honours `servers` / `basePath`); Postman v2.1 collections |
| Source code | Route definitions for Express/Koa/Fastify/Hapi, NestJS, Flask/FastAPI/aiohttp/Django, Spring/JAX-RS/Ktor/Play, ASP.NET (controllers and minimal API), Go (gin/chi/net-http/gorilla), Rails/Sinatra, Laravel/Symfony/Slim, actix/rocket/axum, Phoenix, Vapor, Crow/httplib |
| Your own rules | `authprobe.rules.json` in the repo root: `{"rules":[{"framework":"x","extensions":["zig"],"pattern":"on\\(\"(?<method>[A-Z]+)\",\\s*\"(?<path>/[^\"]*)\""}]}` |
| Heuristic | `--heuristic` also tests low-confidence string-literal candidates (off by default; counted in the report) |

Spec and code results are merged. Routes found in code but in no spec are reported as **undocumented** (shadow endpoints) and tested anyway; `--fail-undocumented` turns them into a CI failure. Findings in SARIF point at the code or spec file and line. Vendored, build, `.gitignore`d and test files are skipped (`--include-tests` to scan tests); the pasted tool folder never scans itself. Useful flags: `--repo <dir>`, `--exclude <name>`, `--prefix /api` (mount prefix for code routes), `--no-code-scan`, `--no-discover`.

## Environments and token generation by URL

Describe each environment once in `authprobe.config.json` (see `authprobe.config.example.json`) and pick it with `--env`. The file holds URLs and the **names** of environment variables, never secrets.

```bash
export UAT_CLIENT_ID=... UAT_CLIENT_SECRET=... UAT_LOW_CLIENT_ID=... UAT_LOW_CLIENT_SECRET=... UAT_ROGUE_CLIENT_ID=... UAT_ROGUE_CLIENT_SECRET=...
node tools/authprobe/authprobe.mjs --env nonprod --i-have-authorization      # tokens come from the nonprod token URL
node tools/authprobe/authprobe.mjs --env prod    --i-have-authorization      # tokens come from the prod token URL
```

For each environment authprobe requests, from that environment's token URL: the **valid** token (`token`), a **low-privilege** token (`lowPrivToken`), a token for a client that is **not on the API allow-list** (`unlistedToken`, scenario AUTHZ-003) and a **second user's** token (`otherUserToken`, BOLA). Supported grants are client credentials (HTTP Basic or `"clientAuth": "body"`) and password. Without a config file use `--oauth-token-url` with `--oauth-client-id-env/--oauth-client-secret-env`, `--low-priv-client-*`, `--unlisted-client-*`, `--other-user-client-*`, `--oauth-grant password --oauth-username-env/--oauth-password-env`, `--oauth-scope`, `--oauth-audience`.

An environment named `prod*` (or with `"production": true`) is protected: `--include-mutating` is refused, the default rate is 2 requests/second and a rate above 5 is refused. Token URLs must be `https` (loopback excepted).

### Passing everything as arguments

Every value can also be given on the command line (a config file is optional):

```bash
node tools/authprobe/authprobe.mjs \
  --base-url https://api.uat.example.com --allow-host api.uat.example.com \
  --token-url https://idp.uat.example.com/oauth2/token --oauth-scope api.read \
  --client-id APP --client-secret ... \
  --low-priv-client-id LOW --low-priv-client-secret ... \
  --unlisted-client-id ROGUE --unlisted-client-secret ... \
  --i-have-authorization
```

- `--oauth-client-auth basic|body|jwt`: how clients authenticate to the token URL; `jwt` sends a `client_secret_jwt` assertion signed with the client secret (RFC 7523).
- `--username/--password` (password grant), `--other-user-client-id/--other-user-client-secret` (BOLA).
- JWT you sign yourself (local/dev/test): `--jwt-secret ... --jwt-client-id web-app --unlisted-jwt-client-id evil-app --jwt-claims '{"sub":"alice"}'`.
- **Secrets on the command line are visible in shell history and process lists**; authprobe prints a warning and never writes them to reports. In CI prefer the matching `*-env` flags (`--oauth-client-secret-env`, `--jwt-secret-env`, ...) fed from a secret store.

## Request bodies from your source code

For code-discovered POST/PUT/PATCH endpoints authprobe locates the request model and builds a body containing the **mandatory fields**:

| Language / framework | Where the model is found | What marks a field mandatory |
|---|---|---|
| Java / Kotlin (Spring, JAX-RS) | `@RequestBody` / entity parameter, class or record | `@NotNull`, `@NotBlank`, `@NotEmpty`, `@NonNull`, `@Column(nullable=false)`, `@JsonProperty(required=true)`; Kotlin non-null type without default |
| C# (ASP.NET) | `[FromBody]` / bound parameter | `[Required]`, `required` modifier, `[BindRequired]`, `[JsonRequired]`, value types with `[Range]` |
| Python (FastAPI, Pydantic, dataclasses, DRF serializers) | typed handler parameter | no default, `Field(...)`, `required=True` |
| TypeScript (NestJS class-validator, interfaces) | `@Body() dto: Dto` | validators without `@IsOptional`; non-optional properties |
| Go (gin, echo, net/http) | `var req T` + `ShouldBindJSON`/`Decode` | `binding:"required"` / `validate:"required"` |
| Rust (actix, axum, rocket) | `Json<T>` | non-`Option` fields without `#[serde(default)]` |
| PHP (Laravel, Symfony) | FormRequest type-hint or DTO | `'required'` rules, `#[Assert\NotBlank]` |
| Express, Koa, Flask and other dynamic code | fields read from the handler (`req.body.x`, destructuring, `request.json['x']`) | every field read (marked "inferred") |

Values respect constraints (`@Size(min)`, `@Min`, `@Email`, `Field(min_length)`, `in:` rules, enums use the first value, nested models and lists are filled). If a model has no markers at all, every field is sent. `--list` shows the source of each body; endpoints whose model could not be found send `{}` and are listed so you can supply them with `--bodies`. Spec bodies and `--bodies` always win over source models.

## How results are judged

The goal of every probe is a **401 or 403 decided by the token and authorization**, nothing else.

| Response to an auth probe | Verdict |
|---|---|
| 401 / 403 | PASS |
| **2xx** | **FAIL, critical** (the endpoint served a request that should have been refused) |
| **400 / 422** | **ERROR**: validation rejected the request before the auth layer ran, so nothing was verified. Fix the body or parameters (`--bodies`). The run exits 2. `--accept-400` treats 400 as a rejection. |
| 404 / 405 / 410 | SKIP (route or resource not found) |
| 3xx / 5xx | FAIL at the scenario's severity |

If the baseline request with your valid token returns 400/422, the token-based scenarios for that endpoint are reported as ERROR, not as passes.

## Request bodies

For POST/PUT/PATCH/DELETE endpoints (only exercised with `--include-mutating`), authprobe builds a schema-valid body (POST, PUT, PATCH and DELETE; `{}` as JSON when no schema is known) so probes are not rejected with 400/422 before auth is evaluated. Sources, in order: your `--bodies` file, the spec's `example`, then values generated from the request schema (required fields only; enums, formats, `$ref` and `allOf` handled; Postman raw JSON bodies are reused). Path parameters use spec examples or a UUID/`1`. Override any endpoint with `--bodies bodies.json`:

```json
{ "POST /orders": { "sku": "ABC-1", "qty": 2 } }
```

## Checks

| ID | Check | CWE | OWASP API 2023 |
|----|-------|-----|----------------|
| AUTH-001 | Missing credentials rejected | 306 | API2 |
| AUTH-002 | Malformed credentials rejected (empty, garbage, wrong scheme) | 287 | API2 |
| AUTH-003 | Unsigned token (`alg:none`) rejected | 347 | API2 |
| AUTH-004 | Invalid signature rejected | 347 | API2 |
| AUTH-005 | Modified claims rejected | 347, 345 | API2 |
| AUTH-006 | Weak-key HMAC forgery rejected | 327, 347 | API2 |
| AUTH-007 | Expired token rejected | 613 | API2 |
| AUTH-008 | Token in URL query not accepted | 598 | API2 |
| AUTH-009 | Alternate HTTP methods do not bypass auth | 285, 650 | API8 |
| AUTH-010 | Path variants do not bypass auth | 288, 436 | API8 |
| AUTH-011 | Spoofable proxy headers do not bypass auth | 290, 348 | API8 |
| AUTH-012 | Untrusted key references (`kid` traversal, external `jku`) rejected | 345, 22 | API2 |
| AUTH-013 | Auth failures are well-formed (`WWW-Authenticate`) and do not leak internals | 209, 200 | API8 |
| AUTH-014 | CORS does not trust arbitrary origins with credentials | 942 | API8 |
| AUTHZ-001 | Insufficient privilege returns 403 | 862, 863 | API5 |
| AUTHZ-002 | Object-level access control: another user's token cannot read your resource (BOLA/IDOR) | 639, 284 | API1 |
| AUTHZ-003 | Application allow-list: a valid token issued to a **non-allow-listed client** is refused | 862, 285 | API5 |
| AUTHZ-004 | A correctly signed JWT for an **unregistered application** is refused (needs the signing secret; local/dev/test) | 862, 345 | API2 |

Method: before token-based checks, a baseline request with your valid token must return **2xx** on that endpoint; otherwise the checks are reported as `SKIP` rather than giving misleading results. Missing inputs (e.g. no expired token) also yield `SKIP`, never `FAIL`. Likewise a 404/405/410 answer to an attack probe is reported as `SKIP` ("authentication was not evaluated"), not as a finding, so a sample path id that does not exist cannot produce false alarms; use real resource ids (`--owned-resources`) for object endpoints. The summary always reconciles: `total = pass + fail + skip + error`.

AUTHZ-001 only runs on endpoints that declare OAuth scopes in the spec or are listed with `--restricted`, to avoid false positives on endpoints every user may call.

## Credentials

Secrets are never accepted as command-line flags (they leak into shell history and process lists).

| Option | Purpose |
|--------|---------|
| `--token-env NAME` | env var with a valid token |
| `--low-priv-token-env NAME` | valid but under-privileged token |
| `--expired-token-env NAME` | genuinely expired token from your IdP |
| `--other-user-token-env NAME` + `--owned-resources file` | second user's token plus `METHOD /path` lines for resources the primary user owns (BOLA/IDOR) |
| `--oauth-token-url` + `--oauth-client-id-env` + `--oauth-client-secret-env` | fetch via OAuth 2.0 client credentials |
| `--token-cmd "cmd args"` | command (no shell) that prints a token |
| `--unlisted-token-env NAME` | valid token issued to a client that is **not** on the API allow-list (AUTHZ-003) |
| `--unlisted-client-id-env` + `--unlisted-client-secret-env` (+ `--oauth-token-url`) | fetch that token with a second, unregistered OAuth client |
| `--jwt-secret-env NAME` [+ `--jwt-claims '{"sub":"alice","client_id":"web"}'`] | you own the HS256 secret (local/dev/test): authprobe mints the valid JWT itself and a signed JWT for an unregistered app (AUTHZ-004) |

What authprobe can and cannot generate: it **forges** invalid JWTs itself (unsigned, bad signature, modified claims, weak key, expired-style, kid/jku). It **mints valid JWTs** only when you provide the HS256 secret. It **fetches OAuth2 tokens** by client credentials (valid client and, optionally, a non-allow-listed client). Authorization-code or password flows need a human or your IdP, so supply those tokens with `--token-env` or `--token-cmd`. For UAT/Prod, where you do not hold the signing key, use a real token for a client that is registered at the IdP but not on the API allow-list (`--unlisted-*`).

## CI

```yaml
- run: node tools/authprobe/authprobe.mjs --base-url "$STAGING_URL" --allow-host staging.example.com --token-env API_TOKEN --format sarif --i-have-authorization
- uses: github/codeql-action/upload-sarif@v3
  with: { sarif_file: authprobe-report/report.sarif }
```

Exit codes: `0` ok, `1` findings at or above the threshold, `2` usage/runtime error **or an incomplete run** (some checks errored, or none could be executed, e.g. the target was unreachable or no credentials were supplied). A security gate must not pass when nothing was verified; add `--allow-incomplete` to opt out, or `--fail-on never` for report-only mode. Control the threshold with `--fail-on any|low|medium|high|critical|never` (for example `--fail-on high` ignores low and medium findings).

Or use the bundled GitHub Action:

```yaml
- uses: jitendrarout/authprobe@v0
  with:
    args: --base-url ${{ vars.STAGING_URL }} --allow-host staging.example.com --openapi openapi.json --token-env API_TOKEN --fail-on high --format sarif --i-have-authorization
  env: { API_TOKEN: "${{ secrets.API_TOKEN }}" }
```

## Library use

```js
import { run, endpointsFromOpenApi, toSarif } from 'authprobe';
const report = await run({ baseUrl, endpoints: endpointsFromOpenApi(spec), credentials: { valid }, rateLimitPerSec: 5, timeoutMs: 10000, includeMutating: false });
```

## Limitations

- **Endpoint inventory.** The report compares the live service with the spec and the code: routes served but missing from every spec (shadow endpoints, with the status an unauthenticated request got), documented routes the service does not serve (stale docs), and code routes it does not serve (dead code or false candidates). Mutating endpoints are only counted as checked when mutating tests are on.
- Static discovery cannot guarantee that **every** endpoint is found: routes registered dynamically at runtime, or mounted under prefixes set in config or another file, may be missed or appear without their prefix. The report lists hints and a coverage summary; use `--prefix`, a spec, or custom rules to close gaps.
- Mutating endpoints (POST/PUT/PATCH/DELETE) are discovered but not tested unless `--include-mutating`.
- A route that returns 404/405/410 for a probe is reported as SKIP (inconclusive), never as a pass.
- Only bearer/JWT-style attacks are built in. Checks are black-box signals, not proof of exploitability; review findings.
- Not a replacement for a full DAST or manual penetration test.

## References

OWASP API Security Top 10 (2023) · OWASP ASVS V2/V3/V4 · OWASP WSTG-ATHN/ATHZ · RFC 6750 · RFC 8725 (JWT BCP) · CWE-287/306/347/862/863

## License

Apache-2.0. See [SECURITY.md](SECURITY.md) to report vulnerabilities and [CONTRIBUTING.md](CONTRIBUTING.md) to contribute.

## Role matrix, grouped findings, baselines and route dumps (0.8.0)

- **Role access matrix:** `--roles roles.json` sends every role to every endpoint with its own token and compares the answer with the policy you wrote (deny wins). Escalations are findings; the report has the full role-by-endpoint table. See `docs/ROLES.md` and `examples/roles.example.json`.
- **Reproduce any failure:** every failing result has a `curl` command with credentials as `${VALID_TOKEN}`-style variables, never values.
- **Findings grouped by likely cause:** failures that behave identically across many endpoints are one group, with the shared path prefix and source file.
- **Baselines:** `--baseline old/report.json` lists what is new and what is fixed; `--fail-on-new` gates a pipeline on new findings only.
- **Route dumps:** `--endpoints` accepts Fastify `printRoutes()`, `express-list-endpoints` JSON and `flask routes` as they are, giving exact mount prefixes and an exact documented-but-not-registered list. See `docs/ROUTE-DUMPS.md`.

## What's new in this build

**Extra token and hygiene scenarios (30 in total plus opt-in modules)**
AUTH-015 no `exp`, AUTH-016 future `nbf`, AUTH-017 signed expired token, AUTH-018 wrong audience, AUTH-019 wrong issuer, AUTH-020 `Bearer null/undefined/[object Object]`/bare/whitespace, AUTH-021 case-insensitive scheme (a valid token under lower-case `bearer` is expected to be accepted, RFC 9110), AUTH-022 8 KB token, AUTH-023 SQLi/XSS strings in the token, AUTH-024 duplicate `Authorization` headers, AUTHZ-005/006 OAuth/JWT token-type confusion. Always on: HDR-001 security headers, LEAK-001 information leakage.

Claim-level scenarios (AUTH-015..019, AUTHZ-001 wrong scope) only mean something when the token is validly signed. Pass `--jwt-secret`/`--jwt-secret-env` (HS256, local/dev/test) or IdP-issued tokens (`--wrong-audience-token-env`, `--wrong-issuer-token-env`). authprobe first re-signs the unchanged token as a control; if the server rejects the control, the claim scenarios are skipped with an explanation instead of reporting a misleading pass.

**Opt-in modules:** `--verb-fuzz`, `--cors-test`, `--payload-test` (`--payload-size`), `--injection-test`, or `--all-modules`. Payload and injection modules are refused against prod.

**Request preparation:** `--extra-headers`, `--no-auto-headers`, `--content-types`, `--no-retry-on-415`, `--no-auto-correct`. 400/422 responses are parsed (Spring, JAX-RS/Hibernate, FastAPI, Laravel, NestJS class-validator, DRF, RFC 7807, generic), the body is patched and retried up to 4 times. Corrections are listed in the report.

**Discovery:** Java class+method paths, constants, regex templates, array mappings, Micronaut; Express nested router mounts across files; Flask Blueprint prefixes; FastAPI APIRouter/include_router prefixes. `--list` shows `[public]`, `[privileged]`, `[auth: @X roles]`, `[headers: ...]`, `[consumes: ...]`. Auth-annotation awareness is Java/Kotlin only.

## Deep suite and sensitive-information detection (on by default; `--no-deep` to drop)

The deep suite adds 14 scenarios aimed at the ways real gateways let callers through:

| ID | What it tries |
|---|---|
| PATH-001 | Path-normalisation variants without credentials: trailing/double slash, `/./`, `%2e`, `;x=1`, `..;/`, `.json`/`.css`, case flip, percent-encoded letter |
| VER-001 | Other API versions (v0/v1/v3, no version, `/internal`, `/beta`, `/legacy`) without credentials |
| METH-001 | `X-HTTP-Method-Override`, `X-HTTP-Method`, `X-Method-Override`, `?_method=`, and HEAD |
| SPOOF-001 | Spoofed `X-Forwarded-For`/`X-Real-IP`/`Forwarded`, remote-user and role headers, internal flags, `X-Original-URL` |
| CHAN-001 | A valid token sent via `X-Auth-Token`, `X-API-Key`, cookies or query parameters instead of `Authorization` |
| JWTX-001 | Signature removed, `alg` NONE/None/nOnE, `kid` traversal/SQLi with empty or guessed key, RS256-to-HS256 confusion (`--jwt-public-key`) |
| TOKTYPE-001 | ID token, refresh token, other-environment token, revoked token (`--id-token-env`, `--refresh-token-env`, `--other-env-token-env`, `--revoked-token-env`) must be rejected |
| RESP-001 | 401 carries `WWW-Authenticate` (RFC 9110) |
| CACHE-001 | Authenticated responses are not publicly cacheable; cookie flags |
| MASS-001 | Privileged properties (role, isAdmin, tenantId, price...) in create/update bodies are not bound (`--include-mutating`) |
| TENANT-001 | Tenant/account header must not override the token's identity |
| PUBLIC-001 | Endpoints declared public really are, and expose no secrets or personal data |
| RATE-001 | A burst of bad-credential requests (`--burst-size`, default 40, 15 in prod) is throttled |
| TLS-001 | A valid token is not accepted over plain `http://` |

Bypass variants (PATH, VER, METH, SPOOF, CHAN, JWTX) are skipped on an endpoint that already answers without credentials (AUTH-001), because they would add nothing.

**LEAK-002 (always on)** inspects every error response received by every scenario, not just dedicated probes. It flags internal package and class names (Java, Kotlin, .NET, PHP, Python), database tables, columns, constraints, indexes and collections (PostgreSQL, MySQL, SQLite, SQL Server, Oracle, MongoDB, ORM and driver exceptions), SQL statements, stack traces, server file paths, private IPs and internal host names, cloud ARNs and buckets, connection strings, secrets (keys, JWTs, credential-like values), personal data (SSN, card numbers, emails), debug pages and version banners. Secrets and passwords are always masked. Each finding appears in the report's "Sensitive information exposed" section with the probe that provoked it, and as a LEAK-002 FAIL per endpoint (critical for secrets and connection strings, high for database and package details).

## GraphQL, reverse BOLA and JWKS

```
# GraphQL: read-only queries, judged on the response body (HTTP 200 with an errors array counts as rejected)
node authprobe.mjs --base-url https://api.uat.example.com --token-env TOKEN --graphql-path /graphql --i-have-authorization

# Reverse BOLA: the primary token must not reach the other user's resources (AUTHZ-007, and AUTHZ-002 for the primary user's own)
node authprobe.mjs ... --owned-resources mine.txt --other-owned-resources theirs.txt --other-user-token-env OTHER_TOKEN

# Issuer public key from a JWKS, enabling the RS256-to-HS256 confusion probes (JWTX-001)
node authprobe.mjs ... --jwks-url https://idp.example.com/.well-known/jwks.json
```

## Default run

`node authprobe.mjs --base-url <url> --token-env TOKEN --i-have-authorization` runs the 26 core checks plus the deep suite, GraphQL checks (only on GraphQL endpoints), verb-fuzz and CORS. Extra credentials (low-privilege, other user, non-allow-listed client, ID/refresh/revoked tokens, JWKS) unlock more checks; without them those checks are reported as SKIP, never as failures. `--payload-test` and `--injection-test` stay opt-in. `--core-only` narrows to the core 26.

## Try the role matrix locally

`examples/vampi-roles-lab` builds VAmPI with three roles (admin, librarian, member) and two planted role bugs: `./setup.sh`, `./run-lab.sh`, `./test-lab.sh`. See its README.

## 0.8.2 notes

- `--include-reset` (role matrix also probes database-reset routes, last) and `--session-ending '<rules>'` (extra routes that end or switch the session; they run last, with fresh tokens when `--token-cmd` or a role `tokenCmd` is given).
- A 429 is waited out and, if it persists, reported as SKIP, never as a failure.
- The coverage line separates routes that reached the authentication layer from routes that only got 400/404/5xx answers.
