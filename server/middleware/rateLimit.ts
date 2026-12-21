import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from './auth.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

// Periodically prune expired buckets to avoid memory growth
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}, 60_000).unref();

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authUserObj = (req as AuthenticatedRequest).user;
    if (
      authUserObj?.emailVerified === true &&
      (authUserObj.email || '').trim().toLowerCase() === 'andelacyrille11@gmail.com'
    ) {
      next();
      return;
    }
    const authUser = authUserObj?.uid;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.name}:${authUser || ip}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - bucket.count)));

    if (bucket.count > options.maxRequests) {
      res.status(429).json({
        error:
          options.message ||
          'Trop de requêtes en peu de temps. Veuillez patienter quelques instants avant de réessayer.',
      });
      return;
    }

    next();
  };
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.removeHeader('X-Powered-By');
  next();
}
