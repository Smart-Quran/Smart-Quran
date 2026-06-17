'use client';

import { useState } from 'react';
import { useAuthStore } from '@/store/authStore';

interface Props {
  feature: string;        // e.g. "Audio Recitation"
  icon: string;           // e.g. "🎙️"
  onClose: () => void;
}

export function LoginPrompt({ feature, icon, onClose }: Props) {
  const { loginAsGuest, isLoading } = useAuthStore();
  const [error, setError] = useState('');

  const handleGuest = async () => {
    setError('');
    try {
      await loginAsGuest();
      onClose();
    } catch {
      setError('Failed to connect. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 mb-4 sm:mb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Icon + title */}
        <div className="text-center mb-5">
          <div className="text-4xl mb-3">{icon}</div>
          <h2 className="text-base font-semibold text-slate-100">{feature}</h2>
          <p className="text-sm text-slate-400 mt-1">
            Sign in to unlock this feature and save your preferences.
          </p>
        </div>

        {/* What you get */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 mb-5">
          <p className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">With an account you get</p>
          <ul className="space-y-1.5">
            {['🔊 Audio recitation with 40+ reciters', '✨ Verse Insights (word analysis + tafseer)', '⚙️ Saved preferences & settings'].map((item) => (
              <li key={item} className="text-xs text-slate-300 flex items-center gap-2">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Telegram login */}
        <a
          href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'smartquran_bot'}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#2481cc] hover:bg-[#1a6aaa] text-white text-sm font-medium transition-colors mb-3"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.941z"/>
          </svg>
          Continue with Telegram
        </a>

        {/* Guest option */}
        <button
          onClick={handleGuest}
          disabled={isLoading}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-sm transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Connecting…' : 'Continue as Guest'}
        </button>

        {error && <p className="text-red-400 text-xs text-center mt-2">{error}</p>}

        <button
          onClick={onClose}
          className="w-full mt-3 text-xs text-slate-600 hover:text-slate-400 transition-colors"
        >
          Maybe later — keep browsing
        </button>
      </div>
    </div>
  );
}
