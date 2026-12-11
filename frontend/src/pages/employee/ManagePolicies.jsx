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
  const [suspendTarget, setSuspendTarget] = useState(null);
  const { register, handleSubmit, reset } = useForm();
  const suspendForm = useForm();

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

  const onSuspend = async (data) => {
    try {
      await policyAPI.suspend(suspendTarget._id, { reason: data.reason });
      toast.success('Policy suspended');
      setSuspendTarget(null);
      suspendForm.reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const onRenew = async (policy) => {
    try {
      await policyAPI.renew(policy._id);
      toast.success('Policy renewed successfully');
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const canActOnPolicy = ['admin', 'underwriter'].includes(user?.role);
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
                        {canActOnPolicy && p.status === 'active' && (
                          <button onClick={() => { setSuspendTarget(p); suspendForm.reset(); }} className="text-sm text-yellow-600 hover:underline">Suspend</button>
                        )}
                        {canActOnPolicy && p.status === 'active' && (
                          <button onClick={() => { setCancelTarget(p); reset(); }} className="text-sm text-red-600 hover:underline">Cancel</button>
                        )}
                        {(p.status === 'expired' || p.status === 'cancelled' || p.status === 'suspended') && (
                          <button onClick={() => onRenew(p)} className="text-sm text-green-600 hover:underline font-medium">Renew</button>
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

      <Modal isOpen={!!suspendTarget} onClose={() => { setSuspendTarget(null); suspendForm.reset(); }} title={`Suspend Policy ${suspendTarget?.policyNumber}`}>
        <form onSubmit={suspendForm.handleSubmit(onSuspend)} className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
            Suspending temporarily deactivates this policy. The customer will be notified. You can renew it to restore coverage.
          </div>
          <div>
            <label className="label">Suspension Reason *</label>
            <textarea rows={3} className="input" placeholder="e.g. Payment dispute pending, compliance review…" {...suspendForm.register('reason', { required: 'Reason is required', minLength: { value: 10, message: 'Provide more detail' } })} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setSuspendTarget(null); suspendForm.reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="bg-yellow-500 hover:bg-yellow-600 text-white font-medium py-2 px-4 rounded-lg flex-1">Confirm Suspension</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManagePolicies;
