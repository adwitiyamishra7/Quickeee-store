/**
 * Mock bank list and default saved Indian delivery address for Checkout.
 */

export const POPULAR_BANKS = [
  { id: 'hdfc', name: 'HDFC Bank', short: 'HDFC' },
  { id: 'icici', name: 'ICICI Bank', short: 'ICICI' },
  { id: 'sbi', name: 'State Bank of India', short: 'SBI' },
  { id: 'axis', name: 'Axis Bank', short: 'AXIS' },
  { id: 'kotak', name: 'Kotak Mahindra Bank', short: 'KOTAK' },
  { id: 'pnb', name: 'Punjab National Bank', short: 'PNB' },
];

export const ALL_BANKS = [
  ...POPULAR_BANKS,
  { id: 'bob', name: 'Bank of Baroda', short: 'BOB' },
  { id: 'canara', name: 'Canara Bank', short: 'CANARA' },
  { id: 'indusind', name: 'IndusInd Bank', short: 'INDUSIND' },
  { id: 'idfc', name: 'IDFC FIRST Bank', short: 'IDFC' },
  { id: 'yes', name: 'Yes Bank', short: 'YES' },
  { id: 'union', name: 'Union Bank of India', short: 'UNION' },
  { id: 'federal', name: 'Federal Bank', short: 'FEDERAL' },
  { id: 'hsbc', name: 'HSBC India', short: 'HSBC' },
  { id: 'scb', name: 'Standard Chartered Bank', short: 'SCB' },
  { id: 'rbl', name: 'RBL Bank', short: 'RBL' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const DEFAULT_ADDRESSES = [
  {
    id: 'addr-default-1',
    fullName: 'Adwitiya Mishra',
    phone: '9876543210',
    line1: '42B Indiranagar 100 Feet Road',
    landmark: 'Near CMH Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    type: 'Home',
  },
];

export function getBankById(bankId) {
  return ALL_BANKS.find((bank) => bank.id === bankId) ?? null;
}
