import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon } from '@heroicons/react/24/outline';
import { userAPI } from '../../api';
import { formatDate, getRoleLabel, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

const ROLES = ['customer','agent','underwriter','claims_officer','assessor','finance_officer','manager','admin'];

const ManageUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [roleFilter, setRoleFilter] = useState('');
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (roleFilter) params.role = roleFilter;
      const res = await userAPI.list(params);
      const d = res.data.data;
      setUsers(d?.users || []);
      setTotal(d?.total || 0);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [roleFilter]);
  useEffect(() => { load(); }, [page, roleFilter]);

  const onCreate = async (data) => {
    try {
      await userAPI.create(data);
      toast.success('User created!');
      setShowCreate(false);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const toggleStatus = async (id) => {
    try {
      const res = await userAPI.toggleStatus(id);
      toast.success(res.data.message);
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">User Management <span className="text-base font-normal text-gray-500">({total})</span></h1>
        <button onClick={() => { setShowCreate(true); reset(); }} className="btn-primary flex items-center gap-2">
          <PlusIcon className="w-4 h-4" /> Create User
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setRoleFilter('')} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${!roleFilter ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>All</button>
        {ROLES.map(r => (
          <button key={r} onClick={() => setRoleFilter(r)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${roleFilter === r ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>
            {getRoleLabel(r)}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['Name', 'Email', 'Role', 'Status', 'Created', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {users.map(u => (
                  <tr key={u._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{u.firstName} {u.lastName}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{u.email}</td>
                    <td className="px-4 py-3 text-sm">{getRoleLabel(u.role)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${u.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{u.isActive ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => toggleStatus(u._id)} className={`text-sm ${u.isActive ? 'text-red-600' : 'text-green-600'} hover:underline`}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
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

      <Modal isOpen={showCreate} onClose={() => { setShowCreate(false); reset(); }} title="Create New User">
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">First Name *</label>
              <input className="input" {...register('firstName', { required: 'Required' })} />
              {errors.firstName && <p className="text-xs text-red-500">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="label">Last Name *</label>
              <input className="input" {...register('lastName', { required: 'Required' })} />
            </div>
          </div>
          <div>
            <label className="label">Email *</label>
            <input type="email" className="input" {...register('email', { required: 'Required' })} />
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input" {...register('phone')} />
          </div>
          <div>
            <label className="label">Role *</label>
            <select className="input" {...register('role', { required: 'Required' })}>
              <option value="">— Select role —</option>
              {ROLES.map(r => <option key={r} value={r}>{getRoleLabel(r)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Temporary Password *</label>
            <input type="password" className="input" {...register('password', { required: 'Required', minLength: 6 })} />
          </div>
          <div>
            <label className="label">
              Financial Approval Limit (ETB)
              <span className="text-gray-400 font-normal ml-1">— Finance Officers only. 0 = no limit set.</span>
            </label>
            <input type="number" min="0" className="input" defaultValue={0} {...register('approvalLimit', { min: 0 })} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => { setShowCreate(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManageUsers;
