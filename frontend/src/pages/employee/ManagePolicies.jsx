import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { DocumentArrowDownIcon } from '@heroicons/react/24/outline';
import { policyAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';
import useAuthStore from '../../store/authStore';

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
  } catch {
    toast.error('Could not download the policy document');
  }
};

const ManagePolicies = () => {
  const user = useAuthStore(s => s.user);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [status, setStatus] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const { register, handleSubmit, reset } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (status) params.status = status;
      const res = await policyAPI.list(params);
      const d = res.data.data;
      setPolicies(d?.policies || []);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [status]);
  useEffect(() => { load(); }, [page, status]);

  const onCancel = async (data) => {
    try {
      await policyAPI.cancel(cancelTarget._id, { reason: data.reason });
      toast.success('Policy cancelled');
      setCancelTarget(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const canCancel = ['admin', 'underwriter'].includes(user?.role);
  const STATUSES = ['', 'active', 'expired', 'cancelled', 'suspended'];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Policy Management</h1>

      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${status === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>
            {s === '' ? 'All' : s}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['Policy #', 'Customer', 'Vehicle', 'Product', 'Premium', 'Start', 'End', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {policies.map(p => (
                  <tr key={p._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{p.policyNumber}</td>
                    <td className="px-4 py-3 text-sm">{p.customer?.firstName} {p.customer?.lastName}</td>
                    <td className="px-4 py-3 text-sm">{p.vehicle?.registrationNumber}</td>
                    <td className="px-4 py-3 text-sm">{p.product?.name}</td>
                    <td className="px-4 py-3 text-sm">{formatCurrency(p.premiumAmount)}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(p.startDate)}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(p.endDate)}</td>
                    <td className="px-4 py-3"><Badge status={p.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => downloadPolicyDoc(p)}
                          className="text-primary-600 hover:text-primary-800"
                          title="Download policy PDF"
                        >
                          <DocumentArrowDownIcon className="w-4 h-4" />
                        </button>
                        {canCancel && p.status === 'active' && (
                          <button onClick={() => { setCancelTarget(p); reset(); }} className="text-sm text-red-600 hover:underline">Cancel</button>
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

      <Modal isOpen={!!cancelTarget} onClose={() => { setCancelTarget(null); reset(); }} title={`Cancel Policy ${cancelTarget?.policyNumber}`}>
        <form onSubmit={handleSubmit(onCancel)} className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
            Cancelling this policy is a significant action. A documented reason is required.
          </div>
          <div>
            <label className="label">Cancellation Reason *</label>
            <textarea rows={3} className="input" placeholder="e.g. Customer request, fraud investigation, non-payment…" {...register('reason', { required: 'Reason is required', minLength: { value: 10, message: 'Provide more detail' } })} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setCancelTarget(null); reset(); }} className="btn-secondary flex-1">Keep Policy</button>
            <button type="submit" className="btn-danger flex-1">Confirm Cancellation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManagePolicies;
