import { parseRouteDump } from './discover/dumps.js';
import type { Endpoint } from './types.js';
import { resolveRef, sampleBody, sampleParam } from './samples.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

function sample(path: string): string {
  // Replace {param} with a harmless placeholder so requests are well-formed.
  return path.replace(/\{[^}]+\}/g, '1');
}

/** Extract endpoints from an OpenAPI 3.x / Swagger 2 document (JSON). */
export function endpointsFromOpenApi(doc: any): Endpoint[] {
  const out: Endpoint[] = [];
  const globalSecurity: any[] | undefined = doc.security;
  // A spec that attaches security to no operation at all (and has no global requirement) does not describe authentication per endpoint:
  // auth is applied elsewhere (a hook or middleware), so an absent requirement says nothing. Only a mixed spec makes absence meaningful.
  const anySecurity = (Array.isArray(globalSecurity) && globalSecurity.some((r) => r && Object.keys(r).length)) ||
    Object.values<any>(doc.paths ?? {}).some((item) => METHODS.some((m) => Array.isArray(item?.[m]?.security) && item[m].security.some((r: any) => r && Object.keys(r).length)));
  for (const [path, item] of Object.entries<any>(doc.paths ?? {})) {
    for (const m of METHODS) {
      const op = item?.[m];
      if (!op) continue;
      const sec: any[] | undefined = op.security ?? globalSecurity;
      // Explicit empty security array (or an empty requirement) = intentionally public.
      const explicitPublic = Array.isArray(sec) && (sec.length === 0 || sec.some((r) => r && Object.keys(r).length === 0));
      // OpenAPI semantics: an operation with no security requirement (and no global one) is open. Only trusted when the document defines security schemes,
      // otherwise a spec that simply does not describe security would make every endpoint "public".
      const hasSchemes = !!(doc.components?.securitySchemes && Object.keys(doc.components.securitySchemes).length) || !!(doc.securityDefinitions && Object.keys(doc.securityDefinitions).length);
      const impliedPublic = !Array.isArray(sec) && hasSchemes && anySecurity;
      const isPublic = explicitPublic || impliedPublic;
      const scopes = Array.isArray(sec) ? [...new Set(sec.flatMap((r) => Object.values<any>(r ?? {}).flat()))] : [];
      const params: any[] = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((p) => resolveRef(doc, p)).filter((p) => p.in === 'path');
      const values = new Map<string, string>(params.map((p) => [p.name, sampleParam(doc, p)]));
      const requestPath = path.replace(/\{([^}]+)\}/g, (_x, n) => encodeURIComponent(values.get(n) ?? '1'));
      const requestBody = ['post', 'put', 'patch', 'delete'].includes(m) ? sampleBody(doc, op) : undefined;
      out.push({ method: m.toUpperCase(), path, requestPath, public: isPublic, ...(impliedPublic ? { publicReason: 'spec declares no security requirement for this operation' } : {}), scopes: scopes as string[], ...(requestBody ? { requestBody } : {}) });
    }
  }
  return out;
}

/** Parse "METHOD /path" lines (comments with #), for specs-less usage. */
export function endpointsFromList(text: string): Endpoint[] {
  // A framework's own route dump (Fastify printRoutes, express-list-endpoints JSON, flask routes) is converted first; plain lines pass through.
  const dump = parseRouteDump(text);
  return (dump ? dump.join('\n') : text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [method, path] = l.split(/\s+/);
      return { method: method.toUpperCase(), path, requestPath: sample(path), public: false, scopes: [] };
    });
}

export function markPublic(endpoints: Endpoint[], patterns: string[]): Endpoint[] {
  return endpoints.map((e) =>
    patterns.some((p) => e.path === p || (p.endsWith('*') && e.path.startsWith(p.slice(0, -1))))
      ? { ...e, public: true }
      : e,
  );
}

export function markRestricted(endpoints: Endpoint[], patterns: string[]): Endpoint[] {
  return endpoints.map((e) =>
    patterns.some((p) => e.path === p || (p.endsWith('*') && e.path.startsWith(p.slice(0, -1))))
      ? { ...e, restricted: true }
      : e,
  );
}

/** "METHOD /concrete/path" lines naming resources that belong to the primary test user (for BOLA/IDOR checks). */
export function endpointsFromOwned(text: string): Endpoint[] {
  return endpointsFromList(text).map((e) => ({ ...e, owned: true }));
}

/** "METHOD /concrete/path" lines naming resources that belong to the OTHER test user (reverse-direction BOLA check). */
export function endpointsFromOtherOwned(text: string): Endpoint[] {
  return endpointsFromList(text).map((e) => ({ ...e, ownedByOther: true }));
}
