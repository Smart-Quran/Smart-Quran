'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { quranApi } from '@/lib/api';

interface Juz {
  id: number;
  juz_number: number;
  verse_mapping: Record<string, string>;
  first_verse_id: number;
  last_verse_id: number;
  verses_count: number;
}

export default function JuzPage() {
  const [juzs, setJuzs]     = useState<Juz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    quranApi.getJuzs()
      .then((r) => setJuzs(r.data.juzs ?? []))
      .catch(() => setError('Failed to load Juz list'))
      .finally(() => setLoading(false));
  }, []);

  const firstSurah = (juz: Juz) => {
    const keys = Object.keys(juz.verse_mapping);
    return keys[0] ?? '';
  };

  const lastSurah = (juz: Juz) => {
    const keys = Object.keys(juz.verse_mapping);
    return keys[keys.length - 1] ?? '';
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
        <h1 className="text-sm font-semibold text-slate-100">Juz</h1>
        <p className="text-xs text-slate-500">30 parts of the Holy Quran</p>
      </div>

      <main className="flex-1 px-4 pb-8">
        {loading && (
          <div className="mt-4 space-y-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 animate-pulse" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 bg-slate-800 rounded animate-pulse w-1/4" />
                  <div className="h-2.5 bg-slate-800/60 rounded animate-pulse w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && <p className="text-red-400 text-sm text-center mt-10">{error}</p>}

        {!loading && !error && (
          <div className="mt-4 space-y-1">
            {juzs.map((juz) => (
              <Link
                key={juz.id}
                href={`/juz/${juz.juz_number}`}
                className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-slate-800/60 transition-colors group"
              >
                {/* Juz number badge */}
                <div className="w-10 h-10 flex-shrink-0 rounded-xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center">
                  <span className="text-xs font-bold text-emerald-400 leading-none">{juz.juz_number}</span>
                  <span className="text-[9px] text-slate-600 leading-none mt-0.5">JUZ</span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 group-hover:text-white transition-colors">
                    Juz {juz.juz_number}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Surah {firstSurah(juz)}
                    {firstSurah(juz) !== lastSurah(juz) ? ` → ${lastSurah(juz)}` : ''}
                    {' · '}{juz.verses_count} verses
                  </p>
                </div>

                {/* Arabic juz number */}
                <span className="arabic-sm text-sm flex-shrink-0" style={{ color: 'var(--color-gold)' }}>
                  {juz.juz_number === 1 ? 'الم' : juz.juz_number === 2 ? 'سيقول' : `جزء ${juz.juz_number}`}
                </span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
