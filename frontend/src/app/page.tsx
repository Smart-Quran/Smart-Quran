'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SurahList } from '@/components/SurahList';
import { Header } from '@/components/Header';
import { useAuthStore } from '@/store/authStore';
import { useBookmarkStore } from '@/store/bookmarkStore';
import { quranApi } from '@/lib/api';

interface Juz {
  juz_number: number;
  verse_mapping: Record<string, string>;
  verses_count: number;
}

type Tab = 'surah' | 'juz';

export default function Home() {
  const { user }                   = useAuthStore();
  const { lastRead, load, loaded } = useBookmarkStore();
  const [tab, setTab]              = useState<Tab>('surah');
  const [juzs, setJuzs]           = useState<Juz[]>([]);
  const [juzLoading, setJuzLoading] = useState(false);

  useEffect(() => { if (user) load(); }, [user]); // eslint-disable-line

  useEffect(() => {
    if (tab === 'juz' && juzs.length === 0) {
      setJuzLoading(true);
      quranApi.getJuzs()
        .then((r) => setJuzs(r.data.juzs ?? []))
        .finally(() => setJuzLoading(false));
    }
  }, [tab]); // eslint-disable-line

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 px-4 pb-8">

        {/* Continue reading */}
        {user && loaded && lastRead && (
          <Link
            href={`/ayah/${lastRead.verseKey}`}
            className="flex items-center gap-3 mt-4 px-4 py-3 bg-emerald-950/40 border border-emerald-800/40 rounded-xl hover:bg-emerald-950/60 transition-colors"
          >
            <span className="text-lg">📌</span>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-emerald-400 font-medium">Continue reading</p>
              <p className="text-xs text-slate-400 mt-0.5 truncate">Last read: {lastRead.verseKey}</p>
            </div>
            <span className="text-slate-500 text-xs">›</span>
          </Link>
        )}

        {/* Tab switcher */}
        <div className="flex mt-4 mb-1 bg-slate-900/60 border border-slate-800 rounded-xl p-1">
          {(['surah', 'juz'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors capitalize ${
                tab === t
                  ? 'bg-emerald-800/60 text-emerald-300 border border-emerald-700/40'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {t === 'surah' ? '📖 Surahs' : '📑 Juz'}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === 'surah' && <SurahList />}

        {tab === 'juz' && (
          juzLoading ? (
            <div className="mt-4 space-y-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 animate-pulse" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-slate-800 rounded animate-pulse w-1/4" />
                    <div className="h-2.5 bg-slate-800/60 rounded animate-pulse w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-2 space-y-1">
              {juzs.map((juz) => {
                const surahs = Object.keys(juz.verse_mapping);
                return (
                  <Link
                    key={juz.juz_number}
                    href={`/juz/${juz.juz_number}`}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-slate-800/60 transition-colors group"
                  >
                    <div className="w-10 h-10 flex-shrink-0 rounded-xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center">
                      <span className="text-xs font-bold text-emerald-400 leading-none">{juz.juz_number}</span>
                      <span className="text-[9px] text-slate-600 leading-none mt-0.5">JUZ</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 group-hover:text-white">
                        Juz {juz.juz_number}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        Surah {surahs[0]}{surahs.length > 1 ? ` → ${surahs[surahs.length - 1]}` : ''}
                        {' · '}{juz.verses_count} verses
                      </p>
                    </div>
                    <span className="text-xs text-slate-600 group-hover:text-emerald-500 transition-colors">›</span>
                  </Link>
                );
              })}
            </div>
          )
        )}
      </main>
    </div>
  );
}
