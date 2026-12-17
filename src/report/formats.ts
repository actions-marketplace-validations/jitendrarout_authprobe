import type { InventoryItem, Report, Result, ScenarioMeta } from '../types.js';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Human-readable local date/time with the local timezone name, e.g. "Sun, Dec 13, 2026, 9:07:27 PM EST". */
export function localTime(d: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }).format(d);
  } catch { return d.toISOString(); }
}

export const toJson = (r: Report): string => JSON.stringify(r, null, 2);

export function toSarif(r: Report): string {
  const levelOf = (m: ScenarioMeta) => (m.severity === 'critical' || m.severity === 'high' ? 'error' : 'warning');
  const meta = new Map(r.scenarios.map((s) => [s.id, s]));
  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: {
        driver: {
          name: r.tool.name, version: r.tool.version,
          informationUri: 'https://github.com/jitendrarout/authprobe',
          rules: r.scenarios.map((s) => ({
            id: s.id, name: s.title,
            shortDescription: { text: s.title }, fullDescription: { text: s.description },
            helpUri: s.references[0],
            defaultConfiguration: { level: levelOf(s) },
            properties: { tags: ['security', ...s.cwe, ...s.owasp], 'security-severity': ({ critical: '9.5', high: '8.0', medium: '5.5', low: '3.0' })[s.severity] },
          })),
        },
      },
      results: r.results.filter((x) => x.status === 'FAIL').map((x) => ({
        ruleId: x.scenarioId,
        level: levelOf(meta.get(x.scenarioId)!),
        message: { text: `${x.endpoint}: expected ${x.expected}, got ${x.actual}` },
        locations: [{
          ...(x.location ? { physicalLocation: { artifactLocation: { uri: x.location.file, uriBaseId: '%SRCROOT%' }, region: { startLine: Math.max(1, x.location.line) } } } : {}),
          logicalLocations: [{ name: x.endpoint, kind: 'function' }],
        }],
        partialFingerprints: { 'authprobe/v1': `${x.scenarioId}|${x.endpoint}|${x.evidence?.note ?? ''}` },
      })),
    }],
  };
  return JSON.stringify(sarif, null, 2);
}

export function toJunit(r: Report): string {
  const cases = r.results.map((x: Result) => {
    const name = `${x.scenarioId} ${x.endpoint}${x.evidence?.note ? ' [' + x.evidence.note + ']' : ''}`;
    let body = '';
    if (x.status === 'FAIL') body = `<failure message="${esc(x.actual)}">${esc(`expected ${x.expected}`)}</failure>`;
    else if (x.status === 'ERROR') body = `<error message="${esc(x.actual)}"/>`;
    else if (x.status === 'SKIP') body = `<skipped message="${esc(x.actual)}"/>`;
    return `    <testcase classname="${esc(x.scenarioId)}" name="${esc(name)}">${body}</testcase>`;
  });
  const s = r.summary;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites>\n  <testsuite name="authprobe" tests="${s.total}" failures="${s.fail}" errors="${s.error}" skipped="${s.skip}" timestamp="${r.startedAt}">\n${cases.join('\n')}\n  </testsuite>\n</testsuites>\n`;
}

function inventoryHtml(r: Report): string {
  const i = r.coverage?.inventory;
  if (!i) return '';
  const st = (a: number[]) => a.join(', ');
  const rows = (a: InventoryItem[], withAnon: boolean) => a
    .map((x) => `<tr><td><code>${esc(x.endpoint)}</code></td><td>${esc(x.sources.join(', '))}</td><td>${st(x.statuses)}</td>${withAnon ? `<td>${x.unauthenticatedStatus ?? 'n/a'}</td>` : ''}<td>${x.file ? esc(x.file) + ':' + x.line : ''}${x.note ? `<br><span class="note">${esc(x.note)}</span>` : ''}</td></tr>`).join('');
  const table = (title: string, why: string, a: InventoryItem[], withAnon: boolean) => a.length
    ? `<h3>${title} (${a.length})</h3><p>${why}</p><table><thead><tr><th>Endpoint</th><th>Found in</th><th>HTTP status seen</th>${withAnon ? '<th>Without credentials</th>' : ''}<th>Where</th></tr></thead><tbody>${rows(a, withAnon)}</tbody></table>`
    : `<h3>${title} (0)</h3><p class="note">None found.</p>`;
  return `<h2>Endpoint inventory: live service against spec and code</h2>
<div class="card">
<p>Every endpoint that received a request was compared with what the spec and the code say. <b>${i.checked}</b> endpoints were probed; <b>${i.notChecked}</b> received no request (mutating methods skipped, or declared public). A 404, 405 or 410 means the route is not served.</p>
${table('Served but undocumented', 'Defined in code, absent from every spec, and the running service answers them: shadow endpoints. Document them, put them under review, or remove them. The last column shows what an unauthenticated request got.', i.servedUndocumented, true)}
${table('Documented but not served', 'Listed in a spec or Postman collection, but the running service answered 404, 405 or 410 to every probe: stale documentation, or a route that is not mounted. Clean up the spec or restore the route.', i.documentedNotServed, false)}
${table('In code but not served', 'Found in source, but the running service does not answer them: dead code, a route that is never mounted, or a false candidate from heuristic discovery. Candidates for removal.', i.codeNotServed, false)}
</div>`;
}

function coverageHtml(r: Report): string {
  const c = r.coverage;
  if (!c) return '';
  const li = (a: string[]) => a.map((x) => `<li>${esc(x)}</li>`).join('');
  return `<h2>Endpoint coverage</h2>
<div class="card">
<p><b>${c.discovered}</b> endpoints discovered (${c.bySource.both} in spec and code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only) from ${c.specs.length} spec file(s) and ${c.filesScanned} source files. <b>${c.tested}</b> received requests${c.authReached !== undefined || c.authNotReached ? `: <b>${c.authReached ?? 0}</b> reached the authentication layer (a 401, 403 or 2xx answer) and <b>${c.authNotReached?.length ?? 0}</b> only got answers that say nothing about it (400/422, 404, 5xx or 429)` : ''}; ${c.skipped.mutating} mutating and ${c.skipped.public} public skipped; ${c.skipped.other} not testable with the supplied inputs.</p>
${c.authNotReached?.length ? `<p><b>Authentication not evaluated</b> (fix the request body or parameters, or supply a real id, then run again):</p><table><thead><tr><th>Endpoint</th><th>Statuses seen</th></tr></thead><tbody>${c.authNotReached.map((u) => `<tr><td><code>${esc(u.endpoint)}</code></td><td>${esc(u.statuses.join(', ') || 'none')}</td></tr>`).join('')}</tbody></table>` : ''}
${r.guardCheck && (r.guardCheck.contradictions.length || r.guardCheck.corroborated.length || r.guardCheck.refusedDespiteAnonymous.length) ? `<h3>Source versus service</h3><p>Of the routes found in code, <b>${r.guardCheck.guarded}</b> show a guard near their declaration, <b>${r.guardCheck.anonymous}</b> are marked anonymous and <b>${r.guardCheck.unknown}</b> show nothing (a regular-expression hint, not an analysis).</p>${r.guardCheck.contradictions.length ? `<p><b>Guard declared but not applied</b> (answered 2xx without credentials):</p><table><thead><tr><th>Endpoint</th><th>Guard in code</th><th>Status</th></tr></thead><tbody>${r.guardCheck.contradictions.map((x) => `<tr><td><code>${esc(x.endpoint)}</code></td><td><code>${esc(x.evidence)}</code> at ${esc(x.where)}</td><td>${x.status}</td></tr>`).join('')}</tbody></table>` : ''}${r.guardCheck.corroborated.length ? `<p><b>No guard found in code, and open</b> (the source and the service agree):</p><table><thead><tr><th>Endpoint</th><th>Declared at</th><th>Status</th></tr></thead><tbody>${r.guardCheck.corroborated.map((x) => `<tr><td><code>${esc(x.endpoint)}</code></td><td>${esc(x.where)}</td><td>${x.status}</td></tr>`).join('')}</tbody></table>` : ''}${r.guardCheck.refusedDespiteAnonymous.length ? `<p><b>Marked anonymous in code, but refused</b> (the marker may be out of date):</p><table><thead><tr><th>Endpoint</th><th>Marker</th><th>Status</th></tr></thead><tbody>${r.guardCheck.refusedDespiteAnonymous.map((x) => `<tr><td><code>${esc(x.endpoint)}</code></td><td><code>${esc(x.evidence)}</code> at ${esc(x.where)}</td><td>${x.status}</td></tr>`).join('')}</tbody></table>` : ''}` : ''}
${c.undocumented.length ? `<p><b>Undocumented endpoints</b> (defined in code, absent from every spec):</p><table><thead><tr><th>Endpoint</th><th>Defined at</th></tr></thead><tbody>${c.undocumented.map((u) => `<tr><td><code>${esc(u.endpoint)}</code></td><td>${u.file ? `${esc(u.file)}:${u.line}` : 'route table (no source location)'}</td></tr>`).join('')}</tbody></table>` : ''}
${c.lowConfidenceCandidates ? `<p>${c.lowConfidenceCandidates} further low-confidence candidates were found but not tested (re-run with <code>--heuristic</code>).</p>` : ''}
${c.hints.length ? `<p><b>Prefix hints</b></p><ul class="note">${li(c.hints)}</ul>` : ''}
${c.warnings.length ? `<p><b>Warnings</b></p><ul class="note">${li(c.warnings)}</ul>` : ''}
<p><b>Limitations</b></p><ul class="note">${li(c.limitations)}</ul>
</div>`;
}


const LEAK_TITLES: Record<string, string> = {
  secret: 'Secrets and credentials', 'connection-string': 'Connection strings', 'db-schema': 'Database schema (tables, columns, constraints)', sql: 'SQL statements',
  'internal-package': 'Internal packages and class names', 'stack-trace': 'Stack traces', 'file-path': 'Server file-system paths', 'internal-host': 'Internal hosts and addresses',
  'cloud-resource': 'Cloud resource identifiers', pii: 'Personal data', 'debug-page': 'Debug or framework error pages', version: 'Server and framework versions',
};
function leaksHtml(r: Report): string {
  const l = r.leaks;
  if (!l?.length) return '';
  const order = ['secret', 'connection-string', 'db-schema', 'sql', 'internal-package', 'stack-trace', 'file-path', 'internal-host', 'cloud-resource', 'pii', 'debug-page', 'version'];
  const by = new Map<string, typeof l>();
  for (const x of l) by.set(x.category, [...(by.get(x.category) ?? []), x]);
  const sevCls = (v: string) => (v === 'critical' || v === 'high' ? 'f' : v === 'medium' ? 'w' : 'n');
  const sections = order.filter((c) => by.has(c)).map((c) => {
    const rows = by.get(c)!;
    return `<h3>${esc(LEAK_TITLES[c] ?? c)} <span class="pill">${rows.length}</span></h3><table><thead><tr><th>Severity</th><th>What</th><th>Evidence (masked)</th><th>Endpoint</th><th>Provoked by</th></tr></thead><tbody>${rows.slice(0, 40).map((x) => `<tr><td class="${sevCls(x.severity)}">${esc(x.severity)}</td><td>${esc(x.label)}</td><td><code>${esc(x.evidence)}</code></td><td><code>${esc(x.endpoint)}</code></td><td>${esc(x.scenarioId)}: ${esc(x.probe)} (HTTP ${x.status})</td></tr>`).join('')}</tbody></table>${rows.length > 40 ? `<p class="note">${rows.length - 40} more in the JSON report.</p>` : ''}`;
  }).join('');
  return `<h2>Sensitive information exposed in responses</h2><div class="card"><p><b>${l.length}</b> sensitive detail(s) were found in error responses received during the run. Error bodies must not reveal internal packages, database objects, paths or secrets (CWE-209). Secrets are masked here; the target's own identifiers are shown so they can be located and removed.</p>${sections}</div>`;
}


const SEV_CLS: Record<string, string> = { critical: 'f', high: 'f', medium: 'w', low: 'n' };

function triageHtml(r: Report): string {
  const t = r.triage;
  if (!t?.groups.length) return '';
  const rows = t.groups.map((g) => `<tr><td><b>${esc(g.id)}</b></td><td><span class="sev ${g.severity}">${esc(g.severity)}</span></td><td>${esc(g.scenarioId)} ${esc(g.title)}</td><td>${g.count}</td><td>${esc(g.pattern)}</td><td>${g.commonPrefix ? `<code>${esc(g.commonPrefix)}</code>` : ''}${g.commonFile ? `${g.commonPrefix ? '<br>' : ''}<code>${esc(g.commonFile.file)}</code> (${g.commonFile.count})` : ''}</td></tr>
<tr><td></td><td colspan="5"><details><summary>${g.count} endpoint(s)</summary><p>${g.endpoints.slice(0, 60).map((x) => `<code>${esc(x)}</code>`).join(' ')}${g.endpoints.length > 60 ? ` and ${g.endpoints.length - 60} more` : ''}</p></details></td></tr>`).join('');
  return `<h2>Findings grouped by likely cause</h2><div class="card"><p>${t.findings} failed check(s); <b>${t.grouped}</b> of them behave identically across several endpoints and fall into <b>${t.groups.length}</b> group(s). The usual cause is one missing guard on a shared router or a shared helper, so fix the shared place before the endpoints one by one. A shared path prefix or source file in the last column is a hint, not proof.</p>
<div class="scroll"><table><thead><tr><th>Group</th><th>Severity</th><th>Check</th><th>Endpoints</th><th>Same behaviour</th><th>Shared</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function diffHtml(r: Report): string {
  const d = r.diff;
  if (!d) return '';
  const list = (title: string, items: typeof d.new, cls: string) => (items.length ? `<h3>${esc(title)} <span class="pill">${items.length}</span></h3><table><thead><tr><th>Severity</th><th>Check</th><th>Endpoint</th><th>${cls === 'fixed' ? 'Was' : 'Observed'}</th></tr></thead><tbody>${items.slice(0, 100).map((x) => `<tr><td class="${SEV_CLS[x.severity ?? 'low']}">${esc(x.severity ?? '')}</td><td style="white-space:nowrap">${esc(x.scenarioId)}</td><td><code>${esc(x.endpoint)}</code></td><td>${esc(x.actual)}</td></tr>`).join('')}</tbody></table>${items.length > 100 ? `<p class="note">${items.length - 100} more in the JSON report.</p>` : ''}` : '');
  return `<h2>Changes since the baseline</h2><div class="card"><p>Baseline run: ${esc(localTime(new Date(d.baseline.startedAt)))}, authprobe ${esc(d.baseline.version)}, target <code>${esc(d.baseline.target)}</code>. <b>${d.new.length}</b> new, <b>${d.fixed.length}</b> fixed, <b>${d.persisting}</b> still failing${d.notRetested.length ? `, <b>${d.notRetested.length}</b> not retested this time` : ''}.${d.targetChanged ? ' <b>The target differs from the baseline run.</b>' : ''}</p>
${list('New findings', d.new, 'new')}${list('Fixed since the baseline', d.fixed, 'fixed')}${list('Failed in the baseline, not retested now (skipped, errored or no longer present)', d.notRetested, 'gone')}</div>`;
}

function roleMatrixHtml(r: Report): string {
  const m = r.roleMatrix;
  if (!m) return '';
  const sym = (c: { expected: string; observed: string; status?: number }): { cls: string; text: string; tip: string } => {
    const st = c.status === undefined ? 'no response' : `HTTP ${c.status}`;
    if (c.observed === 'unclear') return { cls: 'SKIP', text: `? ${c.status ?? ''}`.trim(), tip: `${st}: not a clear allow or deny; policy says ${c.expected}` };
    if (c.observed === c.expected) return { cls: 'PASS', text: `${c.observed === 'allow' ? '✓ allowed' : '✓ denied'}`, tip: `${st}: as the policy declares (${c.expected})` };
    if (c.expected === 'deny') return { cls: 'FAIL', text: `✗ ESCALATION ${c.status ?? ''}`.trim(), tip: `${st}: policy denies this role` };
    return { cls: 'ERROR', text: `! refused ${c.status ?? ''}`.trim(), tip: `${st}: policy allows this role (drift, object-level rule or sample id)` };
  };
  const deviating = m.rows.filter((row) => Object.values(row.cells).some((c) => c.observed !== 'unclear' && c.observed !== c.expected));
  const table = (rows: typeof m.rows) => `<div class="scroll"><table class="matrix"><thead><tr><th>Endpoint</th><th title="answer to a request with no credentials">no credentials</th>${m.roles.map((n) => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>
${rows.map((row) => `<tr><th><code>${esc(row.endpoint)}</code></th><td class="m ${row.anonymous === undefined ? 'SKIP' : row.anonymous >= 200 && row.anonymous < 300 ? 'FAIL' : 'PASS'}" title="${row.anonymous === undefined ? 'not probed' : `HTTP ${row.anonymous}`}">${row.anonymous ?? '–'}</td>${m.roles.map((n) => { const c = sym(row.cells[n]); return `<td class="m ${c.cls}" title="${esc(c.tip)}">${esc(c.text)}</td>`; }).join('')}</tr>`).join('\n')}
</tbody></table></div>`;
  const t = m.summary;
  return `<h2>Role access matrix</h2><div class="card"><p>Each role was sent to every non-public endpoint with its own token and the answer compared with the policy you declared. <b>${t.escalations}</b> escalation(s) (a role reached something its policy denies), <b>${t.blocked}</b> refusal(s) where the policy allows access, <b>${t.unclear}</b> unclear answer(s) (400/422, 404/405/410, redirects or server errors say nothing certain about authorization), <b>${t.matches}</b> as declared. Left out: ${m.skipped.public} public, ${m.skipped.mutating} mutating (need <code style="white-space:nowrap">--include-mutating</code>), ${m.skipped.relative} relative duplicates, ${m.skipped.reset} data-reset routes${m.skipped.resetRoutes?.length ? ` (<code>${esc(m.skipped.resetRoutes.join(', '))}</code>; add <code>--include-reset</code> to probe ${m.skipped.resetRoutes.length === 1 ? 'it' : 'them'})` : ''}.</p>
${m.warnings.length ? `<ul class="note">${m.warnings.map((w) => `<li><b>Check this first:</b> ${esc(w)}</li>`).join('')}</ul>` : ''}
${deviating.length ? `<h3>Deviations from the policy <span class="pill">${deviating.length}</span></h3>${table(deviating)}` : '<p>No role deviated from its declared policy on any conclusive answer.</p>'}
<details><summary>Full matrix (${m.rows.length} endpoints x ${m.roles.length} roles)</summary>${table(m.rows)}</details></div>`;
}

function reproHtml(list: Result[]): string {
  const withRepro = list.filter((x) => x.repro);
  if (!withRepro.length) return '';
  return `<details><summary>Reproduce (${Math.min(3, withRepro.length)} of ${withRepro.length})</summary><p class="note">Set <code>VALID_TOKEN</code>, <code>LOW_PRIV_TOKEN</code> and the other variables named below to your own test tokens first (<code>export VALID_TOKEN=...</code>). Tokens the probe forged are described, not printed.</p>${withRepro.slice(0, 3).map((x) => `<p><code>${esc(x.endpoint)}</code></p><pre>${esc(x.repro!)}</pre>`).join('')}${withRepro.length > 3 ? `<p class="note">${withRepro.length - 3} more in the JSON report.</p>` : ''}</details>`;
}

const SEV_ORDER = ['critical', 'high', 'medium', 'low'] as const;
const safeUrl = (u: string) => (/^https?:\/\//.test(u) ? u : '#');

export function toHtml(r: Report): string {
  const s = r.summary;
  const meta = new Map(r.scenarios.map((m) => [m.id, m]));
  const fails = r.results.filter((x) => x.status === 'FAIL');
  const executed = s.pass + s.fail;
  const passRate = executed ? Math.round((s.pass / executed) * 100) : 0;
  const sevCount = Object.fromEntries(SEV_ORDER.map((v) => [v, 0])) as Record<string, number>;
  const byScenario = new Map<string, Result[]>();
  for (const x of fails) {
    byScenario.set(x.scenarioId, [...(byScenario.get(x.scenarioId) ?? []), x]);
  }
  for (const [id, list] of byScenario) for (const x of list) sevCount[x.severity ?? meta.get(id)!.severity] += 1;
  const endpoints = [...new Set(r.results.map((x) => x.endpoint))];
  const ran = new Set(r.results.filter((x) => x.status !== 'SKIP').map((x) => x.scenarioId));
  const scenarioCols = r.scenarios.filter((m) => r.results.some((x) => x.scenarioId === m.id));

  const hasSevere = sevCount.critical + sevCount.high > 0;
  const posture = fails.length === 0
    ? { cls: 'ok', title: 'No findings', text: `All ${executed} executed checks passed. ${s.skip} checks were not applicable or lacked inputs; see coverage below.` }
    : hasSevere
      ? { cls: 'bad', title: 'Action required', text: `${byScenario.size} distinct weakness${byScenario.size === 1 ? '' : 'es'} affecting ${new Set(fails.map((x) => x.endpoint)).size} endpoint(s), including ${sevCount.critical} critical and ${sevCount.high} high severity result(s).` }
      : { cls: 'warn', title: 'Needs attention', text: `${byScenario.size} lower-severity weakness${byScenario.size === 1 ? '' : 'es'} found across ${new Set(fails.map((x) => x.endpoint)).size} endpoint(s).` };

  const bar = (n: number, cls: string) => (n ? `<span class="seg ${cls}" style="flex:${n}" title="${cls}: ${n}"></span>` : '');

  // A check can raise the severity of single results (for example a forged token accepted is critical where the check's default is high): the card shows the worst of its results.
  const topSev = (id: string, list: Result[]) => list.reduce((best, x) => (SEV_ORDER.indexOf(x.severity ?? meta.get(id)!.severity) < SEV_ORDER.indexOf(best) ? (x.severity ?? meta.get(id)!.severity) : best), meta.get(id)!.severity);
  const findings = [...byScenario.entries()]
    .sort((a, b) => SEV_ORDER.indexOf(topSev(a[0], a[1])) - SEV_ORDER.indexOf(topSev(b[0], b[1])) || a[0].localeCompare(b[0]))
    .map(([id, list], i) => {
      const m = { ...meta.get(id)!, severity: topSev(id, list) };
      const rows = list.map((x) => `<tr><td><code>${esc(x.endpoint)}</code></td><td>${esc(x.evidence?.note ?? '')}</td><td>${esc(x.actual)}</td></tr>`).join('');
      const refs = m.references.map((u) => `<a href="${esc(safeUrl(u))}" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\//, ''))}</a>`).join(' · ');
      return `<article class="finding ${m.severity}">
  <header><span class="sev ${m.severity}">${esc(m.severity)}</span><h3>F-${String(i + 1).padStart(2, '0')} · ${esc(m.title)}</h3><span class="fid">${esc(m.id)}</span></header>
  <p class="tags">${[...m.cwe, ...m.owasp].map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</p>
  <p>${esc(m.description)}</p>
  <table class="evidence"><thead><tr><th>Affected endpoint</th><th>Probe</th><th>Observed</th></tr></thead><tbody>${rows}</tbody></table>
  ${reproHtml(list)}
  <div class="fix"><b>Recommended fix</b><p>${esc(m.remediation)}</p></div>
  <p class="refs">${refs}</p>
</article>`;
    }).join('\n') || '<p class="empty">No failed checks. Nothing to remediate.</p>';

  const cell = (ep: string, id: string) => {
    const rs = r.results.filter((x) => x.endpoint === ep && x.scenarioId === id);
    const st = rs.some((x) => x.status === 'FAIL') ? 'FAIL' : rs.some((x) => x.status === 'ERROR') ? 'ERROR' : rs.some((x) => x.status === 'PASS') ? 'PASS' : 'SKIP';
    const sym = { PASS: '✓', FAIL: '✗', ERROR: '!', SKIP: '–' }[st];
    const why = rs.find((x) => x.status === st)?.actual ?? '';
    return `<td class="m ${st}" title="${esc(`${id} ${st}${why ? ': ' + why : ''}`)}">${sym}</td>`;
  };
  const matrix = `<div class="scroll"><table class="matrix"><thead><tr><th>Endpoint</th>${scenarioCols.map((m) => `<th title="${esc(m.title)}">${esc(m.id.replace('AUTH-', 'A').replace('AUTHZ-', 'Z'))}</th>`).join('')}</tr></thead><tbody>
${endpoints.map((ep) => `<tr><th><code>${esc(ep)}</code></th>${scenarioCols.map((m) => cell(ep, m.id)).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p class="legend"><span class="m PASS">✓</span> passed <span class="m FAIL">✗</span> failed <span class="m ERROR">!</span> error <span class="m SKIP">–</span> not applicable / missing input. Hover a cell for details.</p>`;

  const scenarioList = scenarioCols.map((m) => `<tr><td><b>${esc(m.id)}</b></td><td>${esc(m.title)}</td><td><span class="sev ${m.severity}">${esc(m.severity)}</span></td><td>${ran.has(m.id) ? 'executed' : 'not executed (inputs missing)'}</td><td>${esc([...m.cwe, ...m.owasp].join(', '))}</td></tr>`).join('');
  const all = r.results.map((x) => `<tr class="${x.status}"><td>${esc(x.scenarioId)}</td><td><code>${esc(x.endpoint)}</code></td><td>${x.status}</td><td>${esc(x.expected)}</td><td>${esc(x.actual)}</td></tr>`).join('\n');
  const started = new Date(r.startedAt), finished = new Date(r.finishedAt);

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>API Authentication &amp; Authorization Assessment - ${esc(r.target)}</title>
<style>.pill{display:inline-block;background:#eee;border-radius:10px;padding:0 8px;font-size:12px;font-weight:600}td.f{color:#b00020;font-weight:600}td.w{color:#9a6700;font-weight:600}td.n{color:#555}
:root{--ink:#16202a;--mut:#5b6773;--line:#dde3ea;--bg:#f5f7fa;--card:#fff;--crit:#8f1d2c;--high:#c8402b;--med:#c98a10;--low:#2f6fa5;--ok:#1d7a4b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:1040px;margin:0 auto;padding:0 24px 56px}
.hero{background:linear-gradient(135deg,#10253d,#1d4468);color:#fff;padding:36px 0 32px}.hero .wrap{padding-bottom:0}
.hero h1{margin:0 0 6px;font-size:26px;letter-spacing:-.2px}.hero p{margin:2px 0;color:#c9d6e4}.hero code{color:#fff;background:rgba(255,255,255,.12);padding:1px 6px;border-radius:4px}
h2{margin:36px 0 12px;font-size:19px;border-bottom:2px solid var(--line);padding-bottom:6px}h3{margin:0;font-size:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px 20px}
.posture{display:flex;gap:18px;align-items:center;margin-top:-26px}.posture .badge{font-weight:700;padding:8px 16px;border-radius:8px;color:#fff;white-space:nowrap}
.posture.ok .badge{background:var(--ok)}.posture.warn .badge{background:var(--med)}.posture.bad .badge{background:var(--crit)}.posture p{margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:14px}.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.stat b{display:block;font-size:26px;line-height:1.1}.stat span{color:var(--mut);font-size:12px;text-transform:uppercase;letter-spacing:.4px}
.stat.critical b{color:var(--crit)}.stat.high b{color:var(--high)}.stat.medium b{color:var(--med)}.stat.low b{color:var(--low)}
.bar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--line);margin:10px 0 4px}.seg.PASS{background:var(--ok)}.seg.FAIL{background:var(--crit)}.seg.SKIP{background:#aab4bf}.seg.ERROR{background:var(--med)}
.sev{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#fff;padding:2px 8px;border-radius:999px}
.sev.critical{background:var(--crit)}.sev.high{background:var(--high)}.sev.medium{background:var(--med)}.sev.low{background:var(--low)}
.finding{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--low);border-radius:10px;padding:16px 20px;margin:14px 0;page-break-inside:avoid}
.finding.critical{border-left-color:var(--crit)}.finding.high{border-left-color:var(--high)}.finding.medium{border-left-color:var(--med)}
.finding header{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.finding .fid{margin-left:auto;color:var(--mut);font-size:12px}
.chip{display:inline-block;background:#eef2f6;border:1px solid var(--line);border-radius:4px;font-size:12px;padding:1px 7px;margin:0 6px 4px 0;color:#34424f}.tags{margin:8px 0 0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top;font-size:13px}th{background:#eef2f6}
.fix{background:#eef7f1;border:1px solid #cfe6d8;border-radius:8px;padding:8px 14px;margin-top:12px}.fix p{margin:4px 0 0}.refs{font-size:12px;color:var(--mut);margin-bottom:0}.refs a{color:var(--low)}
.matrix th:first-child{min-width:240px}.matrix td.m,.m{text-align:center;font-weight:700;width:38px}.scroll{overflow-x:auto}
.m.PASS{background:#e3f3ea;color:var(--ok)}.m.FAIL{background:#fbe3e6;color:var(--crit)}.m.ERROR{background:#fdf0d2;color:var(--med)}.m.SKIP{background:#f1f3f5;color:#8a96a3}
.legend{font-size:12px;color:var(--mut)}.legend .m{display:inline-block;padding:0 8px;border-radius:4px;margin-left:8px}
tr.PASS td:nth-child(3){color:var(--ok)}tr.FAIL td:nth-child(3){color:var(--crit);font-weight:700}
details{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 16px}summary{cursor:pointer;font-weight:600}
.note li{margin:4px 0}pre{background:#10253d;color:#e6eef7;border-radius:8px;padding:10px 12px;overflow-x:auto;font-size:12px;white-space:pre}.foot{margin-top:40px;color:var(--mut);font-size:12px;border-top:1px solid var(--line);padding-top:12px}
@media print{body{background:#fff}.hero{background:#10253d!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}details{display:block}.seg,.sev,.m,.badge{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="hero"><div class="wrap"><h1>API Authentication &amp; Authorization Assessment</h1>
<p>Target <code>${esc(r.target)}</code></p>
<p>${esc(localTime(started))} · duration ${Math.max(0, Math.round((finished.getTime() - started.getTime()) / 1000))}s · ${esc(r.tool.name)} ${esc(r.tool.version)}</p></div></div>
<div class="wrap">
<section class="card posture ${posture.cls}"><span class="badge">${esc(posture.title)}</span><p>${esc(posture.text)}</p></section>
<div class="grid">
<div class="stat critical"><b>${sevCount.critical}</b><span>Critical</span></div><div class="stat high"><b>${sevCount.high}</b><span>High</span></div>
<div class="stat medium"><b>${sevCount.medium}</b><span>Medium</span></div><div class="stat low"><b>${sevCount.low}</b><span>Low</span></div>
<div class="stat"><b>${endpoints.length}</b><span>Endpoints</span></div><div class="stat"><b>${passRate}%</b><span>Pass rate (executed)</span></div></div>
<div class="bar" role="img" aria-label="Outcome distribution">${bar(s.pass, 'PASS')}${bar(s.fail, 'FAIL')}${bar(s.error, 'ERROR')}${bar(s.skip, 'SKIP')}</div>
<p class="legend">${s.total} checks: ${s.pass} passed · ${s.fail} failed · ${s.error} errors · ${s.skip} skipped</p>

${leaksHtml(r)}
${coverageHtml(r)}
${inventoryHtml(r)}
${roleMatrixHtml(r)}
${diffHtml(r)}
${triageHtml(r)}
<h2>Findings</h2>
${findings}

<h2>Coverage matrix</h2>
${matrix}

<h2>Checks performed</h2>
<div class="scroll"><table><thead><tr><th>ID</th><th>Check</th><th>Severity</th><th>Status</th><th>Mapping</th></tr></thead><tbody>${scenarioList}</tbody></table></div>

<h2>Scope, method and limitations</h2>
<ul class="note">
<li>Black-box checks that replay standards-based attack patterns (OWASP API Security Top 10 2023, RFC 6750, RFC 8725, CWE) and compare the HTTP response to the expected secure behaviour.</li>
<li>Safe by default: only read-only methods were probed unless mutating methods were explicitly enabled; credentials were supplied through the environment and are redacted from this report.</li>
<li>Results are signals, not proof of exploitability. A passed check does not guarantee the absence of weaknesses, and skipped checks were not evaluated.</li>
<li>This report is not a substitute for a full penetration test or code review.</li>
</ul>

<h2>Appendix: all results</h2>
<details><summary>${r.results.length} individual results</summary><div class="scroll"><table><thead><tr><th>Check</th><th>Endpoint</th><th>Status</th><th>Expected</th><th>Observed</th></tr></thead><tbody>
${all}
</tbody></table></div></details>
<p class="foot">Generated by ${esc(r.tool.name)} ${esc(r.tool.version)} · open source, Apache-2.0 · Finished ${esc(localTime(finished))}</p>
</div></body></html>`;
}
