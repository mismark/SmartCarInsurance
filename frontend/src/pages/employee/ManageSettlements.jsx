import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { settlementAPI, claimAPI, garageAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const ManageSettlements = () => {
  const [settlements, setSettlements] = useState([]);
  const [pendingClaims, setPendingClaims] = useState([]);
  const [garages, setGarages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, reset, watch } = useForm({ defaultValues: { recipientType: 'customer' } });
  const recipientType = watch('recipientType');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, cRes, gRes] = await Promise.all([
        settlementAPI.list(),
        claimAPI.list({ status: 'approved' }),
        garageAPI.list().catch(() => ({ data: { data: [] } })),
      ]);
      setSettlements(sRes.data.data?.settlements || []);
      setPendingClaims(cRes.data.data?.claims || []);
      setGarages(gRes.data.data || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const onProcess = async (data) => {
    setSubmitting(true);
    try {
      await settlementAPI.process(data);
      toast.success('Settlement processed successfully!');
      setShowNew(false);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Claim Settlements</h1>
        <button onClick={() => setShowNew(true)} className="btn-primary">Process Settlement</button>
      </div>

      {loading ? <LoadingSpinner center /> : (
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
              <tr>
                {['Reference', 'Claim #', 'Recipient', 'Amount', 'Method', 'Date', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-50">
              {settlements.map(s => (
                <tr key={s._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-mono">{s.transactionReference}</td>
                  <td className="px-4 py-3 text-sm">{s.claim?.claimNumber}</td>
                  <td className="px-4 py-3 text-sm">{s.recipientGarage ? `🔧 ${s.recipientGarage?.name || 'Garage'}` : `${s.recipient?.firstName || ''} ${s.recipient?.lastName || ''}`.trim() || '—'}</td>
                  <td className="px-4 py-3 text-sm font-medium text-green-700">{formatCurrency(s.finalPaymentAmount)}</td>
                  <td className="px-4 py-3 text-sm capitalize">{s.paymentMethod?.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-sm">{formatDate(s.settlementDate)}</td>
                  <td className="px-4 py-3"><Badge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {settlements.length === 0 && <p className="text-center text-sm text-gray-500 py-8">No settlements yet.</p>}
        </div>
      )}

      <Modal isOpen={showNew} onClose={() => { setShowNew(false); reset(); }} title="Process Claim Settlement">
        <form onSubmit={handleSubmit(onProcess)} className="space-y-4">
          <div>
            <label className="label">Approved Claim *</label>
            <select className="input" {...register('claimId', { required: 'Select a claim' })}>
              <option value="">— Select approved claim —</option>
              {pendingClaims.map(c => <option key={c._id} value={c._id}>{c.claimNumber} — {c.customer?.firstName} {c.customer?.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Payment Method *</label>
            <select className="input" {...register('paymentMethod', { required: 'Required' })}>
              <option value="">— Select method —</option>
              {['bank_transfer', 'mobile_money', 'cheque', 'cash'].map(m => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Recipient Type</label>
            <select className="input" {...register('recipientType')}>
              <option value="customer">Customer (direct compensation)</option>
              <option value="garage">Authorized Repair Garage (direct garage payment)</option>
            </select>
          </div>
          {recipientType === 'garage' && (
            <div>
              <label className="label">Authorized Garage *</label>
              <select className="input" {...register('garageId', { required: 'Select a garage' })}>
                <option value="">— Select garage —</option>
                {garages.map(g => (
                  <option key={g._id} value={g._id}>{g.name} — {g.city}{g.isAuthorized ? '' : ' (not authorized)'}</option>
                ))}
              </select>
              {garages.length === 0 && (
                <p className="text-xs text-gray-400 mt-1">No garages available. Ask an administrator to add authorized garages.</p>
              )}
            </div>
          )}
          <div>
            <label className="label">Notes</label>
            <textarea rows={2} className="input" {...register('notes')} />
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800">
            Only process settlements for officially approved claims. Ensure authorization per your financial delegation limits.
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setShowNew(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">{submitting ? 'Processing…' : 'Process Settlement'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManageSettlements;
