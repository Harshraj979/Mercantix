import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { clearRefreshCookie, REFRESH_COOKIE_NAME, verifyRefreshToken } from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
    if (token) {
      const decoded = verifyRefreshToken(token);
      if (decoded?.sessionId) {
        await prisma.session
          .updateMany({
            where: { id: decoded.sessionId, revokedAt: null },
            data: { revokedAt: new Date() },
          })
          .catch(() => {});
      }
    }
    const res = NextResponse.json({ success: true });
    clearRefreshCookie(res);
    return res;
  } catch {
    const res = NextResponse.json({ success: true });
    clearRefreshCookie(res);
    return res;
  }
}
