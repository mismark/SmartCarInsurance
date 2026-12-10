import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ChevronLeftIcon, DocumentArrowDownIcon } from '@heroicons/react/24/outline';
import { policyAPI, claimAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';

const downloadPolicyDoc = async (policy) => {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api/policies/${policy._id}/document`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `policy-${policy.policyNumber}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};

const PolicyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [policy, setPolicy] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([policyAPI.get(id), policyAPI.claims(id)])
      .then(([p, c]) => {
        setPolicy(p.data.data);
        setClaims(c.data.data || []);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load policy'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingSpinner center size="lg" />;
  if (error) return <EmptyState title="Policy not found" message={error} />;
  if (!policy) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1 rounded hover:bg-gray-100">
            <ChevronLeftIcon className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{policy.policyNumber}</h1>
              <Badge status={policy.status} />
            </div>
            <p className="text-sm text-gray-500">{policy.product?.name}</p>
          </div>
        </div>
        <button onClick={() => downloadPolicyDoc(policy)} className="btn-secondary text-sm flex items-center gap-1">
          <DocumentArrowDownIcon className="w-4 h-4" /> Policy PDF
        </button>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-4">Policy Information</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Customer" value={`${policy.customer?.firstName} ${policy.customer?.lastName}`} />
          <Info label="Vehicle" value={`${policy.vehicle?.registrationNumber} — ${policy.vehicle?.manufacturer} ${policy.vehicle?.model} (${policy.vehicle?.year})`} />
          <Info label="Premium" value={formatCurrency(policy.premiumAmount)} />
          <Info label="Deductible" value={formatCurrency(policy.deductibleAmount)} />
          <Info label="Start Date" value={formatDate(policy.startDate)} />
          <Info label="End Date" value={formatDate(policy.endDate)} />
        </div>
      </div>

      {policy.product?.coverageDetails?.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-3">Coverage Details</h2>
          <div className="space-y-2">
            {policy.product.coverageDetails.map((c, i) => (
              <div key={i} className="flex items-start justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium">{c.coverageType}</p>
                  <p className="text-xs text-gray-500">{c.description}</p>
                </div>
                {c.limit && <span className="text-sm font-medium text-primary-700">{formatCurrency(c.limit)}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {policy.product?.exclusions?.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-3">Exclusions</h2>
          <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
            {policy.product.exclusions.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Claims under this Policy ({claims.length})</h2>
          {policy.status === 'active' && (
            <Link to={`/claims/submit?policyId=${policy._id}`} className="text-sm text-primary-600 hover:underline">File a claim</Link>
          )}
        </div>
        {claims.length === 0 ? (
          <p className="text-sm text-gray-500">No claims filed under this policy.</p>
        ) : (
          <div className="space-y-2">
            {claims.map((c) => (
              <Link key={c._id} to={`/claims/${c._id}`} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100">
                <div>
                  <p className="text-sm font-medium">{c.claimNumber}</p>
                  <p className="text-xs text-gray-500">{formatDate(c.accidentDate)} • {c.vehicle?.registrationNumber}</p>
                </div>
                <Badge status={c.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const Info = ({ label, value }) => (
  <div>
    <p className="text-xs text-gray-500">{label}</p>
    <p className="font-medium">{value}</p>
  </div>
);

export default PolicyDetail;
