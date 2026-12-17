/**
 * Reads request models (DTOs, Pydantic models, C# classes, TS DTOs, Go/Rust structs, Laravel FormRequests) from source
 * and builds a request body for each code-discovered endpoint. Mandatory fields come from validation markers:
 * @NotNull/@NotBlank/@NotEmpty/@Column(nullable=false), [Required]/required, class-validator decorators, Pydantic
 * required fields / Field(...), Go binding/validate "required", Kotlin non-null without default, Rust non-Option, Laravel 'required'.
 */
import { readFileSync } from 'node:fs';
import type { Endpoint } from '../types.js';
import type { WalkFile } from './walk.js';

interface Cons { email?: boolean; url?: boolean; uuid?: boolean; min?: number; max?: number; minLen?: number; maxLen?: number; past?: boolean; future?: boolean; oneOf?: string[] }
interface Field { name: string; type: string; required: boolean; cons: Cons }
interface Model { name: string; file: string; fields: Field[]; enumValues?: string[]; marked: boolean }

const MODEL_EXTS = new Set(['java', 'kt', 'cs', 'ts', 'tsx', 'py', 'go', 'rs', 'php']);
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// ---------- text helpers -------------------------------------------------------------
function matchClose(t: string, open: number, o: string, c: string): number {
  let d = 0;
  for (let i = open; i < t.length; i++) { const ch = t[i]; if (ch === o) d++; else if (ch === c && --d === 0) return i; }
  return -1;
}
function depth1(body: string): string { // drop everything nested inside {...} (method bodies, inner classes)
  let d = 0, out = '';
  for (const ch of body) { if (ch === '{') { d++; continue; } if (ch === '}') { d--; continue; } if (d === 0) out += ch; }
  return out;
}
function splitTop(s: string, sep = ','): string[] {
  const out: string[] = []; let d = 0, cur = '';
  for (const ch of s) {
    if ('([{<'.includes(ch)) d++; else if (')]}>'.includes(ch)) d--;
    if (ch === sep && d === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
const num = (s: string | undefined, key: string): number | undefined => { const m = new RegExp(`\\b${key}\\w*\\s*[=:]\\s*(-?[\\d.]+)`, 'i').exec(s ?? ''); return m ? Number(m[1]) : undefined; };
const firstNum = (s: string | undefined): number | undefined => { const m = /^\s*(-?[\d.]+)/.exec(s ?? ''); return m ? Number(m[1]) : undefined; };

interface Anno { name: string; args: string }
function annos(text: string): Anno[] {
  text = text.replace(/\[\s*((?:[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?\s*,\s*)+[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?)\s*\]/g, (_m, inner: string) => splitTop(inner).map((x) => `[${x.trim()}]`).join(' '));
  return [...text.matchAll(/(?:@|#\[|\[)\s*(?:field:|get:|param:|property:)?([\w.\\]+)(?:\(((?:[^()]|\([^()]*\))*)\))?/g)].map((m) => ({ name: m[1].split(/[.\\]/).pop()!.toLowerCase(), args: m[2] ?? '' }));
}
function applyAnnos(list: Anno[], f: Field): void {
  for (const a of list) {
    switch (a.name) {
      case 'notnull': case 'notblank': case 'notempty': case 'nonnull': case 'required': case 'bindrequired': case 'jsonrequired': case 'isnotempty': case 'isdefined': f.required = true; break;
      case 'column': case 'jsonproperty': case 'schema': case 'apimodelproperty': case 'joincolumn': if (/(?:nullable\s*=\s*false|required\s*=\s*true)/.test(a.args)) f.required = true; break;
      case 'isoptional': f.required = false; break;
      case 'email': case 'emailaddress': case 'isemail': f.cons.email = true; break;
      case 'url': case 'isurl': f.cons.url = true; break;
      case 'isuuid': f.cons.uuid = true; break;
      case 'size': case 'length': case 'stringlength': case 'minlength': case 'maxlength': case 'ismin': {
        const [p0, p1] = a.args.split(',');
        const mn = num(a.args, 'min') ?? (a.name === 'minlength' ? firstNum(a.args) : undefined) ?? (a.name === 'length' && !/=/.test(a.args) ? firstNum(p0) : undefined);
        const mx = num(a.args, 'max') ?? (a.name === 'maxlength' || a.name === 'stringlength' ? firstNum(a.args) : undefined) ?? (a.name === 'length' && !/=/.test(a.args) ? firstNum(p1) : undefined);
        if (mn !== undefined) f.cons.minLen = mn; if (mx !== undefined) f.cons.maxLen = mx; break;
      }
      case 'min': case 'decimalmin': case 'min_': f.cons.min = firstNum(a.args) ?? num(a.args, 'value'); break;
      case 'max': case 'decimalmax': f.cons.max = firstNum(a.args) ?? num(a.args, 'value'); break;
      case 'range': { const [p0, p1] = a.args.split(','); f.cons.min = num(a.args, 'min') ?? firstNum(p0); f.cons.max = num(a.args, 'max') ?? firstNum(p1); break; }
      case 'positive': f.cons.min = 1; break;
      case 'positiveorzero': f.cons.min = 0; break;
      case 'past': case 'pastorpresent': f.cons.past = true; break;
      case 'future': case 'futureorpresent': f.cons.future = true; break;
      case 'isin': { const m = /\[([^\]]*)\]/.exec(a.args); if (m) f.cons.oneOf = m[1].split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')); break; }
    }
  }
}

// ---------- extractors (text -> models) ---------------------------------------------
type Extract = (text: string, file: string) => Model[];
const mk = (name: string, file: string, fields: Field[], extra: Partial<Model> = {}): Model => ({ name, file, fields, marked: fields.some((f) => f.required), ...extra });
const newField = (name: string, type: string, required = false): Field => ({ name, type, required, cons: {} });

const enumConsts = (body: string): string[] => splitTop(body.split(';')[0]).map((x) => /^\s*(\w+)/.exec(x)?.[1]).filter((x): x is string => !!x);

const javaKotlin: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\benum\s+(?:class\s+)?(\w+)[^{;]*\{/g)) {
    const close = matchClose(text, m.index! + m[0].length - 1, '{', '}');
    if (close > 0) out.push(mk(m[1], file, [], { enumValues: enumConsts(text.slice(m.index! + m[0].length, close)) }));
  }
  const ctor = (name: string, params: string, kotlin: boolean) => {
    const fields: Field[] = [];
    for (const p of splitTop(params)) {
      const a = annos(p.match(/^(?:\s*@[\w.:]+(?:\((?:[^()]|\([^()]*\))*\))?)*/)?.[0] ?? '');
      const rest = p.replace(/^(?:\s*@[\w.:]+(?:\((?:[^()]|\([^()]*\))*\))?)*/, '').replace(/\b(?:final|private|public|protected|override|vararg)\b/g, '').replace(/\b(?:val|var)\b/, '').trim();
      let name2: string, type: string, dflt = false;
      if (kotlin) { const mm = /^(\w+)\s*:\s*([^=]+?)\s*(=.*)?$/s.exec(rest); if (!mm) continue; [, name2, type] = mm; dflt = !!mm[3]; }
      else { const mm = /^(.+?)\s+(\w+)$/s.exec(rest); if (!mm) continue; [, type, name2] = mm; }
      const f = newField(name2, type.trim(), kotlin ? !/\?$/.test(type.trim()) && !dflt : false);
      applyAnnos(a, f); fields.push(f);
    }
    return fields;
  };
  for (const m of text.matchAll(/\brecord\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g)) {
    const close = matchClose(text, m.index! + m[0].length - 1, '(', ')');
    if (close > 0) out.push(mk(m[1], file, ctor(m[1], text.slice(m.index! + m[0].length, close), false)));
  }
  for (const m of text.matchAll(/\b(?:data\s+|open\s+|sealed\s+|abstract\s+)*class\s+(\w+)\s*(?:<[^>]*>)?\s*(?:(?:private|internal|public)\s+)?(?:constructor\s*)?\(/g)) {
    if (!/\.kt$/.test(file)) continue;
    const close = matchClose(text, m.index! + m[0].length - 1, '(', ')');
    if (close > 0) out.push(mk(m[1], file, ctor(m[1], text.slice(m.index! + m[0].length, close), true)));
  }
  for (const m of text.matchAll(/\b(?:public\s+|private\s+|protected\s+|static\s+|final\s+|abstract\s+)*(?:class)\s+(\w+)(?:<[^>]*>)?[^{;(]*\{/g)) {
    if (/\.kt$/.test(file)) continue;
    const open = m.index! + m[0].length - 1, close = matchClose(text, open, '{', '}');
    if (close < 0) continue;
    const top = depth1(text.slice(open + 1, close)); const fields: Field[] = [];
    for (const f of top.matchAll(/((?:@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?\s*)*)((?:(?:private|protected|public|static|final|transient|volatile)\s+)*)([\w.]+(?:<[^;=(){}]*>)?(?:\[\])?)\s+(\w+)\s*(?:=\s*[^;]+)?;/g)) {
      if (/static/.test(f[2])) continue;
      const fl = newField(f[4], f[3]); applyAnnos(annos(f[1]), fl); fields.push(fl);
    }
    out.push(mk(m[1], file, fields));
  }
  return out;
};

const csharp: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\benum\s+(\w+)[^{]*\{/g)) { const c = matchClose(text, m.index! + m[0].length - 1, '{', '}'); if (c > 0) out.push(mk(m[1], file, [], { enumValues: enumConsts(text.slice(m.index! + m[0].length, c)) })); }
  for (const m of text.matchAll(/\b(?:record|class|struct)\s+(\w+)\s*(?:<[^>]*>)?\s*(\()?/g)) {
    const fields: Field[] = []; let pos = m.index! + m[0].length;
    if (m[2]) { // positional record
      const c = matchClose(text, pos - 1, '(', ')');
      for (const p of splitTop(text.slice(pos, c))) { const mm = /^((?:\s*\[[^\]]*\])*)\s*([\w<>?\[\],.]+)\s+(\w+)/.exec(p); if (mm) { const f = newField(mm[3], mm[2]); applyAnnos(annos(mm[1]), f); fields.push(f); } }
      pos = c;
    }
    const open = text.indexOf('{', pos); const semi = text.indexOf(';', pos);
    if (open >= 0 && (semi < 0 || open < semi)) {
      const close = matchClose(text, open, '{', '}');
      for (const p of text.slice(open + 1, close).matchAll(/((?:\[[^\]]*\]\s*)*)public\s+(required\s+)?([\w<>?\[\],.]+)\s+(\w+)\s*\{\s*get/g)) {
        const f = newField(p[4], p[3], !!p[2]); applyAnnos(annos(p[1]), f);
        if (!f.required && /^(?:int|long|short|decimal|double|float|byte)$/.test(p[3]) && (f.cons.min !== undefined || f.cons.max !== undefined)) f.required = true; // default 0 would fail the range
        fields.push(f);
      }
    }
    if (fields.length) out.push(mk(m[1], file, fields));
  }
  return out;
};

const typescript: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\benum\s+(\w+)\s*\{/g)) {
    const c = matchClose(text, m.index! + m[0].length - 1, '{', '}');
    out.push(mk(m[1], file, [], { enumValues: splitTop(text.slice(m.index! + m[0].length, c)).map((x) => /=\s*['"]([^'"]*)['"]/.exec(x)?.[1] ?? /^\s*(\w+)/.exec(x)?.[1] ?? '').filter(Boolean) }));
  }
  for (const m of text.matchAll(/\b(class|interface)\s+(\w+)(?:<[^>]*>)?[^{]*\{/g)) {
    const open = m.index! + m[0].length - 1, close = matchClose(text, open, '{', '}'); if (close < 0) continue;
    const body = depth1(text.slice(open + 1, close)); const fields: Field[] = [];
    for (const f of body.matchAll(/((?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s*)*)(?:(?:public|private|protected|readonly)\s+)*(\w+)(\?|!)?\s*:\s*([^;=\n]+)/g)) {
      const fl = newField(f[2], f[4].trim(), f[3] !== '?');
      const a = annos(f[1]); applyAnnos(a, fl);
      if (m[1] === 'class' && f[3] === '?') fl.required = false;
      if (m[1] === 'class' && !a.length) fl.required = f[3] !== '?';
      const en = /IsEnum\((\w+)\)/.exec(f[1]); if (en) fl.type = en[1];
      fields.push(fl);
    }
    out.push(mk(m[2], file, fields, { marked: true }));
  }
  return out;
};

const python: Extract = (text, file) => {
  const out: Model[] = []; const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^class\s+(\w+)\s*(?:\(([^)]*)\))?\s*:/.exec(lines[i]); if (!m) continue;
    const bases = m[2] ?? ''; const fields: Field[] = []; const consts: string[] = [];
    const isEnum = /Enum/.test(bases);
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j]; if (l.trim() && !/^\s/.test(l)) break;
      const f = /^\s{2,8}(\w+)\s*:\s*([^=#]+?)\s*(?:=\s*(.+?))?\s*(?:#.*)?$/.exec(l);
      if (f && !/^(def|class)$/.test(f[1])) {
        const fl = newField(f[1], f[2].trim()); const d = f[3];
        if (d === undefined) fl.required = true;
        else if (/^Field\(/.test(d)) {
          const inner = d.slice(6, -1); const first = splitTop(inner)[0]?.trim() ?? '';
          fl.required = first === '...' ? true : first && !/^\w+\s*=/.test(first) ? false : !/\bdefault(_factory)?\s*=/.test(inner);
          fl.cons.minLen = num(inner, 'min_length'); fl.cons.maxLen = num(inner, 'max_length'); { const ge = num(inner, 'ge'), gt = num(inner, 'gt'), le = num(inner, 'le'), lt = num(inner, 'lt'); fl.cons.min = ge ?? (gt !== undefined ? gt + 1 : undefined); fl.cons.max = le ?? (lt !== undefined ? lt - 1 : undefined); }
        } else fl.required = false;
        if (/^ClassVar|^Final/.test(fl.type)) continue;
        fields.push(fl); continue;
      }
      const e = isEnum && /^\s+(\w+)\s*=\s*(.+?)\s*$/.exec(l); if (e) consts.push(e[2].replace(/^['"]|['"]$/g, ''));
      // Django REST serializers
      const s = /^\s+(\w+)\s*=\s*(?:serializers\.)?(\w+Field|\w+Serializer)\((.*)\)\s*$/.exec(l);
      if (s && /Serializer|Field/.test(bases + s[2])) { const fl = newField(s[1], s[2].replace('Field', '').toLowerCase() || 'string', !/required\s*=\s*False|read_only\s*=\s*True|default\s*=/.test(s[3])); fl.cons.maxLen = num(s[3], 'max_length'); fields.push(fl); }
    }
    if (isEnum) out.push(mk(m[1], file, [], { enumValues: consts })); else if (fields.length) out.push(mk(m[1], file, fields, { marked: true }));
  }
  return out;
};

const golang: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\btype\s+(\w+)\s+struct\s*\{/g)) {
    const close = matchClose(text, m.index! + m[0].length - 1, '{', '}'); const fields: Field[] = [];
    for (const l of text.slice(m.index! + m[0].length, close).split('\n')) {
      const f = /^\s*(\w+)\s+([\w.*\[\]{}]+)\s*(?:`([^`]*)`)?/.exec(l); if (!f) continue;
      const tag = f[3] ?? ''; const json = /json:"([^",]*)/.exec(tag)?.[1];
      if (json === '-') continue;
      const fl = newField(json || f[1], f[2].replace(/^\*/, ''), /(?:binding|validate|validation):"[^"]*\brequired\b/.test(tag));
      if (/(?:binding|validate):"[^"]*\bemail\b/.test(tag)) fl.cons.email = true;
      const mn = /(?:binding|validate):"[^"]*\bmin=(-?[\d.]+)/.exec(tag)?.[1]; if (mn) (/^(string)$/.test(fl.type) ? (fl.cons.minLen = Number(mn)) : (fl.cons.min = Number(mn)));
      const oo = /oneof=([^",]+)/.exec(tag)?.[1]; if (oo) fl.cons.oneOf = oo.split(' ');
      fields.push(fl);
    }
    out.push(mk(m[1], file, fields));
  }
  return out;
};

const rust: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\bstruct\s+(\w+)\s*(?:<[^>]*>)?\s*\{/g)) {
    const close = matchClose(text, m.index! + m[0].length - 1, '{', '}'); const fields: Field[] = [];
    const body = text.slice(m.index! + m[0].length, close);
    for (const f of body.matchAll(/((?:#\[[^\]]*\]\s*)*)(?:pub(?:\([^)]*\))?\s+)?(\w+)\s*:\s*([^,\n]+),?/g)) {
      const a = f[1]; const fl = newField(f[2], f[3].trim(), !/^Option</.test(f[3].trim()) && !/serde\([^)]*default/.test(a));
      if (/validate\([^)]*email/.test(a)) fl.cons.email = true; fields.push(fl);
    }
    out.push(mk(m[1], file, fields, { marked: true }));
  }
  return out;
};

const php: Extract = (text, file) => {
  const out: Model[] = [];
  for (const m of text.matchAll(/\bclass\s+(\w+)[^{]*\{/g)) {
    const open = m.index! + m[0].length - 1, close = matchClose(text, open, '{', '}'); const body = text.slice(open + 1, close); const fields: Field[] = [];
    const rf = /function\s+rules\s*\([^)]*\)[^{]*\{[\s\S]*?return\s*\[/.exec(body);
    const rules = rf ? [rf[0], body.slice(rf.index + rf[0].length, matchClose(body, rf.index + rf[0].length - 1, '[', ']'))] : null;
    if (rules) for (const r of rules[1].matchAll(/['"]([\w.*]+)['"]\s*=>\s*(\[[^\]]*\]|['"][^'"]*['"])/g)) {
      if (r[1].includes('.')) continue; const spec = r[2]; const fl = newField(r[1], /integer|numeric/.test(spec) ? 'int' : /boolean/.test(spec) ? 'bool' : /array/.test(spec) ? 'array' : /date/.test(spec) ? 'date' : 'string', /\brequired\b/.test(spec));
      if (/email/.test(spec)) fl.cons.email = true; if (/url/.test(spec)) fl.cons.url = true; if (/uuid/.test(spec)) fl.cons.uuid = true;
      const inn = /\bin:([^'"|,\]]+(?:,[^'"|\]]+)*)/.exec(spec); if (inn) fl.cons.oneOf = inn[1].split(',');
      const mn = /\bmin:(\d+)/.exec(spec)?.[1]; if (mn) (fl.type === 'string' ? (fl.cons.minLen = Number(mn)) : (fl.cons.min = Number(mn)));
      fields.push(fl);
    }
    for (const p of body.matchAll(/((?:#\[[^\]]*\]\s*|\/\*\*[\s\S]*?\*\/\s*)*)public\s+(?:readonly\s+)?(\??[\w\\]+)\s+\$(\w+)/g)) { const fl = newField(p[3], p[2], false); applyAnnos(annos(p[1]), fl); fields.push(fl); }
    if (fields.length) out.push(mk(m[1], file, fields, { marked: true }));
  }
  return out;
};

const EXTRACT: Record<string, Extract> = { java: javaKotlin, kt: javaKotlin, cs: csharp, ts: typescript, tsx: typescript, py: python, go: golang, rs: rust, php };

// ---------- sample generation -----------------------------------------------------------
const NUMERIC = /^(?:int|integer|long|short|byte|float|double|decimal|bigdecimal|biginteger|number|numeric|float32|float64|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|u8|u16|u32|u64|i8|i16|i32|i64|f32|f64|usize|isize|real|positiveint|nonnegativeint)$/i;
const DATETIME = /^(?:datetime|localdatetime|instant|offsetdatetime|zoneddatetime|time\.time|timestamp|datetimeoffset|date-time)$/i;
const DATEONLY = /^(?:date|localdate|dateonly|naivedate)$/i;
const LISTY = /^(?:list|set|collection|iterable|iterator|ienumerable|icollection|ilist|array|vec|sequence|tuple|frozenset|readonlylist|arraylist|hashset)$/i;
const MAPPY = /^(?:map|dict|dictionary|hashmap|record|object|any|jsonnode|jsonobject|mapping|json|idictionary|treemap|linkedhashmap|btreemap)$/i;

function byName(name: string): string {
  const n = name.toLowerCase();
  if (/email/.test(n)) return 'authprobe@example.com';
  if (/password|passwd|secret/.test(n)) return 'Authprobe-1';
  if (/(?:^|_)(?:url|uri|link|website)$|url$/.test(n)) return 'https://example.com';
  if (/phone|mobile/.test(n)) return '+15555550100';
  if (/(?:^|_)(?:id|uuid|guid)$|id$/.test(n)) return '00000000-0000-4000-8000-000000000001';
  return 'string';
}

function sampleType(t0: string, name: string, f: Field | undefined, idx: Map<string, Model>, depth: number, seen: string[]): unknown {
  if (depth > 5) return null;
  let t = t0.replace(/\s+/g, '').replace(/^(?:Optional\[|Nullable<|Optional<)(.*)[\]>]$/, '$1').replace(/\|None$|^None\||\?$|^\*|^&/g, '').replace(/^Annotated\[([^,]+),.*\]$/, '$1');
  let m: RegExpExecArray | null;
  if ((m = /^\[\](.+)$/.exec(t)) || (m = /^(.+)\[\]$/.exec(t))) return [sampleType(m[1], name, undefined, idx, depth + 1, seen)];
  if ((m = /^([\w.]+)[<[](.+)[>\]]$/.exec(t))) {
    const base = m[1].split('.').pop()!;
    if (LISTY.test(base)) return [sampleType(splitTop(m[2])[0], name, undefined, idx, depth + 1, seen)];
    if (MAPPY.test(base)) return {};
    if (/^(?:optional|nullable|option|maybe|monolithic)$/i.test(base)) return sampleType(m[2], name, f, idx, depth, seen);
    t = base;
  }
  t = t.split('.').pop()!.replace(/\?$/, '');
  const c = f?.cons ?? {};
  if (c.oneOf?.length) return c.oneOf[0];
  if (/^(?:bool|boolean)$/i.test(t)) return true;
  if (NUMERIC.test(t) || /^(?:conint|confloat|pydantic\.\w*int)/i.test(t)) {
    let v = c.min ?? 1; if (c.max !== undefined && v > c.max) v = c.max; return v;
  }
  if (/^(?:uuid|guid)$/i.test(t) || c.uuid) return '00000000-0000-4000-8000-000000000001';
  if (DATETIME.test(t)) return c.past ? '2000-01-01T00:00:00Z' : c.future ? '2999-01-01T00:00:00Z' : '2024-01-01T00:00:00Z';
  if (DATEONLY.test(t)) return c.past ? '2000-01-01' : c.future ? '2999-01-01' : '2024-01-01';
  if (/^(?:emailstr|email)$/i.test(t) || c.email) return 'authprobe@example.com';
  if (/^(?:httpurl|anyurl|url|uri)$/i.test(t) || c.url) return 'https://example.com';
  if (MAPPY.test(t)) return {};
  const model = idx.get(t);
  if (model) {
    if (model.enumValues?.length) return model.enumValues[0];
    if (seen.includes(model.name)) return null;
    return sampleModel(model, idx, depth + 1, [...seen, model.name]);
  }
  let s = byName(name);
  if (c.minLen && s.length < c.minLen) s = s.padEnd(c.minLen, 'x');
  if (c.maxLen && s.length > c.maxLen) s = s.slice(0, c.maxLen);
  return s;
}

function sampleModel(m: Model, idx: Map<string, Model>, depth: number, seen: string[]): Record<string, unknown> {
  const pick = m.marked ? m.fields.filter((f) => f.required) : m.fields; // no markers at all: send every field
  const out: Record<string, unknown> = {};
  for (const f of pick) out[f.name] = sampleType(f.type, f.name, f, idx, depth, seen);
  return out;
}

// ---------- linking an endpoint to its request model ---------------------------------------
interface Src { lines: string[]; text: string; ext: string }
const PLAIN = new Set(['string', 'int', 'integer', 'long', 'boolean', 'bool', 'double', 'float', 'request', 'response', 'httprequest', 'httpresponse', 'httpservletrequest', 'httpservletresponse', 'context', 'ctx', 'req', 'res', 'principal', 'authentication', 'bindingresult', 'model', 'pageable', 'multipartfile', 'headers', 'session', 'cancellationtoken', 'iformfile', 'depends', 'backgroundtasks', 'uuid', 'datetime', 'date', 'fastifyrequest', 'fastifyreply', 'fastifyinstance', 'nextrequest', 'nextresponse', 'nextapirequest', 'nextapiresponse', 'expressrequest', 'expressresponse', 'koacontext', 'hapirequest']);

function signature(text: string, from: number): string {
  let d = 0, seenParen = false;
  for (let i = from; i < Math.min(text.length, from + 3000); i++) {
    const ch = text[i];
    if (ch === '(') { d++; seenParen = true; } else if (ch === ')') d--;
    else if (ch === '{' && d === 0 && seenParen) return text.slice(from, i);
    else if (ch === ':' && d === 0 && seenParen && /\)\s*(?:->[^:\n]+)?$/.test(text.slice(Math.max(from, i - 80), i)) && /\bdef\b/.test(text.slice(from, i))) return text.slice(from, i);
  }
  return text.slice(from, from + 1500);
}

function candidateTypes(win: string, ext: string, idx: Map<string, Model>): string[] {
  const out: string[] = []; const push = (t?: string) => { if (t && !out.includes(t)) out.push(t); };
  let m: RegExpExecArray | null;
  if (ext === 'java' || ext === 'kt') {
    const re = /@RequestBody\s+(?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s+)*(?:final\s+)?(?:(?:\w+\s*:\s*)?)([A-Z]\w*)/g; while ((m = re.exec(win))) push(m[1]);
    const kt = /@RequestBody\s+(?:@\w+\s+)*\w+\s*:\s*(?:List<|Set<)?([A-Z]\w*)/g; while ((m = kt.exec(win))) push(m[1]);
    const jx = /@(?:BeanParam|Valid)\s+(?:@\w+\s+)*([A-Z]\w*)\s+\w+/g; while ((m = jx.exec(win))) push(m[1]);
    // JAX-RS entity parameter: an unannotated model-typed parameter
    for (const p of splitTop(win.slice(win.lastIndexOf('(') >= 0 ? win.indexOf('(', win.search(/\b\w+\s*\(/)) + 1 : 0))) { const mm = /^\s*(?:final\s+)?([A-Z]\w*)(?:<[^>]*>)?\s+\w+\s*\)?\s*$/.exec(p.replace(/\)\s*$/, '')); if (mm && !/@/.test(p)) push(mm[1]); }
  } else if (ext === 'cs') {
    const re = /\[FromBody\]\s*([A-Z]\w*)/g; while ((m = re.exec(win))) push(m[1]);
    for (const p of win.matchAll(/[(,]\s*(?:\[\w+(?:\([^)]*\))?\]\s*)*([A-Z]\w*)(?:<[^>]*>)?\s+\w+/g)) push(p[1]);
  } else if (ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'mjs' || ext === 'cjs') {
    const re = /@Body\([^)]*\)\s*\w+\s*:\s*([A-Z]\w*)/g; while ((m = re.exec(win))) push(m[1]);
    const fb = /\bBody\s*:\s*([A-Z]\w*)/g; while ((m = fb.exec(win))) push(m[1]); // Fastify: app.post<{ Body: CreateX }> / FastifyRequest<{ Body: CreateX }>
    const ex = /Request<[^,>]*,[^,>]*,\s*([A-Z]\w*)/g; while ((m = ex.exec(win))) push(m[1]);
    const ty = /\(\s*\w+\s*:\s*([A-Z]\w*)\b/g; while ((m = ty.exec(win))) push(m[1]);
  } else if (ext === 'py') {
    for (const p of win.matchAll(/(\w+)\s*:\s*(?:Annotated\[\s*)?(?:List\[|list\[)?([A-Z]\w*)/g)) push(p[2]);
  } else if (ext === 'go') {
    for (const p of win.matchAll(/(?:ShouldBind\w*|Bind\w*|BodyParser|Decode)\(\s*&?(\w+)\s*\)/g)) {
      const d = new RegExp(`(?:var\\s+${p[1]}\\s+|${p[1]}\\s*:?=\\s*&?(?:new\\()?)\\*?([\\w.]+)`).exec(win); if (d) push(d[1].split('.').pop());
    }
  } else if (ext === 'rs') {
    for (const p of win.matchAll(/(?:web::)?(?:Json|Form)\s*<\s*([A-Z]\w*)\s*>/g)) push(p[1]);
  } else if (ext === 'php') {
    for (const p of win.matchAll(/function\s+\w+\s*\(\s*(?:[\w\\]+\s+\$\w+\s*,\s*)*([A-Z]\w*)\s+\$\w+/g)) push(p[1]);
  }
  return out.filter((t) => idx.has(t) && !PLAIN.has(t.toLowerCase()) && !idx.get(t)!.enumValues);
}

/** Field names referenced on the request body in dynamic languages (no declared model). */
function inferredFields(win: string, pathParams: Set<string>): Field[] {
  const names = new Set<string>(); let m: RegExpExecArray | null;
  const d = /\{([^{}]+)\}\s*=\s*(?:req|request|ctx\.request)\.(?:body|json)/g; while ((m = d.exec(win))) for (const n of m[1].split(',')) { const k = n.trim().split(':')[0].replace(/[=\s].*$/, '').trim(); if (/^\w+$/.test(k)) names.add(k); }
  const a = /(?:req|request|ctx\.request)\.body\.(\w+)/g; while ((m = a.exec(win))) names.add(m[1]);
  const p = /request\.(?:json|get_json\(\)|form)(?:\[|\.get\()\s*['"](\w+)['"]/g; while ((m = p.exec(win))) names.add(m[1]);
  const q = /\bdata\[['"](\w+)['"]\]|\bdata\.get\(\s*['"](\w+)['"]/g; while ((m = q.exec(win))) names.add(m[1] ?? m[2]);
  const ph = /\$(?:data|body|input|payload|json|params|req)\[['"](\w+)['"]\]/g; while ((m = ph.exec(win))) names.add(m[1]);
  const rb = /\bparams\[:(\w+)\]|\bparams\[['"](\w+)['"]\]|\bpayload\[['"](\w+)['"]\]/g; while ((m = rb.exec(win))) names.add(m[1] ?? m[2] ?? m[3]);
  // The body is often read into a variable first (const body = await readJson(req); body.title ...): follow that variable.
  const alias = /(?:\b(?:const|let|var)\s+|^|[\s;(])(\w+)\s*(?::=|=)\s*(?:await\s+)?(?:[\w.]*?(?:JSON\.parse|json\.loads?|readJson|readBody|parseBody|parseJson|getJson|get_json|json_body|read_json|bodyJson)\w*\s*\(|(?:req|request|ctx|c)\s*\.\s*(?:json|get_json|bodyJson)\s*\(|(?:req|request)\.body\s*(?:;|$))/gm;
  const dc = /\{([^{}]+)\}\s*=\s*(?:await\s+)?[\w.]*?(?:JSON\.parse|json\.loads?|readJson|readBody|parseBody|parseJson|getJson|get_json|json_body|read_json|bodyJson)\w*\s*\(/g;
  while ((m = dc.exec(win))) for (const n of m[1].split(',')) { const k = n.trim().split(/[:=\s]/)[0]; if (/^\w+$/.test(k)) names.add(k); }
  const aliases = new Set<string>(); while ((m = alias.exec(win))) aliases.add(m[1]);
  const NOT_FIELD = new Set(['length', 'toString', 'hasOwnProperty', 'constructor', 'prototype', 'keys', 'values', 'entries', 'map', 'forEach', 'then', 'catch', 'get', 'items', 'update', 'pop', 'copy', 'format', 'size']);
  for (const a of aliases) {
    const re = new RegExp(`\\b${a}\\s*(?:\\??\\.\\s*(\\w+)\\b(?!\\s*\\()|\\[\\s*['"\`](\\w+)['"\`]\\s*\\]|\\.get\\(\\s*['"](\\w+)['"])`, 'g');
    while ((m = re.exec(win))) { const n = m[1] ?? m[2] ?? m[3]; if (n && !NOT_FIELD.has(n)) names.add(n); }
    const ds = new RegExp(`\\{([^{}]+)\\}\\s*=\\s*(?:await\\s+)?${a}\\b`, 'g');
    while ((m = ds.exec(win))) for (const n of m[1].split(',')) { const k = n.trim().split(/[:=\\s]/)[0]; if (/^\\w+$/.test(k)) names.add(k); }
  }
  return [...names].filter((n) => !pathParams.has(n)).map((n) => newField(n, 'string', true));
}

/** Value for a field known only by name (dynamic languages): numbers and booleans are recognised from common names. */
function nameValue(name: string): unknown {
  if (/(?:^|_)(?:price|amount|qty|quantity|count|age|total|number|size|limit|page|num|cost|balance|weight)$|^(?:price|amount|qty|quantity|count|age|total|limit|page)/i.test(name)) return 1;
  if (/^(?:is|has|can|should)[A-Z_]|(?:enabled|active|flag|verified|public)$/.test(name)) return true;
  return byName(name);
}

export interface BodyStats { fromSource: number; inferred: number; unknown: number; unknownEndpoints: string[] }

/** Fills requestBody for body-carrying endpoints that have none, from the models declared in the repo. */
export function attachBodies(files: WalkFile[], endpoints: Endpoint[], root: string): BodyStats {
  const stats: BodyStats = { fromSource: 0, inferred: 0, unknown: 0, unknownEndpoints: [] };
  const needs = endpoints.filter((e) => BODY_METHODS.has(e.method) && !e.requestBody && e.refs?.some((r) => r.source === 'code'));
  if (!needs.length) return stats;
  const cache = new Map<string, Src | null>();
  const read = (rel: string): Src | null => {
    if (cache.has(rel)) return cache.get(rel)!;
    let s: Src | null = null; try { const text = readFileSync(`${root}/${rel}`, 'utf8'); s = { text, lines: text.split('\n'), ext: rel.split('.').pop()!.toLowerCase() }; } catch { /* unreadable */ }
    cache.set(rel, s); return s;
  };
  const idx = new Map<string, Model>(); const funcs: { name: string; rel: string; at: number }[] = [];
  for (const f of files) {
    if (!MODEL_EXTS.has(f.ext) && !['js', 'mjs', 'cjs'].includes(f.ext)) continue;
    const src = read(f.rel); if (!src) continue;
    if (EXTRACT[f.ext]) for (const m of EXTRACT[f.ext](src.text, f.rel)) if (!idx.has(m.name) || (idx.get(m.name)!.fields.length === 0 && m.fields.length)) idx.set(m.name, m);
    if (['go', 'js', 'mjs', 'cjs', 'ts', 'php', 'rs'].includes(f.ext)) for (const m of src.text.matchAll(/(?:(?:async\s+)?fn\s+(\w+)\s*[(<]|func\s+(?:\([^)]*\)\s*)?(\w+)\s*\(|function\s+(\w+)\s*\(|(?:async\s+)?function\s+(\w+)\s*\(|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\()/g)) funcs.push({ name: m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5], rel: f.rel, at: m.index! });
  }
  for (const e of needs) {
    const ref = e.refs!.find((r) => r.source === 'code')!; const src = read(ref.file); if (!src) continue;
    const start = src.lines.slice(0, Math.max(0, ref.line - 1)).reduce((n, l) => n + l.length + 1, 0);
    let win = ['java', 'kt', 'cs', 'py', 'ts', 'tsx', 'rs', 'php'].includes(src.ext) ? signature(src.text, start) : src.text.slice(start, start + 2500).split(/\n(?=\s*(?:app|router|r|e|g|server|fastify|api|group)\.\w+\()/)[0];
    let types = candidateTypes(win, src.ext, idx);
    let bodyWin = src.text.slice(start, start + 2500).split(/\n(?=\s*(?:@\w+(?:\.\w+)*\.(?:route|get|post|put|patch|delete)\b|(?:app|router|r|e|g|server|fastify|api|group)\.\w+\(|Route::))/)[0];
    if (ref.framework === 'hand-rolled router') { // a hand-written router has no call to split on: the handler ends where the next path comparison starts
      const nxt = /\n[^\n]*\b(?:pathname|path|url|route|uri)\b[^\n]*(?:startsWith|startswith|HasPrefix|start_with|str_starts_with|endsWith|===|==)/i.exec(bodyWin.slice(bodyWin.indexOf('\n') + 1));
      if (nxt) bodyWin = bodyWin.slice(0, bodyWin.indexOf('\n') + 1 + nxt.index);
    }
    if (!types.length) { // route registered with a named handler: look at that function
      const line = src.lines[ref.line - 1] ?? '';
      const h = (/(?:get|post|put|patch|delete|any)\(\s*(\w+)\s*\)/.exec(line) ?? /['"]\w+@(\w+)['"]/.exec(line) ?? /::class\s*,\s*['"](\w+)['"]/.exec(line) ?? /,\s*([\w.]+)\s*\)\s*;?\s*$/.exec(line))?.[1]?.split('.').pop();
      const fn = h && funcs.find((f) => f.name === h);
      if (fn) { const s2 = read(fn.rel)!; win = s2.text.slice(fn.at, fn.at + 3000); bodyWin = win; types = candidateTypes(win, s2.ext, idx); }
    }
    if (types.length) {
      const model = idx.get(types[0])!;
      e.requestBody = { contentType: 'application/json', data: JSON.stringify(sampleModel(model, idx, 0, [model.name])) };
      e.bodyFrom = `${model.name} (${model.file})`; stats.fromSource++; continue;
    }
    const inf = inferredFields(bodyWin, new Set([...e.path.matchAll(/\{(\w+)\}/g)].map((x) => x[1])));
    if (inf.length) {
      e.requestBody = { contentType: 'application/json', data: JSON.stringify(Object.fromEntries(inf.map((f) => [f.name, nameValue(f.name)]))) };
      e.bodyFrom = 'fields read from handler code (inferred)'; stats.inferred++; continue;
    }
    if (e.method !== 'DELETE') { stats.unknown++; stats.unknownEndpoints.push(`${e.method} ${e.path}`); } // DELETE normally has no body
  }
  return stats;
}
