/**
 * Request preparation helpers: turn a validation failure (HTTP 400/422 body) into a corrected request body,
 * generate values that satisfy simple regex patterns, and convert bodies between media types.
 * Pure functions, no I/O.
 */

// ---------- regex pattern -> sample string ----------
export function samplePattern(src: string): string | null {
  let i = 0;
  const peek = () => src[i];
  const alt = (): string => { const first = seq(); while (peek() === '|') { i++; seq(); } return first; };
  const seq = (): string => { let out = ''; while (i < src.length && peek() !== '|' && peek() !== ')') out += atomQ(); return out; };
  const num = (): number => { let n = ''; while (/\d/.test(peek() ?? '')) n += src[i++]; return n ? parseInt(n, 10) : 0; };
  const atomQ = (): string => {
    const a = atom(); let n = 1;
    const q = peek();
    if (q === '*' || q === '?') { i++; n = 0; }
    else if (q === '+') { i++; n = 1; }
    else if (q === '{') { i++; n = num(); if (peek() === ',') { i++; num(); } if (peek() === '}') i++; }
    if (peek() === '?' || peek() === '+') i++; // lazy / possessive
    return a.repeat(n);
  };
  const escape = (c: string): string => ({ d: '1', w: 'a', s: ' ', D: 'a', W: '-', S: 'a', b: '', B: '', n: '\n', t: '\t' } as Record<string, string>)[c] ?? c;
  const atom = (): string => {
    const c = src[i++];
    if (c === '(') {
      let look = false;
      if (peek() === '?') { i++; if (peek() === ':') i++; else if (peek() === '<' && src[i + 1] !== '=' && src[i + 1] !== '!') { while (src[i] !== '>' && i < src.length) i++; i++; } else look = true; if (look) i++; }
      const inner = alt(); if (peek() === ')') i++;
      return look ? '' : inner;
    }
    if (c === '[') {
      let neg = false; if (peek() === '^') { neg = true; i++; }
      const chars: string[] = []; let first = true;
      while (i < src.length && (peek() !== ']' || first)) {
        first = false; let ch = src[i++];
        if (ch === '\\') { const e = src[i++]; if (e === 'd') { chars.push('1'); continue; } if (e === 'w') { chars.push('a'); continue; } if (e === 's') { chars.push(' '); continue; } ch = escape(e); }
        if (peek() === '-' && src[i + 1] !== ']' && i + 1 < src.length) { i += 2; }
        chars.push(ch);
      }
      i++;
      if (neg) return ['a', 'A', '0', '_'].find((x) => !chars.includes(x)) ?? 'a';
      return chars[0] ?? '';
    }
    if (c === '\\') return escape(src[i++] ?? '');
    if (c === '.') return 'a';
    if (c === '^' || c === '$') return '';
    return c;
  };
  try {
    const s = alt();
    return i >= src.length ? s : null;
  } catch { return null; }
}

// ---------- validation error parsing ----------
export interface FieldError { field: string; message: string; code?: string }

const asStr = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v));

export function cleanField(raw: string): string {
  let f = raw.replace(/\[(\d+)\]/g, '.$1').replace(/^\$\.?/, '').trim();
  let parts = f.split('.').filter(Boolean);
  const argIdx = parts.findIndex((p) => /^arg\d+$/.test(p));
  if (argIdx >= 0) parts = parts.slice(argIdx + 1);
  while (parts.length > 1 && /^(body|request|payload|data|json)$/i.test(parts[0])) parts = parts.slice(1);
  return parts.join('.');
}

export function parseValidationErrors(text: string): FieldError[] {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return fromPlain(text); }
  const out: FieldError[] = [];
  const add = (field: string, message: string, code?: string) => { const f = cleanField(field); if (f) out.push({ field: f, message, code }); };
  const walkList = (arr: unknown[]) => {
    for (const it of arr) {
      if (typeof it === 'string') { const m = /^["']?([\w.[\]]+)["']?\s+(.*)$/.exec(it); if (m) add(m[1], m[2]); continue; }
      if (!it || typeof it !== 'object') continue;
      const o = it as Record<string, unknown>;
      const loc = Array.isArray(o.loc) ? (o.loc as unknown[]).filter((x) => typeof x === 'string' || typeof x === 'number').join('.') : undefined;
      const field = asStr(o.field ?? o.fieldName ?? o.property ?? o.path ?? o.propertyPath ?? o.name ?? o.param ?? o.pointer ?? loc);
      const msg = asStr(o.defaultMessage ?? o.message ?? o.msg ?? o.reason ?? o.detail ?? o.error) + (o.ctx ? ' ' + JSON.stringify(o.ctx) : '');
      if (field) add(field.replace(/^#?\/?/, '').replace(/\//g, '.'), msg, asStr(o.code ?? o.type));
    }
  };
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) { walkList(v); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    for (const k of ['errors', 'fieldErrors', 'violations', 'parameterViolations', 'details', 'detail', 'invalid-params', 'invalidParams', 'validationErrors', 'issues', 'message']) {
      const x = o[k];
      if (Array.isArray(x)) walkList(x);
      else if (x && typeof x === 'object') {
        for (const [fk, fv] of Object.entries(x as Record<string, unknown>)) {
          if (Array.isArray(fv)) for (const m of fv) add(fk, asStr(m));
          else if (typeof fv === 'string') add(fk, fv);
          else if (fv && typeof fv === 'object') visit(fv);
        }
      } else if (typeof x === 'string' && k === 'message') { for (const e of fromPlain(x)) out.push(e); }
    }
    // DRF style: { "name": ["This field is required."] }
    if (!out.length) for (const [fk, fv] of Object.entries(o)) {
      if (Array.isArray(fv) && fv.every((m) => typeof m === 'string')) for (const m of fv as string[]) add(fk, m);
    }
  };
  visit(j);
  // de-duplicate
  const seen = new Set<string>();
  return out.filter((e) => { const k = e.field + '|' + e.message; if (seen.has(k)) return false; seen.add(k); return true; });
}

function fromPlain(text: string): FieldError[] {
  const out: FieldError[] = [];
  for (const m of text.matchAll(/["']?([A-Za-z_][\w.]*)["']?\s+(?:is required|is missing|must (?:not )?be [^.\n]*|cannot be [^.\n]*|should [^.\n]*|may not be [^.\n]*)/gi)) out.push({ field: m[1], message: m[0] });
  return out;
}

/** Required request headers named in an error message ("Required request header 'X-Tenant' ... is not present"). */
export function headerHints(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?:required\s+)?request header\s+['"]([\w-]+)['"]/gi)) out.add(m[1]);
  for (const m of text.matchAll(/missing(?: required)?(?: request)? header[: ]+['"]?([\w-]+)['"]?/gi)) out.add(m[1]);
  for (const m of text.matchAll(/['"]?([A-Za-z][\w]*(?:-[\w]+)+)['"]?\s+header\s+is\s+(?:required|missing)/gi)) out.add(m[1]);
  return [...out];
}

// ---------- values ----------
const nameLike = (field: string): unknown => {
  const n = field.split('.').pop()!.toLowerCase();
  if (/e-?mail/.test(n)) return 'authprobe@example.com';
  if (/uuid|guid/.test(n)) return '00000000-0000-4000-8000-000000000000';
  if (/url|uri|link|website/.test(n)) return 'https://example.com';
  if (/phone|mobile/.test(n)) return '+15555550100';
  if (/(^|_)(date|dob|birth)/.test(n)) return '2024-01-15';
  if (/(time|timestamp|created|updated)/.test(n)) return '2024-01-15T10:00:00Z';
  if (/^(is|has|can|should|enabled|active|flag)/.test(n)) return true;
  if (/(^|_)(id|count|qty|quantity|amount|price|age|total|number|size|limit|page|offset|rate|score|year)$|^(id|count|qty|quantity|amount|price|age|total|number)/.test(n)) return 1;
  if (/(items|list|tags|ids|values|roles|names|entries|elements|rows)$/.test(n)) return ['test'];
  return 'authprobe-test';
};

const numAfter = (m: string, re: RegExp): number | null => { const x = re.exec(m); return x ? Number(x[1]) : null; };

export function valueFor(err: FieldError, current: unknown): unknown {
  const m = `${err.message} ${err.code ?? ''}`.toLowerCase();
  // one of a set
  const oneOf = /(?:one of|must be in|any of|allowed values?|valid choices?|accepted values?|expected(?: one of)?|permitted values?)[^[(:{]*[:[({]\s*([^\])}]+)[\])}]?/i.exec(err.message);
  if (oneOf) { const first = oneOf[1].split(/[,|/]/).map((x) => x.trim().replace(/^['"]|['"]$/g, '')).find(Boolean); if (first) return /^-?\d+(\.\d+)?$/.test(first) ? Number(first) : first; }
  const pat = /(?:pattern|match(?:es)?|regexp?)[^"'/^]*["'/]?(\^[^"'\s]*\$?|\/[^/]+\/)/i.exec(err.message);
  if (pat) { const s = samplePattern(pat[1].replace(/^\/|\/$/g, '')); if (s !== null && s !== '') return s; }
  if (/e-?mail/.test(m)) return 'authprobe@example.com';
  if (/uuid|guid/.test(m)) return '00000000-0000-4000-8000-000000000000';
  if (/\b(url|uri)\b/.test(m)) return 'https://example.com';
  if (/date-?time|timestamp|iso ?8601/.test(m)) return '2024-01-15T10:00:00Z';
  if (/\bdate\b/.test(m)) return '2024-01-15';
  if (/boolean|\bbool\b|true or false/.test(m)) return true;
  // string length
  const len = numAfter(m, /(?:at least|longer than or equal to|min(?:imum)?(?: length)?(?: of)?|no (?:shorter|less) than|>=)\s*(\d+)\s*(?:char|letter|symbol|length|digit)/)
    ?? numAfter(m, /(?:length|size)[^0-9]{0,40}?(?:between|from|min(?:imum)?(?: of)?|>=|at least)?\s*(\d+)/);
  if (/char|length|size must|longer|shorter|\bsize\b/.test(m) && len !== null && !/number|value must be/.test(m)) {
    const base = typeof current === 'string' && current ? current : String(nameLike(err.field) === 'authprobe-test' ? 'authprobe-test' : 'test');
    return base.length >= len ? base : base.padEnd(len, 'x');
  }
  if (/(?:greater|more|larger|bigger) than or equal to|at least|minimum|min\b|>=/.test(m) && !/char|length|size/.test(m)) { const n = numAfter(m, /(?:greater|more|larger|bigger) than or equal to\s*(-?\d+(?:\.\d+)?)|(?:at least|minimum(?: value)?|min)[^0-9-]*(-?\d+(?:\.\d+)?)|>=\s*(-?\d+(?:\.\d+)?)/); if (n !== null) return n; }
  if (/(?:greater|more|larger|bigger) than|\bgt\b|exclusive/.test(m) && !/char|length|size/.test(m)) { const n = numAfter(m, /(?:greater|more|larger|bigger) than\s*(-?\d+(?:\.\d+)?)|gt["':\s]+(-?\d+(?:\.\d+)?)/); return n === null ? 1 : n + 1; }
  if (/(?:less|smaller|lower) than or equal to|at most|maximum|max\b|<=/.test(m) && !/char|length|size/.test(m)) { const n = numAfter(m, /(?:less|smaller|lower) than or equal to\s*(-?\d+(?:\.\d+)?)|(?:at most|maximum(?: value)?|max)[^0-9-]*(-?\d+(?:\.\d+)?)|<=\s*(-?\d+(?:\.\d+)?)/); if (n !== null) return n; }
  if (/(?:less|smaller|lower) than|\blt\b/.test(m) && !/char|length|size/.test(m)) { const n = numAfter(m, /(?:less|smaller|lower) than\s*(-?\d+(?:\.\d+)?)|lt["':\s]+(-?\d+(?:\.\d+)?)/); return n === null ? 1 : n - 1; }
  if (/positive/.test(m)) return 1;
  if (/negative/.test(m)) return -1;
  if (/valid (?:integer|number)|numeric|\bnumber\b|\binteger\b|decimal|float|digits?/.test(m) && !/char|length/.test(m)) return 1;
  if (/\barray\b|\blist\b|collection/.test(m)) return current !== undefined && Array.isArray(current) && current.length ? current : ['test'];
  if (/\bobject\b/.test(m)) return {};
  return nameLike(err.field);
}

export function setDeep(obj: Record<string, unknown>, path: string, value: unknown): boolean {
  const parts = path.split('.').filter(Boolean); if (!parts.length) return false;
  let cur: Record<string, unknown> | unknown[] = obj;
  for (let k = 0; k < parts.length - 1; k++) {
    const key = parts[k]; const next = (cur as Record<string, unknown>)[key];
    if (next === undefined || next === null || typeof next !== 'object') {
      const holder = /^\d+$/.test(parts[k + 1]) ? [] : {};
      (cur as Record<string, unknown>)[key] = holder;
    }
    cur = (cur as Record<string, unknown>)[key] as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  const before = JSON.stringify((cur as Record<string, unknown>)[last]);
  (cur as Record<string, unknown>)[last] = value;
  return before !== JSON.stringify(value);
}

const getDeep = (obj: Record<string, unknown>, path: string): unknown => path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);

/** Apply every parsed field error to the body. Returns the patched copy and how many fields changed. */
export function patchBody(body: unknown, errors: FieldError[]): { body: Record<string, unknown>; changed: string[] } {
  const next: Record<string, unknown> = body && typeof body === 'object' && !Array.isArray(body) ? JSON.parse(JSON.stringify(body)) : {};
  const changed: string[] = [];
  for (const e of errors) if (setDeep(next, e.field, valueFor(e, getDeep(next, e.field)))) changed.push(e.field);
  return { body: next, changed };
}

// ---------- media types ----------
export function convertBody(jsonText: string, to: string): string | null {
  let o: unknown;
  try { o = JSON.parse(jsonText); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return to.includes('json') ? jsonText : null;
  const rec = o as Record<string, unknown>;
  if (/x-www-form-urlencoded/.test(to)) return new URLSearchParams(Object.entries(rec).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])).toString();
  if (/xml/.test(to)) return `<?xml version="1.0"?><root>${Object.entries(rec).map(([k, v]) => `<${k}>${String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/[<&]/g, '')}</${k}>`).join('')}</root>`;
  if (/text\/plain/.test(to)) return jsonText;
  if (/json/.test(to)) return jsonText;
  return null;
}

export const FALLBACK_TYPES = ['application/json', 'application/x-www-form-urlencoded', 'application/xml', 'text/plain'];
