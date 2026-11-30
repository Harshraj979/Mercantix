import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@mercantix/database';
import { requireAuth } from '@/lib/server/auth';

export async function PUT(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const vendor = await prisma.vendor.findUnique({ where: { ownerUserId: auth.user.sub } });
    if (!vendor) {
      return NextResponse.json({ message: 'Create store profile first' }, { status: 404 });
    }

    const { accountHolder, bankName, accountNumber, ifscCode } = await req.json();
    if (!accountHolder || !bankName || !accountNumber || !ifscCode) {
      return NextResponse.json({ message: 'All bank account fields are required' }, { status: 400 });
    }

    const bankAccount = await prisma.vendorBankAccount.upsert({
      where: { vendorId: vendor.id },
      update: { accountHolder, bankName, accountNumber, ifscCode },
      create: { vendorId: vendor.id, accountHolder, bankName, accountNumber, ifscCode },
    });

    return NextResponse.json(bankAccount);
  } catch (err) {
    console.error('Save bank account error:', err);
    return NextResponse.json({ message: 'Failed to save bank account' }, { status: 500 });
  }
}
