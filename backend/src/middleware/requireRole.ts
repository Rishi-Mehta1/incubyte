import type { Role } from '@prisma/client';
import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError';

type RoleInput = Role | 'user' | 'admin';

/**
 * Restricts access to authenticated users holding one of the allowed roles.
 */
export function requireRole(...allowedRoles: RoleInput[]): RequestHandler {
  const normalized = new Set(allowedRoles.map((role) => role.toUpperCase()));

  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!normalized.has(req.user.role.toUpperCase())) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }

    next();
  };
}
