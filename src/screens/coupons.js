/**
 * Screen 3: Coupons
 * Lists Available and Unavailable coupons (with explicit reasons),
 * supports manual coupon entry with validation, enforces single coupon at a time,
 * respects percentage maximum caps, and redirects back to the bag on apply.
 */

import { COUPONS } from '../data/coupons.js';
import {
  evaluateCoupon,
  formatINR,
  formatShortDate,
} from '../utils/pricing.js';
import {
  applyCoupon,
  getState,
  getSummary,
  removeCoupon,
} from '../state/store.js';
import { escapeHtml, icons, showToast } from '../utils/dom.js';

function renderCouponCard(coupon, evaluation, isApplied) {
  const capText =
    coupon.type === 'percent' && coupon.maxDiscount
      ? `Max cap ${formatINR(coupon.maxDiscount)}`
      : coupon.type === 'flat'
        ? 'Flat discount'
        : 'No cap';

  const actionHtml = evaluation.eligible
    ? isApplied
      ? `
        <span class="coupon-card__saving">${icons.check} Applied (−${formatINR(evaluation.discountAmount)})</span>
        <button type="button" class="btn btn--danger-ghost" data-action="remove-coupon">
          Remove
        </button>
      `
      : `
        <span class="coupon-card__saving">Save ${formatINR(evaluation.discountAmount)}</span>
        <button type="button" class="btn btn--primary btn--sm" data-action="apply-coupon" data-code="${escapeHtml(coupon.code)}">
          Apply Coupon
        </button>
      `
    : `
      <span class="coupon-card__reason">
        ${icons.info}
        <span>${escapeHtml(evaluation.reason)}</span>
      </span>
    `;

  return `
    <article class="coupon-card ${isApplied ? 'is-applied' : ''} ${!evaluation.eligible ? 'is-unavailable' : ''}">
      <div class="coupon-card__top">
        <span class="coupon-ticket">${escapeHtml(coupon.code)}</span>
        <span class="badge ${
          evaluation.expired
            ? 'badge--error'
            : isApplied
              ? 'badge--success'
              : evaluation.eligible
                ? 'badge--dark'
                : 'badge--light'
        }">
          ${escapeHtml(isApplied ? 'Applied' : coupon.tag)}
        </span>
      </div>

      <div>
        <h3 class="coupon-card__title">${escapeHtml(coupon.title)}</h3>
        <p class="coupon-card__desc" style="margin-top:0.25rem;">${escapeHtml(coupon.description)}</p>
      </div>

      <div class="coupon-card__meta">
        <span>Min. order: <strong>${formatINR(coupon.minOrder)}</strong></span>
        <span>${escapeHtml(capText)}</span>
        <span>${evaluation.expired ? 'Expired' : 'Valid till'}: <strong>${formatShortDate(coupon.expiryDate)}</strong></span>
      </div>

      <div class="coupon-card__footer">
        ${actionHtml}
      </div>
    </article>
  `;
}

export function mountCouponsScreen(container, navigate) {
  let manualError = '';
  let manualValue = '';

  const render = () => {
    const summary = getSummary();
    const { appliedCouponCode } = getState();

    const evaluated = COUPONS.map((coupon) => ({
      coupon,
      evaluation: evaluateCoupon(coupon, summary.subtotal),
    }));

    const available = evaluated.filter((item) => item.evaluation.eligible);
    const unavailable = evaluated.filter((item) => !item.evaluation.eligible);

    container.innerHTML = `
      <section class="screen">
        <div class="container" style="max-width:980px;">
          <header class="screen-header">
            <div>
              <p class="screen-header__eyebrow">Offers &amp; Promo Codes</p>
              <h1 class="screen-header__title">Apply a Coupon</h1>
            </div>
            <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
              <span class="screen-header__meta tabular">
                Bag subtotal: <strong>${formatINR(summary.subtotal)}</strong>
              </span>
              <a href="#/bag" class="btn btn--secondary btn--sm">
                ${icons.arrowLeft}
                Back to Bag
              </a>
            </div>
          </header>

          ${
            summary.itemCount === 0
              ? `
                <div class="delivery-banner" role="status" style="margin-bottom:1.5rem;">
                  <div class="delivery-banner__top" style="margin-bottom:0;">
                    ${icons.info}
                    <span>Your bag is empty. Add sneakers to unlock eligible coupons, or browse all current offers below.</span>
                  </div>
                </div>
              `
              : ''
          }

          <div class="panel">
            <h2 class="panel__title" style="margin-bottom:0.85rem;">
              ${icons.tag}
              Have a coupon code?
            </h2>
            <form id="manual-coupon-form" class="manual-coupon" novalidate>
              <div class="manual-coupon__input-wrap">
                <label class="sr-only" for="manual-coupon-input">Enter coupon code</label>
                <input
                  type="text"
                  id="manual-coupon-input"
                  class="manual-coupon__input ${manualError ? 'has-error' : ''}"
                  placeholder="Enter code e.g. VERGE10"
                  value="${escapeHtml(manualValue)}"
                  autocomplete="off"
                  aria-describedby="manual-coupon-error"
                />
                <p id="manual-coupon-error" class="field-error" style="margin-top:0.35rem;" role="alert">
                  ${escapeHtml(manualError)}
                </p>
              </div>
              <button type="submit" class="btn btn--primary" style="min-height:46px;padding-inline:1.6rem;">
                Apply Code
              </button>
            </form>
            <p class="field-hint" style="margin-top:0.35rem;">
              Only one coupon can be applied per order. Applying a new coupon replaces any currently active code.
            </p>
          </div>

          <section class="coupons-section" aria-labelledby="available-coupons-heading">
            <div class="coupons-section__header">
              <h2 id="available-coupons-heading" class="coupons-section__title">
                Available Coupons (${available.length})
              </h2>
            </div>

            ${
              available.length > 0
                ? `<div class="coupons-grid">
                    ${available
                      .map(({ coupon, evaluation }) =>
                        renderCouponCard(
                          coupon,
                          evaluation,
                          appliedCouponCode === coupon.code,
                        ),
                      )
                      .join('')}
                  </div>`
                : `
                  <div class="panel" style="text-align:center;color:var(--ink-secondary);padding:2rem 1.25rem;">
                    No coupons are currently eligible for your bag subtotal of <strong>${formatINR(summary.subtotal)}</strong>.
                    Check the conditions below or <a href="#/" style="color:var(--accent);font-weight:600;text-decoration:underline;">continue shopping</a>.
                  </div>
                `
            }
          </section>

          <section class="coupons-section" aria-labelledby="unavailable-coupons-heading">
            <div class="coupons-section__header">
              <h2 id="unavailable-coupons-heading" class="coupons-section__title">
                Unavailable Coupons (${unavailable.length})
              </h2>
            </div>
            <div class="coupons-grid">
              ${unavailable
                .map(({ coupon, evaluation }) =>
                  renderCouponCard(coupon, evaluation, false),
                )
                .join('')}
            </div>
          </section>
        </div>
      </section>
    `;

    const form = container.querySelector('#manual-coupon-form');
    const input = container.querySelector('#manual-coupon-input');

    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      manualValue = input?.value ?? '';
      const trimmed = manualValue.trim().toUpperCase();
      if (!trimmed) {
        manualError = 'Please enter a coupon code.';
        render();
        container.querySelector('#manual-coupon-input')?.focus();
        return;
      }

      if (trimmed === appliedCouponCode) {
        manualError = `${trimmed} is already applied to your bag.`;
        render();
        container.querySelector('#manual-coupon-input')?.focus();
        return;
      }

      const result = applyCoupon(trimmed);
      if (!result.ok) {
        manualError = result.error;
        render();
        container.querySelector('#manual-coupon-input')?.focus();
        return;
      }

      showToast(
        `${result.coupon.code} applied! You saved ${formatINR(result.discountAmount)}`,
        'success',
      );
      navigate('bag');
    });
  };

  render();

  container.addEventListener('click', (event) => {
    const applyBtn = event.target.closest('[data-action="apply-coupon"]');
    if (applyBtn) {
      const code = applyBtn.dataset.code;
      const result = applyCoupon(code);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      showToast(
        `${result.coupon.code} applied! You saved ${formatINR(result.discountAmount)}`,
        'success',
      );
      navigate('bag');
      return;
    }

    const removeBtn = event.target.closest('[data-action="remove-coupon"]');
    if (removeBtn) {
      removeCoupon();
      showToast('Coupon removed');
      render();
    }
  });
}
