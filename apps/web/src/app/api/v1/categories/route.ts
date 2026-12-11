import { NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { cacheGet, cacheSet } from '@/lib/server/redis';

export async function GET() {
  const start = performance.now();
  try {
    const cacheKey = 'categories:all:v2';
    const cached = await cacheGet<any[]>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
          'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
        },
      });
    }

    const categories = await prisma.category.findMany({
      include: {
        _count: { select: { products: { where: { status: 'ACTIVE' } } } },
      },
      orderBy: { name: 'asc' },
    });

    const childSumByParent = new Map<string, number>();
    for (const c of categories) {
      if (c.parentId) {
        childSumByParent.set(
          c.parentId,
          (childSumByParent.get(c.parentId) || 0) + c._count.products,
        );
      }
    }

    const payload = categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        parentId: c.parentId,
        productCount: c._count.products + (childSumByParent.get(c.id) || 0),
      }))
      .filter((c) => c.productCount > 0);

    await cacheSet(cacheKey, payload, 300);

    return NextResponse.json(payload, {
      headers: {
        'X-Cache': 'MISS',
        'X-Response-Time': `${Math.round(performance.now() - start)}ms`,
      },
    });
  } catch (err) {
    console.error('Categories error:', err);
    return NextResponse.json({ message: 'Failed to load categories' }, { status: 500 });
  }
}
