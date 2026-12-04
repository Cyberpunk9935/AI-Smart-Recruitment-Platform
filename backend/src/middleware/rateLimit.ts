import { Request, Response, NextFunction } from 'express';

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  message?: string;
  keyGenerator?: (req: Request) => string;
}

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

/**
 * Rate limiting middleware
 * Uses an isolated store per limiter instance and tracks requests by IP (or custom key).
 */
export function rateLimit(config: RateLimitConfig) {
  const {
    windowMs,
    maxRequests,
    message = 'Too many requests, please try again later',
    keyGenerator,
  } = config;
  const store: RateLimitStore = {};

  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyGenerator
      ? keyGenerator(req)
      : req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();

    if (!store[key]) {
      store[key] = {
        count: 0,
        resetTime: now + windowMs,
      };
    }

    const record = store[key];

    if (now > record.resetTime) {
      record.count = 0;
      record.resetTime = now + windowMs;
    }

    record.count++;

    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - record.count));
    res.setHeader('X-RateLimit-Reset', record.resetTime);

    if (record.count > maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'Too Many Requests',
        message,
        retryAfter: Math.ceil((record.resetTime - now) / 1000),
      });
    }

    next();
  };
}

/**
 * Specific rate limit preset for screening operations
 * 10 requests per minute
 */
export const screeningRateLimit = rateLimit({
  windowMs: 60 * 1000,
  maxRequests: 10,
  message: 'Screening rate limit exceeded. Maximum 10 requests per minute allowed.',
});

/**
 * Specific rate limit preset for analytics export
 * 100 requests per hour
 */
export const analyticsRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  maxRequests: 100,
  message: 'Analytics rate limit exceeded. Maximum 100 requests per hour allowed.',
});

/**
 * Specific rate limit preset for authentication attempts
 * 10 attempts per 15 minutes per IP + normalized email
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  keyGenerator: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${ip}:${email}`;
  },
});

/**
 * Strict rate limit for password recovery requests
 * 5 requests per 15 minutes per IP + email
 */
export const passwordResetRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many password reset requests. Please try again in 15 minutes.',
  keyGenerator: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `reset:${ip}:${email}`;
  },
});
