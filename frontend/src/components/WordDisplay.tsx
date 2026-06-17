'use client';

import { useState, useEffect } from 'react';
import { quranApi } from '@/lib/api';
import { WordSheet } from './WordSheet';

interface RawWord {
  position?: number;
  text_uthmani?: string;
  text?: string;
  arabic?: string;
  transliteration?: string | { text?: string };
  translation?: string | { text?: string };
  meaning?: string;
  root?: string;
  grammar?: string;
  char_type_name?: string;
}

interface Word {
  arabic: string;
  transliteration: string;
  meaning: string;
  root: string;
  grammar: string;
  position: number;
}

function normaliseWords(raw: unknown): Word[] {
  if (!raw) return [];
  let list: RawWord[] = [];

  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>;
    list = (obj.words ?? obj.data ?? []) as RawWord[];
  }

  return list
    .filter((w) => w.char_type_name !== 'end')  // skip verse-number glyphs
    .map((w, i) => ({
      arabic:
        w.text_uthmani ?? w.text ?? w.arabic ?? '',
      transliteration:
        typeof w.transliteration === 'object'
          ? w.transliteration?.text ?? ''
          : w.transliteration ?? '',
      meaning:
        typeof w.translation === 'object'
          ? w.translation?.text ?? ''
          : w.translation ?? w.meaning ?? '',
      root:    w.root    ?? '',
      grammar: w.grammar ?? '',
      position: w.position ?? i + 1,
    }))
    .filter((w) => w.arabic);
}

interface Props {
  verseKey: string;
  fallbackText: string;   // full Arabic text to show while loading
}

export function WordDisplay({ verseKey, fallbackText }: Props) {
  const [words, setWords]         = useState<Word[]>([]);
  const [loading, setLoading]     = useState(false);
  const [selected, setSelected]   = useState<Word | null>(null);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (attempted) return;
    setAttempted(true);
    setLoading(true);
    quranApi.getVerseWords(verseKey)
      .then((r) => {
        const w = normaliseWords(r.data?.data);
        setWords(w);
      })
      .catch(() => { /* silent — fallback text shown */ })
      .finally(() => setLoading(false));
  }, [verseKey, attempted]);

  // While loading or no words — show plain Arabic with hint
  if (loading || words.length === 0) {
    return (
      <div>
        <p className="arabic-text text-2xl text-right leading-loose text-slate-100">
          {fallbackText}
        </p>
        {loading && (
          <p className="text-right text-[10px] text-slate-600 mt-1">Loading word analysis…</p>
        )}
        {!loading && words.length === 0 && (
          <p className="text-right text-[10px] text-slate-600 mt-1">Tap words when analysis loads</p>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Tappable words — RTL flex */}
      <div
        className="flex flex-wrap-reverse justify-end gap-x-1 gap-y-2"
        dir="rtl"
      >
        {words.map((word, i) => (
          <button
            key={i}
            onClick={() => setSelected(word)}
            className={`px-1.5 py-0.5 rounded-lg transition-colors text-right group ${
              selected?.position === word.position
                ? 'bg-emerald-800/40 border border-emerald-700/60'
                : 'hover:bg-slate-700/60 border border-transparent'
            }`}
          >
            <span
              className="text-2xl leading-loose text-slate-100 group-hover:text-white transition-colors block"
              style={{ fontFamily: "'Noto Naskh Arabic', serif" }}
            >
              {word.arabic}
            </span>
            {word.transliteration && (
              <span className="text-[9px] text-slate-600 block text-center leading-none -mt-1 pb-0.5">
                {word.transliteration}
              </span>
            )}
          </button>
        ))}
      </div>

      <p className="text-[10px] text-slate-600 text-right mt-1">
        Tap any word for analysis · {words.length} words
      </p>

      {selected && (
        <WordSheet
          word={selected}
          verseKey={verseKey}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
