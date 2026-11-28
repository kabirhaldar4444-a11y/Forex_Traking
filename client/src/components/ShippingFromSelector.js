import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Plus, Check, Trash2, MapPin, Building2, X, Pencil } from 'lucide-react';

/**
 * Smart Shipping From selector supporting searchable saved company/address presets,
 * multiple addresses per company, inline editing of existing entries, and adding new ones.
 */
const ShippingFromSelector = ({
  companies,
  companyName,
  companyAddress,
  onSelectCompany,
  onChangeField,
  onSavePreset,
  onUpdatePreset,
  onRemovePreset,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [addressDropdownOpen, setAddressDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [mode, setMode] = useState('select'); // 'select' | 'new_company' | 'new_address' | 'edit'
  const [editTarget, setEditTarget] = useState({
    company_name: companyName,
    company_address: companyAddress,
  });

  const companyContainerRef = useRef(null);
  const addressContainerRef = useRef(null);
  const companyInputRef = useRef(null);
  const addressInputRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (companyContainerRef.current && !companyContainerRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setSearchQuery('');
      }
      if (addressContainerRef.current && !addressContainerRef.current.contains(event.target)) {
        setAddressDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (item) =>
        item.company_name.toLowerCase().includes(q) ||
        item.company_address.toLowerCase().includes(q)
    );
  }, [companies, searchQuery]);

  const addressesForSelectedCompany = useMemo(() => {
    const target = (companyName || '').trim().toLowerCase();
    if (!target) return [];
    return companies.filter((item) => item.company_name.trim().toLowerCase() === target);
  }, [companies, companyName]);

  const exactNameMatch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return companies.some((item) => item.company_name.trim().toLowerCase() === q);
  }, [companies, searchQuery]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery, dropdownOpen]);

  const handlePickPreset = (preset) => {
    onSelectCompany(preset.company_name, preset.company_address);
    setDropdownOpen(false);
    setAddressDropdownOpen(false);
    setSearchQuery('');
    setMode('select');
  };

  const enterNewCompanyMode = (initialName = '') => {
    setEditTarget({ company_name: companyName, company_address: companyAddress });
    setDropdownOpen(false);
    setAddressDropdownOpen(false);
    setSearchQuery('');
    setMode('new_company');
    onSelectCompany(initialName, '');
    setTimeout(() => {
      if (initialName && addressInputRef.current) {
        addressInputRef.current.focus();
      } else if (companyInputRef.current) {
        companyInputRef.current.focus();
      }
    }, 0);
  };

  const enterNewAddressMode = () => {
    setEditTarget({ company_name: companyName, company_address: companyAddress });
    setDropdownOpen(false);
    setAddressDropdownOpen(false);
    setMode('new_address');
    onChangeField('company_address', '');
    setTimeout(() => {
      if (addressInputRef.current) {
        addressInputRef.current.focus();
      }
    }, 0);
  };

  const enterEditMode = (target = { company_name: companyName, company_address: companyAddress }) => {
    setEditTarget({
      company_name: target.company_name,
      company_address: target.company_address,
    });
    onSelectCompany(target.company_name, target.company_address);
    setDropdownOpen(false);
    setAddressDropdownOpen(false);
    setSearchQuery('');
    setMode('edit');
    setTimeout(() => {
      if (companyInputRef.current) {
        companyInputRef.current.focus();
      }
    }, 0);
  };

  const handleCancelMode = () => {
    if (editTarget.company_name && editTarget.company_address) {
      onSelectCompany(editTarget.company_name, editTarget.company_address);
    }
    setMode('select');
  };

  const handleSaveCurrentPreset = () => {
    const trimmedName = (companyName || '').trim();
    const trimmedAddress = (companyAddress || '').trim();
    if (!trimmedName || !trimmedAddress) return;

    if (mode === 'edit' && onUpdatePreset) {
      onUpdatePreset(
        editTarget.company_name,
        editTarget.company_address,
        trimmedName,
        trimmedAddress
      );
    } else if (onSavePreset) {
      onSavePreset(trimmedName, trimmedAddress);
    }
    onSelectCompany(trimmedName, trimmedAddress);
    setMode('select');
  };

  const handleCompanyKeyDown = (e) => {
    if (mode === 'new_company' || mode === 'edit') return;

    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      setDropdownOpen(true);
      return;
    }

    if (!dropdownOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredCompanies.length > 0 ? (prev + 1) % filteredCompanies.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredCompanies.length > 0
          ? (prev - 1 + filteredCompanies.length) % filteredCompanies.length
          : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCompanies[highlightedIndex]) {
        handlePickPreset(filteredCompanies[highlightedIndex]);
      } else if (searchQuery.trim()) {
        enterNewCompanyMode(searchQuery.trim());
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDropdownOpen(false);
      setSearchQuery('');
    }
  };

  const isPresetValidToSave =
    Boolean((companyName || '').trim()) && Boolean((companyAddress || '').trim());

  const isMatchingSavedPreset = companies.some(
    (item) =>
      item.company_name.trim().toLowerCase() === (companyName || '').trim().toLowerCase() &&
      item.company_address.trim().toLowerCase() === (companyAddress || '').trim().toLowerCase()
  );

  const isCompanyNameEditable = mode === 'new_company' || mode === 'edit';

  return (
    <div className="space-y-4">
      {mode !== 'select' && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-primary/5 border border-primary/20 rounded-sm px-3 py-2 text-xs">
          <span className="font-medium text-primary">
            {mode === 'edit'
              ? `Editing "${editTarget.company_name}"`
              : mode === 'new_company'
                ? 'Adding a new company & shipping address'
                : `Adding a new address for ${companyName}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveCurrentPreset}
              disabled={!isPresetValidToSave}
              data-testid="save-company-preset-button"
              className="inline-flex items-center gap-1 bg-primary text-primary-foreground px-3 py-1 rounded-sm font-medium hover:bg-primary/90 disabled:opacity-40 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              {mode === 'edit' ? 'Save Changes' : 'Save to Dropdown'}
            </button>
            <button
              type="button"
              onClick={handleCancelMode}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground px-2 py-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Smart Company Name Combobox */}
        <div ref={companyContainerRef} className="relative">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs uppercase tracking-widest text-muted-foreground">
              Company Name *
            </label>
            {mode === 'select' && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => enterEditMode()}
                  data-testid="edit-company-button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => enterNewCompanyMode('')}
                  data-testid="add-new-company-button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  Add New
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            {isCompanyNameEditable ? (
              <input
                ref={companyInputRef}
                type="text"
                name="company_name"
                data-testid="company-name-input"
                value={companyName}
                onChange={(e) => onChangeField('company_name', e.target.value)}
                placeholder="Enter company name (e.g., Acme Logistics)"
                required
                className="w-full bg-white border border-primary rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            ) : (
              <>
                <input
                  ref={companyInputRef}
                  type="text"
                  name="company_name"
                  data-testid="company-name-input"
                  value={dropdownOpen ? searchQuery : companyName}
                  placeholder={companyName || 'Search or select company...'}
                  onFocus={() => {
                    setSearchQuery('');
                    setDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!dropdownOpen) setDropdownOpen(true);
                  }}
                  onKeyDown={handleCompanyKeyDown}
                  required={!dropdownOpen && !companyName}
                  autoComplete="off"
                  className="w-full bg-white border border-input rounded-sm pl-4 pr-10 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <button
                  type="button"
                  aria-label="Toggle company dropdown"
                  onClick={() => {
                    setSearchQuery('');
                    setDropdownOpen((prev) => !prev);
                  }}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </>
            )}
          </div>

          {dropdownOpen && !isCompanyNameEditable && (
            <div
              data-testid="company-dropdown-menu"
              className="absolute z-30 mt-1 w-full bg-white border border-border rounded-sm shadow-lg max-h-72 overflow-y-auto"
            >
              {filteredCompanies.length === 0 ? (
                <div className="px-4 py-3 text-xs text-muted-foreground">
                  No matching saved company found.
                </div>
              ) : (
                filteredCompanies.map((item, idx) => {
                  const isSelected =
                    item.company_name.trim().toLowerCase() ===
                      (companyName || '').trim().toLowerCase() &&
                    item.company_address.trim().toLowerCase() ===
                      (companyAddress || '').trim().toLowerCase();
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <div
                      key={`${item.company_name}::${item.company_address}`}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`flex items-start justify-between gap-2 px-3 py-2.5 cursor-pointer border-b border-border/50 last:border-b-0 ${
                        isHighlighted ? 'bg-secondary' : 'hover:bg-secondary/60'
                      }`}
                      onClick={() => handlePickPreset(item)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="text-sm font-semibold text-foreground truncate">
                            {item.company_name}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 pl-5">
                          {item.company_address}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Edit company & address"
                          onClick={(e) => {
                            e.stopPropagation();
                            enterEditMode(item);
                          }}
                          className="text-muted-foreground hover:text-primary p-1 rounded-sm"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {companies.length > 1 && (
                          <button
                            type="button"
                            title="Remove saved preset"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemovePreset(item.company_name, item.company_address);
                            }}
                            className="text-muted-foreground hover:text-error p-1 rounded-sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              <div className="border-t border-border bg-secondary/40 p-1.5 space-y-1">
                {searchQuery.trim() && !exactNameMatch && (
                  <button
                    type="button"
                    onClick={() => enterNewCompanyMode(searchQuery.trim())}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 rounded-sm text-left"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Add &ldquo;{searchQuery.trim()}&rdquo; as new company</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => enterNewCompanyMode('')}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary rounded-sm text-left"
                >
                  <Plus className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Add New Company &amp; Address</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Smart Company Address Field */}
        <div ref={addressContainerRef} className="relative">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs uppercase tracking-widest text-muted-foreground">
              Company Address *
            </label>
            {mode === 'select' && companyName && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => enterEditMode()}
                  data-testid="edit-address-button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={enterNewAddressMode}
                  data-testid="add-new-address-button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  New Address
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <input
              ref={addressInputRef}
              type="text"
              name="company_address"
              data-testid="company-address-input"
              value={companyAddress}
              onChange={(e) => onChangeField('company_address', e.target.value)}
              placeholder="Enter company shipping address"
              required
              readOnly={mode === 'select'}
              onClick={() => {
                if (mode === 'select' && addressesForSelectedCompany.length > 1) {
                  setAddressDropdownOpen((prev) => !prev);
                }
              }}
              className={`w-full border rounded-sm pl-4 ${
                mode === 'select' && addressesForSelectedCompany.length > 1 ? 'pr-10' : 'pr-4'
              } py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                mode !== 'select' ? 'bg-white border-primary' : 'bg-white border-input'
              }`}
            />

            {mode === 'select' && addressesForSelectedCompany.length > 1 && (
              <button
                type="button"
                aria-label="Toggle address options"
                onClick={() => setAddressDropdownOpen((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    addressDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          {addressDropdownOpen && mode === 'select' && (
            <div className="absolute z-30 mt-1 w-full bg-white border border-border rounded-sm shadow-lg max-h-60 overflow-y-auto">
              {addressesForSelectedCompany.map((item) => {
                const isSelected =
                  item.company_address.trim().toLowerCase() ===
                  (companyAddress || '').trim().toLowerCase();
                return (
                  <button
                    key={item.company_address}
                    type="button"
                    onClick={() => handlePickPreset(item)}
                    className="w-full flex items-start gap-2 px-3 py-2.5 text-left text-xs hover:bg-secondary/70 border-b border-border/50 last:border-b-0"
                  >
                    <MapPin className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                    <span className="flex-1 text-foreground">{item.company_address}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={enterNewAddressMode}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-primary bg-secondary/40 hover:bg-primary/10 text-left"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Add new address for {companyName}</span>
              </button>
            </div>
          )}

          {mode !== 'select' && isPresetValidToSave && !isMatchingSavedPreset && (
            <p className="text-[11px] text-muted-foreground mt-1">
              Click &ldquo;{mode === 'edit' ? 'Save Changes' : 'Save to Dropdown'}&rdquo; or submit the order to save this update.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShippingFromSelector;
