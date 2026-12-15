import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { IdentificationIcon } from '@heroicons/react/24/outline';
import { identityAPI } from '../../api';
import { formatDate, getErrorMessage, resolveFileUrl } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

const DOC_LABELS = {
  national_id:     'National ID',
  driving_licence: 'Driving Licence',
  passport:        'Passport',
  visa:            'Visa',
  refugee_id:      'Refugee ID',
};

const STATUS_COLORS = {
  pending:      'bg-yellow-100 text-yellow-800',
  otp_pending:  'bg-blue-100   text-blue-800',
  otp_verified: 'bg-indigo-100 text-indigo-800',
  approved:     'bg-green-100  text-green-800',
  rejected:     'bg-red-100    text-red-800',
};

const ManageIdentity = () => {
  const [records, setRecords]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [pages, setPages]       = useState(1);
  const [total, setTotal]       = useState(0);
  const [statusFilter, setStatus] = useState('otp_verified');
  const [selected, setSelected] = useState(null);
  const { register, handleSubmit, reset } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      const res = await identityAPI.list(params);
      const d = res.data.data;
      setRecords(d?.records || []);
      setTotal(d?.total || 0);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [statusFilter]);
  useEffect(() => { load(); }, [page, statusFilter]);

  const onReview = async (data) => {
    try {
      await identityAPI.review(selected._id, data);
      toast.success(`Identity ${data.decision}`);
      setSelected(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const STATUSES = ['', 'pending', 'otp_pending', 'otp_verified', 'approved', 'rejected'];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <IdentificationIcon className="w-6 h-6 text-primary-600" /> Identity Verifications
          </h1>
          <p className="text-sm text-gray-500">{total} submissions</p>
        </div>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {STATUSES.map(s => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors
              ${statusFilter === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}
          >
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
                  {['Customer', 'Doc Type', 'ID Number', 'Phone', 'Submitted', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {records.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-8 text-gray-400">No records found</td></tr>
                )}
                {records.map(r => (
                  <tr key={r._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">
                      {r.user?.firstName} {r.user?.lastName}
                      <p className="text-xs text-gray-400">{r.user?.email}</p>
                    </td>
                    <td className="px-4 py-3 text-sm">{DOC_LABELS[r.documentType] || r.documentType}</td>
                    <td className="px-4 py-3 text-sm font-mono font-medium">{r.documentNumber}</td>
                    <td className="px-4 py-3 text-sm">{r.phone}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-700'}`}>
                        {r.status?.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => { setSelected(r); reset(); }}
                        className="text-sm text-primary-600 hover:underline"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}

      {/* Review Modal */}
      <Modal
        isOpen={!!selected}
        onClose={() => { setSelected(null); reset(); }}
        title="Review Identity Submission"
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            {/* Customer info */}
            <div className="grid grid-cols-2 gap-3 text-sm bg-gray-50 rounded-xl p-4">
              <Info label="Name"       value={`${selected.user?.firstName} ${selected.user?.lastName}`} />
              <Info label="Email"      value={selected.user?.email} />
              <Info label="Phone"      value={selected.phone} />
              <Info label="Doc Type"   value={DOC_LABELS[selected.documentType]} />
              <Info label="ID Number"  value={selected.documentNumber} mono />
              <Info label="Issued By"  value={selected.issuedBy || '—'} />
              <Info label="Issue Date" value={formatDate(selected.issueDate)} />
              <Info label="Expiry"     value={formatDate(selected.expiryDate)} />
            </div>

            {/* Document images */}
            <div className="grid grid-cols-2 gap-4">
              <DocImage label="Front Side" src={selected.frontImage} />
              <DocImage label="Back Side"  src={selected.backImage} />
            </div>

            {/* OTP status */}
            <div className={`rounded-lg p-3 text-sm ${selected.otpVerified ? 'bg-green-50 text-green-800' : 'bg-yellow-50 text-yellow-800'}`}>
              {selected.otpVerified
                ? '✓ Phone number verified via OTP'
                : '⚠ Phone OTP not yet verified'}
            </div>

            {/* Decision form */}
            {selected.status === 'otp_verified' && (
              <form onSubmit={handleSubmit(onReview)} className="space-y-4 border-t pt-4">
                <div>
                  <label className="label">Decision *</label>
                  <select className="input" {...register('decision', { required: true })}>
                    <option value="">— Select —</option>
                    <option value="approved">Approve — identity confirmed</option>
                    <option value="rejected">Reject — document issue</option>
                  </select>
                </div>
                <div>
                  <label className="label">Reason / Notes</label>
                  <textarea rows={2} className="input"
                    placeholder="Required if rejecting. Optional for approval."
                    {...register('rejectionReason')}
                  />
                </div>
                <div className="flex gap-3">
                  <button type="button" onClick={() => { setSelected(null); reset(); }} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" className="btn-primary flex-1">Submit Decision</button>
                </div>
              </form>
            )}

            {selected.status !== 'otp_verified' && (
              <p className="text-sm text-gray-500 text-center pt-2">
                This record cannot be reviewed (status: {selected.status?.replace(/_/g, ' ')}).
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

const Info = ({ label, value, mono }) => (
  <div>
    <p className="text-xs text-gray-400">{label}</p>
    <p className={`font-medium text-sm ${mono ? 'font-mono tracking-wider' : ''}`}>{value || '—'}</p>
  </div>
);

const DocImage = ({ label, src }) => {
  if (!src) return (
    <div>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <div className="h-40 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400 text-sm">Not uploaded</div>
    </div>
  );
  const url = resolveFileUrl(src);
  return (
    <div>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <a href={url} target="_blank" rel="noreferrer">
        <img
          src={url}
          alt={label}
          className="h-40 w-full object-cover rounded-xl border border-gray-200 hover:opacity-90 transition-opacity cursor-zoom-in"
          onError={e => { e.target.style.display = 'none'; }}
        />
      </a>
    </div>
  );
};

export default ManageIdentity;
