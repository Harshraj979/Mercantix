import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const addresses = await prisma.address.findMany({
      where: { userId: auth.user.sub },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return NextResponse.json(addresses);
  } catch (err) {
    console.error('List addresses error:', err);
    return NextResponse.json({ message: 'Failed to load addresses' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const { fullName, phone, line1, line2, city, state, postalCode, country = 'IN', isDefault = false } = body;

    if (!fullName || !line1 || !city || !state || !postalCode) {
      return NextResponse.json({ message: 'Missing required address fields' }, { status: 400 });
    }

    const address = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.address.updateMany({
          where: { userId: auth.user.sub, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          userId: auth.user.sub,
          fullName,
          phone: phone || null,
          line1,
          line2: line2 || null,
          city,
          state,
          postalCode,
          country,
          isDefault: Boolean(isDefault),
        },
      });
    });

    return NextResponse.json(address, { status: 201 });
  } catch (err) {
    console.error('Create address error:', err);
    return NextResponse.json({ message: 'Failed to save address' }, { status: 500 });
  }
}
