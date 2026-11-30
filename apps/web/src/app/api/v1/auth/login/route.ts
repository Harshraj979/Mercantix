import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma, bcrypt } from '@mercantix/database';
import { RoleName, UserStatus } from '@mercantix/contracts';
import { hashToken, setRefreshCookie, signAccessToken, signRefreshToken } from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ message: 'Email and password are required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
      include: { roles: { include: { role: true } } },
    });

    if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
      return NextResponse.json({ message: 'Invalid email or password' }, { status: 401 });
    }

    if (user.status !== 'ACTIVE') {
      return NextResponse.json({ message: 'Account is not active' }, { status: 403 });
    }

    const roles = user.roles.map((ur) => ur.role.name as RoleName);
    const sessionId = crypto.randomUUID();
    const payload = { sub: user.id, email: user.email, roles, sessionId };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshTokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent: req.headers.get('user-agent') || undefined,
      },
    });

    const res = NextResponse.json({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        isEmailVerified: user.isEmailVerified,
        status: user.status as UserStatus,
        roles,
        createdAt: user.createdAt,
      },
    });
    setRefreshCookie(res, refreshToken);
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
