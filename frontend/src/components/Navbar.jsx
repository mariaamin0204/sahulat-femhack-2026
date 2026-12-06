import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Wallet,
  LogOut,
  LayoutDashboard,
  CheckCheck,
  Search,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SahulatLogo from './SahulatLogo';

export default function Navbar() {
  const {
    user,
    notifications,
    unreadCount,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const bellRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'provider'
      ? '/provider'
      : '/customer';

  const handleLogout = () => {
    logout();
    setBellOpen(false);
    setMobileOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="md:flex-1 flex items-center">
          <Link to="/" className="hover:opacity-95 transition">
            <SahulatLogo />
          </Link>
        </div>

        <nav className="hidden md:flex items-center justify-center gap-6 text-sm font-medium text-slate-600 shrink-0">
          <Link to="/" className="hover:text-emerald-600 transition">
            Explore Services
          </Link>
          <Link
            to="/track/SH-2026-0001"
            className="flex items-center gap-1 hover:text-emerald-600 transition"
          >
            <Search className="w-4 h-4" />
            Track Order
          </Link>
          {user && (
            <Link
              to={dashboardPath}
              className="flex items-center gap-1.5 text-emerald-700 font-semibold hover:text-emerald-800 transition"
            >
              <LayoutDashboard className="w-4 h-4" />
              {user.role === 'admin'
                ? 'Admin Console'
                : user.role === 'provider'
                ? 'Provider Hub'
                : 'My Dashboard'}
            </Link>
          )}
        </nav>

        <div className="hidden md:flex md:flex-1 items-center justify-end gap-3">
          {user ? (
            <>
              {user.role === 'customer' && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>PKR {Number(user.walletBalance || 0).toLocaleString()}</span>
                </div>
              )}

              <div className="relative" ref={bellRef}>
                <button
                  onClick={() => setBellOpen((o) => !o)}
                  className="relative p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">Notifications</h4>
                        <p className="text-xs text-slate-500">{unreadCount} unread updates</p>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllNotificationsRead}
                          className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            onClick={() => !n.isRead && markNotificationRead(n._id)}
                            className={`p-3.5 transition cursor-pointer ${
                              n.isRead ? 'bg-white' : 'bg-emerald-50/60 hover:bg-emerald-50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold text-slate-900">{n.title}</p>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1.5">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900 leading-none">{user.name}</p>
                  <p className="text-[11px] font-medium text-emerald-700 capitalize flex items-center justify-end gap-0.5 mt-0.5">
                    <ShieldCheck className="w-3 h-3" />
                    {user.role}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-emerald-700 transition"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="block text-sm font-medium text-slate-700"
          >
            Explore Services
          </Link>
          <Link
            to="/track/SH-2026-0001"
            onClick={() => setMobileOpen(false)}
            className="block text-sm font-medium text-slate-700"
          >
            Track Order
          </Link>
          {user ? (
            <>
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="block text-sm font-bold text-emerald-700"
              >
                Go to Dashboard ({user.role})
              </Link>
              {user.role === 'customer' && (
                <p className="text-xs font-bold text-emerald-800">
                  Wallet: PKR {Number(user.walletBalance || 0).toLocaleString()}
                </p>
              )}
              <button
                onClick={handleLogout}
                className="text-sm font-semibold text-rose-600"
              >
                Sign Out
              </button>
            </>
          ) : (
            <div className="flex gap-3 pt-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}