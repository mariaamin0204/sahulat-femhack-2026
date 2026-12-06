import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, CheckCircle2, Clock, MapPin, ShieldCheck } from 'lucide-react';
import api from '../utils/api';

export default function PublicTrackPage() {
  const { trackingNumber } = useParams();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(trackingNumber || 'SH-2026-0001');
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadTracking = async (code) => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/bookings/public/track/${code.trim()}`);
      setTracking(data.tracking);
    } catch (err) {
      setTracking(null);
      setError(err.response?.data?.message || 'Tracking number not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (trackingNumber) {
      setInputCode(trackingNumber);
      loadTracking(trackingNumber);
    }
  }, [trackingNumber]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    navigate(`/track/${inputCode.trim().toUpperCase()}`);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
          <ShieldCheck className="w-4 h-4" />
          Sahulat Public Order Tracker
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Track Your Service Live
        </h1>
        <p className="text-xs text-slate-500">
          Enter your booking tracking ID (e.g. SH-2026-0001). Personal contact details are hidden for privacy.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="SH-2026-0001"
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold uppercase focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
        <button
          type="submit"
          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
        >
          Track
        </button>
      </form>

      {loading && (
        <div className="py-10 flex justify-center">
          <div className="w-7 h-7 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {error && !loading && (
        <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {tracking && !loading && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-extrabold text-emerald-700">{tracking.trackingNumber}</p>
              <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                {tracking.serviceTitle}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              {tracking.status}
            </span>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              Area: {tracking.area}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {tracking.scheduledDate} · {tracking.scheduledSlot}
            </span>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Immutable Status Timeline
            </h3>
            <div className="space-y-2.5">
              {(tracking.statusHistory || []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-slate-900">{item.status}</span>
                    <span className="text-[11px] text-slate-500 capitalize">({item.role})</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(item.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}