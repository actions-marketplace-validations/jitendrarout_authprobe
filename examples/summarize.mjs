// Builds examples/reports/SUMMARY.md and index.html from the per-sample report.json files.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const PLANTED = {
  express: [['AUTHZ-003', 'AUTHZ-004'], 'client allow-list not enforced'], flask: [['AUTH-007','AUTH-017'], 'expired token accepted'], fastapi: [null, 'none (only the shared /api/shadow gap)'],
  nestjs: [['AUTH-014','CORS-001'], 'CORS reflects any Origin with credentials'], 'java-spring': ['LEAK-002', 'JWT-library exception with package, class and stack frames returned in 401 bodies'],
  'ruby-sinatra': [['AUTH-011','SPOOF-001'], 'trusts X-Forwarded-For to skip auth'], 'php-laravel': ['AUTH-002', 'any auth scheme word accepted'],
  go: ['AUTH-008', 'token accepted in URL query'], php: ['AUTH-003', 'unsigned (alg:none) token accepted'], rust: [null, 'none (only the shared /api/shadow gap)'],
};
const rows = []; const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const [name, [scn, desc]] of Object.entries(PLANTED)) {
  const f = join(here, 'reports', name, 'report.json'); if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f, 'utf8')); const fails = r.results.filter((x) => x.status === 'FAIL');
  const byEp = {}; for (const x of fails) (byEp[x.endpoint] ??= new Set()).add(x.scenarioId);
  const shadow = fails.some((x) => x.endpoint === 'GET /api/shadow' && x.scenarioId === 'AUTH-001');
  const want = scn ? [].concat(scn) : []; const planted = want.length ? want.every((w) => fails.some((x) => x.scenarioId === w && x.endpoint !== 'GET /api/shadow')) : true;
  const INCIDENTAL = new Set(['AUTH-006','HDR-001','LEAK-001','LEAK-002','CACHE-001','RATE-001','MASS-001','RESP-001','AUTH-015','AUTH-016','AUTH-018','AUTH-019','AUTH-021','AUTH-024','VERB-001','INJ-001']);
  const other = Object.entries(byEp).filter(([ep, ids]) => ep !== 'GET /api/shadow' && [...ids].some((i) => !want.includes(i)));
  const incidental = new Set(other.flatMap(([, ids]) => [...ids]).filter((i) => !want.includes(i)));
  const unexpected = other.filter(([, ids]) => [...ids].some((i) => !want.includes(i) && !INCIDENTAL.has(i)));
  rows.push({ name, desc, scn, summary: r.summary, endpoints: r.coverage.discovered, tested: r.coverage.tested, shadow, planted, unexpected: unexpected.length, incidental: [...incidental].sort().join(', '), fails: Object.keys(byEp).length });
}
const ok = (b) => (b ? 'found' : 'MISSED');
let md = '# authprobe: live run against the sample APIs\n\n| Sample | Endpoints (tested) | Checks | Pass | Fail | Skip | Error | Open endpoint /api/shadow | Planted weakness | Detected | Unexpected findings | Incidental (unplanted) findings |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
for (const r of rows) md += `| ${r.name} | ${r.endpoints} (${r.tested}) | ${r.summary.total} | ${r.summary.pass} | ${r.summary.fail} | ${r.summary.skip} | ${r.summary.error} | ${ok(r.shadow)} | ${r.desc}${r.scn ? ` (${[].concat(r.scn).join('/')})` : ''} | ${ok(r.planted)} | ${r.unexpected} | ${r.incidental || 'none'} |\n`;
writeFileSync(join(here, 'reports/SUMMARY.md'), md);
const html = `<!doctype html><meta charset="utf-8"><title>authprobe sample runs</title><style>body{font:15px system-ui;margin:2rem auto;max-width:1100px;color:#1a1a1a}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d6d6d6;padding:6px 10px;text-align:left}th{background:#f4f4f4}.f{color:#b00020;font-weight:600}.p{color:#16794c;font-weight:600}</style><h1>authprobe: live run against the sample APIs</h1><p>Each API has an open <code>/api/shadow</code> endpoint and (for four of six) one planted weakness. Each full report is embedded below the table (single self-contained file).</p><table><tr><th>Sample</th><th>Endpoints (tested)</th><th>Pass</th><th>Fail</th><th>Skip</th><th>Error</th><th>/api/shadow</th><th>Planted weakness</th><th>Detected</th><th>Unexpected</th></tr>${rows.map((r) => `<tr><td><a href="#${r.name}">${r.name}</a></td><td>${r.endpoints} (${r.tested})</td><td>${r.summary.pass}</td><td class="f">${r.summary.fail}</td><td>${r.summary.skip}</td><td>${r.summary.error}</td><td class="${r.shadow ? 'p' : 'f'}">${ok(r.shadow)}</td><td>${esc(r.desc)}${r.scn ? ` (${[].concat(r.scn).join('/')})` : ''}</td><td class="${r.planted ? 'p' : 'f'}">${ok(r.planted)}</td><td>${r.unexpected}</td></tr>`).join('')}</table>${rows.map((r) => `<h2 id="${r.name}">${r.name}: full report</h2><iframe style="width:100%;height:900px;border:1px solid #d6d6d6" srcdoc="${readFileSync(join(here, 'reports', r.name, 'report.html'), 'utf8').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`).join('')}`;
writeFileSync(join(here, 'reports/index.html'), html);
console.log(md);
