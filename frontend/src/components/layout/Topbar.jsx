import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bars3Icon, BellIcon, ChevronDownIcon, ArrowRightOnRectangleIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import useAuthStore from '../../store/authStore';
import { getInitials } from '../../utils/helpers';

const Topbar = ({ onMenuClick }) => {
  const { user, logout } = useAuthStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 sticky top-0 z-10">
      <button onClick={onMenuClick} className="lg:hidden p-1 rounded hover:bg-gray-100">
        <Bars3Icon className="w-6 h-6 text-gray-600" />
      </button>

      <div className="flex-1 lg:pl-0" />

      <div className="flex items-center gap-3">
        <Link to="/notifications" className="relative p-1.5 rounded-lg hover:bg-gray-100">
          <BellIcon className="w-5 h-5 text-gray-600" />
        </Link>

        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-100"
          >
            <div className="w-7 h-7 rounded-full bg-primary-600 flex items-center justify-center text-white text-xs font-bold">
              {getInitials(user?.firstName, user?.lastName)}
            </div>
            <span className="text-sm font-medium text-gray-700 hidden sm:block">{user?.firstName}</span>
            <ChevronDownIcon className="w-4 h-4 text-gray-400 hidden sm:block" />
          </button>

          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute right-0 mt-1 w-44 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                <Link
                  to="/profile"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <UserCircleIcon className="w-4 h-4" /> Profile
                </Link>
                <button
                  onClick={() => { setDropdownOpen(false); logout(); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <ArrowRightOnRectangleIcon className="w-4 h-4" /> Logout
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Topbar;
