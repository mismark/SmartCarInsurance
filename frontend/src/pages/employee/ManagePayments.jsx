import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { paymentAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';
import useAuthStore from '../../store/authStore';

const ManagePayments = () => {
  const user = useAuthStore(s => s.user);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [status, setStatus] = useState('');
  const { register, handleSubmit, reset } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (status) params.status = status;
      const res = await paymentAPI.list(params);
      const d = res.data.data;
      setPayments(d?.payments || []);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [status]);
  useEffect(() => { load(); }, [page, status]);

  const onVerify = async (data) => {
    try {
      await paymentAPI.verify(selected._id, data);
      toast.success('Payment verified and policy activated!');
      setSelected(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Payment Management</h1>
      <div className="flex gap-2">
        {['', 'pending', 'verified', 'failed'].map(s => (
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
                  {['Reference', 'Customer', 'Amount', 'Method', 'Date', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {payments.map(p => (
                  <tr key={p._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-mono font-medium">{p.transactionReference}</td>
                    <td className="px-4 py-3 text-sm">{p.customer?.firstName} {p.customer?.lastName}</td>
                    <td className="px-4 py-3 text-sm font-medium">{formatCurrency(p.amount)}</td>
                    <td className="px-4 py-3 text-sm capitalize">{p.paymentMethod?.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3"><Badge status={p.status} /></td>
                    <td className="px-4 py-3">
                      {p.status === 'pending' && ['finance_officer', 'admin'].includes(user?.role) && (
                        <button onClick={() => { setSelected(p); reset(); }} className="text-sm text-primary-600 hover:underline">Verify</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}

      <Modal isOpen={!!selected} onClose={() => { setSelected(null); reset(); }} title="Verify Payment">
        {selected && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 text-sm grid grid-cols-2 gap-2">
              <div><span className="text-gray-500">Amount:</span> <b className="text-green-700">{formatCurrency(selected.amount)}</b></div>
              <div><span className="text-gray-500">Method:</span> <b>{selected.paymentMethod?.replace('_', ' ')}</b></div>
              <div><span className="text-gray-500">Customer:</span> <b>{selected.customer?.firstName} {selected.customer?.lastName}</b></div>
              <div><span className="text-gray-500">Date:</span> <b>{formatDate(selected.paymentDate)}</b></div>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
              <b>Note:</b> Verify that the actual payment has been received before confirming. Activating a policy based on an unverified payment is not permitted.
            </div>
            <form onSubmit={handleSubmit(onVerify)} className="space-y-3">
              <div>
                <label className="label">Verification Notes</label>
                <textarea rows={2} className="input" placeholder="e.g. Bank transfer confirmed via receipt number…" {...register('notes')} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => { setSelected(null); reset(); }} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-success flex-1">Confirm & Verify</button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ManagePayments;
