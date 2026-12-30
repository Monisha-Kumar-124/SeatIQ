interface SeatIQLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  lightText?: boolean;
}

export function SeatIQLogo({ size = 'md', showTagline = false, lightText = false }: SeatIQLogoProps) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 44 : 34;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="11"
          fill={lightText ? 'rgba(255,255,255,0.14)' : '#ECFDF5'}
        />
        {/* Clean Bus Seat Mark matching Home Screen.png reference */}
        <path
          d="M12.5 11.5C12.5 10.6716 13.1716 10 14 10H15.8C16.56 10 17.2 10.57 17.29 11.32L18.55 21.5H26.5C27.8807 21.5 29 22.6193 29 24V26.2C29 26.92 28.42 27.5 27.7 27.5H16.6C15.32 27.5 14.24 26.54 14.1 25.27L12.5 11.5Z"
          fill={lightText ? '#34D399' : '#0D9488'}
        />
        <path
          d="M16.5 27.5L15 31.5M26.5 27.5L28 31.5"
          stroke={lightText ? '#E2E8F0' : '#0F172A'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M21 15.5L23.5 18L28.5 12.5"
          stroke={lightText ? '#FFFFFF' : '#0F172A'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-none">
        <div className={`font-extrabold tracking-tight ${textSize}`}>
          <span className={lightText ? 'text-white' : 'text-slate-900 dark:text-white'}>Seat</span>
          <span className="text-teal-600 dark:text-teal-400">IQ</span>
        </div>
        {showTagline && (
          <p
            className={`text-[11px] font-medium mt-0.5 ${
              lightText ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Standing Is Optional.
          </p>
        )}
      </div>
    </div>
  );
}
