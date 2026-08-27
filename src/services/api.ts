const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5185/api';

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('freshbite_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function storeAuth(result: { user: any; token: string }) {
  localStorage.setItem('freshbite_token', result.token);
  localStorage.setItem('freshbite_user', JSON.stringify(result.user));
  return result;
}

export const api = {
  // Auth
  signupCustomer: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/signup/customer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to sign up');
    const result = await res.json();
    return storeAuth(result);
  },

  signupDriver: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/signup/driver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to onboard driver');
    const result = await res.json();
    return storeAuth(result);
  },

  login: async (identifier: string, password: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to login');
    const result = await res.json();
    return storeAuth(result);
  },

  sendOtp: async (phone: string) => {
    const res = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to send OTP');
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

  logout: () => {
    localStorage.removeItem('freshbite_token');
    localStorage.removeItem('freshbite_user');
  },

  getToken: () => localStorage.getItem('freshbite_token'),

  // Menu
  getMenu: async () => {
    const res = await fetch(`${API_BASE}/menu`);
    return res.json();
  },

  addProduct: async (data: any) => {
    const res = await fetch(`${API_BASE}/menu`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  editProduct: async (id: string, data: any) => {
    const res = await fetch(`${API_BASE}/menu/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  deleteProduct: async (id: string) => {
    const res = await fetch(`${API_BASE}/menu/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  toggleProduct: async (id: string) => {
    const res = await fetch(`${API_BASE}/menu/${id}/toggle`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  // Orders
  getOrders: async () => {
    const res = await fetch(`${API_BASE}/orders`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },

  createOrder: async (data: any) => {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to create order');
    return res.json();
  },

  updateOrderStatus: async (orderId: string, status: string, triggeredBy = 'customer') => {
    const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, triggeredBy })
    });
    return res.json();
  },

  // Driver
  acceptOffer: async (offerId: string, driverId: string) => {
    const res = await fetch(`${API_BASE}/drivers/offers/accept`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ offerId, driverId })
    });
    return res.json();
  },

  declineOffer: async (offerId: string, driverId: string) => {
    const res = await fetch(`${API_BASE}/drivers/offers/decline`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ offerId, driverId })
    });
    return res.json();
  },

  // Payments (Paystack)
  initializePayment: async (orderId: string, callbackUrl?: string) => {
    const res = await fetch(`${API_BASE}/payments/initialize`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ orderId, callbackUrl })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Payment initialization failed');
    return res.json();
  },

  chargeMomo: async (orderId: string, momoNumber: string, momoProvider = 'mtn') => {
    const res = await fetch(`${API_BASE}/payments/charge-momo`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ orderId, momoNumber, momoProvider })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'MoMo charge failed');
    return res.json();
  },

  verifyPayment: async (reference: string) => {
    const res = await fetch(`${API_BASE}/payments/verify/${reference}`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Payment verification failed');
    return res.json();
  },

  // Privacy & Data Rights (Ghana Act 843)
  getMyData: async () => {
    const res = await fetch(`${API_BASE}/privacy/my-data`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to export data');
    return res.json();
  },

  deleteMyAccount: async () => {
    const res = await fetch(`${API_BASE}/privacy/delete-account`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ confirmation: 'DELETE MY ACCOUNT' })
    });
    if (!res.ok) throw new Error((await res.json()).error || 'Failed to delete account');
    localStorage.removeItem('freshbite_token');
    localStorage.removeItem('freshbite_user');
    return res.json();
  }
};
