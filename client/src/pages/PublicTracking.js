import React, { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import Header from '../components/Header';
import Hero from '../components/Hero';
import StatsSection from '../components/StatsSection';
import Footer from '../components/Footer';
import ShipmentTimeline from '../components/ShipmentTimeline';
import { STATUS_BADGE_CLASSES, getStatusLabel } from '../constants/tracking';
import { trackOrderById } from '../services/ordersApi';

const PublicTracking = () => {
  const [trackingId, setTrackingId] = useState('');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!trackingId.trim()) return;

    setLoading(true);
    setError('');
    setOrder(null);

    try {
      const found = await trackOrderById(trackingId);
      setOrder(found);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.detail ||
          err.message ||
          'Order not found. Please check your tracking ID.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <Hero />

      <div className="max-w-3xl mx-auto px-6 -mt-12 pt-10 pb-20">
        <form onSubmit={handleTrack} className="bg-white shadow-lg border-l-4 border-accent p-8">
          <label className="block text-xs uppercase tracking-widest text-muted-foreground mb-2">
            Tracking ID
          </label>
          <div className="flex gap-4">
            <input
              type="text"
              data-testid="tracking-input"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="ENTER TRACKING ID (e.g., FRXS-6306B90001)"
              className="flex-1 bg-transparent border-b-2 border-input px-0 py-3 font-mono text-lg focus:border-primary focus:outline-none placeholder:text-muted-foreground placeholder:text-sm"
            />
            <button
              type="submit"
              data-testid="track-button"
              disabled={loading}
              className="bg-accent text-accent-foreground px-8 py-3 font-heading uppercase font-medium hover:bg-accent/90 transition-all duration-200 disabled:opacity-50 rounded-sm"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <div className="flex items-center gap-2">
                  <Search className="w-5 h-5" />
                  Track
                </div>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-6 bg-error/10 border-l-4 border-error p-4" data-testid="error-message">
            <p className="text-error font-medium">{error}</p>
          </div>
        )}

        {order && (
          <div className="mt-8 space-y-6 mb-20">
            <div className="bg-white shadow-sm border border-border p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-heading text-2xl font-bold uppercase tracking-tight mb-2">
                    Order Details
                  </h3>
                  <p className="font-mono text-lg text-primary whitespace-nowrap" data-testid="order-tracking-id">
                    {order.tracking_id}
                  </p>
                </div>
                <span
                  data-testid="order-status-badge"
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                    STATUS_BADGE_CLASSES[order.current_status] || 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {getStatusLabel(order.current_status)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Customer
                  </p>
                  <p className="font-medium">{order.customer_name}</p>
                  <p className="text-sm text-muted-foreground">{order.customer_email}</p>
                  <p className="text-sm text-muted-foreground">{order.customer_phone}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Product
                  </p>
                  <p className="font-medium">{order.product_name}</p>
                  <p className="text-sm text-muted-foreground">Quantity: {order.quantity}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Delivery Address
                  </p>
                  <p className="text-sm">{order.customer_address}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Shipped From
                  </p>
                  <p className="font-medium">{order.company_name}</p>
                  <p className="text-sm text-muted-foreground">{order.company_address}</p>
                </div>
              </div>
            </div>

            <div className="bg-white shadow-sm border border-border p-6">
              <h3 className="font-heading text-xl font-bold uppercase tracking-tight mb-6">
                Shipment Timeline
              </h3>
              <ShipmentTimeline history={order.status_history || []} state={order.customer_state} />
            </div>
          </div>
        )}
      </div>

      <StatsSection />
      <Footer />
    </div>
  );
};

export default PublicTracking;
