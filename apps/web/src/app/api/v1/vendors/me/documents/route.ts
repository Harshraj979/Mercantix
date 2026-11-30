import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (!vendor) {
      return NextResponse.json({ message: 'Create store profile first' }, { status: 404 });
    }

    const { documentType, storageKey } = await req.json();
    if (!documentType || !storageKey) {
      return NextResponse.json(
        { message: 'documentType and storageKey are required' },
        { status: 400 },
      );
    }

    const doc = await prisma.vendorDocument.create({
      data: {
        vendorId: vendor.id,
        documentType,
        storageKey,
      },
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    console.error('Add vendor document error:', err);
    return NextResponse.json({ message: 'Failed to add KYC document' }, { status: 500 });
  }
}
