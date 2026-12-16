import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import type { SessionBundle } from '../application/auth-service.js';

export const SESSION_COOKIE = 'ps_session';
export const CSRF_COOKIE = 'ps_csrf';

const baseCookie = {
  path: '/',
  sameSite: 'lax' as const,
  secure: config.isProduction,
};

export function setSessionCookies(reply: FastifyReply, bundle: SessionBundle): void {
  const maxAge = Math.max(0, Math.floor((bundle.expiresAt.getTime() - Date.now()) / 1000));
  reply.setCookie(SESSION_COOKIE, bundle.token, {
    ...baseCookie,
    httpOnly: true,
    maxAge,
  });
  // Readable by the web app for the X-CSRF-Token double-submit header.
  reply.setCookie(CSRF_COOKIE, bundle.csrfToken, {
    ...baseCookie,
    httpOnly: false,
    maxAge,
  });
}

export function clearSessionCookies(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, { ...baseCookie, httpOnly: true });
  reply.clearCookie(CSRF_COOKIE, { ...baseCookie, httpOnly: false });
}

export function readSessionToken(request: FastifyRequest): string | null {
  const cookies = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies;
  return cookies?.[SESSION_COOKIE] ?? null;
}

export function readCsrfToken(request: FastifyRequest): string | null {
  const cookies = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies;
  return cookies?.[CSRF_COOKIE] ?? null;
}
