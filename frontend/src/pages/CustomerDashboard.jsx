import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Wallet,
  Calendar,
  MapPin,
  ShieldCheck,
  Star,
  Clock,
  CreditCard,
  Receipt,
  History,
  XCircle,
  PlusCircle,
  MessageSquarePlus,
  Search,
} from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const TIME_SLOTS = ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM', '06:00 PM'];

const STATUS_BADGE = {
  Requested: 'bg-slate-100 text-slate-700 border-slate-200',
  Accepted: 'bg-sky-50 text-sky-700 border-sky-200',
  'On the way': 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function CustomerDashboard() {
  const { user, realtimePulse, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProviderId = searchParams.get('providerId');
  const initialCategory = searchParams.get('category');

  const [providers, setProviders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [occupiedSlots, setOccupiedSlots] = useState([]);

  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduledSlot, setScheduledSlot] = useState('11:00 AM');
  const [address, setAddress] = useState(user?.area || '');
  const [notes, setNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [idempotencyKeys, setIdempotencyKeys] = useState({});
  const [payingId, setPayingId] = useState(null);

  const [historyBooking, setHistoryBooking] = useState(null);
  const [reviewBooking, setReviewBooking] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');

  // Load verified providers once (fast & independent)
  useEffect(() => {
    api
      .get('/providers')
      .then((res) => setProviders(res.data.providers || []))
      .catch(() => {})
      .finally(() => setLoadingProviders(false));
  }, []);

  // Load customer bookings independently & refresh on live events
  const fetchBookings = useCallback(async () => {
    try {
      const { data } = await api.get('/bookings');
      setBookings(data.bookings || []);
    } catch {
      // Silent fallback on polling
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings, realtimePulse]);

  useEffect(() => {
    if (initialProviderId && providers.length > 0) {
      const matched = providers.find((p) => p._id === initialProviderId);
      if (matched) {
        setSelectedProvider(matched);
        setAddress(user?.area || matched.area);
        setSearchParams({}, { replace: true });
      }
    } else if (initialCategory) {
      setSearchQuery(initialCategory);
      setSearchParams({}, { replace: true });
    }
  }, [initialProviderId, initialCategory, providers, user?.area, setSearchParams]);

  useEffect(() => {
    const checkSlots = async () => {
      if (!selectedProvider?.user?._id || !scheduledDate) return;
      try {
        const { data } = await api.get(
          `/providers/${selectedProvider.user._id}/occupied-slots?date=${scheduledDate}`
        );
        setOccupiedSlots(data.occupiedSlots || []);
      } catch {
        setOccupiedSlots([]);
      }
    };
    checkSlots();
  }, [selectedProvider, scheduledDate]);

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    if (!selectedProvider) return;
    setSubmittingBooking(true);
    try {
      const { data } = await api.post('/bookings', {
        providerProfileId: selectedProvider._id,
        serviceTitle: `${selectedProvider.category} Service`,
        scheduledDate,
        scheduledSlot,
        address,
        area: selectedProvider.area,
        notes,
      });
      toast.success(`Booking ${data.booking.trackingNumber} requested!`);
      setSelectedProvider(null);
      setNotes('');
      fetchBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Booking failed');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handlePayWithWallet = async (booking) => {
    setPayingId(booking._id);
    const key =
      idempotencyKeys[booking._id] ||
      `SAHULAT-PAY-${booking._id}-${Date.now()}`;
    setIdempotencyKeys((prev) => ({ ...prev, [booking._id]: key }));

    try {
      const { data } = await api.post('/payments/pay', {
        bookingId: booking._id,
        idempotencyKey: key,
      });
      toast.success(
        data.idempotentReplay
          ? 'Payment verified (no duplicate charge)'
          : `Paid PKR ${booking.amount.toLocaleString()} via Sahulat Wallet`
      );
      await refreshProfile();
      await fetchBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed');
    } finally {
      setPayingId(null);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await api.patch(`/bookings/${bookingId}/status`, {
        status: 'Cancelled',
        note: 'Cancelled by customer',
      });
      toast.success('Booking cancelled');
      fetchBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot cancel booking');
    }
  };

  const handleTopUp = async () => {
    try {
      await api.post('/auth/wallet/topup', { amount: 5000 });
      toast.success('PKR 5,000 simulated credit added');
      refreshProfile();
    } catch {
      toast.error('Top-up failed');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', {
        bookingId: reviewBooking._id,
        rating,
        comment,
      });
      toast.success('Thank you! Review published.');
      setReviewBooking(null);
      setComment('');
      fetchBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Review failed');
    }
  };

  const handleSubmitSupport = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/support', {
        subject: supportSubject,
        message: supportMessage,
        category: 'Customer Support',
        area: user?.area,
      });
      toast.success('Support request submitted to Sahulat Care');
      setSupportOpen(false);
      setSupportSubject('');
      setSupportMessage('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit request');
    }
  };

  const filteredProviders = providers.filter(
    (p) =>
      p.user?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.area?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Wallet Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-emerald-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-lg">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Customer Portal · صارف ڈیش بورڈ
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Assalam-o-Alaikum, {user?.name}
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Book verified providers, track live status updates, and pay seamlessly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-3">
            <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
              Sahulat Wallet Balance
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <Wallet className="w-5 h-5 text-amber-400" />
              <span className="text-2xl font-extrabold">
                PKR {Number(user?.walletBalance || 0).toLocaleString()}
              </span>
            </div>
          </div>
          <button
            onClick={handleTopUp}
            className="px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Add PKR 5,000
          </button>
          <button
            onClick={() => setSupportOpen(true)}
            className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Help Desk
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left: Browse Verified Providers */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">Verified Providers</h2>
            <span className="text-xs font-semibold text-emerald-700">
              {loadingProviders ? 'Loading...' : `${filteredProviders.length} available`}
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by service, area, or name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          {loadingProviders ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-36 rounded-2xl border border-slate-200 bg-white p-4 animate-pulse space-y-3"
                >
                  <div className="h-4 w-36 bg-slate-200 rounded" />
                  <div className="h-3 w-28 bg-slate-100 rounded" />
                  <div className="h-3 w-48 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
              {filteredProviders.map((prov) => (
                <div
                  key={prov._id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-emerald-400 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{prov.user?.name}</h3>
                      <p className="text-xs font-semibold text-emerald-700">{prov.category}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                      <ShieldCheck className="w-3 h-3" />
                      Verified
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-2.5 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {prov.area}
                    </span>
                    <span className="flex items-center gap-1 text-amber-600 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {prov.averageRating || 4.8} ({prov.reviewCount || 1}{' '}
                      {(prov.reviewCount || 1) === 1 ? 'review' : 'reviews'})
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900">
                      PKR {Number(prov.hourlyRate).toLocaleString()}
                    </span>
                    <button
                      onClick={() => {
                        setSelectedProvider(prov);
                        setAddress(user?.area || prov.area);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      Book Slot
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: My Bookings & Live Lifecycle */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              My Bookings (Live Updates)
            </h2>
            <span className="text-xs text-slate-500">
              {loadingBookings ? 'Loading...' : `${bookings.length} total`}
            </span>
          </div>

          {loadingBookings ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-44 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3"
                >
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="h-5 w-52 bg-slate-200 rounded" />
                  <div className="h-10 w-full bg-slate-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              You have no bookings yet. Choose a verified provider on the left to book your first service.
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => (
                <div
                  key={b._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                          {b.trackingNumber}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[b.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-2">
                        {b.serviceTitle}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Specialist:{' '}
                        <span className="font-semibold text-slate-700">{b.provider?.name}</span> ·{' '}
                        {b.area}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-base font-extrabold text-slate-900">
                        PKR {Number(b.amount).toLocaleString()}
                      </p>
                      <span
                        className={`text-[11px] font-bold uppercase ${
                          b.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {b.paymentStatus === 'paid' ? 'Paid via Wallet' : 'Payment Pending'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {b.scheduledDate}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {b.scheduledSlot}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {b.address}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setHistoryBooking(b)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        Audit History ({b.statusHistory?.length || 0})
                      </button>

                      {['Requested', 'Accepted'].includes(b.status) && (
                        <button
                          onClick={() => handleCancelBooking(b._id)}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )}

                      {b.status === 'Completed' && !b.isReviewed && (
                        <button
                          onClick={() => setReviewBooking(b)}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Rate Provider
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {b.paymentStatus === 'unpaid' && b.status !== 'Cancelled' && (
                        <button
                          onClick={() => handlePayWithWallet(b)}
                          disabled={payingId === b._id}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          {payingId === b._id ? 'Processing...' : 'Pay with Wallet'}
                        </button>
                      )}

                      {b.paymentStatus === 'paid' && (
                        <Link
                          to={`/receipt/${b._id}`}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          View Receipt
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BOOKING MODAL */}
      {selectedProvider && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Book {selectedProvider.user?.name}
                </h3>
                <p className="text-xs text-emerald-700 font-semibold">
                  {selectedProvider.category} · PKR {selectedProvider.hourlyRate}
                </p>
              </div>
              <button
                onClick={() => setSelectedProvider(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreateBooking} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Service Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Available Time Slots (Conflict Checked)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const isTaken = occupiedSlots.includes(slot);
                    const isSelected = scheduledSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setScheduledSlot(slot)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                          isTaken
                            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 cursor-pointer'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400 cursor-pointer'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Home Address (گھر کا پتہ)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  placeholder="House #, Street, Area"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any issue details..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submittingBooking}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
              >
                {submittingBooking ? 'Creating Booking...' : 'Confirm Booking Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* IMMUTABLE STATUS HISTORY MODAL */}
      {historyBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Immutable Status History
                </h3>
                <p className="text-xs text-slate-500">{historyBooking.trackingNumber}</p>
              </div>
              <button
                onClick={() => setHistoryBooking(null)}
                className="text-xs font-bold text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {(historyBooking.statusHistory || []).map((entry, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-emerald-700">{entry.status}</span>
                    <span className="text-[11px] uppercase font-semibold text-slate-500">
                      {entry.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{entry.note}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    By {entry.updatedByName || entry.role} ·{' '}
                    {new Date(entry.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* REVIEW MODAL */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Rate {reviewBooking.provider?.name}
              </h3>
              <button
                onClick={() => setReviewBooking(null)}
                className="text-xs font-bold text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className="p-2 rounded-xl border border-slate-200 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          num <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Review Comment</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                  placeholder="Share how the service went..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm cursor-pointer"
              >
                Submit Review
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUPPORT REQUEST MODAL */}
      {supportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Sahulat Care Support</h3>
              <button
                onClick={() => setSupportOpen(false)}
                className="text-xs font-bold text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleSubmitSupport} className="space-y-3">
              <input
                type="text"
                required
                value={supportSubject}
                onChange={(e) => setSupportSubject(e.target.value)}
                placeholder="Subject (e.g. Scheduling assistance)"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <textarea
                rows={3}
                required
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder="Describe your request..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm cursor-pointer"
              >
                Send to Sahulat Team
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}