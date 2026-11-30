import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const result = await prisma.outboxEvent.updateMany({
      where: { publishedAt: null },
      data: { publishedAt: new Date() },
    });
    return NextResponse.json({ processed: result.count, failed: 0 });
  } catch (err) {
    console.error('Outbox flush error:', err);
    return NextResponse.json({ message: 'Failed to flush outbox' }, { status: 500 });
  }
}
