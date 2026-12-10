import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { reportAPI } from '../../api';
import { formatCurrency, formatDate } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#64748b'];

const downloadExport = async (type) => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/reports/${type}/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-report.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    toast.error('Export failed');
  }
};

const Reports = () => {
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      let res;
      if (tab === 'overview') res = await reportAPI.dashboard();
      else if (tab === 'claims') res = await reportAPI.claims();
      else if (tab === 'payments') res = await reportAPI.payments();
      else if (tab === 'settlements') res = await reportAPI.settlements();
      else if (tab === 'policies') res = await reportAPI.policies();
      setData(res.data.data);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [tab]);

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'claims', label: 'Claims' },
    { id: 'payments', label: 'Premium Collection' },
    { id: 'settlements', label: 'Settlements' },
    { id: 'policies', label: 'Policies' },
  ];
  const EXPORTABLE = ['claims', 'payments', 'settlements', 'policies'];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports &amp; Analytics</h1>
        {EXPORTABLE.includes(tab) && (
          <button onClick={() => downloadExport(tab)} className="btn-primary flex items-center gap-2">
            <ArrowDownTrayIcon className="w-4 h-4" /> Export to Excel
          </button>
        )}
      </div>

      <div className="flex gap-2 flex-wrap border-b border-gray-200 pb-2">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === t.id ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : (
        <>
          {tab === 'overview' && <OverviewReport data={data} />}
          {tab === 'claims' && <ClaimsReport data={data} />}
          {tab === 'payments' && <PaymentsReport data={data} />}
          {tab === 'settlements' && <SettlementsReport data={data} />}
          {tab === 'policies' && <PoliciesReport data={data} />}
        </>
      )}
    </div>
  );
};

const OverviewReport = ({ data }) => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="card"><p className="text-sm text-gray-500">Premium Revenue</p><p className="text-2xl font-bold text-green-700">{formatCurrency(data.financials.premiumRevenue)}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Settlements Paid</p><p className="text-2xl font-bold text-red-700">{formatCurrency(data.financials.settlementsPaid)}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Net Revenue</p><p className="text-2xl font-bold text-primary-700">{formatCurrency(data.financials.netRevenue)}</p></div>
    </div>

    {data.claimsByMonth?.length > 0 && (
      <div className="card">
        <h2 className="font-semibold mb-4">Monthly Claims</h2>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data.claimsByMonth.map(s => ({ month: `${s._id.year}-${String(s._id.month).padStart(2, '0')}`, count: s.count }))}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )}

    {data.claimsByStatus?.length > 0 && (
      <div className="card">
        <h2 className="font-semibold mb-4">Claims by Status</h2>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie data={data.claimsByStatus.map(s => ({ name: s._id.replace(/_/g, ' '), value: s.count }))} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
              {data.claimsByStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Legend />
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
    )}
  </div>
);

const ClaimsReport = ({ data }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="card"><p className="text-sm text-gray-500">Total Claims</p><p className="text-2xl font-bold">{data.summary.total}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Estimated Damage</p><p className="text-2xl font-bold">{formatCurrency(data.summary.totalEstimatedDamage)}</p></div>
      <div className="card col-span-2"><p className="text-sm text-gray-500 mb-2">By Status</p>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(data.summary.byStatus).map(([s, n]) => (
            <span key={s} className="badge bg-gray-100 text-gray-700">{s.replace(/_/g, ' ')}: {n}</span>
          ))}
        </div>
      </div>
    </div>
    <ReportTable
      headers={['Claim #', 'Customer', 'Vehicle', 'Accident Date', 'Est. Damage', 'Status']}
      rows={data.claims.map(c => [
        c.claimNumber,
        `${c.customer?.firstName} ${c.customer?.lastName}`,
        c.vehicle?.registrationNumber,
        formatDate(c.accidentDate),
        c.estimatedDamageAmount ? formatCurrency(c.estimatedDamageAmount) : '—',
      ])}
      badges={data.claims.map(c => c.status)}
    />
  </div>
);

const PaymentsReport = ({ data }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <div className="card"><p className="text-sm text-gray-500">Total Collected</p><p className="text-2xl font-bold text-green-700">{formatCurrency(data.totalRevenue)}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Verified Payments</p><p className="text-2xl font-bold">{data.count}</p></div>
    </div>
    <ReportTable
      headers={['Reference', 'Customer', 'Amount', 'Method', 'Date', 'Status']}
      rows={data.payments.map(p => [
        p.transactionReference,
        `${p.customer?.firstName} ${p.customer?.lastName}`,
        formatCurrency(p.amount),
        p.paymentMethod?.replace('_', ' '),
        formatDate(p.createdAt),
      ])}
      badges={data.payments.map(p => p.status)}
    />
  </div>
);

const SettlementsReport = ({ data }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <div className="card"><p className="text-sm text-gray-500">Total Paid Out</p><p className="text-2xl font-bold text-red-700">{formatCurrency(data.totalPaid)}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Settlements</p><p className="text-2xl font-bold">{data.count}</p></div>
    </div>
    <ReportTable
      headers={['Reference', 'Claim #', 'Recipient', 'Amount', 'Method', 'Date', 'Status']}
      rows={data.settlements.map(s => [
        s.transactionReference,
        s.claim?.claimNumber,
        `${s.recipient?.firstName || ''} ${s.recipient?.lastName || ''}`.trim() || '—',
        formatCurrency(s.finalPaymentAmount),
        s.paymentMethod?.replace('_', ' '),
        formatDate(s.settlementDate),
      ])}
      badges={data.settlements.map(s => s.status)}
    />
  </div>
);

const PoliciesReport = ({ data }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="card"><p className="text-sm text-gray-500">Total Policies</p><p className="text-2xl font-bold">{data.summary.total}</p></div>
      <div className="card"><p className="text-sm text-gray-500">Total Premium</p><p className="text-2xl font-bold">{formatCurrency(data.summary.totalPremium)}</p></div>
      <div className="card col-span-2"><p className="text-sm text-gray-500 mb-2">By Status</p>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(data.summary.byStatus).map(([s, n]) => (
            <span key={s} className="badge bg-gray-100 text-gray-700">{s}: {n}</span>
          ))}
        </div>
      </div>
    </div>
    <ReportTable
      headers={['Policy #', 'Customer', 'Vehicle', 'Product', 'Premium', 'Status']}
      rows={data.policies.map(p => [
        p.policyNumber,
        `${p.customer?.firstName} ${p.customer?.lastName}`,
        p.vehicle?.registrationNumber,
        p.product?.name,
        formatCurrency(p.premiumAmount),
      ])}
      badges={data.policies.map(p => p.status)}
    />
  </div>
);

const ReportTable = ({ headers, rows, badges }) => (
  <div className="overflow-x-auto rounded-xl border border-gray-100">
    <table className="min-w-full divide-y divide-gray-100">
      <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
        <tr>
          {headers.map(h => <th key={h} className="px-4 py-3 text-left">{h}</th>)}
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-50">
        {rows.map((row, i) => (
          <tr key={i} className="hover:bg-gray-50">
            {row.map((cell, j) => <td key={j} className="px-4 py-3 text-sm">{cell}</td>)}
            {badges && <td className="px-4 py-3"><Badge status={badges[i]} /></td>}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default Reports;
