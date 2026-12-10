import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { claimAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';
import useAuthStore from '../../store/authStore';

const STATUSES = ['', 'submitted', 'under_review', 'info_requested', 'ai_analyzed', 'assessment_pending', 'assessment_done', 'approved', 'rejected', 'settled'];
// Statuses an assessor can start/continue an assessment on
const ASSESSABLE = ['submitted', 'under_review', 'info_submitted', 'ai_analyzed', 'assessment_pending'];

const ManageClaims = () => {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const isAssessor = user?.role === 'assessor';
  const canReview = ['claims_officer', 'admin', 'manager', 'underwriter'].includes(user?.role);

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (status) params.status = status;
      const res = await claimAPI.list(params);
      const d = res.data.data;
      setClaims(d?.claims || []);
      setTotal(d?.total || 0);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [status]);
  useEffect(() => { load(); }, [page, status]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Claims Management</h1>
        <span className="text-sm text-gray-500">{total} total</span>
      </div>

      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${status === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>
            {s === '' ? 'All' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : claims.length === 0 ? (
        <EmptyState title="No claims found" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['Claim #', 'Customer', 'Vehicle', 'Accident Date', 'Est. Damage', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {claims.map(c => (
                  <tr key={c._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{c.claimNumber}</td>
                    <td className="px-4 py-3 text-sm">{c.customer?.firstName} {c.customer?.lastName}</td>
                    <td className="px-4 py-3 text-sm">{c.vehicle?.registrationNumber}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(c.accidentDate)}</td>
                    <td className="px-4 py-3 text-sm">{c.estimatedDamageAmount ? formatCurrency(c.estimatedDamageAmount) : '—'}</td>
                    <td className="px-4 py-3"><Badge status={c.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        {isAssessor && ASSESSABLE.includes(c.status) && (
                          <button
                            onClick={() => navigate(`/claims/${c._id}/assess`)}
                            className="text-sm text-primary-600 hover:underline font-medium"
                          >
                            Assess
                          </button>
                        )}
                        {canReview && (
                          <Link to={`/claims/${c._id}/review`} className="text-sm text-primary-600 hover:underline">
                            Review
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}
    </div>
  );
};

export default ManageClaims;
