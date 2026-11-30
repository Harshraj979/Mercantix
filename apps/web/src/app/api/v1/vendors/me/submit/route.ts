import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';
import { mapVendor } from '@/lib/server/mappers';

export async function POST(req: NextRequest) {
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
    if (!vendor.bankAccount || vendor.documents.length === 0) {
      return NextResponse.json(
        { message: 'Please add a payout bank account and at least one KYC document before submitting' },
        { status: 400 },
      );
    }

    const updated = await prisma.vendor.update({
      where: { id: vendor.id },
      data: { status: 'UNDER_REVIEW' },
      include: { documents: true, bankAccount: true },
    });

    return NextResponse.json(mapVendor(updated));
  } catch (err) {
    console.error('Submit vendor error:', err);
    return NextResponse.json({ message: 'Failed to submit application' }, { status: 500 });
  }
}
