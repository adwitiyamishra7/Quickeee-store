/**
 * Promotional coupons catalog for VERGE.
 * Includes flat discounts, percentage discounts with strict maximum caps,
 * tiered minimum order thresholds, and one expired coupon so both
 * Available and Unavailable sections demonstrate real validation rules.
 */

export const COUPONS = [
  {
    code: 'WELCOME150',
    title: 'Flat ₹150 Off First Order',
    description: 'Enjoy ₹150 off your order across sneakers and essentials.',
    type: 'flat',
    value: 150,
    maxDiscount: null,
    minOrder: 500,
    expiryDate: '2027-06-30',
    tag: 'Welcome',
  },
  {
    code: 'VERGE10',
    title: '10% Off Up to ₹600',
    description: 'Save 10% on orders of ₹999 or more. Maximum savings capped at ₹600.',
    type: 'percent',
    value: 10,
    maxDiscount: 600,
    minOrder: 999,
    expiryDate: '2027-03-31',
    tag: 'Popular',
  },
  {
    code: 'STRIDE250',
    title: 'Flat ₹250 Off Rotation Picks',
    description: 'Take ₹250 straight off when your bag reaches ₹1,999.',
    type: 'flat',
    value: 250,
    maxDiscount: null,
    minOrder: 1999,
    expiryDate: '2027-04-30',
    tag: 'Flat Deal',
  },
  {
    code: 'DROP20',
    title: '20% Off Up to ₹1,200',
    description: 'Celebrate seasonal drops with 20% off orders ₹4,500 and above (max ₹1,200).',
    type: 'percent',
    value: 20,
    maxDiscount: 1200,
    minOrder: 4500,
    expiryDate: '2027-05-15',
    tag: 'Best Value',
  },
  {
    code: 'ARCHIVE750',
    title: 'Flat ₹750 Off Archive Pairs',
    description: 'Unlock ₹750 savings on curated orders worth ₹7,999 or more.',
    type: 'flat',
    value: 750,
    maxDiscount: null,
    minOrder: 7999,
    expiryDate: '2027-03-15',
    tag: 'High Cart',
  },
  {
    code: 'COLLECTOR15',
    title: '15% Off Up to ₹1,500',
    description: 'For collectors building a rotation: 15% off above ₹10,000, capped at ₹1,500.',
    type: 'percent',
    value: 15,
    maxDiscount: 1500,
    minOrder: 10000,
    expiryDate: '2027-08-31',
    tag: 'VIP',
  },
  {
    code: 'MONSOON500',
    title: 'Flat ₹500 Off Monsoon Edit',
    description: 'Seasonal monsoon campaign credit valid on orders above ₹2,000.',
    type: 'flat',
    value: 500,
    maxDiscount: null,
    minOrder: 2000,
    expiryDate: '2026-09-30',
    tag: 'Expired',
  },
];

export function getCouponByCode(rawCode) {
  if (!rawCode) return null;
  const normalized = String(rawCode).trim().toUpperCase();
  return COUPONS.find((coupon) => coupon.code === normalized) ?? null;
}
