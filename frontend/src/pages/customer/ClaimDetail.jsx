import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ChevronLeftIcon, PaperClipIcon } from '@heroicons/react/24/outline';
import { claimAPI, decisionAPI } from '../../api';
import { formatDate, formatDateTime, getErrorMessage } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const ClaimDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [decisions, setDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const { register, handleSubmit, reset } = useForm();

  const load = async () => {
    const [claimRes, decRes] = await Promise.all([claimAPI.get(id), decisionAPI.byClaim(id)]);
    setData(claimRes.data.data);
    setDecisions(decRes.data.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const onUpload = async (formData) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('documentType', formData.documentType);
      if (formData.files?.[0]) Array.from(formData.files).forEach(f => fd.append('documents', f));
      await claimAPI.uploadDocs(id, fd);
      toast.success('Documents uploaded!');
      reset();
      load();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setUploading(false); }
  };

  if (loading) return <LoadingSpinner center size="lg" />;
  const { claim, documents } = data;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 rounded hover:bg-gray-100">
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{claim.claimNumber}</h1>
            <Badge status={claim.status} />
          </div>
          <p className="text-sm text-gray-500">Filed {formatDate(claim.createdAt)}</p>
        </div>
      </div>

      {/* Accident Details */}
      <div className="card space-y-3">
        <h2 className="font-semibold">Accident Information</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><span className="text-gray-500">Date:</span> <b>{formatDate(claim.accidentDate)}</b></div>
          <div><span className="text-gray-500">Time:</span> <b>{claim.accidentTime || 'N/A'}</b></div>
          <div className="col-span-2"><span className="text-gray-500">Location:</span> <b>{claim.accidentLocation}</b></div>
          <div className="col-span-2"><span className="text-gray-500">Description:</span> <p className="mt-1 text-gray-800">{claim.accidentDescription}</p></div>
          {claim.policeReportNumber && <div className="col-span-2"><span className="text-gray-500">Police report:</span> <b>{claim.policeReportNumber}</b></div>}
          {claim.estimatedDamageAmount && <div><span className="text-gray-500">Estimated damage:</span> <b>ETB {Number(claim.estimatedDamageAmount).toLocaleString()}</b></div>}
        </div>
      </div>

      {/* Additional Info Requested */}
      {claim.status === 'info_requested' && (
        <div className="card bg-orange-50 border border-orange-200">
          <h2 className="font-semibold text-orange-800">Additional Information Required</h2>
          <p className="text-sm text-orange-700 mt-2">{claim.additionalInfoRequest}</p>
          <form onSubmit={handleSubmit(onUpload)} className="mt-4 space-y-3">
            <div>
              <label className="label">Document Type</label>
              <select className="input" {...register('documentType')}>
                <option value="other">Other</option>
                <option value="police_report">Police Report</option>
                <option value="repair_estimate">Repair Estimate</option>
                <option value="accident_photo">Accident Photo</option>
                <option value="witness_statement">Witness Statement</option>
              </select>
            </div>
            <div>
              <label className="label">Upload Files</label>
              <input type="file" multiple className="input" {...register('files')} />
            </div>
            <button type="submit" disabled={uploading} className="btn-primary">{uploading ? 'Uploading…' : 'Submit Information'}</button>
          </form>
        </div>
      )}

      {/* Documents */}
      <div className="card">
        <h2 className="font-semibold mb-3">Documents ({documents?.length || 0})</h2>
        {documents?.length === 0 ? (
          <p className="text-sm text-gray-500">No documents uploaded.</p>
        ) : (
          <div className="space-y-2">
            {documents.map(d => (
              <div key={d._id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                <PaperClipIcon className="w-4 h-4 text-gray-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{d.fileName}</p>
                  <p className="text-xs text-gray-500">{d.documentType.replace(/_/g, ' ')} • {formatDate(d.createdAt)}</p>
                </div>
                <a href={`/uploads/${d.filePath.split('/uploads/')[1]}`} target="_blank" rel="noreferrer" className="text-xs text-primary-600 hover:underline">View</a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Status History */}
      <div className="card">
        <h2 className="font-semibold mb-3">Claim Status History</h2>
        <ol className="relative border-l border-gray-200 ml-3 space-y-4">
          {claim.statusHistory?.map((s, i) => (
            <li key={i} className="ml-4">
              <div className="absolute w-3 h-3 bg-primary-600 rounded-full -left-1.5" />
              <div className="flex items-center gap-2">
                <Badge status={s.status} />
                <span className="text-xs text-gray-400">{formatDateTime(s.changedAt)}</span>
              </div>
              {s.note && <p className="text-xs text-gray-600 mt-1">{s.note}</p>}
            </li>
          ))}
        </ol>
      </div>

      {/* Decisions */}
      {decisions.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-3">Claim Decision</h2>
          {decisions.map(d => (
            <div key={d._id} className={`p-4 rounded-lg ${d.decision === 'approved' ? 'bg-green-50' : 'bg-red-50'}`}>
              <div className="flex items-center justify-between">
                <span className={`font-semibold capitalize ${d.decision === 'approved' ? 'text-green-800' : 'text-red-800'}`}>{d.decision}</span>
                <span className="text-xs text-gray-400">{formatDate(d.decisionDate)}</span>
              </div>
              <p className="text-sm mt-1">{d.reason}</p>
              {d.approvedAmount && (
                <p className="text-sm font-medium mt-2 text-green-800">Approved Amount: ETB {Number(d.approvedAmount).toLocaleString()}</p>
              )}
              {d.decision === 'rejected' && d.appealDeadline && (
                <p className="text-xs text-gray-500 mt-2">You may appeal before {formatDate(d.appealDeadline)}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClaimDetail;
