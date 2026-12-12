/**
 * Canonical human-friendly fallback messages for every error code defined in
 * docs/openapi.yaml and the Express backend.
 */
export const ERROR_CODE_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Please check your input and try again.',
  UNAUTHORIZED: 'Please sign in to continue.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested item could not be found.',
  EVENT_NOT_FOUND: 'Event not found.',
  BOOKING_NOT_FOUND: 'Booking not found.',
  CONFLICT: 'This action conflicts with the current state.',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists.',
  DUPLICATE_EVENT_CODE: 'An event with this code already exists.',
  EVENT_HAS_BOOKINGS: 'Cannot delete an event that has existing bookings.',
  EVENT_SOLD_OUT: 'This event is sold out.',
  INSUFFICIENT_SEATS: 'Not enough seats remain for your request.',
  EVENT_ALREADY_STARTED: 'This event has already started.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a few minutes and try again.',
  NOT_IMPLEMENTED: 'This feature is not available yet.',
  INTERNAL_SERVER_ERROR: 'Something went wrong on the server. Please try again.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Please try again shortly.',
  NETWORK_ERROR: 'Unable to reach the server. Please check your connection and try again.',
  HTTP_ERROR: 'The request could not be completed. Please try again.',
};

const OPAQUE_SERVER_CODES = new Set([
  'INTERNAL_SERVER_ERROR',
  'SERVICE_UNAVAILABLE',
  'TOO_MANY_REQUESTS',
  'HTTP_ERROR',
  'NETWORK_ERROR',
]);

function looksLikeRawJsonOrTrace(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return true;
  if (/^(ZodError|PrismaClient|SyntaxError|TypeError):/i.test(trimmed)) return true;
  return false;
}

function fallbackByHttpStatus(status: number): string {
  switch (status) {
    case 400:
      return ERROR_CODE_MESSAGES.VALIDATION_ERROR!;
    case 401:
      return ERROR_CODE_MESSAGES.UNAUTHORIZED!;
    case 403:
      return ERROR_CODE_MESSAGES.FORBIDDEN!;
    case 404:
      return ERROR_CODE_MESSAGES.NOT_FOUND!;
    case 409:
      return ERROR_CODE_MESSAGES.CONFLICT!;
    case 429:
      return ERROR_CODE_MESSAGES.TOO_MANY_REQUESTS!;
    case 503:
      return ERROR_CODE_MESSAGES.SERVICE_UNAVAILABLE!;
    default:
      return status >= 500
        ? ERROR_CODE_MESSAGES.INTERNAL_SERVER_ERROR!
        : ERROR_CODE_MESSAGES.HTTP_ERROR!;
  }
}

export function formatApiErrorMessage(
  code: string,
  status: number,
  serverMessage?: string,
): string {
  const mapped = ERROR_CODE_MESSAGES[code];
  if (OPAQUE_SERVER_CODES.has(code) && mapped) {
    if (code === 'HTTP_ERROR' && serverMessage && !looksLikeRawJsonOrTrace(serverMessage)) {
      return serverMessage;
    }
    return mapped;
  }

  if (serverMessage && !looksLikeRawJsonOrTrace(serverMessage)) {
    return serverMessage;
  }

  return mapped ?? fallbackByHttpStatus(status);
}
