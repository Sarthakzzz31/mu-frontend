import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ItemMasterPage from './pages/master/ItemMasterPage';
import VendorMasterPage from './pages/master/VendorMasterPage';
import DepartmentMasterPage from './pages/master/DepartmentMasterPage';
import UserManagementPage from './pages/master/UserManagementPage';
import PurchaseOrderPage from './pages/entries/PurchaseOrderPage';
import ChallanEntryPage from './pages/entries/ChallanEntryPage';
import BillEntryPage from './pages/entries/BillEntryPage';
import IssueEntryPage from './pages/entries/IssueEntryPage';
import LedgersPage from './pages/LedgersPage';
import AuditLogPage from './pages/AuditLogPage';
import { AppLayout } from './components/layout/AppLayout';

function ProtectedRoute({ children, roles }) {
  const { user, loading, hasRole } = useAuth();
  if (loading) {
    return <div className="card">Checking session...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !hasRole(roles)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AppShell() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="master">
              <Route path="items" element={<ItemMasterPage />} />
              <Route path="vendors" element={<VendorMasterPage />} />
              <Route path="departments" element={<DepartmentMasterPage />} />
              <Route path="users" element={<UserManagementPage />} />
            </Route>
            <Route path="entries">
              <Route path="purchase-orders" element={<PurchaseOrderPage />} />
              <Route path="challans" element={<ChallanEntryPage />} />
              <Route path="bills" element={<BillEntryPage />} />
              <Route path="issues" element={<IssueEntryPage />} />
            </Route>
            <Route path="ledgers" element={<LedgersPage />} />
            <Route path="audit" element={<AuditLogPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
