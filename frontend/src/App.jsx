import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import { paymentAPI } from './api';
import { formatDate, formatCurrency } from './utils/helpers';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/shared/ProtectedRoute';
import Badge from './components/ui/Badge';
import LoadingSpinner from './components/ui/LoadingSpinner';

// Shared
import Profile from './pages/shared/Profile';
import Notifications from './pages/shared/Notifications';

// Customer
import CustomerDashboard from './pages/customer/Dashboard';
import Vehicles from './pages/customer/Vehicles';
import Policies from './pages/customer/Policies';
import Products from './pages/customer/Products';
import SubmitClaim from './pages/customer/SubmitClaim';
import Claims from './pages/customer/Claims';
import ClaimDetail from './pages/customer/ClaimDetail';
import PolicyDetail from './pages/customer/PolicyDetail';
import MyApplications from './pages/customer/MyApplications';
import MySettlements from './pages/customer/MySettlements';
import TransactionHistory from './pages/customer/TransactionHistory';
import IdentityVerification from './pages/customer/IdentityVerification';

// Employee / Admin
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import ManageClaims from './pages/employee/ManageClaims';
import ClaimReview from './pages/employee/ClaimReview';
import ManageApplications from './pages/employee/ManageApplications';
import ManageVehicles from './pages/employee/ManageVehicles';
import ManageCustomers from './pages/employee/ManageCustomers';
import ManagePayments from './pages/employee/ManagePayments';
import ManageSettlements from './pages/employee/ManageSettlements';
import ManagePolicies from './pages/employee/ManagePolicies';
import ManageUsers from './pages/admin/ManageUsers';
import ManageProducts from './pages/admin/ManageProducts';
import ManageGarages from './pages/admin/ManageGarages';
import ManageIdentity from './pages/admin/ManageIdentity';
import CreateAssessment from './pages/employee/CreateAssessment';
import Reports from './pages/employee/Reports';
import AuditLogs from './pages/employee/AuditLogs';
import AIModelMonitor from './pages/employee/AIModelMonitor';

const App = () => {
  const { fetchMe } = useAuthStore();

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Protected app (all roles) */}
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<DashboardRouter />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/vehicles" element={<VehiclesRouter />} />
        <Route path="/policies" element={<PoliciesRouter />} />
        <Route path="/policies/:id" element={<PolicyDetail />} />
        <Route path="/products" element={<Products />} />
        <Route path="/claims" element={<ClaimsRouter />} />
        <Route path="/claims/submit" element={<SubmitClaim />} />
        <Route path="/claims/:id" element={<ClaimDetailRouter />} />
        <Route path="/claims/:id/review" element={<ClaimReview />} />
        <Route path="/claims/:claimId/assess" element={<CreateAssessment />} />
        <Route path="/applications" element={<ApplicationsRouter />} />
        <Route path="/payments" element={<PaymentsRouter />} />
        <Route path="/customers" element={<ManageCustomers />} />
        <Route path="/ai-analyses" element={<AIModelMonitor />} />
        <Route path="/policies/manage" element={<ManagePolicies />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/users" element={<ManageUsers />} />
        <Route path="/products/manage" element={<ManageProducts />} />
        <Route path="/audit" element={<AuditLogs />} />
        <Route path="/settlements" element={<SettlementsRouter />} />
        <Route path="/my-settlements" element={<MySettlements />} />
        <Route path="/transactions"  element={<TransactionHistory />} />
        <Route path="/garages"       element={<ManageGarages />} />
        <Route path="/identity"      element={<IdentityVerification />} />
        <Route path="/identity/manage" element={<ManageIdentity />} />
        <Route path="/decisions" element={<ManageClaims />} />
        <Route path="/claims/manage" element={<ManageClaims />} />
        <Route path="/assessments" element={<ManageClaims />} />
        <Route path="/vehicles/manage" element={<ManageVehicles />} />
      </Route>

      {/* Fallbacks */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

// Customers see their own policies; staff see the management view
const PoliciesRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <Policies /> : <ManagePolicies />;
};

// Customers see their own vehicles; staff see management list
const VehiclesRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <Vehicles /> : <ManageVehicles />;
};

// Pick dashboard by role
const DashboardRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <CustomerDashboard /> : <EmployeeDashboard />;
};

// Customers see their own claims; staff see the management list
const ClaimsRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <Claims /> : <ManageClaims />;
};

// Customer sees claim detail; staff sees the review workspace
const ClaimDetailRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <ClaimDetail /> : <ClaimReview />;
};

// Customer tracks their applications; staff see the applications queue
const ApplicationsRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <MyApplications /> : <ManageApplications />;
};

// Customer sees own settlements; finance/admin see all
const SettlementsRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <MySettlements /> : <ManageSettlements />;
};

// Customer sees own payments; finance/admin see all
const PaymentsRouter = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === 'customer' ? <MyPayments /> : <ManagePayments />;
};

function MyPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    paymentAPI.list()
      .then((r) => setPayments(r.data.data?.payments || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const downloadReceipt = async (payment) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/payments/${payment._id}/receipt`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${payment.receiptNumber || payment.transactionReference}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      import('react-hot-toast').then(({ default: toast }) => toast.error('Receipt not available yet'));
    }
  };

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">My Payments</h1>
      {payments.length === 0 ? (
        <div className="card text-center py-8 text-gray-500">No payment records yet.</div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => (
            <div key={p._id} className="card flex items-center justify-between">
              <div>
                <p className="font-mono font-medium">{p.transactionReference}</p>
                <p className="text-xs text-gray-500">{formatDate(p.paymentDate)} • {p.paymentMethod?.replace('_', ' ')}</p>
                {p.receiptNumber && <p className="text-xs text-gray-400">Receipt: {p.receiptNumber}</p>}
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                <p className="font-bold">{formatCurrency(p.amount)}</p>
                <Badge status={p.status} />
                {p.status === 'verified' && (
                  <button
                    onClick={() => downloadReceipt(p)}
                    className="text-xs text-primary-600 hover:underline flex items-center gap-1 mt-1"
                  >
                    Download Receipt
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
