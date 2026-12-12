import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError';
import { verifyToken } from '../lib/jwt';

/**
 * Verifies the Bearer JWT in the Authorization header and attaches `req.user`.
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header) {
    next(new AppError(401, 'UNAUTHORIZED', 'Missing Authorization header'));
    return;
  }

  const [scheme, token, ...extra] = header.split(' ');
  if (scheme !== 'Bearer' || !token || extra.length > 0) {
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid Authorization header format'));
    return;
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(err);
  }
};
