import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverEndpoints } from '../dist/discover/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const d = discoverEndpoints({ root: join(here, '../fixtures/models') });
const body = (m, p) => { const e = d.endpoints.find((x) => x.method === m && x.path === p); assert.ok(e, `${m} ${p} not discovered`); return e.requestBody ? JSON.parse(e.requestBody.data) : undefined; };
const from = (m, p) => d.endpoints.find((x) => x.method === m && x.path === p).bodyFrom;

test('Java: @NotNull/@NotBlank/@NotEmpty are mandatory; constraints honoured; optional, static and @Pattern fields skipped; nested + enum + list', () => {
  assert.deepEqual(body('POST', '/api/users'), { username: 'stringxx', email: 'authprobe@example.com', age: 18, role: 'ADMIN', tags: ['string'], address: { city: 'string' } });
});
test('Java record with @NotNull component', () => assert.deepEqual(body('PUT', '/api/users/{id}'), { displayName: 'string' }));
test('Kotlin: non-null without default is mandatory; nullable and defaulted are not', () => assert.deepEqual(body('POST', '/kt/orders'), { sku: 'string', qty: 1, price: 1 }));
test('C#: [Required, X] lists, required keyword, Range on a value type', () => assert.deepEqual(body('POST', '/api/widgets'), { Name: 'string', Contact: 'authprobe@example.com', Quantity: 1, OwnerId: '00000000-0000-4000-8000-000000000001' }));
test('NestJS class-validator: IsOptional excluded', () => assert.deepEqual(body('POST', '/cats'), { name: 'string', age: 1, owner: 'authprobe@example.com' }));
test('Pydantic: Field(...), no-default fields mandatory; defaults/Optional excluded; Enum first value', () => {
  const b = { name: 'string', price: 1, email: 'authprobe@example.com', color: 'red' };
  assert.deepEqual(body('POST', '/py/items'), b); assert.deepEqual(body('PUT', '/py/items/{item_id}'), b);
});
test('Go: binding:"required" tags', () => assert.deepEqual(body('POST', '/go/signup'), { email: 'authprobe@example.com', password: 'Authprobe-1' }));
test('Rust: non-Option fields without serde default', () => assert.deepEqual(body('POST', '/rs/todos'), { title: 'string', done: true }));
test('Laravel FormRequest rules: required fields, in: and email', () => assert.deepEqual(body('POST', '/php/posts'), { title: 'string', email: 'authprobe@example.com', status: 'draft' }));
test('dynamic languages: fields read from the handler (named handler, destructuring, Flask)', () => {
  assert.deepEqual(body('POST', '/js/register'), { email: 'authprobe@example.com', password: 'Authprobe-1' });
  assert.deepEqual(body('PATCH', '/js/profile'), { displayName: 'string' });
  assert.deepEqual(body('POST', '/flask/login'), { password: 'Authprobe-1', username: 'string' });
  assert.match(from('PATCH', '/js/profile'), /inferred/);
});
test('provenance and honest accounting: unknown POST is counted, DELETE without body is not', () => {
  assert.match(from('POST', '/cats'), /CreateCatDto \(cats\.controller\.ts\)/);
  assert.equal(body('POST', '/js/nothing'), undefined);
  assert.deepEqual(d.bodies.unknownEndpoints, ['POST /js/nothing']);
  assert.ok(d.bodies.fromSource >= 9);
});
test('a spec body always wins over source models', () => {
  const r = discoverEndpoints({ root: join(here, '../fixtures/sample-repo') });
  assert.ok(r.endpoints.every((e) => !e.bodyFrom || e.refs.some((x) => x.source === 'code')));
});
