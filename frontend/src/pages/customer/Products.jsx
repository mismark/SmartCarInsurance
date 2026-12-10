import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';
import { productAPI, vehicleAPI, applicationAPI } from '../../api';
import { formatCurrency, getErrorMessage } from '../../utils/helpers';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const Products = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quoteModal, setQuoteModal] = useState(null);
  const [quote, setQuote] = useState(null);
  const [applyLoading, setApplyLoading] = useState(false);
  const { register, handleSubmit, reset } = useForm();

  useEffect(() => {
    Promise.all([productAPI.list(), vehicleAPI.my()])
      .then(([p, v]) => { setProducts(p.data.data || []); setVehicles(v.data.data || []); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const onGetQuote = async (data) => {
    try {
      const res = await productAPI.requestQuote(quoteModal._id, { vehicleId: data.vehicleId, startDate: data.startDate });
      setQuote(res.data.data);
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const onApply = async () => {
    if (!quote) return;
    setApplyLoading(true);
    try {
      await applicationAPI.submit({
        vehicleId: quote.quote.vehicle,
        productId: quote.quote.product,
        quoteId: quote.quote._id,
        requestedStartDate: quote.quote.startDate,
      });
      toast.success('Application submitted! An underwriter will review it shortly.');
      setQuoteModal(null);
      setQuote(null);
      reset();
      navigate('/applications?submitted=1');
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setApplyLoading(false); }
  };

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Insurance Products</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {products.map(p => (
          <div key={p._id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                <ShieldCheckIcon className="w-6 h-6 text-primary-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{p.name}</h3>
                <p className="text-sm text-primary-600 font-medium capitalize">{p.type.replace('_', ' ')}</p>
                <p className="text-sm text-gray-600 mt-2">{p.description}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500 text-xs">Base Rate</p>
                <p className="font-semibold">{p.baseRate}% of value</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500 text-xs">Min Premium</p>
                <p className="font-semibold">{formatCurrency(p.minPremium)}</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500 text-xs">Deductible</p>
                <p className="font-semibold">{p.deductibleRate}%</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500 text-xs">Period</p>
                <p className="font-semibold">{p.validityPeriod} days</p>
              </div>
            </div>
            {p.coverageDetails?.length > 0 && (
              <ul className="mt-4 space-y-1">
                {p.coverageDetails.map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="text-green-500 mt-0.5">✓</span>
                    <span className="text-gray-700">{c.coverageType}</span>
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => { setQuoteModal(p); setQuote(null); reset(); }} className="btn-primary w-full mt-4">
              Get Quote
            </button>
          </div>
        ))}
      </div>

      <Modal isOpen={!!quoteModal} onClose={() => { setQuoteModal(null); setQuote(null); reset(); }} title={`Get Quote — ${quoteModal?.name}`}>
        {!quote ? (
          <form onSubmit={handleSubmit(onGetQuote)} className="space-y-4">
            <div>
              <label className="label">Select Vehicle *</label>
              <select className="input" {...register('vehicleId', { required: true })}>
                <option value="">— Choose your vehicle —</option>
                {vehicles.map(v => <option key={v._id} value={v._id}>{v.registrationNumber} — {v.manufacturer} {v.model} ({v.year})</option>)}
              </select>
            </div>
            <div>
              <label className="label">Start Date *</label>
              <input type="date" className="input" min={new Date().toISOString().split('T')[0]} {...register('startDate', { required: true })} />
            </div>
            <button type="submit" className="btn-primary w-full">Calculate Premium</button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="bg-primary-50 rounded-xl p-5 text-center">
              <p className="text-sm text-gray-600">Your annual premium</p>
              <p className="text-4xl font-bold text-primary-700 mt-1">{formatCurrency(quote.quote.calculatedPremium)}</p>
              <p className="text-xs text-gray-500 mt-1">Deductible: {formatCurrency(quote.quote.deductibleAmount)}</p>
            </div>
            <div className="text-sm space-y-2 bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between"><span className="text-gray-500">Base rate</span><span>{quote.quote.breakdown?.baseRate}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Vehicle type factor</span><span>×{quote.quote.vehicleTypeMultiplier}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Age factor</span><span>×{quote.quote.ageMultiplier}</span></div>
              <div className="flex justify-between font-medium border-t pt-2"><span>Coverage period</span><span>{quote.quote.coveragePeriodDays} days</span></div>
            </div>
            <p className="text-xs text-gray-400">This quote is valid for 30 days. After applying, an underwriter will review your application.</p>
            <div className="flex gap-3">
              <button onClick={() => setQuote(null)} className="btn-secondary flex-1">Recalculate</button>
              <button onClick={onApply} disabled={applyLoading} className="btn-primary flex-1">{applyLoading ? 'Applying…' : 'Apply Now'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Products;
