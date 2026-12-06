import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  CalendarCheck2,
  ShieldCheck,
  Users,
  CreditCard,
  Layers,
  MessageSquare,
  BarChart3,
  Wallet,
  Search,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  History,
  MapPin,
  Star,
  Clock,
  Menu,
  X,
  TrendingUp,
} from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGE = {
  Requested: 'bg-slate-100 text-slate-700 border-slate-200',
  Accepted: 'bg-sky-50 text-sky-700 border-sky-200',
  'On the way': 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function AdminDashboard() {
  const { user, realtimePulse } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [activePage, setActivePage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [providerStatusTab, setProviderStatusTab] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');

  // Modals
  const [docModalProvider, setDocModalProvider] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [historyBooking, setHistoryBooking] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (categoryFilter !== 'all') params.append('category', categoryFilter);
      if (areaFilter !== 'all') params.append('area', areaFilter);
      if (search.trim()) params.append('search', search.trim());

      const { data } = await api.get(`/admin/analytics?${params.toString()}`);
      setAnalytics(data);
    } catch {
      // Handled gracefully
    }
  }, [statusFilter, categoryFilter, areaFilter, search]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics, realtimePulse]);

  const handleVerifyProvider = async (profileId, decision) => {
    try {
      await api.patch(`/providers/${profileId}/verify`, {
        status: decision,
        rejectionReason:
          decision === 'rejected'
            ? rejectionReason || 'Document verification failed'
            : '',
      });
      toast.success(`Provider ${decision === 'verified' ? 'Verified' : 'Rejected'}`);
      setDocModalProvider(null);
      setRejectionReason('');
      fetchAnalytics();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification action failed');
    }
  };

  const handleSupportStatus = async (id, status) => {
    try {
      await api.patch(`/admin/support/${id}`, { status });
      toast.success(`Support ticket marked ${status}`);
      fetchAnalytics();
    } catch {
      toast.error('Failed to update support ticket');
    }
  };

  const exportBookingsCSV = () => {
    if (!analytics?.bookings?.length) return toast.error('No bookings to export');
    const headers = [
      'TrackingNumber',
      'Customer',
      'Provider',
      'Category',
      'Area',
      'AmountPKR',
      'Status',
      'PaymentStatus',
      'Date',
    ];
    const rows = analytics.bookings.map((b) => [
      b.trackingNumber,
      b.customer?.name || '',
      b.provider?.name || '',
      b.category,
      b.area,
      b.amount,
      b.status,
      b.paymentStatus,
      b.scheduledDate,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute(
      'download',
      `sahulat-bookings-report-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV report exported');
  };

  if (!analytics) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const {
    summary,
    breakdowns,
    bookings = [],
    providers = [],
    customers = [],
    payments = [],
    services = [],
    supportRequests = [],
  } = analytics;

  const navItems = [
    { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'bookings', label: 'All Bookings', icon: CalendarCheck2, badge: summary.totalBookings },
    {
      id: 'providers',
      label: 'Providers & Verify',
      icon: ShieldCheck,
      badge: summary.pendingProviders > 0 ? `${summary.pendingProviders} new` : providers.length,
      highlight: summary.pendingProviders > 0,
    },
    { id: 'customers', label: 'Customers & Wallets', icon: Users, badge: customers.length },
    { id: 'payments', label: 'Payments & Ledger', icon: CreditCard, badge: payments.length },
    { id: 'services', label: 'Services Catalog', icon: Layers, badge: services.length },
    {
      id: 'support',
      label: 'Support Requests',
      icon: MessageSquare,
      badge: summary.openSupportRequests,
    },
  ];

  const filteredProviders =
    providerStatusTab === 'all'
      ? providers
      : providers.filter((p) => p.status === providerStatusTab);

  const filteredCustomers = customers.filter(
    (c) =>
      c.name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.email?.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.area?.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const maxStatusCount = Math.max(1, ...breakdowns.byStatus.map((s) => s.count));
  const maxCategoryCount = Math.max(1, ...breakdowns.byCategory.map((c) => c.count));

  return (
    <div className="min-h-[calc(100vh-4rem)] flex bg-slate-50">
      {/* MOBILE SIDEBAR BACKDROP */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
        />
      )}

      {/* LEFT SIDEBAR NAVIGATION */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Admin Console
            </p>
            <p className="text-sm font-extrabold text-white mt-0.5 truncate">
              {user?.name || 'Sahulat Admin'}
            </p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.highlight
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="bg-slate-800/80 rounded-xl p-3 text-[11px]">
            <p className="text-slate-400">Simulated Marketplace Volume</p>
            <p className="text-sm font-extrabold text-emerald-400 mt-0.5">
              PKR {Number(summary.totalRevenue).toLocaleString()}
            </p>
          </div>
          <button
            onClick={exportBookingsCSV}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Report
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {navItems.find((n) => n.id === activePage)?.label}
              </h1>
              <p className="text-xs text-slate-500">
                Sahulat Marketplace Operations · منتظم کنسول
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActivePage('providers')}
              className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100 cursor-pointer"
            >
              {summary.pendingProviders} Pending Approvals
            </button>
            <button
              onClick={exportBookingsCSV}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* PAGE 1: OVERVIEW & ANALYTICS */}
        {activePage === 'overview' && (
          <div className="space-y-6">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Total Bookings</span>
                  <CalendarCheck2 className="w-5 h-5 text-emerald-600" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {summary.totalBookings}
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                  Across all categories & cities
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Simulated Revenue</span>
                  <Wallet className="w-5 h-5 text-amber-500" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  PKR {Number(summary.totalRevenue).toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {summary.totalPayments} verified wallet settlements
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Verified Providers</span>
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {summary.verifiedProviders}
                  <span className="text-sm font-semibold text-slate-400">
                    {' '}/ {summary.totalProviders}
                  </span>
                </p>
                <p className="text-[11px] text-amber-600 font-semibold mt-1">
                  {summary.pendingProviders} awaiting review
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Active Customers</span>
                  <Users className="w-5 h-5 text-sky-600" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {summary.totalCustomers}
                </p>
                <p className="text-[11px] text-rose-600 font-semibold mt-1">
                  {summary.openSupportRequests} open support tickets
                </p>
              </div>
            </div>

            {/* Visual Breakdown Charts */}
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Bookings by Status */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600" />
                  Bookings by Status
                </h3>
                <div className="space-y-3">
                  {breakdowns.byStatus.map((item) => (
                    <div key={item._id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-700">{item._id}</span>
                        <span className="font-extrabold text-slate-900">{item.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${(item.count / maxStatusCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bookings by Category */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-500" />
                  Bookings & Volume by Category
                </h3>
                <div className="space-y-3">
                  {breakdowns.byCategory.map((item) => (
                    <div key={item._id} className="space-y-1">
                      <div className="flex justify-between text-xs gap-2">
                        <span className="font-semibold text-slate-700 truncate">{item._id}</span>
                        <span className="font-extrabold text-emerald-700 shrink-0">
                          {item.count} · PKR {Number(item.revenue).toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${(item.count / maxCategoryCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bookings by Area */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-600" />
                  Bookings by Area
                </h3>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {breakdowns.byArea.map((item) => (
                    <div
                      key={item._id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <span className="font-semibold text-slate-700 truncate">{item._id}</span>
                      <span className="font-extrabold text-slate-900 bg-white px-2.5 py-0.5 rounded-lg border border-slate-200">
                        {item.count} jobs
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Recent Bookings Preview */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">Recent Marketplace Activity</h3>
                <button
                  onClick={() => setActivePage('bookings')}
                  className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                >
                  View All Bookings
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {bookings.slice(0, 6).map((b) => (
                  <div key={b._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-emerald-700">
                        {b.trackingNumber}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          STATUS_BADGE[b.status] || 'bg-slate-100'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate">{b.serviceTitle}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {b.customer?.name} · {b.area}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PAGE 2: ALL BOOKINGS */}
        {activePage === 'bookings' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 grid sm:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SH-2026- or area..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="Requested">Requested</option>
                <option value="Accepted">Accepted</option>
                <option value="On the way">On the way</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="all">All Categories</option>
                {breakdowns.byCategory.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c._id}
                  </option>
                ))}
              </select>

              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="all">All Areas</option>
                {breakdowns.byArea.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a._id}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tracking</th>
                    <th className="px-4 py-3 font-bold">Service & Schedule</th>
                    <th className="px-4 py-3 font-bold">Customer</th>
                    <th className="px-4 py-3 font-bold">Provider</th>
                    <th className="px-4 py-3 font-bold">Amount</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Audit Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No bookings match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    bookings.map((b) => (
                      <tr key={b._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-extrabold text-emerald-700">
                          {b.trackingNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{b.serviceTitle}</div>
                          <div className="text-[11px] text-slate-500">
                            {b.scheduledDate} · {b.scheduledSlot}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">{b.customer?.name}</div>
                          <div className="text-[11px] text-slate-400">{b.area}</div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {b.provider?.name}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            PKR {Number(b.amount).toLocaleString()}
                          </div>
                          <div
                            className={`text-[10px] font-bold uppercase ${
                              b.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {b.paymentStatus}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border font-bold ${
                              STATUS_BADGE[b.status] || 'bg-slate-100'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setHistoryBooking(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            History ({b.statusHistory?.length || 0})
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAGE 3: PROVIDER VERIFICATION & DIRECTORY */}
        {activePage === 'providers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {['all', 'pending', 'verified', 'rejected'].map((st) => (
                <button
                  key={st}
                  onClick={() => setProviderStatusTab(st)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                    providerStatusTab === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st} (
                  {st === 'all'
                    ? providers.length
                    : providers.filter((p) => p.status === st).length}
                  )
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProviders.map((p) => (
                <div
                  key={p._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{p.user?.name}</h3>
                        <p className="text-xs text-emerald-700 font-semibold">{p.category}</p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          p.status === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">{p.bio}</p>

                    <div className="text-[11px] text-slate-500 space-y-1 bg-slate-50 p-3 rounded-xl">
                      <p>
                        <span className="font-bold text-slate-700">Area:</span> {p.area}
                      </p>
                      <p>
                        <span className="font-bold text-slate-700">Rate:</span> PKR{' '}
                        {Number(p.hourlyRate).toLocaleString()}/hr · {p.experienceYears} yrs exp
                      </p>
                      <p className="flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        <span className="font-bold text-slate-700">
                          {p.averageRating || 0}
                        </span>{' '}
                        ({p.reviewCount || 0} reviews)
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setDocModalProvider(p)}
                    className="w-full py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-emerald-600" />
                    Inspect Document & Verify
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAGE 4: CUSTOMERS & WALLETS */}
        {activePage === 'customers' && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer by name, email, or area..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Customer Name</th>
                    <th className="px-4 py-3 font-bold">Email</th>
                    <th className="px-4 py-3 font-bold">Phone</th>
                    <th className="px-4 py-3 font-bold">Area</th>
                    <th className="px-4 py-3 font-bold">Sahulat Wallet Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.email}</td>
                      <td className="px-4 py-3 text-slate-600">{c.phone || 'N/A'}</td>
                      <td className="px-4 py-3 text-slate-600">{c.area}</td>
                      <td className="px-4 py-3 font-extrabold text-emerald-700">
                        PKR {Number(c.walletBalance || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAGE 5: PAYMENTS & REVENUE LEDGER */}
        {activePage === 'payments' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Receipt #</th>
                    <th className="px-4 py-3 font-bold">Booking</th>
                    <th className="px-4 py-3 font-bold">Customer</th>
                    <th className="px-4 py-3 font-bold">Provider</th>
                    <th className="px-4 py-3 font-bold">Amount</th>
                    <th className="px-4 py-3 font-bold">Idempotency Key</th>
                    <th className="px-4 py-3 font-bold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No wallet payments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((pay) => (
                      <tr key={pay._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-extrabold text-slate-900">
                          {pay.receiptNumber}
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {pay.booking?.trackingNumber || 'N/A'}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{pay.customer?.name}</td>
                        <td className="px-4 py-3 text-slate-700">{pay.provider?.name}</td>
                        <td className="px-4 py-3 font-extrabold text-emerald-700">
                          PKR {Number(pay.amount).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                          {pay.idempotencyKey}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {new Date(pay.paidAt || pay.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAGE 6: SERVICES CATALOG */}
        {activePage === 'services' && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((svc) => (
              <div
                key={svc._id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {svc.category}
                    </span>
                    <span className="text-xs text-slate-500">{svc.titleUrdu}</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-2">{svc.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{svc.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-900">
                    PKR {Number(svc.basePrice).toLocaleString()}
                  </span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    {svc.estimatedDurationMins} mins
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PAGE 7: CUSTOMER SUPPORT REQUESTS */}
        {activePage === 'support' && (
          <div className="space-y-3">
            {supportRequests.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                No customer support requests found.
              </div>
            ) : (
              supportRequests.map((req) => (
                <div
                  key={req._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {req.category}
                      </span>
                      <span className="text-xs text-slate-500">{req.area}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-1.5">{req.subject}</h4>
                    <p className="text-xs text-slate-600 mt-1">{req.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      From: {req.customerName} ({req.customerEmail})
                    </p>
                  </div>
                  <div className="shrink-0">
                    <select
                      value={req.status}
                      onChange={(e) => handleSupportStatus(req._id, e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* DOCUMENT VERIFICATION MODAL */}
      {docModalProvider && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Verify Provider: {docModalProvider.user?.name}
                </h3>
                <p className="text-xs text-slate-500">{docModalProvider.category}</p>
              </div>
              <button
                onClick={() => setDocModalProvider(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p>
                <span className="font-bold">Area:</span> {docModalProvider.area}
              </p>
              <p>
                <span className="font-bold">Rate:</span> PKR {docModalProvider.hourlyRate}/hr
              </p>
              <p>
                <span className="font-bold">CNIC:</span>{' '}
                {docModalProvider.cnicNumber || 'Not specified'}
              </p>
              <p>
                <span className="font-bold">Bio:</span> {docModalProvider.bio || 'N/A'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
              {docModalProvider.documentUrl?.toLowerCase().endsWith('.pdf') ? (
                <div className="p-6 text-center">
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    PDF Verification Document
                  </p>
                  <a
                    href={docModalProvider.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    Open PDF in New Tab
                  </a>
                </div>
              ) : (
                <img
                  src={docModalProvider.documentUrl}
                  alt="Provider Verification Document"
                  className="w-full max-h-60 object-contain bg-white"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Rejection Reason (only if rejecting)
              </label>
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Blurry CNIC image"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => handleVerifyProvider(docModalProvider._id, 'rejected')}
                className="py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
              <button
                onClick={() => handleVerifyProvider(docModalProvider._id, 'verified')}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve & Verify
              </button>
            </div>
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
    </div>
  );
}