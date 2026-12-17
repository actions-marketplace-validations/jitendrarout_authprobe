/**
 * Route dumps: the exact route table a running framework holds, printed by the framework itself. Far more precise than reading source:
 * mount prefixes are already applied, nothing is guessed. `--endpoints <file>` accepts any of these as they are.
 *   - Fastify:  app.printRoutes()                       (tree with box-drawing characters; Fastify 4 and 5)
 *   - Express:  JSON from the express-list-endpoints package (nested routers, params)
 *   - Flask:    `flask routes`                          (Endpoint / Methods / Rule table)
 * Anything else is read as plain "METHOD /path" lines.
 */

const BODY_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const AUTO_METHODS = new Set(['HEAD', 'OPTIONS']);

/** Framework path syntax to the {param} templates the rest of the tool uses. */
export function templatePath(p: string): string {
  return p
    .replace(/<(?:[\w.]+:)?(\w+)>/g, '{$1}')           // flask <int:id>  <path:name> (before the ":" rules below)
    .replace(/:([A-Za-z_]\w*)\([^)]*\)\??/g, '{$1}')   // :id(\d+)  :id(\d+)?
    .replace(/:([A-Za-z_]\w*)\??/g, '{$1}')            // :id  :id?
    .replace(/\*\w*/g, '{path}')                        // wildcard (express 4 "*", express 5 "*splat", fastify "*")
    .replace(/\/{2,}/g, '/');
}

/** One line per method; HEAD and OPTIONS are implied by GET and by the framework, and a route bound to every method means the usual five. */
function lines(methods: string[], path: string): string[] {
  let m = [...new Set(methods.map((x) => x.toUpperCase().trim()).filter(Boolean))];
  if (m.length > 10) m = BODY_METHODS;
  m = m.filter((x) => !AUTO_METHODS.has(x) || m.length === 1);
  if (m.includes('GET')) m = m.filter((x) => x !== 'HEAD');
  const t = templatePath(path.startsWith('/') ? path : `/${path}`);
  return m.map((x) => `${x} ${t}`);
}

/** Fastify printRoutes(): each node holds a path fragment; a route is the concatenation of the fragments from the root down to a node that lists methods. */
export function fromFastifyTree(text: string): string[] {
  const out: string[] = []; const stack: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^([ │]*)[├└]── (.*)$/.exec(raw);
    if (!m) continue;
    const depth = m[1].length / 4;
    const mm = /^(.*?)\s*\(([A-Z, ]+)\)\s*$/.exec(m[2]);
    const frag = mm ? mm[1] : m[2].trim();
    stack.length = depth; stack[depth] = frag;
    if (mm) out.push(...lines(mm[2].split(','), stack.join('')));
  }
  return out;
}

/** express-list-endpoints output: [{ path, methods: [...] }, ...]. */
export function fromExpressList(doc: unknown): string[] {
  const out: string[] = [];
  for (const r of doc as Array<{ path?: unknown; methods?: unknown }>) {
    if (typeof r?.path === 'string' && Array.isArray(r.methods)) out.push(...lines(r.methods as string[], r.path));
  }
  return out;
}

/** `flask routes`: columns are located from the header, because the Methods column contains spaces ("GET, PUT"). */
export function fromFlaskTable(text: string): string[] {
  const rows = text.split(/\r?\n/);
  const head = rows.findIndex((l) => /^\s*Endpoint\s+Methods\s+Rule\s*$/.test(l));
  if (head < 0) return [];
  const mi = rows[head].indexOf('Methods'); const ri = rows[head].indexOf('Rule');
  const out: string[] = [];
  for (const l of rows.slice(head + 1)) {
    if (!l.trim() || /^-+\s/.test(l.trim())) continue;
    const methods = l.slice(mi, ri).trim(); const rule = l.slice(ri).trim();
    if (methods && rule.startsWith('/')) out.push(...lines(methods.split(','), rule));
  }
  return out;
}

/** Recognise a route dump and return "METHOD /path" lines, or null when the text is not one (so plain lists are read as before). */
export function parseRouteDump(text: string): string[] | null {
  const t = text.trim();
  if (t.startsWith('[')) {
    try {
      const doc = JSON.parse(t);
      if (Array.isArray(doc) && doc.length && doc.every((r) => r && typeof r === 'object' && typeof r.path === 'string' && Array.isArray(r.methods))) return [...new Set(fromExpressList(doc))];
    } catch { /* not JSON */ }
    return null;
  }
  if (/^[ │]*[├└]── /m.test(text)) return [...new Set(fromFastifyTree(text))];
  if (/^\s*Endpoint\s+Methods\s+Rule\s*$/m.test(text)) return [...new Set(fromFlaskTable(text))];
  return null;
}
