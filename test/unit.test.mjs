import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { endpointsFromOpenApi, endpointsFromList, markPublic } from '../dist/index.js';
import { algNone, badSignature, tamperedClaims, weakHmac, untrustedKeyRef, decodeJwt } from '../dist/jwt.js';
import { redact } from '../dist/tokens.js';
import { sign } from '../fixtures/vulnerable-api.mjs';

const t = sign({ sub: 'alice', scope: 'read', exp: 4102444800 });

test('jwt: alg:none has empty signature and original claims', () => {
  const d = decodeJwt(algNone(t));
  assert.equal(d.header.alg, 'none'); assert.equal(d.signature, ''); assert.equal(d.payload.sub, 'alice');
});
test('jwt: bad signature differs only in signature; tampered keeps old signature but changes claims', () => {
  assert.equal(badSignature(t).split('.').slice(0, 2).join('.'), t.split('.').slice(0, 2).join('.'));
  assert.notEqual(badSignature(t).split('.')[2], t.split('.')[2]);
  const x = tamperedClaims(t);
  assert.equal(x.split('.')[2], t.split('.')[2]);
  assert.equal(decodeJwt(x).payload.sub, 'tampered-subject');
});
test('jwt: weakHmac / untrustedKeyRef really are HS256 over an empty key', () => {
  for (const x of [weakHmac(t), untrustedKeyRef(t)]) {
    const [h, p, s] = x.split('.');
    const expect = createHmac('sha256', '').update(`${h}.${p}`).digest('base64url');
    assert.equal(s, expect);
    assert.equal(decodeJwt(x).header.alg, 'HS256');
  }
  assert.match(decodeJwt(untrustedKeyRef(t)).header.kid, /\.\.\//);
});
test('jwt helpers return null for non-JWT input', () => {
  for (const f of [algNone, badSignature, tamperedClaims, weakHmac, untrustedKeyRef]) assert.equal(f('not-a-jwt'), null);
});
test('redact removes bearer values and known secrets (including in URLs)', () => {
  const secret = 'abcDEF1234567890';
  const out = redact(`GET /x?access_token=${secret} Authorization: Bearer zzz.yyy.xxx`, [secret]);
  assert.ok(!out.includes(secret) && !out.includes('zzz.yyy.xxx'));
});
test('openapi: explicit empty security and optional ({}) security are public; scopes are collected', () => {
  const eps = endpointsFromOpenApi({
    security: [{ b: [] }],
    paths: {
      '/a': { get: { security: [] } },
      '/b': { get: { security: [{}, { b: [] }] } },
      '/c/{id}': { get: { security: [{ o: ['admin', 'ops'] }] } },
      '/d': { get: {} },
    },
  });
  const by = Object.fromEntries(eps.map((e) => [e.path, e]));
  assert.equal(by['/a'].public, true); assert.equal(by['/b'].public, true);
  assert.equal(by['/d'].public, false);
  assert.deepEqual(by['/c/{id}'].scopes, ['admin', 'ops']);
  assert.equal(by['/c/{id}'].requestPath, '/c/1');
});
test('endpoints list parsing ignores comments; markPublic supports prefix wildcard', () => {
  const eps = markPublic(endpointsFromList('# c\nGET /health\nget /docs/a\n'), ['/docs/*']);
  assert.equal(eps.length, 2); assert.equal(eps[1].public, true); assert.equal(eps[0].public, false);
});
