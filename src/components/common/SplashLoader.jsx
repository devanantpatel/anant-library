import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

export default function SplashLoader({ onFinish }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => onFinish(), 280);
          return 100;
        }
        return prev + 10;
      });
    }, 110);

    return () => clearInterval(interval);
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#2B1C14] via-[#241811] to-[#170E09] text-[#F5EBD6] flex flex-col items-center justify-between px-6 py-10 select-none">
      {/* Top Spacer */}
      <div className="h-4" />

      {/* Center Emblem, Title & Tagline */}
      <div className="flex flex-col items-center text-center max-w-md">
        <div className="relative mb-5">
          <div className="absolute inset-0 bg-[#E5B869]/25 blur-2xl rounded-full scale-125" />
          <svg
            viewBox="0 0 160 120"
            className="w-36 h-28 relative drop-shadow-[0_0_18px_rgba(229,184,105,0.55)]"
            fill="none"
          >
            {/* Golden Infinity Loop */}
            <path
              d="M52 46C38 46 28 36 28 25C28 14 38 6 50 6C63 6 73 17 80 25C87 33 97 46 110 46C122 46 132 36 132 25C132 14 122 6 110 6C97 6 87 17 80 25C73 33 63 46 52 46Z"
              stroke="url(#goldGrad)"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            {/* Open Book Pages */}
            <path
              d="M80 62C64 52 42 52 24 58V96C42 90 64 90 80 100C96 90 118 90 136 96V58C118 52 96 52 80 62Z"
              fill="url(#pageGrad)"
              stroke="#E5B869"
              strokeWidth="2.5"
            />
            <path d="M80 62V100" stroke="#8B5A32" strokeWidth="2" />
            <circle cx="80" cy="10" r="2" fill="#F5EBD6" />
            <circle cx="20" cy="40" r="1.8" fill="#E5B869" />
            <circle cx="142" cy="36" r="2" fill="#E5B869" />
            <defs>
              <linearGradient id="goldGrad" x1="28" y1="6" x2="132" y2="46" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5EBD6" />
                <stop offset="0.5" stopColor="#E5B869" />
                <stop offset="1" stopColor="#B88330" />
              </linearGradient>
              <linearGradient id="pageGrad" x1="24" y1="54" x2="136" y2="98" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5EBD6" />
                <stop offset="1" stopColor="#D6BE96" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <h1 className="font-serif-display text-4xl sm:text-5xl font-bold tracking-tight text-[#E5B869] drop-shadow">
          AnantLibrary
        </h1>

        <p className="mt-3 text-sm sm:text-base text-[#F5EBD6]/90 font-medium leading-relaxed">
          Infinite Books. Seamless Offline Reading.
          <br />
          Anywhere, Anytime.
        </p>
        <p className="mt-1.5 text-xs text-[#E5B869]/80 tracking-wide">
          अनंत पुस्तकालय • Bina Internet, Kahin Bhi, Kabhi Bhi
        </p>
      </div>

      {/* Circular Golden Book-Pages Ring Loader */}
      <div className="flex flex-col items-center">
        <div className="relative w-20 h-20 flex items-center justify-center mb-4">
          <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#E5B869]/60 animate-spin-slow" />
          <div className="absolute w-14 h-14 rounded-full border-2 border-t-[#E5B869] border-r-[#E5B869]/40 border-b-transparent border-l-transparent animate-spin" />
          <span className="absolute text-xs font-bold text-[#E5B869]">{progress}%</span>
        </div>

        <p className="text-sm font-medium text-[#F5EBD6]">Loading your shelf offline...</p>
        <p className="text-xs text-[#F5EBD6]/60 mt-1">IndexedDB • Ready {progress}%</p>
      </div>

      {/* Clickable Developer Credit Footer */}
      <div className="text-center">
        <p className="text-xs text-[#F5EBD6]/70 tracking-wider">
          Designed &amp; Developed by{' '}
          <a
            href="https://github.com/devanantpatel"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#E5B869] font-bold hover:underline"
          >
            AnantPatel
            <ExternalLink className="w-3 h-3" />
          </a>
        </p>
      </div>
    </div>
  );
}