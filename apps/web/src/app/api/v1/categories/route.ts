import { NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { cacheGet, cacheSet } from '@/lib/server/redis';

export async function GET() {
  const start = performance.now();
  try {
    const cacheKey = 'categories:all';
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
      orderBy: { name: 'asc' },
    });

    await cacheSet(cacheKey, categories, 300);

    return NextResponse.json(categories, {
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
