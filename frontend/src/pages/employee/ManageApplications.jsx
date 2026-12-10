import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applicationAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

const ManageApplications = () => {
  const [apps, setApps] = useState([]);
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
      const res = await applicationAPI.list(params);
      const d = res.data.data;
      setApps(d?.applications || []);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [status]);
  useEffect(() => { load(); }, [page, status]);

  const onReview = async (data) => {
    try {
      await applicationAPI.review(selected._id, data);
      toast.success(`Application ${data.decision}`);
      setSelected(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const STATUSES = ['', 'submitted', 'under_review', 'approved', 'rejected'];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Insurance Applications</h1>
      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${status === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>
            {s === '' ? 'All' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['App #', 'Customer', 'Vehicle', 'Product', 'Submitted', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {apps.map(a => (
                  <tr key={a._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{a.applicationNumber}</td>
                    <td className="px-4 py-3 text-sm">{a.customer?.firstName} {a.customer?.lastName}</td>
                    <td className="px-4 py-3 text-sm">{a.vehicle?.registrationNumber}</td>
                    <td className="px-4 py-3 text-sm">{a.product?.name}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(a.createdAt)}</td>
                    <td className="px-4 py-3"><Badge status={a.status} /></td>
                    <td className="px-4 py-3">
                      {['submitted', 'under_review'].includes(a.status) && (
                        <button onClick={() => { setSelected(a); reset(); }} className="text-sm text-primary-600 hover:underline">Review</button>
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

      <Modal isOpen={!!selected} onClose={() => { setSelected(null); reset(); }} title={`Review Application ${selected?.applicationNumber}`}>
        {selected && (
          <div className="space-y-4">
            <div className="text-sm grid grid-cols-2 gap-2 bg-gray-50 rounded-lg p-4">
              <div><span className="text-gray-500">Customer:</span> <b>{selected.customer?.firstName} {selected.customer?.lastName}</b></div>
              <div><span className="text-gray-500">Vehicle:</span> <b>{selected.vehicle?.registrationNumber}</b></div>
              <div><span className="text-gray-500">Product:</span> <b>{selected.product?.name}</b></div>
              <div><span className="text-gray-500">Premium:</span> <b>{selected.quote ? formatCurrency(selected.quote.calculatedPremium) : '—'}</b></div>
            </div>
            <form onSubmit={handleSubmit(onReview)} className="space-y-4">
              <div>
                <label className="label">Decision *</label>
                <select className="input" {...register('decision', { required: true })}>
                  <option value="">— Select —</option>
                  <option value="approved">Approve</option>
                  <option value="rejected">Reject</option>
                  <option value="under_review">Request More Info</option>
                </select>
              </div>
              <div>
                <label className="label">Review Notes *</label>
                <textarea rows={3} className="input" {...register('reviewNotes', { required: 'Notes required' })} />
              </div>
              <div>
                <label className="label">Coverage Conditions</label>
                <textarea rows={2} className="input" placeholder="Any special conditions or exclusions to note…" {...register('coverageConditions')} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => { setSelected(null); reset(); }} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Submit Decision</button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ManageApplications;
