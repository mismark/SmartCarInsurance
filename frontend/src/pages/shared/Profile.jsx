import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import { authAPI, customerAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import { getRoleLabel } from '../../utils/helpers';

const Profile = () => {
  const { user, updateUser } = useAuthStore();
  const [changingPw, setChangingPw] = useState(false);
  const { register, handleSubmit } = useForm({ defaultValues: { firstName: user?.firstName, lastName: user?.lastName, phone: user?.phone } });
  const pwForm = useForm();

  const onSubmit = async (data) => {
    try {
      const res = await authAPI.updateProfile(data);
      updateUser(res.data.data);
      toast.success('Profile updated!');
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const onChangePw = async (data) => {
    if (data.newPassword !== data.confirm) { toast.error('Passwords do not match'); return; }
    setChangingPw(true);
    try {
      await authAPI.changePassword({ currentPassword: data.currentPassword, newPassword: data.newPassword });
      toast.success('Password changed!');
      pwForm.reset();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setChangingPw(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>

      <div className="card">
        <h2 className="font-semibold mb-4">Personal Information</h2>
        <div className="mb-4 p-3 bg-primary-50 rounded-lg">
          <p className="font-medium">{user?.email}</p>
          <p className="text-sm text-primary-700">{getRoleLabel(user?.role)}</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">First name</label>
              <input className="input" {...register('firstName')} />
            </div>
            <div>
              <label className="label">Last name</label>
              <input className="input" {...register('lastName')} />
            </div>
          </div>
          <div>
            <label className="label">Phone number</label>
            <input className="input" {...register('phone')} />
          </div>
          <button type="submit" className="btn-primary">Save Changes</button>
        </form>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-4">Change Password</h2>
        <form onSubmit={pwForm.handleSubmit(onChangePw)} className="space-y-4">
          <div>
            <label className="label">Current password</label>
            <input type="password" className="input" {...pwForm.register('currentPassword', { required: true })} />
          </div>
          <div>
            <label className="label">New password</label>
            <input type="password" className="input" {...pwForm.register('newPassword', { required: true, minLength: 6 })} />
          </div>
          <div>
            <label className="label">Confirm new password</label>
            <input type="password" className="input" {...pwForm.register('confirm', { required: true })} />
          </div>
          <button type="submit" disabled={changingPw} className="btn-primary">{changingPw ? 'Changing…' : 'Change Password'}</button>
        </form>
      </div>

      {user?.role === 'customer' && <CustomerProfileInfo />}
    </div>
  );
};

const CustomerProfileInfo = () => {
  const { register, handleSubmit } = useForm();
  const onSubmit = async (data) => {
    try {
      await customerAPI.updateMe(data);
      toast.success('Additional profile info saved!');
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="card">
      <h2 className="font-semibold mb-4">Additional Information</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">National ID</label>
            <input className="input" {...register('nationalId')} />
          </div>
          <div>
            <label className="label">Date of birth</label>
            <input type="date" className="input" {...register('dateOfBirth')} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">City</label>
            <input className="input" placeholder="Addis Ababa" {...register('city')} />
          </div>
          <div>
            <label className="label">Region</label>
            <input className="input" placeholder="Addis Ababa" {...register('region')} />
          </div>
        </div>
        <div>
          <label className="label">Occupation</label>
          <input className="input" {...register('occupation')} />
        </div>
        <button type="submit" className="btn-primary">Save Info</button>
      </form>
    </div>
  );
};

export default Profile;
