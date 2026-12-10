import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { claimAPI, vehicleAPI, policyAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';

const SubmitClaim = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [policies, setPolicies] = useState([]);
  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: { policyId: params.get('policyId') || '' },
  });

  const selectedVehicle = watch('vehicleId');

  useEffect(() => {
    vehicleAPI.my().then(r => setVehicles(r.data.data || [])).catch(console.error);
    policyAPI.list({ status: 'active' }).then(r => setPolicies(r.data.data?.policies || [])).catch(console.error);
  }, []);

  // Filter policies by selected vehicle
  const filteredPolicies = selectedVehicle
    ? policies.filter(p => p.vehicle?._id === selectedVehicle || p.vehicle === selectedVehicle)
    : policies;

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && k !== 'documents') fd.append(k, v);
      });
      if (data.documents?.[0]) {
        Array.from(data.documents).forEach(f => fd.append('documents', f));
      }
      const res = await claimAPI.submit(fd);
      toast.success(`Claim ${res.data.data.claimNumber} submitted successfully!`);
      navigate(`/claims/${res.data.data._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Submit Insurance Claim</h1>
        <p className="text-gray-500">Provide details about the accident and damage.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5">
        <h2 className="font-semibold text-gray-700 border-b pb-2">1. Policy & Vehicle</h2>

        <div>
          <label className="label">Select Vehicle *</label>
          <select className="input" {...register('vehicleId', { required: 'Select a vehicle' })}>
            <option value="">— Choose vehicle —</option>
            {vehicles.map(v => <option key={v._id} value={v._id}>{v.registrationNumber} — {v.manufacturer} {v.model}</option>)}
          </select>
          {errors.vehicleId && <p className="text-xs text-red-500 mt-1">{errors.vehicleId.message}</p>}
        </div>

        <div>
          <label className="label">Select Policy *</label>
          <select className="input" {...register('policyId', { required: 'Select a policy' })}>
            <option value="">— Choose policy —</option>
            {filteredPolicies.map(p => <option key={p._id} value={p._id}>{p.policyNumber} — {p.product?.name}</option>)}
          </select>
          {errors.policyId && <p className="text-xs text-red-500 mt-1">{errors.policyId.message}</p>}
        </div>

        <h2 className="font-semibold text-gray-700 border-b pb-2">2. Accident Details</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Accident Date *</label>
            <input type="date" className="input" {...register('accidentDate', { required: 'Required' })} />
            {errors.accidentDate && <p className="text-xs text-red-500 mt-1">{errors.accidentDate.message}</p>}
          </div>
          <div>
            <label className="label">Time of Accident</label>
            <input type="time" className="input" {...register('accidentTime')} />
          </div>
        </div>

        <div>
          <label className="label">Location of Accident *</label>
          <input className="input" placeholder="e.g. Bole Road, near Edna Mall, Addis Ababa" {...register('accidentLocation', { required: 'Required' })} />
        </div>

        <div>
          <label className="label">Description *</label>
          <textarea rows={4} className="input" placeholder="Describe what happened in detail…" {...register('accidentDescription', { required: 'Required', minLength: { value: 20, message: 'Please provide more detail (min 20 chars)' } })} />
          {errors.accidentDescription && <p className="text-xs text-red-500 mt-1">{errors.accidentDescription.message}</p>}
        </div>

        <div>
          <label className="label">Estimated Damage Amount (ETB)</label>
          <input type="number" className="input" {...register('estimatedDamageAmount', { min: 0 })} />
        </div>

        <div>
          <label className="label">Police Report Number</label>
          <input className="input" placeholder="Optional" {...register('policeReportNumber')} />
        </div>

        <div className="flex items-center gap-3">
          <input type="checkbox" id="thirdParty" className="rounded" {...register('thirdPartyInvolved')} />
          <label htmlFor="thirdParty" className="text-sm font-medium">Third party was involved in the accident</label>
        </div>

        <h2 className="font-semibold text-gray-700 border-b pb-2">3. Supporting Documents</h2>

        <div>
          <label className="label">Upload accident photos and documents</label>
          <input type="file" multiple accept="image/*,.pdf" className="input" {...register('documents')} />
          <p className="text-xs text-gray-400 mt-1">You can upload photos, police reports, repair estimates, etc.</p>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => navigate('/claims')} className="btn-secondary flex-1">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Submitting…' : 'Submit Claim'}</button>
        </div>
      </form>
    </div>
  );
};

export default SubmitClaim;
