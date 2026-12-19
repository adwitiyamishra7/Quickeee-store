/**
 * Screen 2: Shopping Bag
 * Displays cart items with quantity controls, inline variant/size switching,
 * item removal, free delivery progress bar (above ₹999), coupon link,
 * complete price breakdown, and empty state with Continue Shopping.
 */

import { formatINR } from '../utils/pricing.js';
import {
  getSummary,
  removeCoupon,
  removeFromCart,
  updateCartQuantity,
  updateCartVariant,
} from '../state/store.js';
import { renderCartItem } from '../components/cart-item.js';
import { renderPriceBreakdown } from '../components/price-summary.js';
import { escapeHtml, icons, showToast } from '../utils/dom.js';

function renderBagMarkup(summary) {
  if (summary.items.length === 0) {
    return `
      <section class="screen">
        <div class="container">
          <div class="empty-state" style="margin-top:2rem;">
            <div class="empty-state__icon" aria-hidden="true">${icons.bag}</div>
            <h1 class="empty-state__title">Your bag is empty</h1>
            <p class="empty-state__copy">
              Explore our curated archive of sneakers and essentials. Free express delivery unlocks on orders above ₹999.
            </p>
            <a href="#/" class="btn btn--primary btn--lg">
              ${icons.arrowLeft}
              Continue Shopping
            </a>
          </div>
        </div>
      </section>
    `;
  }

  const deliveryBannerHtml = summary.isFreeDelivery
    ? `
      <div class="delivery-banner is-unlocked" role="status">
        <div class="delivery-banner__top">
          ${icons.check}
          <span>You’ve unlocked <strong>FREE express delivery</strong> (saved ₹49).</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: 100%;"></div>
        </div>
      </div>
    `
    : `
      <div class="delivery-banner" role="status">
        <div class="delivery-banner__top">
          ${icons.truck}
          <span>Add <strong>${formatINR(summary.amountForFreeDelivery)}</strong> more to unlock <strong>FREE delivery</strong> (currently ₹49).</span>
        </div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width: ${summary.freeDeliveryProgress}%;"></div>
        </div>
      </div>
    `;

  const invalidCouponBannerHtml = summary.invalidCouponCode
    ? `
      <div class="error-banner" role="alert" style="margin-bottom:1.15rem;">
        <div>
          <div class="error-banner__title">Saved coupon "${escapeHtml(summary.invalidCouponCode)}" cannot be applied</div>
          <p class="error-banner__text">${escapeHtml(summary.invalidCouponReason)}</p>
        </div>
        <button type="button" class="btn btn--secondary btn--sm" data-action="remove-coupon">
          Remove
        </button>
      </div>
    `
    : '';

  return `
    <section class="screen">
      <div class="container">
        <header class="screen-header">
          <div>
            <p class="screen-header__eyebrow">Step 1 of 3</p>
            <h1 class="screen-header__title">Shopping Bag</h1>
          </div>
          <p class="screen-header__meta tabular">
            ${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'items'} &bull; Subtotal ${formatINR(summary.subtotal)}
          </p>
        </header>

        <div class="split-layout">
          <div>
            ${invalidCouponBannerHtml}
            ${deliveryBannerHtml}
            <div class="cart-list">
              ${summary.items.map(renderCartItem).join('')}
            </div>

            <div style="margin-top:1.35rem;">
              <a href="#/" class="btn btn--ghost">
                ${icons.arrowLeft}
                Continue Shopping
              </a>
            </div>
          </div>

          <aside class="split-layout__aside">
            <div class="panel summary-card">
              <div class="panel__header" style="margin-bottom:0;">
                <h2 class="panel__title">Order Summary</h2>
                <span class="badge badge--light tabular">${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'items'}</span>
              </div>

              ${renderPriceBreakdown(summary, { showCouponBox: true, showSavingsPill: true })}

              <a href="#/checkout" class="btn btn--primary btn--lg btn--full">
                Proceed to Checkout
                ${icons.arrowRight}
              </a>

              <div class="trust-row">
                <span>${icons.shield} Authentic Pairs</span>
                <span>${icons.truck} Free ₹999+</span>
                <span>${icons.lock} Safe Checkout</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  `;
}

export function mountBagScreen(container) {
  const render = () => {
    container.innerHTML = renderBagMarkup(getSummary());
  };

  render();

  container.addEventListener('click', (event) => {
    const incBtn = event.target.closest('[data-action="qty-inc"]');
    if (incBtn) {
      const { productId, size, qty } = incBtn.dataset;
      updateCartQuantity(productId, size, Number(qty) + 1);
      render();
      return;
    }

    const decBtn = event.target.closest('[data-action="qty-dec"]');
    if (decBtn) {
      const { productId, size, qty } = decBtn.dataset;
      const couponDropped = updateCartQuantity(productId, size, Number(qty) - 1);
      if (couponDropped?.dropped) {
        showToast(
          `Coupon ${couponDropped.dropped} removed — ${couponDropped.reason}`,
          'warning',
          4000,
        );
      }
      render();
      return;
    }

    const removeBtn = event.target.closest('[data-action="remove-item"]');
    if (removeBtn) {
      const { productId, size } = removeBtn.dataset;
      const { removedCoupon } = removeFromCart(productId, size);
      showToast('Item removed from your bag');
      if (removedCoupon?.dropped) {
        showToast(
          `Coupon ${removedCoupon.dropped} removed — ${removedCoupon.reason}`,
          'warning',
          4000,
        );
      }
      render();
      return;
    }

    const removeCouponBtn = event.target.closest('[data-action="remove-coupon"]');
    if (removeCouponBtn) {
      removeCoupon();
      showToast('Coupon removed');
      render();
    }
  });

  container.addEventListener('change', (event) => {
    const sizeSelect = event.target.closest('[data-action="change-size"]');
    if (sizeSelect) {
      const { productId, oldSize } = sizeSelect.dataset;
      const newSize = sizeSelect.value;
      const { merged, removedCoupon } = updateCartVariant(productId, oldSize, newSize);
      showToast(
        merged
          ? `Merged quantities under size ${newSize}`
          : `Updated size to ${newSize}`,
        'success',
      );
      if (removedCoupon?.dropped) {
        showToast(
          `Coupon ${removedCoupon.dropped} removed — ${removedCoupon.reason}`,
          'warning',
          4000,
        );
      }
      render();
    }
  });
}
