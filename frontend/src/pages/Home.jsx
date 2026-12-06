import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import {
  ShieldCheck,
  Clock,
  Wallet,
  Sparkles,
  Wrench,
  HeartPulse,
  GraduationCap,
  Droplets,
  Zap,
  Star,
  MapPin,
  ChevronDown,
  ArrowRight,
  CheckCircle2,
  Lock,
  FileCheck2,
  Radio,
} from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import SahulatLogo from '../components/SahulatLogo';

const CATEGORIES = [
  { name: 'Electrician & AC Repair', urdu: 'الیکٹریشن اور اے سی', icon: Zap, color: 'bg-amber-50 text-amber-600 border-amber-200' },
  { name: 'Health & Care', urdu: 'ہوم ہیلتھ کیئر', icon: HeartPulse, color: 'bg-rose-50 text-rose-600 border-rose-200' },
  { name: 'Home Cleaning', urdu: 'گھر کی صفائی', icon: Sparkles, color: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  { name: 'Plumbing & Sanitary', urdu: 'پلمبنگ مرمت', icon: Droplets, color: 'bg-sky-50 text-sky-600 border-sky-200' },
  { name: 'Tutoring', urdu: 'ہوم ٹیوشن', icon: GraduationCap, color: 'bg-indigo-50 text-indigo-600 border-indigo-200' },
  { name: 'Appliance Repair', urdu: 'آلات کی مرمت', icon: Wrench, color: 'bg-slate-100 text-slate-700 border-slate-200' },
];

const POLICIES_FAQ = [
  {
    q: 'How does Sahulat verify service providers? (تصدیق کا طریقہ کار)',
    a: 'Every Sahulat provider submits CNIC and skill credentials through our secure upload portal. Our Admin team manually verifies each document before granting the green Verified Badge.',
  },
  {
    q: 'How does Sahulat Wallet prevent double charges?',
    a: 'All Sahulat Wallet payments use cryptographic idempotency keys stored in MongoDB. Even if your internet drops or you tap Pay twice, you are never charged more than once for a booking.',
  },
  {
    q: 'Can I track my booking status in real time?',
    a: 'Yes! You receive live notifications as your booking progresses through Requested, Accepted, On the way, In Progress, and Completed. Every status change is saved in an immutable audit log.',
  },
  {
    q: 'What is Sahulat cancellation and refund policy?',
    a: 'Customers may cancel any booking free of charge while it is in Requested or Accepted state before the provider dispatches.',
  },
];

export default function Home() {
  const { user } = useAuth();
  const [providers, setProviders] = useState([]);
  const [services, setServices] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [openFaq, setOpenFaq] = useState(0);
  const heroRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.hero-animate', {
        y: 24,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power3.out',
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  // Load each resource independently for fastest first paint
  useEffect(() => {
    api
      .get('/services')
      .then((res) => setServices(res.data.services || []))
      .catch(() => {})
      .finally(() => setLoadingServices(false));

    api
      .get('/providers')
      .then((res) => setProviders(res.data.providers || []))
      .catch(() => {})
      .finally(() => setLoadingProviders(false));

    api
      .get('/reviews')
      .then((res) => setReviews(res.data.reviews || []))
      .catch(() => {});
  }, []);

  const filteredServices =
    selectedCategory === 'all'
      ? services
      : services.filter((s) =>
          s.category?.toLowerCase().includes(selectedCategory.toLowerCase())
        );

  const filteredProviders =
    selectedCategory === 'all'
      ? providers
      : providers.filter((p) =>
          p.category?.toLowerCase().includes(selectedCategory.toLowerCase())
        );

  const ctaTarget = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'provider'
      ? '/provider'
      : '/customer'
    : '/signup';

  return (
    <div ref={heroRef} className="min-h-screen flex flex-col">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="hero-animate inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Pakistan’s Verified Household & Health Super App · سہولت</span>
            </div>

            <h1 className="hero-animate text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Trusted Everyday Services at Your{' '}
              <span className="text-emerald-400">Doorstep</span>
            </h1>

            <p className="hero-animate text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Book CNIC-verified electricians, AC technicians, home nurses, tutors, and cleaners across Karachi, Lahore & Islamabad. Track every step live and pay securely with Sahulat Wallet.
            </p>

            <div className="hero-animate flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={ctaTarget}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/25 transition"
              >
                <span>{user ? 'Open My Dashboard' : 'Book a Service Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition"
              >
                Join as a Provider · سروس فراہم کریں
              </Link>
            </div>

            <div className="hero-animate grid grid-cols-3 gap-4 pt-6 border-t border-white/10 max-w-lg">
              <div>
                <p className="text-2xl font-extrabold text-white">100%</p>
                <p className="text-xs text-slate-400">Verified Specialists</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-amber-400">Live</p>
                <p className="text-xs text-slate-400">Real-Time Tracking</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-emerald-400">PKR 15k</p>
                <p className="text-xs text-slate-400">Starter Wallet Credit</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 hero-animate">
            <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-emerald-300 font-bold">
                    Live Order Lifecycle
                  </p>
                  <p className="text-lg font-bold text-white mt-0.5">SH-2026-0001</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30">
                  On the way
                </span>
              </div>

              <div className="space-y-3">
                {[
                  { label: 'Requested', urdu: 'درخواست موصول', done: true },
                  { label: 'Accepted by Verified Pro', urdu: 'ماہر نے قبول کیا', done: true },
                  { label: 'On the way to your area', urdu: 'راستے میں ہیں', done: true },
                  { label: 'In Progress & Completed', urdu: 'کام مکمل', done: false },
                ].map((step, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between p-3 rounded-xl border ${
                      step.done
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-white'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2
                        className={`w-4 h-4 ${step.done ? 'text-emerald-400' : 'text-slate-500'}`}
                      />
                      <span className="text-xs font-semibold">{step.label}</span>
                    </div>
                    <span className="text-[11px] opacity-80">{step.urdu}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-amber-400" />
                  Idempotent Wallet Pay
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  Instant Receipt
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICE CATEGORIES */}
      <section id="categories" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Categories · خدمات کی اقسام
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              What do you need help with today?
            </h2>
          </div>
          {selectedCategory !== 'all' && (
            <button
              onClick={() => setSelectedCategory('all')}
              className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => setSelectedCategory(active ? 'all' : cat.name)}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 shadow-md ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-sm'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3 ${cat.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{cat.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{cat.urdu}</p>
              </button>
            );
          })}
        </div>

        {/* Popular Services Catalog (Instant Filter + Skeleton) */}
        {loadingServices ? (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3"
              >
                <div className="h-4 w-28 bg-slate-200 rounded-full" />
                <div className="h-5 w-48 bg-slate-200 rounded-lg" />
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-2/3 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : (
          filteredServices.length > 0 && (
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServices.slice(0, 6).map((svc) => {
                const serviceTarget = `/customer?category=${encodeURIComponent(svc.category)}`;
                const serviceLink = user
                  ? user.role === 'customer'
                    ? serviceTarget
                    : ctaTarget
                  : `/login?redirect=${encodeURIComponent(serviceTarget)}`;

                return (
                  <div
                    key={svc._id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between hover:shadow-md transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                          {svc.category}
                        </span>
                        <span className="text-xs text-slate-500">{svc.titleUrdu}</span>
                      </div>
                      <h4 className="text-base font-bold text-slate-900 mt-3">{svc.title}</h4>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{svc.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900">
                        PKR {Number(svc.basePrice).toLocaleString()}
                      </span>
                      <Link
                        to={serviceLink}
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                      >
                        Book Service <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </section>

      {/* VERIFIED PROVIDERS */}
      <section id="providers" className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Verified Professionals · تصدیق شدہ ماہرین
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Top Rated & Background Checked
            </h2>
          </div>

          {loadingProviders ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-52 rounded-2xl border border-slate-200 bg-slate-50 p-5 animate-pulse space-y-3"
                >
                  <div className="h-5 w-40 bg-slate-200 rounded" />
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-full bg-slate-200 rounded" />
                  <div className="h-3 w-3/4 bg-slate-200 rounded" />
                </div>
              ))}
            </div>
          ) : filteredProviders.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
              No verified providers match this filter yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProviders.slice(0, 6).map((prov) => {
                const reviewCount = prov.reviewCount || 1;
                const bookTarget = `/customer?providerId=${prov._id}`;
                const bookLink = user
                  ? user.role === 'customer'
                    ? bookTarget
                    : ctaTarget
                  : `/login?redirect=${encodeURIComponent(bookTarget)}`;

                return (
                  <div
                    key={prov._id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 hover:bg-white hover:shadow-lg transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {prov.user?.name || 'Sahulat Specialist'}
                          </h3>
                          <p className="text-xs font-medium text-emerald-700">{prov.category}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Verified
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 mt-3 line-clamp-2">
                        {prov.bio || 'Trusted specialist serving residential households.'}
                      </p>

                      <div className="flex items-center gap-4 mt-4 text-xs text-slate-600">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {prov.area}
                        </span>
                        <span className="flex items-center gap-1 font-bold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          {prov.averageRating || 4.8} ({reviewCount}{' '}
                          {reviewCount === 1 ? 'review' : 'reviews'})
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-slate-500 block">Rate</span>
                        <span className="text-sm font-extrabold text-slate-900">
                          PKR {Number(prov.hourlyRate).toLocaleString()}/hr
                        </span>
                      </div>
                      <Link
                        to={bookLink}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold transition"
                      >
                        Book Now
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* REVIEWS */}
      {reviews.length > 0 && (
        <section id="reviews" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
              Customer Voices · صارفین کی آراء
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Loved by Pakistani Households
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {reviews.slice(0, 3).map((rev) => (
              <div key={rev._id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">"{rev.comment}"</p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{rev.customer?.name || 'Customer'}</span>
                  <span className="text-slate-500">{rev.providerProfile?.category || 'Service'}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* POLICIES & FAQ */}
      <section id="faq" className="py-16 bg-slate-100/80 border-t border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Policies & FAQ · قوانین و سوالات
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Trust, Safety & Payment Guarantees
            </h2>
          </div>

          <div className="space-y-3">
            {POLICIES_FAQ.map((item, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="text-sm font-bold text-slate-900">{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 transition-transform ${
                      openFaq === idx ? 'rotate-180 text-emerald-600' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CAL.COM INSPIRED HEIGHTED FOOTER WITH GIANT SAHULAT WORDMARK */}
      <footer className="mt-auto bg-[#070B0E] text-slate-300 pt-20 pb-0 overflow-hidden border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-10 pb-16">
            <div className="col-span-2 md:col-span-4 space-y-4">
              <div className="inline-block bg-white px-3.5 py-2 rounded-2xl">
                <SahulatLogo size="sm" />
              </div>
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                Pakistan’s trusted everyday services super app for verified home maintenance, health care, cleaning, and tutoring across Karachi, Lahore & Islamabad.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-emerald-400">
                  Karachi
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-emerald-400">
                  Lahore
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-emerald-400">
                  Islamabad
                </span>
              </div>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Platform Pages
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li>
                  <Link to="/" className="hover:text-emerald-400 transition">
                    Home Page
                  </Link>
                </li>
                <li>
                  <Link to="/track/SH-2026-0001" className="hover:text-emerald-400 transition">
                    Public Order Tracker
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-emerald-400 transition">
                    Sign In Portal
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-emerald-400 transition">
                    Create Account
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Role Dashboards
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li>
                  <Link to="/customer" className="hover:text-emerald-400 transition">
                    Customer & Wallet
                  </Link>
                </li>
                <li>
                  <Link to="/provider" className="hover:text-emerald-400 transition">
                    Provider Hub
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-emerald-400 transition">
                    Admin Console
                  </Link>
                </li>
                <li>
                  <a href="#providers" className="hover:text-emerald-400 transition">
                    Verified Directory
                  </a>
                </li>
              </ul>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Services
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li>
                  <a href="#categories" className="hover:text-emerald-400 transition">
                    Electrician & AC Repair
                  </a>
                </li>
                <li>
                  <a href="#categories" className="hover:text-emerald-400 transition">
                    Home Health & Nursing
                  </a>
                </li>
                <li>
                  <a href="#categories" className="hover:text-emerald-400 transition">
                    Deep Home Cleaning
                  </a>
                </li>
                <li>
                  <a href="#categories" className="hover:text-emerald-400 transition">
                    Plumbing & Tutoring
                  </a>
                </li>
              </ul>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Trust & Docs
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li>
                  <a href="#faq" className="hover:text-emerald-400 transition">
                    Verification Policy
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-emerald-400 transition">
                    Wallet Idempotency
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-emerald-400 transition">
                    Cancellation Rules
                  </a>
                </li>
                <li>
                  <a href="#reviews" className="hover:text-emerald-400 transition">
                    Customer Reviews
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800/90 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-slate-400">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                CNIC Verified
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
                <Lock className="w-4 h-4 text-amber-400" />
                JWT + RBAC
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                Idempotent Wallet
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
                <Radio className="w-4 h-4 text-sky-400" />
                Live Polling Sync
              </span>
            </div>

            <div className="text-center md:text-right text-xs text-slate-500 space-y-1">
              <p>© 2026 Sahulat Super App (سہولت). All rights reserved.</p>
              <p className="text-[11px]">
                Built for Saylani FemHack 2026 · MWAD Final · Synthetic Data & Simulated Wallet
              </p>
            </div>
          </div>
        </div>

        <div className="relative mt-4 pt-2 overflow-hidden select-none pointer-events-none flex justify-center">
          <div
            aria-hidden="true"
            className="text-[22vw] sm:text-[19vw] lg:text-[16.5rem] font-black tracking-tighter leading-[0.74] text-transparent bg-clip-text bg-gradient-to-r from-emerald-400/30 via-amber-300/25 to-emerald-500/30 translate-y-[12%]"
          >
            Sahulat
          </div>
        </div>
      </footer>
    </div>
  );
}