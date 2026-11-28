import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Loader2 } from 'lucide-react';
import {
  ORDER_STATES,
  ORDER_PRODUCTS,
  DEFAULT_SHIPPING_COMPANY,
} from '../constants/tracking';
import { createNewOrder, fetchAllOrders } from '../services/ordersApi';
import ShippingFromSelector from '../components/ShippingFromSelector';
import {
  loadSavedCompanies,
  mergeCompanies,
  saveCompanyPreset,
  updateCompanyPreset,
  removeCompanyPreset,
} from '../utils/shippingCompanies';

const CreateOrder = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [companies, setCompanies] = useState(() => loadSavedCompanies());
  const [formData, setFormData] = useState(() => {
    const initialList = loadSavedCompanies();
    const initialCompany = initialList[0] || DEFAULT_SHIPPING_COMPANY;
    return {
      customer_name: '',
      customer_email: '',
      customer_address: '',
      customer_state: '',
      product_name: '',
      quantity: 1,
      company_name: initialCompany.company_name,
      company_address: initialCompany.company_address,
    };
  });

  useEffect(() => {
    let active = true;
    const hydrateFromOrders = async () => {
      try {
        const orders = await fetchAllOrders();
        if (!active || !Array.isArray(orders) || orders.length === 0) return;
        setCompanies((prev) => mergeCompanies(prev, orders));
      } catch {
        // Ignore background hydration errors; local presets remain available
      }
    };
    hydrateFromOrders();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'quantity' ? parseInt(value, 10) || 1 : value,
    }));
  };

  const handleSelectCompany = (company_name, company_address) => {
    setFormData((prev) => ({
      ...prev,
      company_name,
      company_address,
    }));
  };

  const handleCompanyFieldChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSaveCompanyPreset = (company_name, company_address) => {
    setCompanies((prev) => saveCompanyPreset(company_name, company_address, prev));
  };

  const handleUpdateCompanyPreset = (oldName, oldAddress, newName, newAddress) => {
    setCompanies((prev) => updateCompanyPreset(oldName, oldAddress, newName, newAddress, prev));
  };

  const handleRemoveCompanyPreset = (company_name, company_address) => {
    setCompanies((prev) => {
      const next = removeCompanyPreset(company_name, company_address, prev);
      if (
        formData.company_name.trim().toLowerCase() === company_name.trim().toLowerCase() &&
        formData.company_address.trim().toLowerCase() === company_address.trim().toLowerCase()
      ) {
        const fallback = next[0] || DEFAULT_SHIPPING_COMPANY;
        setFormData((curr) => ({
          ...curr,
          company_name: fallback.company_name,
          company_address: fallback.company_address,
        }));
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedCompanyName = formData.company_name.trim();
    const trimmedCompanyAddress = formData.company_address.trim();

    if (!trimmedCompanyName || !trimmedCompanyAddress) {
      setError('Please provide both a company name and a company address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      setCompanies((prev) =>
        saveCompanyPreset(trimmedCompanyName, trimmedCompanyAddress, prev)
      );
      await createNewOrder({
        ...formData,
        company_name: trimmedCompanyName,
        company_address: trimmedCompanyAddress,
      });
      navigate('/admin/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.detail ||
          err.message ||
          'Failed to create order. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary">
      <header className="bg-white border-b-4 border-primary shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/dashboard')}
            data-testid="back-button"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-3">
            <Package className="w-8 h-8 text-primary" />
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground uppercase tracking-tight">
                Create New Order
              </h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-8">
        <form onSubmit={handleSubmit} className="bg-white shadow-sm border border-border p-8 space-y-8">
          <div>
            <h2 className="font-heading text-lg font-bold uppercase tracking-tight mb-4 pb-2 border-b-2 border-primary">
              Customer Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Customer Name *
                </label>
                <input
                  type="text"
                  name="customer_name"
                  data-testid="customer-name-input"
                  value={formData.customer_name}
                  onChange={handleChange}
                  required
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  name="customer_email"
                  data-testid="customer-email-input"
                  value={formData.customer_email}
                  onChange={handleChange}
                  required
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Delivery Address *
                </label>
                <input
                  type="text"
                  name="customer_address"
                  data-testid="customer-address-input"
                  value={formData.customer_address}
                  onChange={handleChange}
                  required
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  State *
                </label>
                <select
                  name="customer_state"
                  data-testid="state-select"
                  value={formData.customer_state}
                  onChange={handleChange}
                  required
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="" disabled>
                    Select a state
                  </option>
                  {ORDER_STATES.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold uppercase tracking-tight mb-4 pb-2 border-b-2 border-primary">
              Product Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Product Name *
                </label>
                <select
                  name="product_name"
                  data-testid="product-name-select"
                  value={formData.product_name}
                  onChange={handleChange}
                  required
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="" disabled>
                    Select a product
                  </option>
                  {ORDER_PRODUCTS.map((product) => (
                    <option key={product} value={product}>
                      {product}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Quantity *
                </label>
                <input
                  type="number"
                  name="quantity"
                  data-testid="quantity-input"
                  value={formData.quantity}
                  onChange={handleChange}
                  min="1"
                  required
                  readOnly
                  className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold uppercase tracking-tight mb-4 pb-2 border-b-2 border-primary">
              Shipping From
            </h2>
            <ShippingFromSelector
              companies={companies}
              companyName={formData.company_name}
              companyAddress={formData.company_address}
              onSelectCompany={handleSelectCompany}
              onChangeField={handleCompanyFieldChange}
              onSavePreset={handleSaveCompanyPreset}
              onUpdatePreset={handleUpdateCompanyPreset}
              onRemovePreset={handleRemoveCompanyPreset}
            />
          </div>

          {error && (
            <div className="bg-error/10 border-l-4 border-error p-4" data-testid="error-message">
              <p className="text-error">{error}</p>
            </div>
          )}

          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              data-testid="submit-order-button"
              disabled={loading}
              className="bg-primary text-primary-foreground px-8 py-3 font-heading uppercase font-medium hover:bg-primary/90 transition-all duration-200 disabled:opacity-50 rounded-sm"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Create Order'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="border-2 border-border px-8 py-3 font-heading uppercase font-medium hover:bg-secondary transition-all duration-200 rounded-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateOrder;
