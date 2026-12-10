import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { customerAPI } from '../../api';
import { formatDate, formatCurrency } from '../../utils/helpers';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';

const ManageCustomers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (query) params.search = query;
      const res = await customerAPI.list(params);
      const d = res.data.data;
      setCustomers(d?.customers || []);
      setTotal(d?.total || 0);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [query]);
  useEffect(() => { load(); }, [page, query]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Customer Management <span className="text-base font-normal text-gray-500">({total})</span></h1>

      <form onSubmit={(e) => { e.preventDefault(); setQuery(search); }} className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            className="input pl-9"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary">Search</button>
      </form>

      {loading ? <LoadingSpinner center /> : customers.length === 0 ? (
        <EmptyState title="No customers found" message={query ? `No results for "${query}"` : 'No customers registered yet.'} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['Name', 'Email', 'Phone', 'City', 'National ID', 'Registered'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {customers.map(c => {
                  const u = c.user || {};
                  return (
                    <tr key={c._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium">{u.firstName} {u.lastName}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{u.email}</td>
                      <td className="px-4 py-3 text-sm">{u.phone || '—'}</td>
                      <td className="px-4 py-3 text-sm">{c.address?.city || '—'}</td>
                      <td className="px-4 py-3 text-sm">{c.nationalId || '—'}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{formatDate(u.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}
    </div>
  );
};

export default ManageCustomers;
