import {
  CartItemResponse,
  CartResponse,
  OrderResponse,
  OrderStatus,
  OrderItemStatus,
  PaymentStatus,
  ProductResponse,
  ProductStatus,
  VendorResponse,
  VendorStatus,
  DocumentStatus,
} from '@mercantix/contracts';

export function mapProduct(p: any): ProductResponse {
  return {
    id: p.id,
    vendorId: p.vendorId,
    vendorName: p.vendor?.storeName,
    categoryId: p.categoryId,
    categoryName: p.category?.name,
    name: p.name,
    slug: p.slug,
    description: p.description,
    tags: p.tags || [],
    price: Number(p.price),
    status: p.status as ProductStatus,
    availableQuantity: p.inventory?.availableQuantity ?? 0,
    reservedQuantity: p.inventory?.reservedQuantity ?? 0,
    images: (p.images || []).map((img: any) => ({
      id: img.id,
      productId: img.productId,
      storageKey: img.storageKey,
      altText: img.altText,
      position: img.position,
    })),
    variants: (p.variants || []).map((v: any) => ({
      id: v.id,
      productId: v.productId,
      sku: v.sku,
      attributes: (v.attributes || {}) as Record<string, any>,
      price: v.price != null ? Number(v.price) : null,
      availableQuantity: v.inventory?.availableQuantity ?? 0,
      reservedQuantity: v.inventory?.reservedQuantity ?? 0,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function mapCart(cart: any): CartResponse {
  const items: CartItemResponse[] = (cart.items || []).map((item: any) => {
    const unitPrice = Number(item.product.price);
    const availableStock = item.product.inventory?.availableQuantity ?? 0;
    return {
      id: item.id,
      cartId: item.cartId,
      productId: item.productId,
      productName: item.product.name,
      productSlug: item.product.slug,
      productPrice: unitPrice,
      productImage: item.product.images?.[0]?.storageKey ?? null,
      vendorId: item.product.vendorId,
      vendorName: item.product.vendor?.storeName,
      quantity: item.quantity,
      subtotal: Math.round(unitPrice * item.quantity * 100) / 100,
      isAvailable: item.product.status === 'ACTIVE' && availableStock >= item.quantity,
      availableStock,
    };
  });

  return {
    id: cart.id,
    buyerId: cart.buyerId,
    items,
    totalItems: items.reduce((s, i) => s + i.quantity, 0),
    subtotal: Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100,
    updatedAt: cart.updatedAt,
  };
}

export function mapOrder(order: any): OrderResponse {
  return {
    id: order.id,
    buyerId: order.buyerId,
    shippingAddressId: order.shippingAddressId,
    couponId: order.couponId,
    couponDiscount: Number(order.couponDiscount),
    status: order.status as OrderStatus,
    subtotal: Number(order.subtotal),
    tax: Number(order.tax),
    shippingFee: Number(order.shippingFee),
    platformFee: Number(order.platformFee),
    total: Number(order.total),
    currency: order.currency,
    idempotencyKey: order.idempotencyKey,
    orderItems: (order.orderItems || []).map((item: any) => ({
      id: item.id,
      orderId: item.orderId,
      vendorId: item.vendorId,
      vendorName: item.vendor?.storeName,
      productId: item.productId,
      productName: item.product?.name,
      productSlug: item.product?.slug,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      subtotal: Math.round(Number(item.unitPrice) * item.quantity * 100) / 100,
      status: item.status as OrderItemStatus,
      trackingNumber: item.trackingNumber,
      trackingCarrier: item.trackingCarrier,
    })),
    payment: order.payment
      ? {
          id: order.payment.id,
          orderId: order.payment.orderId,
          provider: order.payment.provider,
          providerReference: order.payment.providerReference,
          amount: Number(order.payment.amount),
          currency: order.payment.currency,
          status: order.payment.status as PaymentStatus,
          createdAt: order.payment.createdAt,
          updatedAt: order.payment.updatedAt,
        }
      : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function mapVendor(v: any): VendorResponse {
  return {
    id: v.id,
    ownerUserId: v.ownerUserId,
    storeName: v.storeName,
    slug: v.slug,
    description: v.description,
    status: v.status as VendorStatus,
    commissionRate: Number(v.commissionRate),
    documents: v.documents?.map((d: any) => ({
      id: d.id,
      vendorId: d.vendorId,
      documentType: d.documentType,
      storageKey: d.storageKey,
      verificationStatus: d.verificationStatus as DocumentStatus,
      createdAt: d.createdAt,
    })),
    bankAccount: v.bankAccount
      ? {
          id: v.bankAccount.id,
          vendorId: v.bankAccount.vendorId,
          accountHolder: v.bankAccount.accountHolder,
          bankName: v.bankAccount.bankName,
          accountNumber: v.bankAccount.accountNumber,
          ifscCode: v.bankAccount.ifscCode,
          isVerified: v.bankAccount.isVerified,
          createdAt: v.bankAccount.createdAt,
          updatedAt: v.bankAccount.updatedAt,
        }
      : null,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}
