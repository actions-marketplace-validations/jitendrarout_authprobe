/** Builds schema-valid sample values from OpenAPI/Swagger schemas (examples > defaults > enums > type defaults). */
type Json = any;

export function resolveRef(doc: Json, node: Json): Json {
  let n = node; const seen = new Set<string>();
  while (n && typeof n === 'object' && typeof n.$ref === 'string') {
    const ref: string = n.$ref;
    if (seen.has(ref) || !ref.startsWith('#/')) return {};
    seen.add(ref);
    n = ref.slice(2).split('/').reduce((acc: Json, k) => acc?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], doc);
  }
  return n ?? {};
}

const STR: Record<string, string> = {
  uuid: '00000000-0000-4000-8000-000000000001', date: '2024-01-01', 'date-time': '2024-01-01T00:00:00Z',
  email: 'authprobe@example.com', uri: 'https://example.com', url: 'https://example.com', hostname: 'example.com',
  ipv4: '192.0.2.1', ipv6: '2001:db8::1', byte: 'YXV0aHByb2Jl', password: 'Authprobe-1', phone: '+15555550100',
};

export function sampleValue(doc: Json, schemaIn: Json, depth = 0, stack: string[] = []): Json {
  if (depth > 6) return null;
  if (schemaIn && typeof schemaIn.$ref === 'string') {
    if (stack.includes(schemaIn.$ref)) return null; // cyclic schema
    stack = [...stack, schemaIn.$ref];
  }
  const s = resolveRef(doc, schemaIn);
  if (s.example !== undefined) return s.example;
  if (Array.isArray(s.examples) && s.examples.length) return s.examples[0];
  if (s.default !== undefined) return s.default;
  if (Array.isArray(s.enum) && s.enum.length) return s.enum[0];
  if (s.const !== undefined) return s.const;
  if (Array.isArray(s.allOf)) {
    const parts = s.allOf.map((p: Json) => sampleValue(doc, p, depth + 1, stack));
    return parts.every((p: Json) => p && typeof p === 'object' && !Array.isArray(p)) ? Object.assign({}, ...parts) : parts[0];
  }
  for (const k of ['oneOf', 'anyOf']) if (Array.isArray(s[k]) && s[k].length) return sampleValue(doc, s[k][0], depth + 1, stack);
  const type = Array.isArray(s.type) ? s.type.find((t: string) => t !== 'null') : s.type ?? (s.properties ? 'object' : s.items ? 'array' : undefined);
  switch (type) {
    case 'integer': case 'number': {
      let n = typeof s.minimum === 'number' ? s.minimum : 1;
      if (typeof s.exclusiveMinimum === 'number') n = s.exclusiveMinimum + 1;
      if (typeof s.maximum === 'number' && n > s.maximum) n = s.maximum;
      return n;
    }
    case 'boolean': return true;
    case 'array': return [sampleValue(doc, s.items ?? {}, depth + 1, stack)];
    case 'object': {
      const props: Record<string, Json> = s.properties ?? {};
      const required: string[] = Array.isArray(s.required) ? s.required : [];
      const out: Json = {};
      for (const [k, v] of Object.entries(props)) {
        const r = resolveRef(doc, v);
        if (r.readOnly) continue;
        if (required.includes(k) || r.example !== undefined) out[k] = sampleValue(doc, v, depth + 1, stack);
      }
      for (const k of required) if (!(k in out)) out[k] = 'string'; // required but undeclared
      return out;
    }
    case 'string': default: {
      let v = STR[s.format] ?? 'string';
      if (typeof s.minLength === 'number' && v.length < s.minLength) v = v.padEnd(s.minLength, 'x');
      if (typeof s.maxLength === 'number' && v.length > s.maxLength) v = v.slice(0, s.maxLength);
      return v;
    }
  }
}

/** A path-parameter value. Keeps the historical "1" unless the schema says otherwise. */
export function sampleParam(doc: Json, param: Json): string {
  const p = resolveRef(doc, param);
  const s = resolveRef(doc, p.schema ?? p);
  const ex = p.example ?? s.example ?? s.default ?? (Array.isArray(s.enum) ? s.enum[0] : undefined);
  if (ex !== undefined) return String(ex);
  if (s.format === 'uuid') return STR.uuid;
  if ((s.type === 'string') && !s.format && typeof s.minLength === 'number' && s.minLength > 1) return '1'.padEnd(s.minLength, '1');
  return '1';
}

export interface SampleBody { contentType: string; data: string }

export function sampleBody(doc: Json, op: Json): SampleBody | undefined {
  const rb = resolveRef(doc, op.requestBody);
  let media: Json; let ct = '';
  if (rb && rb.content) {
    const types = Object.keys(rb.content);
    ct = types.find((t) => /^application\/json/.test(t)) ?? types.find((t) => /\+json$/.test(t)) ?? types.find((t) => /x-www-form-urlencoded/.test(t)) ?? types.find((t) => !/multipart|octet-stream|^image\//.test(t)) ?? '';
    media = ct ? rb.content[ct] : undefined;
  } else if (Array.isArray(op.parameters)) { // Swagger 2
    const bp = op.parameters.map((p: Json) => resolveRef(doc, p)).find((p: Json) => p.in === 'body');
    if (bp) { media = { schema: bp.schema, example: bp['x-example'] }; ct = (op.consumes ?? doc.consumes ?? ['application/json']).find((c: string) => /json/.test(c)) ?? 'application/json'; }
  }
  if (!media) return undefined;
  const ex = media.example ?? (media.examples && Object.values<Json>(media.examples)[0] ? resolveRef(doc, Object.values<Json>(media.examples)[0]).value : undefined);
  const value = ex !== undefined ? ex : sampleValue(doc, media.schema ?? {});
  if (/x-www-form-urlencoded/.test(ct)) {
    const entries = value && typeof value === 'object' ? Object.entries(value) : [];
    return { contentType: ct, data: new URLSearchParams(entries.map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])).toString() };
  }
  return { contentType: ct, data: JSON.stringify(value) };
}
