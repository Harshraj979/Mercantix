import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapVendor } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));

    const [vendors, total] = await Promise.all([
      prisma.vendor.findMany({
        include: { documents: true, bankAccount: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.vendor.count(),
    ]);

    return NextResponse.json({
      data: vendors.map(mapVendor),
      meta: { total },
    });
  } catch (err) {
    console.error('Admin vendors error:', err);
    return NextResponse.json({ message: 'Failed to load vendors' }, { status: 500 });
  }
}
