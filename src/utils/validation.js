/**
 * Pure validation & formatting helpers for checkout addresses and payments.
 * Card details are validated strictly in-memory; nothing is logged or persisted.
 */

export function sanitizeCardNumber(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 16);
}

export function formatCardNumber(raw) {
  const digits = sanitizeCardNumber(raw);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Detect Indian card networks: Visa, Mastercard, or RuPay.
 */
export function detectCardNetwork(raw) {
  const digits = sanitizeCardNumber(raw);
  if (!digits) return null;

  if (/^4/.test(digits)) {
    return { id: 'visa', label: 'Visa' };
  }

  // RuPay prefixes (NPCI standard ranges)
  if (/^(60|65|81|82|508|353|356)/.test(digits)) {
    return { id: 'rupay', label: 'RuPay' };
  }

  // Mastercard ranges: 51-55 and 2221-2720
  if (/^(5[1-5])/.test(digits)) {
    return { id: 'mastercard', label: 'Mastercard' };
  }
  const firstFour = Number(digits.slice(0, 4));
  if (digits.length >= 4 && firstFour >= 2221 && firstFour <= 2720) {
    return { id: 'mastercard', label: 'Mastercard' };
  }

  return null;
}

export function luhnCheck(digits) {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function formatExpiry(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

export function validateCardDetails({ number, expiry, cvv, name }) {
  const errors = {};
  const digits = sanitizeCardNumber(number);
  const network = detectCardNetwork(digits);

  if (!digits) {
    errors.number = 'Enter your 16-digit card number.';
  } else if (digits.length < 16) {
    errors.number = 'Card number must be 16 digits.';
  } else if (!network) {
    errors.number = 'Only Visa, Mastercard, and RuPay cards are supported.';
  } else if (!luhnCheck(digits)) {
    errors.number = 'Enter a valid card number.';
  }

  const expiryDigits = String(expiry || '').replace(/\D/g, '');
  if (!expiryDigits) {
    errors.expiry = 'Enter expiry date (MM / YY).';
  } else if (expiryDigits.length !== 4) {
    errors.expiry = 'Use MM / YY format.';
  } else {
    const month = Number(expiryDigits.slice(0, 2));
    const year = 2000 + Number(expiryDigits.slice(2, 4));
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (month < 1 || month > 12) {
      errors.expiry = 'Month must be between 01 and 12.';
    } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
      errors.expiry = 'This card has expired.';
    }
  }

  const cvvDigits = String(cvv || '').replace(/\D/g, '');
  if (!cvvDigits) {
    errors.cvv = 'Enter 3 or 4-digit CVV.';
  } else if (!/^\d{3,4}$/.test(cvvDigits)) {
    errors.cvv = 'CVV must be 3 or 4 digits.';
  }

  const cleanName = String(name || '').trim();
  if (!cleanName) {
    errors.name = 'Enter the name printed on the card.';
  } else if (cleanName.length < 3) {
    errors.name = 'Name must be at least 3 characters.';
  } else if (!/^[a-zA-Z\s.'-]+$/.test(cleanName)) {
    errors.name = 'Name can only contain letters and spaces.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    network,
    last4: digits.slice(-4),
  };
}

export function validateUpiId(raw) {
  const value = String(raw || '').trim();
  if (!value) {
    return { isValid: false, error: 'Enter your UPI ID (e.g. name@okaxis).' };
  }
  const upiRegex = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,32}$/;
  if (!upiRegex.test(value)) {
    return {
      isValid: false,
      error: 'Enter a valid UPI ID in the format handle@bank.',
    };
  }
  return { isValid: true, error: '', value: value.toLowerCase() };
}

export function validateAddress(addr) {
  const errors = {};
  const fullName = String(addr.fullName || '').trim();
  const phone = String(addr.phone || '').replace(/\D/g, '');
  const line1 = String(addr.line1 || '').trim();
  const city = String(addr.city || '').trim();
  const state = String(addr.state || '').trim();
  const pincode = String(addr.pincode || '').replace(/\D/g, '');

  if (fullName.length < 2) errors.fullName = 'Enter the recipient full name.';
  if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (line1.length < 6) errors.line1 = 'Enter complete street / flat / house details.';
  if (city.length < 2) errors.city = 'Enter city name.';
  if (!state) errors.state = 'Select a state.';
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    errors.pincode = 'Enter a valid 6-digit PIN code.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      ...addr,
      fullName,
      phone,
      line1,
      landmark: String(addr.landmark || '').trim(),
      city,
      state,
      pincode,
      type: addr.type === 'Work' ? 'Work' : 'Home',
    },
  };
}
