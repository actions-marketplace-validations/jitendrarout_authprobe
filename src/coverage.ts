import type { Coverage, Endpoint, Inventory, InventoryItem, Report } from './types.js';
import type { Discovery } from './discover/index.js';

/** Copy each endpoint's source location onto its results (used for SARIF physical locations). */
export function annotateResults(report: Report, endpoints: Endpoint[]): void {
  const by = new Map(endpoints.map((e) => [`${e.method} ${e.path}`, e]));
  for (const r of report.results) { const loc = by.get(r.endpoint)?.location; if (loc) r.location = loc; }
}

export function buildCoverage(endpoints: Endpoint[], report: Report, d?: Discovery): Coverage {
  const by = new Map<string, Report['results']>();
  for (const r of report.results) by.set(r.endpoint, [...(by.get(r.endpoint) ?? []), r]);
  const cov: Coverage = {
    root: d?.root, filesScanned: d?.filesScanned ?? 0, specs: d?.specs ?? [], frameworks: d?.frameworks ?? {},
    discovered: 0, relativeDuplicates: 0, bySource: { specOnly: 0, codeOnly: 0, both: 0, other: 0 },
    tested: 0, skipped: { mutating: 0, public: 0, other: 0 }, undocumented: [],
    lowConfidenceCandidates: d?.lowConfidenceCandidates ?? 0, hints: d?.hints ?? [], warnings: d?.warnings ?? [],
    limitations: [
      'Static discovery cannot see routes registered dynamically, generated at runtime, or mounted under prefixes it cannot resolve (see hints).',
      'Mutating methods are discovered but not probed unless --include-mutating is set.',
    ],
  };
  // A spec passed with --openapi from outside the scanned folder counts as well.
  const hasSpec = (d?.specs.length ?? 0) > 0 || endpoints.some((e) => (e.sources ?? []).some((x) => x === 'spec' || x === 'postman'));
  const inv: Inventory = { checked: 0, notChecked: 0, documentedNotServed: [], servedUndocumented: [], codeNotServed: [] };
  const NOT_SERVED = new Set([404, 405, 410]);
  // A route dump (--endpoints with the framework's own route table) is exact: a documented endpoint that is missing from it is not registered, no request needed.
  const hasDump = endpoints.some((e) => (e.sources ?? []).includes('dump'));
  const notRegistered = new Set<string>();
  if (hasDump) {
    for (const e of endpoints) {
      const src = e.sources ?? [];
      if (e.relativeTo || src.includes('dump') || src.includes('code') || src.includes('heuristic') || !(src.includes('spec') || src.includes('postman'))) continue;
      const key = `${e.method} ${e.path}`; notRegistered.add(key);
      inv.documentedNotServed.push({ endpoint: key, sources: [...new Set(src)], statuses: [], note: 'not in the route table supplied with --endpoints: the running application does not register it' });
    }
  }
  for (const e of endpoints) {
    if (!e.relativeTo && !notRegistered.has(`${e.method} ${e.path}`)) {
      const key = `${e.method} ${e.path}`;
      const rs = by.get(key) ?? [];
      const base = report.baselines?.[key];
      const statuses = [...new Set([...rs.map((r) => r.evidence?.status), base].filter((x): x is number => typeof x === 'number'))].sort((a, b) => a - b);
      if (!statuses.length) inv.notChecked++;
      else {
        inv.checked++;
        const src = [...new Set(e.sources ?? [])];
        const spec = src.includes('spec') || src.includes('postman'), code = src.includes('code') || src.includes('heuristic') || src.includes('dump');
        // With a valid token the baseline answer decides; without one, any answer other than 404/405/410 counts as served.
        // A route that appears in the framework's own route table is registered, whatever a sample id answers (a 404 then only means the id does not exist).
        const registered = src.includes('dump');
        const served = registered || (base !== undefined ? !NOT_SERVED.has(base) : statuses.some((x) => !NOT_SERVED.has(x)));
        const anon = rs.find((r) => r.scenarioId === 'AUTH-001')?.evidence?.status;
        const item: InventoryItem = { endpoint: key, sources: src, statuses, ...(e.location ? { file: e.location.file, line: e.location.line } : {}), ...(anon !== undefined ? { unauthenticatedStatus: anon } : {}) };
        if (!served) {
          const hasParam = /\{[^}]+\}|\/:\w+/.test(e.path);
          const param = hasParam ? 'path has parameters: a 404 may mean the sample id does not exist, not that the route is missing' : '';
          // A route with a path parameter that only answers 404 is undecided: the id may be what is missing. Only 405/410, or a route without parameters, counts as not served.
          if (hasParam && statuses.every((x) => x === 404)) (inv.uncertain ??= []).push({ ...item, note: param });
          else if (spec) inv.documentedNotServed.push({ ...item, ...(param ? { note: param } : {}) });
          else if (code) inv.codeNotServed.push({ ...item, ...(param ? { note: param } : {}) });
        } else if (hasSpec && code && !spec) inv.servedUndocumented.push(item);
      }
    }
  }
  cov.inventory = inv;
  for (const e of endpoints) {
    if (e.relativeTo) { cov.relativeDuplicates++; continue; }
    cov.discovered++;
    const s = new Set(e.sources ?? []);
    const spec = s.has('spec') || s.has('postman'), code = s.has('code') || s.has('heuristic') || s.has('dump');
    if (spec && code) cov.bySource.both++; else if (spec) cov.bySource.specOnly++; else if (code) cov.bySource.codeOnly++; else cov.bySource.other++;
    if (hasSpec && code && !spec) cov.undocumented.push({ endpoint: `${e.method} ${e.path}`, file: e.location?.file ?? '', line: e.location?.line ?? 0 });
    const rs = by.get(`${e.method} ${e.path}`) ?? [];
    if (rs.some((r) => r.status !== 'SKIP')) {
      cov.tested++;
      const seen = [...new Set([...rs.filter((r) => r.status !== 'SKIP').map((r) => r.evidence?.status), report.baselines?.[`${e.method} ${e.path}`]].filter((x): x is number => typeof x === 'number'))].sort((a, b) => a - b);
      const reached = seen.some((x) => x === 401 || x === 403 || (x >= 200 && x < 300)) || !!report.roleMatrix?.rows.some((row) => row.endpoint === `${e.method} ${e.path}` && Object.values(row.cells).some((c) => c.observed !== 'unclear'));
      if (reached) cov.authReached = (cov.authReached ?? 0) + 1; else (cov.authNotReached ??= []).push({ endpoint: `${e.method} ${e.path}`, statuses: seen });
    }
    else {
      const why = rs[0]?.actual ?? '';
      if (/mutating/.test(why)) cov.skipped.mutating++; else if (/public/.test(why)) cov.skipped.public++; else cov.skipped.other++;
    }
  }
  return cov;
}

export const inventoryLine = (c: Coverage): string => {
  const i = c.inventory; if (!i) return '';
  return `Inventory (live): ${i.documentedNotServed.length} documented but not served, ${i.servedUndocumented.length} served but undocumented, ${i.codeNotServed.length} in code but not served${i.uncertain?.length ? `; ${i.uncertain.length} more answered only 404 on a sample id (undecided)` : ''}; ${i.notChecked} endpoint(s) received no request (mutating or public, or nothing to send).`;
};

export const coverageLine = (c: Coverage): string =>
  `Coverage: ${c.discovered} endpoints discovered (${c.bySource.both} in spec+code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only); ` +
  `${c.tested} received requests` + (c.authReached !== undefined || c.authNotReached ? ` (${c.authReached ?? 0} reached the authentication layer, ${c.authNotReached?.length ?? 0} only got answers that say nothing about it, e.g. 400/404/5xx)` : '') +
  `, ${c.skipped.mutating} mutating skipped, ${c.skipped.public} public skipped, ${c.skipped.other} not testable (see report).`;
