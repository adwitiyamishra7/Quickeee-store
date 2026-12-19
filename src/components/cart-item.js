/**
 * Reusable Shopping Bag item row component with inline variant/size switcher,
 * quantity stepper, line-level pricing, and remove control.
 */

import { formatINR } from '../utils/pricing.js';
import { escapeHtml, icons } from '../utils/dom.js';

export function renderCartItem(item) {
  const { product, size, quantity, lineSubtotal, lineMrp, discountPercent } = item;

  const sizeOptions = product.sizes
    .map(
      (s) =>
        `<option value="${escapeHtml(s)}" ${s === size ? 'selected' : ''}>${escapeHtml(s)}</option>`,
    )
    .join('');

  return `
    <article class="cart-item" data-cart-item="${escapeHtml(product.id)}::${escapeHtml(size)}">
      <div class="cart-item__media">
        <img
          class="cart-item__img"
          src="${escapeHtml(product.image)}"
          alt="${escapeHtml(product.brand)} ${escapeHtml(product.name)}"
          width="112"
          height="112"
        />
      </div>

      <div class="cart-item__body">
        <div class="cart-item__top">
          <div>
            <p class="cart-item__brand">${escapeHtml(product.brand)}</p>
            <h3 class="cart-item__name">${escapeHtml(product.name)}</h3>
            <p class="cart-item__colorway">${escapeHtml(product.colorway)} &bull; ${formatINR(product.price)} each</p>
          </div>

          <div class="cart-item__pricing">
            <div class="cart-item__line-total">${formatINR(lineSubtotal)}</div>
            ${
              lineMrp > lineSubtotal
                ? `<div class="cart-item__line-mrp">${formatINR(lineMrp)}</div>
                   <div class="price-row__off" style="font-size:0.74rem;">${discountPercent}% off</div>`
                : ''
            }
          </div>
        </div>

        <div class="cart-item__controls">
          <div class="cart-item__selectors">
            <label class="inline-select">
              <span>Size</span>
              <select
                data-action="change-size"
                data-product-id="${escapeHtml(product.id)}"
                data-old-size="${escapeHtml(size)}"
                aria-label="Change size for ${escapeHtml(product.name)}"
              >
                ${sizeOptions}
              </select>
            </label>

            <div class="qty-stepper" role="group" aria-label="Quantity for ${escapeHtml(product.name)} size ${escapeHtml(size)}">
              <button
                type="button"
                class="qty-stepper__btn"
                data-action="qty-dec"
                data-product-id="${escapeHtml(product.id)}"
                data-size="${escapeHtml(size)}"
                data-qty="${quantity}"
                aria-label="Decrease quantity"
                ${quantity <= 1 ? 'disabled' : ''}
              >
                ${icons.minus}
              </button>
              <span class="qty-stepper__val" aria-live="polite">${quantity}</span>
              <button
                type="button"
                class="qty-stepper__btn"
                data-action="qty-inc"
                data-product-id="${escapeHtml(product.id)}"
                data-size="${escapeHtml(size)}"
                data-qty="${quantity}"
                aria-label="Increase quantity"
                ${quantity >= 10 ? 'disabled' : ''}
              >
                ${icons.plus}
              </button>
            </div>
          </div>

          <button
            type="button"
            class="btn btn--danger-ghost"
            data-action="remove-item"
            data-product-id="${escapeHtml(product.id)}"
            data-size="${escapeHtml(size)}"
            aria-label="Remove ${escapeHtml(product.name)} size ${escapeHtml(size)} from bag"
          >
            ${icons.trash}
            <span>Remove</span>
          </button>
        </div>
      </div>
    </article>
  `;
}
