import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '@heroicons/react/24/outline';
import { claimAPI } from '../../api';
import { formatDate } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const Claims = () => {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await claimAPI.list(statusFilter ? { status: statusFilter } : {});
      setClaims(res.data.data?.claims || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [statusFilter]);

  const STATUSES = ['', 'submitted', 'under_review', 'info_requested', 'approved', 'rejected', 'settled'];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My Claims</h1>
        <Link to="/claims/submit" className="btn-primary flex items-center gap-2 self-start">
          <PlusIcon className="w-4 h-4" /> File New Claim
        </Link>
      </div>

      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${statusFilter === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>
            {s === '' ? 'All' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : claims.length === 0 ? (
        <EmptyState
          title="No claims found"
          message="Had an accident? File a claim and we'll review it promptly."
          action={<Link to="/claims/submit" className="btn-primary">File a Claim</Link>}
        />
      ) : (
        <div className="space-y-3">
          {claims.map(c => (
            <Link key={c._id} to={`/claims/${c._id}`} className="card block hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{c.claimNumber}</span>
                    <Badge status={c.status} />
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    {c.vehicle?.registrationNumber} • {c.vehicle?.manufacturer} {c.vehicle?.model}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Accident: {formatDate(c.accidentDate)} at {c.accidentLocation}
                  </p>
                </div>
                {c.estimatedDamageAmount && (
                  <div className="text-right">
                    <p className="text-sm font-medium">ETB {Number(c.estimatedDamageAmount).toLocaleString()}</p>
                    <p className="text-xs text-gray-400">Estimated damage</p>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default Claims;
