// GraphQL scenario set (module "graphql", enabled by --graphql or --all-modules).
// GraphQL servers usually answer HTTP 200 even when authentication fails, so these checks read the response body.
import type { Endpoint } from './types.js';
import type { Probe, Scenario } from './scenarios.js';

const MODULE = 'graphql';
const OWASP_AUTH = 'API2:2023 Broken Authentication';
const OWASP_MISCONFIG = 'API8:2023 Security Misconfiguration';
const REF = ['https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/12-API_Testing/01-Testing_GraphQL', 'https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html'];

export const isGraphqlEndpoint = (e: Endpoint): boolean => !!e.graphql || /(^|\/)(graphql|gql|graphiql)(\/|$)/i.test(e.path);

type Resp = { status: number; headers: Record<string, string>; body: string };
interface Gql { data?: Record<string, unknown> | null; errors?: Array<{ message?: string }> }
const parse = (body: string): Gql | Gql[] | null => { try { const j = JSON.parse(body); return j && typeof j === 'object' ? j : null; } catch { return null; } };
const json = { 'content-type': 'application/json' };
const post = (label: string, query: string, headers: Record<string, string>): Probe => ({ label, method: 'POST', headers: { ...json, ...headers }, body: JSON.stringify({ query }), contentType: 'application/json', expect: 'reject' });

/** Verdict helper: 401/403 is a pass; 2xx must not carry data for the probed field. */
const executed = (field: string, what: string) => (r: Resp): string | null | { skip: string } | { error: string } => {
  if (r.status === 401 || r.status === 403) return null;
  if (r.status === 404 || r.status === 405 || r.status === 410) return { skip: `HTTP ${r.status}: not a GraphQL endpoint here` };
  const j = parse(r.body);
  const items = Array.isArray(j) ? j : j ? [j] : [];
  if (r.status >= 200 && r.status < 300) {
    if (items.some((x) => x.data && typeof x.data === 'object' && field in x.data && x.data[field] !== null)) return `${what} (HTTP ${r.status}, response carried data for ${field})`;
    return null;
  }
  if (r.status === 400 || r.status === 422) return items.some((x) => x.errors?.some((er) => /auth|token|credential|unauthori|forbidden|permission/i.test(er.message ?? ''))) ? null : { error: `HTTP ${r.status}: the query was rejected as malformed before authentication could be judged` };
  return null;
};

export const GRAPHQL_SCENARIOS: Scenario[] = [
  {
    module: MODULE, appliesTo: isGraphqlEndpoint,
    meta: {
      id: 'GQL-001', title: 'GraphQL operations require valid credentials', severity: 'critical',
      description: 'A query sent with no token, with a garbage token, or as a GET request must not execute. GraphQL servers often answer HTTP 200 with an errors array, which is accepted; a response carrying data is a failure.',
      cwe: ['CWE-306', 'CWE-287'], owasp: [OWASP_AUTH], references: REF,
      remediation: 'Enforce authentication in a layer in front of the GraphQL executor (HTTP middleware or gateway) so that no operation, including __typename, runs for unauthenticated callers. Do not rely only on resolver-level checks.',
    },
    build: (_e, c) => {
      const q = 'query AuthprobeProbe { __typename }';
      const probes = [post('no credentials', q, {}), post('garbage bearer token', q, { authorization: 'Bearer authprobe.invalid.token' }),
        { label: 'GET with query string and no credentials', method: 'GET', headers: {}, query: { query: q }, body: undefined, expect: 'reject' as const } as Probe];
      if (c.expired) probes.push(post('expired token', q, { authorization: `Bearer ${c.expired}` }));
      return probes.map((p) => ({ ...p, check: executed('__typename', 'operation executed without valid credentials') }));
    },
  },
  {
    module: MODULE, appliesTo: isGraphqlEndpoint,
    meta: {
      id: 'GQL-002', title: 'Introspection is not available without authentication', severity: 'medium',
      description: 'The schema (types, fields, arguments) must not be readable by anonymous callers: it hands an attacker the full list of operations to try.',
      cwe: ['CWE-200', 'CWE-306'], owasp: [OWASP_MISCONFIG], references: REF,
      remediation: 'Disable introspection for unauthenticated callers, and in production unless there is a documented need.',
    },
    build: () => [{ ...post('introspection with no credentials', 'query AuthprobeIntrospection { __schema { queryType { name } } }', {}), check: executed('__schema', 'schema introspection answered to an anonymous caller') }],
  },
  {
    module: MODULE, appliesTo: isGraphqlEndpoint,
    meta: {
      id: 'GQL-003', title: 'Introspection is disabled for authenticated callers in this environment', severity: 'low',
      description: 'With a valid token, introspection should still be off in production. This is a hygiene check: it fails when the full schema is returned.',
      cwe: ['CWE-200'], owasp: [OWASP_MISCONFIG], references: REF,
      remediation: 'Turn introspection off in production builds, or restrict it to a developer role.',
    },
    build: (_e, c) => c.valid ? [{ ...post('introspection with a valid token', 'query AuthprobeIntrospection { __schema { queryType { name } } }', { authorization: `Bearer ${c.valid}` }), check: (r: Resp) => {
      if (r.status === 404 || r.status === 405) return { skip: `HTTP ${r.status}` };
      const j = parse(r.body); const items = Array.isArray(j) ? j : j ? [j] : [];
      return items.some((x) => x.data && typeof x.data === 'object' && x.data.__schema) ? 'introspection is enabled for authenticated callers' : null;
    } }] : 'no valid token supplied',
  },
  {
    module: MODULE, appliesTo: isGraphqlEndpoint,
    meta: {
      id: 'GQL-004', title: 'Batched operations do not bypass authentication', severity: 'high',
      description: 'An array of operations sent with no credentials must be rejected as a whole. Batching is also used to multiply login or OTP attempts inside a single request, so a batch size limit should exist.',
      cwe: ['CWE-306', 'CWE-770'], owasp: [OWASP_AUTH], references: REF,
      remediation: 'Authenticate before the batch is parsed, and cap the number of operations per request (or disable batching).',
    },
    build: () => {
      const batch = JSON.stringify([{ query: 'query A { __typename }' }, { query: 'query B { __typename }' }]);
      return [{ label: 'two-operation batch with no credentials', method: 'POST', headers: json, body: batch, contentType: 'application/json', expect: 'reject' as const, check: executed('__typename', 'batched operations executed without valid credentials') }];
    },
  },
  {
    module: MODULE, appliesTo: isGraphqlEndpoint,
    meta: {
      id: 'GQL-005', title: 'Error messages do not suggest schema field names', severity: 'low',
      description: 'A misspelled field sent anonymously must not be answered with "Did you mean ..." suggestions, which let attackers rebuild the schema even when introspection is off.',
      cwe: ['CWE-209'], owasp: [OWASP_MISCONFIG], references: REF,
      remediation: 'Disable field suggestions in production (for example Apollo hideSchemaDetailsFromClientErrors, graphql-js without suggestions) and answer unauthenticated callers with a generic error.',
    },
    build: () => [{ ...post('misspelled field with no credentials', 'query AuthprobeTypo { __typenam }', {}), check: (r: Resp) => (/did you mean/i.test(r.body) ? 'the server suggested schema names in an error to an anonymous caller' : null) }],
  },
];
