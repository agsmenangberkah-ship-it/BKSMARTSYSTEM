import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createJwt,
  hashPassword,
  hashToken,
  parseCookieHeader,
  verifyJwt,
  verifyPassword,
} from './authLogic';

const TEST_SECRET = 'a'.repeat(48);

test('scrypt password hashing and verification succeed for valid password and reject wrong password', () => {
  const hash = hashPassword('SandiBKSmart2026!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('SandiBKSmart2026!', hash), true);
  assert.equal(verifyPassword('SalahPassword123', hash), false);
});

test('JWT HS256 signs, verifies claims, and rejects tampered or expired tokens', () => {
  const now = 1_700_000_000;
  const token = createJwt({ sub: 4, role: 'GURU_BK' }, TEST_SECRET, 900, now);

  const valid = verifyJwt(token, TEST_SECRET, now + 100);
  assert.ok(valid);
  assert.equal(valid.sub, 4);
  assert.equal(valid.role, 'GURU_BK');

  // Tampered signature
  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(verifyJwt(tampered, TEST_SECRET, now + 100), null);

  // Expired token
  assert.equal(verifyJwt(token, TEST_SECRET, now + 901), null);
});

test('hashToken produces deterministic SHA-256 hex digest', () => {
  const h1 = hashToken('refresh-sample-token');
  const h2 = hashToken('refresh-sample-token');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
  assert.notEqual(h1, hashToken('different-token'));
});

test('parseCookieHeader extracts cookies cleanly', () => {
  const parsed = parseCookieHeader('bksmart_refresh=abc123; theme=light');
  assert.equal(parsed.bksmart_refresh, 'abc123');
  assert.equal(parsed.theme, 'light');
  assert.deepEqual(parseCookieHeader(undefined), {});
});
