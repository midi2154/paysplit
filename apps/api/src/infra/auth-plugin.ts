import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import type { AuthenticatedSession } from '../application/auth-service.js';
import type { Container } from '../container.js';
import { isKycApproved, getActiveSalaryAccount } from '../application/rule-service.js';
import { Errors } from '../application/errors.js';
import { sha256, safeEqual } from '../application/crypto.js';
import { readSessionToken, readCsrfToken } from './cookies.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthenticatedSession | null;
    rawBody?: Buffer;
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireEmailVerified: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireKyc: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireSalaryAccount: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export default fp<{ container: Container }>(async function authPlugin(app, options) {
  const { container } = options;
  app.decorateRequest('auth', null);
  app.decorateRequest('rawBody', undefined);

  app.decorate('authenticate', async function authenticate(request: FastifyRequest) {
    const token = readSessionToken(request);
    if (!token) throw Errors.unauthorized();
    const session = await container.auth.authenticate(token);
    if (!session) throw Errors.unauthorized('Your session has expired. Sign in again.');
    request.auth = session;

    if (!SAFE_METHODS.has(request.method)) {
      const header = request.headers['x-csrf-token'];
      const cookieToken = readCsrfToken(request);
      const provided = Array.isArray(header) ? header[0] : header;
      if (!provided || !cookieToken) {
        throw Errors.forbidden('Missing CSRF token');
      }
      if (!safeEqual(provided, cookieToken)) {
        throw Errors.forbidden('Invalid CSRF token');
      }
      if (!safeEqual(sha256(provided), session.session.csrfHash)) {
        throw Errors.forbidden('Invalid CSRF token');
      }
    }
  });

  app.decorate('requireEmailVerified', async function requireEmailVerified(request: FastifyRequest) {
    if (!request.auth) throw Errors.unauthorized();
    if (!request.auth.user.emailVerifiedAt) throw Errors.emailNotVerified();
  });

  app.decorate('requireKyc', async function requireKyc(request: FastifyRequest) {
    if (!request.auth) throw Errors.unauthorized();
    if (!(await isKycApproved(request.auth.user.id))) throw Errors.kycRequired();
  });

  app.decorate('requireSalaryAccount', async function requireSalaryAccount(request: FastifyRequest) {
    if (!request.auth) throw Errors.unauthorized();
    if (!(await isKycApproved(request.auth.user.id))) throw Errors.kycRequired();
    const account = await getActiveSalaryAccount(request.auth.user.id);
    if (!account) throw Errors.providerRejected('Your salary account is not active yet');
  });

  app.decorate('requireAdmin', async function requireAdmin(request: FastifyRequest) {
    if (!request.auth) throw Errors.unauthorized();
    if (request.auth.user.role !== 'admin') throw Errors.forbidden('Admin access required');
  });
});
