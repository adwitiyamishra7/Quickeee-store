/**
 * Screen 4: Checkout & Payment (Mocked)
 * - Mock saved address with edit & add-new support and full inline validation.
 * - Order summary with exact breakdown.
 * - 4 payment methods:
 *   1. UPI (GPay / PhonePe / Paytm quick apps + UPI ID validation; fail@upi triggers failure)
 *   2. Card (grouped number, expiry, CVV, cardholder name, Visa/Mastercard/RuPay detection)
 *   3. Net Banking (popular quick picks + full Indian bank dropdown)
 *   4. Cash on Delivery (strictly orders below ₹5,000)
 * - Pay button shows exact payable amount, stays disabled until valid.
 * - Processing state + strict double-submit guard.
 *
 * Security: Card details live strictly in ephemeral closure variables and are
 * NEVER stored in localStorage/sessionStorage or logged to the console.
 */

import { ALL_BANKS, INDIAN_STATES, POPULAR_BANKS, getBankById } from '../data/banks.js';
import { COD_MAX_AMOUNT, formatINR } from '../utils/pricing.js';
import {
  detectCardNetwork,
  formatCardNumber,
  formatExpiry,
  validateAddress,
  validateCardDetails,
  validateUpiId,
} from '../utils/validation.js';
import {
  getSelectedAddress,
  getState,
  getSummary,
  recordOrder,
  selectAddress,
  upsertAddress,
} from '../state/store.js';
import { renderPriceBreakdown } from '../components/price-summary.js';
import {
  escapeHtml,
  generateOrderId,
  getEstimatedDeliveryRange,
  icons,
  showToast,
} from '../utils/dom.js';

const UPI_APPS = [
  { id: 'gpay', label: 'Google Pay' },
  { id: 'phonepe', label: 'PhonePe' },
  { id: 'paytm', label: 'Paytm' },
];

export function mountCheckoutScreen(container, navigate) {
  const initialSummary = getSummary();
  if (initialSummary.items.length === 0) {
    container.innerHTML = `
      <section class="screen">
        <div class="container">
          <div class="empty-state" style="margin-top:2rem;">
            <div class="empty-state__icon" aria-hidden="true">${icons.bag}</div>
            <h1 class="empty-state__title">Nothing to check out yet</h1>
            <p class="empty-state__copy">
              Add a pair of sneakers to your bag before proceeding to checkout and payment.
            </p>
            <a href="#/" class="btn btn--primary btn--lg">
              ${icons.arrowLeft}
              Continue Shopping
            </a>
          </div>
        </div>
      </section>
    `;
    return;
  }

  // Ephemeral checkout state (never persisted for card fields)
  let addressMode = 'list'; // 'list' | 'add' | 'edit'
  let editingAddress = null;
  let addressErrors = {};

  let paymentMethod = 'upi'; // 'upi' | 'card' | 'netbanking' | 'cod'
  let upiApp = 'gpay';
  let upiId = '';
  let upiTouched = false;

  // In-memory only — discarded when leaving checkout
  const card = {
    number: '',
    expiry: '',
    cvv: '',
    name: '',
  };
  const cardTouched = {
    number: false,
    expiry: false,
    cvv: false,
    name: false,
  };

  let selectedBankId = 'hdfc';
  let isProcessing = false;
  let paymentError = null; // { title, message, method }

  function getPaymentValidity(summary) {
    const selectedAddr = getSelectedAddress();
    if (!selectedAddr) {
      return { valid: false, reason: 'Please add a delivery address.' };
    }

    if (paymentMethod === 'upi') {
      const check = validateUpiId(upiId);
      return { valid: check.isValid, reason: check.error, upi: check };
    }
    if (paymentMethod === 'card') {
      const check = validateCardDetails(card);
      return { valid: check.isValid, reason: 'Complete valid card details.', card: check };
    }
    if (paymentMethod === 'netbanking') {
      const bank = getBankById(selectedBankId);
      return { valid: Boolean(bank), reason: 'Select a bank.', bank };
    }
    if (paymentMethod === 'cod') {
      return {
        valid: summary.isCodEligible,
        reason: `Cash on Delivery is available only below ${formatINR(COD_MAX_AMOUNT)}.`,
      };
    }
    return { valid: false, reason: 'Select a payment method.' };
  }

  function updatePayButtonState() {
    const summary = getSummary();
    const payBtn = container.querySelector('#checkout-pay-btn');
    if (!payBtn) return;

    const validity = getPaymentValidity(summary);
    payBtn.disabled = isProcessing || !validity.valid || addressMode !== 'list';

    if (isProcessing) {
      payBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Processing ${formatINR(summary.finalTotal)}…</span>`;
    } else if (paymentMethod === 'cod') {
      payBtn.innerHTML = `<span>Place Order &bull; ${formatINR(summary.finalTotal)}</span>`;
    } else {
      payBtn.innerHTML = `${icons.lock}<span>Pay ${formatINR(summary.finalTotal)}</span>`;
    }
  }

  function updateCardInlineFeedback() {
    const validation = validateCardDetails(card);
    const badgeSlot = container.querySelector('#card-network-slot');
    if (badgeSlot) {
      badgeSlot.innerHTML = validation.network
        ? `<span class="card-network-badge card-network-badge--${validation.network.id}">${escapeHtml(validation.network.label)}</span>`
        : '';
    }

    ['number', 'expiry', 'cvv', 'name'].forEach((field) => {
      const errEl = container.querySelector(`#err-card-${field}`);
      const inputEl = container.querySelector(`#card-${field}`);
      const msg = cardTouched[field] ? validation.errors[field] || '' : '';
      if (errEl) errEl.textContent = msg;
      if (inputEl) inputEl.classList.toggle('has-error', Boolean(msg));
    });
  }

  function updateUpiInlineFeedback() {
    const check = validateUpiId(upiId);
    const errEl = container.querySelector('#err-upi-id');
    const inputEl = container.querySelector('#upi-id-input');
    const msg = upiTouched && !check.isValid ? check.error : '';
    if (errEl) errEl.textContent = msg;
    if (inputEl) inputEl.classList.toggle('has-error', Boolean(msg));
  }

  function renderAddressSection() {
    const { addresses, selectedAddressId } = getState();

    if (addressMode === 'add' || addressMode === 'edit') {
      const draft = editingAddress || {
        fullName: '',
        phone: '',
        line1: '',
        landmark: '',
        city: '',
        state: 'Karnataka',
        pincode: '',
        type: 'Home',
      };

      const stateOptions = INDIAN_STATES.map(
        (st) =>
          `<option value="${escapeHtml(st)}" ${draft.state === st ? 'selected' : ''}>${escapeHtml(st)}</option>`,
      ).join('');

      return `
        <div class="panel">
          <div class="panel__header">
            <h2 class="panel__title">${icons.mapPin} ${addressMode === 'edit' ? 'Edit Delivery Address' : 'Add New Address'}</h2>
            <button type="button" class="btn btn--ghost btn--sm" data-action="cancel-address">Cancel</button>
          </div>

          <form id="address-form" novalidate>
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="addr-name">Full name</label>
                <input id="addr-name" name="fullName" class="form-input ${addressErrors.fullName ? 'has-error' : ''}" value="${escapeHtml(draft.fullName)}" placeholder="e.g. Adwitiya Mishra" required />
                <span class="field-error">${escapeHtml(addressErrors.fullName || '')}</span>
              </div>

              <div class="form-field">
                <label class="form-label" for="addr-phone">Mobile number (10 digits)</label>
                <input id="addr-phone" name="phone" inputmode="numeric" maxlength="10" class="form-input ${addressErrors.phone ? 'has-error' : ''}" value="${escapeHtml(draft.phone)}" placeholder="9876543210" required />
                <span class="field-error">${escapeHtml(addressErrors.phone || '')}</span>
              </div>

              <div class="form-field form-field--full">
                <label class="form-label" for="addr-line1">Flat / House No., Building, Street</label>
                <input id="addr-line1" name="line1" class="form-input ${addressErrors.line1 ? 'has-error' : ''}" value="${escapeHtml(draft.line1)}" placeholder="42B Indiranagar 100 Feet Road" required />
                <span class="field-error">${escapeHtml(addressErrors.line1 || '')}</span>
              </div>

              <div class="form-field form-field--full">
                <label class="form-label" for="addr-landmark">Landmark (optional)</label>
                <input id="addr-landmark" name="landmark" class="form-input" value="${escapeHtml(draft.landmark || '')}" placeholder="Near metro station or park" />
              </div>

              <div class="form-field">
                <label class="form-label" for="addr-city">City</label>
                <input id="addr-city" name="city" class="form-input ${addressErrors.city ? 'has-error' : ''}" value="${escapeHtml(draft.city)}" placeholder="Bengaluru" required />
                <span class="field-error">${escapeHtml(addressErrors.city || '')}</span>
              </div>

              <div class="form-field">
                <label class="form-label" for="addr-pincode">PIN Code</label>
                <input id="addr-pincode" name="pincode" inputmode="numeric" maxlength="6" class="form-input ${addressErrors.pincode ? 'has-error' : ''}" value="${escapeHtml(draft.pincode)}" placeholder="560038" required />
                <span class="field-error">${escapeHtml(addressErrors.pincode || '')}</span>
              </div>

              <div class="form-field">
                <label class="form-label" for="addr-state">State</label>
                <select id="addr-state" name="state" class="form-input ${addressErrors.state ? 'has-error' : ''}">
                  ${stateOptions}
                </select>
                <span class="field-error">${escapeHtml(addressErrors.state || '')}</span>
              </div>

              <div class="form-field">
                <span class="form-label">Address type</span>
                <div class="segmented-pills" role="group" aria-label="Address type">
                  <label class="chip ${draft.type !== 'Work' ? 'is-active' : ''}" style="cursor:pointer;">
                    <input type="radio" name="type" value="Home" class="sr-only" ${draft.type !== 'Work' ? 'checked' : ''} />
                    Home
                  </label>
                  <label class="chip ${draft.type === 'Work' ? 'is-active' : ''}" style="cursor:pointer;">
                    <input type="radio" name="type" value="Work" class="sr-only" ${draft.type === 'Work' ? 'checked' : ''} />
                    Work
                  </label>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:0.75rem;margin-top:1.15rem;flex-wrap:wrap;">
              <button type="submit" class="btn btn--primary">Save Address</button>
              <button type="button" class="btn btn--secondary" data-action="cancel-address">Cancel</button>
            </div>
          </form>
        </div>
      `;
    }

    const cards = addresses
      .map((addr) => {
        const selected = addr.id === selectedAddressId;
        return `
          <div class="address-card ${selected ? 'is-selected' : ''}" data-action="select-address" data-address-id="${escapeHtml(addr.id)}">
            <div class="address-card__left">
              <input
                type="radio"
                class="address-card__radio"
                name="deliveryAddress"
                value="${escapeHtml(addr.id)}"
                ${selected ? 'checked' : ''}
                aria-label="Deliver to ${escapeHtml(addr.fullName)}, ${escapeHtml(addr.city)}"
              />
              <div>
                <div class="address-card__name">
                  <span>${escapeHtml(addr.fullName)}</span>
                  <span class="badge badge--light">${escapeHtml(addr.type)}</span>
                </div>
                <p class="address-card__line">
                  ${escapeHtml(addr.line1)}${addr.landmark ? `, ${escapeHtml(addr.landmark)}` : ''}
                </p>
                <p class="address-card__line">
                  ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} — <span class="mono">${escapeHtml(addr.pincode)}</span>
                </p>
                <p class="address-card__line tabular">Mobile: +91 ${escapeHtml(addr.phone)}</p>
              </div>
            </div>

            <button
              type="button"
              class="btn btn--ghost btn--sm"
              data-action="edit-address"
              data-address-id="${escapeHtml(addr.id)}"
              aria-label="Edit address for ${escapeHtml(addr.fullName)}"
            >
              ${icons.edit}
              Edit
            </button>
          </div>
        `;
      })
      .join('');

    return `
      <div class="panel">
        <div class="panel__header">
          <h2 class="panel__title">${icons.mapPin} Delivery Address</h2>
          <button type="button" class="btn btn--secondary btn--sm" data-action="add-address">
            ${icons.plus}
            Add New
          </button>
        </div>
        <div class="address-list">${cards}</div>
      </div>
    `;
  }

  function renderPaymentSection(summary) {
    // Auto-switch off COD if order total reaches or exceeds ₹5,000
    if (paymentMethod === 'cod' && !summary.isCodEligible) {
      paymentMethod = 'upi';
    }

    const cardNetwork = detectCardNetwork(card.number);
    const cardValidation = validateCardDetails(card);
    const upiCheck = validateUpiId(upiId);

    const bankOptions = ALL_BANKS.map(
      (b) =>
        `<option value="${escapeHtml(b.id)}" ${selectedBankId === b.id ? 'selected' : ''}>${escapeHtml(b.name)}</option>`,
    ).join('');

    return `
      <div class="panel" style="margin-top:1.25rem;">
        <div class="panel__header">
          <h2 class="panel__title">${icons.lock} Payment Method</h2>
          <span class="badge badge--light">Demo Mode</span>
        </div>

        ${
          paymentError
            ? `
              <div class="error-banner" role="alert">
                <div>
                  <div class="error-banner__title">${escapeHtml(paymentError.title)}</div>
                  <p class="error-banner__text">${escapeHtml(paymentError.message)}</p>
                  <div class="error-banner__actions">
                    <button type="button" class="btn btn--primary btn--sm" data-action="retry-payment">
                      Retry Payment
                    </button>
                    <button type="button" class="btn btn--secondary btn--sm" data-action="switch-to-card">
                      Try Card Instead
                    </button>
                  </div>
                </div>
                <button type="button" class="btn btn--ghost btn--sm" data-action="dismiss-error" aria-label="Dismiss payment error">
                  ${icons.close}
                </button>
              </div>
            `
            : ''
        }

        ${
          isProcessing
            ? `
              <div class="processing-banner" role="status" aria-live="polite">
                <span class="spinner" aria-hidden="true"></span>
                <span>Connecting to mock payment gateway… Please do not refresh or press back.</span>
              </div>
            `
            : ''
        }

        <div class="payment-methods" role="radiogroup" aria-label="Choose payment method">
          <!-- 1. UPI -->
          <div class="payment-option ${paymentMethod === 'upi' ? 'is-selected' : ''}">
            <button
              type="button"
              role="radio"
              aria-checked="${paymentMethod === 'upi'}"
              class="payment-option__head"
              data-action="select-payment"
              data-method="upi"
              aria-expanded="${paymentMethod === 'upi'}"
              ${isProcessing ? 'disabled' : ''}
            >
              <span class="payment-option__lead">
                <span class="radio-dot" aria-hidden="true"></span>
                <span class="payment-option__icon" aria-hidden="true">${icons.upi}</span>
                <span>
                  <span class="payment-option__title">UPI</span>
                  <span class="payment-option__sub" style="display:block;">Google Pay, PhonePe, Paytm or any UPI ID</span>
                </span>
              </span>
              <span class="badge badge--success">Instant</span>
            </button>

            ${
              paymentMethod === 'upi'
                ? `
                  <div class="payment-option__body">
                    <p class="form-label" style="margin-bottom:0.45rem;">Choose UPI app</p>
                    <div class="quick-picks" role="group" aria-label="Popular UPI apps">
                      ${UPI_APPS.map(
                        (app) => `
                          <button
                            type="button"
                            class="quick-pick ${upiApp === app.id ? 'is-selected' : ''}"
                            data-action="select-upi-app"
                            data-app="${escapeHtml(app.id)}"
                            aria-pressed="${upiApp === app.id}"
                          >
                            ${escapeHtml(app.label)}
                          </button>
                        `,
                      ).join('')}
                    </div>

                    <div class="form-field">
                      <label class="form-label" for="upi-id-input">UPI ID</label>
                      <input
                        id="upi-id-input"
                        type="text"
                        class="form-input mono ${upiTouched && !upiCheck.isValid ? 'has-error' : ''}"
                        placeholder="yourname@okaxis"
                        value="${escapeHtml(upiId)}"
                        autocomplete="off"
                        aria-describedby="err-upi-id upi-hint"
                      />
                      <span id="err-upi-id" class="field-error" role="alert">
                        ${upiTouched && !upiCheck.isValid ? escapeHtml(upiCheck.error) : ''}
                      </span>
                    </div>

                    <div id="upi-hint" class="demo-callout">
                      ${icons.info}
                      <span>
                        <strong>Mock test tip:</strong> Use any valid ID like <span class="mono">demo@okaxis</span> for success, or <span class="mono">fail@upi</span> to test the payment failure &amp; retry flow.
                      </span>
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <!-- 2. Card -->
          <div class="payment-option ${paymentMethod === 'card' ? 'is-selected' : ''}">
            <button
              type="button"
              role="radio"
              aria-checked="${paymentMethod === 'card'}"
              class="payment-option__head"
              data-action="select-payment"
              data-method="card"
              aria-expanded="${paymentMethod === 'card'}"
              ${isProcessing ? 'disabled' : ''}
            >
              <span class="payment-option__lead">
                <span class="radio-dot" aria-hidden="true"></span>
                <span class="payment-option__icon" aria-hidden="true">${icons.card}</span>
                <span>
                  <span class="payment-option__title">Credit / Debit Card</span>
                  <span class="payment-option__sub" style="display:block;">Visa, Mastercard &amp; RuPay auto-detected</span>
                </span>
              </span>
            </button>

            ${
              paymentMethod === 'card'
                ? `
                  <div class="payment-option__body">
                    <div class="form-grid">
                      <div class="form-field form-field--full">
                        <label class="form-label" for="card-number">Card number</label>
                        <div class="input-with-badge">
                          <input
                            id="card-number"
                            type="text"
                            inputmode="numeric"
                            maxlength="19"
                            class="form-input mono ${cardTouched.number && cardValidation.errors.number ? 'has-error' : ''}"
                            placeholder="4111 1111 1111 1111"
                            value="${escapeHtml(card.number)}"
                            autocomplete="off"
                          />
                          <span id="card-network-slot">
                            ${
                              cardNetwork
                                ? `<span class="card-network-badge card-network-badge--${cardNetwork.id}">${escapeHtml(cardNetwork.label)}</span>`
                                : ''
                            }
                          </span>
                        </div>
                        <span id="err-card-number" class="field-error" role="alert">
                          ${cardTouched.number ? escapeHtml(cardValidation.errors.number || '') : ''}
                        </span>
                      </div>

                      <div class="form-field">
                        <label class="form-label" for="card-expiry">Expiry (MM / YY)</label>
                        <input
                          id="card-expiry"
                          type="text"
                          inputmode="numeric"
                          maxlength="7"
                          class="form-input mono ${cardTouched.expiry && cardValidation.errors.expiry ? 'has-error' : ''}"
                          placeholder="08 / 28"
                          value="${escapeHtml(card.expiry)}"
                          autocomplete="off"
                        />
                        <span id="err-card-expiry" class="field-error" role="alert">
                          ${cardTouched.expiry ? escapeHtml(cardValidation.errors.expiry || '') : ''}
                        </span>
                      </div>

                      <div class="form-field">
                        <label class="form-label" for="card-cvv">CVV</label>
                        <input
                          id="card-cvv"
                          type="password"
                          inputmode="numeric"
                          maxlength="4"
                          class="form-input mono ${cardTouched.cvv && cardValidation.errors.cvv ? 'has-error' : ''}"
                          placeholder="•••"
                          value="${escapeHtml(card.cvv)}"
                          autocomplete="off"
                        />
                        <span id="err-card-cvv" class="field-error" role="alert">
                          ${cardTouched.cvv ? escapeHtml(cardValidation.errors.cvv || '') : ''}
                        </span>
                      </div>

                      <div class="form-field form-field--full">
                        <label class="form-label" for="card-name">Cardholder name</label>
                        <input
                          id="card-name"
                          type="text"
                          class="form-input ${cardTouched.name && cardValidation.errors.name ? 'has-error' : ''}"
                          placeholder="Name as printed on card"
                          value="${escapeHtml(card.name)}"
                          autocomplete="off"
                        />
                        <span id="err-card-name" class="field-error" role="alert">
                          ${cardTouched.name ? escapeHtml(cardValidation.errors.name || '') : ''}
                        </span>
                      </div>
                    </div>

                    <div class="demo-callout">
                      ${icons.shield}
                      <span>
                        <strong>Mock payment only:</strong> Nothing is sent, saved, or logged. Test prefixes:
                        <span class="mono">4111 1111 1111 1111</span> (Visa),
                        <span class="mono">5555 5555 5555 4444</span> (Mastercard),
                        <span class="mono">6070 0000 0000 0002</span> (RuPay).
                      </span>
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <!-- 3. Net Banking -->
          <div class="payment-option ${paymentMethod === 'netbanking' ? 'is-selected' : ''}">
            <button
              type="button"
              role="radio"
              aria-checked="${paymentMethod === 'netbanking'}"
              class="payment-option__head"
              data-action="select-payment"
              data-method="netbanking"
              aria-expanded="${paymentMethod === 'netbanking'}"
              ${isProcessing ? 'disabled' : ''}
            >
              <span class="payment-option__lead">
                <span class="radio-dot" aria-hidden="true"></span>
                <span class="payment-option__icon" aria-hidden="true">${icons.bank}</span>
                <span>
                  <span class="payment-option__title">Net Banking</span>
                  <span class="payment-option__sub" style="display:block;">Popular quick picks &amp; 16 Indian banks</span>
                </span>
              </span>
            </button>

            ${
              paymentMethod === 'netbanking'
                ? `
                  <div class="payment-option__body">
                    <p class="form-label" style="margin-bottom:0.45rem;">Popular banks</p>
                    <div class="quick-picks" role="group" aria-label="Popular banks">
                      ${POPULAR_BANKS.map(
                        (bank) => `
                          <button
                            type="button"
                            class="quick-pick ${selectedBankId === bank.id ? 'is-selected' : ''}"
                            data-action="select-bank"
                            data-bank-id="${escapeHtml(bank.id)}"
                            aria-pressed="${selectedBankId === bank.id}"
                          >
                            ${escapeHtml(bank.short)}
                          </button>
                        `,
                      ).join('')}
                    </div>

                    <div class="form-field">
                      <label class="form-label" for="all-banks-select">Or choose from all supported banks</label>
                      <select id="all-banks-select" class="form-input">
                        ${bankOptions}
                      </select>
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <!-- 4. Cash on Delivery -->
          <div class="payment-option ${paymentMethod === 'cod' ? 'is-selected' : ''} ${!summary.isCodEligible ? 'is-disabled' : ''}">
            <button
              type="button"
              role="radio"
              aria-checked="${paymentMethod === 'cod'}"
              aria-disabled="${!summary.isCodEligible || isProcessing}"
              class="payment-option__head"
              data-action="select-payment"
              data-method="cod"
              aria-expanded="${paymentMethod === 'cod'}"
              ${!summary.isCodEligible || isProcessing ? 'disabled' : ''}
            >
              <span class="payment-option__lead">
                <span class="radio-dot" aria-hidden="true"></span>
                <span class="payment-option__icon" aria-hidden="true">${icons.cash}</span>
                <span>
                  <span class="payment-option__title">Cash on Delivery</span>
                  <span class="payment-option__sub" style="display:block;">
                    ${
                      summary.isCodEligible
                        ? 'Pay in cash or UPI at your doorstep on delivery.'
                        : `Unavailable for orders of ${formatINR(COD_MAX_AMOUNT)} or above (current total: ${formatINR(summary.finalTotal)}).`
                    }
                  </span>
                </span>
              </span>
              ${
                summary.isCodEligible
                  ? `<span class="badge badge--success">Eligible</span>`
                  : `<span class="badge badge--error">Under ₹5,000 only</span>`
              }
            </button>

            ${
              paymentMethod === 'cod' && summary.isCodEligible
                ? `
                  <div class="payment-option__body">
                    <p style="font-size:0.84rem;color:var(--ink-secondary);">
                      Please keep exact change of <strong>${formatINR(summary.finalTotal)}</strong> handy, or pay via our courier’s QR scanner on arrival.
                    </p>
                  </div>
                `
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const summary = getSummary();
    const miniItemsHtml = summary.items
      .map(
        (item) => `
          <div class="mini-item">
            <img class="mini-item__img" src="${escapeHtml(item.product.image)}" alt="${escapeHtml(item.product.name)}" width="52" height="52" />
            <div>
              <p class="mini-item__name">${escapeHtml(item.product.name)}</p>
              <p class="mini-item__meta">${escapeHtml(item.size)} &bull; Qty ${item.quantity}</p>
            </div>
            <span class="mini-item__price">${formatINR(item.lineSubtotal)}</span>
          </div>
        `,
      )
      .join('');

    container.innerHTML = `
      <section class="screen">
        <div class="container">
          <header class="screen-header">
            <div>
              <p class="screen-header__eyebrow">Step 2 of 3</p>
              <h1 class="screen-header__title">Checkout &amp; Payment</h1>
            </div>
            <a href="#/bag" class="btn btn--secondary btn--sm">
              ${icons.arrowLeft}
              Edit Bag
            </a>
          </header>

          <div class="split-layout">
            <div>
              ${renderAddressSection()}
              ${renderPaymentSection(summary)}
            </div>

            <aside class="split-layout__aside">
              <div class="panel summary-card">
                <div class="panel__header" style="margin-bottom:0;">
                  <h2 class="panel__title">Order Summary</h2>
                  <span class="badge badge--light tabular">${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'items'}</span>
                </div>

                <div class="checkout-items-mini">
                  ${miniItemsHtml}
                </div>

                <div class="breakdown__divider" role="separator"></div>

                ${renderPriceBreakdown(summary, { showCouponBox: false, showSavingsPill: true })}

                <button
                  type="button"
                  id="checkout-pay-btn"
                  class="btn btn--primary btn--lg btn--full"
                  data-action="submit-payment"
                ></button>

                <p class="field-hint" style="text-align:center;">
                  ${addressMode !== 'list' ? 'Save or cancel your address form to continue.' : 'Simulated payment environment — no real charge occurs.'}
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    `;

    bindDynamicInputs();
    updatePayButtonState();
  }

  function bindDynamicInputs() {
    const upiInput = container.querySelector('#upi-id-input');
    if (upiInput) {
      upiInput.addEventListener('input', (event) => {
        upiId = event.target.value;
        upiTouched = true;
        paymentError = null;
        updateUpiInlineFeedback();
        updatePayButtonState();
      });
      upiInput.addEventListener('blur', () => {
        upiTouched = true;
        updateUpiInlineFeedback();
      });
    }

    const cardNumberInput = container.querySelector('#card-number');
    if (cardNumberInput) {
      cardNumberInput.addEventListener('input', (event) => {
        const formatted = formatCardNumber(event.target.value);
        card.number = formatted;
        event.target.value = formatted;
        if (formatted.replace(/\s/g, '').length >= 4) cardTouched.number = true;
        updateCardInlineFeedback();
        updatePayButtonState();
      });
      cardNumberInput.addEventListener('blur', () => {
        cardTouched.number = true;
        updateCardInlineFeedback();
      });
    }

    const cardExpiryInput = container.querySelector('#card-expiry');
    if (cardExpiryInput) {
      cardExpiryInput.addEventListener('input', (event) => {
        const formatted = formatExpiry(event.target.value);
        card.expiry = formatted;
        event.target.value = formatted;
        updateCardInlineFeedback();
        updatePayButtonState();
      });
      cardExpiryInput.addEventListener('blur', () => {
        cardTouched.expiry = true;
        updateCardInlineFeedback();
      });
    }

    const cardCvvInput = container.querySelector('#card-cvv');
    if (cardCvvInput) {
      cardCvvInput.addEventListener('input', (event) => {
        const cleaned = event.target.value.replace(/\D/g, '').slice(0, 4);
        card.cvv = cleaned;
        event.target.value = cleaned;
        updateCardInlineFeedback();
        updatePayButtonState();
      });
      cardCvvInput.addEventListener('blur', () => {
        cardTouched.cvv = true;
        updateCardInlineFeedback();
      });
    }

    const cardNameInput = container.querySelector('#card-name');
    if (cardNameInput) {
      cardNameInput.addEventListener('input', (event) => {
        card.name = event.target.value;
        updateCardInlineFeedback();
        updatePayButtonState();
      });
      cardNameInput.addEventListener('blur', () => {
        cardTouched.name = true;
        updateCardInlineFeedback();
      });
    }

    const bankSelect = container.querySelector('#all-banks-select');
    if (bankSelect) {
      bankSelect.addEventListener('change', (event) => {
        selectedBankId = event.target.value;
        container.querySelectorAll('[data-action="select-bank"]').forEach((btn) => {
          const active = btn.dataset.bankId === selectedBankId;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        updatePayButtonState();
      });
    }

    const addressForm = container.querySelector('#address-form');
    if (addressForm) {
      addressForm.querySelectorAll('input[name="type"]').forEach((radio) => {
        radio.addEventListener('change', () => {
          addressForm.querySelectorAll('input[name="type"]').forEach((r) => {
            r.closest('.chip')?.classList.toggle('is-active', r.checked);
          });
        });
      });

      addressForm.querySelector('#addr-phone')?.addEventListener('input', (event) => {
        event.target.value = event.target.value.replace(/\D/g, '').slice(0, 10);
      });
      addressForm.querySelector('#addr-pincode')?.addEventListener('input', (event) => {
        event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
      });

      addressForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const formData = new FormData(addressForm);
        const raw = {
          id: editingAddress?.id || null,
          fullName: formData.get('fullName'),
          phone: formData.get('phone'),
          line1: formData.get('line1'),
          landmark: formData.get('landmark'),
          city: formData.get('city'),
          state: formData.get('state'),
          pincode: formData.get('pincode'),
          type: formData.get('type') || 'Home',
        };
        const check = validateAddress(raw);
        if (!check.isValid) {
          addressErrors = check.errors;
          editingAddress = raw;
          render();
          container.querySelector('#address-form .has-error')?.focus();
          return;
        }
        upsertAddress(check.normalized);
        addressErrors = {};
        editingAddress = null;
        addressMode = 'list';
        showToast('Delivery address saved', 'success');
        render();
      });
    }
  }

  let paymentTimer = null;
  let isUnmounted = false;

  const handleLeaveCheckout = () => {
    const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
    if (hash !== 'checkout' && hash !== 'payment') {
      isUnmounted = true;
      if (paymentTimer) {
        window.clearTimeout(paymentTimer);
        paymentTimer = null;
      }
      // Wipe in-memory card fields immediately upon leaving checkout
      card.number = '';
      card.expiry = '';
      card.cvv = '';
      card.name = '';
      window.removeEventListener('hashchange', handleLeaveCheckout);
    }
  };
  window.addEventListener('hashchange', handleLeaveCheckout);

  function handlePaymentSubmit() {
    if (isProcessing) return; // Strict double-submission guard
    const summary = getSummary();
    const validity = getPaymentValidity(summary);
    if (!validity.valid || addressMode !== 'list') {
      showToast(validity.reason || 'Please check your payment details.', 'error');
      return;
    }

    paymentError = null;
    isProcessing = true;
    render();

    const submittedMethod = paymentMethod;
    const submittedUpiId = upiId.trim().toLowerCase();
    const submittedUpiApp =
      UPI_APPS.find((a) => a.id === upiApp)?.label ?? 'UPI';
    const submittedBank = getBankById(selectedBankId);
    const submittedCardNetwork = validity.card?.network?.label ?? 'Card';
    const submittedCardLast4 = validity.card?.last4 ?? '';
    const selectedAddr = getSelectedAddress();

    paymentTimer = window.setTimeout(() => {
      paymentTimer = null;
      if (isUnmounted || !container.isConnected) return;
      isProcessing = false;

      // Simulated payment failure path for fail@upi
      if (submittedMethod === 'upi' && submittedUpiId === 'fail@upi') {
        paymentError = {
          title: 'Payment declined (Simulated)',
          message:
            'Your issuing bank declined the request for fail@upi. No money was deducted. Retry with another UPI ID or switch payment method.',
          method: 'upi',
        };
        showToast('Payment failed — please retry or use another method', 'error');
        render();
        return;
      }

      let paymentLabel = 'Cash on Delivery';
      if (submittedMethod === 'upi') {
        paymentLabel = `UPI • ${submittedUpiApp} (${submittedUpiId})`;
      } else if (submittedMethod === 'card') {
        paymentLabel = `${submittedCardNetwork} Card ending in ${submittedCardLast4}`;
        // Wipe ephemeral in-memory card fields immediately after use
        card.number = '';
        card.expiry = '';
        card.cvv = '';
        card.name = '';
      } else if (submittedMethod === 'netbanking') {
        paymentLabel = `Net Banking • ${submittedBank?.name ?? 'Bank'}`;
      }

      const now = new Date();
      const orderSnapshot = {
        orderId: generateOrderId(now),
        createdAt: now.toISOString(),
        estimatedDelivery: getEstimatedDeliveryRange(now),
        paymentMethod: paymentLabel,
        paymentType: submittedMethod,
        address: { ...selectedAddr },
        items: summary.items.map((item) => ({
          productId: item.productId,
          brand: item.product.brand,
          name: item.product.name,
          colorway: item.product.colorway,
          image: item.product.image,
          size: item.size,
          quantity: item.quantity,
          price: item.product.price,
          lineSubtotal: item.lineSubtotal,
          lineMrp: item.lineMrp,
        })),
        breakdown: {
          itemCount: summary.itemCount,
          totalMrp: summary.totalMrp,
          productDiscount: summary.productDiscount,
          appliedCouponCode: summary.appliedCoupon?.code ?? null,
          couponDiscount: summary.couponDiscount,
          deliveryFee: summary.deliveryFee,
          isFreeDelivery: summary.isFreeDelivery,
          finalTotal: summary.finalTotal,
          totalSavings: summary.totalSavings,
        },
      };

      recordOrder(orderSnapshot);
      navigate('success');
    }, 1350);
  }

  render();

  container.addEventListener('change', (event) => {
    const addrRadio = event.target.closest('input[name="deliveryAddress"]');
    if (addrRadio && !isProcessing) {
      selectAddress(addrRadio.value);
      render();
      container.querySelector(`input[name="deliveryAddress"][value="${addrRadio.value}"]`)?.focus();
    }
  });

  container.addEventListener('click', (event) => {
    if (isProcessing) return;

    const editAddrBtn = event.target.closest('[data-action="edit-address"]');
    if (editAddrBtn) {
      event.stopPropagation();
      const target = getState().addresses.find(
        (a) => a.id === editAddrBtn.dataset.addressId,
      );
      if (target) {
        editingAddress = { ...target };
        addressErrors = {};
        addressMode = 'edit';
        render();
      }
      return;
    }

    const addAddrBtn = event.target.closest('[data-action="add-address"]');
    if (addAddrBtn) {
      editingAddress = null;
      addressErrors = {};
      addressMode = 'add';
      render();
      return;
    }

    const cancelAddrBtn = event.target.closest('[data-action="cancel-address"]');
    if (cancelAddrBtn) {
      editingAddress = null;
      addressErrors = {};
      addressMode = 'list';
      render();
      return;
    }

    const selectAddrCard = event.target.closest('[data-action="select-address"]');
    if (selectAddrCard) {
      selectAddress(selectAddrCard.dataset.addressId);
      render();
      return;
    }

    const payMethodBtn = event.target.closest('[data-action="select-payment"]');
    if (payMethodBtn && !payMethodBtn.disabled) {
      paymentMethod = payMethodBtn.dataset.method;
      paymentError = null;
      render();
      return;
    }

    const upiAppBtn = event.target.closest('[data-action="select-upi-app"]');
    if (upiAppBtn) {
      upiApp = upiAppBtn.dataset.app;
      container.querySelectorAll('[data-action="select-upi-app"]').forEach((btn) => {
        const active = btn.dataset.app === upiApp;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      return;
    }

    const bankBtn = event.target.closest('[data-action="select-bank"]');
    if (bankBtn) {
      selectedBankId = bankBtn.dataset.bankId;
      container.querySelectorAll('[data-action="select-bank"]').forEach((btn) => {
        const active = btn.dataset.bankId === selectedBankId;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      const select = container.querySelector('#all-banks-select');
      if (select) select.value = selectedBankId;
      updatePayButtonState();
      return;
    }

    if (event.target.closest('[data-action="dismiss-error"]')) {
      paymentError = null;
      render();
      return;
    }

    if (event.target.closest('[data-action="switch-to-card"]')) {
      paymentError = null;
      paymentMethod = 'card';
      render();
      return;
    }

    if (event.target.closest('[data-action="retry-payment"]')) {
      if (paymentMethod === 'upi' && upiId.trim().toLowerCase() === 'fail@upi') {
        paymentError = null;
        render();
        const upiField = container.querySelector('#upi-id-input');
        upiField?.focus();
        upiField?.select();
        showToast('Update UPI ID (e.g. demo@okaxis) to complete payment', 'info');
      } else {
        handlePaymentSubmit();
      }
      return;
    }

    if (event.target.closest('[data-action="submit-payment"]')) {
      handlePaymentSubmit();
    }
  });
}
