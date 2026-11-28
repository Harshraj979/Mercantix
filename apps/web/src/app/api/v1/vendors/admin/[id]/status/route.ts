import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { sendEmail } from '@/lib/server/email';
import { mapVendor } from '@/lib/server/mappers';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const { status, commissionRate } = await req.json();
    const updated = await prisma.vendor.update({
      where: { id: params.id },
      data: {
        status,
        ...(commissionRate !== undefined ? { commissionRate: Number(commissionRate) } : {}),
      },
      include: { documents: true, bankAccount: true, owner: { select: { email: true } } },
    });

    const recipient = updated.owner?.email;
    if (recipient) {
      await sendEmail({
        to: recipient,
        subject: `Mercantix Vendor Application: ${updated.status}`,
        html: `<p>Your store <strong>${updated.storeName}</strong> status is now <strong>${updated.status}</strong>.</p>`,
      });
    }

    return NextResponse.json(mapVendor(updated));
  } catch (err) {
    console.error('Update vendor status error:', err);
    return NextResponse.json({ message: 'Failed to update vendor status' }, { status: 500 });
  }
}
