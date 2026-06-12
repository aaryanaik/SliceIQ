/**
 * auth.ts (middleware) — JWT verification middleware.
 *
 * Reads the Authorization header, verifies the Bearer token using the
 * JWT_SECRET, then attaches customerId and customerEmail to the request
 * object for downstream route handlers.
 */

import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, ApiError } from '../types';

interface JwtPayload {
  customerId: string;
  email: string;
  iat: number;
  exp: number;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err: ApiError = {
      error: 'UNAUTHORIZED',
      code: '401',
      message: 'Missing or malformed Authorization header. Expected: Bearer <token>',
    };
    res.status(401).json(err);
    return;
  }

  const token = authHeader.slice(7); // strip "Bearer "

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET not configured');

    const payload = jwt.verify(token, secret) as JwtPayload;
    req.customerId = payload.customerId;
    req.customerEmail = payload.email;
    next();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid token';
    const apiErr: ApiError = {
      error: 'UNAUTHORIZED',
      code: '401',
      message: msg,
    };
    res.status(401).json(apiErr);
  }
}
