# EDIMS Frontend - Exam Department Inventory Management System

React-based frontend prototype for the Exam Department Inventory Management System. This prototype uses `localStorage` for data persistence and can be easily connected to the backend API.

## Features

- **Dashboard**: KPIs, quick actions, and recent activity
- **Master Data Management**: Items, Vendors, Departments, Users
- **Entry Management**: Purchase Orders, Challans (Goods Receipt), Bills, Issues
- **Ledgers & Reports**: Item Ledger, Vendor Ledger, Stock Reports
- **Audit Log**: Complete audit trail of all actions
- **Role-based Access**: Admin and Staff roles with different permissions
- **Responsive Design**: Mobile-friendly interface

## Tech Stack

- React 18+ (JavaScript/JSX, no TypeScript)
- React Router v6
- React Context API
- Plain CSS with theme variables
- localStorage for data persistence (prototype mode)

## Getting Started

### Prerequisites

- Node.js 16+ and npm

### Installation

```bash
npm install
```

### Running the Application

```bash
npm start
```

The app will open at `http://localhost:3000`

### Default Login Credentials

- **Admin**: `admin@edims.test` / `admin123`
- **Staff**: `staff@edims.test` / `staff123`

## Project Structure

```
src/
  api/
    storage.js          # localStorage adapter (swap for API client)
  components/
    layout/            # AppLayout, SidebarNav, TopBar
    DataTable.jsx      # Reusable data table
    Modal.jsx          # Modal dialog
    KpiCard.jsx        # Dashboard KPI cards
    QuickAction.jsx    # Quick action buttons
  context/
    AuthContext.js     # Authentication state
  hooks/
    useStorageCollection.js  # Hook for CRUD operations
  pages/
    DashboardPage.jsx
    LoginPage.jsx
    master/            # Master data pages
    entries/           # Entry pages
    LedgersPage.jsx
    AuditLogPage.jsx
  seed/
    seedData.js        # Initial seed data
  styles/
    theme.css          # Theme variables and utilities
  utils/
    audit.js           # Audit logging
    billing.js         # Bill calculations
    constants.js       # Constants
    csv.js             # CSV export
    format.js          # Formatting utilities
    purchaseOrders.js  # PO utilities
    stock.js           # Stock calculations
    stockMovements.js  # Stock movement utilities
```

## Connecting to Backend API

The frontend uses a storage adapter pattern. To connect to the backend:

1. **Create API Client** (`src/api/apiClient.js`):

```javascript
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('authToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Request failed');
  }

  return response.json();
}

export async function list(model, filters = {}) {
  const params = new URLSearchParams(filters);
  return request(`/${model}?${params}`);
}

export async function get(model, id) {
  return request(`/${model}/${id}`);
}

export async function create(model, payload) {
  return request(`/${model}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function update(model, id, payload) {
  return request(`/${model}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function remove(model, id) {
  return request(`/${model}/${id}`, {
    method: 'DELETE',
  });
}
```

2. **Update AuthContext** to use API for login:

```javascript
// In AuthContext.js, replace storage-based login with:
const response = await fetch('http://localhost:3001/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const data = await response.json();
localStorage.setItem('authToken', data.token);
```

3. **Replace storage imports** in components:

```javascript
// Change from:
import * as storage from '../api/storage';

// To:
import * as storage from '../api/apiClient';
```

4. **Update API endpoints** to match backend routes:
   - Items: `/api/items`
   - Vendors: `/api/vendors`
   - Purchase Orders: `/api/pos`
   - Challans: `/api/challans`
   - Bills: `/api/bills`
   - Issues: `/api/issues`
   - Stock: `/api/stock`
   - Ledgers: `/api/ledgers/items/:id`, `/api/ledgers/vendors/:id`
   - Audit: `/api/audit`

## Developer Tools

- **Reset Data**: Use the developer toggle in the dashboard to reset seeded data
- **Console Warnings**: Check console for reminders about replacing storage adapter

## Building for Production

```bash
npm run build
```

Output will be in the `build/` directory.

## Notes

- All data is stored in browser localStorage
- Session persists across page refreshes
- Seed data is loaded on first run
- The storage adapter pattern allows easy swap to API calls
