import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, ArrowLeft, ShieldCheck, CheckCircle2, ExternalLink } from 'lucide-react';
import api from '../utils/api';
import SahulatLogo from '../components/SahulatLogo';

export default function ReceiptPage() {
  const { bookingId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadReceipt = async () => {
      try {
        const res = await api.get(`/payments/receipt/${bookingId}`);
        setData(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Receipt not found');
      }
    };
    loadReceipt();
  }, [bookingId]);

  if (error) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm font-bold text-rose-600">{error}</p>
        <Link to="/customer" className="text-xs font-bold text-emerald-600 hover:underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { booking, payment } = data;
  const publicTrackUrl = `${window.location.origin}/track/${booking.trackingNumber}`;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div className="no-print flex items-center justify-between">
        <Link
          to="/customer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-200">
          <SahulatLogo />
          <div className="text-right">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Payment Verified
            </span>
            <p className="text-xs text-slate-500 mt-2">Receipt #: {payment.receiptNumber}</p>
            <p className="text-xs text-slate-500">
              Paid: {new Date(payment.paidAt || payment.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1">
            <p className="font-bold uppercase tracking-wider text-slate-400">Customer Details</p>
            <p className="text-sm font-bold text-slate-900">{booking.customer?.name}</p>
            <p className="text-slate-600">{booking.customer?.email}</p>
            <p className="text-slate-600">{booking.address}</p>
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="font-bold uppercase tracking-wider text-slate-400">Service Provider</p>
            <p className="text-sm font-bold text-slate-900 inline-flex items-center gap-1 sm:justify-end">
              {booking.provider?.name}
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </p>
            <p className="text-slate-600">{booking.category}</p>
            <p className="text-slate-600">{booking.area}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Tracking Number</span>
            <span className="font-extrabold text-emerald-700">{booking.trackingNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Service</span>
            <span className="font-bold text-slate-900">{booking.serviceTitle}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Schedule</span>
            <span className="font-semibold text-slate-800">
              {booking.scheduledDate} · {booking.scheduledSlot}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Method</span>
            <span className="font-semibold text-slate-800">{payment.method}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Idempotency Reference</span>
            <span className="font-mono text-[11px] text-slate-600">{payment.idempotencyKey}</span>
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
            <span className="text-sm font-extrabold text-slate-900">Total Paid</span>
            <span className="text-xl font-extrabold text-emerald-700">
              PKR {Number(payment.amount).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Stretch Goal: QR Code opening Public Tracking Page */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-xs font-extrabold text-slate-900">Scan to Track Live Status</p>
            <p className="text-[11px] text-slate-500">
              Shareable public tracking link with privacy-safe booking updates.
            </p>
            <Link
              to={`/track/${booking.trackingNumber}`}
              className="no-print inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline pt-1"
            >
              Open Public Tracker <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          <div className="p-2.5 bg-white border border-slate-200 rounded-2xl">
            <QRCodeSVG value={publicTrackUrl} size={92} level="M" />
          </div>
        </div>
      </div>
    </div>
  );
}