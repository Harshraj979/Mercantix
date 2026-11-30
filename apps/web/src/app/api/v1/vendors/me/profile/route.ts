import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { mapVendor } from '@/lib/server/mappers';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({
      where: { ownerUserId: auth.user.sub },
      include: { documents: true, bankAccount: true },
    });

    if (!vendor) {
      return NextResponse.json({ message: 'Vendor profile not found' }, { status: 404 });
    }
    return NextResponse.json(mapVendor(vendor));
  } catch (err) {
    console.error('Vendor profile error:', err);
    return NextResponse.json({ message: 'Failed to load vendor profile' }, { status: 500 });
  }
}
