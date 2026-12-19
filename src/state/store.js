/**
 * Lightweight centralized pub/sub store for VERGE.
 * Keeps cart, applied coupon, delivery addresses, and filter state
 * synchronized across all screens and persisted cleanly to storage.
 */

import { getProductById } from '../data/products.js';
import { getCouponByCode } from '../data/coupons.js';
import { calculateBagSummary, evaluateCoupon } from '../utils/pricing.js';
import {
  loadAddresses,
  loadAppliedCoupon,
  loadCart,
  loadLastOrder,
  loadSelectedAddressId,
  saveAddresses,
  saveAppliedCoupon,
  saveCart,
  saveLastOrder,
  saveSelectedAddressId,
} from '../utils/storage.js';

const listeners = new Set();

const initialAddresses = loadAddresses();

const state = {
  cart: loadCart(),
  appliedCouponCode: loadAppliedCoupon(),
  addresses: initialAddresses,
  selectedAddressId: loadSelectedAddressId(initialAddresses),
  lastOrder: loadLastOrder(),
  filters: {
    search: '',
    category: 'All',
    priceRange: 'all',
    sort: 'featured',
  },
  // Track selected variant per product card so choices persist when re-rendering
  selectedSizes: {},
};

function notify(changeType = 'general') {
  listeners.forEach((listener) => listener(state, changeType));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState() {
  return state;
}

export function getSummary() {
  return calculateBagSummary(state.cart, state.appliedCouponCode);
}

export function getSelectedSize(productId) {
  if (state.selectedSizes[productId]) return state.selectedSizes[productId];
  const product = getProductById(productId);
  return product?.defaultSize ?? '';
}

export function setSelectedSize(productId, size) {
  state.selectedSizes[productId] = size;
}

export function updateFilters(partial) {
  state.filters = { ...state.filters, ...partial };
  notify('filters');
}

export function resetFilters() {
  state.filters = {
    search: '',
    category: 'All',
    priceRange: 'all',
    sort: 'featured',
  };
  notify('filters');
}

export function addToCart(productId, size, quantity = 1) {
  const product = getProductById(productId);
  if (!product) return { ok: false, error: 'Product not found.' };
  const chosenSize = product.sizes.includes(size) ? size : product.defaultSize;

  const existing = state.cart.find(
    (item) => item.productId === productId && item.size === chosenSize,
  );
  if (existing) {
    if (existing.quantity >= 10) {
      return { ok: false, error: `Maximum 10 units allowed per size.` };
    }
    existing.quantity = Math.min(10, existing.quantity + quantity);
  } else {
    state.cart.push({
      productId,
      size: chosenSize,
      quantity: Math.max(1, Math.min(10, quantity)),
    });
  }

  saveCart(state.cart);
  notify('cart');
  return { ok: true, product, size: chosenSize };
}

export function updateCartQuantity(productId, size, nextQuantity) {
  const qty = Number(nextQuantity);
  const index = state.cart.findIndex(
    (item) => item.productId === productId && item.size === size,
  );
  if (index === -1) return null;

  if (qty <= 0) {
    state.cart.splice(index, 1);
  } else {
    state.cart[index].quantity = Math.min(10, qty);
  }

  saveCart(state.cart);
  const summary = reconcileCoupon();
  notify('cart');
  return summary;
}

export function updateCartVariant(productId, oldSize, newSize) {
  if (oldSize === newSize) return { merged: false };
  const sourceIndex = state.cart.findIndex(
    (item) => item.productId === productId && item.size === oldSize,
  );
  if (sourceIndex === -1) return { merged: false };

  const targetIndex = state.cart.findIndex(
    (item) => item.productId === productId && item.size === newSize,
  );

  let merged = false;
  if (targetIndex !== -1) {
    state.cart[targetIndex].quantity = Math.min(
      10,
      state.cart[targetIndex].quantity + state.cart[sourceIndex].quantity,
    );
    state.cart.splice(sourceIndex, 1);
    merged = true;
  } else {
    state.cart[sourceIndex].size = newSize;
  }

  saveCart(state.cart);
  const removedCoupon = reconcileCoupon();
  notify('cart');
  return { merged, removedCoupon };
}

export function removeFromCart(productId, size) {
  state.cart = state.cart.filter(
    (item) => !(item.productId === productId && item.size === size),
  );
  saveCart(state.cart);
  const removedCoupon = reconcileCoupon();
  notify('cart');
  return { removedCoupon };
}

/**
 * If a coupon drops below eligibility after cart edits, clear it automatically
 * so totals stay accurate and checkout never shows a stale discount.
 */
function reconcileCoupon() {
  if (!state.appliedCouponCode) return null;
  const summary = calculateBagSummary(state.cart, null);
  const coupon = getCouponByCode(state.appliedCouponCode);
  const status = evaluateCoupon(coupon, summary.subtotal);
  if (!status.eligible) {
    const dropped = state.appliedCouponCode;
    state.appliedCouponCode = null;
    saveAppliedCoupon(null);
    return { dropped, reason: status.reason };
  }
  return null;
}

export function applyCoupon(rawCode) {
  const coupon = getCouponByCode(rawCode);
  if (!coupon) {
    return { ok: false, error: `"${String(rawCode).trim().toUpperCase()}" is not a valid coupon code.` };
  }
  const summary = calculateBagSummary(state.cart, null);
  const status = evaluateCoupon(coupon, summary.subtotal);
  if (!status.eligible) {
    return { ok: false, error: status.reason };
  }

  state.appliedCouponCode = coupon.code;
  saveAppliedCoupon(coupon.code);
  notify('coupon');
  return { ok: true, coupon, discountAmount: status.discountAmount };
}

export function removeCoupon() {
  state.appliedCouponCode = null;
  saveAppliedCoupon(null);
  notify('coupon');
}

export function selectAddress(addressId) {
  if (state.addresses.some((addr) => addr.id === addressId)) {
    state.selectedAddressId = addressId;
    saveSelectedAddressId(addressId);
    notify('address');
  }
}

export function upsertAddress(addressData) {
  if (addressData.id) {
    const idx = state.addresses.findIndex((a) => a.id === addressData.id);
    if (idx !== -1) {
      state.addresses[idx] = { ...addressData };
      state.selectedAddressId = addressData.id;
    } else {
      state.addresses.unshift({ ...addressData });
      state.selectedAddressId = addressData.id;
    }
  } else {
    const newAddr = {
      ...addressData,
      id: `addr-${Date.now()}`,
    };
    state.addresses.unshift(newAddr);
    state.selectedAddressId = newAddr.id;
  }

  saveAddresses(state.addresses);
  saveSelectedAddressId(state.selectedAddressId);
  notify('address');
  return state.addresses.find((a) => a.id === state.selectedAddressId);
}

export function getSelectedAddress() {
  return (
    state.addresses.find((addr) => addr.id === state.selectedAddressId) ??
    state.addresses[0] ??
    null
  );
}

export function recordOrder(orderSnapshot) {
  state.lastOrder = orderSnapshot;
  saveLastOrder(orderSnapshot);
  notify('order');
}

export function clearOrderSessionAndBag() {
  state.cart = [];
  state.appliedCouponCode = null;
  state.lastOrder = null;
  saveCart([]);
  saveAppliedCoupon(null);
  saveLastOrder(null);
  notify('cart');
}
