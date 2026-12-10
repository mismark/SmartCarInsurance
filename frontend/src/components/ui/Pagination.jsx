import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

const Pagination = ({ page, pages, onPage }) => {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between mt-4 text-sm">
      <span className="text-gray-500">Page {page} of {pages}</span>
      <div className="flex gap-1">
        <button onClick={() => onPage(page - 1)} disabled={page <= 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-40">
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
        {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map((p) => (
          <button key={p} onClick={() => onPage(p)} className={`w-8 h-8 rounded text-xs font-medium ${p === page ? 'bg-primary-600 text-white' : 'hover:bg-gray-100 text-gray-700'}`}>{p}</button>
        ))}
        <button onClick={() => onPage(page + 1)} disabled={page >= pages} className="p-1 rounded hover:bg-gray-100 disabled:opacity-40">
          <ChevronRightIcon className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
