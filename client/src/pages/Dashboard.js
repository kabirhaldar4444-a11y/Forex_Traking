import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Plus, SquarePen, Loader2, RefreshCw, Copy, Check } from 'lucide-react';
import logo from '../images/Forexshipping.png';
import UpdateStatusModal from '../components/UpdateStatusModal';
import { STATUS_BADGE_CLASSES, getStatusLabel } from '../constants/tracking';
import {
  fetchAllOrders,
  logoutAdmin,
  importLegacyOrdersWithCredentials,
} from '../services/ordersApi';

const Dashboard = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const [showSyncForm, setShowSyncForm] = useState(false);
  const [syncEmail, setSyncEmail] = useState(localStorage.getItem('admin_name') || '');
  const [syncPassword, setSyncPassword] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState('');

  const adminName = localStorage.getItem('admin_name');

  const loadOrders = useCallback(async () => {
    try {
      const list = await fetchAllOrders();
      setOrders(list);
    } catch (err) {
      console.error('Error fetching orders:', err);
      if (err.response?.status === 401) {
        await logoutAdmin();
        navigate('/admin/login');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const onLegacyReady = () => {
      loadOrders();
    };
    window.addEventListener('legacy-token-ready', onLegacyReady);
    return () => window.removeEventListener('legacy-token-ready', onLegacyReady);
  }, [loadOrders]);

  const handleCopyTrackingId = async (trackingId) => {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopiedId(trackingId);
      setTimeout(() => {
        setCopiedId((curr) => (curr === trackingId ? '' : curr));
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login');
  };

  const handleImportLegacy = async (e) => {
    e.preventDefault();
    setSyncLoading(true);
    setSyncError('');
    try {
      await importLegacyOrdersWithCredentials(syncEmail, syncPassword);
      setSyncPassword('');
      setShowSyncForm(false);
      await loadOrders();
    } catch (err) {
      setSyncError(
        err.response?.data?.detail ||
          err.message ||
          'Failed to import orders. Check your forexshipping.in admin credentials.'
      );
    } finally {
      setSyncLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary">
      <header className="bg-white border-b-4 border-primary shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex-shrink-0 flex items-center gap-2">
            <div>
              <img src={logo} alt="ForexShipping" className="h-14" />
            </div>
            <div className="flex flex-col">
              <span className="text-2xl font-black tracking-tighter text-slate-900 leading-none">
                FOREX<span className="text-blue-600">SHIPPING</span>
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500">
                Global Freight Solutions
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">Welcome, {adminName}</span>
            <button
              onClick={handleLogout}
              data-testid="logout-button"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border-l-4 border-primary p-4">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
              Total Orders
            </p>
            <p className="font-heading text-3xl font-bold" data-testid="total-orders">
              {orders.length}
            </p>
          </div>
        </div>

        <div className="mb-6">
          <button
            onClick={() => navigate('/admin/orders/new')}
            data-testid="create-order-button"
            className="bg-accent text-accent-foreground px-6 py-3 font-heading uppercase font-medium hover:bg-accent/90 transition-all duration-200 rounded-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Create New Order
          </button>
        </div>

        <div className="bg-white shadow-sm border border-border">
          <div className="p-4 border-b border-border">
            <h2 className="font-heading text-xl font-bold uppercase tracking-tight">All Orders</h2>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground space-y-4">
              <p>No orders yet. Create your first order to get started.</p>
              {!showSyncForm ? (
                <button
                  type="button"
                  onClick={() => setShowSyncForm(true)}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-widest font-semibold text-primary hover:underline"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Import Existing Orders from forexshipping.in
                </button>
              ) : (
                <form
                  onSubmit={handleImportLegacy}
                  className="max-w-sm mx-auto mt-4 p-4 border border-border bg-secondary/40 text-left space-y-3 rounded-sm"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                    Sync Existing Orders into Supabase
                  </p>
                  <input
                    type="email"
                    value={syncEmail}
                    onChange={(e) => setSyncEmail(e.target.value)}
                    placeholder="forexshipping.in admin email"
                    required
                    className="w-full bg-white border border-input rounded-sm px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                  <input
                    type="password"
                    value={syncPassword}
                    onChange={(e) => setSyncPassword(e.target.value)}
                    placeholder="forexshipping.in admin password"
                    required
                    className="w-full bg-white border border-input rounded-sm px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                  {syncError && <p className="text-xs text-error">{syncError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={syncLoading}
                      className="flex-1 bg-primary text-primary-foreground py-2 text-xs font-heading uppercase font-medium rounded-sm disabled:opacity-50"
                    >
                      {syncLoading ? 'Importing...' : 'Import Orders'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSyncForm(false)}
                      className="px-3 py-2 border border-border text-xs uppercase rounded-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary border-b border-border">
                  <tr>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold whitespace-nowrap">
                      Tracking ID
                    </th>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                      Customer
                    </th>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                      Product
                    </th>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold whitespace-nowrap">
                      Status
                    </th>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold whitespace-nowrap">
                      Created
                    </th>
                    <th className="text-left p-3 text-xs uppercase tracking-widest text-muted-foreground font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.tracking_id}
                      className="border-b border-border hover:bg-secondary/50"
                    >
                      <td
                        className="p-3 font-mono text-sm whitespace-nowrap"
                        data-testid={`order-${order.tracking_id}`}
                      >
                        <div className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span>{order.tracking_id}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyTrackingId(order.tracking_id)}
                            title="Copy tracking ID"
                            className="text-muted-foreground hover:text-primary transition-colors"
                          >
                            {copiedId === order.tracking_id ? (
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="text-sm font-medium">{order.customer_name}</div>
                        <div className="text-xs text-muted-foreground">{order.customer_email}</div>
                      </td>
                      <td className="p-3">
                        <div className="text-sm">{order.product_name}</div>
                        <div className="text-xs text-muted-foreground">Qty: {order.quantity}</div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                            STATUS_BADGE_CLASSES[order.current_status] ||
                            'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {getStatusLabel(order.current_status)}
                        </span>
                        {order.next_auto_update && (
                          <div className="text-[11px] text-muted-foreground mt-1">
                            Next auto ({getStatusLabel(order.next_auto_update.status)}):{' '}
                            {new Date(order.next_auto_update.timestamp).toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-sm text-muted-foreground whitespace-nowrap">
                        {new Date(order.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedOrder(order);
                            setModalOpen(true);
                          }}
                          data-testid={`update-status-${order.tracking_id}`}
                          className="text-primary hover:text-primary/80 transition-colors"
                        >
                          <SquarePen className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modalOpen && selectedOrder && (
        <UpdateStatusModal
          order={selectedOrder}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            setModalOpen(false);
            setSelectedOrder(null);
            loadOrders();
          }}
        />
      )}
    </div>
  );
};

export default Dashboard;
