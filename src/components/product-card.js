/**
 * Reusable Product Card component with variant size selector, pricing,
 * discount badge, quick-view trigger, and Add to Bag action.
 */

import { formatINR, getDiscountPercent } from '../utils/pricing.js';
import { escapeHtml, icons } from '../utils/dom.js';

export function renderProductCard(product, selectedSize) {
  const discount = getDiscountPercent(product.mrp, product.price);
  const activeSize = product.sizes.includes(selectedSize)
    ? selectedSize
    : product.defaultSize;

  const sizePills = product.sizes
    .map(
      (size) => `
        <button
          type="button"
          class="size-pill ${size === activeSize ? 'is-selected' : ''}"
          data-action="select-size"
          data-product-id="${escapeHtml(product.id)}"
          data-size="${escapeHtml(size)}"
          aria-pressed="${size === activeSize}"
          aria-label="Select size ${escapeHtml(size)} for ${escapeHtml(product.name)}"
        >
          ${escapeHtml(size)}
        </button>
      `,
    )
    .join('');

  return `
    <article class="product-card" data-product-card="${escapeHtml(product.id)}">
      <div class="product-card__media">
        <button
          type="button"
          class="product-card__img-btn"
          data-action="quick-view"
          data-product-id="${escapeHtml(product.id)}"
          aria-label="Inspect ${escapeHtml(product.brand)} ${escapeHtml(product.name)}"
        >
          <img
            class="product-card__img"
            src="${escapeHtml(product.image)}"
            alt="${escapeHtml(product.brand)} ${escapeHtml(product.name)} in ${escapeHtml(product.colorway)}"
            loading="lazy"
            width="600"
            height="600"
          />
        </button>

        <div class="product-card__badges">
          ${product.badge ? `<span class="badge badge--dark">${escapeHtml(product.badge)}</span>` : '<span></span>'}
          ${discount > 0 ? `<span class="badge badge--discount">${discount}% OFF</span>` : ''}
        </div>

        <button
          type="button"
          class="product-card__quick-btn"
          data-action="quick-view"
          data-product-id="${escapeHtml(product.id)}"
          title="Quick view"
          aria-label="Quick view ${escapeHtml(product.name)}"
        >
          ${icons.eye}
        </button>
      </div>

      <div class="product-card__body">
        <div>
          <div class="product-card__meta">
            <span>${escapeHtml(product.brand)}</span>
            <span>${escapeHtml(product.category)}</span>
          </div>
          <button
            type="button"
            class="product-card__title"
            data-action="quick-view"
            data-product-id="${escapeHtml(product.id)}"
          >
            ${escapeHtml(product.name)}
          </button>
          <p class="product-card__colorway">${escapeHtml(product.colorway)}</p>
        </div>

        <div class="price-row" aria-label="Price ${formatINR(product.price)}, original MRP ${formatINR(product.mrp)}, ${discount} percent off">
          <span class="price-row__current">${formatINR(product.price)}</span>
          ${product.mrp > product.price ? `<span class="price-row__mrp">${formatINR(product.mrp)}</span>` : ''}
          ${discount > 0 ? `<span class="price-row__off">(${discount}% off)</span>` : ''}
        </div>

        <div class="variant-group">
          <span class="variant-group__label">Select size</span>
          <div class="size-pills" role="group" aria-label="Sizes for ${escapeHtml(product.name)}">
            ${sizePills}
          </div>
        </div>

        <button
          type="button"
          class="btn btn--primary btn--full product-card__add"
          data-action="add-to-bag"
          data-product-id="${escapeHtml(product.id)}"
        >
          ${icons.bag}
          <span>Add to Bag</span>
        </button>
      </div>
    </article>
  `;
}

export function renderProductSkeletonGrid(count = 8) {
  return Array.from({ length: count })
    .map(
      () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton-card__media skeleton-shimmer"></div>
          <div class="skeleton-card__body">
            <div class="skeleton-line skeleton-line--short skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-line--mid skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-line--short skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-line--btn skeleton-shimmer"></div>
          </div>
        </div>
      `,
    )
    .join('');
}
