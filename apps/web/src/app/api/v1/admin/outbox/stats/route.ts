import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const [pending, deadLetter, totalProcessed] = await Promise.all([
      prisma.outboxEvent.count({ where: { publishedAt: null, retryCount: { lt: 5 } } }),
      prisma.outboxEvent.count({ where: { publishedAt: null, retryCount: { gte: 5 } } }),
      prisma.outboxEvent.count({ where: { publishedAt: { not: null } } }),
    ]);

    return NextResponse.json({ pending, deadLetter, totalProcessed });
  } catch (err) {
    console.error('Outbox stats error:', err);
    return NextResponse.json({ message: 'Failed to load outbox stats' }, { status: 500 });
  }
}
