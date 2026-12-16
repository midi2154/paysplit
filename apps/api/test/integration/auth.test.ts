import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import {
  createHarness,
  latestEmail,
  parseCookies,
  resetDatabase,
  seedUser,
  verificationTokenFor,
} from '../helpers/harness.js';
import { db } from '../../src/db/client.js';
import { emailVerificationTokens, passwordResetTokens, sessions, users } from '../../src/db/schema.js';
import { sha256 } from '../../src/application/crypto.js';

let harness: Harness;

beforeAll(async () => {
  harness = await createHarness();
});

afterAll(async () => {
  await harness.app.close();
});

beforeEach(async () => {
  await resetDatabase();
});

const password = 'Test-Password-2026!';

async function register(email: string, remoteAddress = '10.0.0.10') {
  const response = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: {
      firstName: 'Ada',
      lastName: 'Obi',
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
    },
    remoteAddress,
  });
  return response;
}

describe('authentication', () => {
  it('registers, emails a verification link, verifies it and creates a session', async () => {
    const email = 'ada@example.com';
    const registerResponse = await register(email);
    expect(registerResponse.statusCode).toBe(201);
    expect(registerResponse.json().message).toMatch(/Check your email/);

    const [user] = await db.select().from(users).where(eq(users.email, email));
    expect(user).toBeDefined();
    expect(user!.emailVerifiedAt).toBeNull();
    // Passwords are hashed with argon2id, never stored in plaintext.
    expect(user!.passwordHash).not.toContain(password);
    expect(user!.passwordHash.startsWith('$argon2id$')).toBe(true);

    const token = await verificationTokenFor(email);
    const verifyResponse = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token },
    });
    expect(verifyResponse.statusCode).toBe(200);
    const cookies = parseCookies(verifyResponse.headers['set-cookie']);
    expect(cookies.ps_session).toBeTruthy();
    expect(cookies.ps_csrf).toBeTruthy();

    const me = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: `ps_session=${cookies.ps_session}; ps_csrf=${cookies.ps_csrf}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.emailVerified).toBe(true);
    expect(me.json().kyc.status).toBe('not_started');

    // Tokens are single use.
    const reuse = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token },
    });
    expect(reuse.statusCode).toBe(400);
  });

  it('does not reveal whether an email is already registered', async () => {
    const first = await register('duplicate@example.com');
    const second = await register('duplicate@example.com');
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json()).toEqual(first.json());
    const rows = await db.select().from(users).where(eq(users.email, 'duplicate@example.com'));
    expect(rows).toHaveLength(1);
  });

  it('rejects wrong passwords and rate-limits repeated attempts', async () => {
    const seeded = await seedUser(harness, { email: 'login@example.com', password });
    const wrong = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seeded.email, password: 'Wrong-Password-2026!' },
      remoteAddress: '10.0.0.20',
    });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json().error.code).toBe('invalid_credentials');

    let lastStatus = 0;
    for (let i = 0; i < 11; i += 1) {
      const response = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: seeded.email, password: 'Wrong-Password-2026!' },
        remoteAddress: '10.0.0.99',
      });
      lastStatus = response.statusCode;
    }
    expect(lastStatus).toBe(429);
  });

  it('rotates the session on login and revokes it on logout', async () => {
    const seeded = await seedUser(harness, { email: 'session@example.com', password });
    const first = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seeded.email, password },
      remoteAddress: '10.0.0.30',
    });
    expect(first.statusCode).toBe(200);
    const firstCookies = parseCookies(first.headers['set-cookie']);
    const firstCookieHeader = `ps_session=${firstCookies.ps_session}; ps_csrf=${firstCookies.ps_csrf}`;

    const second = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seeded.email, password },
      headers: { cookie: firstCookieHeader },
      remoteAddress: '10.0.0.31',
    });
    expect(second.statusCode).toBe(200);
    const secondCookies = parseCookies(second.headers['set-cookie']);
    expect(secondCookies.ps_session).not.toBe(firstCookies.ps_session);

    const oldSession = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: firstCookieHeader },
    });
    expect(oldSession.statusCode).toBe(401);

    const secondCookieHeader = `ps_session=${secondCookies.ps_session}; ps_csrf=${secondCookies.ps_csrf}`;
    const logout = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { cookie: secondCookieHeader, 'x-csrf-token': secondCookies.ps_csrf },
    });
    expect(logout.statusCode).toBe(204);
    const afterLogout = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: secondCookieHeader },
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('requires the CSRF double-submit header on unsafe authenticated methods', async () => {
    const seeded = await seedUser(harness, { email: 'csrf@example.com', password });
    const withoutCsrf = await harness.app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers: { cookie: `ps_session=${seeded.session.token}` },
      payload: { country: 'NG', phone: '08012345678' },
    });
    expect(withoutCsrf.statusCode).toBe(403);
    expect(withoutCsrf.json().error.code).toBe('forbidden');

    const withCsrf = await harness.app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers: seeded.headers,
      payload: { country: 'NG', phone: '08012345678' },
    });
    expect(withCsrf.statusCode).toBe(200);
    expect(withCsrf.json().profile.phone).toBe('+2348012345678');
  });

  it('resets a password with a single-use, expiring token', async () => {
    const seeded = await seedUser(harness, { email: 'reset@example.com', password });
    const forgot = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      payload: { email: seeded.email },
      remoteAddress: '10.0.0.40',
    });
    expect(forgot.statusCode).toBe(202);
    const email = await latestEmail(seeded.email);
    const match = /reset-password\?token=([A-Za-z0-9_-]+)/.exec(email.html);
    expect(match).toBeTruthy();
    const token = match![1]!;

    const newPassword = 'New-Password-2026!';
    const reset = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      payload: { token, password: newPassword, confirmPassword: newPassword },
    });
    expect(reset.statusCode).toBe(200);

    const oldLogin = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seeded.email, password },
      remoteAddress: '10.0.0.41',
    });
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seeded.email, password: newPassword },
      remoteAddress: '10.0.0.42',
    });
    expect(newLogin.statusCode).toBe(200);

    const reuse = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      payload: { token, password: 'Another-Password-2026!', confirmPassword: 'Another-Password-2026!' },
    });
    expect(reuse.statusCode).toBe(400);
  });

  it('rejects expired email-verification, password-reset and session credentials', async () => {
    // Expired verification token
    const email = 'expired@example.com';
    await register(email, '10.0.0.60');
    const token = await verificationTokenFor(email);
    const [user] = await db.select().from(users).where(eq(users.email, email));
    await db
      .update(emailVerificationTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(emailVerificationTokens.userId, user!.id));
    const verify = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token },
    });
    expect(verify.statusCode).toBe(400);

    // Expired reset token
    const seeded = await seedUser(harness, { email: 'expired-reset@example.com', password });
    await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      payload: { email: seeded.email },
      remoteAddress: '10.0.0.61',
    });
    const resetEmail = await latestEmail(seeded.email);
    const resetToken = /reset-password\?token=([A-Za-z0-9_-]+)/.exec(resetEmail.html)![1]!;
    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.userId, seeded.userId));
    const reset = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      payload: { token: resetToken, password: 'Expired-Password-2026!', confirmPassword: 'Expired-Password-2026!' },
    });
    expect(reset.statusCode).toBe(400);

    // Expired session
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.tokenHash, sha256(seeded.session.token)));
    const me = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: seeded.headers,
    });
    expect(me.statusCode).toBe(401);
  });

  it('only reflects the configured CORS origin', async () => {
    const allowed = await harness.app.inject({
      method: 'OPTIONS',
      url: '/api/v1/auth/login',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-method': 'POST',
      },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const denied = await harness.app.inject({
      method: 'OPTIONS',
      url: '/api/v1/auth/login',
      headers: {
        origin: 'https://evil.example',
        'access-control-request-method': 'POST',
      },
    });
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns a consistent error envelope with a request id', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/does-not-exist',
      headers: { 'x-request-id': 'test-request-123' },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error).toMatchObject({
      code: 'not_found',
      requestId: 'test-request-123',
    });
  });
});
