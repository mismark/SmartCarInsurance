import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import {
  HomeIcon, TruckIcon, DocumentTextIcon, CurrencyDollarIcon,
  ClipboardDocumentListIcon, ShieldCheckIcon, UserGroupIcon,
  ChartBarIcon, CogIcon, BellIcon, WrenchScrewdriverIcon,
  ClipboardDocumentCheckIcon, BanknotesIcon, MagnifyingGlassIcon,
  IdentificationIcon,
} from '@heroicons/react/24/outline';
import useAuthStore from '../../store/authStore';
import { getRoleLabel } from '../../utils/helpers';

const navByRole = {
  customer: [
    { to: '/dashboard',     icon: HomeIcon,                  label: 'Dashboard' },
    { to: '/vehicles',      icon: TruckIcon,                 label: 'My Vehicles' },
    { to: '/products',      icon: ShieldCheckIcon,           label: 'Get Insured' },
    { to: '/applications',  icon: DocumentTextIcon,          label: 'My Applications' },
    { to: '/policies',      icon: ShieldCheckIcon,           label: 'My Policies' },
    { to: '/claims',        icon: ClipboardDocumentListIcon, label: 'My Claims' },
    { to: '/transactions',  icon: CurrencyDollarIcon,        label: 'Transactions' },
    { to: '/settlements',   icon: BanknotesIcon,             label: 'Settlements' },
    { to: '/identity',      icon: IdentificationIcon,        label: 'Verify Identity' },
    { to: '/notifications', icon: BellIcon,                  label: 'Notifications' },
  ],
  agent: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/customers', icon: UserGroupIcon, label: 'Customers' },
    { to: '/vehicles', icon: TruckIcon, label: 'Vehicles' },
    { to: '/applications', icon: DocumentTextIcon, label: 'Applications' },
    { to: '/policies', icon: ShieldCheckIcon, label: 'Policies' },
  ],
  underwriter: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/applications', icon: DocumentTextIcon, label: 'Applications' },
    { to: '/vehicles', icon: TruckIcon, label: 'Vehicles' },
    { to: '/policies', icon: ShieldCheckIcon, label: 'Policies' },
  ],
  claims_officer: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/claims', icon: ClipboardDocumentListIcon, label: 'Claims' },
    { to: '/decisions', icon: ClipboardDocumentCheckIcon, label: 'Decisions' },
    { to: '/ai-analyses', icon: MagnifyingGlassIcon, label: 'AI Analyses' },
  ],
  assessor: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/claims', icon: ClipboardDocumentListIcon, label: 'Claims' },
    { to: '/assessments', icon: WrenchScrewdriverIcon, label: 'Assessments' },
  ],
  finance_officer: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/payments', icon: CurrencyDollarIcon, label: 'Payments' },
    { to: '/settlements', icon: BanknotesIcon, label: 'Settlements' },
    { to: '/reports', icon: ChartBarIcon, label: 'Reports' },
  ],
  manager: [
    { to: '/dashboard', icon: HomeIcon, label: 'Dashboard' },
    { to: '/claims', icon: ClipboardDocumentListIcon, label: 'Claims' },
    { to: '/reports', icon: ChartBarIcon, label: 'Reports' },
    { to: '/ai-analyses', icon: MagnifyingGlassIcon, label: 'AI Model' },
    { to: '/audit', icon: DocumentTextIcon, label: 'Audit Logs' },
  ],
  admin: [
    { to: '/dashboard',       icon: HomeIcon,                  label: 'Dashboard' },
    { to: '/users',           icon: UserGroupIcon,             label: 'Users' },
    { to: '/customers',       icon: UserGroupIcon,             label: 'Customers' },
    { to: '/vehicles',        icon: TruckIcon,                 label: 'Vehicles' },
    { to: '/products/manage', icon: CogIcon,                   label: 'Products' },
    { to: '/garages',          icon: WrenchScrewdriverIcon,     label: 'Garages' },
    { to: '/identity/manage',  icon: IdentificationIcon,        label: 'Identity Reviews' },
    { to: '/applications',    icon: DocumentTextIcon,          label: 'Applications' },
    { to: '/policies',        icon: ShieldCheckIcon,           label: 'Policies' },
    { to: '/payments',        icon: CurrencyDollarIcon,        label: 'Payments' },
    { to: '/claims',          icon: ClipboardDocumentListIcon, label: 'Claims' },
    { to: '/settlements',     icon: BanknotesIcon,             label: 'Settlements' },
    { to: '/reports',         icon: ChartBarIcon,              label: 'Reports' },
    { to: '/audit',           icon: DocumentTextIcon,          label: 'Audit Logs' },
  ],
};

const Sidebar = ({ open, onClose }) => {
  const user = useAuthStore((s) => s.user);
  const links = navByRole[user?.role] || [];

  return (
    <>
      {/* Mobile overlay */}
      {open && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={onClose} />}

      <aside className={clsx(
        'fixed left-0 top-0 h-full z-30 w-64 bg-white border-r border-gray-200 flex flex-col transition-transform duration-200',
        open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}>
        {/* Logo */}
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary-600 rounded-lg flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-gray-900 leading-none">SmartCar</p>
              <p className="text-xs text-primary-600 font-medium">Insure</p>
            </div>
          </div>
        </div>

        {/* User info */}
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-medium text-gray-800 truncate">{user?.firstName} {user?.lastName}</p>
          <p className="text-xs text-primary-600">{getRoleLabel(user?.role)}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          {links.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) => clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              )}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
