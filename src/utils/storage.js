/**
 * Safe browser storage helpers.
 * Persists cart, applied coupon, and mock addresses in localStorage.
 * Stores the last completed order snapshot in sessionStorage so refreshes
 * on the Payment Success screen remain intact.
 *
 * Security note: Raw card numbers, expiry dates, and CVV codes are NEVER
 * written to localStorage, sessionStorage, or console logs.
 */

import { DEFAULT_ADDRESSES } from '../data/banks.js';

const KEYS = {
  CART: 'verge_store_cart_v1',
  COUPON: 'verge_store_coupon_v1',
  ADDRESSES: 'verge_store_addresses_v1',
  SELECTED_ADDRESS: 'verge_store_selected_addr_v1',
  LAST_ORDER: 'verge_store_last_order_v1',
};

function readJSON(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

function removeKey(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

export function loadCart() {
  const data = readJSON(window.localStorage, KEYS.CART, []);
  return Array.isArray(data) ? data : [];
}

export function saveCart(cart) {
  writeJSON(window.localStorage, KEYS.CART, cart);
}

export function loadAppliedCoupon() {
  try {
    const code = window.localStorage.getItem(KEYS.COUPON);
    return code ? code.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function saveAppliedCoupon(code) {
  try {
    if (!code) {
      window.localStorage.removeItem(KEYS.COUPON);
    } else {
      window.localStorage.setItem(KEYS.COUPON, String(code).trim().toUpperCase());
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadAddresses() {
  const data = readJSON(window.localStorage, KEYS.ADDRESSES, null);
  if (Array.isArray(data) && data.length > 0) return data;
  return DEFAULT_ADDRESSES.map((addr) => ({ ...addr }));
}

export function saveAddresses(addresses) {
  writeJSON(window.localStorage, KEYS.ADDRESSES, addresses);
}

export function loadSelectedAddressId(addresses) {
  try {
    const savedId = window.localStorage.getItem(KEYS.SELECTED_ADDRESS);
    if (savedId && addresses.some((a) => a.id === savedId)) return savedId;
  } catch {
    // Ignore
  }
  return addresses[0]?.id ?? null;
}

export function saveSelectedAddressId(id) {
  try {
    if (id) window.localStorage.setItem(KEYS.SELECTED_ADDRESS, id);
    else window.localStorage.removeItem(KEYS.SELECTED_ADDRESS);
  } catch {
    // Ignore
  }
}

export function loadLastOrder() {
  return readJSON(window.sessionStorage, KEYS.LAST_ORDER, null);
}

export function saveLastOrder(order) {
  if (!order) {
    removeKey(window.sessionStorage, KEYS.LAST_ORDER);
  } else {
    writeJSON(window.sessionStorage, KEYS.LAST_ORDER, order);
  }
}
