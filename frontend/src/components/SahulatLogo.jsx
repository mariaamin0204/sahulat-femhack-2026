export default function SahulatLogo({ showUrdu = true, size = 'md' }) {
  const iconSize = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const titleSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="12" fill="#059669" />
        <circle cx="15" cy="20" r="7" fill="#FFFFFF" fillOpacity="0.95" />
        <circle cx="24" cy="20" r="7" fill="#F59E0B" fillOpacity="0.9" />
        <path
          d="M17.5 20L19.5 22L23.5 18"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <div className="flex items-baseline gap-1.5">
          <span className={`${titleSize} font-extrabold tracking-tight text-slate-900`}>
            Sahulat
          </span>
          {showUrdu && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
              سہولت
            </span>
          )}
        </div>
        <p className="text-[11px] font-medium text-slate-500">
          One App for Everyday Services
        </p>
      </div>
    </div>
  );
}