'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { quranApi } from '@/lib/api';
import { useSettingsStore } from '@/store/settingsStore';
import { setTelegramBackButton } from '@/lib/telegram';
import type { Ayah } from '@/types';

export default function JuzAyahPage() {
  const params   = useParams();
  const router   = useRouter();
  const juzId    = Number(params.id);
  const { translationId } = useSettingsStore();

  const [ayahs, setAyahs]   = useState<Ayah[]>([]);
  const [page, setPage]     = useState(1);
  const [meta, setMeta]     = useState<{ total_pages: number; next_page: number | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');

  useEffect(() => {
    setTelegramBackButton(true, () => router.push('/juz'));
    return () => setTelegramBackButton(false);
  }, [router]);

  useEffect(() => {
    if (!juzId || juzId < 1 || juzId > 30) return;
    setLoading(true);
    quranApi.getJuzAyahs(juzId, page, translationId)
      .then((r) => {
        const verses = r.data.verses as Ayah[];
        setAyahs((prev) => page === 1 ? verses : [...prev, ...verses]);
        setMeta(r.data.pagination ?? null);
      })
      .catch(() => setError('Failed to load ayahs'))
      .finally(() => setLoading(false));
  }, [juzId, page, translationId]);

  if (!juzId || juzId < 1 || juzId > 30) {
    return <p className="text-red-400 text-sm text-center mt-10">Invalid Juz number</p>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/juz')} className="text-slate-400 hover:text-slate-200 text-lg">←</button>
          <div className="flex-1">
            <h1 className="text-sm font-semibold text-slate-100">Juz {juzId}</h1>
            <p className="text-xs text-slate-500">{ayahs.length} verses loaded</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center">
            <span className="text-xs font-bold text-emerald-400 leading-none">{juzId}</span>
            <span className="text-[9px] text-slate-600 leading-none">JUZ</span>
          </div>
        </div>
      </div>

      <main className="flex-1 pb-8">
        {error && <p className="text-red-400 text-sm text-center mt-8">{error}</p>}

        {ayahs.map((ayah) => {
          const vk = ayah.verse_key;
          const tr = ayah.translations?.[0];
          return (
            <Link
              key={ayah.id ?? vk}
              href={`/ayah/${vk}`}
              className="block px-4 py-4 border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors group"
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div
                    className="w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-semibold flex-shrink-0"
                    style={{ borderColor: 'var(--color-gold-dim)', color: 'var(--color-gold)' }}
                  >
                    {ayah.verse_number}
                  </div>
                  <span className="text-[10px] text-slate-600 font-mono">{vk}</span>
                </div>
                <span className="text-[10px] text-slate-700 group-hover:text-emerald-500 transition-colors">View →</span>
              </div>
              <p className="arabic-text text-right text-lg leading-loose text-slate-100 mb-2">
                {ayah.text_uthmani}
              </p>
              {tr && (
                <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 border-t border-slate-800 pt-2">
                  {tr.text}
                </p>
              )}
            </Link>
          );
        })}

        {loading && (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-slate-700 border-t-emerald-500 rounded-full animate-spin" />
          </div>
        )}

        {!loading && meta?.next_page && (
          <button
            onClick={() => setPage((p) => p + 1)}
            className="w-full py-3 text-xs text-slate-400 hover:text-slate-200 border-t border-slate-800 transition-colors"
          >
            Load more · Page {page + 1} of {meta.total_pages}
          </button>
        )}
      </main>
    </div>
  );
}
