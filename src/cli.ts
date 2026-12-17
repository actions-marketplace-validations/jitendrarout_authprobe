#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { resolve } from 'node:path';
import { isProduction, loadConfig, resolveToken, selectEnv, type EnvConfig, type RawTokenSpec } from './config.js';
import { decodeJwt, mintHs256, unregisteredAppJwt } from './jwt.js';
import { fetchJwks, pemFromJwks } from './jwks.js';
import { endpointsFromList, endpointsFromOwned, endpointsFromOtherOwned, markPublic, markRestricted } from './openapi.js';
import { discoverEndpoints, type Discovery } from './discover/index.js';
import { loadSpecFile } from './discover/specs.js';
import { mergeEndpoints } from './discover/merge.js';
import { annotateResults, buildCoverage, coverageLine, inventoryLine } from './coverage.js';
import type { Endpoint } from './types.js';
import { fetchToken, tokenFromCommand, tokenFromEnv, redactSecrets, secretsOf } from './tokens.js';
import { run, VERSION } from './runner.js';
import { toHtml, toJson, toJunit, toSarif } from './report/formats.js';
import { settingsArgv, INIT_TEMPLATE, type OptionTypes } from './settings.js';
import { toPacket, skipReasons } from './report/packet.js';
import { parseFlows, type Flow } from './flows.js';
import type { Credentials, CsrfToken, LifecycleConfig, Report, RoleDef } from './types.js';
import { parseRolesFile } from './roles.js';
import { parseRouteDump } from './discover/dumps.js';
import { diffReports, groupFindings, parseBaseline } from './triage.js';

const HELP = `authprobe ${VERSION} - API authentication/authorization test harness

Usage: authprobe --base-url <url> --i-have-authorization [options]
       authprobe --list [--repo <dir>]                 (dry run: show what would be tested, no requests)

With no --openapi/--endpoints, authprobe scans the current directory (or --repo) and discovers endpoints from
OpenAPI/Swagger (JSON or YAML), Postman collections and route definitions in source code (JS/TS, Python, Java,
Kotlin, Scala, C#, Go, Ruby, PHP, Rust, Elixir, Swift, C++ and more).

Target
  --base-url <url>            API base URL (required unless --list)
  --repo <dir>                directory to scan for endpoints (default: current directory)
  --openapi <file>            OpenAPI 3.x / Swagger 2 document (JSON or YAML); adds to discovery
  --endpoints <file>          text file with "METHOD /path" lines, or a route dump the framework printed itself (Fastify printRoutes(), express-list-endpoints
                              JSON, flask routes: detected automatically); adds to discovery. With a spec this shows which documented routes the app does not register
  --exclude <a,b>             extra directory/file names to skip while scanning
  --prefix <path>             mount prefix to prepend to routes found in code (e.g. /api)
  --rules <file>              custom route patterns (default: ./authprobe.rules.json if present)
  --heuristic                 also test low-confidence "looks like a route" candidates (unknown frameworks)
  --include-tests             also scan test directories/files (skipped by default: they call routes, not define them)
  --no-code-scan              only read spec files, not source code
  --no-discover               do not scan the repository at all
  --list                      print the discovered endpoints and exit; sends no requests
  --fail-undocumented         exit 1 if code defines endpoints that no spec documents
  --public <p1,p2,*>          paths that are intentionally public (trailing * = prefix)
  --accept-400                treat HTTP 400 as a rejection (default: 400/422 is an ERROR because auth was not reached)
  --bodies <file.json>        request bodies per endpoint: {"POST /orders": {...}} (overrides bodies generated from the spec)
  --restricted <p1,p2,*>      paths needing elevated privilege (enables AUTHZ-001; OpenAPI scopes also count)

Credentials (secrets are read from the environment, never from flags)
  --token-env <NAME>          env var holding a valid access token
  --low-priv-token-env <NAME> env var holding a valid but under-privileged token
  --expired-token-env <NAME>  env var holding an expired token
  --other-user-token-env <NAME> valid token of a different user/tenant (BOLA/IDOR check)
  --unlisted-token-env <NAME> valid token issued to a client that is NOT on the API allow-list (AUTHZ-003)
  --unlisted-client-id-env <NAME> --unlisted-client-secret-env <NAME>   fetch that token via --oauth-token-url instead
  --jwt-secret-env <NAME>     HS256 signing secret you own (local/dev/test): mints a valid JWT when none is given
                              and a signed JWT for an unregistered app (AUTHZ-004)
  --jwt-claims <json|file>    claims for the minted JWT, e.g. '{"sub":"alice","scope":"read","client_id":"web"}'
  --owned-resources <file>    "METHOD /concrete/path" lines for resources owned by the --token-env user
  --token-url <url>           token endpoint (alias of --oauth-token-url); secrets may be given directly (see warning) or via *-env:
  --client-id <id> --client-secret <secret>                  valid client      (or --oauth-client-id-env/--oauth-client-secret-env)
  --low-priv-client-id/--low-priv-client-secret              low-privilege client
  --unlisted-client-id/--unlisted-client-secret              client NOT on the API allow-list (AUTHZ-003)
  --other-user-client-id/--other-user-client-secret          second user's client
  --username <u> --password <p> [--oauth-grant password]     user credentials for the password grant
  --oauth-client-auth basic|body|jwt   how clients authenticate to the token URL (jwt = client_secret_jwt assertion)
  --jwt-secret <s> --jwt-client-id <id> --unlisted-jwt-client-id <id>   mint JWTs yourself (local/dev/test)
  --config <file> --env <name>  environment profile from authprobe.config.json (default file name is picked up automatically):
                              base URL, token URL and credential env-var names per environment (e.g. nonprod, prod)
  --oauth-token-url <url>     fetch a token from this token endpoint (non-prod or prod); needs
  --oauth-client-id-env <NAME> --oauth-client-secret-env <NAME> [--oauth-scope <s>]
  --token-cmd <cmd [args]>    command that prints a token on stdout (no shell; single or double quotes group arguments)
  --graphql                   run the GraphQL checks (GQL-001..005) against discovered endpoints named graphql/gql
  --graphql-path <path>       a GraphQL endpoint to test, e.g. /graphql (repeatable; implies --graphql)
  --other-owned-resources <file>  "METHOD /concrete/path" lines for resources owned by the --other-user-token-env user (reverse BOLA, AUTHZ-007)
  --jwks-url <url> | --jwks-file <file>  load the issuer public key from a JWKS (enables RS256 to HS256 confusion probes in JWTX-001)
  --test-body <file.json>     alias of --bodies
  --session-cookie <name>     the API authenticates with a session cookie: the token you supply is sent as "Cookie: <name>=<token>" instead of a bearer
                              header (credential-less probes still send nothing; do NOT put the session in --extra-headers, it would go on every probe)
  --header-env NAME=ENVVAR    send header NAME with the value of environment variable ENVVAR (repeatable; for x-api-key and similar)
  --roles <file.json>         role access matrix (ROLE-001): {"roles": {"admin": {"tokenEnv": "ADMIN_TOKEN", "allow": ["*"]},
                              "patient": {"tokenEnv": "PATIENT_TOKEN", "allow": ["GET /api/v1/me", "/api/v1/patients/{id}/*"], "deny": ["/admin/*"]}}}
                              every role is sent to every endpoint with its own token and compared with its policy (deny wins; * matches anything,
                              {x} one path segment, optional leading METHOD). Tokens come from the environment (tokenEnv) or a command (tokenCmd).

Behaviour
  --scenarios <ids>           comma-separated subset, e.g. AUTH-001,AUTH-004
  --include-reset             let the role matrix also probe routes that look like a whole-database reset (create_db, reseed, wipe...); they run last. Always listed when skipped
  --session-ending <rules>    extra routes that end or switch the session, as comma-separated [METHOD ]pattern rules (logout, signout, revoke... are recognised without it).
                              They run after everything else; with --token-cmd or a role tokenCmd each request gets a fresh token
  --include-mutating          also probe POST/PUT/PATCH/DELETE. ON by default for localhost targets, OFF for any other host (never in production);
                              --no-mutating turns it off. WARNING: the baseline
                              request is sent with your VALID token, so it really executes the operation
                              (e.g. DELETE). Use only against disposable staging data.
  --rate <n>                  max requests per second (default 5; 25 for a local target; 2 for production). A 429 pauses the run and retries.
  --enum-timing-tries <n>     sign-in attempts per user for the ENUM-002 response-time comparison (default 3; 1 = off). Each is a failed sign-in, mind lockout limits
  --deny-status <404,...>     role matrix: also count these statuses as a refusal, but only where the body looks like the answer for a made-up id (apps that hide objects with 404)
  --allow-redirects           role matrix: a redirect that is not to a sign-in page counts as access (redirect after a form post)
  --export-review-packet      also write review-packet.md: one file for a human reviewer (coverage, findings with fixes, repro, checklist)
  --init                      write a starter .authproberc.json in the current directory and exit
  --rc <file>                 settings file of long option names (default ./.authproberc.json); AUTHPROBE_<OPTION> env vars also work, flags win over both
  --timeout <ms>              per-request timeout (default 10000)
  --no-auto-public            OAuth token/introspect/revoke endpoints are treated as public (they authenticate the client); this tests them as bearer-protected instead
  --flows <file>              multi-step checks you write ("A creates, B tries to act"); see docs/FLOWS.md. Write steps need --include-mutating (default on for localhost)
  Session and sign-in checks (each runs when its inputs are given):
  --logout '<METHOD /path>'   SESS-001: logout route (found automatically when a route is named logout/signout). Needs --token-cmd for a disposable token
  --refresh-token-cmd <cmd>   SESS-002: command that prints a FRESH refresh token each time it runs; it is exchanged twice at --refresh-url
  --refresh-url <url|path>    token endpoint for the refresh grant (default: --token-url)
  --login-url <url|path> --login-user <existing user>   ENUM-002: sign-in route and a user that exists; one existing user with a wrong password and one unknown user are sent
  --login-fields <user,password>  field names (default username,password); --login-form sends form-encoded instead of JSON
  ENUM-001 runs by itself when --other-user-token-env (or an other-user client) is set. It uses the concrete ids listed in --owned-resources (e.g. "GET /records/<real id>") and the sample ids of routes with one id parameter.
  OAuth authorization checks: --oauth-authorize-url <url|path> --oauth-client-id <id> --oauth-redirect-uri <registered uri>   (OAUTH-001..003; a signed-in
  session is needed for 002/003: --session-cookie, or --oauth-use-token to send the main token)   OAUTH-004: --oauth-code-cmd <cmd that prints a fresh code> --oauth-token-url <url>
  [--oauth-code-verifier <v>]
  --endpoint-timeout <rules>  per-endpoint timeouts, e.g. '/reports/*=60000,POST /export=120000' (ms; rules as in --roles; first match wins)
  --csrf-cookie <name>        CSRF cookie to fetch and send with state-changing requests (also sent as a header, --csrf-header). Detected automatically
                              when the app sets a cookie named like csrf/xsrf on GET <base-url>/ (or --csrf-url); --no-csrf turns this off
  --csrf-header <name>        header that carries the CSRF token (default: derived from the cookie name, e.g. X-CSRFToken, X-XSRF-TOKEN)
  --csrf-url <path>           path to GET for the CSRF cookie (default /)
  --allow-host <host>         required if --base-url host is not localhost/127.0.0.1

Output
  --format <list>             json,html,sarif,junit (default json,html)
  --out <dir>                 output directory (default ./authprobe-report)
Modules. ON by default: --deep, --graphql (only for GraphQL endpoints), --verb-fuzz, --cors-test. OFF by default: --payload-test, --injection-test.
  --all-modules adds the two that are off; --core-only runs just the 26 core checks; --no-deep, --no-graphql, --no-verb-fuzz, --no-cors-test drop one.
  --verb-fuzz                 8 standard + 2 arbitrary HTTP verbs, no credentials, on every endpoint (mutating verbs need --include-mutating)
  --cors-test                 arbitrary and null Origin; flags reflected origins and credentials with * (once per run)
  --payload-test              oversized body (default 10 MB, --payload-size 10MB|512KB|bytes); expects 413 or 400 (needs --include-mutating; refused in prod)
  --injection-test            8 non-destructive payloads (SQL x3, XSS x2, traversal, null byte, template) in body/path/query (refused in prod)
  --deep                      deep bypass suite: path normalisation (PATH-001), API versions (VER-001), method override/HEAD (METH-001),
                              spoofed headers (SPOOF-001), alternate token channels (CHAN-001), advanced JWT forgeries (JWTX-001),
                              wrong-kind tokens (TOKTYPE-001), 401 conformance (RESP-001), cacheability and cookies (CACHE-001),
                              mass assignment (MASS-001, needs --include-mutating), tenant header (TENANT-001), public-endpoint audit
                              (PUBLIC-001), rate limiting (RATE-001, --burst-size, default 40; 15 in prod), HTTP downgrade (TLS-001)
  --burst-size <n>            requests in the RATE-001 burst (10-500)
  --jwt-public-key <file>     PEM public key of an RS256/ES256 issuer; enables the algorithm-confusion probes in JWTX-001

Request preparation:
  --extra-headers "N: v"      add a header to every request (repeatable); required headers found in source/spec are sent automatically
  --no-auto-headers           do not send discovered required headers
  --content-types <list>      media type per endpoint, e.g. "POST /api/x=application/xml,*=application/json"
  --no-retry-on-415           do not retry with fallback media types after HTTP 415
  --no-auto-correct           do not repair the request body/headers from 400/422 error responses

Always on: security headers (HDR-001, once per run), information leakage (LEAK-001) and LEAK-002, which scans EVERY error response
  of the run for internal packages/classes, database tables/columns/constraints/SQL, stack traces, file paths, internal hosts, cloud ids,
  connection strings, secrets and personal data (secrets are masked in the report).
Extra tokens: --wrong-audience-token-env <NAME>, --wrong-issuer-token-env <NAME> (IdP-issued; for RS256 APIs),
  --id-token-env, --refresh-token-env, --other-env-token-env (e.g. UAT token for a prod run), --revoked-token-env (all must be REJECTED; with --deep).
With --jwt-secret the tool also re-signs claim variants (expired, no exp, future nbf, wrong aud/iss/scope) after proving the server accepts a re-signed control token.

  --fail-on <level>           exit 1 when a finding is at/above: low|medium|high|critical, or
                              any (default) / never
  --baseline <report.json>    compare with an earlier run: the report lists findings that are new, fixed, or no longer retested
  --fail-on-new               with --baseline: exit 1 only for findings that are NEW since the baseline (still honours --fail-on <level>)
  --i-have-authorization      confirm you are permitted to test this target (required)
  --allow-incomplete          do not fail when checks errored or none could be executed
  -h, --help | -v, --version

Exit codes: 0 no findings, 1 findings, 2 usage/runtime error, or the run was incomplete
(some checks errored, or no check could be executed - a security gate must not pass on nothing).
`;

function die(msg: string): never {
  process.stderr.write(`authprobe: ${msg}\n`);
  process.exit(2);
}

const OPTIONS = {
      'base-url': { type: 'string' }, openapi: { type: 'string' }, endpoints: { type: 'string' }, public: { type: 'string' }, restricted: { type: 'string' }, bodies: { type: 'string' }, 'accept-400': { type: 'boolean' }, 'owned-resources': { type: 'string' }, 'other-user-token-env': { type: 'string' },
      'token-env': { type: 'string' }, 'low-priv-token-env': { type: 'string' }, 'expired-token-env': { type: 'string' },
      'oauth-token-url': { type: 'string' }, 'oauth-client-id-env': { type: 'string' }, 'oauth-client-secret-env': { type: 'string' },
      'oauth-scope': { type: 'string' }, config: { type: 'string' }, 'token-url': { type: 'string' }, 'client-id': { type: 'string' }, 'client-secret': { type: 'string' }, username: { type: 'string' }, password: { type: 'string' }, 'low-priv-client-id': { type: 'string' }, 'low-priv-client-secret': { type: 'string' }, 'unlisted-client-id': { type: 'string' }, 'unlisted-client-secret': { type: 'string' }, 'other-user-client-id': { type: 'string' }, 'other-user-client-secret': { type: 'string' }, 'jwt-secret': { type: 'string' }, 'jwt-client-id': { type: 'string' }, 'unlisted-jwt-client-id': { type: 'string' }, env: { type: 'string' }, 'oauth-audience': { type: 'string' }, 'oauth-client-auth': { type: 'string' }, 'oauth-grant': { type: 'string' }, 'oauth-username-env': { type: 'string' }, 'oauth-password-env': { type: 'string' }, 'low-priv-client-id-env': { type: 'string' }, 'low-priv-client-secret-env': { type: 'string' }, 'other-user-client-id-env': { type: 'string' }, 'other-user-client-secret-env': { type: 'string' }, 'unlisted-token-env': { type: 'string' }, 'unlisted-client-id-env': { type: 'string' }, 'unlisted-client-secret-env': { type: 'string' }, 'jwt-secret-env': { type: 'string' }, 'jwt-claims': { type: 'string' }, 'token-cmd': { type: 'string' }, 'header-env': { type: 'string', multiple: true }, 'session-cookie': { type: 'string' }, graphql: { type: 'boolean' }, 'graphql-path': { type: 'string', multiple: true }, 'other-owned-resources': { type: 'string' }, 'jwks-url': { type: 'string' }, 'jwks-file': { type: 'string' }, 'test-body': { type: 'string' }, roles: { type: 'string' }, baseline: { type: 'string' }, 'fail-on-new': { type: 'boolean' },
      scenarios: { type: 'string' }, 'include-mutating': { type: 'boolean' }, 'include-reset': { type: 'boolean' }, 'session-ending': { type: 'string' }, 'no-mutating': { type: 'boolean' }, rate: { type: 'string' }, timeout: { type: 'string' }, 'endpoint-timeout': { type: 'string' }, 'no-auto-public': { type: 'boolean' }, logout: { type: 'string' }, flows: { type: 'string' }, 'refresh-token-cmd': { type: 'string' }, 'refresh-url': { type: 'string' }, 'login-url': { type: 'string' }, 'login-user': { type: 'string' }, 'login-fields': { type: 'string' }, 'login-form': { type: 'boolean' }, 'oauth-authorize-url': { type: 'string' }, 'oauth-client-id': { type: 'string' }, 'oauth-redirect-uri': { type: 'string' }, 'oauth-code-cmd': { type: 'string' }, 'oauth-code-verifier': { type: 'string' }, 'oauth-use-token': { type: 'boolean' }, 'csrf-cookie': { type: 'string' }, 'csrf-header': { type: 'string' }, 'csrf-url': { type: 'string' }, 'no-csrf': { type: 'boolean' },
      'allow-host': { type: 'string' }, format: { type: 'string' }, out: { type: 'string' }, 'fail-on': { type: 'string' },
      'i-have-authorization': { type: 'boolean' }, 'allow-incomplete': { type: 'boolean' },
      'verb-fuzz': { type: 'boolean' }, 'cors-test': { type: 'boolean' }, 'payload-test': { type: 'boolean' }, 'injection-test': { type: 'boolean' }, 'all-modules': { type: 'boolean' },
      'payload-size': { type: 'string' }, 'extra-headers': { type: 'string', multiple: true }, 'no-auto-headers': { type: 'boolean' }, 'content-types': { type: 'string' }, 'retry-on-415': { type: 'boolean' }, 'no-retry-on-415': { type: 'boolean' }, 'no-auto-correct': { type: 'boolean' },
      'wrong-audience-token-env': { type: 'string' }, 'wrong-issuer-token-env': { type: 'string' },
      deep: { type: 'boolean' }, 'no-deep': { type: 'boolean' }, 'no-graphql': { type: 'boolean' }, 'no-verb-fuzz': { type: 'boolean' }, 'no-cors-test': { type: 'boolean' }, 'core-only': { type: 'boolean' }, 'burst-size': { type: 'string' }, 'jwt-public-key': { type: 'string' },
      'id-token-env': { type: 'string' }, 'refresh-token-env': { type: 'string' }, 'other-env-token-env': { type: 'string' }, 'revoked-token-env': { type: 'string' },
      repo: { type: 'string' }, exclude: { type: 'string' }, prefix: { type: 'string' }, rules: { type: 'string' }, heuristic: { type: 'boolean' },
      'include-tests': { type: 'boolean' }, 'no-code-scan': { type: 'boolean' }, 'no-discover': { type: 'boolean' }, list: { type: 'boolean' }, 'fail-undocumented': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    'export-review-packet': { type: 'boolean' }, 'deny-status': { type: 'string' }, 'allow-redirects': { type: 'boolean' }, 'enum-timing-tries': { type: 'string' }, rc: { type: 'string' }, init: { type: 'boolean' },
} as const;

function rcFrom(argv: string[]): string | undefined { const i = argv.indexOf('--rc'); return i >= 0 ? argv[i + 1] : undefined; }

function initSettings(): void {
  if (existsSync('.authproberc.json')) die('.authproberc.json already exists; edit it, or delete it first');
  writeFileSync('.authproberc.json', JSON.stringify(INIT_TEMPLATE, null, 2) + '\n');
  process.stdout.write('authprobe: wrote .authproberc.json. Edit base-url, export the token (export AUTHPROBE_TOKEN=...), then run: node authprobe.mjs --i-have-authorization\n');
}

async function main() {
  const argv0 = process.argv.slice(2);
  if (argv0.includes('--init')) return initSettings();
  let extra: string[] = [];
  try { const st = settingsArgv(argv0, OPTIONS as OptionTypes, process.env, rcFrom(argv0)); extra = st.args; for (const n of st.notes) process.stderr.write(`authprobe: ${n}\n`); } catch (e) { die((e as Error).message); }
  const { values: v } = parseArgs({
    args: [...extra, ...argv0],
    options: OPTIONS,
  });
  if (v.help) { process.stdout.write(HELP); return; }
  if (v.version) { process.stdout.write(VERSION + '\n'); return; }
  let envCfg: EnvConfig | undefined;
  if (v.env || v.config) {
    try { const { config } = loadConfig(v.config); if (v.env) envCfg = selectEnv(config, v.env); } catch (e) { die((e as Error).message); }
  }
  const prod = isProduction(v.env, envCfg);
  if (envCfg) {
    v['base-url'] ??= envCfg.baseUrl;
    if (v['base-url'] && !v['allow-host']) { try { v['allow-host'] = new URL(v['base-url']).hostname; } catch { /* validated below */ } } // the environment profile is the confirmation
    v.openapi ??= envCfg.openapi; v.public ??= envCfg.public?.join(','); v.restricted ??= envCfg.restricted?.join(',');
    v['expired-token-env'] ??= envCfg.expiredTokenEnv;
  }
  // Mutating probes (POST/PUT/PATCH/DELETE) are on by default only for a local, non-production target, where the data is disposable.
  const localHost = (() => { try { return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(String(v['base-url'] ?? '')).hostname); } catch { return false; } })();
  const autoMutating = !prod && localHost && !v['no-mutating'] && !v['include-mutating'] && !v['core-only'];
  if (autoMutating) v['include-mutating'] = true;
  if (prod && v['include-mutating']) die('refusing --include-mutating against a production environment (it would execute real operations with a real token)');
  const direct = ['client-secret', 'low-priv-client-secret', 'unlisted-client-secret', 'other-user-client-secret', 'password', 'jwt-secret'].filter((k) => (v as Record<string, unknown>)[k]);
  if (direct.length) process.stderr.write(`authprobe: WARNING secret(s) passed on the command line (--${direct.join(', --')}) are visible in shell history and process lists. Prefer the matching *-env flags or a CI secret store.\n`);
  const listOnly = !!v.list;
  if (!listOnly) {
    if (!v['base-url']) die('--base-url is required (see --help)');
    if (!v['i-have-authorization']) die('refusing to run without --i-have-authorization (only test systems you are permitted to test)');
    let host: string;
    try { host = new URL(v['base-url']).hostname; } catch { die('invalid --base-url'); }
    const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host);
    if (!local && v['allow-host'] !== host) die(`target host "${host}" is not local; confirm it with --allow-host ${host}`);
  }
  let baseUrlPath = '';
  try { baseUrlPath = new URL(v['base-url'] ?? 'http://x').pathname; } catch { /* validated above */ }

  let found: Endpoint[] = [];
  if (v.openapi) {
    try { found.push(...loadSpecFile(resolve(v.openapi), v.openapi, null, baseUrlPath).endpoints); } catch (e) { die(`cannot read OpenAPI file: ${(e as Error).message}`); }
  }
  if (v.endpoints) {
    try { const text = readFileSync(v.endpoints, 'utf8'); const src = parseRouteDump(text) ? ['dump'] : ['list']; found.push(...endpointsFromList(text).map((e) => ({ ...e, sources: src }))); } catch (e) { die(`cannot read endpoints file: ${(e as Error).message}`); }
  }
  if (v['other-owned-resources']) {
    try { found.push(...endpointsFromOtherOwned(readFileSync(v['other-owned-resources'], 'utf8'))); } catch (e) { die(`cannot read other-owned-resources file: ${(e as Error).message}`); }
  }
  for (const gp of v['graphql-path'] ?? []) {
    const p = gp.startsWith('/') ? gp : `/${gp}`;
    found.push({ method: 'POST', path: p, requestPath: p, public: false, scopes: [], graphql: true, sources: ['list'] });
  }
  if (v['owned-resources']) {
    try { found.push(...endpointsFromOwned(readFileSync(v['owned-resources'], 'utf8'))); } catch (e) { die(`cannot read owned-resources file: ${(e as Error).message}`); }
  }
  let discovery: Discovery | undefined;
  if (!v['no-discover'] && (v.repo !== undefined || (!v.openapi && !v.endpoints))) {
    try {
      discovery = discoverEndpoints({
        root: v.repo ?? '.', exclude: v.exclude?.split(',').map((x) => x.trim()).filter(Boolean), includeTests: !!v['include-tests'],
        heuristic: !!v.heuristic, codeScan: !v['no-code-scan'], rulesFile: v.rules, baseUrlPath, prefix: v.prefix,
      });
    } catch (e) { die(`cannot scan ${v.repo ?? '.'}: ${(e as Error).message}`); }
    found.push(...discovery.endpoints);
  }
  let endpoints = mergeEndpoints(found);
  if (v.public) endpoints = markPublic(endpoints, v.public.split(',').map((s) => s.trim()).filter(Boolean));
  if (!v['no-auto-public']) {
    // An OAuth token, introspection or revocation endpoint authenticates the client (client id and secret, a code, a refresh token), not a bearer token:
    // it answers a request without Authorization with 400/401 by design, so the bearer-token scenarios cannot say anything about it.
    const CLIENT_AUTH = /(^|\/)(oauth2?|connect|openid-connect)\/(token|introspect|revoke|par|device(\/code)?)\/?$/i;
    const auto = endpoints.filter((e) => !e.public && CLIENT_AUTH.test(e.path));
    if (auto.length) { endpoints = endpoints.map((e) => (auto.includes(e) ? { ...e, public: true } : e)); process.stderr.write(`authprobe: ${auto.map((e) => `${e.method} ${e.path}`).join(', ')} authenticate the client, not a bearer token, so they are treated as public (--no-auto-public to test them as protected)\n`); }
  }
  if (v['test-body'] && !v.bodies) v.bodies = v['test-body'];
  if (v.bodies) {
    let map: Record<string, unknown>;
    try { map = JSON.parse(readFileSync(v.bodies, 'utf8')); } catch (e) { die(`cannot read --bodies file: ${(e as Error).message}`); }
    endpoints = endpoints.map((e) => {
      const hit = map[`${e.method} ${e.path}`];
      if (hit === undefined) return e;
      const o = hit as { contentType?: string; data?: unknown };
      const explicit = o && typeof o === 'object' && typeof o.contentType === 'string' && 'data' in o;
      return { ...e, requestBody: { contentType: explicit ? o.contentType! : 'application/json', data: typeof (explicit ? o.data : hit) === 'string' ? String(explicit ? o.data : hit) : JSON.stringify(explicit ? o.data : hit) } };
    });
  }
  if (v.restricted) endpoints = markRestricted(endpoints, v.restricted.split(',').map((s) => s.trim()).filter(Boolean));

  if (discovery && !listOnly && discovery.bodies.unknown) process.stderr.write(`authprobe: ${discovery.bodies.unknown} body-carrying endpoint(s) have no known request model and will send {}: ${discovery.bodies.unknownEndpoints.slice(0, 3).join(', ')}${discovery.bodies.unknown > 3 ? ', ...' : ''} (use --bodies to supply them)\n`);
  if (listOnly) {
    const cov = buildCoverage(endpoints, { results: [] } as never, discovery);
    for (const e of endpoints) {
      process.stdout.write(`${e.method.padEnd(7)} ${(e.path + (e.requiredQuery?.length ? `?${e.requiredQuery.join("&")}` : "")).padEnd(44)} ${(e.sources ?? []).join('+').padEnd(12)} ${e.confidence ?? ''}${e.relativeTo ? ` (relative to ${e.relativeTo})` : ''}  ${e.location ? `${e.location.file}:${e.location.line}` : ''}${e.requestBody ? `  [body: ${e.bodyFrom ?? e.requestBody.contentType}]` : ''}${e.public ? '  [public]' : e.restricted ? '  [privileged]' : ''}${e.authAnnotations?.length ? `  [auth: ${e.authAnnotations.map((a) => '@' + a).join(' ')}${e.roles?.length ? ' ' + e.roles.join(',') : ''}]` : ''}${e.requiredHeaders?.length ? `  [headers: ${e.requiredHeaders.join(',')}]` : ''}${e.consumes?.length ? `  [consumes: ${e.consumes.join(',')}]` : ''}\n`);
    }
    if (discovery) { const b = discovery.bodies; if (b.fromSource + b.inferred + b.unknown) process.stdout.write(`\nrequest bodies: ${b.fromSource} built from source models, ${b.inferred} inferred from handler code, ${b.unknown} unknown (will send {}; supply with --bodies): ${b.unknownEndpoints.slice(0, 5).join(', ')}${b.unknown > 5 ? ', ...' : ''}\n`); }
    process.stdout.write(`\n${cov.discovered} endpoints (${cov.bySource.both} spec+code, ${cov.bySource.specOnly} spec only, ${cov.bySource.codeOnly} code only, ${cov.relativeDuplicates} relative duplicates); ${cov.filesScanned} source files scanned; ${cov.specs.length} spec file(s)\n`);
    if (cov.undocumented.length) process.stdout.write(`Undocumented (in code, not in any spec): ${cov.undocumented.length}\n`);
    if (cov.lowConfidenceCandidates) process.stdout.write(`${cov.lowConfidenceCandidates} additional low-confidence candidates found; add --heuristic to include them\n`);
    for (const h of cov.hints) process.stdout.write(`hint: ${h}\n`);
    for (const w of cov.warnings) process.stdout.write(`warning: ${w}\n`);
    process.exit(endpoints.length ? 0 : 2);
  }
  if (!endpoints.length) die(`no endpoints found${discovery?.warnings.length ? ': ' + discovery.warnings.join('; ') : ' (see --help for --repo/--openapi/--endpoints)'}`);

  const rate = Number(v.rate ?? (prod ? 2 : localHost ? 25 : 5));  // a local app has no shared limits to respect; a 429 still slows the run down (back-off in the runner)
  if (prod && rate > 5) die('refusing --rate above 5 requests/second against a production environment');
  const timeoutMs = Number(v.timeout ?? 10000);
  if (!Number.isFinite(rate) || rate < 0) die(`invalid --rate "${v.rate}" (expected a number >= 0; 0 = unthrottled)`);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) die(`invalid --timeout "${v.timeout}" (expected milliseconds > 0)`);
  const credentials: Credentials = {
    valid: v['token-env'] ? tokenFromEnv(v['token-env']) : undefined,
    lowPrivilege: v['low-priv-token-env'] ? tokenFromEnv(v['low-priv-token-env']) : undefined,
    expired: v['expired-token-env'] ? tokenFromEnv(v['expired-token-env']) : undefined,
    otherUser: v['other-user-token-env'] ? tokenFromEnv(v['other-user-token-env']) : undefined,
    unlistedApp: v['unlisted-token-env'] ? tokenFromEnv(v['unlisted-token-env']) : undefined,
    wrongAudience: v['wrong-audience-token-env'] ? tokenFromEnv(v['wrong-audience-token-env']) : undefined,
    wrongIssuer: v['wrong-issuer-token-env'] ? tokenFromEnv(v['wrong-issuer-token-env']) : undefined,
    idToken: v['id-token-env'] ? tokenFromEnv(v['id-token-env']) : undefined,
    refreshToken: v['refresh-token-env'] ? tokenFromEnv(v['refresh-token-env']) : undefined,
    foreignEnv: v['other-env-token-env'] ? tokenFromEnv(v['other-env-token-env']) : undefined,
    revoked: v['revoked-token-env'] ? tokenFromEnv(v['revoked-token-env']) : undefined,
  };
  if (v['jwt-public-key']) { try { credentials.publicKey = readFileSync(String(v['jwt-public-key']), 'utf8'); } catch (e) { die(`cannot read --jwt-public-key: ${(e as Error).message}`); } }
  const burstSize = v['burst-size'] !== undefined ? Number(v['burst-size']) : (prod ? 15 : 40);
  if (!Number.isInteger(burstSize) || burstSize < 10 || burstSize > 500) die(`invalid --burst-size "${v['burst-size']}" (expected an integer from 10 to 500)`);
  const modules: string[] = [];
  // One run covers everything that is safe by default: core + deep + GraphQL + verb-fuzz + CORS.
  // Payload and injection tests stay opt-in (very large bodies and attack payloads; refused in production). --core-only narrows to the 26 core checks.
  const coreOnly = !!v['core-only'];
  const vv = v as Record<string, unknown>;
  const on = (flag: string, defaultOn = true) => !!vv['all-modules'] || !!vv[flag] || (defaultOn && !coreOnly && !vv[`no-${flag}`]);
  if (on('verb-fuzz')) modules.push('verb-fuzz');
  if (on('cors-test')) modules.push('cors');
  if (on('payload-test', false)) modules.push('payload');
  if (on('injection-test', false)) modules.push('injection');
  if (on('deep')) modules.push('deep');
  if (on('graphql') || v['graphql-path']?.length) modules.push('graphql');
  if (prod && (modules.includes('payload') || modules.includes('injection'))) die('refusing --payload-test / --injection-test against a production environment (they send attack traffic and very large bodies)');
  let payloadSizeBytes: number | undefined;
  if (v['payload-size']) {
    const m = /^(\d+(?:\.\d+)?)\s*(b|kb|mb)?$/i.exec(v['payload-size'].trim());
    if (!m) die(`invalid --payload-size "${v['payload-size']}" (examples: 10MB, 512KB, 1048576)`);
    payloadSizeBytes = Math.round(Number(m![1]) * ({ b: 1, kb: 1024, mb: 1048576 } as Record<string, number>)[(m![2] ?? 'b').toLowerCase()]);
    if (payloadSizeBytes < 1 || payloadSizeBytes > 100 * 1048576) die('--payload-size must be between 1 byte and 100MB');
  }
  const extraHeaders: Record<string, string> = {};
  for (const h of v['header-env'] ?? []) { const i = h.indexOf('='); if (i < 1) die(`invalid --header-env "${h}" (expected NAME=ENVVAR)`); const val = process.env[h.slice(i + 1)]; if (!val) die(`--header-env ${h}: environment variable ${h.slice(i + 1)} is not set`); extraHeaders[h.slice(0, i).trim()] = val; }
  for (const h of v['extra-headers'] ?? []) { const i = h.indexOf(':'); if (i < 1) die(`invalid --extra-headers "${h}" (expected "Name: value")`); extraHeaders[h.slice(0, i).trim()] = h.slice(i + 1).trim(); }
  const contentTypes: Record<string, string> = {};
  for (const part of (v['content-types'] ?? '').split(',').map((x) => x.trim()).filter(Boolean)) { const i = part.lastIndexOf('='); if (i < 1) die(`invalid --content-types entry "${part}" (expected "POST /path=application/xml", "POST=...", or "*=...")`); contentTypes[part.slice(0, i).trim()] = part.slice(i + 1).trim(); }
  try {
    // Tokens are requested from the token URL of the selected environment (non-prod or prod) unless supplied directly.
    const tokenUrl = v['token-url'] ?? v['oauth-token-url'] ?? envCfg?.token?.url;
    const flagSpec = (id?: string, secret?: string, idEnv?: string, secretEnv?: string): RawTokenSpec | undefined => (id || idEnv || v.username || v['oauth-username-env'] ? {
      url: tokenUrl, grant: ((v['oauth-grant'] as RawTokenSpec['grant']) ?? (v.username || v['oauth-username-env'] ? 'password' : undefined)),
      clientId: id, clientSecret: secret, clientIdEnv: idEnv, clientSecretEnv: secretEnv,
      username: v.username, password: v.password, usernameEnv: v['oauth-username-env'], passwordEnv: v['oauth-password-env'],
      scope: v['oauth-scope'], audience: v['oauth-audience'], clientAuth: v['oauth-client-auth'] as RawTokenSpec['clientAuth'],
    } : undefined);
    const acquire = async (label: string, raw: RawTokenSpec | undefined): Promise<string | undefined> => {
      const r = resolveToken(label, raw, tokenUrl);
      return r.token ?? (r.spec ? await fetchToken(r.spec) : undefined);
    };
    const inherit = (raw: RawTokenSpec | undefined): RawTokenSpec | undefined => raw && ({ scope: envCfg?.token?.scope, audience: envCfg?.token?.audience, clientAuth: envCfg?.token?.clientAuth, ...raw });
    credentials.valid ??= await acquire('valid token', flagSpec(v['client-id'], v['client-secret'], v['oauth-client-id-env'], v['oauth-client-secret-env']) ?? envCfg?.token);
    credentials.lowPrivilege ??= await acquire('low-privilege token', flagSpec(v['low-priv-client-id'], v['low-priv-client-secret'], v['low-priv-client-id-env'], v['low-priv-client-secret-env']) ?? inherit(envCfg?.lowPrivToken));
    credentials.unlistedApp ??= await acquire('non-allow-listed client token', flagSpec(v['unlisted-client-id'], v['unlisted-client-secret'], v['unlisted-client-id-env'], v['unlisted-client-secret-env']) ?? inherit(envCfg?.unlistedToken));
    credentials.otherUser ??= await acquire('other-user token', flagSpec(v['other-user-client-id'], v['other-user-client-secret'], v['other-user-client-id-env'], v['other-user-client-secret-env']) ?? inherit(envCfg?.otherUserToken));
    if (v['jwt-secret-env'] || v['jwt-secret']) {
      const secret = v['jwt-secret'] ?? tokenFromEnv(v['jwt-secret-env']!); if (!secret) die(`--jwt-secret-env ${v['jwt-secret-env']} is empty`);
      let claims: Record<string, unknown> = {};
      if (v['jwt-claims']) { try { const raw = v['jwt-claims'].trim(); claims = JSON.parse(raw.startsWith('{') ? raw : readFileSync(raw, 'utf8')); } catch (e) { die(`invalid --jwt-claims: ${(e as Error).message}`); } }
      if (v['jwt-client-id'] && !('client_id' in claims) && !('azp' in claims)) claims = { ...claims, client_id: v['jwt-client-id'] };
      if (!credentials.valid) credentials.valid = mintHs256(claims, secret!);
      const base = decodeJwt(credentials.valid)?.payload ?? claims;
      credentials.unregisteredJwt = unregisteredAppJwt(base, secret!, v['unlisted-jwt-client-id']);
      credentials.signingSecret = secret;
    }
    if (!credentials.valid && v['token-cmd']) credentials.valid = await tokenFromCommand(splitCommand(v['token-cmd']));
  } catch (e) { die(`could not obtain token: ${(e as Error).message}`); }
  if ((v['jwks-url'] || v['jwks-file']) && !credentials.publicKey) {
    try {
      const doc = v['jwks-file'] ? readFileSync(String(v['jwks-file']), 'utf8') : await fetchJwks(String(v['jwks-url']));
      const kid = credentials.valid ? decodeJwt(credentials.valid)?.header?.kid as string | undefined : undefined;
      const k = pemFromJwks(doc, kid);
      credentials.publicKey = k.pem;
      process.stderr.write(`authprobe: issuer public key loaded from JWKS (${k.kty}${k.kid ? `, kid ${k.kid}` : ''}); algorithm-confusion probes enabled\n`);
    } catch (e) { die(`cannot use JWKS: ${(e as Error).message}`); }
  }
  let roles: RoleDef[] | undefined;
  const roleCmds = new Map<string, string>();
  const mintedSecrets: string[] = [];   // tokens fetched during the run: they too must never reach a report
  if (v.roles) {
    try {
      roles = [];
      for (const r of parseRolesFile(readFileSync(String(v.roles), 'utf8'))) {
        let token = r.tokenEnv ? tokenFromEnv(r.tokenEnv) : undefined;
        if (!token && r.tokenCmd) token = await tokenFromCommand(splitCommand(r.tokenCmd));
        if (!token) throw new Error(`role "${r.name}": ${r.tokenEnv ? `environment variable ${r.tokenEnv} is not set or empty` : 'its token command printed nothing'}`);
        roles.push({ name: r.name, token, allow: r.allow, deny: r.deny, ...(r.ids ? { ids: r.ids } : {}), ...(r.samples ? { samples: r.samples } : {}) });
        if (r.tokenCmd) roleCmds.set(r.name, r.tokenCmd);
      }
      process.stderr.write(`authprobe: role matrix enabled (${roles.map((r) => r.name).join(', ')})\n`);
    } catch (e) { die(`--roles: ${(e as Error).message}`); }
  }
  // Pre-flight: a token that is already expired makes every result a 401, and one that expires mid-run wastes the scan. Only JWTs with an exp claim can be read.
  {
    const now = Date.now() / 1000;
    const rough = Math.round((endpoints.length * 45) / Math.max(rate, 0.5));   // about 45 requests per endpoint (fewer with --core-only), seconds
    const named: Array<[string, string | undefined, boolean]> = [['the main token', credentials.valid, !!v['token-cmd']], ['the other-user token', credentials.otherUser, false], ...((roles ?? []).map((r): [string, string | undefined, boolean] => [`role "${r.name}"`, r.token, roleCmds.has(r.name)]))];
    for (const [who, tok] of named) {
      const exp = tok ? (decodeJwt(tok)?.payload as { exp?: number } | undefined)?.exp : undefined;
      if (typeof exp !== 'number') continue;
      if (exp <= now) die(`${who} expired ${Math.round((now - exp) / 60)} minute(s) ago: every request would be answered 401. Get a fresh token (with --token-cmd or a role tokenCmd authprobe fetches one itself at the start)`);
      if (exp - now < rough) process.stderr.write(`authprobe: warning: ${who} expires in ${Math.round((exp - now) / 60)} minute(s); this run may take about ${Math.max(1, Math.round(rough / 60))}. Use a longer-lived token, a higher --rate or --core-only so the run finishes first\n`);
    }
  }
  if (credentials.valid) process.stderr.write(`authprobe: tokens ready (valid${credentials.lowPrivilege ? ', low-privilege' : ''}${credentials.unlistedApp ? ', non-allow-listed client' : ''}${credentials.otherUser ? ', other-user' : ''}${credentials.expired ? ', expired' : ''})${v.env ? ` for environment "${v.env}"` : ''}\n`);

  if (v['include-mutating']) {
    const w = endpoints.filter((e) => !e.relativeTo && !['GET', 'HEAD', 'OPTIONS'].includes(e.method));
    const n = (m: string[]) => w.filter((e) => m.includes(e.method)).length;
    process.stderr.write(`authprobe: pre-flight: ${w.length} write endpoint(s) will receive real authenticated requests (${n(['POST'])} POST, ${n(['PUT', 'PATCH'])} PUT/PATCH, ${n(['DELETE'])} DELETE) and may change or delete data${w.length ? ' (list them first with --list)' : ''}. Stop now (Ctrl+C) if this is not a disposable environment; --no-mutating turns writes off.\n`);
  }
  if (autoMutating) process.stderr.write('authprobe: mutating methods are tested because the target is local (use --no-mutating to turn this off)\n');
  else if (v['include-mutating']) process.stderr.write('authprobe: WARNING --include-mutating sends real authenticated requests (baseline) to mutating endpoints. Use disposable staging data only.\n');

  let csrf: CsrfToken | undefined;
  if (!v['no-csrf']) {
    try {
      const res = await fetch(String(v['base-url']).replace(/\/$/, '') + String(v['csrf-url'] ?? '/'), { redirect: 'manual', signal: AbortSignal.timeout(Math.min(timeoutMs, 8000)), headers: { 'user-agent': `authprobe/${VERSION}` } });
      const jar = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
      for (const line of jar) {
        const [pair] = line.split(';'); const eq = pair.indexOf('='); if (eq < 1) continue;
        const name = pair.slice(0, eq).trim(), value = pair.slice(eq + 1).trim();
        if (v['csrf-cookie'] ? name === v['csrf-cookie'] : /csrf|xsrf/i.test(name)) { csrf = { cookie: name, value, header: String(v['csrf-header'] ?? csrfHeaderFor(name)) }; break; }
      }
      if (csrf) process.stderr.write(`authprobe: CSRF cookie "${csrf.cookie}" found; it is sent with state-changing requests (header ${csrf.header}) so they reach the authentication layer\n`);
      else if (v['csrf-cookie']) process.stderr.write(`authprobe: warning: no cookie named "${v['csrf-cookie']}" was set by GET ${v['csrf-url'] ?? '/'}; continuing without CSRF handling\n`);
    } catch { /* target not reachable yet: the run reports that itself */ }
  }
  const endpointTimeouts = v['endpoint-timeout'] ? String(v['endpoint-timeout']).split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.lastIndexOf('='); const ms = Number(x.slice(i + 1)); if (i < 1 || !Number.isFinite(ms) || ms <= 0) die(`invalid --endpoint-timeout entry "${x}" (expected rule=milliseconds)`); return { rule: x.slice(0, i).trim(), ms }; }) : undefined;

  const lifecycle: LifecycleConfig = { secrets: mintedSecrets };
  if (v.logout) lifecycle.logout = String(v.logout);
  if (v['enum-timing-tries']) lifecycle.timingTries = Math.max(1, parseInt(String(v['enum-timing-tries']), 10) || 3);
  const tokenEndpoint = (v['refresh-url'] ?? v['token-url'] ?? v['oauth-token-url']) as string | undefined;
  if (v['refresh-token-cmd']) { lifecycle.refreshTokenCmd = splitCommand(String(v['refresh-token-cmd'])); if (tokenEndpoint) lifecycle.refreshUrl = tokenEndpoint; if (v['client-id']) lifecycle.clientId = String(v['client-id']); }
  if (v['login-url'] && v['login-user']) { const [uf, pf] = String(v['login-fields'] ?? 'username,password').split(',').map((x) => x.trim()); lifecycle.login = { url: String(v['login-url']), user: String(v['login-user']), userField: uf || 'username', passwordField: pf || 'password', form: !!v['login-form'] }; }
  if (v['oauth-authorize-url'] || v['oauth-code-cmd']) {
    if (!v['oauth-client-id'] || !v['oauth-redirect-uri']) die('the OAuth checks need --oauth-client-id and --oauth-redirect-uri (the registered values)');
    lifecycle.oauth = { authorizeUrl: String(v['oauth-authorize-url'] ?? ''), clientId: String(v['oauth-client-id']), redirectUri: String(v['oauth-redirect-uri']), ...(tokenEndpoint ? { tokenUrl: tokenEndpoint } : {}), ...(v['oauth-code-cmd'] ? { codeCmd: splitCommand(String(v['oauth-code-cmd'])) } : {}), ...(v['oauth-code-verifier'] ? { verifier: String(v['oauth-code-verifier']) } : {}), ...(v['oauth-use-token'] ? { useToken: true } : {}) };
  }

  let flows: Flow[] | undefined;
  if (v.flows) { try { flows = parseFlows(readFileSync(String(v.flows), 'utf8')); } catch (e) { die(`--flows: ${(e as Error).message}`); } }

  let baselineReport: Report | undefined;
  if (v['fail-on-new'] && !v.baseline) die('--fail-on-new needs --baseline <report.json>');
  if (v.baseline) { try { baselineReport = parseBaseline(readFileSync(String(v.baseline), 'utf8')); } catch (e) { die(`--baseline: ${(e as Error).message}`); } }
  const runId = `ap-${randomBytes(4).toString('hex')}`;
  const knownHosts = (() => {
    const hs = new Set<string>(); const add = (u?: unknown): void => { try { if (u) hs.add(new URL(/^https?:/i.test(String(u)) ? String(u) : `https://${u}`).hostname); } catch { /* not a URL */ } };
    add(v['allow-host']); add(v['token-url']); add(v['oauth-token-url']); add(v['oauth-authorize-url']);
    for (const t of [credentials.valid, credentials.otherUser]) { const iss = t ? (decodeJwt(t)?.payload as { iss?: string } | undefined)?.iss : undefined; add(iss); }
    return [...hs];
  })();
  const report = await run({
    ...(v['deny-status'] || v['allow-redirects'] ? { roleRules: { ...(v['deny-status'] ? { denyStatus: String(v['deny-status']).split(',').map((x) => parseInt(x, 10)).filter((n) => n >= 300 && n < 600) } : {}), ...(v['allow-redirects'] ? { allowRedirects: true } : {}) } } : {}),
    runId, knownHosts, baseUrl: v['base-url'] as string, endpoints, credentials,
    rateLimitPerSec: rate, timeoutMs, ...(csrf ? { csrf } : {}), ...(endpointTimeouts ? { endpointTimeouts } : {}),
    includeMutating: !!v['include-mutating'], includeReset: !!v['include-reset'], accept400: !!v['accept-400'],
    scenarios: v.scenarios?.split(',').map((s) => s.trim()),
    modules, burstSize, payloadSizeBytes, extraHeaders, ...(v['session-cookie'] ? { sessionCookie: String(v['session-cookie']) } : {}), autoHeaders: !v['no-auto-headers'], contentTypes,
    retryOn415: !v['no-retry-on-415'], autoCorrectBodies: !v['no-auto-correct'],
    ...(roles ? { roles } : {}), lifecycle, ...(flows ? { flows } : {}),
    ...(v['session-ending'] ? { sessionEnding: String(v['session-ending']).split(',').map((x) => x.trim()).filter(Boolean) } : {}),
    refreshToken: async (who: string) => {
      const cmd = who === 'valid' ? (v['token-cmd'] as string | undefined) : roleCmds.get(who);
      const t = cmd ? await tokenFromCommand(splitCommand(cmd)) : undefined;
      if (t) mintedSecrets.push(t);
      return t;
    },
  });

  annotateResults(report, endpoints);
  report.triage = groupFindings(report);
  if (baselineReport) report.diff = diffReports(report, baselineReport);
  report.coverage = buildCoverage(endpoints, report, discovery);
  const out = v.out ?? 'authprobe-report';
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'endpoints.json'), redactSecrets(JSON.stringify(endpoints.map((e) => ({ method: e.method, path: e.path, sources: e.sources, confidence: e.confidence, relativeTo: e.relativeTo, location: e.location, public: e.public })), null, 2), [...secretsOf(credentials, roles, extraHeaders), ...mintedSecrets]));
  const fmts = (v.format ?? 'json,html').split(',').map((s) => s.trim());
  if (v['export-review-packet'] && !fmts.includes('packet')) fmts.push('packet');
  const writers: Record<string, [string, (r: typeof report) => string]> = {
    json: ['report.json', toJson], packet: ['review-packet.md', toPacket], html: ['report.html', toHtml], sarif: ['report.sarif', toSarif], junit: ['junit.xml', toJunit],
  };
  for (const f of fmts) {
    const w = writers[f]; if (!w) die(`unknown format "${f}"`);
    // Last line of defence: whatever the report builders put in, no credential survives in any encoding.
    writeFileSync(join(out, w[0]), redactSecrets(w[1](report), [...secretsOf(credentials, roles, extraHeaders), ...mintedSecrets]));
  }
  const s = report.summary;
  process.stdout.write(`authprobe: ${s.total} checks - ${s.pass} pass, ${s.fail} fail, ${s.skip} skip, ${s.error} error. Reports in ${out}/\n`);
  if (report.guardCheck?.contradictions.length) process.stderr.write(`authprobe: ${report.guardCheck.contradictions.length} route(s) declare a guard in code but answered 2xx without credentials: ${report.guardCheck.contradictions.slice(0, 5).map((x) => x.endpoint).join(', ')}${report.guardCheck.contradictions.length > 5 ? ', ...' : ''} (see "Source versus service" in the report)\n`);
  if (report.csrfBlocked) process.stderr.write(`authprobe: warning: ${report.csrfBlocked} write probe(s) were answered 403 by CSRF protection before authentication was evaluated. Use --csrf-cookie <name> (and --csrf-url if the cookie is set elsewhere) so they reach the auth layer.\n`);
  if (report.summary.skip > 0) { const sk = skipReasons(report).slice(0, 3); process.stderr.write(`authprobe: ${report.summary.skip} skipped (not a pass). Main reasons: ${sk.map((x) => `${x.scenarioId} x${x.count}: ${x.reason}`).join(' | ')}. Full list: --export-review-packet\n`); }
  if (report.created?.length) process.stderr.write(`authprobe: run ${runId} created ${report.created.length} record(s) via POST (ids in report.json "created"); every request carried X-Authprobe-Run: ${runId}\n`);
  if (report.rateLimited) process.stderr.write(`authprobe: warning: ${report.rateLimited} probe(s) were still answered 429 after waiting and are reported as SKIP (not as failures). Lower --rate, or raise the target's limit for this run.\n`);
  process.stdout.write(coverageLine(report.coverage) + '\n');
  process.stdout.write(inventoryLine(report.coverage) + '\n');
  if (report.triage && report.triage.groups.length) process.stdout.write(`Triage: ${report.triage.findings} finding(s); ${report.triage.grouped} of them fall into ${report.triage.groups.length} group(s) with a shared pattern (see "Findings grouped by likely cause" in the report)\n`);
  if (report.diff) {
    const d = report.diff;
    process.stdout.write(`Since baseline (${d.baseline.startedAt.slice(0, 10)}, authprobe ${d.baseline.version}): ${d.new.length} new, ${d.fixed.length} fixed, ${d.persisting} still failing${d.notRetested.length ? `, ${d.notRetested.length} not retested` : ''}\n`);
    if (d.targetChanged) process.stderr.write(`authprobe: warning: the baseline was recorded against ${d.baseline.target}, this run targets ${report.target}\n`);
  }
  if (report.roleMatrix) {
    const m = report.roleMatrix; const t = m.summary;
    process.stdout.write(`Role matrix: ${m.roles.length} role(s) x ${m.rows.length} endpoint(s): ${t.escalations} escalation(s), ${t.blocked} refused where the policy allows, ${t.unclear} unclear, ${t.matches} as declared. Not included: ${m.skipped.public} public, ${m.skipped.mutating} mutating (use --include-mutating), ${m.skipped.relative} relative duplicates, ${m.skipped.reset} data-reset routes${m.skipped.resetRoutes?.length ? ` (${m.skipped.resetRoutes.join(', ')}; add --include-reset to probe them)` : ''}\n`);
    for (const w of m.warnings) process.stderr.write(`authprobe: warning: ${w}\n`);
  }
  if (report.leaks?.length) {
    const by = new Map<string, number>(); for (const l of report.leaks) by.set(l.category, (by.get(l.category) ?? 0) + 1);
    process.stdout.write(`authprobe: SENSITIVE INFORMATION in responses: ${[...by.entries()].map(([k, n]) => `${k} x${n}`).join(', ')} (see "Sensitive information exposed" in the report)\n`);
  }
  if (report.coverage.undocumented.length) process.stdout.write(`authprobe: ${report.coverage.undocumented.length} endpoint(s) exist in code but in no spec (see report)\n`);
  for (const w of report.coverage.warnings) process.stderr.write(`authprobe: warning: ${w}\n`);
  const level = (v['fail-on'] ?? 'any').replace('fail', 'any');
  const order = ['low', 'medium', 'high', 'critical'];
  if (level !== 'any' && level !== 'never' && !order.includes(level)) die(`invalid --fail-on "${level}"`);
  const atLevel = (sev?: string) => level === 'any' || (order.includes(level) && order.indexOf(sev ?? 'low') >= order.indexOf(level));
  const breach = v['fail-on-new'] && report.diff ? report.diff.new.some((x) => atLevel(x.severity)) : report.results.some((x) => x.status === 'FAIL' && atLevel(x.severity));
  if (level !== 'never') {
    const gate = !!v['fail-undocumented'] && report.coverage.undocumented.length > 0;
    if (gate) process.stderr.write('authprobe: undocumented endpoints found (--fail-undocumented)\n');
    if (breach || gate) process.exit(1);
    // No findings is only good news if checks actually ran.
    const executed = s.pass + s.fail;
    if (!v['allow-incomplete'] && (executed === 0 || s.error > 0)) {
      process.stderr.write(`authprobe: run incomplete - ${executed === 0 ? 'no check could be executed' : `${s.error} check(s) errored`}; refusing to report success (see report; override with --allow-incomplete)\n`);
      process.exit(2);
    }
  }
  process.exit(0);
}

main().catch((e) => die((e as Error).message));

/** Split a command line into arguments, honouring single and double quotes (no shell expansion). */
export function splitCommand(cmd: string): string[] {
  const out: string[] = []; let cur = ''; let q: string | null = null; let has = false;
  for (const ch of cmd) {
    if (q) { if (ch === q) q = null; else cur += ch; }
    else if (ch === '"' || ch === "'") { q = ch; has = true; }
    else if (/\s/.test(ch)) { if (cur || has) { out.push(cur); cur = ''; has = false; } }
    else cur += ch;
  }
  if (q) die('unterminated quote in --token-cmd');
  if (cur || has) out.push(cur);
  return out;
}

/** Conventional header for a CSRF cookie name. */
function csrfHeaderFor(cookie: string): string {
  if (/^csrftoken$/i.test(cookie)) return 'X-CSRFToken';
  if (/xsrf/i.test(cookie)) return 'X-XSRF-TOKEN';
  return 'X-CSRF-Token';
}
