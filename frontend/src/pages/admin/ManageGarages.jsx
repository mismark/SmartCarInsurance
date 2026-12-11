import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { garageAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';

const ManageGarages = () => {
  const [garages, setGarages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'create' | garage object
  const [deleting, setDeleting] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await garageAPI.list();
      setGarages(res.data.data || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { reset(); setModal('create'); };
  const openEdit = (g) => {
    setModal(g);
    setValue('name', g.name);
    setValue('address', g.address);
    setValue('city', g.city || '');
    setValue('phone', g.phone || '');
    setValue('email', g.email || '');
    setValue('contactPerson', g.contactPerson || '');
    setValue('specializations', (g.specializations || []).join(', '));
    setValue('isAuthorized', g.isAuthorized !== false);
  };

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        specializations: data.specializations
          ? data.specializations.split(',').map(s => s.trim()).filter(Boolean)
          : [],
        isAuthorized: data.isAuthorized === true || data.isAuthorized === 'true',
      };
      if (modal === 'create') {
        await garageAPI.create(payload);
        toast.success('Garage created');
      } else {
        await garageAPI.update(modal._id, payload);
        toast.success('Garage updated');
      }
      setModal(null);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setSubmitting(false); }
  };

  const confirmDelete = async () => {
    try {
      await garageAPI.delete(deleting._id);
      toast.success('Garage removed');
      setDeleting(null);
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Authorized Garages</h1>
          <p className="text-sm text-gray-500">Manage repair garages eligible to receive settlement payments (FR-083).</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <PlusIcon className="w-4 h-4" /> Add Garage
        </button>
      </div>

      {loading ? <LoadingSpinner center /> : garages.length === 0 ? (
        <EmptyState
          title="No garages yet"
          message="Add authorized repair garages that can receive direct claim settlement payments."
          action={<button onClick={openCreate} className="btn-primary">Add First Garage</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {garages.map(g => (
            <div key={g._id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate">{g.name}</h3>
                  <p className="text-sm text-gray-500">{g.city || g.address}</p>
                </div>
                <span className={`badge ml-2 flex-shrink-0 ${g.isAuthorized ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {g.isAuthorized ? 'Authorized' : 'Unauthorized'}
                </span>
              </div>
              <div className="mt-3 space-y-1 text-xs text-gray-600">
                {g.contactPerson && <p>Contact: {g.contactPerson}</p>}
                {g.phone && <p>Phone: {g.phone}</p>}
                {g.email && <p>Email: {g.email}</p>}
                {g.specializations?.length > 0 && (
                  <p>Specializations: {g.specializations.join(', ')}</p>
                )}
              </div>
              <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
                <button onClick={() => openEdit(g)} className="btn-secondary text-xs flex items-center gap-1 flex-1 justify-center">
                  <PencilIcon className="w-3 h-3" /> Edit
                </button>
                <button onClick={() => setDeleting(g)} className="btn-danger text-xs flex items-center gap-1 flex-1 justify-center">
                  <TrashIcon className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={!!modal}
        onClose={() => { setModal(null); reset(); }}
        title={modal === 'create' ? 'Add Authorized Garage' : `Edit — ${modal?.name || ''}`}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label">Garage Name *</label>
            <input className="input" placeholder="e.g. Addis Auto Service Center" {...register('name', { required: 'Name is required' })} />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Address *</label>
              <input className="input" placeholder="e.g. Bole Sub-City" {...register('address', { required: 'Address is required' })} />
            </div>
            <div>
              <label className="label">City</label>
              <input className="input" placeholder="e.g. Addis Ababa" {...register('city')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Phone</label>
              <input className="input" placeholder="+251116123456" {...register('phone')} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" {...register('email')} />
            </div>
          </div>
          <div>
            <label className="label">Contact Person</label>
            <input className="input" {...register('contactPerson')} />
          </div>
          <div>
            <label className="label">Specializations <span className="text-gray-400 font-normal">(comma-separated)</span></label>
            <input className="input" placeholder="Body Repair, Painting, Engine" {...register('specializations')} />
          </div>
          <div className="flex items-center gap-3">
            <input type="checkbox" id="isAuthorized" className="rounded" defaultChecked {...register('isAuthorized')} />
            <label htmlFor="isAuthorized" className="text-sm font-medium">Authorized to receive settlement payments</label>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => { setModal(null); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? 'Saving…' : modal === 'create' ? 'Add Garage' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} title="Remove Garage">
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            Remove <strong>{deleting?.name}</strong>? This garage will no longer be available for direct settlement payments.
          </p>
          <div className="flex gap-3">
            <button onClick={() => setDeleting(null)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={confirmDelete} className="btn-danger flex-1">Remove</button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ManageGarages;
