'use client';

interface Word {
  arabic: string;
  transliteration: string;
  meaning: string;
  root?: string;
  grammar?: string;
  position: number;
}

interface Props {
  word: Word;
  verseKey: string;
  onClose: () => void;
}

export function WordSheet({ word, verseKey, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end"
      onClick={onClose}
    >
      <div
        className="w-full bg-slate-900 border-t border-slate-700 rounded-t-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-slate-700 rounded-full" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2 pb-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">
              Word {word.position} · {verseKey}
            </p>
            <p
              className="text-4xl leading-none"
              style={{ fontFamily: "'Noto Naskh Arabic', serif", color: 'var(--color-gold)' }}
            >
              {word.arabic}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-500 text-base self-start mt-1">✕</button>
        </div>

        {/* Details */}
        <div className="px-5 py-4 space-y-3 pb-8">
          {word.transliteration && (
            <Row label="Transliteration" value={word.transliteration} />
          )}
          {word.meaning && (
            <Row label="Meaning" value={word.meaning} highlight />
          )}
          {word.root && (
            <Row label="Root" value={word.root} arabic />
          )}
          {word.grammar && (
            <Row label="Grammar" value={word.grammar} />
          )}

          {!word.transliteration && !word.meaning && !word.root && (
            <p className="text-xs text-slate-500 text-center py-2">
              No analysis available for this word
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({
  label, value, highlight, arabic,
}: {
  label: string; value: string; highlight?: boolean; arabic?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-xs text-slate-500 w-28 flex-shrink-0 pt-0.5">{label}</span>
      <span
        className={`text-sm flex-1 ${
          highlight ? 'text-slate-200 font-medium' : arabic ? 'text-slate-300' : 'text-slate-400'
        }`}
        style={arabic ? { fontFamily: "'Noto Naskh Arabic', serif", direction: 'rtl' } : undefined}
      >
        {value}
      </span>
    </div>
  );
}
