import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  UserGroupIcon, TruckIcon, ShieldCheckIcon, ClipboardDocumentListIcon,
  CurrencyDollarIcon, BanknotesIcon, ChartBarIcon
} from '@heroicons/react/24/outline';
import { reportAPI } from '../../api';
import StatCard from '../../components/ui/StatCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { formatCurrency } from '../../utils/helpers';
import useAuthStore from '../../store/authStore';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

const EmployeeDashboard = () => {
  const user = useAuthStore(s => s.user);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportAPI.dashboard()
      .then(r => setStats(r.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner center size="lg" />;
  if (!stats) return <p className="text-center text-gray-500 mt-10">Unable to load dashboard.</p>;

  const claimStatusData = (stats.claimsByStatus || []).map(s => ({ name: s._id.replace(/_/g, ' '), value: s.count }));
  const monthlyData = (stats.claimsByMonth || []).map(s => ({ month: `${s._id.year}-${String(s._id.month).padStart(2, '0')}`, claims: s.count }));
  const riskData = (stats.aiRiskDistribution || []).map(s => ({ name: s._id, value: s.count }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Management Dashboard</h1>
        <p className="text-gray-500">SmartCar Insure — operational overview</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Customers" value={stats.customers} icon={UserGroupIcon} color="primary" />
        <StatCard label="Vehicles" value={stats.vehicles} icon={TruckIcon} color="blue" />
        <StatCard label="Active Policies" value={stats.policies.active} icon={ShieldCheckIcon} color="green" sub={`${stats.policies.total} total`} />
        <StatCard label="Total Claims" value={stats.claims.total} icon={ClipboardDocumentListIcon} color="yellow" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Premium Revenue" value={formatCurrency(stats.financials.premiumRevenue)} icon={CurrencyDollarIcon} color="green" />
        <StatCard label="Settlements Paid" value={formatCurrency(stats.financials.settlementsPaid)} icon={BanknotesIcon} color="red" />
        <StatCard label="Net Revenue" value={formatCurrency(stats.financials.netRevenue)} icon={ChartBarIcon} color="primary" />
      </div>

      {/* Claims breakdown */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Pending', val: stats.claims.pending, color: 'yellow' },
          { label: 'Approved', val: stats.claims.approved, color: 'green' },
          { label: 'Rejected', val: stats.claims.rejected, color: 'red' },
          { label: 'Settled', val: stats.claims.settled, color: 'emerald' },
        ].map(item => (
          <div key={item.label} className={`card text-center border-t-4 border-${item.color}-400`}>
            <p className="text-2xl font-bold">{item.val}</p>
            <p className="text-sm text-gray-500">{item.label} Claims</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly claims chart */}
        {monthlyData.length > 0 && (
          <div className="card">
            <h2 className="font-semibold mb-4">Monthly Claims</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="claims" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Claims by status */}
        {claimStatusData.length > 0 && (
          <div className="card">
            <h2 className="font-semibold mb-4">Claims by Status</h2>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={claimStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {claimStatusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* AI risk distribution */}
      {riskData.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-4">AI Risk Distribution</h2>
          <div className="grid grid-cols-4 gap-3">
            {riskData.map(r => (
              <div key={r.name} className="text-center p-3 rounded-lg bg-gray-50">
                <p className="text-2xl font-bold">{r.value}</p>
                <p className="text-xs text-gray-500 capitalize">{r.name} risk</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeDashboard;
