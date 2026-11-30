import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName, UserStatus } from '@mercantix/contracts';
import {
  clearRefreshCookie,
  hashToken,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.json({ message: 'No refresh token' }, { status: 401 });
    }

    const decoded = verifyRefreshToken(token);
    if (!decoded) {
      const res = NextResponse.json({ message: 'Invalid refresh token' }, { status: 401 });
      clearRefreshCookie(res);
      return res;
    }

    const session = await prisma.session.findUnique({
      where: { id: decoded.sessionId },
      include: { user: { include: { roles: { include: { role: true } } } } },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      session.refreshTokenHash !== hashToken(token) ||
      session.user.status !== 'ACTIVE'
    ) {
      const res = NextResponse.json({ message: 'Session expired or revoked' }, { status: 401 });
      clearRefreshCookie(res);
      return res;
    }

    const roles = session.user.roles.map((ur) => ur.role.name as RoleName);
    const payload = {
      sub: session.user.id,
      email: session.user.email,
      roles,
      sessionId: session.id,
    };
    const accessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);

    await prisma.session.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: hashToken(newRefreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const res = NextResponse.json({
      accessToken,
      user: {
        id: session.user.id,
        email: session.user.email,
        isEmailVerified: session.user.isEmailVerified,
        status: session.user.status as UserStatus,
        roles,
        createdAt: session.user.createdAt,
      },
    });
    setRefreshCookie(res, newRefreshToken);
    return res;
  } catch (err) {
    console.error('Refresh error:', err);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
