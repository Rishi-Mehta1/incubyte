import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';

export interface TokenPayload {
  sub: string;
  role: Role;
}

export interface SignTokenOptions {
  expiresIn?: string | number;
  secret?: string;
}

/**
 * Signs a JWT carrying `sub` (user ID) and `role` claims.
 */
export function signToken(payload: TokenPayload, options: SignTokenOptions = {}): string {
  const secret = options.secret ?? env.JWT_SECRET;
  const expiresIn = (options.expiresIn ?? env.JWT_EXPIRES_IN) as jwt.SignOptions['expiresIn'];

  return jwt.sign({ role: payload.role }, secret, {
    subject: payload.sub,
    expiresIn,
  });
}

/**
 * Verifies a JWT and returns its `sub` and `role` claims, throwing 401 AppError on failure.
 */
export function verifyToken(token: string, secret?: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, secret ?? env.JWT_SECRET);

    if (typeof decoded !== 'object' || decoded === null || typeof decoded.sub !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
    }

    const role: unknown = decoded.role;
    if (role !== 'USER' && role !== 'ADMIN') {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
    }

    return {
      sub: decoded.sub,
      role,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
  }
}
