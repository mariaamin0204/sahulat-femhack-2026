import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  ShieldCheck,
  Clock,
  AlertTriangle,
  UploadCloud,
  CheckCircle2,
  Navigation,
  Wrench,
  XCircle,
  Wallet,
  Calendar,
  MapPin,
} from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const NEXT_ACTION_MAP = {
  Requested: { next: 'Accepted', label: 'Accept Job', icon: CheckCircle2, color: 'bg-emerald-600 hover:bg-emerald-700' },
  Accepted: { next: 'On the way', label: 'Mark On the Way', icon: Navigation, color: 'bg-amber-500 hover:bg-amber-600' },
  'On the way': { next: 'In Progress', label: 'Start Work (In Progress)', icon: Wrench, color: 'bg-indigo-600 hover:bg-indigo-700' },
  'In Progress': { next: 'Completed', label: 'Complete Job', icon: CheckCircle2, color: 'bg-emerald-700 hover:bg-emerald-800' },
};

export default function ProviderDashboard() {
  const { user, realtimePulse } = useAuth();
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Onboarding form state
  const [category, setCategory] = useState('Electrician & AC Repair');
  const [area, setArea] = useState(user?.area || 'Gulshan-e-Iqbal, Karachi');
  const [hourlyRate, setHourlyRate] = useState(1500);
  const [cnicNumber, setCnicNumber] = useState('');
  const [experienceYears, setExperienceYears] = useState(3);
  const [bio, setBio] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const fetchProviderData = useCallback(async () => {
    try {
      const [profRes, bookRes] = await Promise.all([
        api.get('/providers/me'),
        api.get('/bookings'),
      ]);
      const p = profRes.data.profile;
      setProfile(p);
      if (p) {
        setCategory(p.category);
        setArea(p.area);
        setHourlyRate(p.hourlyRate);
        setCnicNumber(p.cnicNumber || '');
        setExperienceYears(p.experienceYears || 2);
        setBio(p.bio || '');
      }
      setBookings(bookRes.data.bookings || []);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProviderData();
  }, [fetchProviderData, realtimePulse]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('area', area);
      formData.append('hourlyRate', hourlyRate);
      formData.append('cnicNumber', cnicNumber);
      formData.append('experienceYears', experienceYears);
      formData.append('bio', bio);
      if (documentFile) {
        formData.append('document', documentFile);
      }

      const { data } = await api.post('/providers/apply', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(data.message || 'Application submitted');
      setDocumentFile(null);
      fetchProviderData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed');
    } finally {
      setUploading(false);
    }
  };

  const handleStatusChange = async (bookingId, status) => {
    try {
      await api.patch(`/bookings/${bookingId}/status`, {
        status,
        note: `Provider transitioned status to ${status}`,
      });
      toast.success(`Job updated to "${status}"`);
      fetchProviderData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const totalEarnings = bookings
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + Number(b.amount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Verification Status Banner */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Provider Workspace · ماہر پورٹل
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{user?.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {profile?.status === 'verified' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                <ShieldCheck className="w-4 h-4" />
                Verified Sahulat Provider
              </span>
            )}
            {profile?.status === 'pending' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
                <Clock className="w-4 h-4" />
                Verification Pending Admin Review
              </span>
            )}
            {profile?.status === 'rejected' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-bold">
                <AlertTriangle className="w-4 h-4" />
                Rejected: {profile.rejectionReason}
              </span>
            )}
            {!profile && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
                Complete onboarding & upload CNIC/Certificate below
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-white/10 border border-white/15 rounded-2xl px-5 py-3">
            <p className="text-[11px] uppercase text-emerald-200 font-semibold">Paid Earnings</p>
            <p className="text-2xl font-extrabold flex items-center gap-2 mt-0.5">
              <Wallet className="w-5 h-5 text-amber-400" />
              PKR {totalEarnings.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left: Onboarding & Document Upload (Multer + Cloudinary) */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-sm">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Provider Profile & Verification
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload CNIC or Trade Certificate (JPG, PNG, PDF) for Admin verification.
              </p>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Service Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option>Electrician & AC Repair</option>
                  <option>Health & Care</option>
                  <option>Home Cleaning</option>
                  <option>Plumbing & Sanitary</option>
                  <option>Tutoring</option>
                  <option>Appliance Repair</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Service Area</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Rate (PKR/hr)
                  </label>
                  <input
                    type="number"
                    min={200}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">CNIC Number</label>
                  <input
                    type="text"
                    placeholder="42101-1234567-1"
                    value={cnicNumber}
                    onChange={(e) => setCnicNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Experience (Yrs)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bio / Skills</label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Briefly describe your certifications and tools..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Upload Verification Document
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl p-4 cursor-pointer hover:border-emerald-500 bg-slate-50 transition">
                  <UploadCloud className="w-6 h-6 text-emerald-600 mb-1" />
                  <span className="text-xs font-semibold text-slate-700">
                    {documentFile
                      ? documentFile.name
                      : profile?.documentUrl
                      ? 'Replace existing uploaded document'
                      : 'Choose CNIC / Certificate file'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
                  />
                </label>
                {profile?.documentUrl && (
                  <a
                    href={profile.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-emerald-600 hover:underline inline-block mt-2"
                  >
                    View Current Uploaded Document
                  </a>
                )}
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
              >
                {uploading ? 'Uploading to Cloudinary...' : profile ? 'Update Profile' : 'Submit Application'}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Real-Time Job Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Assigned Jobs & Live Requests
            </h2>
            <span className="text-xs text-slate-500">{bookings.length} jobs</span>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              No job requests yet. Once verified by Admin, new customer alerts will appear here in real time.
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => {
                const action = NEXT_ACTION_MAP[b.status];
                const ActionIcon = action?.icon;
                return (
                  <div
                    key={b._id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                            {b.trackingNumber}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                            {b.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-2">
                          {b.serviceTitle}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Customer: <span className="font-semibold text-slate-700">{b.customer?.name}</span> · {b.customer?.phone || 'Phone on file'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-extrabold text-slate-900">
                          PKR {Number(b.amount).toLocaleString()}
                        </p>
                        <span className="text-[11px] font-bold text-slate-500 uppercase">
                          {b.paymentStatus}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {b.scheduledDate}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {b.scheduledSlot}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {b.address}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      {b.status === 'Requested' && (
                        <button
                          onClick={() => handleStatusChange(b._id, 'Cancelled')}
                          className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      )}
                      {action && (
                        <button
                          onClick={() => handleStatusChange(b._id, action.next)}
                          className={`px-4 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer ${action.color}`}
                        >
                          <ActionIcon className="w-4 h-4" />
                          {action.label}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}