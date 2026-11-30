import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapVendor } from '@/lib/server/mappers';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const existing = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (existing) {
      return NextResponse.json({ message: 'Vendor profile already exists' }, { status: 409 });
    }

    const { storeName, slug, description } = await req.json();
    if (!storeName || !String(storeName).trim()) {
      return NextResponse.json({ message: 'storeName is required' }, { status: 400 });
    }

    const rawSlug = (slug || storeName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const vendor = await prisma.$transaction(async (tx) => {
      const vendorRole = await tx.role.upsert({
        where: { name: RoleName.VENDOR },
        update: {},
        create: { name: RoleName.VENDOR },
      });

      await tx.userRole.upsert({
        where: { userId_roleId: { userId: auth.user.sub, roleId: vendorRole.id } },
        update: {},
        create: { userId: auth.user.sub, roleId: vendorRole.id },
      });

      return tx.vendor.create({
        data: {
          ownerUserId: auth.user.sub,
          storeName: String(storeName).trim(),
          slug: `${rawSlug}-${Date.now().toString(36).slice(-4)}`,
          description: description || null,
        },
        include: { documents: true, bankAccount: true },
      });
    });

    return NextResponse.json(mapVendor(vendor), { status: 201 });
  } catch (err) {
    console.error('Create vendor error:', err);
    return NextResponse.json({ message: 'Failed to create vendor profile' }, { status: 500 });
  }
}
