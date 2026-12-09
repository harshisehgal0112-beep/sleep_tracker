import React from 'react';

interface SomniaLogoProps {
  size?: number;
  className?: string;
}

export const SomniaLogo: React.FC<SomniaLogoProps> = ({ size = 32, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="somniaMoonGrad" x1="8" y1="6" x2="30" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0E7FF" />
          <stop offset="55%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="somniaOrbitGrad" x1="4" y1="28" x2="36" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5B4FC" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {/* Subtle orbital ring */}
      <ellipse
        cx="20"
        cy="20"
        rx="17"
        ry="7.5"
        transform="rotate(-24 20 20)"
        stroke="url(#somniaOrbitGrad)"
        strokeWidth="1.4"
      />
      {/* Crescent moon */}
      <path
        d="M23.5 9.2C18.2 9.2 13.9 13.5 13.9 18.8C13.9 24.1 18.2 28.4 23.5 28.4C25.3 28.4 27 27.9 28.4 27C26.4 29.7 23.1 31.4 19.4 31.4C13.2 31.4 8.2 26.4 8.2 20.2C8.2 14 13.2 9 19.4 9C20.8 9 22.2 9.1 23.5 9.2Z"
        fill="url(#somniaMoonGrad)"
      />
      {/* Four-point stars */}
      <path
        d="M29.5 10L30.3 12.2L32.5 13L30.3 13.8L29.5 16L28.7 13.8L26.5 13L28.7 12.2L29.5 10Z"
        fill="#FDE68A"
      />
      <circle cx="32.5" cy="24.5" r="1.3" fill="#C7D2FE" />
      <circle cx="11.5" cy="10.5" r="1" fill="#A5B4FC" />
    </svg>
  );
};
