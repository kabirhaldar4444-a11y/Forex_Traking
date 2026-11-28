import { DEFAULT_SHIPPING_COMPANY } from '../constants/tracking';

const STORAGE_KEY = 'forex_shipping_companies';

const normalizeText = (value) => (value || '').trim();
const makeKey = (name, address) =>
  `${normalizeText(name).toLowerCase()}::${normalizeText(address).toLowerCase()}`;

/**
 * Deduplicates and normalizes company/address entries while preserving order.
 */
export const mergeCompanies = (baseList = [], incomingList = []) => {
  const seen = new Set();
  const result = [];

  const addIfValid = (item) => {
    const company_name = normalizeText(item?.company_name);
    const company_address = normalizeText(item?.company_address);
    if (!company_name || !company_address) return;

    const key = makeKey(company_name, company_address);
    if (seen.has(key)) return;
    seen.add(key);

    result.push({
      company_name,
      company_address,
    });
  };

  baseList.forEach(addIfValid);
  incomingList.forEach(addIfValid);

  if (result.length === 0) {
    addIfValid(DEFAULT_SHIPPING_COMPANY);
  }

  return result;
};

/**
 * Loads saved shipping companies from localStorage, falling back to the built-in default.
 */
export const loadSavedCompanies = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return mergeCompanies([DEFAULT_SHIPPING_COMPANY]);
    }
    const parsed = JSON.parse(raw);
    return mergeCompanies(Array.isArray(parsed) ? parsed : []);
  } catch {
    return mergeCompanies([DEFAULT_SHIPPING_COMPANY]);
  }
};

const persistCompanies = (companies) => {
  try {
    const serializable = companies.map(({ company_name, company_address }) => ({
      company_name,
      company_address,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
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
  persistCompanies(updated);
  return updated;
};

/**
 * Updates an existing (oldName, oldAddress) preset in place and persists to localStorage.
 */
export const updateCompanyPreset = (
  oldName,
  oldAddress,
  newName,
  newAddress,
  currentList = loadSavedCompanies()
) => {
  const oldKey = makeKey(oldName, oldAddress);
  const trimmedName = normalizeText(newName);
  const trimmedAddress = normalizeText(newAddress);
  if (!trimmedName || !trimmedAddress) return currentList;

  let replaced = false;
  const updated = currentList.map((item) => {
    if (!replaced && makeKey(item.company_name, item.company_address) === oldKey) {
      replaced = true;
      return { company_name: trimmedName, company_address: trimmedAddress };
    }
    return item;
  });

  const normalized = mergeCompanies(
    replaced ? updated : [...updated, { company_name: trimmedName, company_address: trimmedAddress }]
  );
  persistCompanies(normalized);
  return normalized;
};

/**
 * Removes a saved company/address preset (always keeps at least one entry).
 */
export const removeCompanyPreset = (
  companyName,
  companyAddress,
  currentList = loadSavedCompanies()
) => {
  if (currentList.length <= 1) return currentList;
  const targetKey = makeKey(companyName, companyAddress);
  const filtered = currentList.filter(
    (item) => makeKey(item.company_name, item.company_address) !== targetKey
  );
  const normalized = mergeCompanies(filtered);
  persistCompanies(normalized);
  return normalized;
};
