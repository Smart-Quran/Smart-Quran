import { useState, useEffect, useRef, useCallback } from 'react';
import { quranApi } from '@/lib/api';
import type { Surah, Ayah } from '@/types';

const cache: Record<string, unknown> = {};

function useCached<T>(key: string, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>((cache[key] as T) ?? null);
  const [loading, setLoading] = useState(!cache[key]);
  const [error, setError] = useState('');
  const ran = useRef(false);

  const refetch = useCallback(() => {
    delete cache[key];
    ran.current = false;
    setLoading(true);
    setError('');
    setData(null);
    fetcher()
      .then((d) => { cache[key] = d; setData(d); })
      .catch(() => setError('Failed to load. Please retry.'))
      .finally(() => setLoading(false));
  }, [key]); // eslint-disable-line

  useEffect(() => {
    if (cache[key]) { setData(cache[key] as T); setLoading(false); return; }
    if (ran.current) return;
    ran.current = true;
    fetcher()
      .then((d) => { cache[key] = d; setData(d); })
      .catch(() => setError('Failed to load. Please retry.'))
      .finally(() => setLoading(false));
  }, [key]); // eslint-disable-line

  return { data, loading, error, refetch };
}

export function useSurahs() {
  return useCached<Surah[]>('surahs', async () => {
    const r = await quranApi.getSurahs();
    return r.data.chapters as Surah[];
  });
}

export function useAyahs(surahId: number, page = 1, translationId: number | string = 131) {
  const id = typeof translationId === 'string' && translationId.startsWith('qe:') ? 131 : Number(translationId);
  return useCached<{
    ayahs: Ayah[];
    meta: { current_page: number; next_page: number | null; total_pages: number };
  }>(`ayahs-${surahId}-${page}-${id}`, async () => {
    const r = await quranApi.getAyahs(surahId, page, id);
    return { ayahs: r.data.verses as Ayah[], meta: r.data.pagination };
  });
}

export function useAyah(verseKey: string, translationId: number | string = 131) {
  // For quranenc translations (qe: prefix), use 131 for main Arabic + translation fetch
  // then fetch the external translation separately and merge it in
  const mainId = typeof translationId === 'string' && translationId.startsWith('qe:')
    ? 131
    : Number(translationId);

  const main = useCached<Ayah>(`ayah-${verseKey}-${mainId}`, async () => {
    const r = await quranApi.getAyah(verseKey, mainId);
    return r.data.verse as Ayah;
  });

  const extKey = typeof translationId === 'string' && translationId.startsWith('qe:')
    ? translationId.replace('qe:', '')
    : null;

  const [extTranslation, setExtTranslation] = useState<string | null>(null);

  useEffect(() => {
    if (!extKey) { setExtTranslation(null); return; }
    const cacheKey = `ext-${verseKey}-${extKey}`;
    if (cache[cacheKey]) { setExtTranslation(cache[cacheKey] as string); return; }
    quranApi.getExternalTranslation(extKey, verseKey)
      .then((r) => {
        const text = r.data.translation ?? '';
        cache[cacheKey] = text;
        setExtTranslation(text);
      })
      .catch(() => setExtTranslation(null));
  }, [verseKey, extKey]);

  // Merge external translation into ayah if present
  if (extTranslation && main.data) {
    const label = extKey
      ? extKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : 'External';
    const merged: Ayah = {
      ...main.data,
      translations: [{ id: 0, resource_name: label, text: extTranslation }],
    };
    return { ...main, data: merged };
  }

  return main;
}
