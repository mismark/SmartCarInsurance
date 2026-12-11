import { useState, useEffect } from 'react';
import { CurrencyDollarIcon, BanknotesIcon, ArrowUpTrayIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { paymentAPI, settlementAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const TransactionHistory = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | payment | settlement

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [payRes, setRes] = await Promise.all([
          paymentAPI.list(),
          settlementAPI.list().catch(() => ({ data: { data: { settlements: [] } } })),
        ]);

        const payments = (payRes.data.data?.payments || []).map(p => ({
          _id: p._id,
          kind: 'payment',
          date: p.paymentDate || p.createdAt,
          reference: p.transactionReference,
          description: `Premium Payment${p.policy?.policyNumber ? ` — ${p.policy.policyNumber}` : ''}`,
          amount: p.amount,
          direction: 'out',
          status: p.status,
          receiptNumber: p.receiptNumber,
          rawPayment: p,
        }));

        const settlements = (setRes.data.data?.settlements || []).map(s => ({
          _id: s._id,
          kind: 'settlement',
          date: s.settlementDate || s.createdAt,
          reference: s.transactionReference,
          description: `Claim Settlement${s.claim?.claimNumber ? ` — ${s.claim.claimNumber}` : ''}`,
          amount: s.finalPaymentAmount,
          direction: 'in',
          status: s.status,
          rawSettlement: s,
        }));

        // Merge and sort newest first
        const all = [...payments, ...settlements].sort((a, b) => new Date(b.date) - new Date(a.date));
        setTransactions(all);
      } catch { } finally { setLoading(false); }
    };
    load();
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
      a.download = `receipt-${payment.receiptNumber || payment.reference}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      import('react-hot-toast').then(({ default: toast }) => toast.error('Receipt not available'));
    }
  };

  const visible = filter === 'all'
    ? transactions
    : transactions.filter(t => t.kind === filter);

  const totalPaid = transactions.filter(t => t.kind === 'payment' && t.status === 'verified').reduce((s, t) => s + t.amount, 0);
  const totalReceived = transactions.filter(t => t.kind === 'settlement' && t.status === 'processed').reduce((s, t) => s + t.amount, 0);

  if (loading) return <LoadingSpinner center size="lg" />;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Transaction History</h1>
        <p className="text-sm text-gray-500">All premium payments and claim settlement payouts in one place (FR-036).</p>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card flex items-center gap-3">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
            <ArrowUpTrayIcon className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Total Premiums Paid</p>
            <p className="text-lg font-bold text-red-700">{formatCurrency(totalPaid)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
            <ArrowDownTrayIcon className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Total Settlements Received</p>
            <p className="text-lg font-bold text-emerald-700">{formatCurrency(totalReceived)}</p>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {[
          { id: 'all', label: 'All' },
          { id: 'payment', label: 'Premium Payments' },
          { id: 'settlement', label: 'Claim Settlements' },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              filter === f.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="No transactions yet" message="Premium payments and settlement payouts will appear here." />
      ) : (
        <div className="space-y-2">
          {visible.map(t => (
            <div key={`${t.kind}-${t._id}`} className="card flex items-center justify-between gap-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start gap-3 min-w-0">
                {/* Direction icon */}
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  t.direction === 'in' ? 'bg-emerald-100' : 'bg-red-50'
                }`}>
                  {t.kind === 'payment'
                    ? <CurrencyDollarIcon className="w-5 h-5 text-red-500" />
                    : <BanknotesIcon className="w-5 h-5 text-emerald-600" />
                  }
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{t.description}</p>
                  <p className="text-xs text-gray-500 font-mono">{t.reference}</p>
                  <p className="text-xs text-gray-400">{formatDate(t.date)}</p>
                </div>
              </div>

              <div className="text-right flex-shrink-0 flex flex-col items-end gap-1">
                <p className={`font-bold ${t.direction === 'in' ? 'text-emerald-700' : 'text-gray-900'}`}>
                  {t.direction === 'in' ? '+' : '-'}{formatCurrency(t.amount)}
                </p>
                <Badge status={t.status} />
                {t.kind === 'payment' && t.status === 'verified' && t.receiptNumber && (
                  <button
                    onClick={() => downloadReceipt(t.rawPayment)}
                    className="text-xs text-primary-600 hover:underline mt-0.5"
                  >
                    Receipt PDF
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TransactionHistory;
