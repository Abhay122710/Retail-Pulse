import { CartItem } from '../types';

export interface PricingBreakdown {
  rawSubtotal: number;       // Catalog MRP (e.g. ₹2,999)
  productDiscount: number;   // Catalog discount (e.g. 15% = ₹450)
  sellingSubtotal: number;   // MRP - Catalog discount (e.g. ₹2,549)
  couponCode: string | null; // e.g. 'PULSE10'
  couponDiscount: number;    // e.g. 10% on sellingSubtotal = ₹255
  netSubtotal: number;       // sellingSubtotal - couponDiscount (e.g. ₹2,294)
  taxRate: number;           // 0.18 (18% GST)
  taxAmount: number;         // Math.round(netSubtotal * 0.18) (e.g. ₹413)
  shippingCost: number;      // 0 if netSubtotal >= 999 else 99
  totalAmount: number;       // netSubtotal + taxAmount + shippingCost (e.g. ₹2,707)
  itemCount: number;         // Total items in cart
}

/**
 * Single authoritative pricing calculation used across:
 * - Cart Sidebar
 * - Checkout Modal
 * - Order Persistence (db.ts)
 * - Invoices & Confirmation
 */
export function calculateCartPricing(cartItems: CartItem[], appliedCoupon: string | null): PricingBreakdown {
  let rawSubtotal = 0;
  let productDiscount = 0;
  let itemCount = 0;

  for (const item of cartItems) {
    const qty = Math.max(1, item.quantity);
    itemCount += qty;
    const itemRaw = item.product.price * qty;
    const discPercent = Math.max(0, Math.min(100, item.product.discount || 0));
    const disc = Math.round(item.product.price * (discPercent / 100)) * qty;
    rawSubtotal += itemRaw;
    productDiscount += disc;
  }

  const sellingSubtotal = Math.max(0, rawSubtotal - productDiscount);

  // Validate coupon (PULSE10 gives 10% off selling subtotal)
  let couponDiscount = 0;
  const normalizedCoupon = appliedCoupon ? appliedCoupon.trim().toUpperCase() : null;
  if (normalizedCoupon === 'PULSE10' && sellingSubtotal > 0) {
    couponDiscount = Math.round(sellingSubtotal * 0.10);
  }

  const netSubtotal = Math.max(0, sellingSubtotal - couponDiscount);
  const taxRate = 0.18;
  const taxAmount = cartItems.length > 0 ? Math.round(netSubtotal * taxRate) : 0;
  const shippingCost = cartItems.length === 0 ? 0 : netSubtotal >= 999 ? 0 : 99;
  const totalAmount = netSubtotal + taxAmount + shippingCost;

  return {
    rawSubtotal,
    productDiscount,
    sellingSubtotal,
    couponCode: couponDiscount > 0 ? normalizedCoupon : null,
    couponDiscount,
    netSubtotal,
    taxRate,
    taxAmount,
    shippingCost,
    totalAmount,
    itemCount,
  };
}
