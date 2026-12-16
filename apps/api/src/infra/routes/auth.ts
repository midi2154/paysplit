import type { FastifyRequest } from 'fastify';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { sessionUser } from '../../application/profile-service.js';
import { clearSessionCookies, readSessionToken, setSessionCookies } from '../cookies.js';
import { Errors } from '../../application/errors.js';

export function requestMeta(request: FastifyRequest) {
  const ua = request.headers['user-agent'];
  return {
    ip: request.ip ?? null,
    userAgent: typeof ua === 'string' ? ua.slice(0, 300) : null,
  };
}

export function idempotencyKey(request: FastifyRequest): string {
  const header = request.headers['idempotency-key'];
  const value = Array.isArray(header) ? header[0] : header;
  if (!value || value.length < 8 || value.length > 255) {
    throw Errors.validation('Send an Idempotency-Key header (8–255 characters)');
  }
  return value;
}

export function registerAuthRoutes(app: any, container: Container): void {
  app.post(
    '/auth/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Register an account and send an email verification link',
        body: registerSchema,
        security: [],
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const body = request.body;
      await container.auth.register({
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        password: body.password,
        ...requestMeta(request),
      });
      reply.status(201);
      return {
        message:
          'Check your email for a verification link. If this address can be registered, the message is on its way.',
      };
    },
  );

  app.post(
    '/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Sign in with email and password',
        body: loginSchema,
        security: [],
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const body = request.body;
      const result = await container.auth.login({
        email: body.email,
        password: body.password,
        existingToken: readSessionToken(request),
        ...requestMeta(request),
      });
      setSessionCookies(reply, result.session);
      return {
        user: sessionUser(result.user),
        csrfToken: result.session.csrfToken,
        expiresAt: result.session.expiresAt.toISOString(),
        newDevice: result.newDevice,
      };
    },
  );

  app.post(
    '/auth/logout',
    {
      schema: { tags: ['Auth'], summary: 'Sign out and revoke the session', security: [] },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const token = readSessionToken(request);
      if (token) await container.auth.revokeSession(token);
      clearSessionCookies(reply);
      reply.status(204);
      return null;
    },
  );

  app.get(
    '/auth/me',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Auth'], summary: 'Current user, profile, KYC and salary account' },
    },
    async (request: any) => {
      return container.profile.me(request.auth!.user.id);
    },
  );

  app.post(
    '/auth/verify-email',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Verify an email address with a single-use token',
        body: verifyEmailSchema,
        security: [],
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const { token } = request.body;
      const meta = requestMeta(request);
      const user = await container.auth.verifyEmail(token, meta.ip, meta.userAgent);
      const existingToken = readSessionToken(request);
      const existing = existingToken ? await container.auth.authenticate(existingToken) : null;
      if (!existing) {
        const session = await container.auth.createSession(user.id, meta.ip, meta.userAgent);
        setSessionCookies(reply, session);
      }
      return container.profile.me(user.id);
    },
  );

  app.post(
    '/auth/resend-verification',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Resend the email verification link',
        body: resendVerificationSchema,
        security: [],
      },
      config: { rateLimit: { max: 3, timeWindow: '10 minutes' } },
    },
    async (request: any, reply: any) => {
      await container.auth.resendVerification(request.body.email);
      reply.status(202);
      return {
        message: 'If that address needs verification, a new link is on its way.',
      };
    },
  );

  app.post(
    '/auth/forgot-password',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Request a password reset link',
        body: forgotPasswordSchema,
        security: [],
      },
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    async (request: any, reply: any) => {
      await container.auth.forgotPassword(request.body.email, request.ip ?? null);
      reply.status(202);
      return {
        message: 'If an account exists for that address, a reset link is on its way.',
      };
    },
  );

  app.post(
    '/auth/reset-password',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Reset a password with a single-use token',
        body: resetPasswordSchema,
        security: [],
      },
      config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
    },
    async (request: any, reply: any) => {
      await container.auth.resetPassword(
        request.body.token,
        request.body.password,
        request.ip ?? null,
      );
      clearSessionCookies(reply);
      return { message: 'Password updated. Sign in with your new password.' };
    },
  );

  app.post(
    '/auth/change-password',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Change the current password',
        body: changePasswordSchema,
      },
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    async (request: any, reply: any) => {
      await container.auth.changePassword({
        userId: request.auth!.user.id,
        currentPassword: request.body.currentPassword,
        password: request.body.password,
        currentToken: readSessionToken(request),
        ip: request.ip ?? null,
      });
      clearSessionCookies(reply);
      return { message: 'Password changed. Sign in again on other devices.' };
    },
  );
}
