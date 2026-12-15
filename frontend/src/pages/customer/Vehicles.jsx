import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon, TruckIcon, ChevronLeftIcon, ChevronRightIcon, XMarkIcon, PhotoIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import { vehicleAPI } from '../../api';
import { formatDate, formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const VEHICLE_TYPES = ['sedan', 'suv', 'pickup', 'minibus', 'bus', 'truck', 'motorcycle', 'other'];
const FUEL_TYPES = ['petrol', 'diesel', 'electric', 'hybrid', 'other'];

// Resolve a stored photo path to a displayable URL
const photoUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  // Strip everything before /uploads/ and use the proxy
  const idx = path.indexOf('/uploads/');
  if (idx !== -1) return path.substring(idx);
  return `/uploads/${path}`;
};

// Full-screen photo lightbox
const Lightbox = ({ photos, startIndex, onClose }) => {
  const [idx, setIdx] = useState(startIndex || 0);
  if (!photos?.length) return null;
  const prev = () => setIdx((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setIdx((i) => (i + 1) % photos.length);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={onClose}>
      <button onClick={onClose} className="absolute top-4 right-4 text-white hover:text-gray-300">
        <XMarkIcon className="w-8 h-8" />
      </button>
      <button onClick={(e) => { e.stopPropagation(); prev(); }} className="absolute left-4 text-white hover:text-gray-300">
        <ChevronLeftIcon className="w-10 h-10" />
      </button>
      <img
        src={photoUrl(photos[idx])}
        alt={`Photo ${idx + 1}`}
        className="max-h-[85vh] max-w-[85vw] rounded-xl object-contain"
        onClick={(e) => e.stopPropagation()}
        onError={(e) => { e.target.src = '/placeholder-car.png'; }}
      />
      <button onClick={(e) => { e.stopPropagation(); next(); }} className="absolute right-4 text-white hover:text-gray-300">
        <ChevronRightIcon className="w-10 h-10" />
      </button>
      <p className="absolute bottom-4 text-white text-sm">{idx + 1} / {photos.length}</p>
    </div>
  );
};

// Single vehicle card
const VehicleCard = ({ v, onAddPhotos }) => {
  const [lightbox, setLightbox] = useState(null);
  const photos = v.photos?.filter(Boolean) || [];

  return (
    <div className="card hover:shadow-lg transition-shadow flex flex-col">
      {/* Photo section */}
      {photos.length > 0 ? (
        <div className="relative -mx-6 -mt-6 mb-4 rounded-t-xl overflow-hidden h-48 bg-gray-100">
          <img
            src={photoUrl(photos[0])}
            alt={`${v.manufacturer} ${v.model}`}
            className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-200"
            onClick={() => setLightbox(0)}
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
          {/* Fallback if image fails */}
          <div className="absolute inset-0 items-center justify-center bg-gray-100 hidden">
            <TruckIcon className="w-16 h-16 text-gray-300" />
          </div>
          {photos.length > 1 && (
            <div className="absolute bottom-2 right-2 flex gap-1">
              {photos.slice(1, 4).map((p, i) => (
                <img
                  key={i}
                  src={photoUrl(p)}
                  alt={`photo ${i + 2}`}
                  className="w-12 h-12 rounded object-cover border-2 border-white cursor-pointer opacity-80 hover:opacity-100"
                  onClick={() => setLightbox(i + 1)}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ))}
              {photos.length > 4 && (
                <div
                  className="w-12 h-12 rounded bg-black/60 border-2 border-white flex items-center justify-center cursor-pointer text-white text-xs font-bold"
                  onClick={() => setLightbox(0)}
                >
                  +{photos.length - 4}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="-mx-6 -mt-6 mb-4 rounded-t-xl h-36 bg-gradient-to-br from-blue-50 to-blue-100 flex flex-col items-center justify-center">
          <TruckIcon className="w-14 h-14 text-blue-300" />
          <p className="text-xs text-blue-400 mt-1 flex items-center gap-1">
            <PhotoIcon className="w-3 h-3" /> No photos uploaded
          </p>
        </div>
      )}

      {/* Header: name + status */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h3 className="font-bold text-lg leading-tight">{v.manufacturer} {v.model}</h3>
          <p className="text-sm text-gray-500">{v.year} • {v.color || 'Color not specified'}</p>
        </div>
        <Badge status={v.verificationStatus} />
      </div>

      {/* Registration plate */}
      <div className="flex items-center gap-2 mb-3">
        <span className="font-mono text-sm bg-yellow-50 border border-yellow-300 text-yellow-800 px-3 py-1 rounded-lg font-bold tracking-widest">
          {v.registrationNumber}
        </span>
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-gray-600 border-t border-gray-100 pt-3 flex-1">
        <Detail label="Type" value={v.vehicleType?.replace(/_/g, ' ')} />
        <Detail label="Fuel" value={v.fuelType || '—'} />
        <Detail label="Engine No." value={v.engineNumber || '—'} />
        <Detail label="Chassis No." value={v.chassisNumber || '—'} />
        <Detail label="Seats" value={v.seatingCapacity || '—'} />
        <Detail label="Registered" value={formatDate(v.createdAt)} />
        <div className="col-span-2">
          <Detail label="Market Value" value={formatCurrency(v.estimatedValue)} highlight />
        </div>
      </div>

      {/* Verification notes */}
      {v.verificationStatus === 'rejected' && v.verificationNotes && (
        <div className="mt-3 p-2 bg-red-50 rounded-lg text-xs text-red-700">
          <b>Rejection note:</b> {v.verificationNotes}
        </div>
      )}
      {v.verificationStatus === 'pending' && (
        <div className="mt-3 p-2 bg-yellow-50 rounded-lg text-xs text-yellow-700">
          Awaiting verification by an agent or underwriter.
        </div>
      )}

      {/* Photo count + upload */}
      <div className="mt-3 flex items-center gap-3">
        {photos.length > 0 && (
          <button
            onClick={() => setLightbox(0)}
            className="text-xs text-primary-600 hover:underline flex items-center gap-1"
          >
            <PhotoIcon className="w-4 h-4" /> View all {photos.length} photo{photos.length !== 1 ? 's' : ''}
          </button>
        )}
        {onAddPhotos && (
          <button
            onClick={() => onAddPhotos(v)}
            className="text-xs text-gray-500 hover:text-primary-600 flex items-center gap-1 ml-auto"
          >
            <ArrowUpTrayIcon className="w-4 h-4" />
            {photos.length === 0 ? 'Add Photos' : 'More Photos'}
          </button>
        )}
      </div>

      {/* Lightbox */}
      {lightbox !== null && (
        <Lightbox photos={photos} startIndex={lightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
};

const Detail = ({ label, value, highlight }) => (
  <div>
    <span className="text-gray-400">{label}: </span>
    <span className={highlight ? 'font-semibold text-gray-800' : 'text-gray-700'}>{value}</span>
  </div>
);

// Main Vehicles page
const Vehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [photoModal, setPhotoModal] = useState(null); // vehicle to add photos to
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const photoInputRef = useRef(null);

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
      Object.entries(data).forEach(([k, v]) => {
        if (k !== 'photos' && v !== undefined && v !== '') fd.append(k, v);
      });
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

  const onUploadPhotos = async (vehicleId, files) => {
    if (!files?.length) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append('photos', f));
      // Re-use the update endpoint — send existing data plus new photos
      await vehicleAPI.addPhotos(vehicleId, fd);
      toast.success(`${files.length} photo${files.length > 1 ? 's' : ''} uploaded!`);
      setPhotoModal(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setUploadingPhoto(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Vehicles</h1>
          <p className="text-sm text-gray-500">{vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} registered</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <PlusIcon className="w-4 h-4" /> Register Vehicle
        </button>
      </div>

      {loading ? (
        <LoadingSpinner center />
      ) : vehicles.length === 0 ? (
        <EmptyState
          title="No vehicles registered"
          message="Register your vehicle to get insurance coverage."
          action={<button onClick={() => setShowModal(true)} className="btn-primary">Register Vehicle</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {vehicles.map(v => <VehicleCard key={v._id} v={v} onAddPhotos={setPhotoModal} />)}
        </div>
      )}

      {/* Register vehicle modal */}
      <Modal isOpen={showModal} onClose={() => { setShowModal(false); reset(); }} title="Register New Vehicle" maxWidth="max-w-xl">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Registration No. *</label>
              <input className="input uppercase" placeholder="AA-12345" {...register('registrationNumber', { required: 'Required' })} />
              {errors.registrationNumber && <p className="text-xs text-red-500">{errors.registrationNumber.message}</p>}
            </div>
            <div>
              <label className="label">Vehicle Type *</label>
              <select className="input" {...register('vehicleType', { required: 'Required' })}>
                <option value="">Select type</option>
                {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
              {errors.vehicleType && <p className="text-xs text-red-500">{errors.vehicleType.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Manufacturer *</label>
              <input className="input" placeholder="Toyota" {...register('manufacturer', { required: 'Required' })} />
            </div>
            <div>
              <label className="label">Model *</label>
              <input className="input" placeholder="Corolla" {...register('model', { required: 'Required' })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Year *</label>
              <input type="number" className="input" placeholder="2020" {...register('year', { required: 'Required', min: 1900, max: new Date().getFullYear() + 1 })} />
            </div>
            <div>
              <label className="label">Color</label>
              <input className="input" placeholder="White" {...register('color')} />
            </div>
            <div>
              <label className="label">Seats</label>
              <input type="number" className="input" placeholder="5" {...register('seatingCapacity', { min: 1, max: 100 })} />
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Fuel Type</label>
              <select className="input" {...register('fuelType')}>
                <option value="">Select fuel type</option>
                {FUEL_TYPES.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Estimated Market Value (ETB) *</label>
              <input type="number" className="input" placeholder="1200000" {...register('estimatedValue', { required: 'Required', min: 1 })} />
              {errors.estimatedValue && <p className="text-xs text-red-500">{errors.estimatedValue.message}</p>}
            </div>
          </div>

          <div>
            <label className="label">Vehicle Photos <span className="text-gray-400 font-normal">(up to 5 images)</span></label>
            <input type="file" accept="image/*" multiple className="input" {...register('photos')} />
            <p className="text-xs text-gray-400 mt-1">JPG, PNG or GIF. Photos will be visible on your vehicle card.</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => { setShowModal(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? 'Registering…' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add photos to existing vehicle modal */}
      {photoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPhotoModal(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-semibold">
              Add Photos — {photoModal.registrationNumber}
            </h2>
            <p className="text-sm text-gray-500">
              Upload clear photos of your vehicle. They are stored permanently on Cloudinary.
            </p>
            <input
              type="file"
              accept="image/jpeg,image/png"
              multiple
              className="input"
              onChange={e => {
                const files = e.target.files;
                if (files?.length) onUploadPhotos(photoModal._id, files);
              }}
              disabled={uploadingPhoto}
            />
            {uploadingPhoto && (
              <p className="text-sm text-primary-600 flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-primary-400 border-t-primary-700 rounded-full animate-spin inline-block" />
                Uploading to Cloudinary…
              </p>
            )}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="btn-secondary flex-1"
                disabled={uploadingPhoto}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Vehicles;
