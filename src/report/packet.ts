import type { Report, Result, ScenarioMeta, Severity } from '../types.js';

const ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];
const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/** SKIP results grouped by scenario and reason, biggest first. Endpoint names and numbers are blanked so equal reasons group together. */
export function skipReasons(r: Report): Array<{ scenarioId: string; reason: string; count: number }> {
  const m = new Map<string, { scenarioId: string; reason: string; count: number }>();
  for (const x of r.results) {
    if (x.status !== 'SKIP') continue;
    const reason = (x.actual || 'no reason recorded').replace(/\s+/g, ' ').replace(/\b\d+\b/g, '#').slice(0, 140);
    const k = `${x.scenarioId}|${reason}`; const e = m.get(k);
    if (e) e.count++; else m.set(k, { scenarioId: x.scenarioId, reason, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

/**
 * One self-contained Markdown file for a human reviewer (security team, auditor, maintainer): what was tested, what was
 * not, every finding with the request that shows it and the fix, and the questions a reviewer should still answer.
 * Built from the report only, so it carries no more than report.json does; the CLI redacts it like every other output.
 */
export function toPacket(r: Report): string {
  const meta = new Map<string, ScenarioMeta>(r.scenarios.map((s) => [s.id, s]));
  const fails = r.results.filter((x) => x.status === 'FAIL');
  const errors = r.results.filter((x) => x.status === 'ERROR');
  const sev = (x: Result): Severity => x.severity ?? meta.get(x.scenarioId)?.severity ?? 'medium';
  const L: string[] = [];
  const c = r.coverage;

  L.push(`# authprobe review packet`, '');
  L.push(`- Target: ${r.target}`, `- Run: ${r.startedAt} to ${r.finishedAt}`, `- Tool: ${r.tool.name} ${r.tool.version}`);
  L.push(`- Result: ${r.summary.total} checks - ${r.summary.pass} pass, ${r.summary.fail} fail, ${r.summary.skip} skip, ${r.summary.error} error`, '');

  L.push('## 1. What this run covers', '');
  if (c) {
    L.push(`- Endpoints discovered: ${c.discovered}; tested: ${c.tested}.`);
    L.push(`- Sources: ${c.bySource.both} in both spec and code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only.`);
    if (c.authReached !== undefined) L.push(`- Authentication was actually evaluated (a 401/403 or a 2xx came back) on ${c.authReached} of ${c.tested} tested endpoints.`);
    L.push(`- Not tested: ${c.skipped.public} public, ${c.skipped.mutating} write endpoints left out, ${c.skipped.other} other.`);
    if (c.authNotReached?.length) L.push(`- **Auth not evaluated** (only 400/404/5xx answers) on ${c.authNotReached.length} endpoint(s): ${c.authNotReached.slice(0, 15).map((x) => `\`${x.endpoint}\``).join(', ')}${c.authNotReached.length > 15 ? ', ...' : ''}. These are not proven safe.`);
    for (const w of c.warnings) L.push(`- Warning: ${w}`);
  } else L.push('- No coverage information was recorded.');
  if (r.rateLimited) L.push(`- ${r.rateLimited} probe(s) were rate limited and are reported as SKIP.`);
  if (r.csrfBlocked) L.push(`- ${r.csrfBlocked} write probe(s) were stopped by CSRF protection before authentication was evaluated.`);
  L.push('');

  L.push('## 2. Findings', '');
  if (!fails.length) L.push('No failing checks.', '');
  for (const s of ORDER) {
    const list = fails.filter((x) => sev(x) === s);
    if (!list.length) continue;
    L.push(`### ${s[0].toUpperCase() + s.slice(1)} (${list.length})`, '');
    L.push('| Rule | Endpoint | Expected | Observed | Source |', '|---|---|---|---|---|');
    for (const x of list.slice(0, 200)) L.push(`| ${x.scenarioId} | \`${esc(x.endpoint)}\` | ${esc(x.expected)} | ${esc(x.actual)} | ${x.location ? `${x.location.file}:${x.location.line}` : ''} |`);
    if (list.length > 200) L.push(`| | ${list.length - 200} more in report.json | | | |`);
    L.push('');
  }
  const ruleIds = [...new Set(fails.map((x) => x.scenarioId))];
  if (ruleIds.length) {
    L.push('### How to fix, by rule', '');
    for (const id of ruleIds) { const m = meta.get(id); if (m) L.push(`- **${id} ${m.title}** (${[...m.cwe, ...m.owasp].join(', ')}): ${m.remediation}`); }
    L.push('');
  }
  const repros = fails.filter((x) => x.repro).sort((a, b) => ORDER.indexOf(sev(a)) - ORDER.indexOf(sev(b))).slice(0, 5);
  if (repros.length) {
    L.push('### Reproduce the top findings', '', 'Credentials appear as placeholders; export your own before running.', '');
    for (const x of repros) L.push(`${x.scenarioId} ${x.endpoint}`, '```', x.repro!, '```');
    L.push('');
  }

  if (r.triage?.groups.length) {
    L.push('## 3. Shared causes', '', 'Findings that share a pattern usually have one fix:', '');
    for (const g of r.triage.groups.slice(0, 15)) L.push(`- ${g.scenarioId}: ${g.count} endpoints - ${g.pattern}${g.commonPrefix ? ` (under \`${g.commonPrefix}\`)` : ''}${g.commonFile ? ` (mostly \`${g.commonFile.file}\`)` : ''}`);
    L.push('');
  }

  if (r.guardCheck) {
    const g = r.guardCheck;
    L.push('## 4. Source versus service', '', `Guard markers found near ${g.guarded} route(s), an anonymous marker near ${g.anonymous}, nothing near ${g.unknown}. This is a text match on the route's own decorators and signature; it does not see class-level, group-level or global middleware.`, '');
    for (const x of g.contradictions) L.push(`- Declared guard, answered 2xx without credentials: \`${x.endpoint}\` (${x.where}; ${x.evidence})`);
    for (const x of g.corroborated.slice(0, 20)) L.push(`- No guard in code and open at runtime: \`${x.endpoint}\` (${x.where})`);
    for (const x of g.refusedDespiteAnonymous) L.push(`- Marked anonymous but refused: \`${x.endpoint}\` (${x.where})`);
    L.push('');
  }

  if (r.roleMatrix) {
    const m = r.roleMatrix; const rows = m.rows;
    L.push('## 5. Roles', '', `${m.roles.length} role(s) over ${rows.length} endpoint(s): ${m.summary.escalations} escalation(s), ${m.summary.blocked} refused where the policy allows, ${m.summary.unclear} unclear, ${m.summary.matches} as declared.`, '');
    for (const w of m.warnings) L.push(`- ${w}`);
    L.push('');
  }

  if (errors.length) {
    L.push('## 6. Checks that could not decide', '', 'An ERROR means the request did not reach the authentication layer or the check failed to run. Fix the request (body, query, headers) and rerun; do not count these as passes.', '');
    for (const x of errors.slice(0, 30)) L.push(`- ${x.scenarioId} \`${x.endpoint}\`: ${x.actual}`);
    if (errors.length > 30) L.push(`- ... ${errors.length - 30} more in report.json`);
    L.push('');
  }

  const sk = skipReasons(r);
  if (sk.length) {
    L.push('## 7. Why checks were skipped', '', `${r.summary.skip} check(s) did not run or could not decide. A skip is not a pass; the main reasons:`, '', '| Rule | Checks | Reason |', '|---|---|---|');
    for (const s of sk.slice(0, 15)) L.push(`| ${s.scenarioId} | ${s.count} | ${esc(s.reason)} |`);
    L.push('');
  }

  if (r.created?.length) {
    L.push('## 8. Records this run created', '', `Run id \`${r.runId ?? ''}\` (sent as the X-Authprobe-Run header on every request). These POSTs were answered 2xx with an id or Location; delete them from the test data:`, '');
    for (const c of r.created.slice(0, 100)) L.push(`- ${c.request} -> HTTP ${c.status}${c.id ? `, id ${c.id}` : ''}${c.location ? `, ${c.location}` : ''}`);
    if (r.created.length > 100) L.push(`- ... ${r.created.length - 100} more in report.json`);
    L.push('');
  }

  if (r.leaks?.length) {
    L.push('## 9. Sensitive details seen in responses', '');
    for (const l of r.leaks.slice(0, 20)) L.push(`- ${l.severity}: ${l.label} (${l.category}) on \`${l.endpoint}\` via ${l.probe}`);
    L.push('');
  }

  L.push('## Reviewer checklist', '',
    '- [ ] Every endpoint that should need authentication appears in section 1 as tested, with authentication evaluated.',
    '- [ ] Every finding above has an owner and a fix, or a written reason it is accepted.',
    '- [ ] Public endpoints were intentionally public (sign-in, health, docs), not forgotten.',
    '- [ ] Roles in section 5 match the real permission model, and each escalation is explained.',
    '- [ ] The run used the target and credentials the reviewer expects, and nothing was run against production without approval.', '',
    '## Limits of this evidence', '',
    'A pass means the tested requests were refused or allowed as expected, not that the endpoint is safe. authprobe does not read business logic, does not see authorization done deep inside a handler for data it did not request, and tests only what it discovered. Findings are evidence for a reviewer, not a verdict.', '');
  return L.join('\n');
}
