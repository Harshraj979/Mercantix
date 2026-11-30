import { NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(categories);
  } catch (err) {
    console.error('Categories error:', err);
    return NextResponse.json({ message: 'Failed to load categories' }, { status: 500 });
  }
}
