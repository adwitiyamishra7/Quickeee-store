/**
 * VERGE — Application Entry Point & Hash Router
 * Orchestrates screen rendering, persistent header/footer shell,
 * synchronized cart count badge, and clean route transitions.
 */

import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/responsive.css';

import { getCartItemCount } from './utils/pricing.js';
import { clearOrderSessionAndBag, getState, subscribe } from './state/store.js';
import { bumpBagBadge, renderNavbar, renderPromoStrip } from './components/navbar.js';
import { renderFooter } from './components/footer.js';
import { closeQuickView } from './components/quick-view.js';

import { mountListingScreen } from './screens/listing.js';
import { mountBagScreen } from './screens/bag.js';
import { mountCouponsScreen } from './screens/coupons.js';
import { mountCheckoutScreen } from './screens/checkout.js';
import { mountSuccessScreen } from './screens/success.js';

const ROUTES = {
  listing: { hash: '#/', title: 'VERGE — Curated Sneaker Archive', mount: mountListingScreen },
  bag: { hash: '#/bag', title: 'Shopping Bag — VERGE', mount: mountBagScreen },
  coupons: { hash: '#/coupons', title: 'Coupons & Offers — VERGE', mount: mountCouponsScreen },
  checkout: { hash: '#/checkout', title: 'Checkout & Payment — VERGE', mount: mountCheckoutScreen },
  success: { hash: '#/success', title: 'Order Confirmed — VERGE', mount: mountSuccessScreen },
};

let currentRoute = 'listing';

function parseRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (raw === '' || raw === 'products' || raw === 'listing') return 'listing';
  if (raw === 'bag' || raw === 'cart') return 'bag';
  if (raw === 'coupons' || raw === 'offers') return 'coupons';
  if (raw === 'checkout' || raw === 'payment') return 'checkout';
  if (raw === 'success' || raw === 'confirmation') return 'success';
  return 'listing';
}

export function navigate(routeName) {
  const target = ROUTES[routeName] ?? ROUTES.listing;
  if (window.location.hash !== target.hash) {
    window.location.hash = target.hash;
  } else {
    renderApp(routeName);
  }
}

function renderApp(routeName) {
  // If user leaves a completed order confirmation screen back to browse/bag,
  // clear the fulfilled order session & bag so they don't accidentally re-pay.
  if (currentRoute === 'success' && routeName !== 'success' && getState().lastOrder) {
    clearOrderSessionAndBag();
  }

  closeQuickView();
  currentRoute = routeName;

  const route = ROUTES[routeName] ?? ROUTES.listing;
  const state = getState();
  const appEl = document.getElementById('app');
  if (!appEl) return;

  document.title = route.title;

  appEl.innerHTML = `
    <div class="app-shell">
      ${routeName === 'listing' ? renderPromoStrip() : ''}
      ${renderNavbar(routeName, state.cart)}
      <main id="main-content" class="app-main" tabindex="-1"></main>
      ${renderFooter()}
    </div>
  `;

  const mainEl = appEl.querySelector('#main-content');
  route.mount(mainEl, navigate);

  window.scrollTo({ top: 0, behavior: 'auto' });
}

// Keep header bag count synchronized live on any cart mutation
subscribe((state, changeType) => {
  if (changeType === 'cart') {
    bumpBagBadge(getCartItemCount(state.cart));
  }
});

window.addEventListener('hashchange', () => {
  renderApp(parseRouteFromHash());
});

// Boot application
renderApp(parseRouteFromHash());
