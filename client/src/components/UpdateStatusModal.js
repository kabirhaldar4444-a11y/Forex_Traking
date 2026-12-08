import React, { useState } from 'react';
import { X, Loader2, Clock, Pencil, Building2 } from 'lucide-react';
import { TRACKING_STATUSES, DEFAULT_SHIPPING_COMPANY, getStatusLabel } from '../constants/tracking';
import { updateOrderStatus, updateOrderCompany } from '../services/ordersApi';
import ShippingFromSelector from './ShippingFromSelector';
import {
  loadSavedCompanies,
  saveCompanyPreset,
  updateCompanyPreset,
  removeCompanyPreset,
} from '../utils/shippingCompanies';

const UpdateStatusModal = ({ order, onClose, onSuccess }) => {
  const [status, setStatus] = useState(order.current_status);
  const [note, setNote] = useState('');
  const [editingCompany, setEditingCompany] = useState(false);
  const [companies, setCompanies] = useState(() => loadSavedCompanies());
  const [companyName, setCompanyName] = useState(
    order.company_name || DEFAULT_SHIPPING_COMPANY.company_name
  );
  const [companyAddress, setCompanyAddress] = useState(
    order.company_address || DEFAULT_SHIPPING_COMPANY.company_address
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const companyChanged =
    companyName.trim() !== (order.company_name || '').trim() ||
    companyAddress.trim() !== (order.company_address || '').trim();

  const statusOrNoteChanged =
    status !== order.current_status || Boolean(note.trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedCompany = companyName.trim();
    const trimmedAddress = companyAddress.trim();

    if (editingCompany && (!trimmedCompany || !trimmedAddress)) {
      setError('Please provide both a company name and company address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      if (companyChanged) {
        setCompanies((prev) => saveCompanyPreset(trimmedCompany, trimmedAddress, prev));
        await updateOrderCompany(order.tracking_id, trimmedCompany, trimmedAddress);
      }

      if (statusOrNoteChanged || !companyChanged) {
        await updateOrderStatus(order.tracking_id, status, note);
      }

      onSuccess();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.detail ||
          err.message ||
          'Failed to update order'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white shadow-2xl border-l-4 border-accent max-w-lg w-full p-6 my-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="font-heading text-xl font-bold uppercase tracking-tight">
              Update Order
            </h2>
            <p className="text-sm text-muted-foreground font-mono mt-1 whitespace-nowrap">
              {order.tracking_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-modal-button"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
              Status *
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              data-testid="status-select"
              required
              className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {TRACKING_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
              Note (Optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              data-testid="note-input"
              rows={3}
              className="w-full bg-white border border-input rounded-sm px-4 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Add a note about this status update..."
            />
          </div>

          <div className="border border-border rounded-sm p-3 bg-secondary/30">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                <Building2 className="w-3.5 h-3.5 text-primary" />
                Shipping From
              </span>
              <button
                type="button"
                onClick={() => setEditingCompany((prev) => !prev)}
                data-testid="toggle-edit-order-company"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Pencil className="w-3 h-3" />
                {editingCompany ? 'Close' : 'Edit'}
              </button>
            </div>

            {!editingCompany ? (
              <div className="text-xs">
                <p className="font-semibold text-foreground">{companyName}</p>
                <p className="text-muted-foreground mt-0.5">{companyAddress}</p>
              </div>
            ) : (
              <div className="pt-2">
                <ShippingFromSelector
                  companies={companies}
                  companyName={companyName}
                  companyAddress={companyAddress}
                  onSelectCompany={(name, addr) => {
                    setCompanyName(name);
                    setCompanyAddress(addr);
                  }}
                  onChangeField={(field, val) => {
                    if (field === 'company_name') setCompanyName(val);
                    if (field === 'company_address') setCompanyAddress(val);
                  }}
                  onSavePreset={(name, addr) =>
                    setCompanies((prev) => saveCompanyPreset(name, addr, prev))
                  }
                  onUpdatePreset={(oldName, oldAddr, newName, newAddr) =>
                    setCompanies((prev) =>
                      updateCompanyPreset(oldName, oldAddr, newName, newAddr, prev)
                    )
                  }
                  onRemovePreset={(name, addr) =>
                    setCompanies((prev) => removeCompanyPreset(name, addr, prev))
                  }
                />
              </div>
            )}
          </div>

          {order.next_auto_update && (
            <div className="bg-secondary/60 border border-border rounded-sm p-3 text-xs text-muted-foreground flex items-start gap-2">
              <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">
                  Auto-timeline next step: {getStatusLabel(order.next_auto_update.status)}
                </p>
                <p className="mt-0.5">
                  Scheduled for {new Date(order.next_auto_update.timestamp).toLocaleString()} (6th–7th day, 12 PM – 6 PM schedule). Manual updates reset the next cycle from now.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-error/10 border-l-4 border-error p-3" data-testid="error-message">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              data-testid="update-status-button"
              disabled={loading}
              className="flex-1 bg-primary text-primary-foreground py-2 font-heading uppercase font-medium hover:bg-primary/90 transition-all duration-200 disabled:opacity-50 rounded-sm"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Update'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border-2 border-border py-2 font-heading uppercase font-medium hover:bg-secondary transition-all duration-200 rounded-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UpdateStatusModal;
