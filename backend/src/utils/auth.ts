import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import type { UserRole } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  mobile: string;
  role: UserRole;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
}

export function generateOtp(): string {
  if (config.nodeEnv === 'development') {
    return '123456';
  }
  return Math.floor(100000 + Math.random() * 900000).toString();
}
