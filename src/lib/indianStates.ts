// States / UTs with their GST state codes — used by invoices and the admin panel.
// iso = ISO 3166-2:IN subdivision codes (old + new) that IP geolocation may return for the state.
export interface IndianState {
  code: string; // GST state code (2 digits) — what we store
  name: string;
  iso: string[];
}

export const INDIAN_STATES: IndianState[] = [
  { code: '35', name: 'Andaman and Nicobar Islands', iso: ['AN'] },
  { code: '37', name: 'Andhra Pradesh', iso: ['AP'] },
  { code: '12', name: 'Arunachal Pradesh', iso: ['AR'] },
  { code: '18', name: 'Assam', iso: ['AS'] },
  { code: '10', name: 'Bihar', iso: ['BR'] },
  { code: '04', name: 'Chandigarh', iso: ['CH'] },
  { code: '22', name: 'Chhattisgarh', iso: ['CG', 'CT'] },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu', iso: ['DH', 'DN', 'DD'] },
  { code: '07', name: 'Delhi', iso: ['DL'] },
  { code: '30', name: 'Goa', iso: ['GA'] },
  { code: '24', name: 'Gujarat', iso: ['GJ'] },
  { code: '06', name: 'Haryana', iso: ['HR'] },
  { code: '02', name: 'Himachal Pradesh', iso: ['HP'] },
  { code: '01', name: 'Jammu and Kashmir', iso: ['JK'] },
  { code: '20', name: 'Jharkhand', iso: ['JH'] },
  { code: '29', name: 'Karnataka', iso: ['KA'] },
  { code: '32', name: 'Kerala', iso: ['KL'] },
  { code: '38', name: 'Ladakh', iso: ['LA'] },
  { code: '31', name: 'Lakshadweep', iso: ['LD'] },
  { code: '23', name: 'Madhya Pradesh', iso: ['MP'] },
  { code: '27', name: 'Maharashtra', iso: ['MH'] },
  { code: '14', name: 'Manipur', iso: ['MN'] },
  { code: '17', name: 'Meghalaya', iso: ['ML'] },
  { code: '15', name: 'Mizoram', iso: ['MZ'] },
  { code: '13', name: 'Nagaland', iso: ['NL'] },
  { code: '21', name: 'Odisha', iso: ['OD', 'OR'] },
  { code: '34', name: 'Puducherry', iso: ['PY'] },
  { code: '03', name: 'Punjab', iso: ['PB'] },
  { code: '08', name: 'Rajasthan', iso: ['RJ'] },
  { code: '11', name: 'Sikkim', iso: ['SK'] },
  { code: '33', name: 'Tamil Nadu', iso: ['TN'] },
  { code: '36', name: 'Telangana', iso: ['TG', 'TS'] },
  { code: '16', name: 'Tripura', iso: ['TR'] },
  { code: '09', name: 'Uttar Pradesh', iso: ['UP'] },
  { code: '05', name: 'Uttarakhand', iso: ['UK', 'UT'] },
  { code: '19', name: 'West Bengal', iso: ['WB'] },
];

// Place of supply when the IP gives no Indian state (checkout never asks the customer)
export const DEFAULT_BILL_STATE = '22'; // Chhattisgarh — used when neither IP nor mobile gives a state

// Place of supply for a customer outside India
export const FOREIGN_POS = { code: '96', name: 'Other Countries' };

export const isStateCode = (v: unknown): v is string =>
  typeof v === 'string' && INDIAN_STATES.some((s) => s.code === v);

export const stateName = (code: string | null | undefined): string =>
  code === FOREIGN_POS.code ? FOREIGN_POS.name : INDIAN_STATES.find((s) => s.code === code)?.name ?? '';

export const stateFromIso = (iso: string | null | undefined): string | null => {
  const v = (iso ?? '').toUpperCase().replace(/^IN-/, '');
  return v ? INDIAN_STATES.find((s) => s.iso.includes(v))?.code ?? null : null;
};
