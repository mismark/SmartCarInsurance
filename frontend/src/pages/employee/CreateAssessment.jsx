import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusIcon, TrashIcon, ChevronLeftIcon, SparklesIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { claimAPI, assessmentAPI, aiAPI } from '../../api';
import { getErrorMessage } from '../../utils/helpers';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const CreateAssessment = () => {
  const { claimId } = useParams();
  const navigate = useNavigate();
  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState(null);
  const [aiRan, setAiRan] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: { recommendedAction: 'repair' },
  });

  const [components, setComponents] = useState([]);

  useEffect(() => {
    claimAPI.get(claimId)
      .then(r => setClaim(r.data.data.claim))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [claimId]);

  // Load AI damage findings (FR-056) — assessor reviews and corrects them
  const loadAIFindings = async () => {
    setAiLoading(true);
    try {
      const res = await aiAPI.detectDamage(claimId);
      const data = res.data.data;
      setAiNote(data.note);
      setAiRan(true);
      if (!data.damage_detected || data.components.length === 0) {
        toast('No AI damage findings available. Record components manually.', { icon: 'ℹ️' });
        return;
      }
      const aiComponents = data.components.map(c => ({
        component: c.component,
        severity: c.severity,
        estimatedRepairCost: c.estimated_repair_cost || 0,
        aiDetected: true,
        aiConfidence: c.confidence,
        assessorConfirmed: false,
        notes: `AI detected (confidence ${(c.confidence * 100).toFixed(0)}%)`,
      }));
      setComponents(prev => [...prev, ...aiComponents]);
      toast.success(`${aiComponents.length} AI-detected component(s) added — review and correct each one.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setAiLoading(false); }
  };

  const addComponent = () =>
    setComponents([...components, { component: '', severity: 'minor', estimatedRepairCost: 0, aiDetected: false, assessorConfirmed: true, notes: '' }]);

  const removeComponent = (i) => setComponents(components.filter((_, idx) => idx !== i));

  const updateComponent = (i, field, value) => {
    const updated = [...components];
    updated[i] = { ...updated[i], [field]: value };
    setComponents(updated);
  };

  const confirmComponent = (i) => updateComponent(i, 'assessorConfirmed', !components[i].assessorConfirmed);

  const totalCost = components.reduce((s, c) => s + (Number(c.estimatedRepairCost) || 0), 0);
  const hasUnconfirmedAI = components.some(c => c.aiDetected && !c.assessorConfirmed);

  const onSubmit = async (data) => {
    if (components.length === 0 || components.every(c => !c.component)) {
      toast.error('Add at least one damaged component before submitting');
      return;
    }
    if (hasUnconfirmedAI) {
      toast.error('Confirm or remove every AI-detected component before submitting (FR-056: AI findings must be verified by the assessor)');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('claimId', claimId);
      fd.append('damagedComponents', JSON.stringify(components));
      fd.append('totalEstimatedRepairCost', totalCost);
      fd.append('recommendedAction', data.recommendedAction);
      fd.append('assessorNotes', data.assessorNotes || '');
      if (data.photos?.[0]) Array.from(data.photos).forEach(f => fd.append('photos', f));

      const res = await assessmentAPI.create(fd);
      await assessmentAPI.submit(res.data.data._id, {
        damagedComponents: JSON.stringify(components),
        totalEstimatedRepairCost: totalCost,
        recommendedAction: data.recommendedAction,
      });
      toast.success('Assessment submitted successfully!');
      navigate(`/claims/${claimId}/review`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingSpinner center size="lg" />;
  if (!claim) return <p className="text-center mt-10 text-gray-500">Claim not found.</p>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 rounded hover:bg-gray-100"><ChevronLeftIcon className="w-5 h-5" /></button>
        <div>
          <h1 className="text-xl font-bold">Vehicle Damage Assessment</h1>
          <p className="text-sm text-gray-500">Claim {claim.claimNumber} — {claim.vehicle?.registrationNumber}</p>
        </div>
      </div>

      <div className="card bg-primary-50 border border-primary-100 space-y-1">
        <p className="text-sm"><b>Vehicle:</b> {claim.vehicle?.manufacturer} {claim.vehicle?.model} ({claim.vehicle?.year})</p>
        <p className="text-sm"><b>Accident:</b> {claim.accidentDescription}</p>
        {claim.estimatedDamageAmount > 0 && (
          <p className="text-sm"><b>Customer-reported damage:</b> ETB {Number(claim.estimatedDamageAmount).toLocaleString()}</p>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2">
              <SparklesIcon className="w-4 h-4 text-primary-500" />
              AI Damage Detection
            </h2>
            <button
              type="button"
              onClick={loadAIFindings}
              disabled={aiLoading}
              className="btn-secondary text-sm"
            >
              {aiLoading ? 'Analyzing…' : aiRan ? 'Re-run Detection' : 'Load AI Findings'}
            </button>
          </div>
          {aiNote && <p className="text-xs text-gray-500 italic bg-gray-50 rounded-lg p-2">{aiNote}</p>}
          {!aiRan && !aiLoading && (
            <p className="text-xs text-gray-400">
              Optionally load AI-detected damaged components, then verify, correct, or remove each one before submitting.
            </p>
          )}
        </div>

        <div>
          <h2 className="font-semibold mb-3">Damaged Components</h2>
          <div className="space-y-3">
            {components.map((c, i) => (
              <div key={i} className={`border rounded-lg p-3 ${c.aiDetected && !c.assessorConfirmed ? 'bg-yellow-50 border-yellow-200' : 'bg-gray-50'}`}>
                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-4">
                    <label className="label text-xs">Component</label>
                    <input
                      className="input"
                      placeholder="e.g. Front bumper"
                      value={c.component}
                      onChange={e => updateComponent(i, 'component', e.target.value)}
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="label text-xs">Severity</label>
                    <select
                      className="input"
                      value={c.severity}
                      onChange={e => updateComponent(i, 'severity', e.target.value)}
                    >
                      {['minor', 'moderate', 'severe', 'total_loss'].map(s => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <label className="label text-xs">Repair Cost (ETB)</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      value={c.estimatedRepairCost}
                      onChange={e => updateComponent(i, 'estimatedRepairCost', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <button type="button" onClick={() => removeComponent(i)} className="text-red-500 hover:text-red-700 p-1" title="Remove">
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  {c.aiDetected ? (
                    <button
                      type="button"
                      onClick={() => confirmComponent(i)}
                      className={`flex items-center gap-1 text-xs font-medium ${c.assessorConfirmed ? 'text-green-700' : 'text-yellow-700'}`}
                    >
                      {c.assessorConfirmed
                        ? <><CheckCircleIcon className="w-4 h-4" /> Assessor confirmed</>
                        : <><XCircleIcon className="w-4 h-4" /> AI-detected — needs your confirmation</>}
                    </button>
                  ) : (
                    <span className="text-xs text-gray-400">Added by assessor</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <button type="button" onClick={addComponent} className="btn-secondary text-sm mt-2 flex items-center gap-1">
            <PlusIcon className="w-4 h-4" /> Add Component Manually
          </button>
          {hasUnconfirmedAI && (
            <p className="text-xs text-yellow-700 mt-2 bg-yellow-50 rounded-lg p-2">
              Click "needs your confirmation" on each AI-detected component after verifying it, or remove it.
            </p>
          )}
        </div>

        <div className="flex justify-between items-center bg-green-50 rounded-lg p-4">
          <span className="font-medium">Total Estimated Repair Cost:</span>
          <span className="text-2xl font-bold text-green-700">ETB {totalCost.toLocaleString()}</span>
        </div>

        <div>
          <label className="label">Recommended Action</label>
          <select className="input" {...register('recommendedAction')}>
            <option value="repair">Repair</option>
            <option value="replace">Replace</option>
            <option value="total_loss">Total Loss</option>
            <option value="further_inspection">Further Inspection Needed</option>
          </select>
        </div>

        <div>
          <label className="label">Assessment Photos</label>
          <input type="file" multiple accept="image/*" className="input" {...register('photos')} />
        </div>

        <div>
          <label className="label">Assessor Notes</label>
          <textarea
            rows={3}
            className="input"
            placeholder="Additional observations, safety concerns, corrections to AI findings…"
            {...register('assessorNotes')}
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? 'Submitting…' : 'Submit Assessment'}
        </button>
      </form>
    </div>
  );
};

export default CreateAssessment;
