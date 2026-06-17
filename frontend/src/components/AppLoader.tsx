'use client';

import { useAuthStore } from '@/store/authStore';

export function AppLoader({ children }: { children: React.ReactNode }) {
  const { isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-slate-950 z-50">
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-900 to-slate-800 border border-emerald-800/40 flex items-center justify-center mb-5 shadow-2xl"
        >
          <span
            className="font-arabic text-3xl"
            style={{ color: 'var(--color-gold)', fontFamily: "'Noto Naskh Arabic', serif" }}
          >
            ق
          </span>
        </div>
        <div className="w-8 h-8 border-2 border-slate-700 border-t-emerald-500 rounded-full animate-spin mb-4" />
        <p className="text-slate-500 text-xs tracking-widest uppercase">Smart Quran</p>
      </div>
    );
  }

  return <>{children}</>;
}
