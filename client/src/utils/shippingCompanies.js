import { DEFAULT_SHIPPING_COMPANY } from '../constants/tracking';

const STORAGE_KEY = 'forex_shipping_companies';

const normalizeText = (value) => (value || '').trim();
const makeKey = (name, address) =>
  `${normalizeText(name).toLowerCase()}::${normalizeText(address).toLowerCase()}`;

const isDefaultEntry = (name, address) =>
  makeKey(name, address) ===
  makeKey(DEFAULT_SHIPPING_COMPANY.company_name, DEFAULT_SHIPPING_COMPANY.company_address);

/**
 * Deduplicates and normalizes company/address entries while keeping the default entry first.
 */
export const mergeCompanies = (baseList = [], incomingList = []) => {
  const seen = new Set();
  const result = [];

  const addIfValid = (item, forceDefault = false) => {
    const company_name = normalizeText(item?.company_name);
    const company_address = normalizeText(item?.company_address);
    if (!company_name || !company_address) return;

    const key = makeKey(company_name, company_address);
    if (seen.has(key)) return;
    seen.add(key);

    result.push({
      company_name,
      company_address,
      isDefault: forceDefault || isDefaultEntry(company_name, company_address),
    });
  };

  addIfValid(DEFAULT_SHIPPING_COMPANY, true);
  baseList.forEach((item) => addIfValid(item));
  incomingList.forEach((item) => addIfValid(item));

  return result;
};

/**
 * Loads saved shipping companies from localStorage, always including the default company.
 */
export const loadSavedCompanies = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return mergeCompanies(Array.isArray(parsed) ? parsed : []);
  } catch {
    return mergeCompanies([]);
  }
};

const persistCustomCompanies = (companies) => {
  try {
    const customOnly = companies
      .filter((item) => !item.isDefault)
      .map(({ company_name, company_address }) => ({ company_name, company_address }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota or private-mode errors
  }
};

/**
 * Saves a new (company_name, company_address) pair to localStorage and returns the updated list.
 */
export const saveCompanyPreset = (companyName, companyAddress, currentList = loadSavedCompanies()) => {
  const updated = mergeCompanies(currentList, [
    { company_name: companyName, company_address: companyAddress },
  ]);
  persistCustomCompanies(updated);
  return updated;
};

/**
 * Removes a custom saved company/address preset (never removes the built-in default).
 */
export const removeCompanyPreset = (
  companyName,
  companyAddress,
  currentList = loadSavedCompanies()
) => {
  const targetKey = makeKey(companyName, companyAddress);
  const filtered = currentList.filter(
    (item) => item.isDefault || makeKey(item.company_name, item.company_address) !== targetKey
  );
  const normalized = mergeCompanies(filtered);
  persistCustomCompanies(normalized);
  return normalized;
};
