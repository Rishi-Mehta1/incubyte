import type { RequestHandler } from 'express';
import { env } from '../config/env';

export type RequestLogWriter = (line: string) => void;

const defaultLogWriter: RequestLogWriter = (line) => {
  if (env.NODE_ENV !== 'test') {
    console.log(line);
  }
};

/**
 * Logs HTTP method, path (without query/body/headers), status code, and latency on response completion.
 */
export function createRequestLogger(writer: RequestLogWriter = defaultLogWriter): RequestHandler {
  return (req, res, next) => {
    const startNs = process.hrtime.bigint();

    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const line = `${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${elapsedMs.toFixed(1)}ms`;
      writer(line);
    });

    next();
  };
}
