import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TruckIcon, ShieldCheckIcon, ClipboardDocumentListIcon, CurrencyDollarIcon, BanknotesIcon } from '@heroicons/react/24/outline';
import StatCard from '../../components/ui/StatCard';
import useAuthStore from '../../store/authStore';
import { vehicleAPI, policyAPI, claimAPI, paymentAPI, settlementAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';

const CustomerDashboard = () => {
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState({ vehicles: 0, activePolicies: 0, claims: 0, totalPaid: 0, settledAmount: 0 });
  const [recentClaims, setRecentClaims] = useState([]);
  const [recentPolicies, setRecentPolicies] = useState([]);

  useEffect(() => {
    const load = async () => {
      const [vehicles, policies, claims, payments] = await Promise.all([
        vehicleAPI.my(),
        policyAPI.list(),
        claimAPI.list(),
        paymentAPI.list().catch(() => ({ data: { data: { payments: [] } } })),
      ]);
      const pol = policies.data.data?.policies || [];
      const clm = claims.data.data?.claims || [];
      const pay = payments.data.data?.payments || [];
      const totalPaid = pay.filter(p => p.status === 'verified').reduce((s, p) => s + (p.amount || 0), 0);
      const settledAmount = clm.filter(c => c.status === 'settled').length;
      setStats({
        vehicles: (vehicles.data.data || []).length,
        activePolicies: pol.filter(p => p.status === 'active').length,
        claims: clm.length,
        totalPaid,
        settledAmount,
      });
      setRecentClaims(clm.slice(0, 5));
      setRecentPolicies(pol.slice(0, 5));
    };
    load().catch(console.error);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {user?.firstName}!</h1>
        <p className="text-gray-500">Here's an overview of your insurance.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="My Vehicles" value={stats.vehicles} icon={TruckIcon} color="primary" />
        <StatCard label="Active Policies" value={stats.activePolicies} icon={ShieldCheckIcon} color="green" />
        <StatCard label="Total Claims" value={stats.claims} icon={ClipboardDocumentListIcon} color="blue" sub={`${stats.settledAmount} settled`} />
        <StatCard label="Total Premiums Paid" value={formatCurrency(stats.totalPaid)} icon={CurrencyDollarIcon} color="yellow" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent Claims</h2>
            <Link to="/claims" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          {recentClaims.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No claims yet. If you've had an accident, you can file a claim.</p>
          ) : (
            <div className="divide-y">
              {recentClaims.map(c => (
                <Link key={c._id} to={`/claims/${c._id}`} className="flex items-center justify-between py-3 hover:bg-gray-50 px-2 rounded">
                  <div>
                    <p className="text-sm font-medium">{c.claimNumber}</p>
                    <p className="text-xs text-gray-500">{c.vehicle?.registrationNumber} • {formatDate(c.accidentDate)}</p>
                  </div>
                  <span className="badge bg-blue-100 text-blue-800">{c.status.replace(/_/g, ' ')}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">My Policies</h2>
            <Link to="/policies" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          {recentPolicies.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              No policies yet. <Link to="/products" className="text-primary-600 hover:underline">Browse insurance products</Link> to get covered.
            </p>
          ) : (
            <div className="divide-y">
              {recentPolicies.map(p => (
                <Link key={p._id} to={`/policies/${p._id}`} className="flex items-center justify-between py-3 hover:bg-gray-50 px-2 rounded">
                  <div>
                    <p className="text-sm font-medium">{p.policyNumber}</p>
                    <p className="text-xs text-gray-500">{p.vehicle?.registrationNumber} • expires {formatDate(p.endDate)}</p>
                  </div>
                  <span className="badge bg-green-100 text-green-800">{p.status}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
