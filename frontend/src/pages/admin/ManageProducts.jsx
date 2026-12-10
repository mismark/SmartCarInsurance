import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon } from '@heroicons/react/24/outline';
import { productAPI } from '../../api';
import { formatCurrency, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const ManageProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const load = async () => {
    try {
      const res = await productAPI.list();
      setProducts(res.data.data || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const onCreate = async (data) => {
    try {
      await productAPI.create(data);
      toast.success('Product created!');
      setShowCreate(false);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const toggleActive = async (id) => {
    try {
      await productAPI.toggle(id);
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Insurance Products</h1>
        <button onClick={() => { setShowCreate(true); reset(); }} className="btn-primary flex items-center gap-2">
          <PlusIcon className="w-4 h-4" /> New Product
        </button>
      </div>

      {loading ? <LoadingSpinner center /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map(p => (
            <div key={p._id} className="card">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-xs text-primary-600 capitalize">{p.type.replace('_', ' ')}</p>
                </div>
                <div className="text-right">
                  <Badge status={p.isActive ? 'active' : 'expired'} label={p.isActive ? 'Active' : 'Inactive'} />
                  <p className="text-sm font-bold mt-1">{p.baseRate}%</p>
                  <p className="text-xs text-gray-400">base rate</p>
                </div>
              </div>
              <p className="text-sm text-gray-600">{p.description}</p>
              <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                <div className="bg-gray-50 rounded-lg p-2 text-center"><b>{formatCurrency(p.minPremium)}</b><p className="text-gray-400">min premium</p></div>
                <div className="bg-gray-50 rounded-lg p-2 text-center"><b>{p.deductibleRate}%</b><p className="text-gray-400">deductible</p></div>
                <div className="bg-gray-50 rounded-lg p-2 text-center"><b>{p.validityPeriod}d</b><p className="text-gray-400">validity</p></div>
              </div>
              <button onClick={() => toggleActive(p._id)} className={`w-full mt-4 text-sm ${p.isActive ? 'text-red-600 hover:underline' : 'text-green-600 hover:underline'}`}>
                {p.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={showCreate} onClose={() => { setShowCreate(false); reset(); }} title="Create Insurance Product" maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="label">Product Name *</label>
              <input className="input" placeholder="e.g. Comprehensive Motor Insurance" {...register('name', { required: 'Required' })} />
            </div>
            <div>
              <label className="label">Type *</label>
              <select className="input" {...register('type', { required: 'Required' })}>
                <option value="third_party">Third Party</option>
                <option value="comprehensive">Comprehensive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea rows={2} className="input" {...register('description')} />
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="label">Base Rate (%)</label>
              <input type="number" step="0.1" className="input" {...register('baseRate', { required: true, min: 0 })} />
            </div>
            <div>
              <label className="label">Min Premium</label>
              <input type="number" className="input" {...register('minPremium', { min: 0 })} />
            </div>
            <div>
              <label className="label">Deductible (%)</label>
              <input type="number" step="0.1" className="input" {...register('deductibleRate', { min: 0 })} />
            </div>
            <div>
              <label className="label">Min Deductible</label>
              <input type="number" className="input" {...register('minDeductible', { min: 0 })} />
            </div>
          </div>
          <div>
            <label className="label">Validity Period (days)</label>
            <input type="number" className="input" defaultValue={365} {...register('validityPeriod', { min: 1 })} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setShowCreate(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Create Product</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManageProducts;
