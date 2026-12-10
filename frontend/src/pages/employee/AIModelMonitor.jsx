import { useState, useEffect } from 'react';
import { aiAPI, claimAPI } from '../../api';
import { formatDateTime } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';

const AIModelMonitor = () => {
  const [perf, setPerf] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [claims, setClaims] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loads = [
      aiAPI.modelPerformance().catch(() => null),
      claimAPI.list({ limit: 50 }).catch(() => null),
    ];
    Promise.all(loads)
      .then(([p, c]) => {
        if (p && p.data?.data) setPerf(p.data.data);
        if (c && c.data?.data) setClaims(c.data.data.claims || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const viewClaimAnalyses = async (claim) => {
    const res = await aiAPI.byClaim(claim._id);
    setAnalyses(res.data.data || []);
    setSelected(claim);
  };

  if (loading) return <LoadingSpinner center size="lg" />;

  const metrics = perf?.aiService?.available ? perf.aiService : null;
const byCat = (perf?.byCategory || []).map(c => ({ name: c._id, value: c.count }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">AI Model Monitoring</h1>
        <p className="text-sm text-gray-500">Model performance and analysis history</p>
      </div>

      {/* Model performance */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Model Performance</h2>
          <Badge status={metrics ? 'active' : 'expired'} label={metrics ? `v${metrics.model_version}` : 'AI service offline'} />
        </div>
        {metrics ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Model', metrics.model_name],
              ['Version', `v${metrics.model_version}`],
              ['Accuracy', `${(metrics.accuracy * 100).toFixed(1)}%`],
              ['Precision', `${(metrics.precision * 100).toFixed(1)}%`],
              ['Recall', `${(metrics.recall * 100).toFixed(1)}%`],
              ['F1 Score', `${(metrics.f1_score * 100).toFixed(1)}%`],
              ['ROC-AUC', metrics.roc_auc.toFixed(3)],
              ['Training Samples', metrics.train_samples],
            ].map(([label, val]) => (
              <div key={label} className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-lg font-bold">{val}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">The AI service is unreachable. Claims can still be processed with rule-based fallback analysis.</p>
        )}
        {metrics?.note && <p className="text-xs text-gray-400 mt-3 italic">{metrics.note}</p>}
      </div>

      {/* Risk distribution */}
      {byCat.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-4">Risk Distribution Across Analyses ({perf.totalAnalyses} total)</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {byCat.map(c => (
              <div key={c.name} className="text-center p-4 rounded-lg bg-gray-50">
                <p className="text-3xl font-bold">{c.value}</p>
                <Badge status={c.name} label={`${c.name} risk`} className="mt-1" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Claims with analyses */}
      <div className="card">
        <h2 className="font-semibold mb-4">Browse Analyses by Claim</h2>
        {claims.length === 0 ? (
          <EmptyState title="No claims to analyze yet" />
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {claims.map(c => (
              <button
                key={c._id}
                onClick={() => viewClaimAnalyses(c)}
                className={`w-full flex items-center justify-between p-3 rounded-lg text-left ${selected?._id === c._id ? 'bg-primary-50' : 'hover:bg-gray-50'}`}
              >
                <div>
                  <p className="text-sm font-medium">{c.claimNumber}</p>
                  <p className="text-xs text-gray-500">{c.customer?.firstName} {c.customer?.lastName}</p>
                </div>
                <Badge status={c.status} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Analyses for selected claim */}
      {selected && (
        <div className="card">
          <h2 className="font-semibold mb-4">AI Analyses — {selected.claimNumber}</h2>
          {analyses.length === 0 ? (
            <p className="text-sm text-gray-500">No AI analysis run for this claim yet.</p>
          ) : analyses.map(a => (
            <div key={a._id} className="border rounded-lg p-4 mb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-bold">{(a.riskScore * 100).toFixed(0)}%</span>
                  <Badge status={a.riskCategory} label={`${a.riskCategory} risk`} />
                </div>
                <div className="text-right text-xs text-gray-400">
                  <p>{a.modelName} v{a.modelVersion}</p>
                  <p>{formatDateTime(a.createdAt)}</p>
                </div>
              </div>
              <p className="text-sm text-gray-700 mt-2">{a.explanationSummary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AIModelMonitor;
