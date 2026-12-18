export type Status = 'PASS' | 'FAIL' | 'SKIP' | 'ERROR';
export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface Endpoint {
  method: string;
  path: string;          // path template, e.g. /users/{id}
  requestPath: string;   // concrete path used for requests
  public: boolean;       // intentionally unauthenticated
  publicReason?: string; // why it is treated as public when not declared explicitly
  scopes: string[];      // scopes declared by the spec, if any
  owned?: boolean;       // concrete resource owned by the primary user (enables AUTHZ-002)
  graphql?: boolean;     // a GraphQL endpoint (enables the graphql module checks)
  ownedByOther?: boolean; // concrete resource owned by the other-user token (enables AUTHZ-007)
  restricted?: boolean;  // requires elevated privilege (enables AUTHZ-001)
  sources?: string[];    // where it was found: spec | postman | code | list | heuristic
  refs?: SourceRef[];    // every file/line that declares it
  location?: { file: string; line: number }; // best single location (code beats spec)
  confidence?: 'high' | 'medium' | 'low';
  requestBody?: { contentType: string; data: string }; // generated or supplied body, sent on body-carrying methods
  bodyFrom?: string;     // where the generated body came from (model name and file, or 'inferred')
  roles?: string[];      // roles/authorities named by auth annotations
  authAnnotations?: string[]; // auth annotations found on the handler or class
  /** What the source says protects this route (a regex-based hint; compared with the live answer in the report). */
  guard?: { state: 'guarded' | 'anonymous'; evidence: string; file: string; line: number };
  requiredQuery?: string[];   // query parameters the handler reads (sent with plausible sample values so the request reaches the auth layer)
  requiredHeaders?: string[]; // request headers the handler requires (sent with safe test values)
  consumes?: string[];   // media types the handler accepts
  relativeTo?: string;   // code route that is the tail of a documented path (probably served under a mount prefix)
}

export interface SourceRef { source: string; file: string; line: number; framework?: string; confidence?: string }

export interface Evidence {
  method: string;
  url: string;
  status?: number;
  note?: string;
}

export interface Result {
  scenarioId: string;
  endpoint: string;      // "GET /users/{id}"
  status: Status;
  expected: string;
  actual: string;
  evidence?: Evidence;
  severity?: Severity;
  location?: { file: string; line: number };
  /** A curl command that repeats the failing request. Credentials appear as $PLACEHOLDERS, never as values. FAIL results only. */
  repro?: string;
}

export interface ScenarioMeta {
  id: string;
  title: string;
  description: string;
  severity: Severity;
  cwe: string[];
  owasp: string[];       // OWASP API Security Top 10 (2023) ids
  references: string[];
  remediation: string;   // how to fix a failure
}

export interface Credentials {
  valid?: string;
  lowPrivilege?: string;
  expired?: string;
  unlistedApp?: string;      // genuinely issued token for an application that is NOT on the allow-list
  unregisteredJwt?: string;  // correctly signed JWT carrying an unregistered client identity (needs the signing secret)
  otherUser?: string;   // valid token of a different user/tenant
  signingSecret?: string; // HS256 secret (local/dev/test) used to re-sign tokens with one deliberate defect
  wrongAudience?: string; // IdP-issued token for a different audience
  wrongIssuer?: string;   // token from a different issuer
  idToken?: string;       // an OpenID Connect ID token (must not be accepted as an access token)
  refreshToken?: string;  // a refresh token (must not be accepted as an access token)
  foreignEnv?: string;    // a valid token from another environment (e.g. UAT token against prod)
  revoked?: string;       // a token that was valid but has been logged out / revoked
  publicKey?: string;     // PEM public key of the RS256/ES256 issuer, for algorithm-confusion tests
}

/** Inputs of the multi-request checks (SESS, ENUM, OAUTH). Every field is optional; a check runs when what it needs is present. */
export interface LifecycleConfig {
  /** Sign-in attempts per user used to compare response times in ENUM-002 (default 3; 1 turns the timing comparison off). */
  timingTries?: number;
  secrets: string[];                       // every secret these checks minted or received, so the report writer can remove them
  logout?: string;                         // "POST /auth/logout"; found among the endpoints when omitted
  refreshUrl?: string; refreshTokenCmd?: string[]; clientId?: string;
  login?: { url: string; user: string; userField: string; passwordField: string; form: boolean };
  oauth?: { authorizeUrl: string; clientId: string; redirectUri: string; tokenUrl?: string; codeCmd?: string[]; verifier?: string; useToken?: boolean };
}
export interface CsrfToken { cookie: string; header: string; value: string }
export interface RunConfig {
  /** Sent as X-Authprobe-Run on every request, so the run's traffic and writes can be found in the target's logs and data. */
  runId?: string;
  /** Role matrix: extra statuses that count as a refusal (checked against the answer for a made-up id) and whether other redirects count as access. */
  roleRules?: { denyStatus?: number[]; allowRedirects?: boolean };
  /** Hosts that belong to the run (token issuer, allowed hosts, token URL): never reported as internal-host leaks. */
  knownHosts?: string[];
  flows?: import('./flows.js').Flow[];
  lifecycle?: LifecycleConfig;
  /** CSRF token sent (cookie + header) with state-changing requests so they reach the authentication layer. */
  csrf?: CsrfToken;
  /** Per-endpoint request timeouts (ms); the first rule that matches an endpoint wins, others use timeoutMs. */
  endpointTimeouts?: Array<{ rule: string; ms: number }>;
  modules?: string[];   // opt-in modules: verb-fuzz, cors, payload, injection, deep
  burstSize?: number;   // requests in the rate-limit burst (deep module)
  payloadSizeBytes?: number;
  extraHeaders?: Record<string, string>;
  /** Session-cookie APIs: every credential the tool would send as "Authorization: Bearer X" is sent as "Cookie: <name>=X" instead. */
  sessionCookie?: string;
  autoHeaders?: boolean; // send discovered required headers with safe test values (default true)
  retryOn415?: boolean;
  autoCorrectBodies?: boolean;
  contentTypes?: Record<string, string>;
  accept400?: boolean; // treat HTTP 400 on a reject probe as a rejection (default: it is an ERROR)
  baseUrl: string;
  endpoints: Endpoint[];
  credentials: Credentials;
  rateLimitPerSec: number;
  timeoutMs: number;
  includeMutating: boolean;
  /** Also send the role matrix to routes that look like a whole-database reset (they run last). */
  includeReset?: boolean;
  /** Extra route rules (same syntax as --roles: `[METHOD ]pattern`) for routes that end or switch the session; routes named logout, signout, revoke... are recognised without it. */
  sessionEnding?: string[];
  /** Gets a fresh token for "valid" or for a role by name (from --token-cmd, a role's tokenCmd or the OAuth settings). Used because a session-ending route kills the token it is called with. */
  refreshToken?: (who: string) => Promise<string | undefined>;
  /** How old (ms since the run started) a role token that cannot be refetched may get before the matrix warns that its session may have expired. Default 20 minutes; set by tests. */
  staleTokenMs?: number;
  scenarios?: string[];  // subset of ids
  /** Roles for the access matrix (ROLE-001): each role has a token and a policy saying which endpoints it may reach. */
  roles?: RoleDef[];
}

/** Per-role request data: the role's own ids (the id of the record this role owns), and request-specific paths, queries and bodies. */
export interface RoleSample { match: string; path?: string; ids?: Record<string, string>; query?: Record<string, string>; body?: string }
export interface RoleDef { name: string; token: string; allow: string[]; deny: string[]; ids?: Record<string, string>; samples?: RoleSample[] }
export interface RoleCell { expected: 'allow' | 'deny'; observed: 'allow' | 'deny' | 'unclear'; status?: number }
export interface RoleMatrix {
  roles: string[];
  rows: Array<{ endpoint: string; cells: Record<string, RoleCell>; anonymous?: number }>;
  /** Endpoints left out of the matrix and why (public, mutating without --include-mutating, relative duplicates, data-reset routes). */
  skipped: { public: number; mutating: number; relative: number; reset: number; resetRoutes?: string[] };
  summary: { escalations: number; blocked: number; unclear: number; matches: number };
  warnings: string[];
}

export interface FindingGroup {
  id: string; scenarioId: string; title: string; severity: Severity; count: number;
  pattern: string;              // what the endpoints in the group have in common (normalised observation)
  endpoints: string[];
  commonPrefix?: string;        // longest shared path prefix, when there is one
  commonFile?: { file: string; count: number }; // source file that declares most of them, when one dominates
  repro?: string;
}
export interface DiffItem { scenarioId: string; endpoint: string; severity?: Severity; actual: string }
export interface ReportDiff {
  baseline: { startedAt: string; version: string; target: string };
  targetChanged: boolean;
  new: DiffItem[];
  fixed: DiffItem[];       // failed in the baseline, passed now
  notRetested: DiffItem[]; // failed in the baseline, not executed or inconclusive now
  persisting: number;
}

export interface LeakFinding {
  endpoint: string;
  scenarioId: string;     // the probe that provoked the response
  probe: string;
  status: number;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  label: string;
  evidence: string;       // masked for secrets
}

export interface GuardCheck {
  /** Routes where the source shows a guard / an anonymous marker / nothing, among those that received a request without credentials. */
  guarded: number; anonymous: number; unknown: number;
  /** The code declares a guard here, yet the service answered 2xx without credentials: the guard is not applied at runtime. */
  contradictions: Array<{ endpoint: string; evidence: string; where: string; status: number }>;
  /** No guard was found near the route and the service answered 2xx without credentials: the code and the live result agree. */
  corroborated: Array<{ endpoint: string; where: string; status: number }>;
  /** The code marks the route anonymous, yet the service refused a request without credentials. */
  refusedDespiteAnonymous: Array<{ endpoint: string; evidence: string; where: string; status: number }>;
}
export interface Report {
  runId?: string;
  /** Records the run's POST requests created (id or Location), for cleanup. Not exhaustive: a write that answers without an id is not listed. */
  created?: Array<{ request: string; status: number; id?: string; location?: string }>;
  guardCheck?: GuardCheck;
  tool: { name: string; version: string };
  startedAt: string;
  finishedAt: string;
  target: string;
  summary: { total: number; pass: number; fail: number; skip: number; error: number };
  scenarios: ScenarioMeta[];
  results: Result[];
  coverage?: Coverage;
  roleMatrix?: RoleMatrix;
  /** Probes left unanswered because the target's rate limiter kept answering 429 after two waits. */
  rateLimited?: number;
  /** Write probes answered 403 by CSRF protection before authentication was evaluated (re-run with --csrf-cookie / auto-detection). */
  csrfBlocked?: number;
  triage?: { groups: FindingGroup[]; findings: number; grouped: number };
  diff?: ReportDiff;
  baselines?: Record<string, number>; // HTTP status of the valid-token request per endpoint (used by the live inventory)
  leaks?: LeakFinding[];   // every sensitive detail found in any response, with masked evidence
  preparation?: Array<{ endpoint: string; note: string }>; // request corrections the runner made (415 media-type switch, 400-driven body/header fixes)
}

export interface Coverage {
  root?: string;
  filesScanned: number;
  specs: { file: string; kind: string; endpoints: number }[];
  frameworks: Record<string, number>;
  discovered: number;           // logical endpoints (relative duplicates counted once)
  relativeDuplicates: number;   // code routes that look like the tail of a documented path
  bySource: { specOnly: number; codeOnly: number; both: number; other: number };
  tested: number;
  /** Of the tested endpoints, those where at least one request got an answer that shows the auth layer decided (401/403, or 2xx). */
  authReached?: number;
  /** Tested endpoints that never got such an answer (only 400/422, 404, 5xx or 429): their authentication was not actually evaluated. */
  authNotReached?: { endpoint: string; statuses: number[] }[];
  skipped: { mutating: number; public: number; other: number };
  undocumented: { endpoint: string; file: string; line: number }[];
  /** What the live service actually answered, compared with what the spec and the code say exists. Empty lists mean nothing was found; `checked` is how many endpoints were probed at all. */
  inventory?: Inventory;
  lowConfidenceCandidates: number;
  hints: string[];
  warnings: string[];
  limitations: string[];
}

export interface InventoryItem { endpoint: string; sources: string[]; statuses: number[]; file?: string; line?: number; note?: string; unauthenticatedStatus?: number }
export interface Inventory {
  checked: number;               // endpoints that received at least one request
  notChecked: number;            // endpoints that received none (mutating methods skipped, public ones skipped, and so on)
  documentedNotServed: InventoryItem[];   // in a spec/Postman file, but every probe got 404/405/410
  servedUndocumented: InventoryItem[];    // in code only, absent from every spec, and the live service answers it
  /** Routes with a path parameter whose every answer was 404: the route may exist and only the sample id be missing, so they are not counted as "not served". */
  uncertain?: InventoryItem[];
  codeNotServed: InventoryItem[];         // in code only, but every probe got 404/405/410: dead code, an unmounted route or a false candidate
}
