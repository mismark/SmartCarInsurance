import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon, TruckIcon } from '@heroicons/react/24/outline';
import { vehicleAPI } from '../../api';
import { formatDate, getStatusColor, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const VEHICLE_TYPES = ['sedan','suv','pickup','minibus','bus','truck','motorcycle','other'];

const Vehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await vehicleAPI.my();
      setVehicles(res.data.data || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(data).forEach(([k, v]) => { if (v !== undefined && v !== '') fd.append(k, v); });
      if (data.photos?.[0]) Array.from(data.photos).forEach(f => fd.append('photos', f));
      await vehicleAPI.register(fd);
      toast.success('Vehicle registered!');
      setShowModal(false);
      reset();
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Vehicles</h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <PlusIcon className="w-4 h-4" /> Register Vehicle
        </button>
      </div>

      {loading ? <LoadingSpinner center /> : vehicles.length === 0 ? (
        <EmptyState
          title="No vehicles registered"
          message="Register your vehicle to get insurance coverage."
          action={<button onClick={() => setShowModal(true)} className="btn-primary">Register Vehicle</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map(v => (
            <div key={v._id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <TruckIcon className="w-5 h-5 text-blue-600" />
                </div>
                <Badge status={v.verificationStatus} />
              </div>
              <h3 className="font-semibold">{v.manufacturer} {v.model}</h3>
              <p className="text-sm text-gray-500">{v.registrationNumber} • {v.year}</p>
              <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2 text-xs text-gray-600">
                <span><b>Type:</b> {v.vehicleType}</span>
                <span><b>Color:</b> {v.color || 'N/A'}</span>
                <span><b>Value:</b> ETB {Number(v.estimatedValue).toLocaleString()}</span>
                <span><b>Registered:</b> {formatDate(v.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => { setShowModal(false); reset(); }} title="Register New Vehicle">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Registration No.</label>
              <input className="input" placeholder="AA-12345" {...register('registrationNumber', { required: 'Required' })} />
              {errors.registrationNumber && <p className="text-xs text-red-500">{errors.registrationNumber.message}</p>}
            </div>
            <div>
              <label className="label">Vehicle Type</label>
              <select className="input" {...register('vehicleType', { required: 'Required' })}>
                <option value="">Select type</option>
                {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Manufacturer</label>
              <input className="input" placeholder="Toyota" {...register('manufacturer', { required: 'Required' })} />
            </div>
            <div>
              <label className="label">Model</label>
              <input className="input" placeholder="Corolla" {...register('model', { required: 'Required' })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Year</label>
              <input type="number" className="input" placeholder="2020" {...register('year', { required: 'Required', min: 1900, max: new Date().getFullYear() + 1 })} />
            </div>
            <div>
              <label className="label">Color</label>
              <input className="input" placeholder="White" {...register('color')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Engine No.</label>
              <input className="input" {...register('engineNumber')} />
            </div>
            <div>
              <label className="label">Chassis No.</label>
              <input className="input" {...register('chassisNumber')} />
            </div>
          </div>
          <div>
            <label className="label">Estimated Market Value (ETB)</label>
            <input type="number" className="input" placeholder="1200000" {...register('estimatedValue', { required: 'Required', min: 1 })} />
          </div>
          <div>
            <label className="label">Fuel Type</label>
            <select className="input" {...register('fuelType')}>
              <option value="">Select fuel type</option>
              {['petrol','diesel','electric','hybrid','other'].map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Vehicle Photos</label>
            <input type="file" accept="image/*" multiple className="input" {...register('photos')} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => { setShowModal(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">{submitting ? 'Registering…' : 'Register Vehicle'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Vehicles;
