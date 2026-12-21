import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { EnrollmentStatus, UserRole } from '@prisma/client';
import { env, isProduction } from '../config/env';
import { prisma } from '../config/prisma';

export const ACCESS_COOKIE_NAME = 'es_access';
export const REFRESH_COOKIE_NAME = 'es_refresh';
export const ADMIN_RETURN_COOKIE_NAME = 'es_admin_return';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  enrollmentStatus: EnrollmentStatus;
  cohortId: string | null;
  emailVerifiedAt: Date | null;
  accessBlockedReason: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export interface AdminReturnPayload {
  sub: string;
  impersonatingUserId: string;
  type: 'admin_return';
}

export function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role, type: 'access' } satisfies JwtPayload, env.JWT_SECRET, {
    expiresIn: `${env.ACCESS_TOKEN_TTL_MINUTES}m`,
    issuer: 'academy.extremesolutions.com.ng',
    audience: 'academy.extremesolutions.com.ng',
  });
}

export function signAdminReturnToken(adminId: string, impersonatingUserId: string): string {
  return jwt.sign(
    { sub: adminId, impersonatingUserId, type: 'admin_return' } satisfies AdminReturnPayload,
    env.JWT_SECRET,
    {
      expiresIn: '2h',
      issuer: 'academy.extremesolutions.com.ng',
      audience: 'academy.extremesolutions.com.ng',
    }
  );
}

export function setAdminReturnCookie(res: Response, token: string): void {
  const baseOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.cookie(ADMIN_RETURN_COOKIE_NAME, token, {
    ...baseOptions,
    path: '/',
    maxAge: 2 * 60 * 60 * 1000,
  });
}

export function clearAdminReturnCookie(res: Response): void {
  const baseOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.clearCookie(ADMIN_RETURN_COOKIE_NAME, { ...baseOptions, path: '/' });
}

export function verifyAdminReturnCookie(req: Request): AdminReturnPayload | null {
  try {
    const token = req.cookies?.[ADMIN_RETURN_COOKIE_NAME];
    if (!token) return null;
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'academy.extremesolutions.com.ng',
      audience: 'academy.extremesolutions.com.ng',
    }) as Partial<AdminReturnPayload>;
    if (decoded.type !== 'admin_return' || !decoded.sub || !decoded.impersonatingUserId) {
      return null;
    }
    return decoded as AdminReturnPayload;
  } catch {
    return null;
  }
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const baseOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseOptions,
    path: '/',
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60 * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions,
    path: '/api/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  const baseOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.clearCookie(ACCESS_COOKIE_NAME, { ...baseOptions, path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...baseOptions, path: '/api/auth' });
  res.clearCookie(ADMIN_RETURN_COOKIE_NAME, { ...baseOptions, path: '/' });
}

/**
 * Verifies the HTTP-only access JWT cookie and loads live user state from DB
 * so suspended/revoked accounts are blocked immediately.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'academy.extremesolutions.com.ng',
      audience: 'academy.extremesolutions.com.ng',
    }) as JwtPayload;

    if (decoded.type !== 'access' || !decoded.sub) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        enrollmentStatus: true,
        cohortId: true,
        emailVerifiedAt: true,
        accessBlockedReason: true,
      },
    });

    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid.' });
  }
}

/**
 * Strict RBAC middleware.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource.' });
      return;
    }
    next();
  };
}

/**
 * Enforces that a student has paid tuition (ACTIVE or GRADUATED) before accessing
 * cohort content, assignments, exams, or certificates. Admins always pass.
 */
export function requireActiveEnrollment(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role === UserRole.ADMIN) {
    next();
    return;
  }
  if (req.user.enrollmentStatus === EnrollmentStatus.SUSPENDED) {
    res.status(403).json({
      error:
        req.user.accessBlockedReason ||
        'Your portal access is temporarily restricted due to an outstanding tuition balance. Please settle your balance on the checkout page.',
      enrollmentStatus: req.user.enrollmentStatus,
      blocked: true,
      accessBlockedReason: req.user.accessBlockedReason,
    });
    return;
  }
  if (
    req.user.enrollmentStatus !== EnrollmentStatus.ACTIVE &&
    req.user.enrollmentStatus !== EnrollmentStatus.GRADUATED
  ) {
    res.status(402).json({
      error: 'Active enrollment required. Please complete tuition payment to unlock the Academy portal.',
      enrollmentStatus: req.user.enrollmentStatus,
    });
    return;
  }
  next();
}

/**
 * Global error handler that never leaks stack traces or sensitive details in responses.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (!isProduction) {
    console.error('[API Error]', err);
  }
  res.status(500).json({ error: 'An internal server error occurred.' });
}
