import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BanknotesIcon } from '@heroicons/react/24/outline';
import { settlementAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const MySettlements = () => {
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Backend filters by customer when role === 'customer' via recipient field
    settlementAPI.list()
      .then(r => setSettlements(r.data.data?.settlements || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">My Settlements</h1>
        <p className="text-sm text-gray-500">
          Compensation payments processed for your approved claims.
        </p>
      </div>

      {settlements.length === 0 ? (
        <EmptyState
          title="No settlements yet"
          message="Settlements appear here once an approved claim has been paid out."
          action={<Link to="/claims" className="btn-secondary">View My Claims</Link>}
        />
      ) : (
        <div className="space-y-4">
          {settlements.map(s => (
            <div key={s._id} className="card hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Icon + reference */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <BanknotesIcon className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-sm">
                        {s.transactionReference}
                      </span>
                      <Badge status={s.status} />
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">
                      Claim: <Link
                        to={`/claims/${s.claim?._id}`}
                        className="text-primary-600 hover:underline"
                      >
                        {s.claim?.claimNumber || '—'}
                      </Link>
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatDate(s.settlementDate)} •{' '}
                      {(s.paymentMethod || '').replace(/_/g, ' ')} •{' '}
                      {s.recipientType === 'garage'
                        ? `Paid to garage`
                        : 'Paid to you'}
                    </p>
                  </div>
                </div>

                {/* Amount block */}
                <div className="text-right flex-shrink-0">
                  <p className="text-2xl font-bold text-emerald-700">
                    {formatCurrency(s.finalPaymentAmount)}
                  </p>
                  {s.deductibleAmount > 0 && (
                    <p className="text-xs text-gray-500">
                      After ETB {Number(s.deductibleAmount).toLocaleString()} deductible
                    </p>
                  )}
                  {s.approvedAmount !== s.finalPaymentAmount && (
                    <p className="text-xs text-gray-400">
                      Approved: {formatCurrency(s.approvedAmount)}
                    </p>
                  )}
                </div>
              </div>

              {/* Notes */}
              {s.notes && (
                <p className="mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500 italic">
                  {s.notes}
                </p>
              )}
            </div>
          ))}

          {/* Summary row */}
          <div className="card bg-emerald-50 border border-emerald-200">
            <div className="flex justify-between items-center">
              <p className="font-medium text-emerald-800">Total Received</p>
              <p className="text-xl font-bold text-emerald-700">
                {formatCurrency(
                  settlements
                    .filter(s => s.status === 'processed')
                    .reduce((sum, s) => sum + (s.finalPaymentAmount || 0), 0)
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MySettlements;
