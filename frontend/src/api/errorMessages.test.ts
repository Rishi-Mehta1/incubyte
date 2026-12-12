import { describe, expect, it } from 'vitest';
import { ERROR_CODE_MESSAGES, formatApiErrorMessage } from './errorMessages';

describe('errorMessages', () => {
  it('maps every documented OpenAPI and backend error code to a human message', () => {
    for (const [code, message] of Object.entries(ERROR_CODE_MESSAGES)) {
      const formatted = formatApiErrorMessage(code, 400);
      expect(formatted).toBe(message);
      expect(formatted.trim().startsWith('{')).toBe(false);
    }
  });

  it('never exposes raw JSON or internal traces', () => {
    expect(
      formatApiErrorMessage('VALIDATION_ERROR', 400, '[{"path":["name"],"message":"Required"}]'),
    ).toBe(ERROR_CODE_MESSAGES.VALIDATION_ERROR);

    expect(
      formatApiErrorMessage('INTERNAL_SERVER_ERROR', 500, 'PrismaClientKnownRequestError: ...'),
    ).toBe(ERROR_CODE_MESSAGES.INTERNAL_SERVER_ERROR);

    expect(formatApiErrorMessage('SERVICE_UNAVAILABLE', 503, '{"status":"down"}')).toBe(
      ERROR_CODE_MESSAGES.SERVICE_UNAVAILABLE,
    );
  });

  it('preserves clean human server details for domain errors', () => {
    expect(
      formatApiErrorMessage('CONFLICT', 409, "Event code 'SEED-CONCERT-01' already exists"),
    ).toBe("Event code 'SEED-CONCERT-01' already exists");
    expect(formatApiErrorMessage('INSUFFICIENT_SEATS', 409, 'Only 3 seat(s) available')).toBe(
      'Only 3 seat(s) available',
    );
  });
});
