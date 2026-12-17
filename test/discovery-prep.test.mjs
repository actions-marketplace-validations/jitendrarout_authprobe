import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { samplePattern, parseValidationErrors, patchBody, convertBody, headerHints } from '../dist/prep.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const FIX = fileURLToPath(new URL('../fixtures/resolve', import.meta.url));
const list = spawnSync('node', [CLI, '--list', '--repo', FIX], { encoding: 'utf8' }).stdout;
const has = (line) => assert.ok(list.split('\n').some((l) => l.replace(/\s+/g, ' ').startsWith(line)), `missing: ${line}`);

test('discovery: Java class+method paths, array bases, constants', () => {
  has('GET /v1/items/{id}'); has('GET /v2/items/{id}'); has('GET /v1/things/{id}'); has('GET /v2/things/{id}');
});
test('discovery: JAX-RS and Micronaut', () => { has('GET /jaxrs/list/{id}'); has('POST /jaxrs'); has('GET /mn/hello'); has('POST /mn/make'); });
test('discovery: Express nested router mounts across files', () => { has('GET /api/v1/ping'); has('GET /api/v1/users/me'); has('POST /api/v1/things'); });
test('discovery: FastAPI prefixes (f-strings) and Flask blueprint prefix', () => { has('GET /v3/api/orders/{order_id}'); has('GET /adm/stats'); });
test('discovery: auth annotations (public, privileged, roles) and required headers', () => {
  assert.match(list, /\/v1\/public\/ping.*\[public\]/);
  assert.match(list, /\/v1\/admin\/purge.*\[privileged\].*ADMIN/);
  assert.match(list, /\/v1\/items\/\{id\}.*X-Tenant/);
  assert.match(list, /\/v1\/notes.*consumes: application\/vnd\.x\+json/);
});

test('prep: samplePattern yields a string matching the pattern', () => {
  const s = samplePattern('^[A-Z]{3}-\\d{4}$'); assert.match(s, /^[A-Z]{3}-\d{4}$/);
});
test('prep: parseValidationErrors reads FastAPI, Spring and generic shapes', () => {
  const fa = parseValidationErrors(JSON.stringify({ detail: [{ loc: ['body', 'name'], msg: 'field required', type: 'value_error.missing' }] }));
  assert.equal(fa[0].field, 'name');
  const sp = parseValidationErrors(JSON.stringify({ errors: [{ field: 'email', defaultMessage: 'must not be null' }] }));
  assert.equal(sp[0].field, 'email');
  assert.deepEqual(parseValidationErrors('plain text, no structure'), []);
});
test('prep: patchBody fills missing fields and reports what changed', () => {
  const { body, changed } = patchBody({}, [{ field: 'email', message: 'must not be null' }, { field: 'address.zip', message: 'must not be blank' }]);
  assert.ok('email' in body && body.address && 'zip' in body.address);
  assert.equal(changed.length, 2);
});
test('prep: convertBody json to form and xml', () => {
  assert.match(convertBody('{"a":"1"}', 'application/x-www-form-urlencoded'), /a=1/);
  assert.match(convertBody('{"a":"1"}', 'application/xml'), /<a>1<\/a>/);
  assert.equal(convertBody('not json', 'application/xml'), null);
});
test('prep: headerHints extracts required header names', () => {
  assert.ok(headerHints("Required request header 'X-Tenant' is not present").includes('X-Tenant'));
});
