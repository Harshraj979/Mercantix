import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';
import { mapProduct } from '@/lib/server/mappers';
import { invalidateCatalogCache } from '@/lib/server/redis';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    const existing = await prisma.product.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }
    if (!auth.user.roles.includes(RoleName.ADMIN) && existing.vendorId !== vendor?.id) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const updated = await prisma.product.update({
      where: { id: params.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.price !== undefined ? { price: Number(body.price) } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
      },
      include: {
        vendor: { select: { storeName: true } },
        category: { select: { name: true } },
        inventory: true,
        images: { orderBy: { position: 'asc' } },
        variants: { include: { inventory: true } },
      },
    });

    await invalidateCatalogCache(updated.slug);

    return NextResponse.json(mapProduct(updated));
  } catch (err) {
    console.error('Update product error:', err);
    return NextResponse.json({ message: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, [RoleName.VENDOR, RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    const existing = await prisma.product.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }
    if (!auth.user.roles.includes(RoleName.ADMIN) && existing.vendorId !== vendor?.id) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    await prisma.product.delete({ where: { id: params.id } });
    await invalidateCatalogCache(existing.slug);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error('Delete product error:', err);
    return NextResponse.json({ message: 'Failed to delete product' }, { status: 500 });
  }
}
