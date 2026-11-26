import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../db.ts';
import type { UserAccount } from '../db.ts';

const AUTH_SECRET = process.env.AUTH_SECRET || 'scholarfind-jwt-secret-session-key-2026';

export interface TokenPayload {
  userId: string;
  email: string;
  role: 'student' | 'admin';
  name: string;
  exp: number;
}

export class AuthService {
  /**
   * Generates a signed token
   */
  public generateToken(user: UserAccount): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 // 7 days
    };
    const payloadEncoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', AUTH_SECRET)
      .update(`${header}.${payloadEncoded}`)
      .digest('base64url');

    return `${header}.${payloadEncoded}.${signature}`;
  }

  /**
   * Verifies and decodes a signed token
   */
  public verifyToken(token: string): TokenPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;

      const [header, payloadEncoded, signature] = parts;
      const expectedSignature = crypto
        .createHmac('sha256', AUTH_SECRET)
        .update(`${header}.${payloadEncoded}`)
        .digest('base64url');

      if (signature !== expectedSignature) return null;

      const payload: TokenPayload = JSON.parse(Buffer.from(payloadEncoded, 'base64url').toString('utf-8'));
      if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        return null; // Expired
      }
      return payload;
    } catch {
      return null;
    }
  }

  /**
   * Express middleware to authenticate optional or required token
   */
  public extractUser(req: Request): TokenPayload | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.split(' ')[1];
    return this.verifyToken(token);
  }
}

export const authService = new AuthService();

// Middleware: Require logged in user
export function requireAuth(req: Request & { user?: TokenPayload }, res: Response, next: NextFunction) {
  const user = authService.extractUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

// Middleware: Require admin user
export function requireAdmin(req: Request & { user?: TokenPayload }, res: Response, next: NextFunction) {
  const user = authService.extractUser(req);
  if (!user || user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden. Admin privileges required.' });
    return;
  }
  req.user = user;
  next();
}
