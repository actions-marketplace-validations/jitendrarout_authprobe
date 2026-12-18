# Changelog

## 0.12.3 (fixes from a run against a Django-style application)

- Role matrix and flows: each role's `tokenCmd` (and `--token-cmd` for `main` in flows) runs again right before the matrix and before each flow. Before, tokens were fetched once at start-up, and on a run longer than the application's idle-session timeout every role was refused and every flow failed.
- Role matrix: a role whose every request was refused by a redirect to the sign-in page (not only by 401) gets the "token or session looks expired" warning, and a `tokenEnv` role whose token is more than 20 minutes old when the matrix starts gets a warning to use `tokenCmd`. A failing flow step refused with 401 or a sign-in redirect says that an expired session may be the cause.
- ENUM-002: hidden form fields (Django `csrfmiddlewaretoken`, Rails `authenticity_token`, Laravel `_token`, ASP.NET `__RequestVerificationToken`), CSRF meta tags and long random strings are ignored when the two sign-in answers are compared. Before, every Django, Rails, Laravel or ASP.NET login form was a false finding.
- SESS-001: requests carry the same `Accept` header as the main probes (`application/json`, or yours from `--header-env`), and a redirect to the sign-in page after logout counts as the session being refused. Before, a browser-style app's 302 to `/login/` was reported as "not conclusive".
- Role matrix: on logout-type routes a redirect to the sign-in page counts as access for a role the policy allows (it is what a successful logout looks like) and as unclear for one it denies. Before, every role was reported as refused on logout.

## 0.12.2

- GitHub Action renamed to "authprobe API Security Test" for the GitHub Marketplace (the name "authprobe" is taken there). Use it as `uses: jitendrarout/authprobe@v0`.
- CI and the action use `actions/checkout@v6` and `actions/setup-node@v6` (Node 24 runners).
- Repository URL filled in everywhere, including the SARIF `informationUri`.
- No change to checks or command-line behaviour.

## 0.12.1 (fixes from runs against real applications)

- Flows, SESS-001, ENUM-001/002 and the OAuth checks now use the same request rules as the main pass: the session cookie (`--session-cookie`) and the CSRF cookie/header. Before, they sent a bare bearer token.
- ENUM-002: the made-up user has the same shape as `--login-user` (same e-mail domain, same digit count). If both attempts are stopped by CSRF or input validation the result is SKIP "inconclusive", not a pass. Same status and message are now also compared by response time (median of 3 attempts each, flagged at 3x and 20 ms; `--enum-timing-tries 1` turns it off).
- ENUM-001 uses the concrete ids in `--owned-resources` directly, besides templated routes with sample ids.
- LEAK: digits inside UUIDs, long hex ids and decimals are no longer read as card numbers; a card needs a valid prefix and Luhn check; one lone match is low confidence. The token issuer, token URL and `--allow-host` hosts are never reported as internal hosts.
- Role matrix: a redirect to a sign-in page counts as a refusal, `--allow-redirects` makes other redirects count as access, `--deny-status 404` counts a 404 as a refusal only when it looks like the answer for a made-up id. A 401 without WWW-Authenticate (on a server that sends it for real authentication failures) is the route rejecting its input, not a refused token. The matrix warns when many cells are unclear because of 404 or redirects.
- Start-up check of token expiry: an expired token stops the run; a token that will expire before the run is estimated to finish gives a warning.
- Every request carries `X-Authprobe-Run: <id>`; 2xx POST answers with an id or Location are listed in `report.json` (`created`) and the review packet, so test data can be removed.
- Skipped checks: the console and the review packet show the main reasons.
- Inventory: a route with a path parameter that only answers 404 is "undecided", not "not served".
- AUTH-024 now runs in cookie mode (duplicated session cookie, both orders).
- Request bodies from OpenAPI fall back to the first non-multipart content type.

## 0.12.0

- `--init` writes a starter `.authproberc.json`. Any option can come from that file (`--rc <file>` for another), from `AUTHPROBE_<OPTION>` environment variables, or from flags; flags win, then environment, then file. Unknown option names and raw secrets in the file are refused. See `docs/SETTINGS.md`.
- `--export-review-packet` writes `review-packet.md`, a single reviewer-facing file: coverage and gaps, findings with fixes and repros, shared causes, source-versus-service, role summary, undecided checks, a checklist and the limits of the evidence.

## 0.11.0

- OAuth token, introspection, revocation, PAR and device-code endpoints authenticate the client, not a bearer token, so they are now treated as public automatically (a stderr line says so; `--no-auto-public` tests them as bearer-protected). This removed 29 false auth-layer ERRORs from the lab run.

- **`--flows flows.json` (FLOW-001).** Multi-step checks you write: "A creates, B tries to act, expect 403". Steps name their credentials (`main`, `other`, `none`, a role), capture values (`json:`, `header:`, `regex:`) and carry expectations on status and body. `setup` steps that fail make the flow an ERROR, `cleanup` steps always run. Nothing is created on your behalf. See docs/FLOWS.md.
- **Source versus service.** Routes found in code get a `guard` hint (decorators, annotations, middleware, `Depends`, `->middleware`, ...), taken only from the code that belongs to the route. The report compares it with the answer to a request without credentials: a guard that is declared but not applied is called out on the finding and in a table; "no guard found and open" corroborates a finding. See docs/GUARDS.md.
- The VAmPI roles lab now plants one weakness per check family (id-existence oracle, refresh and OAuth endpoints, CSRF route, hand-written router, declared-but-inert guard, fixed-name seed book) and `test-lab.sh` runs everything in one command; its README lists the expected findings.
- Found while reviewing the live report and fixed: a flow failure printed `{{rand}}` instead of the real path; guard hints leaked from one route's decorators to the next route.

Not done: static guard extraction does not see class-level, group-level or global middleware; flows are replayed once, in order, with no loops or conditions.

## 0.10.0

Multi-request checks, all generic (no application-specific names or routes). Each runs when its inputs are present and reports SKIP, with the reason, when it cannot judge.

- **SESS-001 logout revokes the token.** Mints a disposable token with `--token-cmd`, uses it, calls the logout route (found automatically, or `--logout "POST /auth/logout"`) and uses the token again. A 2xx afterwards is a high finding. The token used for the rest of the run is never logged out.
- **SESS-002 refresh token reuse.** `--refresh-token-cmd` (prints a fresh refresh token) and `--refresh-url` (default `--token-url`): the token is exchanged twice; the second use must be refused.
- **ENUM-001 existence oracle on ids.** With `--other-user-token-env`, a real foreign id and a made-up id must get the same answer (403 versus 404 reveals which ids exist). Only routes whose sample id is a real object of the main token are judged; others are listed as skipped.
- **ENUM-002 user enumeration at sign-in.** `--login-url`, `--login-user`, `--login-fields`, `--login-form`: an existing user with a wrong password and an unknown user must get the same status and message. Two failed attempts for the existing user only. Answers that signal failure in a 200 body are compared too.
- **OAUTH-001..004.** `--oauth-authorize-url --oauth-client-id --oauth-redirect-uri`: look-alike redirect URIs must not be redirected to (001), a request without a code challenge must be refused (002), the state must come back (003; 002 and 003 need a signed-in session, `--oauth-use-token` or `--session-cookie`, otherwise they are SKIP). `--oauth-code-cmd` with `--oauth-token-url`: a code must work once (004).
- A connection reset on a well-formed request (socket hang up, ECONNRESET) is retried once before it is reported as an error; this appeared once the local default rate went to 25 requests per second.
- Every secret these checks mint or receive (tokens, refresh tokens, codes, issued tokens) is removed from all report files.
- The VAmPI lab gained `POST /auth/logout`, which revokes nothing (stateless JWT): SESS-001 and ENUM-002 find real weaknesses there.

Not covered: OAUTH checks that need a browser login to obtain a code; ENUM-001 was exercised on a test server only (the lab has no route that distinguishes the two cases).

## 0.9.1

Everything is generic; none of it is specific to one application. Verified against the VAmPI roles lab (same findings as 0.8.2, the 11 duplicate RESP-001 findings gone, per-role ids used).

- **Request bodies from handler code** now follow the variable the parsed body is read into (`const body = await readJson(req); body.title`, `payload["sku"]`, `data.get("qty")`) and direct destructuring (`const {a, b} = await readJson(req)`). A hand-written route's handler ends where the next path comparison starts, so neighbouring handlers do not lend each other fields.
- **Per-role ids and samples** in the roles file (`ids`, `samples` with `match`, `path`, `ids`, `query`, `body`): each role is sent to its own records. See docs/ROLES.md.
- **CSRF.** A cookie named like csrf/xsrf set by `GET /` (or `--csrf-url`) is sent, with its header, on state-changing requests, so credential-less writes reach the authentication layer instead of being answered 403 by CSRF protection. `--csrf-cookie`, `--csrf-header`, `--csrf-url`, `--no-csrf`. When CSRF 403s are seen without it, the report records `csrfBlocked` and a warning says what to do.
- **PUBLIC-001** no longer reports a sign-in, token, register or password-reset route that answers 401/403 to a request without credentials.
- **RESP-001 / AUTH-013:** a missing `WWW-Authenticate` on a request without credentials is reported once (AUTH-013); the RESP-001 duplicate is folded into it.
- **Default rate is 25 requests/second for a local target** (5 elsewhere, 2 for production); a 429 still pauses and retries.
- **`--endpoint-timeout 'rule=ms,...'`** gives slow endpoints more time than `--timeout`.

## 0.9.0

Discovery that does not depend on a framework (generic, no application-specific rules):

- **Hand-written routers.** Code that compares the request path by hand is now found: a prefix plus a suffix on the same path variable (`startsWith`/`endsWith`, `startswith`/`endswith`, `strings.HasPrefix`/`HasSuffix`, `str_starts_with`/`str_ends_with`, `start_with?`/`end_with?`) becomes one route with a variable segment, e.g. `/items/{id}/publish`; equality on a path-like variable (`pathname === "/x"`) is a route. The method is read from the same condition only; with none written, GET is assumed and a hint says so. A lone prefix is a low-confidence candidate (`--heuristic`).
- **Query parameters read from handler code** (`searchParams.get`, `req.query.x`, `request.args.get`, `r.URL.Query().Get`, `$_GET[...]`, `getParameter`, ...) are sent with name-appropriate sample values, so a missing required parameter cannot answer 400 before the auth layer. `--list` shows them as `?name`. A probe's own query wins.
- New `Endpoint.requiredQuery`, merged like `requiredHeaders`.

Limits: handlers defined away from the route line are not followed; routes built from variables are not resolved.

## 0.8.2

Generic fixes from outside feedback on real runs. None is specific to one application.

- **Redaction.** Secrets are now removed in every form they can take: URL-encoded (also double-encoded and `+` for spaces), JSON-escaped, base64 and base64url, and each long segment of a JWT on its own. A final sweep runs over every file written (`report.json`, HTML, SARIF, JUnit, `endpoints.json`), covering all credentials, every role token, sensitive `--extra-headers` values and any token fetched during the run.
- **429 is not an auth answer.** A probe answered 429 waits (Retry-After, capped at 30 s, otherwise 1.5 s then 3 s) and is asked again, twice at most. If the limiter still answers, the result is SKIP ("authentication was not evaluated"), never FAIL, the run prints a warning and `report.rateLimited` counts them. This also removes the RATE-001 conflict, since a working limiter no longer fails the other checks. The burst check itself is unchanged.
- **AUTH-024 (duplicate Authorization headers).** Not run in `--session-cookie` mode (two cookies of one name are settled by the cookie parser, so a 2xx proves nothing). In header mode its failures are reported as low, as the check's own description says, instead of the generic critical.
- **Path variants (AUTH-010, PATH-001, VER-001) and fallback pages.** The tool learns what the application answers without credentials for an unknown path and for `/`. A variant that gets exactly that page is SKIP ("fallback page"), not a bypass. When the authenticated response is known, the variant must also differ from it; otherwise the fallback is only trusted if it is an HTML page, so an API that fails open with the same JSON for every path is still caught.
- **Data-reset detection is narrower and never silent.** Only whole-database names (create_db, reseed, wipe, truncate, drop_db, init_db, reset/reset_db/reset_data, factory_reset) count, and names about one credential or record (`reset-password`, `restore`, `clear`) are ordinary routes. Reset routes skipped by the role matrix are listed by name in the console and the report; `--include-reset` probes them (last).
- **Session-ending routes** (logout, signout, revoke, invalidate, end-session, disconnect; add others with `--session-ending 'POST /switch/*,...'`) run after everything else. With `--token-cmd` or a role `tokenCmd`, each request on them gets a fresh token, so a logout no longer spoils the checks after it.
- **Coverage is honest.** "Tested" is split into routes that reached the authentication layer (a 401, 403 or 2xx) and routes that only got 400/422, 404, 5xx or 429. The second group is listed in the report ("Authentication not evaluated") and in `report.coverage.authNotReached`.
- **Pre-flight notice** before the first request when write probes are on: how many POST, PUT/PATCH and DELETE endpoints will be called with real credentials, and how to stop or turn writes off.
- Tests: 152 to 160 (`test/generic-0-8-2.test.mjs`), each of the new behaviours checked against a mutation that removes it.

Not done in this release (larger, listed for 0.9): discovery of prefix/suffix route matching and required query parameters, request bodies derived from handler code, per-role sample ids and bodies, CSRF cookies for credential-less probes, de-duplicating RESP-001 and AUTH-013, a higher default rate on localhost, per-endpoint timeouts.

## 0.8.1

Found by running authprobe against a VAmPI copy with three roles (`examples/vampi-roles-lab`, see `docs/VALIDATION.md`):

- **Role matrix could corrupt its own results.** A `DELETE` probe ran in the middle of the matrix and removed the account behind a role's token, so every later row for that role was answered 401 and counted as a correct refusal (and, on VAmPI, orphaned data made other rows return 500). The matrix now probes reads first, writes next and DELETE last, and the main scenario pass probes DELETE just before data-reset routes, so a deleted sample record no longer breaks the checks that follow.
- **New warning:** a role whose token is answered 401 where its policy allows access, after the token had already worked ("an earlier probe may have invalidated the token ..."). A 401 where the policy denies is not warned about: VAmPI answers 401 for "Only Admins may delete users!".
- **New hint** on role-matrix rows where a write returns 409/5xx after another role already wrote: the shared sample body probably collided with a unique field.
- **Inventory:** a parameterised route that appears in the supplied route dump is registered, so a 404 for the sample id no longer lists it under "documented but not served".
- **AUTH-021 false positive:** a 404/410 on the "valid token under lower-case bearer" probe is now an inconclusive ERROR ("sample resource no longer exists"), not "valid token rejected".
- **HTML report severity:** the header counts and the finding cards used the check's default severity and ignored per-result escalations, so a run with 13 critical results (forged JWT accepted, wrong scheme accepted) showed "0 critical". Counts and cards now use each result's own severity (a card shows the worst of its results).
- Tests: 147 to 152 (`test/lab-regressions.test.mjs`).
- Example: `examples/vampi-roles-lab` (VAmPI plus librarian/admin routes with two planted role bugs, token script, roles file, run scripts).

## 0.8.0

- **Role access matrix** (`--roles roles.json`, new check ROLE-001, `docs/ROLES.md`). Every role is sent to every non-public endpoint with its own token and compared with a deny-wins allow/deny policy. A role that reaches an endpoint its policy denies is a high-severity FAIL with a repro; refusals where the policy allows, and unclear answers (400/422/404/405/410/3xx/5xx), are shown in the matrix and never count as a pass. The report has a full role-by-endpoint table with the deviations first, the JSON has `roleMatrix`, and there are warnings for a role whose token is expired or never gets a 2xx. Mutating methods need `--include-mutating`, data-reset routes and relative duplicates are left out, tokens come from the environment (`tokenEnv`) or a command (`tokenCmd`) and never from the file.
- **Reproduction commands.** Every failing result carries a `curl` command (`repro` in the JSON, "Reproduce" in the report). Credentials are shell variables (`${VALID_TOKEN}`, `${ROLE_ADMIN_TOKEN}`), never values; tokens a probe forged are described by the probe's name; sensitive `--extra-headers` values are redacted; bodies are shell-quoted.
- **Findings grouped by likely cause.** Failures with the same check and the same observed behaviour across several endpoints become one group, with the shared path prefix and the source file that declares most of them ("Findings grouped by likely cause", `triage` in the JSON, one console line).
- **Baseline comparison.** `--baseline previous/report.json` adds "Changes since the baseline": new, fixed, still failing and not retested. `--fail-on-new` exits 1 only for new findings (still honours `--fail-on <level>`), so an existing backlog does not block a pipeline. Checks that were hidden behind an open endpoint appear as new once it is secured; that is intended.
- **Route dumps** (`docs/ROUTE-DUMPS.md`). `--endpoints` accepts the framework's own route table as it is: Fastify `printRoutes()` (4 and 5), `express-list-endpoints` JSON and `flask routes`. Mount prefixes are exact, so no relative duplicates. With a spec this gives an exact "documented but not registered" and "registered but undocumented" list without sending a request. Verified against output captured from the real packages (fixtures in `test/fixtures/route-dumps`).
- Tests: 131 to 147 (roles 5, triage 6, route dumps 5).

## 0.7.1

- HTML report header and footer now show local date, time and timezone (e.g. "Sun, Dec 13, 2026, 9:07:27 PM EST") instead of GMT. JSON and JUnit keep ISO UTC timestamps for tooling.

## 0.7.0

- **Live endpoint inventory** (new report section "Endpoint inventory", also in `report.json` under `coverage.inventory` and as one console line). After the run, what the service actually answered is compared with the spec and the code:
  - *Served but undocumented*: in code only, absent from every spec, and the service answers it. Shows the status an unauthenticated request got.
  - *Documented but not served*: in a spec or Postman file, but the service answered 404/405/410 (stale documentation or an unmounted route). Parameterised paths carry a note, since a 404 can mean the sample id does not exist.
  - *In code but not served*: dead code, an unmounted route or a false heuristic candidate.
  - With a valid token the baseline request decides, so apps that answer 401 before they look up the route are still told apart. Mutating endpoints and declared-public ones that receive no request are counted as "not checked".
- A spec passed with `--openapi` from outside the scanned folder now counts for undocumented-endpoint detection and `--fail-undocumented`.
- The sample runs use `examples/sample-openapi.json`, which leaves out `/api/shadow` and lists a removed `/api/legacy/export`, so every sample report shows both lists.

## 0.6.1

- MASS-002 (module deep): read-back mass-assignment check for public create/update endpoints. Sends a unique marker plus privileged properties, then reads parameterless GET endpoints with and without the valid token and fails only when a stored record carries both the marker and an injected privileged value. Needs `--include-mutating` (on by default for localhost); creates one record per run.
- New `Probe.after` hook: a probe can run a read-back after a passing check.
- Tests and demo script: project paths are now decoded with fileURLToPath, so `npm test` passes when the project sits in a folder with spaces or other URL-encoded characters (for example iCloud/OneDrive paths on macOS).
- OpenAPI: when a spec attaches security to no operation at all (auth applied by a hook or middleware, typical for Fastify/Swagger output), absence of a requirement no longer marks every endpoint public. Only explicit `security: []` does, or absence in a spec that declares security elsewhere.
- Discovery: a copy of `authprobe.mjs` sitting in the scanned folder is never scanned; `FastifyRequest`/`FastifyReply`/`FastifyInstance` and similar framework types are not taken as body models; Fastify `app.post<{ Body: X }>(...)` generics are read, for routes and body models.
- `--session-cookie <name>`: for APIs that authenticate with a session cookie. The supplied token is sent as `Cookie: <name>=<token>` instead of a bearer header; probes without credentials still send nothing. (Putting a session cookie in `--extra-headers` sends it on every probe, including the no-credential ones, and hides open endpoints.)
- Sample summary: AUTH-006 (the samples' demo signing secret) is listed as incidental.

## 0.6.0
- **Found by running against VAmPI:** an endpoint that answers without credentials is now reported once (AUTH-001) and its other credential probes are skipped as redundant (225 failures became 48 on VAmPI). Probes that try another HTTP verb are not counted as bypasses when that verb is itself open on the same path. A password or secret in the body of an unauthenticated 2xx response is now reported. AUTH-006 also tries 37 well-known signing secrets (it found VAmPI's `random`). OpenAPI operations with no security requirement are treated as public when the spec defines security schemes. Sign-in endpoints are no longer flagged for returning a token.
- Endpoints that reset or reseed data (`/createdb`, `/reset`, `/seed` and similar) are tested last, so they cannot wipe the objects other checks use. A 400/422 on a cross-user check is now an ERROR, not a pass.
- **Mutating methods are tested by default on localhost** (never in production, off for remote hosts unless `--include-mutating`; `--no-mutating` turns it off).
- **One run covers everything safe.** The deep suite, GraphQL checks (only on GraphQL endpoints), verb-fuzz and CORS now run by default, with no extra flags. `--payload-test` and `--injection-test` stay opt-in because they send very large bodies and attack payloads, and are refused in production; `--all-modules` adds them. Use `--core-only` for just the 26 core checks, or `--no-deep`, `--no-graphql`, `--no-verb-fuzz`, `--no-cors-test` to drop one. Note that default runs now also report hygiene findings (for example no rate limiting, cacheable responses), so set `--fail-on high` if the build should only fail on serious ones.
- **GraphQL module** (`--graphql`, `--graphql-path /graphql`, or `--all-modules`): GQL-001 operations need credentials (HTTP 200 with an errors array counts as rejected), GQL-002 anonymous introspection, GQL-003 introspection with a valid token, GQL-004 batched operations, GQL-005 field-name suggestions. Read-only queries, so they run on POST endpoints without `--include-mutating`; error bodies are leak-scanned even at HTTP 200.
- **Reverse BOLA** (`--other-owned-resources`): AUTHZ-007 sends the primary user's token to resources owned by the other test user, after confirming the owner can use them.
- **`--jwks-url` / `--jwks-file`**: loads the issuer public key (RSA or EC, chosen by the token's `kid`) so the RS256-to-HS256 confusion probes in JWTX-001 run without a hand-exported PEM.
- `--test-body` is an alias of `--bodies`.
- `--header-env NAME=ENVVAR` sends extra headers (for example `x-api-key`) whose values come from the environment. `--token-cmd` now honours quotes.
- **Deep suite** (`--deep`, or `--all-modules`): 14 additional per-endpoint scenarios: path normalisation bypass (PATH-001), API-version fallback (VER-001), method override and verb tampering (METH-001), spoofed-origin headers (SPOOF-001), HTTP/HTTPS and channel checks (CHAN-001, TLS-001), JWT algorithm and key confusion (JWTX-001), wrong token type (TOKTYPE-001), response hygiene (RESP-001), cache headers on authenticated responses (CACHE-001), mass assignment (MASS-001), tenant isolation (TENANT-001), public-endpoint sanity (PUBLIC-001) and burst rate limiting (RATE-001).
- **Sensitive-information detection** (LEAK-002, always on): every error response (status 400 and above) is scanned for stack traces, internal package and class names, file paths, SQL and table or schema names, connection strings, secrets, cloud resource names, internal hosts, PII, debug pages and framework versions. Evidence is masked in reports.
- **Endpoint discovery** reads annotations and routing code across the whole repo:
  - JVM: Spring, JAX-RS (`@Path`), Micronaut, Quarkus, Kotlin. REST client interfaces (`@RegisterRestClient`, `@FeignClient`, retrofit) are skipped.
  - C#: `[Route]`/`[HttpGet]` controllers with `[controller]`/`[action]` tokens, conventional MVC routes, minimal APIs with `MapGroup`, Razor Pages, `[Authorize]` and `[AllowAnonymous]`.
  - PHP: Laravel `Route::` with `prefix`, `group`, `middleware`, `match`, `resource` and `apiResource` (`only`/`except`).
  - Go: Gin, Echo and Fiber router groups, nested groups and groups passed into functions, middleware detection.
  - Python: FastAPI and Flask prefixes resolved from settings constants.
  - JS: chained `Router().use(...)` construction and prefix inheritance.
- Fixed: Java packages named `testing` were skipped by the file walker.
- Validated discovery against ten open-source applications (see `docs/VALIDATION.md`).

## 0.5.0
- Initial public feature set: 26 core scenarios, OpenAPI/Swagger/Postman import, token generation (client credentials, password, self-signed JWT), request-body preparation, HTML, JSON, SARIF and Markdown reports, production guardrails.
