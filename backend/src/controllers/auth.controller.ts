import type { RequestHandler } from 'express';
import { loginSchema, registerSchema } from '../schemas/auth.schema';
import { authService } from '../services/auth.service';

export const authController = {
  register: (async (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body);
      const result = await authService.register(input);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  login: (async (req, res, next) => {
    try {
      const input = loginSchema.parse(req.body);
      const result = await authService.login(input);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,
};
