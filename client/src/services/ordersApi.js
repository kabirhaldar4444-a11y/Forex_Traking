import axios from 'axios';
import {
  DEFAULT_SHIPPING_COMPANY,
  NEW_TRACKING_PREFIX,
  NEW_TRACKING_STEP,
  formatSequentialTrackingId,
  computeNextTrackingNumber,
} from '../constants/tracking';
import { advanceOrderTimeline } from '../utils/autoTimeline';

const SUPABASE_URL =
  process.env.REACT_APP_SUPABASE_URL || 'https://qnsinlusbjjijfrixozy.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.REACT_APP_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFuc2lubHVzYmpqaWpmcml4b3p5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzQ4NDIsImV4cCI6MjExMTM1MDg0Mn0.oSqCuaz41jEm5gdJr2GNs8LT5O2JYmKW7W_KM-7NSLM';

const LEGACY_API_URL =
  process.env.REACT_APP_LEGACY_API_URL || 'https://forexshippng-backend.onrender.com/api';

const baseHeaders = {
  apikey: SUPABASE_ANON_KEY,
  'Content-Type': 'application/json',
};

const getAuthHeaders = () => {
  const token = localStorage.getItem('admin_token');
  return {
    ...baseHeaders,
    Authorization: `Bearer ${token}`,
  };
};

const clearAdminSession = () => {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_refresh_token');
  localStorage.removeItem('admin_name');
  localStorage.removeItem('legacy_admin_token');
};

const refreshAdminSession = async () => {
  const refreshToken = localStorage.getItem('admin_refresh_token');
  if (!refreshToken) return null;

  try {
    const res = await axios.post(
      `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
      { refresh_token: refreshToken },
      { headers: baseHeaders }
    );
    localStorage.setItem('admin_token', res.data.access_token);
    if (res.data.refresh_token) {
      localStorage.setItem('admin_refresh_token', res.data.refresh_token);
    }
    return res.data.access_token;
  } catch {
    clearAdminSession();
    return null;
  }
};

const withAdminRetry = async (requestFn) => {
  try {
    return await requestFn(getAuthHeaders());
  } catch (err) {
    if (err.response?.status === 401) {
      const newToken = await refreshAdminSession();
      if (newToken) {
        return await requestFn({ ...baseHeaders, Authorization: `Bearer ${newToken}` });
      }
    }
    throw err;
  }
};

const normalizeLegacyOrder = (o) => ({
  tracking_id: o.tracking_id,
  customer_name: o.customer_name || '',
  customer_email: o.customer_email || '',
  customer_phone: o.customer_phone || '',
  customer_address: o.customer_address || '',
  customer_state: o.customer_state || '',
  product_name: o.product_name || '',
  quantity: Number(o.quantity) || 1,
  company_name: o.company_name || 'PMIUSA',
  company_address:
    o.company_address || 'Miami, FL 9095 SW 87th Avenue, Suite 777 Miami, Florida 33176',
  current_status: o.current_status || 'pickup_scheduled',
  status_history:
    Array.isArray(o.status_history) && o.status_history.length > 0
      ? o.status_history
      : [
        {
          status: o.current_status || 'pickup_scheduled',
          note: 'Order created',
          timestamp: o.created_at || new Date().toISOString(),
        },
      ],
  created_at: o.created_at || new Date().toISOString(),
});

/**
 * Look up a single order by tracking ID using Supabase first, then legacy API fallback.
 */
export const trackOrderById = async (trackingId) => {
  const cleanId = trackingId.trim();

  try {
    const res = await axios.post(
      `${SUPABASE_URL}/rest/v1/rpc/track_order`,
      { p_tracking_id: cleanId },
      { headers: baseHeaders }
    );
    const order = Array.isArray(res.data) ? res.data[0] : res.data;
    if (order) return advanceOrderTimeline(order).order;
  } catch {
    // Fall through to legacy lookup if Supabase has no match or RPC error
  }

  const legacyRes = await axios.get(`${LEGACY_API_URL}/orders/${encodeURIComponent(cleanId)}`, {
    timeout: 25000,
  });
  if (!legacyRes.data) {
    throw new Error('Order not found. Please check your tracking ID.');
  }
  return advanceOrderTimeline(legacyRes.data).order;
};

/**
 * Attempt to authenticate against the legacy backend to enable automatic order migration.
 */
export const captureLegacyToken = async (email, password) => {
  try {
    const res = await axios.post(
      `${LEGACY_API_URL}/admin/login`,
      { email: email.trim(), password },
      { timeout: 25000 }
    );
    if (res.data?.access_token) {
      localStorage.setItem('legacy_admin_token', res.data.access_token);
      window.dispatchEvent(new Event('legacy-token-ready'));
      return res.data.access_token;
    }
  } catch {
    // Legacy login may fail if passwords differ or backend is unavailable
  }
  return null;
};

/**
 * Sign in an admin via Supabase Auth (and capture legacy token in background if matching).
 */
export const loginAdmin = async (email, password) => {
  const res = await axios.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    { email: email.trim(), password },
    { headers: baseHeaders }
  );

  const { access_token, refresh_token, user } = res.data;
  const adminName = user?.user_metadata?.name || user?.email || 'Admin';

  localStorage.setItem('admin_token', access_token);
  if (refresh_token) {
    localStorage.setItem('admin_refresh_token', refresh_token);
  }
  localStorage.setItem('admin_name', adminName);

  // Fire-and-forget legacy token capture so existing orders can auto-sync into Supabase
  captureLegacyToken(email, password);

  return res.data;
};

/**
 * Sign out the current admin and clear local session.
 */
export const logoutAdmin = async () => {
  const token = localStorage.getItem('admin_token');
  clearAdminSession();
  if (token) {
    try {
      await axios.post(
        `${SUPABASE_URL}/auth/v1/logout`,
        {},
        { headers: { ...baseHeaders, Authorization: `Bearer ${token}` } }
      );
    } catch {
      // Ignore logout errors if token is already expired
    }
  }
};

/**
 * Fetch orders from the legacy backend and import them into Supabase (skipping duplicates).
 */
export const syncLegacyOrdersToSupabase = async (explicitToken) => {
  const legacyToken = explicitToken || localStorage.getItem('legacy_admin_token');
  if (!legacyToken) return 0;

  const legacyRes = await axios.get(`${LEGACY_API_URL}/orders`, {
    headers: { Authorization: `Bearer ${legacyToken}` },
    timeout: 30000,
  });

  const legacyOrders = Array.isArray(legacyRes.data) ? legacyRes.data : [];
  if (legacyOrders.length === 0) return 0;

  const rows = legacyOrders.map(normalizeLegacyOrder);

  await withAdminRetry((headers) =>
    axios.post(`${SUPABASE_URL}/rest/v1/orders?on_conflict=tracking_id`, rows, {
      headers: {
        ...headers,
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
    })
  );

  return rows.length;
};

/**
 * Sign into the legacy backend with explicit credentials and import all orders into Supabase.
 */
export const importLegacyOrdersWithCredentials = async (email, password) => {
  const res = await axios.post(
    `${LEGACY_API_URL}/admin/login`,
    { email: email.trim(), password },
    { timeout: 30000 }
  );

  const token = res.data?.access_token;
  if (!token) {
    throw new Error('Could not authenticate with legacy backend.');
  }

  localStorage.setItem('legacy_admin_token', token);
  return syncLegacyOrdersToSupabase(token);
};

const persistAutoTimelineUpdates = async (ordersToSync) => {
  if (!ordersToSync.length) return;
  await Promise.allSettled(
    ordersToSync.map((order) =>
      withAdminRetry((headers) =>
        axios.patch(
          `${SUPABASE_URL}/rest/v1/orders?tracking_id=eq.${encodeURIComponent(order.tracking_id)}`,
          {
            current_status: order.current_status,
            status_history: order.status_history,
          },
          { headers: { ...headers, Prefer: 'return=minimal' } }
        )
      )
    )
  );
};

const applyAutoTimelineToList = async (rawOrders) => {
  const now = new Date();
  const dirtyOrders = [];
  const enrichedOrders = (rawOrders || []).map((order) => {
    const {
      order: advanced,
      hasChanges,
      nextScheduledUpdate,
    } = advanceOrderTimeline(order, now);
    if (hasChanges) {
      dirtyOrders.push(advanced);
    }
    return {
      ...advanced,
      next_auto_update: nextScheduledUpdate,
    };
  });

  if (dirtyOrders.length > 0) {
    await persistAutoTimelineUpdates(dirtyOrders);
  }

  return enrichedOrders;
};

/**
 * Fetch all orders ordered by newest first (auto-syncing legacy orders and due timeline steps).
 */
export const fetchAllOrders = async () => {
  const res = await withAdminRetry((headers) =>
    axios.get(`${SUPABASE_URL}/rest/v1/orders?select=*&order=created_at.desc`, {
      headers,
    })
  );

  const orders = res.data || [];

  if (orders.length === 0 && localStorage.getItem('legacy_admin_token')) {
    try {
      const syncedCount = await syncLegacyOrdersToSupabase();
      if (syncedCount > 0) {
        const refreshed = await withAdminRetry((headers) =>
          axios.get(`${SUPABASE_URL}/rest/v1/orders?select=*&order=created_at.desc`, {
            headers,
          })
        );
        return applyAutoTimelineToList(refreshed.data || []);
      }
    } catch (syncErr) {
      console.error('Legacy auto-sync failed:', syncErr);
    }
  }

  return applyAutoTimelineToList(orders);
};

const getNextSequentialTrackingNumber = async () => {
  const res = await withAdminRetry((headers) =>
    axios.get(
      `${SUPABASE_URL}/rest/v1/orders?select=tracking_id&tracking_id=ilike.${NEW_TRACKING_PREFIX}*&order=created_at.desc`,
      { headers }
    )
  );
  const existingIds = (res.data || []).map((row) => row.tracking_id);
  return computeNextTrackingNumber(existingIds);
};

/**
 * Create a new shipment order with sequential FRXS-6306B90001 (+10) tracking ID.
 */
export const createNewOrder = async (formData) => {
  const now = new Date().toISOString();
  const basePayload = {
    customer_name: formData.customer_name.trim(),
    customer_email: formData.customer_email.trim(),
    customer_phone: formData.customer_phone ? formData.customer_phone.trim() : '',
    customer_address: formData.customer_address.trim(),
    customer_state: formData.customer_state,
    product_name: formData.product_name,
    quantity: Number(formData.quantity) || 1,
    company_name: formData.company_name?.trim() || DEFAULT_SHIPPING_COMPANY.company_name,
    company_address:
      formData.company_address?.trim() || DEFAULT_SHIPPING_COMPANY.company_address,
    current_status: 'pickup_scheduled',
    status_history: [
      {
        status: 'pickup_scheduled',
        note: 'Order created and pickup scheduled',
        timestamp: now,
      },
    ],
  };

  let nextNumber = await getNextSequentialTrackingNumber();
  const maxAttempts = 5;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tracking_id = formatSequentialTrackingId(nextNumber);
    try {
      const res = await withAdminRetry((headers) =>
        axios.post(
          `${SUPABASE_URL}/rest/v1/orders`,
          { ...basePayload, tracking_id },
          { headers: { ...headers, Prefer: 'return=representation' } }
        )
      );
      return Array.isArray(res.data) ? res.data[0] : res.data;
    } catch (err) {
      const isConflict =
        err.response?.status === 409 || err.response?.data?.code === '23505';
      if (!isConflict || attempt === maxAttempts - 1) {
        throw err;
      }
      const latestNumber = await getNextSequentialTrackingNumber();
      nextNumber = Math.max(latestNumber, nextNumber + NEW_TRACKING_STEP);
    }
  }
};

/**
 * Update an order's current status and append to its status_history via RPC.
 */
export const updateOrderStatus = async (trackingId, status, note) => {
  const res = await withAdminRetry((headers) =>
    axios.post(
      `${SUPABASE_URL}/rest/v1/rpc/update_order_status`,
      {
        p_tracking_id: trackingId,
        p_status: status,
        p_note: note ? note.trim() : null,
      },
      { headers }
    )
  );

  return res.data;
};

/**
 * Update an order's shipping company name and address.
 */
export const updateOrderCompany = async (trackingId, companyName, companyAddress) => {
  const res = await withAdminRetry((headers) =>
    axios.patch(
      `${SUPABASE_URL}/rest/v1/orders?tracking_id=eq.${encodeURIComponent(trackingId)}`,
      {
        company_name: companyName.trim(),
        company_address: companyAddress.trim(),
      },
      { headers: { ...headers, Prefer: 'return=representation' } }
    )
  );

  return Array.isArray(res.data) ? res.data[0] : res.data;
};
