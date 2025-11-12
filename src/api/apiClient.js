const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
const AUTH_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001';

function getAuthToken() {
  return localStorage.getItem('authToken');
}

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const url = `${API_BASE}${endpoint}`;
  
  const config = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  };

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);
    
    if (response.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
      throw new Error('Session expired');
    }
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      // Handle validation errors with details
      if (error.details && Array.isArray(error.details)) {
        const detailsMsg = error.details.map(d => `${d.field}: ${d.message}`).join(', ');
        throw new Error(`${error.error || 'Validation error'}: ${detailsMsg}`);
      }
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}

// Model name mapping to API endpoints
const MODEL_TO_ENDPOINT = {
  users: 'users',
  items: 'items',
  vendors: 'vendors',
  departments: 'departments',
  pos: 'pos',
  po_line_items: 'pos',
  challans: 'challans',
  challan_line_items: 'challans',
  bills: 'bills',
  bill_challans: 'bills',
  issues: 'issues',
  issue_line_items: 'issues',
  stock_movements: 'stock',
  audit_logs: 'audit',
};

function getEndpoint(model) {
  return MODEL_TO_ENDPOINT[model] || model;
}

// Storage adapter interface (matches storage.js signatures)
export async function list(model, filters = {}) {
  const endpoint = getEndpoint(model);
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, value);
    }
  });
  const queryString = params.toString();
  return request(`/${endpoint}${queryString ? `?${queryString}` : ''}`);
}

export async function get(model, id) {
  const endpoint = getEndpoint(model);
  return request(`/${endpoint}/${id}`);
}

export async function create(model, payload) {
  const endpoint = getEndpoint(model);
  return request(`/${endpoint}`, {
    method: 'POST',
    body: payload,
  });
}

export async function update(model, id, payload) {
  const endpoint = getEndpoint(model);
  return request(`/${endpoint}/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function remove(model, id) {
  const endpoint = getEndpoint(model);
  return request(`/${endpoint}/${id}`, {
    method: 'DELETE',
  });
}

// Special endpoints
export async function login(email, password) {
  const response = await fetch(`${AUTH_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Login failed');
  }

  return await response.json();
}

export async function getStock() {
  return request('/stock');
}

export async function getItemLedger(itemId, filters = {}) {
  const params = new URLSearchParams(filters);
  return request(`/ledgers/items/${itemId}?${params}`);
}

export async function getVendorLedger(vendorId, filters = {}) {
  const params = new URLSearchParams(filters);
  return request(`/ledgers/vendors/${vendorId}?${params}`);
}

export async function getAuditLog(filters = {}) {
  const params = new URLSearchParams(filters);
  return request(`/audit?${params}`);
}

export async function shareBillWithAccounts(billId) {
  return request(`/bills/${billId}/share`, {
    method: 'POST',
  });
}

