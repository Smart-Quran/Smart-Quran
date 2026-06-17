'use client';

import Link from 'next/link';
import { useAuthStore } from '@/store/authStore';

export function Header() {
  const { user } = useAuthStore();

  return (
    <header className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-slate-800/60">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-800 to-slate-800 border border-emerald-700/30 flex items-center justify-center">
          <span className="text-xs font-arabic" style={{ color: 'var(--color-gold)' }}>ق</span>
        </div>
        <span className="text-sm font-semibold text-slate-200">Smart Quran</span>
      </div>

      <div className="flex items-center gap-3">
        <Link href="/search" className="text-slate-400 hover:text-slate-200 transition-colors" aria-label="Search">🔍</Link>
        <Link href="/settings" className="text-slate-400 hover:text-slate-200 transition-colors" aria-label="Settings">⚙️</Link>
        {user ? (
          <span className="text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded-full">
            {user.first_name}{user.id < 0 ? ' (Guest)' : ''}
          </span>
        ) : (
          <Link
            href="/settings"
            className="text-xs text-emerald-400 hover:text-emerald-300 bg-emerald-950/40 border border-emerald-800/40 px-2.5 py-1 rounded-full transition-colors"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
