import { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import Samples from './pages/Samples';
import SampleDetail from './pages/SampleDetail';
import Invoices from './pages/Invoices';
import Login from './pages/Login';
import Ledger from './pages/Ledger';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

/** Gate admin-only pages: redirect Staff users to /invoices */
function AdminRoute({ role, children }) {
  if (role !== 'admin') {
    return <Navigate to="/invoices" replace />;
  }
  return children;
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    localStorage.getItem('isAuthenticated') === 'true'
  );
  const [userRole, setUserRole] = useState(
    localStorage.getItem('userRole') || 'staff'
  );

  const handleLogin = (role) => {
    setIsAuthenticated(true);
    setUserRole(role || 'staff');
  };

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('userRole');
    localStorage.removeItem('username');
    setIsAuthenticated(false);
    setUserRole('staff');
  };

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={handleLogin} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout onLogout={handleLogout} userRole={userRole} />}>
        {/* Staff + Admin */}
        <Route index element={<Dashboard />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="samples" element={<Samples />} />
        <Route path="samples/:id" element={<SampleDetail />} />

        {/* Admin only */}
        <Route path="clients" element={
          <AdminRoute role={userRole}><Clients /></AdminRoute>
        } />
        <Route path="ledger/:clientId" element={
          <AdminRoute role={userRole}><Ledger /></AdminRoute>
        } />
        <Route path="reports" element={
          <AdminRoute role={userRole}><Reports /></AdminRoute>
        } />
        <Route path="settings" element={
          <AdminRoute role={userRole}><Settings /></AdminRoute>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
