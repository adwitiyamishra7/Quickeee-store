/**
 * Accessible quick-view modal for inspecting product details & choosing a size.
 */

import { formatINR, getDiscountPercent } from '../utils/pricing.js';
import { escapeHtml, icons } from '../utils/dom.js';

let activeModalEl = null;
let previousFocusEl = null;

export function closeQuickView() {
  if (!activeModalEl) return;
  document.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
  activeModalEl.remove();
  activeModalEl = null;
  if (previousFocusEl && typeof previousFocusEl.focus === 'function') {
    previousFocusEl.focus();
  }
  previousFocusEl = null;
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    closeQuickView();
    return;
  }
  if (event.key === 'Tab' && activeModalEl) {
    const focusables = activeModalEl.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

export function openQuickView(product, initialSize, { onSelectSize, onAddToBag }) {
  closeQuickView();
  previousFocusEl = document.activeElement;

  let chosenSize = product.sizes.includes(initialSize)
    ? initialSize
    : product.defaultSize;
  const discount = getDiscountPercent(product.mrp, product.price);

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'quickview-title');

  const renderSizeButtons = () =>
    product.sizes
      .map(
        (size) => `
          <button
            type="button"
            class="size-pill ${size === chosenSize ? 'is-selected' : ''}"
            data-qv-size="${escapeHtml(size)}"
            aria-pressed="${size === chosenSize}"
          >
            ${escapeHtml(size)}
          </button>
        `,
      )
      .join('');

  backdrop.innerHTML = `
    <div class="modal-card">
      <button type="button" class="modal-close" data-qv-close aria-label="Close product preview">
        ${icons.close}
      </button>

      <div class="modal-media">
        <img
          src="${escapeHtml(product.image)}"
          alt="${escapeHtml(product.brand)} ${escapeHtml(product.name)}"
        />
      </div>

      <div class="modal-body">
        <div>
          <div class="product-card__meta" style="margin-bottom:0.35rem;">
            <span>${escapeHtml(product.brand)}</span>
            <span>${escapeHtml(product.category)}</span>
          </div>
          <h2 id="quickview-title" class="modal-title">${escapeHtml(product.name)}</h2>
          <p class="text-muted" style="font-size:0.86rem;margin-top:0.25rem;">${escapeHtml(product.colorway)}</p>
        </div>

        <div class="price-row">
          <span class="price-row__current" style="font-size:1.35rem;">${formatINR(product.price)}</span>
          ${product.mrp > product.price ? `<span class="price-row__mrp" style="font-size:0.95rem;">${formatINR(product.mrp)}</span>` : ''}
          ${discount > 0 ? `<span class="badge badge--discount">${discount}% OFF</span>` : ''}
        </div>

        <p style="font-size:0.9rem;color:var(--ink-secondary);line-height:1.6;">
          ${escapeHtml(product.description)}
        </p>

        <div class="modal-spec">
          <strong>Materials:</strong> ${escapeHtml(product.material)}
        </div>

        <div class="variant-group" style="margin-top:0.25rem;">
          <span class="variant-group__label">Select size</span>
          <div class="size-pills" id="qv-size-group">
            ${renderSizeButtons()}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.55rem;margin-top:auto;">
          <button type="button" class="btn btn--primary btn--lg btn--full" data-qv-add>
            ${icons.bag}
            <span>Add to Bag &bull; ${formatINR(product.price)}</span>
          </button>
          <p class="text-muted" style="font-size:0.76rem;text-align:center;">
            ${product.price > 999 ? 'Qualifies for FREE express delivery' : 'Free delivery on orders above ₹999'} &bull; 14-day easy returns
          </p>
        </div>
      </div>
    </div>
  `;

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || event.target.closest('[data-qv-close]')) {
      closeQuickView();
      return;
    }

    const sizeBtn = event.target.closest('[data-qv-size]');
    if (sizeBtn) {
      chosenSize = sizeBtn.dataset.qvSize;
      onSelectSize?.(product.id, chosenSize);
      const group = backdrop.querySelector('#qv-size-group');
      if (group) group.innerHTML = renderSizeButtons();
      return;
    }

    if (event.target.closest('[data-qv-add]')) {
      onAddToBag?.(product.id, chosenSize);
      closeQuickView();
    }
  });

  document.body.appendChild(backdrop);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', handleKeydown);
  activeModalEl = backdrop;
  backdrop.querySelector('[data-qv-close]')?.focus();
}
