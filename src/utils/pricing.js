/**
 * Reusable pricing, discount, delivery, and coupon calculation engine.
 * All money values are stored as integer Indian Rupees (₹).
 *
 * Business rules (documented for review):
 * - Free delivery strictly above ₹999 (subtotal > 999); ₹49 otherwise.
 * - Minimum order values for delivery & coupons are evaluated against
 *   the order subtotal (after product discount, before coupon discount).
 * - Percentage coupons are rounded to the nearest rupee and capped at maxDiscount.
 * - Cash on Delivery is available strictly for final payable amounts below ₹5,000.
 */

import { getProductById } from '../data/products.js';
import { getCouponByCode } from '../data/coupons.js';

export const FREE_DELIVERY_THRESHOLD = 999;
export const DELIVERY_FEE = 49;
export const COD_MAX_AMOUNT = 5000;

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return inrFormatter.format(safe);
}

export function getDiscountPercent(mrp, price) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function getCartItemCount(cart) {
  if (!Array.isArray(cart)) return 0;
  return hydrateCart(cart).reduce((total, item) => total + item.quantity, 0);
}

export function isCouponExpired(coupon, now = new Date()) {
  if (!coupon?.expiryDate) return false;
  const expiryEnd = new Date(`${coupon.expiryDate}T23:59:59`);
  return now.getTime() > expiryEnd.getTime();
}

export function calculateCouponDiscount(coupon, subtotal) {
  if (!coupon || subtotal <= 0) return 0;
  if (coupon.type === 'flat') {
    return Math.min(coupon.value, subtotal);
  }
  if (coupon.type === 'percent') {
    const rawDiscount = Math.round((subtotal * coupon.value) / 100);
    const capped = coupon.maxDiscount
      ? Math.min(rawDiscount, coupon.maxDiscount)
      : rawDiscount;
    return Math.min(capped, subtotal);
  }
  return 0;
}

export function formatShortDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Evaluate whether a coupon can be applied for a given subtotal.
 * Returns structured eligibility metadata used by both Coupons screen and Bag.
 */
export function evaluateCoupon(coupon, subtotal, now = new Date()) {
  if (!coupon) {
    return {
      eligible: false,
      reason: 'Coupon code not found.',
      discountAmount: 0,
      shortfall: 0,
      expired: false,
    };
  }

  if (isCouponExpired(coupon, now)) {
    return {
      eligible: false,
      reason: `Expired on ${formatShortDate(coupon.expiryDate)}`,
      discountAmount: 0,
      shortfall: 0,
      expired: true,
    };
  }

  if (subtotal <= 0) {
    return {
      eligible: false,
      reason: `Add items worth ${formatINR(coupon.minOrder)} to unlock this coupon.`,
      discountAmount: 0,
      shortfall: coupon.minOrder,
      expired: false,
    };
  }

  if (subtotal < coupon.minOrder) {
    const shortfall = coupon.minOrder - subtotal;
    return {
      eligible: false,
      reason: `Add ${formatINR(shortfall)} more to unlock (min. order ${formatINR(coupon.minOrder)})`,
      discountAmount: 0,
      shortfall,
      expired: false,
    };
  }

  return {
    eligible: true,
    reason: '',
    discountAmount: calculateCouponDiscount(coupon, subtotal),
    shortfall: 0,
    expired: false,
  };
}

/**
 * Hydrate cart items with latest product catalog data so prices always stay accurate.
 */
export function hydrateCart(cart) {
  if (!Array.isArray(cart)) return [];
  return cart
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const product = getProductById(entry.productId);
      if (!product) return null;
      const quantity = Math.max(1, Math.min(10, Number(entry.quantity) || 1));
      const size = product.sizes.includes(entry.size)
        ? entry.size
        : product.defaultSize;
      return {
        productId: product.id,
        size,
        quantity,
        product,
        lineMrp: product.mrp * quantity,
        lineSubtotal: product.price * quantity,
        lineDiscount: (product.mrp - product.price) * quantity,
        discountPercent: getDiscountPercent(product.mrp, product.price),
      };
    })
    .filter(Boolean);
}

/**
 * Master price breakdown shared across Shopping Bag, Coupons, Checkout, and Order Receipt.
 */
export function calculateBagSummary(cart, appliedCouponCode = null, now = new Date()) {
  const items = hydrateCart(cart);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalMrp = items.reduce((sum, item) => sum + item.lineMrp, 0);
  const subtotal = items.reduce((sum, item) => sum + item.lineSubtotal, 0);
  const productDiscount = Math.max(0, totalMrp - subtotal);

  const coupon = appliedCouponCode ? getCouponByCode(appliedCouponCode) : null;
  const couponStatus = coupon ? evaluateCoupon(coupon, subtotal, now) : null;
  const isCouponValid = Boolean(couponStatus?.eligible);
  const couponDiscount = isCouponValid ? couponStatus.discountAmount : 0;

  // Free delivery strictly above ₹999 (i.e. ₹1,000+ is free, ₹999 or less incurs ₹49).
  const isFreeDelivery = subtotal > FREE_DELIVERY_THRESHOLD;
  const deliveryFee =
    subtotal === 0 ? 0 : isFreeDelivery ? 0 : DELIVERY_FEE;
  const amountForFreeDelivery =
    subtotal === 0 || isFreeDelivery
      ? 0
      : FREE_DELIVERY_THRESHOLD + 1 - subtotal;
  const freeDeliveryProgress =
    subtotal === 0
      ? 0
      : Math.min(100, Math.round((subtotal / (FREE_DELIVERY_THRESHOLD + 1)) * 100));

  const finalTotal = Math.max(0, subtotal - couponDiscount + deliveryFee);
  const totalSavings = productDiscount + couponDiscount + (subtotal > 0 && isFreeDelivery ? DELIVERY_FEE : 0);
  const isCodEligible = finalTotal > 0 && finalTotal < COD_MAX_AMOUNT;

  return {
    items,
    itemCount,
    totalMrp,
    subtotal,
    productDiscount,
    appliedCoupon: isCouponValid ? coupon : null,
    invalidCouponCode: appliedCouponCode && !isCouponValid ? appliedCouponCode : null,
    invalidCouponReason: appliedCouponCode && !isCouponValid ? couponStatus?.reason || 'Coupon no longer valid.' : '',
    couponDiscount,
    deliveryFee,
    isFreeDelivery,
    amountForFreeDelivery,
    freeDeliveryProgress,
    finalTotal,
    totalSavings,
    isCodEligible,
  };
}
