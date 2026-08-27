const API_BASE = 'http://localhost:5185/api';

export const api = {
  // Auth
  signupCustomer: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/signup/customer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to sign up');
    return res.json();
  },

  signupDriver: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/signup/driver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to onboard driver');
    return res.json();
  },

  login: async (identifier: string, password?: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to login');
    return res.json();
  },

  verifyOtp: async (phone: string, code: string) => {
    const res = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'OTP verification failed');
    return res.json();
  },

  // Menu
  getMenu: async () => {
    const res = await fetch(`${API_BASE}/menu`);
    return res.json();
  },

  addProduct: async (data: any) => {
    const res = await fetch(`${API_BASE}/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  editProduct: async (id: string, data: any) => {
    const res = await fetch(`${API_BASE}/menu/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  deleteProduct: async (id: string) => {
    const res = await fetch(`${API_BASE}/menu/${id}`, { method: 'DELETE' });
    return res.json();
  },

  toggleProduct: async (id: string) => {
    const res = await fetch(`${API_BASE}/menu/${id}/toggle`, { method: 'POST' });
    return res.json();
  },

  // Orders
  getOrders: async () => {
    const res = await fetch(`${API_BASE}/orders`);
    return res.json();
  },

  createOrder: async (data: any) => {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to create order');
    return res.json();
  },

  updateOrderStatus: async (orderId: string, status: string, triggeredBy = 'customer') => {
    const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, triggeredBy })
    });
    return res.json();
  },

  // Driver
  acceptOffer: async (offerId: string, driverId: string) => {
    const res = await fetch(`${API_BASE}/drivers/offers/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offerId, driverId })
    });
    return res.json();
  },

  declineOffer: async (offerId: string, driverId: string) => {
    const res = await fetch(`${API_BASE}/drivers/offers/decline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offerId, driverId })
    });
    return res.json();
  }
};
