/**
 * Screen 5: Payment Success / Order Confirmation
 * Displays animated checkmark confirmation, unique order ID (with copy button),
 * amount paid, payment method, order date/time, delivery address, items summary,
 * estimated delivery date, and Continue Shopping (clears bag & coupon).
 */

import { formatINR } from '../utils/pricing.js';
import { clearOrderSessionAndBag, getState } from '../state/store.js';
import { renderPriceBreakdown } from '../components/price-summary.js';
import { escapeHtml, formatOrderDateTime, icons, showToast } from '../utils/dom.js';

export function mountSuccessScreen(container, navigate) {
  const order = getState().lastOrder;

  if (!order) {
    container.innerHTML = `
      <section class="screen">
        <div class="container">
          <div class="empty-state" style="margin-top:2rem;">
            <div class="empty-state__icon" aria-hidden="true">${icons.bag}</div>
            <h1 class="empty-state__title">No recent order found</h1>
            <p class="empty-state__copy">
              Start browsing the archive to place an order.
            </p>
            <a href="#/" class="btn btn--primary btn--lg">
              Continue Shopping
            </a>
          </div>
        </div>
      </section>
    `;
    return;
  }

  const summaryLike = {
    itemCount: order.breakdown.itemCount,
    totalMrp: order.breakdown.totalMrp,
    productDiscount: order.breakdown.productDiscount,
    appliedCoupon: order.breakdown.appliedCouponCode
      ? { code: order.breakdown.appliedCouponCode }
      : null,
    couponDiscount: order.breakdown.couponDiscount,
    deliveryFee: order.breakdown.deliveryFee,
    isFreeDelivery: order.breakdown.isFreeDelivery,
    finalTotal: order.breakdown.finalTotal,
    totalSavings: order.breakdown.totalSavings,
  };

  const itemsHtml = order.items
    .map(
      (item) => `
        <div class="mini-item" style="padding:0.75rem 0;border-bottom:1px solid var(--border-hairline);">
          <img
            class="mini-item__img"
            src="${escapeHtml(item.image)}"
            alt="${escapeHtml(item.brand)} ${escapeHtml(item.name)}"
            width="52"
            height="52"
          />
          <div>
            <p class="mini-item__name">${escapeHtml(item.brand)} — ${escapeHtml(item.name)}</p>
            <p class="mini-item__meta">${escapeHtml(item.colorway)} &bull; Size ${escapeHtml(item.size)} &bull; Qty ${item.quantity}</p>
          </div>
          <span class="mini-item__price">${formatINR(item.lineSubtotal)}</span>
        </div>
      `,
    )
    .join('');

  container.innerHTML = `
    <section class="screen">
      <div class="container">
        <div class="success-shell">
          <div class="success-hero">
            <div class="success-check" aria-hidden="true">
              <svg viewBox="0 0 40 40">
                <path class="success-check__path" d="M10 21l7 7 13-15" />
              </svg>
            </div>
            <p class="screen-header__eyebrow" style="color:var(--success);">
              ${order.paymentType === 'cod' ? 'Order Confirmed' : 'Payment Successful'}
            </p>
            <h1 class="success-hero__title">Thank you for your order.</h1>
            <p class="success-hero__subtitle">
              We’ve received your request and queued your pairs for quality inspection and dispatch.
            </p>
            <div class="order-id-pill">
              <span class="text-muted">ORDER ID</span>
              <span id="order-id-text">${escapeHtml(order.orderId)}</span>
              <button
                type="button"
                class="btn btn--ghost btn--sm"
                style="min-height:28px;padding-inline:0.4rem;"
                data-action="copy-order-id"
                aria-label="Copy order ID"
                title="Copy order ID"
              >
                ${icons.copy}
              </button>
            </div>
          </div>

          <div class="receipt-meta-grid">
            <div>
              <p class="receipt-meta__label">${order.paymentType === 'cod' ? 'Amount Due on Delivery' : 'Amount Paid'}</p>
              <p class="receipt-meta__val tabular" style="font-size:1.1rem;">${formatINR(order.breakdown.finalTotal)}</p>
            </div>
            <div>
              <p class="receipt-meta__label">Payment Method</p>
              <p class="receipt-meta__val">${escapeHtml(order.paymentMethod)}</p>
            </div>
            <div>
              <p class="receipt-meta__label">Order Date &amp; Time</p>
              <p class="receipt-meta__val">${escapeHtml(formatOrderDateTime(order.createdAt))}</p>
            </div>
            <div>
              <p class="receipt-meta__label">Estimated Delivery</p>
              <p class="receipt-meta__val text-success">${escapeHtml(order.estimatedDelivery)}</p>
            </div>
          </div>

          <div class="panel" style="margin-bottom:1.25rem;">
            <div class="panel__header">
              <h2 class="panel__title">Items Ordered (${order.breakdown.itemCount})</h2>
              <span class="badge badge--success">Confirmed</span>
            </div>
            <div>${itemsHtml}</div>

            <div style="margin-top:1.15rem;">
              ${renderPriceBreakdown(summaryLike, { showCouponBox: false, showSavingsPill: true })}
            </div>
          </div>

          <div class="panel" style="margin-bottom:1.75rem;">
            <h2 class="panel__title" style="margin-bottom:0.55rem;">${icons.mapPin} Delivering To</h2>
            <p style="font-weight:700;font-size:0.94rem;">
              ${escapeHtml(order.address.fullName)}
              <span class="badge badge--light" style="margin-left:0.35rem;">${escapeHtml(order.address.type)}</span>
            </p>
            <p class="text-secondary" style="font-size:0.86rem;margin-top:0.2rem;">
              ${escapeHtml(order.address.line1)}${order.address.landmark ? `, ${escapeHtml(order.address.landmark)}` : ''},
              ${escapeHtml(order.address.city)}, ${escapeHtml(order.address.state)} — <span class="mono">${escapeHtml(order.address.pincode)}</span>
            </p>
            <p class="text-muted tabular" style="font-size:0.82rem;margin-top:0.15rem;">
              Mobile: +91 ${escapeHtml(order.address.phone)}
            </p>
          </div>

          <div style="display:flex;justify-content:center;gap:0.85rem;flex-wrap:wrap;">
            <button type="button" class="btn btn--primary btn--lg" data-action="continue-shopping">
              Continue Shopping
              ${icons.arrowRight}
            </button>
          </div>
        </div>
      </div>
    </section>
  `;

  container.addEventListener('click', async (event) => {
    if (event.target.closest('[data-action="copy-order-id"]')) {
      try {
        await navigator.clipboard.writeText(order.orderId);
        showToast('Order ID copied to clipboard', 'success');
      } catch {
        showToast(`Order ID: ${order.orderId}`);
      }
      return;
    }

    if (event.target.closest('[data-action="continue-shopping"]')) {
      clearOrderSessionAndBag();
      showToast('Bag cleared — happy browsing!', 'default');
      navigate('listing');
    }
  });
}
