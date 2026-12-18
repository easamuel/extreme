import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env, isProduction } from '../config/env';
import { generateSecureToken } from '../utils/crypto';

export const CSRF_COOKIE_NAME = 'es_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Helmet with strict Content Security Policy (CSP) aligned with OWASP guidelines.
 */
export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://sdk.monnify.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.bunny.net'],
      fontSrc: ["'self'", 'https://fonts.bunny.net'],
      imgSrc: ["'self'", 'data:', 'https://academy.extremesolutions.com.ng', 'https://extremesolutions.com.ng'],
      frameSrc: [
        "'self'",
        'https://www.youtube.com',
        'https://www.youtube-nocookie.com',
        'https://iframe.mediadelivery.net',
        'https://customer-*.cloudflarestream.com',
        'https://sdk.monnify.com',
        'https://checkout.monnify.com',
      ],
      connectSrc: ["'self'", env.CORS_ORIGIN, 'https://api.monnify.com', 'https://sandbox.monnify.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: isProduction
    ? { maxAge: 31536000, includeSubDomains: true, preload: true }
    : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

/**
 * General API rate limiter.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

/**
 * Strict rate limiter for authentication endpoints (brute-force defense).
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes and try again.' },
});

/**
 * Strict rate limiter for exam submission & violation endpoints.
 */
export const examRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Exam request rate exceeded. Please contact an administrator if this persists.' },
});

/**
 * Rate limiter for webhook endpoints.
 */
export const webhookRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Webhook rate limit exceeded.' },
});

/**
 * Issues a readable CSRF token cookie (Double-Submit Cookie Pattern) if absent.
 */
export function ensureCsrfCookie(req: Request, res: Response, next: NextFunction): void {
  if (!req.cookies?.[CSRF_COOKIE_NAME]) {
    const token = generateSecureToken(24);
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false, // Must be readable by SPA to send in X-CSRF-Token header
      secure: isProduction,
      sameSite: 'strict',
      path: '/',
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    });
  }
  next();
}

/**
 * Enforces CSRF protection on all state-changing API requests (POST, PUT, PATCH, DELETE),
 * exempting server-to-server webhooks authenticated via HMAC-SHA512.
 */
export function verifyCsrfToken(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  // Webhooks authenticate via HMAC-SHA512 signature, not browser cookies
  if (req.path.startsWith('/api/webhooks/')) {
    next();
    return;
  }

  // In automated unit/integration tests when explicitly opted in via test env, still allow testing CSRF
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.header(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    res.status(403).json({ error: 'Invalid or missing CSRF token.' });
    return;
  }

  next();
}
