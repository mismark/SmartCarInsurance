import { useState, useEffect } from 'react';
import { auditAPI } from '../../api';
import { formatDateTime, getRoleLabel } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Pagination from '../../components/ui/Pagination';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState('');
  const [resource, setResource] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 30 };
      if (action) params.action = action;
      if (resource) params.resource = resource;
      const res = await auditAPI.list(params);
      const d = res.data.data;
      setLogs(d?.logs || []);
      setTotal(d?.total || 0);
      setPages(d?.pages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { setPage(1); }, [action, resource]);
  useEffect(() => { load(); }, [page, action, resource]);

  const RESOURCES = ['', 'User', 'Vehicle', 'Policy', 'Claim', 'Payment', 'Settlement', 'Application', 'Assessment'];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Audit Logs</h1>
        <p className="text-sm text-gray-500">Immutable record of important system activities ({total} entries)</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          className="input sm:w-64"
          placeholder="Filter by action (e.g. CLAIM_DECISION)…"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
        <select className="input sm:w-48" value={resource} onChange={(e) => setResource(e.target.value)}>
          {RESOURCES.map(r => <option key={r} value={r}>{r === '' ? 'All resources' : r}</option>)}
        </select>
      </div>

      {loading ? <LoadingSpinner center /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-100">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <tr>
                  {['Timestamp', 'User', 'Role', 'Action', 'Resource', 'Details'].map(h => (
                    <th key={h} className="px-4 py-3 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-50">
                {logs.map(log => (
                  <tr key={log._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm whitespace-nowrap text-gray-500">{formatDateTime(log.createdAt)}</td>
                    <td className="px-4 py-3 text-sm font-medium">
                      {log.user ? `${log.user.firstName} ${log.user.lastName}` : 'System'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{log.user ? getRoleLabel(log.user.role) : '—'}</td>
                    <td className="px-4 py-3 text-sm"><span className="badge bg-primary-50 text-primary-700 font-mono">{log.action}</span></td>
                    <td className="px-4 py-3 text-sm">{log.resource}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}
    </div>
  );
};

export default AuditLogs;
