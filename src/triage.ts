import type { DiffItem, FindingGroup, Report, ReportDiff, Result, Severity } from './types.js';

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low'];

/** Strip what differs between endpoints (ids, counts, hashes) but keep HTTP status codes, so equal behaviour compares equal. */
export function normalizeObservation(s: string): string {
  return s.replace(/\[host-wide check\]/g, '').split(/(HTTP \d{3})/)
    .map((part, i) => (i % 2 ? part : part.replace(/\b[0-9a-f]{8,}\b/gi, '#').replace(/\d+/g, '#')))
    .join('').replace(/\s+/g, ' ').trim().slice(0, 160);
}

/** Longest shared run of leading path segments, ignoring the method ("GET /a/b" and "POST /a/c" share "/a"). */
export function commonPathPrefix(endpoints: string[]): string | undefined {
  const segs = endpoints.map((e) => e.slice(e.indexOf(' ') + 1).split('/').filter(Boolean));
  if (segs.length < 2) return undefined;
  const first = segs[0]; const out: string[] = [];
  for (let i = 0; i < first.length; i++) {
    if (segs.every((s) => s[i] === first[i] && !s[i].startsWith('{'))) out.push(first[i]); else break;
  }
  return out.length ? `/${out.join('/')}` : undefined;
}

/**
 * Findings that share a cause: the same check, the same observed behaviour, many endpoints. One missing middleware on a router shows up
 * as dozens of failures; grouping them turns "47 findings" into "3 things to fix". Groups of one are left out.
 */
export function groupFindings(r: Report): NonNullable<Report['triage']> {
  const meta = new Map(r.scenarios.map((m) => [m.id, m]));
  const fails = r.results.filter((x) => x.status === 'FAIL');
  const sevOf = (x: Result): Severity => x.severity ?? meta.get(x.scenarioId)?.severity ?? 'low';
  const by = new Map<string, Result[]>();
  for (const x of fails) { const k = `${x.scenarioId}|${sevOf(x)}|${normalizeObservation(x.actual)}`; by.set(k, [...(by.get(k) ?? []), x]); }
  const groups: FindingGroup[] = [];
  for (const [, list] of by) {
    if (list.length < 2) continue;
    const endpoints = [...new Set(list.map((x) => x.endpoint))];
    if (endpoints.length < 2) continue;
    const files = new Map<string, number>();
    for (const x of list) if (x.location?.file) files.set(x.location.file, (files.get(x.location.file) ?? 0) + 1);
    const top = [...files.entries()].sort((a, b) => b[1] - a[1])[0];
    groups.push({
      id: '', scenarioId: list[0].scenarioId, title: meta.get(list[0].scenarioId)?.title ?? list[0].scenarioId, severity: sevOf(list[0]),
      count: endpoints.length, pattern: list[0].actual.replace(/\s*\[host-wide check\]/, '').slice(0, 160), endpoints,
      ...(commonPathPrefix(endpoints) ? { commonPrefix: commonPathPrefix(endpoints) } : {}),
      ...(top && top[1] >= 2 && top[1] / list.length >= 0.6 ? { commonFile: { file: top[0], count: top[1] } } : {}),
      ...(list.find((x) => x.repro)?.repro ? { repro: list.find((x) => x.repro)!.repro } : {}),
    });
  }
  groups.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.count - a.count || a.scenarioId.localeCompare(b.scenarioId));
  groups.forEach((g, i) => { g.id = `G${i + 1}`; });
  return { groups, findings: fails.length, grouped: groups.reduce((n, g) => n + g.count, 0) };
}

/** Read a report.json written by an earlier run. */
export function parseBaseline(text: string): Report {
  let doc: Report;
  try { doc = JSON.parse(text) as Report; } catch (e) { throw new Error(`not valid JSON: ${(e as Error).message}`); }
  if (!doc || !Array.isArray(doc.results) || !doc.tool || typeof doc.startedAt !== 'string') throw new Error('this does not look like an authprobe report.json');
  return doc;
}

/** New and fixed findings against an earlier run. A finding is a FAIL for one check on one endpoint. */
export function diffReports(cur: Report, base: Report): ReportDiff {
  const key = (x: Result) => `${x.scenarioId}|${x.endpoint}`;
  const metaOf = (rep: Report) => new Map(rep.scenarios.map((m) => [m.id, m]));
  const cm = metaOf(cur); const bm = metaOf(base);
  const item = (x: Result, m: ReturnType<typeof metaOf>): DiffItem => ({ scenarioId: x.scenarioId, endpoint: x.endpoint, severity: x.severity ?? m.get(x.scenarioId)?.severity, actual: x.actual });
  const curFail = new Map<string, Result>(); for (const x of cur.results) if (x.status === 'FAIL' && !curFail.has(key(x))) curFail.set(key(x), x);
  const baseFail = new Map<string, Result>(); for (const x of base.results) if (x.status === 'FAIL' && !baseFail.has(key(x))) baseFail.set(key(x), x);
  const curAll = new Map<string, Result[]>(); for (const x of cur.results) curAll.set(key(x), [...(curAll.get(key(x)) ?? []), x]);
  const out: ReportDiff = {
    baseline: { startedAt: base.startedAt, version: base.tool.version, target: base.target },
    targetChanged: cur.target !== base.target, new: [], fixed: [], notRetested: [], persisting: 0,
  };
  for (const [k, x] of curFail) { if (baseFail.has(k)) out.persisting++; else out.new.push(item(x, cm)); }
  for (const [k, x] of baseFail) {
    if (curFail.has(k)) continue;
    const now = curAll.get(k) ?? [];
    if (now.some((y) => y.status === 'PASS')) out.fixed.push(item(x, bm)); else out.notRetested.push(item(x, bm));
  }
  const rank = (d: DiffItem) => SEVERITIES.indexOf(d.severity ?? 'low');
  for (const l of [out.new, out.fixed, out.notRetested]) l.sort((a, b) => rank(a) - rank(b) || a.endpoint.localeCompare(b.endpoint));
  return out;
}
