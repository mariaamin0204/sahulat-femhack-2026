import { useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Lock, Mail, ArrowRight, Shield } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import SahulatLogo from '../components/SahulatLogo';

export default function Login() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect');
  const fromLocation = location.state?.from
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : null;
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm();

  const onSubmit = async (formData) => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', formData);
      loginSuccess(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name}`);

      const role = data.user.role?.toLowerCase();
      if (role === 'admin') {
        navigate(fromLocation?.startsWith('/admin') || fromLocation?.startsWith('/receipt') ? fromLocation : '/admin', { replace: true });
      } else if (role === 'provider') {
        navigate(fromLocation?.startsWith('/provider') || fromLocation?.startsWith('/receipt') ? fromLocation : '/provider', { replace: true });
      } else {
        navigate(redirectTo || fromLocation || '/customer', { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email) => {
    setValue('email', email);
    setValue('password', 'Password123');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <SahulatLogo />
          <h1 className="text-2xl font-extrabold text-slate-900 pt-2">Sign in to Sahulat</h1>
          <p className="text-xs text-slate-500">
            Access your Customer Wallet, Provider Jobs, or Admin Console
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-600" />
            Quick Fill Seeded Demo Accounts
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('customer@sahulat.pk')}
              className="py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => fillDemo('provider@sahulat.pk')}
              className="py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Provider
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@sahulat.pk')}
              className="py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                placeholder="you@sahulat.pk"
                {...register('email', { required: 'Email is required' })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                placeholder="Enter your password"
                {...register('password', { required: 'Password is required' })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
          >
            <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          New to Sahulat?{' '}
          <Link to="/signup" className="font-bold text-emerald-600 hover:underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}