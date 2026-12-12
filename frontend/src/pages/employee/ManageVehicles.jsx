import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { TruckIcon } from '@heroicons/react/24/outline';
import { vehicleAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

const ManageVehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [verificationFilter, setVerificationFilter] = useState('');
  const { register, handleSubmit, reset } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (verificationFilter) params.verificationStatus = verificationFilter;
      const res = await vehicleAPI.list(params);
      const d = res.data.data;
      setVehicles(d?.vehicles || []);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [verificationFilter]);
  useEffect(() => { load(); }, [page, verificationFilter]);

  const onVerify = async (data) => {
    try {
      await vehicleAPI.verify(selected._id, data);
      toast.success(`Vehicle ${data.status}`);
      setSelected(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Vehicle Verification</h1>
      <div className="flex gap-2">
        {['', 'pending', 'verified', 'rejected'].map(s => (
          <button key={s} onClick={() => setVerificationFilter(s)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${verificationFilter === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>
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
                  {['Photo', 'Reg. No', 'Owner', 'Make/Model', 'Year', 'Value', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {vehicles.map(v => {
                  const thumb = v.photos?.[0];
                  const thumbUrl = thumb
                    ? (thumb.startsWith('http') ? thumb : thumb)
                    : null;
                  return (
                    <tr key={v._id} className="hover:bg-gray-50">
                      <td className="px-4 py-2">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={v.registrationNumber}
                            className="w-14 h-10 object-cover rounded-lg border border-gray-200"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              e.target.nextSibling.style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <div className={`w-14 h-10 rounded-lg bg-gray-100 items-center justify-center ${thumbUrl ? 'hidden' : 'flex'}`}>
                          <TruckIcon className="w-5 h-5 text-gray-300" />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">{v.registrationNumber}</td>
                      <td className="px-4 py-3 text-sm">{v.owner?.firstName} {v.owner?.lastName}</td>
                      <td className="px-4 py-3 text-sm">{v.manufacturer} {v.model}</td>
                      <td className="px-4 py-3 text-sm">{v.year}</td>
                      <td className="px-4 py-3 text-sm">{formatCurrency(v.estimatedValue)}</td>
                      <td className="px-4 py-3"><Badge status={v.verificationStatus} /></td>
                      <td className="px-4 py-3">
                        {v.verificationStatus === 'pending' && (
                          <button onClick={() => { setSelected(v); reset(); }} className="text-sm text-primary-600 hover:underline">Verify</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}

      <Modal isOpen={!!selected} onClose={() => { setSelected(null); reset(); }} title={`Verify Vehicle — ${selected?.registrationNumber}`}>
        {selected && (
          <div className="space-y-4">
            <div className="text-sm grid grid-cols-2 gap-2 bg-gray-50 rounded-lg p-4">
              <div><span className="text-gray-500">Owner:</span> <b>{selected.owner?.firstName} {selected.owner?.lastName}</b></div>
              <div><span className="text-gray-500">Make/Model:</span> <b>{selected.manufacturer} {selected.model}</b></div>
              <div><span className="text-gray-500">Year:</span> <b>{selected.year}</b></div>
              <div><span className="text-gray-500">Engine No:</span> <b>{selected.engineNumber || 'N/A'}</b></div>
              <div><span className="text-gray-500">Chassis No:</span> <b>{selected.chassisNumber || 'N/A'}</b></div>
              <div><span className="text-gray-500">Value:</span> <b>{formatCurrency(selected.estimatedValue)}</b></div>
            </div>
            <form onSubmit={handleSubmit(onVerify)} className="space-y-4">
              <div>
                <label className="label">Verification Decision *</label>
                <select className="input" {...register('status', { required: true })}>
                  <option value="">— Select —</option>
                  <option value="verified">Verified — information is correct</option>
                  <option value="rejected">Rejected — information is incorrect or incomplete</option>
                </select>
              </div>
              <div>
                <label className="label">Notes</label>
                <textarea rows={2} className="input" {...register('notes')} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => { setSelected(null); reset(); }} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Submit</button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ManageVehicles;
