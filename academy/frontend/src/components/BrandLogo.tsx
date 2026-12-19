import React from 'react';

interface BrandLogoProps {
  theme?: 'dark' | 'light';
  subtitle?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  theme = 'dark',
  subtitle = 'Systems & Software',
}) => {
  const isDark = theme === 'dark';
  const markSrc = isDark ? '/images/es-mark-white-sm.png' : '/images/es-mark-sm.png';
  const textPrimary = isDark ? 'text-white' : 'text-[#1e3a5f]';
  const textAccent = isDark ? 'text-[#00ff88]' : 'text-[#007a3d]';

  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div className="flex-shrink-0">
        <img
          src={markSrc}
          alt="ExtremeSolutions ES Mark"
          width={64}
          height={32}
          loading={isDark ? 'lazy' : 'eager'}
          decoding="async"
          className="h-7 sm:h-8 w-auto object-contain"
        />
      </div>
      <div className="flex flex-col">
        <span className={`text-sm sm:text-base font-bold tracking-tight leading-none ${textPrimary}`}>
          EXTREME<span className={`font-extrabold ${textAccent} ml-1`}>SOLUTIONS</span>
        </span>
        <span
          className={`text-[9px] uppercase tracking-[0.25em] mt-0.5 ${
            isDark ? 'text-white/60' : 'text-[#1e3a5f]/65'
          }`}
        >
          {subtitle}
        </span>
      </div>
    </div>
  );
};
