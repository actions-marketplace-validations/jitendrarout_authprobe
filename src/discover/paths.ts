/** Normalise the many route-parameter syntaxes into OpenAPI-style `{id}`; null = not a usable path. */
export function normalizePath(raw: string): string | null {
  let p = raw.trim();
  if (!p) return '/';
  p = p.replace(/\{\{\s*(\w+)\s*\}\}/g, '{$1}');                 // postman {{var}}
  p = p.replace(/\$\{\s*([\w.$]+)[^}]*\}/g, (_m, n: string) => `{${n.split('.').pop()}}`); // template literal ${x}
  p = p.replace(/\(\?P?<(\w+)>[^)]*\)/g, '{$1}');                // django/python named group
  p = p.replace(/<(?:\w+:)?(\w+)>/g, '{$1}');                    // <int:id>, <id>
  p = p.replace(/\{(\w+)(?:[:?=*][^}]*)?\}/g, '{$1}');           // {id:int}, {id?}, {id:[0-9]+}
  p = p.replace(/(^|\/):(\w+)(?:\([^)]*\))?\??/g, '$1{$2}');     // :id, :id(\d+), :id?
  p = p.replace(/[?#].*$/, '');                                  // query/fragment (after parameter syntax consumed its own '?')
  p = p.replace(/^\^/, '').replace(/\$$/, '');                   // regex anchors
  p = p.replace(/\(\.\*\)|\*+/g, '{wildcard}');
  if (/[()\\^|+]/.test(p)) return null;                          // leftover regex => not a literal path
  if (/\s/.test(p)) return null;
  p = '/' + p.replace(/^\/+/, '');
  p = p.replace(/\/{2,}/g, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p;
}

export function joinPaths(...parts: Array<string | undefined>): string | null {
  const joined = parts.filter((x): x is string => !!x && x !== '/').map((x) => x.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
  return normalizePath(joined);
}

/** Comparison key: parameters collapse to `{}` and a trailing slash is ignored. */
export const compareKey = (path: string): string => (path.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '') || '/');

/** True when `short` equals the tail of `long` on segment boundaries (code path relative to a mount prefix). */
export function isSuffixOf(short: string, long: string): boolean {
  const a = compareKey(short).split('/').filter(Boolean);
  const b = compareKey(long).split('/').filter(Boolean);
  if (!a.length || a.length >= b.length) return false;
  return a.every((seg, i) => seg === b[b.length - a.length + i]);
}
