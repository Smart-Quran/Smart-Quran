'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/store/authStore';
import { useBookmarkStore } from '@/store/bookmarkStore';
import { LoginPrompt } from '@/components/LoginPrompt';

export default function BookmarksPage() {
  const { user }                        = useAuthStore();
  const { bookmarks, lastRead, load, toggle } = useBookmarkStore();

  useEffect(() => { if (user) load(); }, [user]); // eslint-disable-line

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
          <h1 className="text-sm font-semibold text-slate-100">Bookmarks</h1>
        </div>
        <LoginPrompt feature="Bookmarks" icon="🔖" onClose={() => {}} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
        <h1 className="text-sm font-semibold text-slate-100">Bookmarks</h1>
        <p className="text-xs text-slate-500">{bookmarks.length} saved verses</p>
      </div>

      <main className="flex-1 px-4 pb-8">
        {bookmarks.length === 0 ? (
          <div className="text-center mt-16 text-slate-600">
            <p className="text-3xl mb-3">🔖</p>
            <p className="text-sm">No bookmarks yet</p>
            <p className="text-xs mt-1 text-slate-700">Tap the bookmark icon on any verse to save it</p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {bookmarks.map((key) => {
              const [s, a] = key.split(':');
              return (
                <div key={key} className="flex items-center gap-3 bg-slate-900/60 border border-slate-800 rounded-xl px-4 py-3">
                  <Link href={`/ayah/${key}`} className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200">{key}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Surah {s} · Verse {a}</p>
                  </Link>
                  <button
                    onClick={() => toggle(key, parseInt(s))}
                    className="text-yellow-400 hover:text-slate-500 transition-colors text-base"
                  >
                    🔖
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
