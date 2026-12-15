import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldCheckIcon, DocumentArrowDownIcon } from '@heroicons/react/24/outline';
import { policyAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const downloadPolicyDoc = async (policy) => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/policies/${policy._id}/document`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `policy-${policy.policyNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    toast.error('Could not download the policy document');
  }
};

const Policies = () => {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    policyAPI.list().then(r => setPolicies(r.data.data?.policies || [])).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleRenew = async (id) => {
    try {
      await policyAPI.renew(id);
      toast.success('Policy renewed successfully!');
      policyAPI.list().then(r => setPolicies(r.data.data?.policies || []));
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Policies</h1>
        <Link to="/products" className="btn-primary">Get New Policy</Link>
      </div>

      {policies.length === 0 ? (
        <EmptyState
          title="No insurance policies"
          message="Browse our products to get your vehicle insured."
          action={<Link to="/products" className="btn-primary">View Products</Link>}
        />
      ) : (
        <div className="space-y-4">
          {policies.map(p => (
            <div key={p._id} className="card hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <ShieldCheckIcon className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold">{p.policyNumber}</h3>
                      <Badge status={p.status} />
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">{p.product?.name} — {p.vehicle?.registrationNumber}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {formatDate(p.startDate)} → {formatDate(p.endDate)} • Premium: {formatCurrency(p.premiumAmount)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Link to={`/policies/${p._id}`} className="btn-secondary text-sm">View Details</Link>
                  <button onClick={() => downloadPolicyDoc(p)} className="btn-secondary text-sm flex items-center gap-1" title="Download policy document (PDF)">
                    <DocumentArrowDownIcon className="w-4 h-4" /> PDF
                  </button>
                  {p.status === 'active' && (
                    <Link to={`/claims/submit?policyId=${p._id}`} className="btn-primary text-sm">File Claim</Link>
                  )}
                  {['expired', 'cancelled', 'suspended'].includes(p.status) && (
                    <button onClick={() => handleRenew(p._id)} className="btn-success text-sm">Renew</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Policies;
