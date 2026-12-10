import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DocumentTextIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { applicationAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const STATUS_LABELS = {
  submitted: 'Submitted — awaiting underwriter review',
  under_review: 'Under review by underwriter',
  approved: 'Approved — please complete payment',
  rejected: 'Application rejected',
  cancelled: 'Cancelled',
};

const MyApplications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchParams] = useSearchParams();
  const justSubmitted = searchParams.get('submitted') === '1';

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      const res = await applicationAPI.list(params);
      setApplications(res.data.data?.applications || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [statusFilter]);

  const STATUSES = ['', 'submitted', 'under_review', 'approved', 'rejected'];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Applications</h1>
          <p className="text-sm text-gray-500">Track your insurance applications and their underwriting status.</p>
        </div>
        <Link to="/products" className="btn-primary self-start">New Application</Link>
      </div>

      {justSubmitted && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-4 text-green-800">
          <CheckCircleIcon className="w-5 h-5 flex-shrink-0 text-green-600" />
          <div>
            <p className="font-medium">Application submitted successfully!</p>
            <p className="text-sm">An underwriter will review it shortly. You will receive a notification when a decision is made.</p>
          </div>
        </div>
      )}

      {/* Status filter chips */}
      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === s
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {s === '' ? 'All' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : applications.length === 0 ? (
        <EmptyState
          title="No applications yet"
          message="Browse our insurance products to get a quote and apply for coverage."
          action={<Link to="/products" className="btn-primary">Browse Products</Link>}
        />
      ) : (
        <div className="space-y-3">
          {applications.map(app => (
            <div key={app._id} className="card hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <DocumentTextIcon className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{app.applicationNumber}</span>
                      <Badge status={app.status} />
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">
                      {app.product?.name} — {app.vehicle?.registrationNumber} {app.vehicle?.manufacturer} {app.vehicle?.model}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Submitted {formatDate(app.createdAt)}
                      {app.quote && ` · Premium: ${formatCurrency(app.quote.calculatedPremium)}`}
                    </p>
                    <p className="text-xs text-primary-600 mt-1">{STATUS_LABELS[app.status] || app.status}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 flex-shrink-0 items-end">
                  {app.status === 'approved' && (
                    <Link to="/payments" className="btn-primary text-sm">Complete Payment</Link>
                  )}
                  {app.reviewNotes && (
                    <p className="text-xs text-gray-500 max-w-xs text-right italic">"{app.reviewNotes}"</p>
                  )}
                </div>
              </div>

              {/* Status history timeline (collapsed to last 2 entries) */}
              {app.statusHistory?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs font-medium text-gray-400 uppercase mb-2">Status History</p>
                  <div className="flex gap-3 flex-wrap">
                    {app.statusHistory.map((h, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-xs">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          h.status === 'approved' ? 'bg-green-500'
                            : h.status === 'rejected' ? 'bg-red-500'
                            : 'bg-primary-400'
                        }`} />
                        <span className="text-gray-600 capitalize">{h.status.replace(/_/g, ' ')}</span>
                        <span className="text-gray-400">{formatDate(h.changedAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyApplications;
