import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma, bcrypt } from '@mercantix/database';
import { RoleName, UserStatus } from '@mercantix/contracts';
import { hashToken, setRefreshCookie, signAccessToken, signRefreshToken } from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password, role } = await req.json();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !password || String(password).length < 8) {
      return NextResponse.json(
        { message: 'Valid email and password (min 8 characters) are required' },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ message: 'Email is already registered' }, { status: 409 });
    }

    // Never allow self-assigning ADMIN via public registration
    const targetRole: RoleName =
      role === RoleName.VENDOR ? RoleName.VENDOR : RoleName.BUYER;

    const passwordHash = await bcrypt.hash(String(password), 12);
    const sessionId = crypto.randomUUID();

    const user = await prisma.$transaction(async (tx) => {
      const roleRecord = await tx.role.upsert({
        where: { name: targetRole },
        update: {},
        create: { name: targetRole },
      });

      return tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          roles: {
            create: { roleId: roleRecord.id },
          },
        },
      });
    });

    const roles = [targetRole];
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

    const res = NextResponse.json(
      {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          isEmailVerified: user.isEmailVerified,
          status: user.status as UserStatus,
          roles,
          createdAt: user.createdAt,
        },
      },
      { status: 201 },
    );
    setRefreshCookie(res, refreshToken);
    return res;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
