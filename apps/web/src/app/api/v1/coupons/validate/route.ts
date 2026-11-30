import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { validateCouponForSubtotal } from '@/lib/server/commerce';

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if ('error' in auth) return auth.error;

  try {
    const { code, subtotal } = await req.json();
    if (!code) {
      return NextResponse.json({ message: 'Coupon code is required' }, { status: 400 });
    }
    const result = await validateCouponForSubtotal(String(code), Number(subtotal) || 0);
    return NextResponse.json(result);
  } catch (err) {
    console.error('Validate coupon error:', err);
    return NextResponse.json({ message: 'Failed to validate coupon' }, { status: 500 });
  }
}
