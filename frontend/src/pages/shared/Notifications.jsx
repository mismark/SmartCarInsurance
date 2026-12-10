import { useState, useEffect } from 'react';
import { BellIcon, CheckIcon } from '@heroicons/react/24/outline';
import { notificationAPI } from '../../api';
import { timeAgo } from '../../utils/helpers';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const res = await notificationAPI.list(filter === 'unread' ? { isRead: false } : {});
      setNotifications(res.data.data?.notifications || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filter]);

  const markAllRead = async () => {
    await notificationAPI.markAllRead();
    load();
  };

  const markRead = async (id) => {
    await notificationAPI.markRead(id);
    setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <button onClick={markAllRead} className="btn-secondary text-sm flex items-center gap-1">
          <CheckIcon className="w-4 h-4" /> Mark all read
        </button>
      </div>

      <div className="flex gap-2">
        {['all', 'unread'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${filter === f ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}>
            {f === 'all' ? 'All' : 'Unread'}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner center /> : notifications.length === 0 ? (
        <EmptyState title="No notifications" message="You're all caught up!" />
      ) : (
        <div className="space-y-2">
          {notifications.map(n => (
            <div key={n._id} className={`card p-4 flex items-start gap-3 ${!n.isRead ? 'border-l-4 border-l-primary-500' : ''}`}>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${n.isRead ? 'bg-gray-100' : 'bg-primary-100'}`}>
                <BellIcon className={`w-5 h-5 ${n.isRead ? 'text-gray-400' : 'text-primary-600'}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm ${n.isRead ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}>{n.title}</p>
                  <span className="text-xs text-gray-400 flex-shrink-0">{timeAgo(n.createdAt)}</span>
                </div>
                <p className="text-sm text-gray-600 mt-0.5">{n.message}</p>
              </div>
              {!n.isRead && (
                <button onClick={() => markRead(n._id)} className="text-xs text-primary-600 hover:underline flex-shrink-0">Mark read</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
