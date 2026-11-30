import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { JwtPayload, RoleName } from '@mercantix/contracts';

const ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'mercantix-super-secret-access-token-key';
const REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'mercantix-super-secret-refresh-token-key';

export const REFRESH_COOKIE_NAME = 'mercantix_refresh_token';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

function signJwt(payload: Record<string, any>, secret: string, expiresInSeconds: number): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }));
  const sig = base64UrlEncode(crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest());
  return `${header}.${body}.${sig}`;
}

function verifyJwt<T>(token: string, secret: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest(),
  );
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function signAccessToken(payload: JwtPayload): string {
  return signJwt(payload, ACCESS_SECRET, 15 * 60);
}

export function signRefreshToken(payload: JwtPayload): string {
  return signJwt(payload, REFRESH_SECRET, 7 * 24 * 60 * 60);
}

export function verifyAccessToken(token: string): JwtPayload | null {
  return verifyJwt<JwtPayload>(token, ACCESS_SECRET);
}

export function verifyRefreshToken(token: string): JwtPayload | null {
  return verifyJwt<JwtPayload>(token, REFRESH_SECRET);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function requireAuth(
  req: NextRequest,
  allowedRoles?: RoleName[],
): { user: JwtPayload } | { error: NextResponse } {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { error: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }) };
  }
  const user = verifyAccessToken(authHeader.slice(7));
  if (!user) {
    return { error: NextResponse.json({ message: 'Invalid or expired token' }, { status: 401 }) };
  }
  if (allowedRoles && !allowedRoles.some((r) => user.roles?.includes(r))) {
    return { error: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  }
  return { user };
}

export function setRefreshCookie(res: NextResponse, refreshToken: string) {
  res.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearRefreshCookie(res: NextResponse) {
  res.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
