import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import config from '@config/index';
import defaultPrisma from '@config/prisma';

export const AUTH_COOKIE_NAME = 'auth_token';

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    role: string;
    firstName?: string | null;
    lastName?: string | null;
    candidateId?: string | null;
    isActive?: boolean;
  };
}

export interface TokenPayload {
  userId: string;
  email: string;
  roleVersion?: number;
}

export const parseCookies = (cookieHeader?: string): Record<string, string> => {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce<Record<string, string>>((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        acc[key] = decodeURIComponent(val);
      } catch {
        acc[key] = val;
      }
    }
    return acc;
  }, {});
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, config.JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
};

export const generateToken = (
  userId: string,
  email: string,
  roleVersion: number = 1,
  rememberMe: boolean = false
) => {
  const expiresIn = rememberMe ? '30d' : (config.JWT_EXPIRE || '1d');
  return jwt.sign({ userId, email, roleVersion }, config.JWT_SECRET as string, {
    expiresIn: expiresIn as any,
  });
};

export const setAuthCookie = (res: Response, token: string, rememberMe: boolean = false) => {
  const isProd = config.NODE_ENV === 'production';
  const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
};

export const clearAuthCookie = (res: Response) => {
  const isProd = config.NODE_ENV === 'production';
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
  });
};

export const extractTokenFromRequest = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    return cookies[AUTH_COOKIE_NAME];
  }
  return null;
};

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = extractTokenFromRequest(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Your session has expired. Please sign in again.',
      });
    }

    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        error: 'Your session has expired. Please sign in again.',
      });
    }

    const dbUser = await defaultPrisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        candidateId: true,
        isActive: true,
        accountStatus: true,
        roleVersion: true,
      },
    });

    if (!dbUser || !dbUser.isActive || (dbUser.accountStatus && dbUser.accountStatus !== 'ACTIVE')) {
      return res.status(401).json({
        success: false,
        error: 'Your session has expired. Please sign in again.',
      });
    }

    if (
      decoded.roleVersion !== undefined &&
      dbUser.roleVersion !== undefined &&
      decoded.roleVersion !== dbUser.roleVersion
    ) {
      return res.status(401).json({
        success: false,
        error: 'Your session has expired. Please sign in again.',
      });
    }

    req.userId = dbUser.id;
    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
      candidateId: dbUser.candidateId,
      isActive: dbUser.isActive,
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      error: 'Authentication failed',
    });
  }
};

export default authMiddleware;
