import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import {
  ChevronLeftIcon, SparklesIcon, PaperClipIcon,
  DocumentTextIcon, PhotoIcon, ArrowDownTrayIcon,
  XMarkIcon, MagnifyingGlassPlusIcon,
} from '@heroicons/react/24/outline';
import { claimAPI, aiAPI, assessmentAPI, decisionAPI } from '../../api';
import { formatDate, formatDateTime, formatCurrency, getErrorMessage, resolveFileUrl } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Modal from '../../components/ui/Modal';
import useAuthStore from '../../store/authStore';

const BACKEND = import.meta.env.VITE_API_URL?.replace('/api', '') || '';

/**
 * Resolve a document filePath to a displayable URL.
 * Uses the shared resolveFileUrl helper from utils.
 */
const resolveDocUrl = resolveFileUrl;

const IMAGE_EXTS = /\.(jpg|jpeg|png|gif|webp)$/i;
const PDF_EXT   = /\.pdf$/i;

const isImage = (name) => IMAGE_EXTS.test(name || '');
const isPDF   = (name) => PDF_EXT.test(name || '');

const DOC_TYPE_ICONS = {
  accident_photo:      PhotoIcon,
  police_report:       DocumentTextIcon,
  repair_estimate:     DocumentTextIcon,
  medical_report:      DocumentTextIcon,
  witness_statement:   DocumentTextIcon,
  driving_license:     DocumentTextIcon,
  vehicle_registration: DocumentTextIcon,
  other:               PaperClipIcon,
};

// ── Full-screen doc viewer ───────────────────────────────────────────────────
const DocViewer = ({ doc, onClose }) => {
  if (!doc) return null;
  const url = resolveDocUrl(doc.filePath);
  const img = isImage(doc.fileName);
  const pdf = isPDF(doc.fileName);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={onClose}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/50" onClick={e => e.stopPropagation()}>
        <div>
          <p className="text-white font-medium">{doc.fileName}</p>
          <p className="text-gray-400 text-xs capitalize">{doc.documentType?.replace(/_/g, ' ')}</p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={url}
            download={doc.fileName}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-sm text-white bg-primary-600 hover:bg-primary-700 px-3 py-1.5 rounded-lg"
            onClick={e => e.stopPropagation()}
          >
            <ArrowDownTrayIcon className="w-4 h-4" /> Download
          </a>
          <button onClick={onClose} className="text-white hover:text-gray-300">
            <XMarkIcon className="w-7 h-7" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-auto" onClick={e => e.stopPropagation()}>
        {img && (
          <img
            src={url}
            alt={doc.fileName}
            className="max-h-[80vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
          />
        )}
        {pdf && (
          <iframe
            src={url}
            title={doc.fileName}
            className="w-full max-w-4xl h-[80vh] rounded-xl bg-white"
          />
        )}
        {!img && !pdf && (
          <div className="text-center text-white space-y-4">
            <DocumentTextIcon className="w-16 h-16 mx-auto text-gray-400" />
            <p className="text-lg font-medium">{doc.fileName}</p>
            <p className="text-gray-400 text-sm">Preview not available for this file type.</p>
            <a href={url} target="_blank" rel="noreferrer"
              className="btn-primary inline-flex items-center gap-2">
              <ArrowDownTrayIcon className="w-4 h-4" /> Open / Download
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Documents panel (shown inside ClaimReview) ───────────────────────────────
const DocumentsPanel = ({ documents }) => {
  const [viewing, setViewing] = useState(null);
  const docs = documents || [];

  return (
    <div className="card">
      <h2 className="font-semibold mb-4 flex items-center gap-2">
        <PaperClipIcon className="w-5 h-5 text-gray-400" />
        Supporting Documents
        <span className="text-xs text-gray-400 font-normal ml-1">({docs.length})</span>
      </h2>

      {docs.length === 0 ? (
        <p className="text-sm text-gray-500">No documents uploaded for this claim.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {docs.map(d => {
            const url   = resolveDocUrl(d.filePath);
            const img   = isImage(d.fileName);
            const Icon  = DOC_TYPE_ICONS[d.documentType] || PaperClipIcon;

            return (
              <div
                key={d._id}
                className="border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => setViewing(d)}
              >
                {/* Image thumbnail or icon preview */}
                {img ? (
                  <div className="relative h-36 bg-gray-100 overflow-hidden">
                    <img
                      src={url}
                      alt={d.fileName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      onError={e => {
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'flex';
                      }}
                    />
                    {/* Fallback if image 404s */}
                    <div className="absolute inset-0 items-center justify-center bg-gray-100 hidden">
                      <PhotoIcon className="w-10 h-10 text-gray-300" />
                    </div>
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <MagnifyingGlassPlusIcon className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                ) : (
                  <div className="h-24 bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center group-hover:from-primary-50 group-hover:to-primary-100 transition-colors">
                    <Icon className="w-10 h-10 text-gray-400 group-hover:text-primary-500 transition-colors" />
                  </div>
                )}

                {/* Document info */}
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-700 capitalize">
                        {d.documentType?.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{d.fileName}</p>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); setViewing(d); }}
                        className="p-1 rounded hover:bg-primary-50 text-primary-600"
                        title="Preview"
                      >
                        <MagnifyingGlassPlusIcon className="w-4 h-4" />
                      </button>
                      <a
                        href={url}
                        download={d.fileName}
                        target="_blank"
                        rel="noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="p-1 rounded hover:bg-gray-100 text-gray-500"
                        title="Download"
                      >
                        <ArrowDownTrayIcon className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                  {d.description && (
                    <p className="text-xs text-gray-400 mt-1 italic truncate">{d.description}</p>
                  )}
                  {d.isVerified && (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-xs text-green-700 font-medium">
                      ✓ Verified
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-screen viewer */}
      {viewing && <DocViewer doc={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
};

const ClaimReview = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const [data, setData] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [decisionModal, setDecisionModal] = useState(false);
  const [infoModal, setInfoModal] = useState(false);
  const { register, handleSubmit, reset } = useForm();
  const infoForm = useForm();

  const load = async () => {
    const [clRes, aiRes, assRes, decRes] = await Promise.all([
      claimAPI.get(id), aiAPI.byClaim(id), assessmentAPI.byClaim(id), decisionAPI.byClaim(id)
    ]);
    setData(clRes.data.data);
    setAnalyses(aiRes.data.data || []);
    setAssessments(assRes.data.data || []);
    setDecisions(decRes.data.data || []);
  };

  useEffect(() => { load().catch(console.error); }, [id]);

  const runAI = async () => {
    setAnalyzing(true);
    try {
      await aiAPI.analyze(id);
      toast.success('AI analysis complete');
      load();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setAnalyzing(false); }
  };

  const onDecision = async (formData) => {
    try {
      const latestAnalysis = analyses[0];
      await decisionAPI.record({
        claimId: id,
        decision: formData.decision,
        reason: formData.reason,
        approvedAmount: formData.approvedAmount ? Number(formData.approvedAmount) : undefined,
        aiAnalysisId: latestAnalysis?._id,
        humanOverrideReason: formData.humanOverrideReason,
      });
      toast.success(`Claim ${formData.decision}`);
      setDecisionModal(false);
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const onRequestInfo = async (formData) => {
    try {
      await claimAPI.requestInfo(id, { message: formData.message });
      toast.success('Information requested from customer');
      setInfoModal(false);
      infoForm.reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  if (!data) return <LoadingSpinner center size="lg" />;
  const { claim, documents } = data;
  const latestAnalysis = analyses[0];
  const canDecide = ['claims_officer', 'admin'].includes(user?.role);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 rounded hover:bg-gray-100">
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold">{claim.claimNumber}</h1>
            <Badge status={claim.status} />
            {claim.policyValidOnDate === false && <span className="badge bg-red-100 text-red-700">Policy invalid on date</span>}
          </div>
          <p className="text-sm text-gray-500">{claim.customer?.firstName} {claim.customer?.lastName} • {claim.vehicle?.registrationNumber}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: claim info */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card">
            <h2 className="font-semibold mb-3">Accident Details</h2>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div><span className="text-gray-500">Date:</span> <b>{formatDate(claim.accidentDate)}</b></div>
              <div><span className="text-gray-500">Time:</span> <b>{claim.accidentTime || 'N/A'}</b></div>
              <div className="col-span-2"><span className="text-gray-500">Location:</span> <b>{claim.accidentLocation}</b></div>
              <div className="col-span-2 mt-1"><span className="text-gray-500">Description:</span><p className="mt-1">{claim.accidentDescription}</p></div>
              {claim.policeReportNumber && <div><span className="text-gray-500">Police report:</span> <b>{claim.policeReportNumber}</b></div>}
              {claim.estimatedDamageAmount && <div><span className="text-gray-500">Est. damage:</span> <b>{formatCurrency(claim.estimatedDamageAmount)}</b></div>}
              {claim.thirdPartyInvolved && <div className="col-span-2"><span className="badge bg-orange-100 text-orange-800">Third party involved</span></div>}
            </div>
          </div>

          {/* AI Analysis */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold flex items-center gap-2"><SparklesIcon className="w-4 h-4 text-primary-500" /> AI Risk Analysis</h2>
              {canDecide && (
                <button onClick={runAI} disabled={analyzing} className="btn-secondary text-sm">
                  {analyzing ? 'Analyzing…' : analyses.length > 0 ? 'Re-analyze' : 'Run AI Analysis'}
                </button>
              )}
            </div>
            {latestAnalysis ? (
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-gray-900">{(latestAnalysis.riskScore * 100).toFixed(0)}%</p>
                    <p className="text-xs text-gray-500">Risk Score</p>
                  </div>
                  <div>
                    <Badge status={latestAnalysis.riskCategory} label={`${latestAnalysis.riskCategory} risk`.toUpperCase()} className="text-sm" />
                    <p className="text-xs text-gray-400 mt-1">Model: {latestAnalysis.modelName} v{latestAnalysis.modelVersion}</p>
                  </div>
                </div>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{latestAnalysis.explanationSummary}</p>
                {latestAnalysis.featureImportance?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">KEY FACTORS</p>
                    <div className="space-y-2">
                      {latestAnalysis.featureImportance.slice(0, 5).map((f, i) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${f.impact === 'increases_risk' ? 'bg-red-500' : f.impact === 'decreases_risk' ? 'bg-green-500' : 'bg-gray-400'}`} />
                          <span className="flex-1">{f.featureLabel}</span>
                          <span className={`text-xs font-medium ${f.impact === 'increases_risk' ? 'text-red-600' : 'text-green-600'}`}>
                            {f.impact === 'increases_risk' ? '↑' : f.impact === 'decreases_risk' ? '↓' : '—'} {Math.abs(f.shapValue).toFixed(3)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {latestAnalysis.flaggedPatterns?.length > 0 && (
                  <div className="bg-red-50 rounded-lg p-3">
                    <p className="text-xs font-medium text-red-700 mb-1">FLAGGED PATTERNS</p>
                    <ul className="list-disc list-inside space-y-0.5">
                      {latestAnalysis.flaggedPatterns.map((p, i) => <li key={i} className="text-xs text-red-700">{p}</li>)}
                    </ul>
                  </div>
                )}
                {latestAnalysis.recommendations?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-1">AI RECOMMENDATIONS</p>
                    <ul className="list-disc list-inside space-y-0.5">
                      {latestAnalysis.recommendations.map((r, i) => <li key={i} className="text-xs text-gray-700">{r}</li>)}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-gray-400 italic">AI risk indicators are decision-support only. Human officers make all final decisions.</p>
              </div>
            ) : (
              <p className="text-sm text-gray-500">No AI analysis yet. Run the analysis to get a risk score.</p>
            )}
          </div>

          {/* Assessments */}
          <div className="card">
            <h2 className="font-semibold mb-3">Vehicle Assessments ({assessments.length})</h2>
            {assessments.length === 0 ? (
              <p className="text-sm text-gray-500">No assessment submitted yet.</p>
            ) : assessments.map(a => (
              <div key={a._id} className="border rounded-lg p-3 mb-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{a.assessor?.firstName} {a.assessor?.lastName}</p>
                  <div className="flex items-center gap-3">
                    <Badge status={a.status} />
                    {a.status === 'submitted' && (
                      <button
                        className="text-xs text-primary-600 hover:underline"
                        onClick={() => {
                          const token = localStorage.getItem('token');
                          fetch(`/api/assessments/${a._id}/report`, { headers: { Authorization: `Bearer ${token}` } })
                            .then(r => r.blob())
                            .then(blob => {
                              const url = URL.createObjectURL(blob);
                              const link = document.createElement('a');
                              link.href = url;
                              link.download = `assessment-report-${a._id}.pdf`;
                              link.click();
                              URL.revokeObjectURL(url);
                            });
                        }}
                      >
                        Download Report
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm mt-1">Total repair estimate: <b>{formatCurrency(a.totalEstimatedRepairCost)}</b></p>
                {a.recommendedAction && <p className="text-xs text-gray-500">Action: {a.recommendedAction.replace(/_/g, ' ')}</p>}
                {a.damagedComponents?.length > 0 && (
                  <ul className="mt-2 text-xs text-gray-700 list-disc list-inside">
                    {a.damagedComponents.map((d, i) => (
                      <li key={i}>{d.component} — {d.severity} (ETB {Number(d.estimatedRepairCost || 0).toLocaleString()})</li>
                    ))}
                  </ul>
                )}
                {a.assessorNotes && (
                  <p className="mt-2 text-xs text-gray-500 italic">"{a.assessorNotes}"</p>
                )}
                {/* Assessment photos */}
                {a.assessmentPhotos?.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-400 font-medium mb-1.5">ASSESSMENT PHOTOS ({a.assessmentPhotos.length})</p>
                    <div className="flex gap-2 flex-wrap">
                      {a.assessmentPhotos.map((photo, pi) => {
                        const url = resolveDocUrl(photo);
                        return (
                          <a
                            key={pi}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="block"
                          >
                            <img
                              src={url}
                              alt={`Assessment photo ${pi + 1}`}
                              className="w-20 h-16 object-cover rounded-lg border border-gray-200 hover:opacity-80 transition-opacity cursor-zoom-in"
                              onError={e => { e.target.style.display = 'none'; }}
                            />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Documents */}
          <DocumentsPanel documents={documents} />
        </div>

        {/* Right: actions + history */}
        <div className="space-y-4">
          {canDecide && !['approved', 'rejected', 'settled', 'closed'].includes(claim.status) && (
            <div className="card">
              <h2 className="font-semibold mb-3">Actions</h2>
              <div className="space-y-2">
                <button onClick={() => setDecisionModal(true)} className="btn-primary w-full">Record Decision</button>
                <button onClick={() => setInfoModal(true)} className="btn-secondary w-full">Request Info</button>
                {user?.role === 'assessor' && (
                  <button
                    onClick={() => navigate(`/claims/${id}/assess`)}
                    className="btn-secondary w-full"
                  >
                    Create Assessment
                  </button>
                )}
              </div>
            </div>
          )}

          {decisions.length > 0 && (
            <div className="card">
              <h2 className="font-semibold mb-3">Decision History</h2>
              {decisions.map(d => (
                <div key={d._id} className={`p-3 rounded-lg mb-2 ${d.decision === 'approved' ? 'bg-green-50' : d.decision === 'rejected' ? 'bg-red-50' : 'bg-gray-50'}`}>
                  <div className="flex justify-between items-start">
                    <span className={`font-medium text-sm capitalize ${d.decision === 'approved' ? 'text-green-800' : d.decision === 'rejected' ? 'text-red-800' : 'text-gray-800'}`}>{d.decision}</span>
                    <span className="text-xs text-gray-400">{formatDate(d.decisionDate)}</span>
                  </div>
                  <p className="text-xs text-gray-700 mt-1">{d.reason}</p>
                  {d.approvedAmount && <p className="text-xs font-medium text-green-800 mt-1">Amount: {formatCurrency(d.approvedAmount)}</p>}
                  {d.aiScoreAtDecision && <p className="text-xs text-gray-400 mt-1">AI score at decision: {(d.aiScoreAtDecision * 100).toFixed(0)}%</p>}
                  {d.humanOverrideOfAI && <p className="text-xs text-orange-600 mt-1">⚠ Human overrode AI: {d.humanOverrideReason}</p>}
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <h2 className="font-semibold mb-3">Status History</h2>
            <ol className="border-l border-gray-200 ml-2 space-y-3">
              {claim.statusHistory?.map((s, i) => (
                <li key={i} className="ml-4 relative">
                  <div className="absolute w-2.5 h-2.5 bg-primary-500 rounded-full -left-5 top-1" />
                  <Badge status={s.status} className="text-xs" />
                  <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(s.changedAt)}</p>
                  {s.note && <p className="text-xs text-gray-600">{s.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Decision modal */}
      <Modal isOpen={decisionModal} onClose={() => { setDecisionModal(false); reset(); }} title="Record Claim Decision">
        <form onSubmit={handleSubmit(onDecision)} className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
            <b>Important:</b> Every decision must include a documented reason. AI risk scores are advisory only. You are responsible for this decision.
          </div>
          {latestAnalysis && (
            <div className="bg-gray-50 rounded-lg p-3 text-sm">
              <span className="font-medium">AI Risk Score: </span>
              <span className="font-bold">{(latestAnalysis.riskScore * 100).toFixed(0)}%</span>
              <Badge status={latestAnalysis.riskCategory} className="ml-2 text-xs" />
            </div>
          )}
          <div>
            <label className="label">Decision *</label>
            <select className="input" {...register('decision', { required: 'Required' })}>
              <option value="">— Select decision —</option>
              <option value="approved">Approve Claim</option>
              <option value="rejected">Reject Claim</option>
              <option value="escalated">Escalate for Review</option>
            </select>
          </div>
          <div>
            <label className="label">Approved Amount (ETB)</label>
            <input type="number" className="input" placeholder="Only if approving" {...register('approvedAmount')} />
          </div>
          <div>
            <label className="label">Reason (required) *</label>
            <textarea rows={3} className="input" placeholder="Provide a clear and documented reason for this decision…" {...register('reason', { required: 'Reason is required', minLength: { value: 10, message: 'Provide more detail' } })} />
          </div>
          {latestAnalysis && ['high', 'critical'].includes(latestAnalysis.riskCategory) && (
            <div>
              <label className="label">Override Reason (required for high-risk approval)</label>
              <textarea rows={2} className="input" {...register('humanOverrideReason')} />
            </div>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={() => { setDecisionModal(false); reset(); }} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Confirm Decision</button>
          </div>
        </form>
      </Modal>

      {/* Request info modal */}
      <Modal isOpen={infoModal} onClose={() => setInfoModal(false)} title="Request Additional Information">
        <form onSubmit={infoForm.handleSubmit(onRequestInfo)} className="space-y-4">
          <div>
            <label className="label">What information do you need? *</label>
            <textarea rows={4} className="input" placeholder="e.g. Please provide a copy of the police report and additional photos of the accident scene." {...infoForm.register('message', { required: 'Message is required' })} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setInfoModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Send Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ClaimReview;
