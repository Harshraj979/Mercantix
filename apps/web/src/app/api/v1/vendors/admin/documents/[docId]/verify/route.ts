import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { RoleName } from '@mercantix/contracts';
import { requireAuth } from '@/lib/server/auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { docId: string } },
) {
  const auth = requireAuth(req, [RoleName.ADMIN]);
  if ('error' in auth) return auth.error;

  try {
    const { verificationStatus } = await req.json();
    const doc = await prisma.vendorDocument.update({
      where: { id: params.docId },
      data: { verificationStatus },
    });
    return NextResponse.json(doc);
  } catch (err) {
    console.error('Verify doc error:', err);
    return NextResponse.json({ message: 'Failed to update document status' }, { status: 500 });
  }
}
