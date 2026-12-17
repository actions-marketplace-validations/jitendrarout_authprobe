import type { Endpoint, SourceRef } from '../types.js';
import { compareKey, isSuffixOf } from './paths.js';

const isCodeOnly = (e: Endpoint) => (e.sources ?? []).every((s) => s === 'code' || s === 'heuristic');

function absorb(into: Endpoint, e: Endpoint): void {
  if (e.sources?.includes('spec') && !into.sources?.includes('spec')) into.requestPath = e.requestPath; // spec knows real sample ids
  into.sources = [...new Set([...(into.sources ?? []), ...(e.sources ?? [])])];
  const refs: SourceRef[] = [...(into.refs ?? [])];
  for (const r of e.refs ?? []) if (!refs.some((x) => x.file === r.file && x.line === r.line && x.source === r.source)) refs.push(r);
  into.refs = refs;
  into.scopes = [...new Set([...into.scopes, ...e.scopes])];
  into.public = into.public || e.public;
  into.restricted = into.restricted || e.restricted;
  into.requestBody = into.requestBody ?? e.requestBody;
  into.roles = into.roles ?? e.roles;
  into.authAnnotations = into.authAnnotations ?? e.authAnnotations;
  if (e.guard && !into.guard) into.guard = e.guard;
  into.requiredQuery = [...new Set([...(into.requiredQuery ?? []), ...(e.requiredQuery ?? [])])];
  if (!into.requiredQuery.length) delete into.requiredQuery;
  into.requiredHeaders = [...new Set([...(into.requiredHeaders ?? []), ...(e.requiredHeaders ?? [])])];
  if (!into.requiredHeaders.length) delete into.requiredHeaders;
  into.consumes = into.consumes ?? e.consumes;
  if (e.sources?.includes('spec') && !into.sources?.includes('spec')) into.requestPath = e.requestPath; // spec knows real sample ids
  const code = refs.find((r) => r.source === 'code');
  const best = code ?? refs[0];
  if (best) into.location = { file: best.file, line: best.line };
  if (into.confidence !== 'high' && e.confidence === 'high') into.confidence = 'high';
}

/** De-duplicates endpoints from every source; a code path that is the tail of exactly one spec path is the same endpoint. */
export function mergeEndpoints(list: Endpoint[]): Endpoint[] {
  const out: Endpoint[] = [];
  const index = new Map<string, Endpoint>();
  const concrete: Endpoint[] = [];
  for (const e of list) {
    if (e.owned) { concrete.push(e); continue; }
    const key = `${e.method} ${compareKey(e.path)}`;
    const hit = index.get(key);
    if (hit) { absorb(hit, e); continue; }
    const copy: Endpoint = { ...e, sources: [...(e.sources ?? ['list'])], refs: [...(e.refs ?? [])], scopes: [...e.scopes] };
    index.set(key, copy); out.push(copy);
  }
  // Second pass: a code route that is the tail of a documented path is probably served under a mount prefix.
  // It is NOT merged (it might also be a distinct real route); it is kept, tagged, and probed cheaply by the runner.
  const specLike = out.filter((e) => !isCodeOnly(e));
  for (const c of out.filter(isCodeOnly)) {
    const cand = specLike.find((s) => s.method === c.method && isSuffixOf(c.path, s.path));
    if (cand) c.relativeTo = cand.path;
  }
  return [...out, ...concrete];
}
