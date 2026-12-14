import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import {
  IdentificationIcon, DevicePhoneMobileIcon,
  CheckBadgeIcon, ArrowRightIcon, ArrowLeftIcon,
  PhotoIcon, ShieldExclamationIcon,
} from '@heroicons/react/24/outline';
import { identityAPI } from '../../api';
import { formatDate, getErrorMessage } from '../../utils/helpers';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const DOC_TYPES = [
  { value: 'national_id',      label: 'National ID',        hint: 'Ethiopian National ID Card' },
  { value: 'driving_licence',  label: 'Driving Licence',    hint: 'Valid driving licence' },
  { value: 'passport',         label: 'Passport',           hint: 'Valid international passport' },
  { value: 'visa',             label: 'Visa',               hint: 'Entry or residence visa' },
  { value: 'refugee_id',       label: 'Refugee ID',         hint: 'UNHCR refugee card' },
];

const STATUS_STYLES = {
  pending:      'bg-yellow-50 border-yellow-200 text-yellow-800',
  otp_pending:  'bg-blue-50   border-blue-200   text-blue-800',
  otp_verified: 'bg-indigo-50 border-indigo-200 text-indigo-800',
  approved:     'bg-green-50  border-green-200  text-green-800',
  rejected:     'bg-red-50    border-red-200    text-red-800',
};

const STATUS_LABELS = {
  pending:      'Submitted — awaiting OTP verification',
  otp_pending:  'OTP sent — please enter your code',
  otp_verified: 'Phone verified — under staff review',
  approved:     'Identity verified ✓',
  rejected:     'Verification rejected',
};

// Image preview component
const ImagePreview = ({ file, label }) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) return;
    const obj = URL.createObjectURL(file);
    setUrl(obj);
    return () => URL.revokeObjectURL(obj);
  }, [file]);

  return (
    <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-gray-300 bg-gray-50 h-40 flex items-center justify-center">
      {url ? (
        <img src={url} alt={label} className="w-full h-full object-cover" />
      ) : (
        <div className="text-center">
          <PhotoIcon className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-xs text-gray-400 mt-1">{label}</p>
        </div>
      )}
    </div>
  );
};

// 6-digit OTP input
const OTPInput = ({ onComplete }) => {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  // Use a single ref holding an array — avoids calling useRef inside a map (hooks rule violation)
  const inputRefs = useRef([]);

  const focusAt = (i) => inputRefs.current[i]?.focus();

  const handleChange = (i, val) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...digits];
    next[i] = val.slice(-1);
    setDigits(next);
    if (val && i < 5) focusAt(i + 1);
    if (next.every(d => d)) onComplete(next.join(''));
  };

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) focusAt(i - 1);
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(''));
      onComplete(pasted);
    }
    e.preventDefault();
  };

  return (
    <div className="flex gap-3 justify-center" onPaste={handlePaste}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => { inputRefs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          className={`w-12 h-14 text-center text-2xl font-bold rounded-xl border-2 transition-colors outline-none
            ${d ? 'border-primary-500 bg-primary-50' : 'border-gray-300 bg-white'} focus:border-primary-600`}
        />
      ))}
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────
const IdentityVerification = () => {
  const [loading, setLoading]     = useState(true);
  const [record, setRecord]       = useState(null);
  const [step, setStep]           = useState(1); // 1=docType, 2=details, 3=images, 4=OTP, 5=done
  const [submitting, setSubmitting] = useState(false);
  const [otpSent, setOtpSent]     = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [frontFile, setFrontFile] = useState(null);
  const [backFile, setBackFile]   = useState(null);
  const [otp, setOtp]             = useState('');

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm();
  const docType = watch('documentType');

  // Load existing record
  useEffect(() => {
    identityAPI.getMe()
      .then(r => {
        const rec = r.data.data;
        setRecord(rec);
        if (rec) {
          if (['approved'].includes(rec.status)) setStep(5);
          else if (['otp_verified'].includes(rec.status)) setStep(5);
          else if (['otp_pending', 'pending'].includes(rec.status) && rec.otpVerified === false) {
            // Resume from OTP step
            setStep(4);
            setOtpSent(rec.status === 'otp_pending');
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const goNext = () => setStep(s => s + 1);
  const goBack = () => setStep(s => s - 1);

  // Step 3 submit: upload images + doc details
  const onSubmitDocs = async (data) => {
    if (!frontFile) { toast.error('Front image of your document is required'); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('documentType',   data.documentType);
      fd.append('documentNumber', data.documentNumber);
      fd.append('phone',          data.phone);
      if (data.issuedBy)   fd.append('issuedBy',   data.issuedBy);
      if (data.issueDate)  fd.append('issueDate',  data.issueDate);
      if (data.expiryDate) fd.append('expiryDate', data.expiryDate);
      fd.append('frontImage', frontFile);
      if (backFile) fd.append('backImage', backFile);

      const res = await identityAPI.submit(fd);
      setRecord(res.data.data);
      toast.success('Documents submitted!');
      setStep(4);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setSubmitting(false); }
  };

  const onSendOTP = async () => {
    setSubmitting(true);
    try {
      const res = await identityAPI.sendOTP();
      setOtpSent(true);
      setResendCooldown(60);
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally { setSubmitting(false); }
  };

  const onVerifyOTP = async (code) => {
    if (code.length !== 6) return;
    setSubmitting(true);
    try {
      const res = await identityAPI.verifyOTP({ otp: code });
      setRecord(res.data.data);
      toast.success('Phone verified successfully!');
      setStep(5);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setOtp('');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingSpinner center size="lg" />;

  // Already approved
  if (record?.status === 'approved') {
    return <ApprovedBanner record={record} />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <IdentificationIcon className="w-7 h-7 text-primary-600" />
          Identity Verification
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Verify your identity to unlock full access to insurance services.
        </p>
      </div>

      {/* Existing record status banner */}
      {record && record.status !== 'approved' && (
        <div className={`rounded-xl border p-4 ${STATUS_STYLES[record.status] || 'bg-gray-50 border-gray-200'}`}>
          <p className="font-medium">{STATUS_LABELS[record.status] || record.status}</p>
          {record.status === 'rejected' && record.rejectionReason && (
            <p className="text-sm mt-1">Reason: {record.rejectionReason}</p>
          )}
        </div>
      )}

      {/* Progress stepper */}
      <Stepper current={step} />

      {/* ── STEP 1: Choose document type ───────────────────────────────── */}
      {step === 1 && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-lg">Step 1 — Select Document Type</h2>
          <p className="text-sm text-gray-500">Choose the type of ID document you will use for verification.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DOC_TYPES.map(dt => (
              <button
                key={dt.value}
                type="button"
                onClick={() => { setValue('documentType', dt.value); goNext(); }}
                className={`flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-all hover:border-primary-400 hover:bg-primary-50
                  ${docType === dt.value ? 'border-primary-600 bg-primary-50' : 'border-gray-200 bg-white'}`}
              >
                <IdentificationIcon className="w-6 h-6 text-primary-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">{dt.label}</p>
                  <p className="text-xs text-gray-500">{dt.hint}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── STEP 2: Document details ────────────────────────────────────── */}
      {step === 2 && (
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <button onClick={goBack} className="p-1 rounded hover:bg-gray-100">
              <ArrowLeftIcon className="w-5 h-5" />
            </button>
            <h2 className="font-semibold text-lg">Step 2 — Document Details</h2>
          </div>

          <div className="p-3 bg-primary-50 rounded-lg text-sm font-medium text-primary-700">
            {DOC_TYPES.find(d => d.value === docType)?.label || docType}
          </div>

          <div className="space-y-4">
            <div>
              <label className="label">Document / ID Number *</label>
              <input
                className="input font-mono tracking-widest"
                placeholder="e.g. 1234567890 or FIN-XXXXXXXX"
                {...register('documentNumber', { required: 'Document number is required' })}
              />
              {errors.documentNumber && <p className="text-xs text-red-500 mt-1">{errors.documentNumber.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Issuing Authority</label>
                <input className="input" placeholder="e.g. NIDA, Federal Police" {...register('issuedBy')} />
              </div>
              <div>
                <label className="label">Phone Number *</label>
                <input
                  className="input"
                  placeholder="+251 9XX XXX XXX"
                  {...register('phone', {
                    required: 'Phone is required',
                    pattern: { value: /^\+?\d{9,15}$/, message: 'Enter a valid phone number' },
                  })}
                />
                {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Issue Date</label>
                <input type="date" className="input" {...register('issueDate')} />
              </div>
              <div>
                <label className="label">Expiry Date</label>
                <input type="date" className="input" {...register('expiryDate')} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit(() => goNext())}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            Continue <ArrowRightIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── STEP 3: Upload images ───────────────────────────────────────── */}
      {step === 3 && (
        <form onSubmit={handleSubmit(onSubmitDocs)} className="card space-y-5">
          <div className="flex items-center gap-2">
            <button type="button" onClick={goBack} className="p-1 rounded hover:bg-gray-100">
              <ArrowLeftIcon className="w-5 h-5" />
            </button>
            <h2 className="font-semibold text-lg">Step 3 — Upload Document Photos</h2>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
            Take clear photos of both sides of your document. Ensure all text is readable and no corners are cut off.
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Front Side *</label>
              <ImagePreview file={frontFile} label="Front of document" />
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="input mt-2 text-xs"
                onChange={e => setFrontFile(e.target.files[0] || null)}
              />
            </div>
            <div>
              <label className="label">Back Side <span className="text-gray-400 font-normal">(if applicable)</span></label>
              <ImagePreview file={backFile} label="Back of document" />
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="input mt-2 text-xs"
                onChange={e => setBackFile(e.target.files[0] || null)}
              />
            </div>
          </div>

          <div className="text-xs text-gray-500 space-y-1">
            <p>• Accepted formats: JPG, PNG (max 10 MB each)</p>
            <p>• Do not upload edited, cropped, or low-quality images</p>
            <p>• Your documents are stored securely and used only for identity verification</p>
          </div>

          <button type="submit" disabled={submitting || !frontFile} className="btn-primary w-full">
            {submitting ? 'Uploading…' : 'Submit Documents'}
          </button>
        </form>
      )}

      {/* ── STEP 4: Phone OTP ───────────────────────────────────────────── */}
      {step === 4 && (
        <div className="card space-y-6">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-lg flex items-center gap-2">
              <DevicePhoneMobileIcon className="w-6 h-6 text-primary-500" />
              Step 4 — Verify Your Phone Number
            </h2>
          </div>

          <div className="text-center space-y-2">
            <p className="text-gray-600 text-sm">
              We'll send a 6-digit verification code to your registered phone number.
            </p>
            <p className="font-semibold text-lg">{record?.phone || watch('phone')}</p>
          </div>

          {!otpSent ? (
            <button
              onClick={onSendOTP}
              disabled={submitting}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <DevicePhoneMobileIcon className="w-5 h-5" />
              {submitting ? 'Sending…' : 'Send Verification Code'}
            </button>
          ) : (
            <div className="space-y-6">
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-center text-green-800">
                Code sent! Check your SMS. Valid for 10 minutes.
              </div>

              <OTPInput onComplete={(code) => { setOtp(code); onVerifyOTP(code); }} />

              {submitting && (
                <div className="flex justify-center">
                  <LoadingSpinner size="sm" />
                </div>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={onSendOTP}
                  disabled={resendCooldown > 0 || submitting}
                  className="text-sm text-primary-600 hover:underline disabled:text-gray-400 disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── STEP 5: Submitted / under review ─────────────────────────────── */}
      {step === 5 && (
        <div className="card text-center space-y-5 py-8">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto">
            <CheckBadgeIcon className="w-9 h-9 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Phone Verified!</h2>
            <p className="text-gray-500 mt-2 text-sm max-w-sm mx-auto">
              Your documents have been submitted and your phone number is confirmed.
              A verification officer will review your identity documents and approve your account shortly.
            </p>
          </div>
          {record && (
            <div className="text-left bg-gray-50 rounded-xl p-4 text-sm space-y-2 max-w-sm mx-auto">
              <Row label="Document type" value={DOC_TYPES.find(d => d.value === record.documentType)?.label} />
              <Row label="Document number" value={record.documentNumber} mono />
              <Row label="Phone" value={record.phone} />
              <Row label="Status" value={STATUS_LABELS[record.status]} />
              <Row label="Submitted" value={formatDate(record.createdAt)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Called from step 2 to advance to step 3 — no-op placeholder (logic moved inline)
function onSubmitDetails() {}const Stepper = ({ current }) => {
  const steps = ['Doc Type', 'Details', 'Photos', 'OTP', 'Done'];
  return (
    <div className="flex items-center gap-0">
      {steps.map((label, i) => {
        const num = i + 1;
        const done = num < current;
        const active = num === current;
        return (
          <div key={label} className="flex items-center flex-1 last:flex-none">
            <div className={`flex flex-col items-center ${i < steps.length - 1 ? 'flex-1' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors
                ${done   ? 'bg-primary-600 border-primary-600 text-white'
                : active ? 'bg-white border-primary-600 text-primary-600'
                :          'bg-white border-gray-300 text-gray-400'}`}>
                {done ? '✓' : num}
              </div>
              <p className={`text-xs mt-1 hidden sm:block ${active ? 'text-primary-700 font-medium' : 'text-gray-400'}`}>
                {label}
              </p>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mb-5 mx-1 ${done ? 'bg-primary-500' : 'bg-gray-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
};

const ApprovedBanner = ({ record }) => (
  <div className="max-w-2xl mx-auto">
    <div className="card text-center space-y-5 py-10">
      <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
        <CheckBadgeIcon className="w-12 h-12 text-green-600" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-green-800">Identity Verified</h2>
        <p className="text-gray-500 mt-2">Your identity has been verified and your account is fully activated.</p>
      </div>
      <div className="text-left bg-green-50 border border-green-200 rounded-xl p-4 text-sm space-y-2 max-w-sm mx-auto">
        <Row label="Document" value={DOC_TYPES.find(d => d.value === record.documentType)?.label} />
        <Row label="ID Number" value={record.documentNumber} mono />
        <Row label="Verified on" value={formatDate(record.reviewedAt || record.updatedAt)} />
      </div>
    </div>
  </div>
);

const Row = ({ label, value, mono }) => (
  <div className="flex justify-between gap-3">
    <span className="text-gray-500">{label}</span>
    <span className={`font-medium text-right ${mono ? 'font-mono tracking-wider' : ''}`}>{value || '—'}</span>
  </div>
);

export default IdentityVerification;
