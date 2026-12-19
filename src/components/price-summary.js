/**
 * Shared price breakdown component used on Shopping Bag, Checkout, and Order Receipt.
 */

import { formatINR } from '../utils/pricing.js';
import { escapeHtml, icons } from '../utils/dom.js';

export function renderPriceBreakdown(summary, { showCouponBox = false, showSavingsPill = true } = {}) {
  const {
    itemCount,
    totalMrp,
    productDiscount,
    appliedCoupon,
    couponDiscount,
    deliveryFee,
    isFreeDelivery,
    finalTotal,
    totalSavings,
  } = summary;

  const couponBoxHtml = showCouponBox
    ? appliedCoupon
      ? `
        <div class="coupon-box is-applied">
          <div class="coupon-box__info">
            <span class="text-success" aria-hidden="true">${icons.tag}</span>
            <div>
              <div class="coupon-box__code">${escapeHtml(appliedCoupon.code)}</div>
              <div class="coupon-box__sub">Saving ${formatINR(couponDiscount)} on this order</div>
            </div>
          </div>
          <div style="display:flex;gap:0.25rem;align-items:center;">
            <a href="#/coupons" class="btn btn--ghost btn--sm">Change</a>
            <button type="button" class="btn btn--danger-ghost" data-action="remove-coupon" aria-label="Remove coupon ${escapeHtml(appliedCoupon.code)}">
              Remove
            </button>
          </div>
        </div>
      `
      : `
        <div class="coupon-box">
          <div class="coupon-box__info">
            <span class="text-secondary" aria-hidden="true">${icons.tag}</span>
            <div>
              <div class="coupon-box__label">Apply a coupon</div>
              <div class="coupon-box__sub">Flat &amp; % discounts available</div>
            </div>
          </div>
          <a href="#/coupons" class="btn btn--secondary btn--sm">View Offers</a>
        </div>
      `
    : '';

  return `
    ${couponBoxHtml}
    <div class="breakdown" aria-label="Price breakdown">
      <div class="breakdown__row">
        <span>Total MRP (${itemCount} ${itemCount === 1 ? 'item' : 'items'})</span>
        <strong>${formatINR(totalMrp)}</strong>
      </div>
      <div class="breakdown__row ${productDiscount > 0 ? 'breakdown__row--discount' : ''}">
        <span>Product discount</span>
        <span>${productDiscount > 0 ? `−${formatINR(productDiscount)}` : formatINR(0)}</span>
      </div>
      <div class="breakdown__row ${couponDiscount > 0 ? 'breakdown__row--discount' : ''}">
        <span>Coupon discount${appliedCoupon ? ` (${escapeHtml(appliedCoupon.code)})` : ''}</span>
        <span>${couponDiscount > 0 ? `−${formatINR(couponDiscount)}` : formatINR(0)}</span>
      </div>
      <div class="breakdown__row">
        <span>Delivery fee</span>
        <span>${
          isFreeDelivery
            ? `<strong class="text-success">FREE</strong>`
            : `<strong>${formatINR(deliveryFee)}</strong>`
        }</span>
      </div>

      <div class="breakdown__divider" role="separator"></div>

      <div class="breakdown__total">
        <span>Final payable amount</span>
        <span>${formatINR(finalTotal)}</span>
      </div>

      ${
        showSavingsPill && totalSavings > 0
          ? `<div class="breakdown__savings">You save ${formatINR(totalSavings)} on this order</div>`
          : ''
      }
    </div>
  `;
}
