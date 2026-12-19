/**
 * Screen 1: Product Listing
 * Features editorial hero showcase, search, category chips, price range filter,
 * sorting (featured, price asc/desc, highest discount), loading skeleton state,
 * empty search/filter state, inline size variant pills, quick-view, and Add to Bag.
 */

import {
  CATEGORIES,
  PRICE_FILTERS,
  PRODUCTS,
  getProductById,
} from '../data/products.js';
import { getDiscountPercent } from '../utils/pricing.js';
import {
  addToCart,
  getSelectedSize,
  getState,
  resetFilters,
  setSelectedSize,
  updateFilters,
} from '../state/store.js';
import {
  renderProductCard,
  renderProductSkeletonGrid,
} from '../components/product-card.js';
import { openQuickView } from '../components/quick-view.js';
import { debounce, escapeHtml, icons, showToast } from '../utils/dom.js';

let isInitialLoadDone = false;

function getFilteredProducts(filters) {
  const query = filters.search.trim().toLowerCase();
  const priceBand =
    PRICE_FILTERS.find((p) => p.id === filters.priceRange) ?? PRICE_FILTERS[0];

  let list = PRODUCTS.filter((product) => {
    if (filters.category !== 'All' && product.category !== filters.category) {
      return false;
    }
    if (product.price < priceBand.min || product.price > priceBand.max) {
      return false;
    }
    if (query) {
      const haystack = `${product.brand} ${product.name} ${product.category} ${product.colorway}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  switch (filters.sort) {
    case 'price-asc':
      list = [...list].sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list = [...list].sort((a, b) => b.price - a.price);
      break;
    case 'discount':
      list = [...list].sort(
        (a, b) =>
          getDiscountPercent(b.mrp, b.price) -
          getDiscountPercent(a.mrp, a.price),
      );
      break;
    default:
      list = [...list].sort((a, b) => a.featuredRank - b.featuredRank);
      break;
  }

  return list;
}

function renderResultsArea(root, { showSkeleton = false } = {}) {
  const gridContainer = root.querySelector('#catalog-results');
  const countEl = root.querySelector('#results-count');
  if (!gridContainer || !countEl) return;

  const { filters } = getState();
  const filtered = getFilteredProducts(filters);

  countEl.textContent = showSkeleton
    ? 'Curating archive…'
    : `Showing ${filtered.length} of ${PRODUCTS.length} styles`;

  if (showSkeleton) {
    gridContainer.innerHTML = `<div class="product-grid" aria-busy="true">${renderProductSkeletonGrid(8)}</div>`;
    return;
  }

  if (filtered.length === 0) {
    gridContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon" aria-hidden="true">${icons.search}</div>
        <h2 class="empty-state__title">No pairs match your search</h2>
        <p class="empty-state__copy">
          Try clearing your search term, selecting a different category, or widening the price range.
        </p>
        <button type="button" class="btn btn--primary" data-action="reset-filters">
          Reset all filters
        </button>
      </div>
    `;
    return;
  }

  gridContainer.innerHTML = `
    <div class="product-grid">
      ${filtered
        .map((product) =>
          renderProductCard(product, getSelectedSize(product.id)),
        )
        .join('')}
    </div>
  `;
}

function syncCategoryChips(root) {
  const { category } = getState().filters;
  root.querySelectorAll('[data-action="filter-category"]').forEach((chip) => {
    const active = chip.dataset.category === category;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

export function mountListingScreen(container) {
  const { filters } = getState();
  const featured = PRODUCTS[0];

  const categoryChips = CATEGORIES.map(
    (category) => `
      <button
        type="button"
        class="chip ${filters.category === category ? 'is-active' : ''}"
        data-action="filter-category"
        data-category="${escapeHtml(category)}"
        aria-pressed="${filters.category === category}"
      >
        ${escapeHtml(category)}
      </button>
    `,
  ).join('');

  const priceOptions = PRICE_FILTERS.map(
    (band) => `
      <option value="${escapeHtml(band.id)}" ${filters.priceRange === band.id ? 'selected' : ''}>
        ${escapeHtml(band.label)}
      </option>
    `,
  ).join('');

  container.innerHTML = `
    <section class="screen">
      <div class="container">
        <header class="hero-editorial">
          <div>
            <p class="hero-editorial__kicker">Season 04 &bull; Archive Drop</p>
            <h1 class="hero-editorial__title">
              Sculpted silhouettes for <em>daily</em> movement.
            </h1>
            <p class="hero-editorial__copy">
              Independent runners, heritage court leather, and trail-grade utility curated in small batches. Dispatched across India with free shipping above ₹999.
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-bottom:1.5rem;">
              <button type="button" class="btn btn--primary btn--lg" data-action="scroll-catalog">
                Shop the Archive
                ${icons.arrowRight}
              </button>
              <a href="#/coupons" class="btn btn--secondary btn--lg">
                ${icons.tag}
                View Active Coupons
              </a>
            </div>
            <div class="hero-editorial__stats">
              <div>
                <div class="hero-stat__value tabular">${PRODUCTS.length}</div>
                <div class="hero-stat__label">Curated Styles</div>
              </div>
              <div>
                <div class="hero-stat__value tabular">Up to 40%</div>
                <div class="hero-stat__label">Seasonal Markdowns</div>
              </div>
              <div>
                <div class="hero-stat__value tabular">Free ₹999+</div>
                <div class="hero-stat__label">Express Delivery</div>
              </div>
            </div>
          </div>

          <div class="hero-showcase">
            <img
              class="hero-showcase__img"
              src="${escapeHtml(featured.image)}"
              alt="${escapeHtml(featured.brand)} ${escapeHtml(featured.name)}"
              width="720"
              height="540"
            />
            <div class="hero-showcase__caption">
              <div>
                <p class="hero-showcase__name">${escapeHtml(featured.brand)} — ${escapeHtml(featured.name)}</p>
                <p class="hero-showcase__sub">${escapeHtml(featured.colorway)} &bull; Featured Pair</p>
              </div>
              <button
                type="button"
                class="btn btn--primary btn--sm"
                data-action="quick-view"
                data-product-id="${escapeHtml(featured.id)}"
              >
                Inspect
              </button>
            </div>
          </div>
        </header>

        <div id="catalog-section" class="catalog-toolbar">
          <div class="catalog-toolbar__top">
            <div class="search-field">
              <span class="search-field__icon" aria-hidden="true">${icons.search}</span>
              <input
                type="search"
                id="catalog-search"
                class="search-field__input"
                placeholder="Search brand, model, or colorway…"
                value="${escapeHtml(filters.search)}"
                aria-label="Search sneakers"
                autocomplete="off"
              />
              <button
                type="button"
                class="search-field__clear"
                id="search-clear-btn"
                aria-label="Clear search"
                ${filters.search ? '' : 'hidden'}
              >
                ${icons.close}
              </button>
            </div>

            <div class="catalog-toolbar__controls">
              <label class="sr-only" for="price-filter">Filter by price</label>
              <select id="price-filter" class="select-control" aria-label="Filter by price range">
                ${priceOptions}
              </select>

              <label class="sr-only" for="sort-select">Sort products</label>
              <select id="sort-select" class="select-control" aria-label="Sort products">
                <option value="featured" ${filters.sort === 'featured' ? 'selected' : ''}>Sort: Featured</option>
                <option value="price-asc" ${filters.sort === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
                <option value="price-desc" ${filters.sort === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
                <option value="discount" ${filters.sort === 'discount' ? 'selected' : ''}>Highest Discount</option>
              </select>
            </div>
          </div>

          <div class="catalog-toolbar__bottom">
            <div class="category-rail" role="group" aria-label="Filter by category">
              ${categoryChips}
            </div>
            <p class="results-meta tabular" id="results-count" aria-live="polite"></p>
          </div>
        </div>

        <div id="catalog-results"></div>
      </div>
    </section>
  `;

  // Show a brief skeleton loader on very first visit to demonstrate the loading state gracefully
  if (!isInitialLoadDone) {
    renderResultsArea(container, { showSkeleton: true });
    window.setTimeout(() => {
      isInitialLoadDone = true;
      renderResultsArea(container);
    }, 260);
  } else {
    renderResultsArea(container);
  }

  const searchInput = container.querySelector('#catalog-search');
  const clearBtn = container.querySelector('#search-clear-btn');
  const priceSelect = container.querySelector('#price-filter');
  const sortSelect = container.querySelector('#sort-select');

  const debouncedSearch = debounce((val) => {
    updateFilters({ search: val });
    renderResultsArea(container);
  }, 160);

  searchInput?.addEventListener('input', (event) => {
    const val = event.target.value;
    if (clearBtn) clearBtn.hidden = !val;
    debouncedSearch(val);
  });

  clearBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    clearBtn.hidden = true;
    updateFilters({ search: '' });
    renderResultsArea(container);
  });

  priceSelect?.addEventListener('change', (event) => {
    updateFilters({ priceRange: event.target.value });
    renderResultsArea(container);
  });

  sortSelect?.addEventListener('change', (event) => {
    updateFilters({ sort: event.target.value });
    renderResultsArea(container);
  });

  const handleAdd = (productId, size, btnEl = null) => {
    const res = addToCart(productId, size, 1);
    if (!res.ok) {
      showToast(res.error, 'warning');
      return;
    }
    showToast(`Added ${res.product.name} (${res.size}) to bag`, 'success');
    if (btnEl) {
      const originalHtml = btnEl.innerHTML;
      btnEl.classList.add('is-added');
      btnEl.innerHTML = `${icons.check}<span>Added</span>`;
      btnEl.disabled = true;
      window.setTimeout(() => {
        if (btnEl.isConnected) {
          btnEl.classList.remove('is-added');
          btnEl.innerHTML = originalHtml;
          btnEl.disabled = false;
        }
      }, 950);
    }
  };

  container.addEventListener('click', (event) => {
    const scrollBtn = event.target.closest('[data-action="scroll-catalog"]');
    if (scrollBtn) {
      container
        .querySelector('#catalog-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const catBtn = event.target.closest('[data-action="filter-category"]');
    if (catBtn) {
      updateFilters({ category: catBtn.dataset.category });
      syncCategoryChips(container);
      renderResultsArea(container);
      return;
    }

    const resetBtn = event.target.closest('[data-action="reset-filters"]');
    if (resetBtn) {
      resetFilters();
      if (searchInput) searchInput.value = '';
      if (clearBtn) clearBtn.hidden = true;
      if (priceSelect) priceSelect.value = 'all';
      if (sortSelect) sortSelect.value = 'featured';
      syncCategoryChips(container);
      renderResultsArea(container);
      return;
    }

    const sizeBtn = event.target.closest('[data-action="select-size"]');
    if (sizeBtn) {
      const { productId, size } = sizeBtn.dataset;
      setSelectedSize(productId, size);
      const card = sizeBtn.closest('[data-product-card]');
      card?.querySelectorAll('[data-action="select-size"]').forEach((pill) => {
        const selected = pill.dataset.size === size;
        pill.classList.toggle('is-selected', selected);
        pill.setAttribute('aria-pressed', String(selected));
      });
      return;
    }

    const addBtn = event.target.closest('[data-action="add-to-bag"]');
    if (addBtn) {
      const { productId } = addBtn.dataset;
      handleAdd(productId, getSelectedSize(productId), addBtn);
      return;
    }

    const qvBtn = event.target.closest('[data-action="quick-view"]');
    if (qvBtn) {
      const product = getProductById(qvBtn.dataset.productId);
      if (!product) return;
      openQuickView(product, getSelectedSize(product.id), {
        onSelectSize: (id, size) => {
          setSelectedSize(id, size);
          const card = container.querySelector(`[data-product-card="${id}"]`);
          card?.querySelectorAll('[data-action="select-size"]').forEach((pill) => {
            const selected = pill.dataset.size === size;
            pill.classList.toggle('is-selected', selected);
            pill.setAttribute('aria-pressed', String(selected));
          });
        },
        onAddToBag: (id, size) => handleAdd(id, size),
      });
    }
  });
}
