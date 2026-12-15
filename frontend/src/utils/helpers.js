import { format, formatDistanceToNow } from 'date-fns';

export const formatDate = (date) => {
  if (!date) return 'N/A';
  return format(new Date(date), 'MMM dd, yyyy');
};

export const formatDateTime = (date) => {
  if (!date) return 'N/A';
  return format(new Date(date), 'MMM dd, yyyy HH:mm');
};

export const timeAgo = (date) => {
  if (!date) return 'N/A';
  return formatDistanceToNow(new Date(date), { addSuffix: true });
};

export const formatCurrency = (amount, currency = 'ETB') =>
  `${currency} ${Number(amount || 0).toLocaleString('en-ET', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const getInitials = (firstName, lastName) =>
  `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase();

export const statusColors = {
  // Claims
  submitted: 'bg-blue-100 text-blue-800',
  under_review: 'bg-yellow-100 text-yellow-800',
  info_requested: 'bg-orange-100 text-orange-800',
  info_submitted: 'bg-purple-100 text-purple-800',
  ai_analyzed: 'bg-indigo-100 text-indigo-800',
  assessment_pending: 'bg-cyan-100 text-cyan-800',
  assessment_done: 'bg-teal-100 text-teal-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  settled: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-gray-100 text-gray-800',
  // Policies
  active: 'bg-green-100 text-green-800',
  expired: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
  suspended: 'bg-orange-100 text-orange-800',
  // Vehicles
  pending: 'bg-yellow-100 text-yellow-800',
  verified: 'bg-green-100 text-green-800',
  // AI risk
  low: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
  // Payments
  verified_payment: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
};

export const getStatusColor = (status) => statusColors[status] || 'bg-gray-100 text-gray-800';

export const ROLES = {
  customer: 'Customer',
  agent: 'Insurance Agent',
  underwriter: 'Underwriter',
  claims_officer: 'Claims Officer',
  assessor: 'Vehicle Assessor',
  finance_officer: 'Finance Officer',
  manager: 'Manager',
  admin: 'Administrator',
};

export const getRoleLabel = (role) => ROLES[role] || role;

/**
 * Shared utility: resolve any stored file path to a usable URL.
 * Works for Cloudinary HTTPS URLs, Render /uploads/ paths, and
 * old Windows absolute paths from pre-Cloudinary uploads.
 */
export const resolveFileUrl = (filePath) => {
  if (!filePath) return null;
  if (filePath.startsWith('http')) return filePath;  // Cloudinary / external URL
  const BACKEND = import.meta.env.VITE_API_URL?.replace('/api', '') || '';
  if (filePath.startsWith('/uploads')) return `${BACKEND}${filePath}`;
  const idx = filePath.indexOf('/uploads/');
  if (idx !== -1) return `${BACKEND}${filePath.substring(idx)}`;
  return `${BACKEND}/uploads/${filePath}`;
};

export const getErrorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'An unexpected error occurred';
