export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  unauthorized: (message = 'Sign in to continue') =>
    new AppError(401, 'unauthorized', message),
  invalidCredentials: () =>
    new AppError(401, 'invalid_credentials', 'Email or password is incorrect'),
  emailNotVerified: () =>
    new AppError(403, 'email_not_verified', 'Verify your email address to continue'),
  kycRequired: () =>
    new AppError(
      403,
      'kyc_required',
      'Complete identity verification before using financial features',
    ),
  forbidden: (message = 'You do not have access to this resource') =>
    new AppError(403, 'forbidden', message),
  notFound: (what = 'Resource') => new AppError(404, 'not_found', `${what} not found`),
  conflict: (message: string, details?: unknown) =>
    new AppError(409, 'conflict', message, details),
  validation: (message: string, details?: unknown) =>
    new AppError(400, 'validation_failed', message, details),
  rateLimited: () =>
    new AppError(429, 'rate_limited', 'Too many attempts. Try again shortly.'),
  providerUnavailable: (message = 'Payment provider is temporarily unavailable') =>
    new AppError(503, 'provider_unavailable', message),
  providerRejected: (message: string, details?: unknown) =>
    new AppError(422, 'provider_rejected', message, details),
  internal: (message = 'Something went wrong') =>
    new AppError(500, 'internal_error', message),
  idempotencyConflict: () =>
    new AppError(
      409,
      'idempotency_conflict',
      'This idempotency key was already used with a different request',
    ),
  insufficientFunds: (message = 'Insufficient available funds') =>
    new AppError(422, 'insufficient_funds', message),
  limitExceeded: (message: string, details?: unknown) =>
    new AppError(422, 'limit_exceeded', message, details),
  nothingToSplit: () =>
    new AppError(422, 'nothing_to_split', 'There are no unallocated salary funds to split'),
  unsupportedRegion: (country: string) =>
    new AppError(
      422,
      'unsupported_region',
      `Identity verification is not supported for ${country} yet`,
    ),
};
