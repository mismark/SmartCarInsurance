import { InboxIcon } from '@heroicons/react/24/outline';

const EmptyState = ({ title = 'Nothing here yet', message, action }) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <InboxIcon className="w-12 h-12 text-gray-300 mb-3" />
    <p className="font-medium text-gray-700">{title}</p>
    {message && <p className="text-sm text-gray-500 mt-1">{message}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
