import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../application/errors.js';
import { ProviderError } from '../ports/provider-errors.js';
import { logger } from '../logger.js';
import { config } from '../config.js';

function envelope(
  request: FastifyRequest,
  code: string,
  message: string,
  details?: unknown,
) {
  return {
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
      requestId: request.id,
    },
  };
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send(envelope(request, 'not_found', 'Endpoint not found'));
  });

  app.setErrorHandler((error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof AppError) {
      reply.status(error.statusCode).send(envelope(request, error.code, error.message, error.details));
      return;
    }
    if (error instanceof ZodError) {
      reply.status(400).send(
        envelope(
          request,
          'validation_failed',
          'Check the highlighted fields',
          error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
      return;
    }
    if (error instanceof ProviderError) {
      if (error.configuration) {
        logger.error({ err: error }, 'provider configuration error');
        reply
          .status(503)
          .send(envelope(request, 'provider_not_configured', 'A provider is not configured'));
        return;
      }
      if (error.network) {
        reply
          .status(503)
          .send(envelope(request, 'provider_unavailable', 'The provider is temporarily unavailable'));
        return;
      }
      if (error.code === 'unsupported_region') {
        reply.status(422).send(envelope(request, 'unsupported_region', error.message));
        return;
      }
      const status = error.status >= 400 && error.status < 500 ? 422 : 503;
      reply
        .status(status)
        .send(
          envelope(
            request,
            error.code === 'insufficient_balance' ? 'insufficient_provider_balance' : error.code,
            error.message,
          ),
        );
      return;
    }
    if ((error as any).code === '23505') {
      reply.status(409).send(envelope(request, 'conflict', 'That record already exists'));
      return;
    }
    if ((error as any).code === '23503') {
      reply.status(409).send(envelope(request, 'conflict', 'That record is still referenced'));
      return;
    }
    if ((error as FastifyError).validation) {
      reply
        .status(400)
        .send(envelope(request, 'validation_failed', (error as FastifyError).message));
      return;
    }
    if ((error as any).code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      reply.status(413).send(envelope(request, 'payload_too_large', 'Request body is too large'));
      return;
    }
    const frameworkStatus = (error as FastifyError).statusCode;
    if (typeof frameworkStatus === 'number' && frameworkStatus >= 400 && frameworkStatus < 500) {
      reply
        .status(frameworkStatus)
        .send(
          envelope(
            request,
            frameworkStatus === 429 ? 'rate_limited' : ((error as FastifyError).code ?? 'bad_request'),
            frameworkStatus === 429 ? 'Too many attempts. Try again shortly.' : error.message,
          ),
        );
      return;
    }

    logger.error({ err: error, requestId: request.id }, 'unhandled request error');
    reply
      .status(500)
      .send(
        envelope(
          request,
          'internal_error',
          config.isProduction ? 'Something went wrong' : (error as Error).message,
        ),
      );
  });
}
