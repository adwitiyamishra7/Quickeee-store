/**
 * Persistent site header with brand mark, primary navigation,
 * checkout progress stepper, and live synchronized bag counter.
 */

import { getCartItemCount } from '../utils/pricing.js';
import { icons } from '../utils/dom.js';

export function renderPromoStrip() {
  return `
    <div class="promo-strip" role="region" aria-label="Store promotions">
      <div class="container promo-strip__inner">
        <span>Free express delivery above <strong>₹999</strong></span>
        <span class="promo-strip__dot promo-strip__hide-sm" aria-hidden="true">•</span>
        <span class="promo-strip__hide-sm">Flat ₹150 off with <span class="promo-strip__code">WELCOME150</span></span>
        <span class="promo-strip__dot promo-strip__hide-sm" aria-hidden="true">•</span>
        <span class="promo-strip__hide-sm">Up to 20% off with <span class="promo-strip__code">DROP20</span></span>
      </div>
    </div>
  `;
}

export function renderNavbar(currentRoute, cart) {
  const itemCount = getCartItemCount(cart);
  const isCheckoutFlow = currentRoute === 'bag' || currentRoute === 'checkout';

  const stepperHtml = isCheckoutFlow
    ? `
      <nav class="header-stepper" aria-label="Checkout progress">
        <a href="#/bag" class="header-stepper__step ${currentRoute === 'bag' ? 'is-active' : 'is-done'}">Bag</a>
        <span class="header-stepper__sep" aria-hidden="true"></span>
        <span class="header-stepper__step ${currentRoute === 'checkout' ? 'is-active' : ''}">Address &amp; Payment</span>
        <span class="header-stepper__sep" aria-hidden="true"></span>
        <span class="header-stepper__step">Done</span>
      </nav>
    `
    : `
      <nav class="header-nav" aria-label="Primary navigation">
        <a href="#/" class="header-nav__link ${currentRoute === 'listing' ? 'is-active' : ''}" ${currentRoute === 'listing' ? 'aria-current="page"' : ''}>
          Archive
        </a>
        <a href="#/coupons" class="header-nav__link ${currentRoute === 'coupons' ? 'is-active' : ''}" ${currentRoute === 'coupons' ? 'aria-current="page"' : ''}>
          Offers
        </a>
      </nav>
    `;

  return `
    <header class="site-header">
      <div class="container site-header__inner">
        <a href="#/" class="brand-mark" data-nav="brand" aria-label="VERGE Home">
          <span>VERGE<span class="brand-mark__dot" aria-hidden="true"></span></span>
          <span class="brand-mark__sub">Archive</span>
        </a>

        ${stepperHtml}

        <div class="header-actions">
          <a
            href="#/bag"
            class="bag-trigger ${currentRoute === 'bag' ? 'is-active' : ''}"
            aria-label="Shopping bag with ${itemCount} ${itemCount === 1 ? 'item' : 'items'}"
          >
            ${icons.bag}
            <span>Bag</span>
            <span class="bag-badge" id="header-bag-count">${itemCount}</span>
          </a>
        </div>
      </div>
    </header>
  `;
}

export function bumpBagBadge(count) {
  const badge = document.getElementById('header-bag-count');
  if (!badge) return;
  badge.textContent = String(count);
  badge.classList.remove('is-bumped');
  // Trigger reflow to restart pop animation cleanly
  void badge.offsetWidth;
  badge.classList.add('is-bumped');
  const trigger = badge.closest('.bag-trigger');
  if (trigger) {
    trigger.setAttribute(
      'aria-label',
      `Shopping bag with ${count} ${count === 1 ? 'item' : 'items'}`,
    );
  }
}
